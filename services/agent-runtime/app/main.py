"""Durable, evidence-gated topic-package runtime."""
from __future__ import annotations

import asyncio
import json
import os
import re
import tempfile
from dataclasses import asdict, dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Callable
from urllib.parse import quote_plus

from fastapi import BackgroundTasks, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse, StreamingResponse
from pydantic import BaseModel, Field, field_validator
from langgraph.graph import END, StateGraph
from typing_extensions import TypedDict
from app.rag import EvidenceChunk, OpenRouterRag
from app.curriculum import topic_for
from app.local_kits import has_kit, kit_sources
from app.fts_rag import corpus as authored_corpus
from app import llm_gateway
from app.chat_agent import ChatTurn, run_chat

class GraphState(TypedDict):
    """Typed LangGraph state for one topic job.

    Every field mirrors the durable JobState, not just the last node name: the
    checkpointer records a full snapshot per super-step, and /resume can
    inspect exactly where a job stopped.
    """

    node: str
    status: str
    topic_id: str
    depth: str
    context: dict[str, Any]
    artifacts: dict[str, Any]
    evidence: list[dict[str, Any]]
    verification: dict[str, Any]
    error: str | None
    iteration: int


try:  # In-process checkpointing; the JSON StateStore remains the durable tier.
    from langgraph.checkpoint.memory import MemorySaver

    _CHECKPOINTER = MemorySaver()
except Exception:  # pragma: no cover - older/newer langgraph layouts
    _CHECKPOINTER = None

GRAPH_NODES = ("dean", "research", "compose", "practice", "verify", "publish")

app = FastAPI(title="EduSwarm Agent Runtime", version="1.2.0")


# Item 9/N1: mutating/LLM endpoints refuse to serve when no shared secret
# is configured, unless the operator explicitly opts into open runtime with
# ALLOW_OPEN_RUNTIME=1 (local dev / test suites only). /health and /ready
# stay open for platform probes; /ready reports configured:false.
_GATED_PREFIXES = ("/v1/chat", "/v1/agent-chat", "/v1/doubt-solve", "/v1/topic-jobs", "/v1/knowledge", "/v1/reader/extract", "/v1/study-plan", "/v1/feynman", "/v1/evaluate-code", "/v1/mock-analysis")


def _runtime_secret() -> str:
    return os.getenv("RUNTIME_SECRET", "").strip() or os.getenv("AGENT_RUNTIME_SECRET", "").strip()


def _runtime_configured() -> bool:
    return bool(_runtime_secret()) or os.getenv("ALLOW_OPEN_RUNTIME", "").strip() == "1"


def _is_gated(request: Request) -> bool:
    if not request.url.path.startswith("/v1/"):
        return False
    if request.method == "GET":
        return False
    return any(request.url.path.startswith(prefix) for prefix in _GATED_PREFIXES)


@app.middleware("http")
async def runtime_secret_gate(request: Request, call_next):
    """Shared-secret gate for /v1/* (RUNTIME_SECRET / AGENT_RUNTIME_SECRET).

    With a secret set, unauthenticated callers cannot drive LLM endpoints.
    With NO secret and no ALLOW_OPEN_RUNTIME=1, mutating/LLM endpoints fail
    closed with 503 runtime_not_configured (item 9) instead of running open.
    """
    import hmac as _hmac

    secret = _runtime_secret()
    if secret and request.url.path.startswith("/v1/"):
        provided = request.headers.get("x-eduswarm-runtime-secret", "")
        if not _hmac.compare_digest(provided, secret):
            return JSONResponse({"detail": "runtime secret required"}, status_code=401)
    elif not secret and not _runtime_configured() and _is_gated(request):
        return JSONResponse(
            {"detail": "runtime_not_configured: set RUNTIME_SECRET (and AGENT_RUNTIME_SECRET on the API) or ALLOW_OPEN_RUNTIME=1 for local dev", "code": "runtime_not_configured"},
            status_code=503,
        )
    return await call_next(request)


if not _runtime_configured():
    print(
        "WARNING: agent runtime has NO RUNTIME_SECRET configured — mutating/LLM "
        "endpoints will refuse requests (503 runtime_not_configured) until a "
        "secret is set or ALLOW_OPEN_RUNTIME=1 is opted into explicitly.",
        flush=True,
    )
STATE_DIR = Path(os.getenv("EDUSWARM_STATE_DIR", "/tmp/eduswarm-state"))
STATE_DIR.mkdir(parents=True, exist_ok=True)
JOB_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$")
LEASE_SECONDS = 120

TOPICS = {
    "algo-complexity": {"title": "Time & Space Complexity", "description": "Analyze algorithm efficiency using asymptotic notation.", "prerequisites": []},
    "algo-arrays": {"title": "Arrays and Searching", "description": "Solve array problems with invariants and binary search.", "prerequisites": ["algo-complexity"]},
    "algo-linked-lists": {"title": "Linked Lists", "description": "Master pointers, reversal, fast and slow runners, and list merging.", "prerequisites": ["algo-arrays"]},
    "algo-stacks-queues": {"title": "Stacks and Queues", "description": "Model LIFO/FIFO systems and solve monotonic stack and sliding-window problems.", "prerequisites": ["algo-linked-lists"]},
    "algo-hashing": {"title": "Hashing", "description": "Trade memory for expected O(1) lookup with maps, sets, and frequency tables.", "prerequisites": ["algo-arrays"]},
    "algo-recursion": {"title": "Recursion and Backtracking", "description": "Build recursion trees, define base cases, and search constrained solution spaces.", "prerequisites": ["algo-complexity"]},
    "algo-sorting": {"title": "Sorting Algorithms", "description": "Compare insertion, merge, quick, heap, and counting sort by stability and complexity.", "prerequisites": ["algo-arrays"]},
    "algo-trees": {"title": "Trees and Binary Search Trees", "description": "Traverse trees, reason about height, and maintain ordered search properties.", "prerequisites": ["algo-recursion"]},
    "algo-heaps": {"title": "Heaps and Priority Queues", "description": "Use complete trees to schedule work and select smallest or largest elements efficiently.", "prerequisites": ["algo-trees"]},
    "algo-graphs": {"title": "Graph Traversals", "description": "Apply BFS and DFS, detect cycles, and reason about connected components.", "prerequisites": ["algo-trees"]},
    "algo-greedy": {"title": "Greedy Algorithms", "description": "Prove local choices, exchange arguments, and solve interval and scheduling problems.", "prerequisites": ["algo-sorting"]},
    "algo-dp": {"title": "Dynamic Programming", "description": "Turn overlapping subproblems into memoized and tabulated solutions.", "prerequisites": ["algo-recursion", "algo-complexity"]},
}
TRUSTED_SOURCES = {
    "mit-algorithms": {"title": "MIT OpenCourseWare: Introduction to Algorithms", "url": "https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-fall-2011/", "topics": ["algo-complexity", "algo-arrays", "algo-graphs"]},
    "nptel-algorithms": {"title": "NPTEL: Design and Analysis of Algorithms", "url": "https://nptel.ac.in/courses/106/106/106106131/", "topics": ["algo-complexity", "algo-graphs"]},
    "cp-algorithms": {"title": "cp-algorithms: Binary Search", "url": "https://cp-algorithms.com/num_methods/binary_search.html", "topics": ["algo-arrays"]},
}

CURRICULUM_SOURCES = {
    "gate-syllabus": {"title": "GATE Computer Science and Information Technology syllabus", "url": "https://gate2026.iitg.ac.in/doc/GATE2026_Syllabus/CS_Computer_Science_and_Information_Technology.pdf"},
    "nptel-cs": {"title": "NPTEL Computer Science and Engineering courses", "url": "https://nptel.ac.in/course.html"},
}

def resolve_topic(topic_id: str) -> dict[str, Any]:
    """Resolve every canonical curriculum id before using a legacy fallback."""
    canonical = topic_for(topic_id)
    if canonical:
        return canonical
    if topic_id in TOPICS:
        return TOPICS[topic_id]
    readable = re.sub(r"^(gate-cs|web-dev|ai-ml)-", "", topic_id).replace("-", " ").title()
    return {"title": readable, "description": f"A detailed tutorial on {readable} with concepts, examples, code, and practice.", "prerequisites": []}


def reference_routes(topic_id: str, title: str) -> list[dict[str, str]]:
    """Reference links for every curriculum family, including unseeded topics."""
    query = quote_plus(title)
    lowered = f"{topic_id} {title}".lower()
    if "node-js-runtime" in topic_id or "node-js" in lowered:
        return [
            {"source_id": "gfg-nodejs", "title": "GeeksforGeeks: Node.js Tutorial", "url": "https://www.geeksforgeeks.org/node-js/nodejs/"},
            {"source_id": "nodejs-learn", "title": "Node.js Learn", "url": "https://nodejs.org/en/learn"},
        ]
    if topic_id.startswith("web-dev-"):
        primary = ("React Learn", "https://react.dev/learn") if "react" in lowered else ("Next.js Documentation", "https://nextjs.org/docs") if "next-js" in topic_id else (f"MDN Web Docs: {title}", f"https://developer.mozilla.org/en-US/search?q={query}")
        return [
            {"source_id": "mdn-web", "title": primary[0], "url": primary[1]},
            {"source_id": "gfg-web", "title": f"GeeksforGeeks: {title}", "url": f"https://www.geeksforgeeks.org/?s={query}"},
        ]
    if topic_id.startswith("ai-ml-"):
        primary = ("Hugging Face Learn", "https://huggingface.co/learn") if any(word in lowered for word in ("transformer", "rag", "llm", "hugging-face")) else ("PyTorch Tutorials", "https://docs.pytorch.org/tutorials/") if any(word in lowered for word in ("pytorch", "neural", "deep-learning", "cnn")) else ("scikit-learn User Guide", "https://scikit-learn.org/stable/user_guide.html")
        return [
            {"source_id": "ai-primary", "title": primary[0], "url": primary[1]},
            {"source_id": "gfg-ai", "title": f"GeeksforGeeks: {title}", "url": f"https://www.geeksforgeeks.org/?s={query}"},
        ]
    return [
        {"source_id": "gfg-gate", "title": f"GeeksforGeeks: {title}", "url": f"https://www.geeksforgeeks.org/?s={query}"},
        {"source_id": "nptel-cs", "title": "NPTEL Computer Science courses", "url": "https://nptel.ac.in/courses"},
    ]


def local_kit_evidence(topic_id: str) -> list[EvidenceChunk]:
    """Seeded, attributed tutorial text for a topic, or [] when none exists.

    This is the middle evidence tier: real source extracts that were seeded
    offline, used when Qdrant has nothing indexed. It keeps a topic teachable
    (and citable by two independent sources) without the network.
    """
    return [
        EvidenceChunk(f"local-kit-{index}", source["source_id"], source["title"], source["url"], source["text"])
        for index, source in enumerate(kit_sources(topic_id)[:4])
    ]


def curriculum_fallback_evidence(topic_id: str, topic: dict[str, Any]) -> list[EvidenceChunk]:
    """Labeled source routes when an indexed document is not ready yet.

    This preview never claims to have scraped a page. It carries the selected
    curriculum scope plus two topic-appropriate reference routes, allowing the
    publisher/UI to label the result honestly until the opt-in source seeder has
    indexed permitted source text.
    """
    title = topic["title"]
    description = topic["description"]
    routes = reference_routes(topic_id, title)
    return [
        EvidenceChunk(f"curriculum-brief-{index}", route["source_id"], route["title"], route["url"], f"Curriculum preview for {title}. Scope: {description} Teach the definition, a small worked example, assumptions, common misconceptions, and an application exercise. This is an EduSwarm curriculum brief, not extracted source text; use the linked {route['title']} for canonical detail.")
        for index, route in enumerate(routes[:2])
    ]

def now() -> str: return datetime.now(timezone.utc).isoformat()

@dataclass
class JobState:
    job_id: str
    topic_id: str
    learner_level: str = "beginner"
    daily_minutes: int = 60
    depth: str = "standard"
    force_research: bool = False
    status: str = "queued"
    current_node: str = "dean"
    iteration: int = 0
    context: dict[str, Any] = field(default_factory=dict)
    artifacts: dict[str, Any] = field(default_factory=dict)
    sources: list[dict[str, Any]] = field(default_factory=list)
    verification: dict[str, Any] = field(default_factory=lambda: {"status": "pending", "claimsChecked": 0, "sources": [], "errors": []})
    trace: list[dict[str, Any]] = field(default_factory=list)
    events: list[dict[str, Any]] = field(default_factory=list)
    error: str | None = None
    lease_until: str | None = None

class StateStore:
    def path(self, job_id: str) -> Path:
        if not JOB_ID.fullmatch(job_id): raise ValueError("Invalid job ID")
        return STATE_DIR / f"{job_id}.json"
    def load(self, job_id: str) -> JobState | None:
        path = self.path(job_id)
        return JobState(**json.loads(path.read_text())) if path.exists() else None
    def save(self, state: JobState) -> None:
        path = self.path(state.job_id)
        with tempfile.NamedTemporaryFile("w", delete=False, dir=STATE_DIR, encoding="utf-8") as out:
            json.dump(asdict(state), out, indent=2); out.flush(); os.fsync(out.fileno()); temp = out.name
        os.replace(temp, path)
    def claim(self, state: JobState) -> bool:
        lock = self.path(state.job_id).with_suffix(".lock")
        try:
            descriptor = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
        except FileExistsError:
            return False
        try:
            latest = self.load(state.job_id)
            if latest and latest.status == "completed": return False
            if latest and latest.lease_until and datetime.fromisoformat(latest.lease_until) > datetime.now(timezone.utc): return False
            if latest:
                state.__dict__.update(asdict(latest))
            state.lease_until = (datetime.now(timezone.utc) + timedelta(seconds=LEASE_SECONDS)).isoformat()
            state.status = "running"; self.save(state); return True
        finally:
            os.close(descriptor)
            lock.unlink(missing_ok=True)

STORE = StateStore()


# --------------------------------------------------------------------- prunes
# Item 10/P5: job files and MemorySaver threads must not grow unboundedly
# on a long-lived runtime (Render free/1GB disk, in-process RAM).

JOB_PRUNE_DAYS = 7
JOB_PRUNE_MAX_FILES = 2000
THREAD_PRUNE_DAYS = 7
THREAD_PRUNE_MAX = 1000


def _job_file_prunable(path: Path, cutoff_ts: float) -> bool:
    """Old enough AND not queued/running (status read best-effort)."""
    try:
        if path.stat().st_mtime >= cutoff_ts:
            return False
    except OSError:
        return False
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        status = str(data.get("status") or "")
    except Exception:
        return True  # corrupt + old: safe to drop
    return status not in {"queued", "running"}


def prune_old_job_files(state_dir: Path | None = None, *, now_ts: float | None = None,
                        max_age_days: int = JOB_PRUNE_DAYS,
                        max_files: int = JOB_PRUNE_MAX_FILES, force_count: bool = False) -> int:
    """Delete job JSONs older than `max_age_days` (never queued/running).

    Boot calls this unconditionally; create_job calls it only when the
    directory holds more than `max_files` job files (then oldest-first
    until back under the bound or nothing prunable remains). Returns the
    number of files removed.
    """
    import time as _time
    root = state_dir or STATE_DIR
    now_ts = _time.time() if now_ts is None else now_ts
    cutoff = now_ts - max_age_days * 86_400
    removed = 0
    try:
        files = [p for p in root.glob("*.json") if p.is_file()]
    except OSError:
        return 0
    if force_count and len(files) <= max_files:
        return 0
    candidates: list[tuple[float, Path]] = []
    for path in files:
        if _job_file_prunable(path, cutoff):
            try:
                candidates.append((path.stat().st_mtime, path))
            except OSError:
                continue
    candidates.sort()
    if force_count:
        excess = len(files) - max_files
        candidates = candidates[:excess] if excess > 0 else []
    for _mtime, path in candidates:
        try:
            path.unlink()
            removed += 1
        except OSError:
            continue
    return removed


class ThreadTracker:
    """Tracks MemorySaver thread ids + last-seen times (langgraph's
    MemorySaver exposes no thread listing, so we keep our own registry and
    delete_thread() threads older than the window / past the cap."""

    def __init__(self, saver: Any = None, *, max_threads: int = THREAD_PRUNE_MAX,
                 max_age_days: int = THREAD_PRUNE_DAYS):
        self._saver = saver
        self._seen: dict[str, float] = {}
        self._max_threads = max_threads
        self._max_age = max_age_days * 86_400

    def register(self, thread_id: str, now_ts: float | None = None) -> None:
        import time as _time
        self._seen[str(thread_id)] = _time.time() if now_ts is None else now_ts

    def prune(self, now_ts: float | None = None) -> int:
        import time as _time
        now_ts = _time.time() if now_ts is None else now_ts
        doomed: list[str] = []
        for tid, seen_at in list(self._seen.items()):
            if now_ts - seen_at > self._max_age:
                doomed.append(tid)
        if len(self._seen) - len(doomed) > self._max_threads:
            ordered = sorted(self._seen.items(), key=lambda kv: kv[1])
            room = self._max_threads
            for tid, _seen_at in ordered:
                if tid in doomed:
                    continue
                if len(self._seen) - len(doomed) <= room:
                    break
                doomed.append(tid)
        removed = 0
        for tid in doomed:
            self._seen.pop(tid, None)
            delete_thread = getattr(self._saver, "delete_thread", None)
            if callable(delete_thread):
                try:
                    delete_thread(tid)
                except Exception:
                    continue
            removed += 1
        return removed

    def __len__(self) -> int:
        return len(self._seen)


THREAD_TRACKER = ThreadTracker(_CHECKPOINTER)


def prune_runtime_state() -> dict[str, int]:
    """Boot + create-path prune: job files then checkpoint threads."""
    try:
        jobs = prune_old_job_files()
    except Exception:
        jobs = 0
    try:
        threads = THREAD_TRACKER.prune()
    except Exception:
        threads = 0
    return {"jobs": jobs, "threads": threads}


# Boot prune (item 10): stale job JSONs from previous deploys go away now,
# not when the disk fills. Best-effort: pruning must never block startup.
try:
    _boot_pruned = prune_old_job_files()
    if _boot_pruned:
        print(f"Pruned {_boot_pruned} stale job file(s) older than {JOB_PRUNE_DAYS}d at boot.", flush=True)
except Exception as _prune_exc:  # pragma: no cover - startup must survive
    print(f"WARNING: boot job prune failed: {_prune_exc}", flush=True)

class TopicJob(BaseModel):
    job_id: str
    topic_id: str
    learner_level: str = Field(default="beginner", pattern="^(beginner|intermediate|advanced)$")
    daily_minutes: int = Field(default=60, ge=15, le=240)
    depth: str = Field(default="standard", pattern="^(eli5|standard|deep)$")
    force_research: bool = False
    @field_validator("job_id")
    @classmethod
    def valid_job_id(cls, value: str) -> str:
        if not JOB_ID.fullmatch(value): raise ValueError("job_id must be a safe identifier")
        return value

class KnowledgeDocument(BaseModel):
    source_id: str = Field(pattern=r"^[a-z0-9][a-z0-9-]{1,80}$")
    title: str = Field(min_length=3, max_length=300)
    url: str = Field(pattern=r"^https://")
    text: str = Field(min_length=200, max_length=200_000)
    topic_ids: list[str] = Field(min_length=1)
    @field_validator("topic_ids")
    @classmethod
    def known_topics(cls, values: list[str]) -> list[str]:
        # Source ingestion is available for every API curriculum topic, not
        # only the small set of legacy runtime aliases.
        if any(value not in TOPICS and topic_for(value) is None for value in values): raise ValueError("Unknown topic ID")
        return values

# Every published lesson carries at least MIN_SECTIONS note sections, whichever
# model wrote it: a model that returns two paragraphs is a weak reply, not a
# lesson. Deep is a genuinely different artifact — a long-form treatment, not
# the standard lesson with two extra headings — so it gets its own window and
# is generated in two calls (see AgentGraph.compose).
MIN_SECTIONS = 5
MAX_SECTIONS = 6
# Deep is a 5,000–5,550-word treatment in 16 sections, authored in three
# batched calls (see AgentGraph.compose_deep): one response cannot hold
# ~5k words of notes plus claims without truncating on free-tier models.
DEEP_MIN_SECTIONS = 12
DEEP_MAX_SECTIONS = 18
DEEP_WORD_BUDGET = 5250
DEEP_WORD_FLOOR = 4500


def lesson_shape_checker(minimum: int = MIN_SECTIONS, require_claims: bool = True) -> Callable[[Any], None]:
    """Build a validator that also enforces a depth-specific section floor."""

    def check(package: Any) -> None:
        check_lesson_shape(package, minimum=minimum, require_claims=require_claims)

    return check


def check_lesson_shape(package: Any, minimum: int = MIN_SECTIONS, require_claims: bool = True) -> None:
    """Reject a structurally unusable lesson so the router tries another model.

    This runs *inside* the model chain (as `structured_generate`'s validator),
    not after it: a weak model that returns `{"notes": {}}` should cost one
    attempt, not the whole job. Only the shape is enforced here — citation
    quality is checked later by the fact-checker, which can ask for a repair.

    `require_claims=False` is used only in honest synthesis mode, where no
    retrieved evidence exists to cite.
    """
    if not isinstance(package, dict):
        raise ValueError("the reply was not a JSON object")
    sections = (package.get("notes") or {}).get("sections") if isinstance(package.get("notes"), dict) else None
    if not isinstance(sections, list) or not sections:
        raise ValueError("notes.sections is missing or empty")
    usable = [section for section in sections if isinstance(section, dict) and str(section.get("heading", "")).strip() and str(section.get("body", "")).strip()]
    if not usable:
        raise ValueError("no note section has both a heading and a body")
    if len(usable) < minimum:
        # A model that ignored the section count produces a thin lesson, so try
        # the next one rather than publishing two paragraphs.
        raise ValueError(f"only {len(usable)} usable note sections; at least {minimum} are required")
    package["notes"]["sections"] = usable
    claims = package.get("claims")
    if claims is None and not require_claims:
        package["claims"] = []
        return
    if not isinstance(claims, list) or not claims:
        raise ValueError("claims is missing or empty")
    normalised: list[dict[str, Any]] = []
    for claim in claims:
        if not isinstance(claim, dict) or not str(claim.get("text", "")).strip():
            continue
        raw = claim.get("evidenceIds")
        if isinstance(raw, (str, int)):
            raw = [raw]
        ids = list(dict.fromkeys(str(value).strip() for value in (raw or []) if str(value).strip()))
        claim["evidenceIds"] = ids
        normalised.append(claim)
    if not normalised:
        raise ValueError("no claim has usable text")
    package["claims"] = normalised


class ToolRegistry:
    def validate_package(self, package: dict[str, Any], evidence: list[dict[str, Any]], mode: str = "indexed") -> dict[str, Any]:
        """Verify a package against the evidence tier that produced it.

        Citation rules by mode:

        * ``indexed`` / ``local-kit`` / ``curriculum-preview``: every claim
          needs at least two valid chunk ids from two independent sources
          (the old ``!= 2`` rejected a claim with three valid citations).
        * ``authored-grounded``: the 299 authored chapters are one trusted
          source, so two distinct chunks are enough; requiring two source ids
          would deadlock every topic.
        * ``synthesis``: no retrieved evidence exists. The package is approved
          as an explicitly labelled synthesis, never passed off as cited.
        """
        evidence_by_id = {item["chunk_id"]: item for item in evidence}
        known = set(evidence_by_id)
        errors: list[str] = []
        claims = package.get("claims", []) or []
        valid_claim_ids = set(range(len(claims)))
        source_ids = {item.get("source_id") for item in evidence if item.get("source_id")}
        synthesis = mode == "synthesis"
        require_two_sources = mode in {"indexed", "local-kit", "curriculum-preview"}
        if require_two_sources and len(source_ids) < 2:
            errors.append("At least two independent trusted sources are required")
        if not claims and not synthesis:
            errors.append("No factual claims were produced")
        for index, claim in enumerate(claims):
            cited = set(claim.get("evidenceIds", []))
            valid = cited & known
            cited_sources = {evidence_by_id[item].get("source_id") for item in valid}
            if synthesis:
                if cited and len(valid) != len(cited):
                    errors.append(f"Claim {index + 1} cites an unknown chunk id")
                continue
            if len(valid) < 2:
                errors.append(f"Claim {index + 1} needs at least two valid citations")
            elif require_two_sources and len(cited_sources) < 2:
                errors.append(f"Claim {index + 1} lacks two independent sources")

        def has_valid_provenance(item: dict[str, Any]) -> bool:
            claim_ids = item.get("claimIds", [])
            return isinstance(claim_ids, list) and bool(claim_ids) and set(claim_ids) <= valid_claim_ids

        check_provenance = bool(claims) or not synthesis
        for artifact in ("flashcards", "quiz", "pyqs"):
            values = package.get(artifact)
            if not values:
                errors.append(f"{artifact} is missing")
            elif check_provenance and any(not isinstance(item, dict) or not has_valid_provenance(item) for item in values):
                errors.append(f"{artifact} lacks valid claim provenance")
        sections = package.get("notes", {}).get("sections", [])
        if not sections:
            errors.append("Notes Author produced no sections")
        elif check_provenance and any(not isinstance(section, dict) or not has_valid_provenance(section) for section in sections):
            errors.append("Notes sections lack valid claim provenance")
        return {
            "status": "approved" if not errors else "rejected",
            "claimsChecked": len(claims),
            "sources": sorted({item["title"] for item in evidence}),
            "errors": errors,
            "evidenceMode": mode,
            "synthesis": synthesis,
        }


TOOLS = ToolRegistry()

class AgentGraph:
    def __init__(self, state: JobState): self.state = state; self.rag: OpenRouterRag | None = None
    def save(self): STORE.save(self.state)
    def event(self, agent: str, message: str, status: str = "running"):
        self.state.events.append({"id": len(self.state.events) + 1, "agent": agent, "message": message, "status": status, "node": self.state.current_node, "iteration": self.state.iteration, "timestamp": now()}); self.save()
    def run_agent(self, agent: str, action: str, rationale: str, fn: Callable[[], dict[str, Any]], tool: str | None = None):
        started = now(); self.event(agent, action)
        try: output = fn(); status = "completed"
        except Exception as exc: output = {"error": str(exc)}; status = "failed"
        self.state.trace.append({"agent": agent, "action": action, "rationale": rationale, "tool": tool, "input": {}, "output": output, "started_at": started, "finished_at": now(), "status": status}); self.state.iteration += 1; self.save()
        if status == "failed": raise RuntimeError(f"{agent}: {output['error']}")
        return output
    def dean(self):
        topic = resolve_topic(self.state.topic_id)
        depth = self.state.depth if self.state.depth in {"eli5", "standard", "deep"} else "standard"
        # The local companion supplies diagrams, code, recall prompts, and
        # reference links. The model only writes the evidence-sensitive
        # explanation, avoiding the former three-page wall of text and a
        # second provider round-trip.
        plans = {
            "eli5": {"sections": 5, "word_budget": 620, "practice": (5, 4, 2), "tone": "a story-first explainer for a complete beginner; define jargon immediately in plain words, use one tiny example, short sentences, no prior knowledge assumed"},
            "standard": {"sections": 6, "word_budget": 900, "practice": (5, 4, 3), "tone": "a patient tutor for a smart beginner: simple words and an everyday analogy first, every technical term defined on first use, then the formal rule, a worked trace, trade-offs, and the trap — rigorous but never jargon-first"},
            "deep": {"sections": 16, "word_budget": DEEP_WORD_BUDGET, "practice": (10, 8, 5), "tone": "a patient senior mentor teaching a complete beginner at full depth: plain words and analogies first, every term defined in a simple sentence, short sentences, no step skipped — then derivations, complexity counting, edge cases, trade-offs, and interview-grade probes. Simple language, genuinely deep content: 5,000–5,550 words across exactly 16 sections"},
        }
        plan = plans[depth]
        self.state.context = {
            "topic": topic,
            "plan": ["ground evidence", "compose compact lesson plus practice", "curate", "verify", "publish"],
            "depth": depth,
            "section_target": plan["sections"],
            "word_budget": plan["word_budget"],
            "practice_target": plan["practice"],
            "tone": plan["tone"],
            "daily_minutes": self.state.daily_minutes,
            "local_companion": True,
        }
        self.run_agent("Dean", "Plan a compact lesson with a local companion", "Use the model for evidence-sensitive explanation and local material for supporting examples, diagrams, and recall.", lambda: {"depth": depth, "minutes": self.state.daily_minutes, "word_budget": plan["word_budget"], "local_companion": True})
        self.state.current_node = "research"

    def _query_expander(self):
        """Best-effort LLM query expansion for FTS5, using the fast tier.

        Only used when a provider key exists and the RAG client actually
        supports chat. Any failure falls back to the learner's own words.
        """
        rag = self.rag
        settings = getattr(rag, "settings", None)
        if not settings or not getattr(settings, "api_key", "") or not hasattr(rag, "chat_with_model"):
            return None
        if os.getenv("EDUSWARM_QUERY_EXPANSION", "true").strip().lower() == "false":
            return None

        def expand(query: str) -> str:
            text, _model = rag.chat_with_model(
                [{"role": "user", "content": f"Query: {query}\nList 6 technical terms or synonyms that would appear in a good explanation of this topic."}],
                "You expand a learner's search query for full-text retrieval. Reply with a comma-separated list of terms only, no explanation.",
                tier="fast",
            )
            return text

        return expand

    def research(self):
        if self.rag is None: self.rag = OpenRouterRag()
        query = f"{self.state.context['topic']['title']}: {self.state.context['topic']['description']}"
        expander = self._query_expander()

        def retrieve() -> dict[str, Any]:
            """Collect every evidence tier, then pick the strongest one.

            Qdrant is an optimisation, not a dependency: an unreachable or
            empty index falls through to the authored FTS5 corpus, which is
            always present for all 299 curriculum topics.
            """
            result: dict[str, Any] = {}
            try:
                result["external"] = [chunk.__dict__ for chunk in self.rag.retrieve(query, self.state.topic_id)[:4]]
            except Exception as exc:
                result["index_unavailable"] = f"{type(exc).__name__}: {exc}"[:200]
            try:
                result["authored"] = [
                    EvidenceChunk(chunk.chunk_id, chunk.source_id, chunk.title, chunk.url, chunk.text).__dict__
                    for chunk in authored_corpus().search(query, self.state.topic_id, limit=4, expander=expander)
                ]
            except Exception as exc:
                result["authored_unavailable"] = f"{type(exc).__name__}: {exc}"[:200]
            return result

        retrieved = self.run_agent("Researcher", "Retrieve grounded evidence", "Retrieve a compact, diverse evidence set before generation.", retrieve, "hybrid_retrieve")
        external = retrieved.get("external") or []
        authored = retrieved.get("authored") or []

        if len({item.get("source_id") for item in external}) >= 2:
            evidence, mode = external, "indexed"
        elif authored:
            evidence, mode = authored, "authored-grounded"
        elif has_kit(self.state.topic_id):
            evidence, mode = [chunk.__dict__ for chunk in local_kit_evidence(self.state.topic_id)], "local-kit"
        else:
            preview = curriculum_fallback_evidence(self.state.topic_id, self.state.context["topic"])
            evidence, mode = [chunk.__dict__ for chunk in preview], "curriculum-preview"
        if not evidence:
            # Never deadlock: publish an explicitly labelled synthesis instead.
            mode = "synthesis"
        self.state.context["evidence_mode"] = mode
        self.state.sources = evidence
        self.state.context["evidence"] = evidence
        self.state.current_node = "compose"

    SHAPE = '{"notes":{"sections":[{"heading":str,"body":str,"claimIds":[int]}]},"claims":[{"text":str,"evidenceIds":[str,str]}],"flashcards":[{"question":str,"answer":str,"claimIds":[int]}],"quiz":[{"question":str,"options":[str,str,str,str],"answer":int,"explanation":str,"claimIds":[int]}],"pyqs":[{"year":int,"question":str,"difficulty":"easy|medium|hard","claimIds":[int]}]}'

    def evidence_block(self) -> str:
        return "EVIDENCE:\n" + "\n\n".join(
            f"[chunk_id={item['chunk_id']}; source={item['title']}; url={item['url']}]\n{item['text']}"
            for item in self.state.context["evidence"]
        )

    def citation_rule(self) -> str:
        """Mode-aware citation instruction for the author prompts."""
        mode = self.state.context.get("evidence_mode", "indexed")
        if mode == "synthesis":
            return (
                "No retrieved evidence is available for this topic, so write clearly and generally with an EMPTY "
                "evidenceIds array on every claim. Never invent a chunk ID."
            )
        if mode == "authored-grounded":
            return "Every claim must cite at least two distinct chunk IDs from the evidence, and use no facts outside the evidence."
        return "Every claim must cite exactly two distinct chunk IDs from two different sources, and use no facts outside the evidence."

    # Beginner-first rules shared by every authoring prompt: simple language
    # up front, real depth underneath. Depth must never read like a textbook
    # dropped on a novice, and simplicity must never become shallowness.
    BEGINNER_RULES = (
        "Write for a smart complete beginner. Simple words first: open each idea with a plain sentence or everyday "
        "analogy, define every technical term on first use in one short plain sentence, use short sentences, and "
        "never assume prior knowledge. Show every step of traces and derivations — no 'it can be shown'. "
        "After the simple explanation, go deep: the why, the proof or counting argument, what breaks at the edges. "
        "Depth means thoroughness, not harder vocabulary."
    )

    # Deep blueprint: 16 sections in three authoring batches (~5,250 words
    # total). Each batch is one model call so no single response truncates.
    DEEP_BATCHES = [
        (
            "Foundations — the patient on-ramp",
            [
                "Intuition and scope: what this is, why it exists, one everyday analogy carried through the lesson",
                "Precise definition and the mental model: the exact statement, then a picture in words",
                "The vocabulary, decoded: every term a beginner will meet, defined in one plain sentence each",
                "A fully worked trace: a tiny concrete case stepped through with intermediate state shown at every step",
                "The formal statement: symbols introduced only after the plain-words version, and what each symbol means",
            ],
            "~1,750 words (about 350 per section, 2-3 short paragraphs each)",
        ),
        (
            "Core mechanics — derive it, don't just state it",
            [
                "First-principles derivation: build the result from the definition step by step, justifying each step",
                "Complexity / cost analysis: show the counting argument, best/average/worst where they differ",
                "Implementation decisions that matter: the naive version, its flaw, and the decision that fixes it",
                "Reading real code: walk a short implementation line by line, saying what each line protects against",
                "Edge cases and failure modes: empty input, tiny input, worst-case input, overflow/precondition abuse",
                "Debugging and common errors: symptom, root cause, fix — the mistakes learners actually make",
            ],
            "~1,750 words (about 290 per section; traces and counting may run longer)",
        ),
        (
            "Judgment — use it like a senior",
            [
                "Trade-offs against at least two named alternatives: what each wins, what each loses, when to choose which",
                "How this generalises: where the same idea shows up in real systems and production work",
                "What examiners and interviewers probe after the obvious answer — with a model answer for each probe",
                "Common misconceptions and traps: the plausible wrong belief, and exactly why it is wrong",
                "Self-check and first practice plan: the questions to answer unaided before moving on, and what to practise first",
            ],
            "~1,750 words (about 350 per section)",
        ),
    ]

    def _deep_expansion_batch(self, missing_words: int) -> tuple[list[str], int]:
        per_section = max(220, min(400, missing_words // 4))
        return [
            "Talks through two harder worked examples with different shapes (different input sizes / structures), every intermediate step shown",
            "Failure autopsy: a realistic exam or production failure caused by misunderstanding this topic, dissected decision by decision",
            "The connective tissue: how today's idea links to the neighbouring ideas a learner meets next, and what to unlearn later",
            "Rapid-fire consolidation: the ten facts worth memorising, each stated as a one-line rule with its reason attached",
        ], per_section

    @staticmethod
    def _section_words(sections: list[dict[str, Any]]) -> int:
        return sum(len(str(section.get("body", "")).split()) for section in sections if isinstance(section, dict))

    def _author_notes_batch(self, prompt: str, minimum: int, long: bool, label: str) -> dict[str, Any]:
        require_claims = self.state.context.get("evidence_mode") != "synthesis"
        return self.run_agent(
            "Notes Author", label,
            "Notes get their own call sized to fit a free-tier response; sharing one response with practice truncates the JSON.",
            lambda: self.rag.structured_generate(prompt, validator=lesson_shape_checker(minimum, require_claims=require_claims), long=long),
            "structured_generate",
        )

    @staticmethod
    def _merge_notes_batch(merged_sections: list[dict[str, Any]], merged_claims: list[dict[str, Any]], batch: dict[str, Any]) -> None:
        """Append one batch, remapping its local claimIds onto the global list."""
        offset = len(merged_claims)
        batch_claims = batch.get("claims") or []
        for section in (batch.get("notes") or {}).get("sections") or []:
            if not isinstance(section, dict):
                continue
            remapped: list[int] = []
            for value in section.get("claimIds") or []:
                try:
                    index = int(value)
                except (TypeError, ValueError):
                    continue
                if 0 <= index < len(batch_claims) and offset + index not in remapped:
                    remapped.append(offset + index)
            section = {**section, "claimIds": remapped}
            merged_sections.append(section)
        merged_claims.extend(claim for claim in batch_claims if isinstance(claim, dict))

    def compose(self):
        """Author the lesson, then its practice — in separate model calls.

        One response holding notes + claims + flashcards + quiz + prompts is
        exactly what free-tier models truncate; the salvaged JSON then fails
        the section floor and the whole job dies. So every depth splits:
        notes and claims first (deep: three batches totalling 5,000–5,550
        words), practice second against the finished claims. Practice is
        recoverable — the local curator fills it if that call fails — so a
        practice outage never throws away finished notes.
        """
        if self.state.context.get("depth") == "deep":
            self.compose_deep()
            return

        context = self.state.context
        prompt = f'''You are the EduSwarm lesson author, {context['tone']}. Return JSON only. Build the evidence-grounded notes and claims with this exact shape:
{{"notes":{{"sections":[{{"heading":str,"body":str,"claimIds":[int]}}]}},"claims":[{{"text":str,"evidenceIds":[str,str]}}]}}.

Topic: {context['topic']['title']}. Learner level: {self.state.learner_level}. Write exactly {context['section_target']} note sections and approximately {context['word_budget']} words across the note bodies (never more than {context['word_budget'] + 150}). Use this order where applicable: intuition and scope; definitions/mental model; one worked trace; implementation or applied workflow; trade-offs and failure modes; exam/interview or production transfer. Each body is 1-2 short paragraphs; use at most one small code or table block in the whole notes. Do not repeat definitions. {self.BEGINNER_RULES} Write 8 to 10 claims in total, each atomically checkable. {self.citation_rule()} Output only the JSON object, keys in order notes, claims.

''' + self.evidence_block()
        notes = self._author_notes_batch(prompt, MIN_SECTIONS, False, "Generate the lesson notes and claims")
        self.state.artifacts.update(notes)
        self._author_practice()
        self.state.current_node = "practice"

    def _author_practice(self) -> None:
        """Second call: practice built against the finished claims.

        Recoverable by design — on failure the local curator (practice node)
        fills every item from the claims, so notes are never lost to it.
        """
        context = self.state.context
        flashcards, quiz, pyqs = context["practice_target"]
        claims = self.state.artifacts.get("claims", [])
        claim_list = "\n".join(f"{index}. {claim.get('text', '')}" for index, claim in enumerate(claims))
        practice_prompt = f'''Return JSON only with this exact shape:
{{"flashcards":[{{"question":str,"answer":str,"claimIds":[int]}}],"quiz":[{{"question":str,"options":[str,str,str,str],"answer":int,"explanation":str,"claimIds":[int]}}],"pyqs":[{{"year":int,"question":str,"difficulty":"easy|medium|hard","claimIds":[int]}}]}}.

Topic: {context['topic']['title']}. Build exam-grade practice for the lesson whose verified claims are listed below. Create exactly {flashcards} active-recall flashcards, {quiz} four-option quiz questions, and {pyqs} application or exam prompts.

Make the quiz discriminating: test the reasoning, not recall of a phrase. Every explanation must give the governing rule and say why the most tempting distractor is wrong. At least two prompts must require multi-step work. Every item needs claimIds referring to the numbered claims below, and must stay within what those claims support.

CLAIMS:
{claim_list}
'''

        def check_practice(package: Any) -> None:
            if not isinstance(package, dict) or not package.get("flashcards") or not package.get("quiz"):
                raise ValueError("the practice reply is missing flashcards or quiz items")

        deep = context.get("depth") == "deep"
        try:
            practice = self.run_agent("Practice Author", f"Write practice ({flashcards} cards, {quiz} quiz, {pyqs} prompts)", "Practice is generated against the finished claims so it can be harder and multi-step, in a response sized to fit.", lambda: self.rag.structured_generate(practice_prompt, validator=check_practice, long=deep), "structured_generate")
        except Exception:
            practice = {}
        for key in ("flashcards", "quiz", "pyqs"):
            if practice.get(key):
                self.state.artifacts[key] = practice[key]

    def compose_deep(self):
        """Three batched authoring passes: 16 sections, 5,000–5,550 words.

        Batch 1 lays the beginner on-ramp, batch 2 derives the mechanics,
        batch 3 builds senior judgment. Each claimIds set is batch-local and
        remapped on merge. A failed later batch degrades gracefully (the
        lesson still publishes if at least DEEP_MIN_SECTIONS sections and
        roughly 4,500 words landed); a shortfall triggers one expansion
        batch aimed at the missing word count.
        """
        context = self.state.context
        merged_sections: list[dict[str, Any]] = []
        merged_claims: list[dict[str, Any]] = []

        def batch_prompt(part: int, title: str, blueprint: list[str], words: str, count: int) -> str:
            numbered = "\n".join(f"{index + 1}. {item}" for index, item in enumerate(blueprint))
            return f'''You are the EduSwarm lesson author, {context['tone']}. Return JSON only with this exact shape:
{{"notes":{{"sections":[{{"heading":str,"body":str,"claimIds":[int]}}]}},"claims":[{{"text":str,"evidenceIds":[str,str]}}]}}.

Topic: {context['topic']['title']}. Learner level: {self.state.learner_level}. This is part {part} of 3 of the DEEP treatment ({title}). Write exactly {count} note sections totalling {words}. Cover these sections in this order:
{numbered}

{self.BEGINNER_RULES} Derive results rather than asserting them, and do not repeat a definition once given. Write 5 to 6 claims in total for this part, each atomically checkable, and give every section claimIds referring to THIS part's claims only (0-based). {self.citation_rule()} Output only the JSON object, keys in order notes, claims.

''' + self.evidence_block()

        for part, (title, blueprint, words) in enumerate(self.DEEP_BATCHES, start=1):
            prompt = batch_prompt(part, title, blueprint, words, len(blueprint))
            try:
                batch = self._author_notes_batch(prompt, 4, True, f"Write deep lesson part {part} of 3 ({len(blueprint)} sections)")
            except Exception:
                if part == 1:
                    raise
                continue
            self._merge_notes_batch(merged_sections, merged_claims, batch)

        if len(merged_sections) < DEEP_MIN_SECTIONS:
            raise RuntimeError(f"Notes Author: only {len(merged_sections)} usable deep sections landed; at least {DEEP_MIN_SECTIONS} are required")

        words_now = self._section_words(merged_sections)
        if words_now < DEEP_WORD_FLOOR:
            blueprint, per_section = self._deep_expansion_batch(DEEP_WORD_BUDGET - words_now)
            prompt = f'''You are the EduSwarm lesson author, {context['tone']}. Return JSON only with this exact shape:
{{"notes":{{"sections":[{{"heading":str,"body":str,"claimIds":[int]}}]}},"claims":[{{"text":str,"evidenceIds":[str,str]}}]}}.

Topic: {context['topic']['title']}. These extra sections extend a deep lesson that came in short ({words_now} of ~{DEEP_WORD_BUDGET} words). Write exactly {len(blueprint)} note sections totalling roughly {DEEP_WORD_BUDGET - words_now} words (about {per_section} words each). Cover, in order:
{chr(10).join(f"{index + 1}. {item}" for index, item in enumerate(blueprint))}

{self.BEGINNER_RULES} Write 4 to 5 claims for this part, each atomically checkable, with claimIds referring to THIS part's claims only (0-based). {self.citation_rule()} Output only the JSON object, keys in order notes, claims.

''' + self.evidence_block()
            try:
                batch = self._author_notes_batch(prompt, 3, True, "Expand the deep lesson to its full length")
                self._merge_notes_batch(merged_sections, merged_claims, batch)
            except Exception:
                pass

        self.state.artifacts["notes"] = {"sections": merged_sections[:DEEP_MAX_SECTIONS]}
        # claimIds were remapped against the full merged claim list before
        # any section trimming; practice() re-validates them regardless.
        self.state.artifacts["claims"] = merged_claims
        self._author_practice()
        self.state.current_node = "practice"


    def practice(self):
        """Curate/fill practice locally instead of making a second model call."""
        claims = self.state.artifacts.get("claims", [])
        valid_ids = list(range(len(claims)))
        if not valid_ids:
            # Honest synthesis mode: there is nothing to cite, so keep the
            # model's practice and give it empty provenance rather than failing
            # the whole lesson.
            target_cards, target_quiz, target_pyqs = self.state.context["practice_target"]
            sections = self.state.artifacts.get("notes", {}).get("sections", []) or []
            headings = [str(section.get("heading", "")) for section in sections if isinstance(section, dict)] or [self.state.context["topic"]["title"]]
            cards = [item for item in self.state.artifacts.get("flashcards", []) if isinstance(item, dict) and item.get("question") and item.get("answer")]
            for item in cards:
                item["claimIds"] = []
            while len(cards) < target_cards:
                heading = headings[len(cards) % len(headings)]
                cards.append({"question": f"Explain the key idea of “{heading}” in your own words.", "answer": f"See the lesson section: {heading}.", "claimIds": []})
            quiz = [item for item in self.state.artifacts.get("quiz", []) if isinstance(item, dict) and item.get("question") and isinstance(item.get("options"), list) and len(item["options"]) == 4]
            for item in quiz:
                item["claimIds"] = []
            while len(quiz) < target_quiz:
                heading = headings[len(quiz) % len(headings)]
                quiz.append({"question": f"Which section of this lesson covers “{heading}”?", "options": [heading, "An unrelated topic", "A section that was not written", "None of these"], "answer": 0, "explanation": "The lesson contains that exact section heading.", "claimIds": []})
            pyqs = [item for item in self.state.artifacts.get("pyqs", []) if isinstance(item, dict) and item.get("question")]
            for item in pyqs:
                item["claimIds"] = []
            while len(pyqs) < target_pyqs:
                heading = headings[len(pyqs) % len(headings)]
                pyqs.append({"year": datetime.now(timezone.utc).year, "question": f"Apply the idea from “{heading}” to a small example and justify each step.", "difficulty": ("easy", "medium", "hard")[len(pyqs) % 3], "claimIds": []})
            for index, section in enumerate(sections):
                if isinstance(section, dict):
                    section["claimIds"] = []
            self.state.artifacts.update({"flashcards": cards[:target_cards], "quiz": quiz[:target_quiz], "pyqs": pyqs[:target_pyqs]})
            self.run_agent("Practice Team", "Curate synthesis practice without citations", "No retrieved evidence exists, so provenance is empty and the lesson is labelled as synthesis.", lambda: {"flashcards": len(cards[:target_cards]), "quiz": len(quiz[:target_quiz]), "pyqs": len(pyqs[:target_pyqs]), "synthesis": True}, "local_practice_curator")
            self.state.current_node = "verify"
            return

        def claim_ids(item: dict[str, Any], fallback: int) -> list[int]:
            values = [int(value) for value in item.get("claimIds", []) if isinstance(value, int) or str(value).isdigit()]
            values = [value for value in values if value in valid_ids]
            return values or [fallback]

        def compact(text: str, length: int = 180) -> str:
            value = " ".join(str(text).split())
            return value if len(value) <= length else value[:length - 1].rstrip() + "…"

        target_cards, target_quiz, target_pyqs = self.state.context["practice_target"]
        cards = [item for item in self.state.artifacts.get("flashcards", []) if isinstance(item, dict) and item.get("question") and item.get("answer")]
        for index, item in enumerate(cards): item["claimIds"] = claim_ids(item, index % len(valid_ids))
        while len(cards) < target_cards:
            index = len(cards) % len(valid_ids); claim = claims[index]
            cards.append({"question": f"What is the key point about {self.state.context['topic']['title']}?", "answer": compact(claim.get("text", "")), "claimIds": [index]})

        quiz = [item for item in self.state.artifacts.get("quiz", []) if isinstance(item, dict) and item.get("question") and isinstance(item.get("options"), list) and len(item["options"]) == 4 and isinstance(item.get("answer"), int)]
        for index, item in enumerate(quiz): item["claimIds"] = claim_ids(item, index % len(valid_ids))
        while len(quiz) < target_quiz:
            index = len(quiz) % len(valid_ids); fact = compact(claims[index].get("text", ""))
            quiz.append({"question": f"Which statement is supported by the lesson on {self.state.context['topic']['title']}?", "options": [fact, "A claim that ignores the stated assumptions", "A conclusion from an unrelated topic", "A rule that contradicts the evidence"], "answer": 0, "explanation": "The first option restates a verified claim. The other options either drop its conditions, introduce unrelated material, or contradict the cited lesson evidence.", "claimIds": [index]})

        pyqs = [item for item in self.state.artifacts.get("pyqs", []) if isinstance(item, dict) and item.get("question")]
        for index, item in enumerate(pyqs): item["claimIds"] = claim_ids(item, index % len(valid_ids))
        while len(pyqs) < target_pyqs:
            index = len(pyqs) % len(valid_ids)
            pyqs.append({"year": datetime.now(timezone.utc).year, "question": f"Apply this claim to a small case and justify each step: {compact(claims[index].get('text', ''), 220)}", "difficulty": ("easy", "medium", "hard")[len(pyqs) % 3], "claimIds": [index]})

        # Retain the strongest sections if a provider ignored the compact
        # target, rather than publishing a slow three-page response. The floor
        # is enforced upstream by check_lesson_shape, so this only trims.
        deep = self.state.context.get("depth") == "deep"
        ceiling = DEEP_MAX_SECTIONS if deep else MAX_SECTIONS
        floor = DEEP_MIN_SECTIONS if deep else MIN_SECTIONS
        limit = ceiling if deep else max(floor, min(ceiling, self.state.context["section_target"]))
        sections = self.state.artifacts.get("notes", {}).get("sections", [])[:limit]
        for index, section in enumerate(sections):
            section["claimIds"] = claim_ids(section, index % len(valid_ids))
        self.state.artifacts["notes"]["sections"] = sections
        self.state.artifacts.update({"flashcards": cards[:target_cards], "quiz": quiz[:target_quiz], "pyqs": pyqs[:target_pyqs]})
        self.run_agent("Practice Team", "Curate claim-linked recall practice locally", "Reuse the one-call lesson output and deterministically fill any missing practice so publishing is faster and reliable.", lambda: {"flashcards": len(self.state.artifacts["flashcards"]), "quiz": len(self.state.artifacts["quiz"]), "pyqs": len(self.state.artifacts["pyqs"]), "curated_locally": True}, "local_practice_curator")
        self.state.current_node = "verify"

    def repair_citations(self) -> bool:
        """Ask the model once to re-cite its claims against the real chunk ids.

        Weaker free models routinely cite one chunk, invent an id, or use two
        chunks from the same source. That is a fixable formatting error, not a
        reason to throw away a good lesson — but the fix must come from the
        model, never from us silently attaching citations to a claim. If the
        repair also fails, verification stays failed (fail closed).
        """
        evidence = self.state.context["evidence"]
        mode = self.state.context.get("evidence_mode", "indexed")
        require_two_sources = mode in {"indexed", "local-kit", "curriculum-preview"}
        claims = self.state.artifacts.get("claims", [])
        if not claims or len(({item.get("source_id") for item in evidence})) < (2 if require_two_sources else 1):
            return False
        catalogue = "\n".join(f'- chunk_id "{item["chunk_id"]}" (source_id "{item["source_id"]}", {item["title"]})' for item in evidence)
        source_rule = (
            "Each claim must cite exactly two different chunk_ids that belong to two DIFFERENT source_ids."
            if require_two_sources else
            "Each claim must cite two different chunk_ids from the trusted authored corpus."
        )
        prompt = (
            'Return JSON only: {"claims": [{"text": str, "evidenceIds": [str, str]}]}.\n\n'
            "These claims were written from the evidence below but their citations are invalid. "
            "Re-cite every claim using ONLY the chunk_ids listed here. " + source_rule + " Keep the claim text and the claim "
            "order unchanged; if a claim genuinely cannot be supported by two chunks, rewrite its "
            "text so that it can be, without inventing facts.\n\n"
            f"VALID CHUNKS:\n{catalogue}\n\nCLAIMS TO RE-CITE:\n"
            + "\n".join(f"{index}. {claim.get('text', '')}" for index, claim in enumerate(claims))
        )
        valid_ids = {item["chunk_id"]: item.get("source_id") for item in evidence}

        def validator(package: Any) -> None:
            repaired = package.get("claims") if isinstance(package, dict) else None
            if not isinstance(repaired, list) or len(repaired) != len(claims):
                raise ValueError("the repair must return one entry per original claim")
            for claim in repaired:
                ids = list(dict.fromkeys(str(value) for value in (claim.get("evidenceIds") or []) if str(value).strip())) if isinstance(claim, dict) else []
                if len(ids) < 2 or not set(ids) <= set(valid_ids):
                    raise ValueError("every claim needs two valid chunk ids")
                if require_two_sources and len({valid_ids[item] for item in ids}) < 2:
                    raise ValueError("every claim needs two chunk ids from two different sources")
                claim["evidenceIds"] = ids

        try:
            repaired = self.rag.structured_generate(prompt, validator=validator)
        except Exception:
            return False
        for original, fixed in zip(claims, repaired["claims"]):
            original["evidenceIds"] = fixed["evidenceIds"]
            if str(fixed.get("text", "")).strip():
                original["text"] = str(fixed["text"]).strip()
        return True

    def verify(self):
        mode = self.state.context.get("evidence_mode", "indexed")
        result = self.run_agent("Fact-Checker", "Verify package", "Fail closed on incomplete evidence.", lambda: TOOLS.validate_package(self.state.artifacts, self.state.context["evidence"], mode), "validate_package")
        if result["status"] != "approved" and mode != "synthesis" and any("citation" in error or "source" in error for error in result["errors"]):
            # One bounded repair round: the model re-cites its own claims from
            # the real chunk list. We never invent a citation on its behalf.
            if self.run_agent("Fact-Checker", "Request corrected citations", "Invalid citations are a formatting failure; ask the author to re-cite before failing the topic.", lambda: {"repaired": self.repair_citations()}, "repair_citations")["repaired"]:
                result = self.run_agent("Fact-Checker", "Re-verify repaired package", "Fail closed if the repaired citations are still invalid.", lambda: TOOLS.validate_package(self.state.artifacts, self.state.context["evidence"], mode), "validate_package")
        self.state.verification = result
        self.state.current_node = "publish" if result["status"] == "approved" else "failed"
        self.state.error = "; ".join(result["errors"]) if result["status"] != "approved" else None
    def publish(self):
        self.state.artifacts.update({"topicId": self.state.topic_id, "title": self.state.context["topic"]["title"], "depth": self.state.context.get("depth", "standard"), "videos": [{"title": f"Trusted lecture search: {self.state.context['topic']['title']}", "url": "https://www.youtube.com/results?search_query=" + self.state.topic_id, "timestamp": "00:00"}], "verification": self.state.verification}); self.run_agent("Publisher", "Publish verified package", "Only approved packages are visible.", lambda: {"published": True}); self.state.current_node = "complete"
    def snapshot(self) -> dict[str, Any]:
        return {
            "node": self.state.current_node,
            "status": self.state.status,
            "topic_id": self.state.topic_id,
            "depth": self.state.depth,
            "context": self.state.context,
            "artifacts": self.state.artifacts,
            "evidence": self.state.sources,
            "verification": self.state.verification,
            "error": self.state.error,
            "iteration": self.state.iteration,
        }

    def build_graph(self, start_node: str = "dean"):
        graph = StateGraph(GraphState)

        def make_node(name: str):
            def run(_state: dict[str, Any]) -> dict[str, Any]:
                getattr(self, name)()
                return self.snapshot()

            return run

        for name in GRAPH_NODES:
            graph.add_node(name, make_node(name))
        graph.set_entry_point(start_node if start_node in GRAPH_NODES else "dean")
        graph.add_edge("dean", "research")
        graph.add_conditional_edges("research", lambda _state: "compose" if self.state.current_node == "compose" else END, {"compose": "compose", END: END})
        graph.add_edge("compose", "practice"); graph.add_edge("practice", "verify")
        graph.add_conditional_edges("verify", lambda _state: "publish" if self.state.current_node == "publish" else END, {"publish": "publish", END: END}); graph.add_edge("publish", END)
        return graph.compile(checkpointer=_CHECKPOINTER) if _CHECKPOINTER is not None else graph.compile()

    def execute(self, resume: bool = False):
        """Run the lesson graph synchronously (call via asyncio.to_thread).

        Fresh jobs start at the Dean. Resumed jobs re-enter at the node recorded
        in the durable checkpoint (`current_node`) instead of paying for the
        whole pipeline again — that is what makes /resume a resume.
        """
        config = {"configurable": {"thread_id": self.state.job_id}}
        # Item 10: registry + opportunistic thread prune on every execute.
        THREAD_TRACKER.register(self.state.job_id)
        THREAD_TRACKER.prune()
        try:
            if resume and self.state.current_node in GRAPH_NODES:
                graph = self.build_graph(start_node=self.state.current_node)
                resumed = False
                if _CHECKPOINTER is not None:
                    try:
                        snapshot = graph.get_state(config)
                        resumed = snapshot.values.get("node") not in (None, "start")
                    except Exception:
                        resumed = False
                if resumed:
                    graph.invoke(None, config)
                else:
                    graph.invoke(self.snapshot(), config)
            else:
                self.build_graph().invoke(self.snapshot(), config)
            self.state.status = "completed" if self.state.current_node == "complete" else "failed"; self.state.lease_until = None; self.event("Dean", "Agent graph completed" if self.state.status == "completed" else "Agent graph blocked", self.state.status)
        except Exception as exc:
            self.state.status = "failed"; self.state.error = str(exc); self.state.lease_until = None; self.event("Runtime", str(exc), "failed")
        self.save()

class AgentChatRequest(BaseModel):
    agent_id: str
    agent_name: str = "Specialist Tutor"
    agent_role: str = "Learning specialist"
    topic_id: str | None = None
    topic_title: str | None = None
    goal: str = "gate-cs"
    system: str = Field(default="", max_length=12000)
    messages: list[dict[str, str]] = Field(default_factory=list)

@app.post("/v1/agent-chat")
def agent_chat(request: AgentChatRequest):
    """Specialist chat: API-supplied system prompt + retrieved evidence."""
    question = ""
    for message in reversed(request.messages):
        text = str(message.get("content", message.get("text", ""))).strip()
        if message.get("role", "user") != "assistant" and text:
            question = text
            break
    if not question:
        raise HTTPException(422, "A learner message is required")

    topic = resolve_topic(request.topic_id or "") if request.topic_id else None
    topic_label = request.topic_title or (topic["title"] if topic else "a computer science topic")

    # Ground the answer in indexed knowledge when the topic has evidence.
    evidence: list[EvidenceChunk] = []
    if request.topic_id:
        try:
            evidence = OpenRouterRag().retrieve(f"{topic_label}: {question}", request.topic_id, limit=3)
        except Exception:
            evidence = []
    grounding = "\n\n".join(chunk.as_prompt() for chunk in evidence[:3])

    persona = {
        "socratic-tutor": "Guide with questions, expose assumptions, use small counterexamples, and never skip the learner's reasoning.",
        "pyq-coach": "Act as an exam strategist. Classify the question, identify the invariant, compare distractors, and teach time management.",
        "doubt-solver": "Debug the learner's understanding. Give one hint at a time, diagnose the exact failed assumption, then walk the full solution.",
        "code-reviewer": "Review code like a senior engineer. Cover correctness, edge cases, complexity, maintainability, and a concrete improvement.",
        "mock-examiner": "Coach exam temperament. Analyze accuracy, negative-mark leakage, pacing, and subject order for the next mock.",
        "revision-planner": "Design a realistic spaced-repetition plan based on confidence, errors, time budget, and the next measurable action.",
        "career-mentor": "Connect learning to careers. Map skills to roles, projects, and interview stories with a concrete ladder.",
    }.get(request.agent_id, "Teach clearly with examples and checks for understanding.")

    default_system = (
        f"You are {request.agent_name}, EduSwarm's {request.agent_role}. {persona}\n"
        f"The learner is studying \"{topic_label}\" in the {request.goal} universe.\n"
        "Answer the message they actually sent: quote the concept, option, or line of code they mentioned.\n"
        "Structure: Answer (1-2 sentences) / Why / Worked example or code / Trap / Next step.\n"
        "Never answer a concrete question with generic study advice. Under 300 words. No preamble."
    )
    system = request.system.strip() or default_system
    # Always re-anchor the lesson, even when the caller supplied its own prompt.
    if request.topic_id or request.topic_title:
        system += f'\n\nLesson anchor: "{topic_label}" in the {request.goal} universe.'
    if grounding:
        system += f"\n\nRetrieved evidence (cite it only when it actually answers the question):\n{grounding}"

    try:
        reply, model = OpenRouterRag().chat_with_model(request.messages[-12:], system)
        return {"reply": reply, "provider": llm_gateway.provider_name(), "model": model, "sources": sorted({chunk.title for chunk in evidence})}
    except Exception as exc:
        raise HTTPException(503, f"Agent provider unavailable: {exc}")


class DoubtSolveRequest(BaseModel):
    topic_id: str | None = None
    messages: list[dict[str, str]] = Field(default_factory=list)
    lesson_context: str = Field(default="", max_length=6000)


class StudyPlanRequest(BaseModel):
    goal: str = "gate-cs"
    daily_minutes: int = Field(default=60, ge=15, le=240)
    target_date: str | None = None
    weak_topics: list[str] = Field(default_factory=list)
    due_reviews: int = Field(default=0, ge=0)
    next_topic: str | None = None


class EvaluateCodeRequest(BaseModel):
    language: str = "javascript"
    code: str = Field(min_length=10, max_length=20000)
    problem: str = Field(default="General code review", max_length=4000)


class MockAnalysisRequest(BaseModel):
    course: str = "gate-cs"
    score: float = 0
    max_marks: float = 1
    accuracy: float = 0
    per_subject: list[dict[str, Any]] = Field(default_factory=list)
    mistakes: list[str] = Field(default_factory=list)
    # Exam autopsy (Sprint 2): quadrants, negative leakage, repair topics.
    autopsy: dict[str, Any] | None = None


class ReaderExtractRequest(BaseModel):
    """Already-guarded HTML from Express; extraction only, never fetching."""

    url: str = Field(min_length=8, max_length=2000, pattern=r"^https?://")
    html: str = Field(min_length=200, max_length=400_000)


class ChatRequest(BaseModel):
    """One Swarm Chat turn from Express (owner-scoped there)."""

    mode: str = Field(default="coach", pattern="^(coach|solve|quiz)$")
    messages: list[dict[str, str]] = Field(default_factory=list)
    topic_id: str | None = None
    topic_title: str | None = None
    goal: str = "gate-cs"
    lesson_context: str = Field(default="", max_length=8000)
    passage: str = Field(default="", max_length=4000)
    learner_context: dict[str, Any] = Field(default_factory=dict)
    pyq_pool: list[dict[str, Any]] = Field(default_factory=list)
    hint_level: int = Field(default=1, ge=1, le=4)
    # Current-turn learner attachments / server-built tutorial excerpts (§8).
    # Optional so older Express payloads still validate.
    attachments: list[dict[str, Any]] = Field(default_factory=list)
    tutorial_context: list[dict[str, Any]] = Field(default_factory=list)



class FeynmanRequest(BaseModel):
    topic_id: str = Field(min_length=1, max_length=200)
    topic_title: str = Field(default="this topic", max_length=300)
    text: str = Field(min_length=40, max_length=4000)
    key_terms: list[str] = Field(default_factory=list, max_length=40)
    lesson_excerpt: str = Field(default="", max_length=6000)


@app.post("/v1/chat")
def chat(request: ChatRequest):
    """Unified Dean chat: bounded ReAct over 4 ACI tools, then a streamed answer."""
    if not any(str(message.get("content", "")).strip() for message in request.messages):
        raise HTTPException(422, "A learner message is required")

    def events():
        try:
            turn = ChatTurn(
                mode=request.mode, messages=request.messages, topic_id=request.topic_id,
                topic_title=request.topic_title, goal=request.goal,
                lesson_context=request.lesson_context, passage=request.passage,
                learner_context=request.learner_context, pyq_pool=request.pyq_pool[:20],
                hint_level=request.hint_level,
                attachments=request.attachments, tutorial_context=request.tutorial_context,
            )
            for event in run_chat(turn, OpenRouterRag()):
                yield f"event: {event['type']}\ndata: {json.dumps(event, ensure_ascii=False)}\n\n"
        except Exception as exc:
            payload = {"type": "error", "message": str(exc)[:500]}
            yield f"event: error\ndata: {json.dumps(payload)}\n\n"
            done_payload = {"type": "done", "model": "", "mode": request.mode}
            yield f"event: done\ndata: {json.dumps(done_payload)}\n\n"

    return StreamingResponse(
        events(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "Connection": "keep-alive", "X-Accel-Buffering": "no"},
    )


@app.post("/v1/doubt-solve")
def doubt_solve(request: DoubtSolveRequest):
    """Answer a learner doubt grounded in retrieved evidence + lesson context."""
    question = ""
    for message in reversed(request.messages):
        text = str(message.get("content", message.get("text", ""))).strip()
        if message.get("role", "user") != "assistant" and text:
            question = text
            break
    if not question:
        raise HTTPException(422, "A learner question is required")
    try:
        rag = OpenRouterRag()
        evidence: list[EvidenceChunk] = []
        if request.topic_id:
            try:
                evidence = rag.retrieve(f"{resolve_topic(request.topic_id)['title']}: {question}", request.topic_id, limit=4)
            except Exception:
                evidence = []
        grounding = "\n\n".join(chunk.as_prompt() for chunk in evidence) if evidence else "No indexed evidence available; rely on the lesson context and first principles."
        system = (
            "You are EduSwarm's Doubt Solver. Resolve the doubt precisely.\n"
            f"Topic: {resolve_topic(request.topic_id)['title'] if request.topic_id else 'general'}\n"
            f"Lesson context:\n{request.lesson_context or '(none provided)'}\n\n"
            f"Retrieved evidence:\n{grounding}\n\n"
            "Format: start with the direct answer in one or two sentences, then a short worked explanation, "
            "then the trap to avoid. If the question is ambiguous, state your assumption explicitly."
        )
        reply = rag.chat(request.messages[-8:], system)
        return {"reply": reply, "provider": llm_gateway.provider_name(), "sources": sorted({chunk.title for chunk in evidence})}
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(503, f"Agent provider unavailable: {exc}")


@app.post("/v1/study-plan")
def study_plan(request: StudyPlanRequest):
    """Generate a time-boxed daily plan as structured JSON."""
    prompt = (
        'Return JSON only with {"totalMinutes": int, "intensity": "steady|focused|sprint", '
        '"blocks": [{"kind": str, "title": str, "detail": str, "minutes": int}]}. '
        f"Design today's study plan for a {request.goal} learner with {request.daily_minutes} minutes. "
        f"Weak topics: {request.weak_topics or ['none reported']}. "
        f"Due flashcard reviews: {request.due_reviews}. "
        f"Next new topic: {request.next_topic or 'syllabus order'}. "
        f"Target exam/career date: {request.target_date or 'not set'}. "
        "Rules: blocks must sum to at most daily minutes; put spaced review first when due; "
        "include exactly one new-topic block when one is available; keep titles concrete."
    )
    try:
        plan = OpenRouterRag().structured_generate(prompt)
    except Exception as exc:
        raise HTTPException(503, f"Agent provider unavailable: {exc}")
    blocks = plan.get("blocks") if isinstance(plan, dict) else None
    if not blocks:
        raise HTTPException(502, "The planner returned an empty plan")
    total = sum(int(block.get("minutes", 0)) for block in blocks if isinstance(block, dict))
    return {"totalMinutes": total or request.daily_minutes, "intensity": str(plan.get("intensity", "steady")), "blocks": blocks, "provider": llm_gateway.provider_name()}



@app.post("/v1/feynman")
def feynman(request: FeynmanRequest):
    """Teach-back grading: structured LLM rubric with a deterministic fallback."""
    from app.feynman import grade_teachback

    return grade_teachback(
        request.text, request.topic_title, request.key_terms, request.lesson_excerpt, OpenRouterRag(),
    )


@app.post("/v1/evaluate-code")
def evaluate_code(request: EvaluateCodeRequest):
    """Rubric-based code review as structured JSON."""
    prompt = (
        'Return JSON only with {"verdict": str, "score": int (0-100), "findings": [str], '
        '"strengths": [str], "complexity": str, "corrected_code": str | null, "adversarial_inputs": [str]}. '
        f"Review this {request.language} solution for: {request.problem}\n\n```{request.language}\n{request.code}\n```\n\n"
        "Be specific: name the failing input for each finding, state worst-case time/space, "
        "and provide corrected code only when a real defect exists. "
        "Also propose up to 5 minimal adversarial inputs (stdin text, literal values, or short call "
        "expressions — each at most 120 characters) most likely to break this code: edge sizes, "
        "empty/zero inputs, unsorted adversaries, and boundary values."
    )
    try:
        review = OpenRouterRag().structured_generate(prompt)
    except Exception as exc:
        raise HTTPException(503, f"Agent provider unavailable: {exc}")
    if not isinstance(review, dict) or "verdict" not in review:
        raise HTTPException(502, "The reviewer returned an invalid report")
    review["provider"] = llm_gateway.provider_name()
    return review


@app.post("/v1/reader/extract")
def reader_extract(request: ReaderExtractRequest):
    """Tier-4 extraction (Trafilatura, stdlib fallback) over guarded HTML.

    Express owns fetching (SSRF, robots, allowlist, size caps); this endpoint
    only extracts, so it can never be used as a fetching proxy.
    """
    from app.reader_extract import extract_article

    return extract_article(request.html, request.url)


@app.post("/v1/mock-analysis")
def mock_analysis(request: MockAnalysisRequest):
    """Turn a mock score split into strengths, weaknesses, and next steps."""
    autopsy_note = ""
    if request.autopsy:
        autopsy_note = (
            f" Exam autopsy: quadrants={json.dumps(request.autopsy.get('quadrants') or {})}, "
            f"negative leakage={request.autopsy.get('negativeLeakage')}, "
            f"repair topics={request.autopsy.get('repairTopics') or []}, "
            f"recommendations={request.autopsy.get('recommendations') or []}. "
            "Name the dominant leak (careless-fast vs conceptual-slow) in the summary."
        )
    prompt = (
        'Return JSON only with {"summary": str, "strengths": [str], "weaknesses": [str], "next_steps": [str]}. '
        f"Analyze this {request.course} mock: score {request.score}/{request.max_marks}, accuracy {request.accuracy}%. "
        f"Per-subject split: {json.dumps(request.per_subject) or 'not provided'}. "
        f"Recent mistake topics: {request.mistakes or ['none']}.{autopsy_note} "
        "Give exam-temperament advice: question order, time budget, and which two topics to repair before the next mock."
    )
    try:
        analysis = OpenRouterRag().structured_generate(prompt)
    except Exception as exc:
        raise HTTPException(503, f"Agent provider unavailable: {exc}")
    if not isinstance(analysis, dict) or "next_steps" not in analysis:
        raise HTTPException(502, "The examiner returned an invalid analysis")
    analysis["provider"] = llm_gateway.provider_name()
    return analysis


@app.get("/v1/knowledge/search")
def knowledge_search(q: str, topic_id: str | None = None, limit: int = 6):
    """Hybrid knowledge search (works with Qdrant alone — no LLM key needed)."""
    if len(q.strip()) < 2:
        raise HTTPException(422, "Query must be at least 2 characters")
    try:
        chunks = OpenRouterRag().search(q.strip(), topic_id=topic_id, limit=max(1, min(12, limit)))
    except Exception as exc:
        raise HTTPException(503, f"Knowledge search unavailable: {exc}")
    return {"query": q.strip(), "chunks": [chunk.__dict__ for chunk in chunks]}


async def launch_agent(state: JobState, resume: bool = False):
    """Run blocking LangGraph/provider work outside FastAPI's event loop.

    No nested `asyncio.run`: the graph is synchronous and runs in a worker
    thread, which is exactly the boundary it needs.
    """
    await asyncio.to_thread(AgentGraph(state).execute, resume)

def _cached_chain(rag: Any) -> list[str]:
    try:
        return rag.model_chain(fetch=False)
    except TypeError:  # test doubles keep the old zero-argument signature
        return rag.model_chain()
    except Exception:
        return []


@app.get("/health")
def health():
    rag = OpenRouterRag()
    return {
        "ok": True, "service": "agent-runtime", "mode": "langgraph-byo-fts5",
        "configured": _runtime_configured(),
        "runtimeSecretConfigured": bool(_runtime_secret()),
        "providerConfigured": bool(llm_gateway.api_key()),
        "provider": llm_gateway.provider_name(),
        "modelConfigured": bool(llm_gateway.configured_models()),
        "model": getattr(getattr(rag, "settings", None), "model", ""),
        # Cached catalogue only: the health check must never wait on a live
        # provider request.
        "models": (_cached_chain(rag)[:4] if hasattr(rag, "model_chain") else []),
    }


@app.get("/ready")
def ready():
    if not llm_gateway.api_key():
        raise HTTPException(503, "LLM_API_KEY (or OPENROUTER_API_KEY) is not configured")
    try:
        stats = authored_corpus().stats()
    except Exception as exc:
        raise HTTPException(503, f"The authored corpus is not ready: {exc}")
    # Qdrant is an optional acceleration tier, not a readiness dependency.
    # Probe it only when explicitly configured: constructing the client
    # imports the SDK (tens of MB) and would stall the health gate otherwise.
    qdrant_ready = False
    if os.getenv("QDRANT_URL", "").strip():
        try:
            OpenRouterRag().qdrant.get_collections()
            qdrant_ready = True
        except Exception:
            qdrant_ready = False
    return {"ok": True, "service": "agent-runtime", "mode": "langgraph-byo-fts5", "authoredCorpus": stats, "qdrant": qdrant_ready, "configured": _runtime_configured(), "runtimeSecretConfigured": bool(_runtime_secret())}
@app.post("/v1/knowledge/documents", status_code=202)
def ingest_document(document: KnowledgeDocument):
    try: chunks = OpenRouterRag().ingest(**document.model_dump())
    except Exception as exc: raise HTTPException(503, f"Knowledge ingestion unavailable: {exc}")
    return {"source_id": document.source_id, "chunks": chunks}
@app.post("/v1/topic-jobs", status_code=202)
async def create_job(job: TopicJob, background_tasks: BackgroundTasks):
    # Item 10: bound the job-file directory on the create path.
    try:
        prune_old_job_files(force_count=True)
    except Exception:
        pass
    existing = STORE.load(job.job_id)
    if existing and existing.status in {"running", "completed"}: return asdict(existing)
    state = existing or JobState(**job.model_dump())
    if not STORE.claim(state): return asdict(STORE.load(job.job_id) or state)
    asyncio.create_task(launch_agent(state)); return asdict(state)
@app.get("/v1/topic-jobs/{job_id}")
def get_job(job_id: str):
    try: state = STORE.load(job_id)
    except ValueError: raise HTTPException(404, "Job not found")
    if not state: raise HTTPException(404, "Job not found")
    result = asdict(state); result["package"] = state.artifacts if state.status == "completed" else None; return result
@app.get("/v1/topic-jobs/{job_id}/trace")
def get_trace(job_id: str):
    state = STORE.load(job_id)
    if not state: raise HTTPException(404, "Job not found")
    return {"job_id": job_id, "trace": state.trace, "checkpoints": state.iteration}
@app.post("/v1/topic-jobs/{job_id}/resume", status_code=202)
async def resume_job(job_id: str, background_tasks: BackgroundTasks):
    state = STORE.load(job_id)
    if not state: raise HTTPException(404, "Job not found")
    if state.status == "completed": return asdict(state)
    if not STORE.claim(state): return {"job_id": job_id, "status": "running"}
    asyncio.create_task(launch_agent(state, resume=True)); return {"job_id": job_id, "resumed_from": state.current_node, "status": "queued"}
