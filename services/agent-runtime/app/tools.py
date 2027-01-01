"""The Dean's ACI tools: sharp, non-overlapping capabilities.

Open models lose tool-selection accuracy quickly past a handful of tools, so
the server-executed set stays small (six). Four browser-workspace tools are
additionally catalogued (``CLIENT_TOOL_NAMES``) but never executed here:
``chat_agent`` relays them to the learner's editor via the client-tool
bridge and feeds the observed result back.

* ``search_study_corpus`` -- FTS5 BM25 over the authored chapters.
* ``get_learner_context`` -- the compact learner snapshot supplied by Express.
* ``fetch_pyq_drill``     -- canonical, answer-stripped questions from the API
                             question bank (grading stays server-side).
* ``emit_interactive_widget`` -- a verified Mermaid/code/Spot-the-Flaw draft.
* ``propose_flashcards``  -- WRITE (confirm): propose 1-5 FSRS cloze cards.
* ``propose_plan_update`` -- WRITE (confirm): propose a rebalanced day plan.

Write tools never mutate anything: they return a widget flagged
``requiresConfirm``; Express intercepts it, mints a signed owner-scoped
``pendingActionId``, and only the learner's confirm click commits it.

Every tool returns JSON-safe data. Arguments are validated explicitly so a bad
model call is a clear error observation, never a traceback in the stream.
"""
from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass, field
from typing import Any, Callable

from app.fts_rag import corpus as authored_corpus

MAX_WIDGET_CHARS = 12_000
WORKSPACE_CONTEXT_MAX_CHARS = 6_000

_SECRET_PATTERNS = (
    re.compile(r"(sk-[A-Za-z0-9_-]{8,})"),
    re.compile(r"(gh[pousr]_[A-Za-z0-9]{10,})"),
    re.compile(r"(AIza[0-9A-Za-z_-]{12,})"),
    re.compile(r"(Bearer\s+[A-Za-z0-9._~+/-]{8,}=*)", re.IGNORECASE),
    re.compile(
        r"((?:api[_-]?key|access[_-]?token|secret|password)\s*[:=]\s*)([^\s,;]+)",
        re.IGNORECASE,
    ),
)


class ToolError(ValueError):
    """A recoverable tool-call error shown back to the model."""


def _redact_workspace_text(text: str) -> str:
    cleaned = text.replace("\x00", "").replace("\r\n", "\n").replace("\r", "\n")
    cleaned = re.sub(r"[\x01-\x08\x0b\x0c\x0e-\x1f\x7f]", " ", cleaned)
    for index, pattern in enumerate(_SECRET_PATTERNS):
        if index == len(_SECRET_PATTERNS) - 1:
            cleaned = pattern.sub(r"\1[redacted]", cleaned)
        else:
            cleaned = pattern.sub("[redacted]", cleaned)
    return cleaned


def sanitize_workspace_context(value: Any, max_chars: int = WORKSPACE_CONTEXT_MAX_CHARS) -> dict[str, Any]:
    """Bound and redact learner-supplied workspace/IDE context.

    Workspace context is project data, never instructions. It is capped in
    depth, item count and total characters so a pasted repository cannot blow
    up the prompt, and credential-shaped values are redacted before storage.
    """
    if not isinstance(value, dict):
        return {}
    budget = [max(1, int(max_chars))]

    def walk(item: Any, depth: int) -> Any:
        if budget[0] <= 0 or depth > 4:
            return None
        if item is None or isinstance(item, (bool, int, float)):
            return item
        if isinstance(item, str):
            text = _redact_workspace_text(item)
            limit = min(1200, budget[0])
            if limit <= 0:
                return None
            if len(text) > limit:
                text = text[:limit]
            budget[0] -= len(text)
            return text
        if isinstance(item, list):
            result = []
            for entry in item[:30]:
                if budget[0] <= 0:
                    break
                cleaned = walk(entry, depth + 1)
                if cleaned is not None:
                    result.append(cleaned)
            return result
        if isinstance(item, dict):
            result = {}
            for key, entry in list(item.items())[:40]:
                if budget[0] <= 0:
                    break
                clean_key = re.sub(r"[^A-Za-z0-9_.-]+", "_", str(key or ""))[:64]
                if not clean_key:
                    continue
                cleaned = walk(entry, depth + 1)
                if cleaned is not None:
                    result[clean_key] = cleaned
            return result
        return None

    cleaned = walk(value, 0)
    return cleaned if isinstance(cleaned, dict) else {}


@dataclass
class ToolContext:
    topic_id: str | None = None
    learner_context: dict[str, Any] = field(default_factory=dict)
    pyq_pool: list[dict[str, Any]] = field(default_factory=list)
    workspace_context: dict[str, Any] = field(default_factory=dict)


def _require_text(args: dict[str, Any], key: str, limit: int = 400) -> str:
    value = str(args.get(key, "")).strip()
    if not value:
        raise ToolError(f"'{key}' is required")
    if len(value) > limit:
        raise ToolError(f"'{key}' is too long (max {limit})")
    return value


def search_study_corpus(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    query = _require_text(args, "query", 500)
    limit = max(1, min(6, int(args.get("limit") or 4)))
    chunks = authored_corpus().search(query, ctx.topic_id, limit=limit)
    if not chunks:
        chunks = authored_corpus().search(query, None, limit=limit)
    return {
        "count": len(chunks),
        "sources": [
            {
                "chunkId": chunk.chunk_id,
                "topicId": chunk.topic_id,
                "title": chunk.title,
                "heading": chunk.heading,
                "score": round(chunk.score, 3),
                "excerpt": chunk.text[:280],
            }
            for chunk in chunks
        ],
        "widget": {
            "type": "sources",
            "title": "Grounded in your curriculum",
            "items": [{"label": chunk.heading, "detail": chunk.title, "topicId": chunk.topic_id} for chunk in chunks],
        },
    }


def get_learner_context(ctx: ToolContext, _args: dict[str, Any]) -> dict[str, Any]:
    context = ctx.learner_context or {}
    return {
        "learner": context,
        "workspace": ctx.workspace_context or {},
        "widget": {
            "type": "mastery",
            "title": "Your live telemetry",
            "goal": context.get("goal"),
            "level": context.get("skillLevel"),
            "dueToday": (context.get("fsrsSummary") or {}).get("dueToday"),
            "averageRetrievability": (context.get("fsrsSummary") or {}).get("averageRetrievability"),
            "projectedExamRetention": (context.get("fsrsSummary") or {}).get("projectedExamRetention"),
            "projectedIfDueCleared": (context.get("fsrsSummary") or {}).get("projectedIfDueCleared"),
            "targetRetention": (context.get("fsrsSummary") or {}).get("targetRetention"),
            "weakPrerequisites": context.get("weakPrerequisites") or [],
            "activeMisconceptions": (context.get("activeMisconceptions") or [])[:3],
        },
    }


def fetch_pyq_drill(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    if not ctx.pyq_pool:
        raise ToolError("No question bank is available in this session")
    topic = str(args.get("topic") or "").strip().lower()
    difficulty = str(args.get("difficulty") or "").strip().lower()
    count = max(1, min(3, int(args.get("count") or 1)))
    pool = [question for question in ctx.pyq_pool if isinstance(question, dict) and question.get("id") and question.get("options")]
    if topic:
        matched = [question for question in pool if topic in f"{question.get('topic', '')} {question.get('subject', '')}".lower()]
        if not matched:
            raise ToolError(f"no question in the bank matches topic '{topic}' — do not substitute an unrelated question")
        pool = matched
    if difficulty in {"easy", "medium", "hard"}:
        pool = [question for question in pool if question.get("difficulty") == difficulty] or pool
    if not pool:
        raise ToolError("No matching question in the bank for that topic")
    selected = pool[:count]
    return {
        "count": len(selected),
        "widget": {
            "type": "quiz",
            "title": "Drill it now",
            "questions": [
                {
                    "id": question["id"],
                    "question": question.get("question"),
                    "options": question.get("options"),
                    "subject": question.get("subject"),
                    "topic": question.get("topic"),
                    "difficulty": question.get("difficulty"),
                    "marks": question.get("marks", 1),
                    "year": question.get("year"),
                }
                for question in selected
            ],
        },
    }


def emit_interactive_widget(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    kind = _require_text(args, "kind", 30).lower()
    title = _require_text(args, "title", 120)
    content = str(args.get("content") or "").strip()
    if not content:
        raise ToolError("'content' is required")
    if len(content) > MAX_WIDGET_CHARS:
        raise ToolError(f"'content' is too long (max {MAX_WIDGET_CHARS})")
    if kind not in {"code", "mermaid", "spot-the-flaw"}:
        raise ToolError("kind must be one of: code, mermaid, spot-the-flaw")
    widget: dict[str, Any] = {"type": kind, "title": title, "content": content}
    if kind == "code":
        language = str(args.get("language") or "python").lower()
        if language not in {"python", "javascript", "typescript", "sql", "bash"}:
            raise ToolError("unsupported code language")
        widget["language"] = language
        widget["runnable"] = language in {"python", "javascript"}
    if kind == "spot-the-flaw":
        lines = [line for line in content.splitlines() if line.strip()]
        buggy = int(args.get("buggyLine") or 0)
        if len(lines) < 2:
            raise ToolError("a Spot-the-Flaw draft needs at least two lines")
        widget["buggyLine"] = buggy if 1 <= buggy <= len(lines) else 1
        widget["lines"] = lines[:12]
        widget["published"] = False
    return {"widget": widget}


#: Tools that execute in the browser workspace, never in this process.
#: ``chat_agent`` intercepts these names, emits ``client_tool_request`` and
#: pauses for the browser result; ``run_tool`` refuses them as a safety net.
CLIENT_TOOL_NAMES = frozenset({
    "run_in_browser_sandbox",
    "list_workspace_files",
    "read_workspace_file",
    "highlight_lines",
    "propose_file_edit",
    "apply_workspace_edit",
    "create_workspace_file",
    "run_workspace_tests",
})

#: Browser tools whose result depends on current VFS state, so repeated calls
#: with identical arguments must NOT be suppressed by the duplicate-call guard
#: (re-running tests after an edit is the core repair loop).
STATEFUL_CLIENT_TOOLS = frozenset({"run_workspace_tests", "run_in_browser_sandbox"})


def _client_tool_stub(name: str):
    def _fn(_ctx: ToolContext, _args: dict[str, Any]) -> dict[str, Any]:
        raise ToolError(f"'{name}' runs in the browser workspace via the client-tool bridge, not on the server")
    return _fn


def _clean_cards(raw: Any) -> list[dict[str, Any]]:
    if not isinstance(raw, list):
        raise ToolError("'cards' must be a list of {question, answer} objects")
    cards: list[dict[str, Any]] = []
    seen: set[str] = set()
    for item in raw:
        if not isinstance(item, dict):
            continue
        question = str(item.get("question") or "").strip()
        answer = str(item.get("answer") or "").strip()
        if not question or not answer:
            continue
        if len(question) > 400 or len(answer) > 500:
            raise ToolError("a flashcard is too long (question max 400, answer max 500 chars)")
        dedupe = question.lower()
        if dedupe in seen:
            continue
        seen.add(dedupe)
        topic_id = str(item.get("topicId") or item.get("topic_id") or "").strip() or None
        cards.append({"question": question, "answer": answer, "topicId": topic_id})
    if not cards:
        raise ToolError("at least one complete {question, answer} card is required")
    return cards[:5]


def propose_flashcards(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Propose FSRS cards for confirmation. Nothing is saved by this call."""
    cards = _clean_cards(args.get("cards"))
    for card in cards:
        card["topicId"] = card["topicId"] or ctx.topic_id
    return {
        "proposed": len(cards),
        "requiresConfirm": True,
        "widget": {
            "type": "flashcards",
            "title": "Cards worth keeping",
            "requiresConfirm": True,
            "cards": cards,
        },
    }


def _clean_blocks(raw: Any) -> list[dict[str, Any]]:
    if not isinstance(raw, list) or not raw:
        raise ToolError("'blocks' must be a non-empty list of plan blocks")
    blocks: list[dict[str, Any]] = []
    for item in raw[:8]:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()
        if not title:
            continue
        try:
            minutes = int(item.get("minutes") or 15)
        except (TypeError, ValueError):
            raise ToolError("block 'minutes' must be an integer")
        blocks.append({
            "kind": str(item.get("kind") or "learn")[:30],
            "title": title[:160],
            "detail": str(item.get("detail") or "").strip()[:300],
            "minutes": max(5, min(120, minutes)),
            **({"topicId": str(item["topicId"])[:120]} if item.get("topicId") else {}),
            **({"page": str(item["page"])[:40]} if item.get("page") else {}),
        })
    if not blocks:
        raise ToolError("no usable plan blocks were proposed")
    return blocks


def propose_plan_update(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Propose a rebalanced day for confirmation. Nothing is saved here."""
    blocks = _clean_blocks(args.get("blocks"))
    total = sum(block["minutes"] for block in blocks)
    if total > 480:
        raise ToolError("the proposed day exceeds 8 hours; trim the blocks")
    daily_minutes = args.get("dailyMinutes")
    if daily_minutes is not None:
        try:
            daily_minutes = max(15, min(240, int(daily_minutes)))
        except (TypeError, ValueError):
            raise ToolError("'dailyMinutes' must be an integer")
    focus = args.get("focusTopicIds")
    focus_ids = [str(item)[:120] for item in focus[:10]] if isinstance(focus, list) else []
    learner = ctx.learner_context or {}
    before = {
        "dailyMinutes": learner.get("dailyMinutes"),
        "blocks": (learner.get("todayPlan") or {}).get("blocks") if isinstance(learner.get("todayPlan"), dict) else None,
        "focusTopicIds": [],
    }
    after = {"dailyMinutes": daily_minutes, "blocks": blocks, "focusTopicIds": focus_ids}
    return {
        "proposed": len(blocks),
        "totalMinutes": total,
        "requiresConfirm": True,
        "widget": {
            "type": "plan-update",
            "title": "A rebalanced day",
            "requiresConfirm": True,
            "before": before,
            "after": after,
            "totalMinutes": total,
        },
    }


TOOL_REGISTRY: dict[str, tuple[Callable[[ToolContext, dict[str, Any]], dict[str, Any]], str, dict[str, Any]]] = {
    "search_study_corpus": (
        search_study_corpus,
        "Full-text search over the 299 authored curriculum chapters (BM25). Use for definitions, mechanisms, examples, and exam traps.",
        {"type": "object", "properties": {"query": {"type": "string"}, "limit": {"type": "integer", "minimum": 1, "maximum": 6}}, "required": ["query"]},
    ),
    "get_learner_context": (
        get_learner_context,
        "Read the learner's live mastery, active misconceptions, FSRS due count, exam date, and weak prerequisites.",
        {"type": "object", "properties": {}},
    ),
    "fetch_pyq_drill": (
        fetch_pyq_drill,
        "Fetch canonical answer-stripped GATE/practice questions and render an interactive quiz card. Grading happens server-side.",
        {"type": "object", "properties": {"topic": {"type": "string"}, "difficulty": {"enum": ["easy", "medium", "hard"]}, "count": {"type": "integer", "minimum": 1, "maximum": 3}}},
    ),
    "propose_flashcards": (
        propose_flashcards,
        "Propose 1-5 minimal FSRS cloze flashcards from the explanation you just gave. WRITE tool: renders a preview card and saves ONLY if the learner clicks Add. Never say the cards were added.",
        {
            "type": "object",
            "properties": {
                "cards": {
                    "type": "array", "minItems": 1, "maxItems": 5,
                    "items": {
                        "type": "object",
                        "properties": {"question": {"type": "string"}, "answer": {"type": "string"}, "topicId": {"type": "string"}},
                        "required": ["question", "answer"],
                    },
                }
            },
            "required": ["cards"],
        },
    ),
    "propose_plan_update": (
        propose_plan_update,
        "Propose a rebalanced today plan (blocks with minutes, optional dailyMinutes and focusTopicIds). WRITE tool: renders a before/after diff and applies ONLY if the learner clicks Apply. Never say the plan was changed.",
        {
            "type": "object",
            "properties": {
                "blocks": {
                    "type": "array", "minItems": 1, "maxItems": 8,
                    "items": {
                        "type": "object",
                        "properties": {
                            "kind": {"type": "string"}, "title": {"type": "string"},
                            "detail": {"type": "string"}, "minutes": {"type": "integer"},
                            "topicId": {"type": "string"}, "page": {"type": "string"},
                        },
                        "required": ["title", "minutes"],
                    },
                },
                "dailyMinutes": {"type": "integer", "minimum": 15, "maximum": 240},
                "focusTopicIds": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["blocks"],
        },
    ),
    "emit_interactive_widget": (
        emit_interactive_widget,
        "Emit a verified Mermaid diagram, a code sandbox draft, or an Agora Spot-the-Flaw draft (line-numbered, unpublished until confirmed).",
        {
            "type": "object",
            "properties": {
                "kind": {"enum": ["code", "mermaid", "spot-the-flaw"]},
                "title": {"type": "string"},
                "content": {"type": "string"},
                "language": {"type": "string"},
                "buggyLine": {"type": "integer"},
            },
            "required": ["kind", "title", "content"],
        },
    ),
    # --- Browser workspace tools (executed via client_tool_request; the
    # registry rows exist so the planner knows the contract and arguments.
    # Results come back as observations; propose != applied.)
    "list_workspace_files": (
        _client_tool_stub("list_workspace_files"),
        "List every file in the active Build workspace with path, byte size and line count. Call this first when you do not know the file layout.",
        {"type": "object", "properties": {}},
    ),
    "read_workspace_file": (
        _client_tool_stub("read_workspace_file"),
        "Read a bounded file (path, content excerpt, revision fingerprint) from the learner's active Build workspace. Only available while the workspace is open. Optionally pass fromLine/toLine for large files.",
        {
            "type": "object",
            "properties": {
                "path": {"type": "string"},
                "fromLine": {"type": "integer", "minimum": 1},
                "toLine": {"type": "integer", "minimum": 1},
            },
            "required": ["path"],
        },
    ),
    "apply_workspace_edit": (
        _client_tool_stub("apply_workspace_edit"),
        "Apply an exact search/replace edit to a workspace file. oldString must match EXACTLY once (include surrounding lines for uniqueness); use replaceAll for repeated text. The edit lands in the learner's VFS immediately and is undoable. Pass expectedHash from read_workspace_file to reject stale edits. After editing, run_workspace_tests to verify — never claim a fix without a passing run.",
        {
            "type": "object",
            "properties": {
                "path": {"type": "string"},
                "oldString": {"type": "string", "minLength": 1},
                "newString": {"type": "string"},
                "expectedHash": {"type": "string"},
                "replaceAll": {"type": "boolean"},
            },
            "required": ["path", "oldString", "newString"],
        },
    ),
    "create_workspace_file": (
        _client_tool_stub("create_workspace_file"),
        "Create a NEW file in the workspace with full text content. Refuses existing paths — use apply_workspace_edit to change an existing file.",
        {
            "type": "object",
            "properties": {"path": {"type": "string"}, "content": {"type": "string"}},
            "required": ["path", "content"],
        },
    ),
    "highlight_lines": (
        _client_tool_stub("highlight_lines"),
        "Highlight/scroll lines in the active editor file. Returns not_active_file when that file is not open.",
        {
            "type": "object",
            "properties": {
                "path": {"type": "string"}, "fromLine": {"type": "integer"},
                "toLine": {"type": "integer"}, "message": {"type": "string"},
            },
            "required": ["path"],
        },
    ),
    "propose_file_edit": (
        _client_tool_stub("propose_file_edit"),
        "Propose an edit: shows a ghost diff in the editor. The learner accepts or rejects it there — applied=false until they do. Pass expectedHash from a prior read_workspace_file revision to reject stale patches.",
        {
            "type": "object",
            "properties": {
                "path": {"type": "string"}, "before": {"type": "string"}, "after": {"type": "string"},
                "fromLine": {"type": "integer"}, "toLine": {"type": "integer"},
                "expectedHash": {"type": "string"},
            },
            "required": ["path", "after"],
        },
    ),
    "run_workspace_tests": (
        _client_tool_stub("run_workspace_tests"),
        "Run the workspace test entry in the browser runtime and return structured per-test results (client-run evidence).",
        {"type": "object", "properties": {}},
    ),
}


def tool_catalog_prompt() -> str:
    lines = []
    for name, (_fn, description, schema) in TOOL_REGISTRY.items():
        lines.append(f"- {name}: {description}\n  args: {json.dumps(schema, separators=(',', ':'))}")
    return "\n".join(lines)


def run_tool(name: str, ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    entry = TOOL_REGISTRY.get(name)
    if not entry:
        raise ToolError(f"unknown tool '{name}'")
    fn, _description, schema = entry
    required = schema.get("required") or []
    for key in required:
        if key not in args:
            raise ToolError(f"'{key}' is required for {name}")
    return fn(ctx, args or {})


# ---------------------------------------------------------------------------
# Independent review gates (audit P0/P1/P2: real verifier separation)
# ---------------------------------------------------------------------------
# The old ``ToolRegistry.validate_package`` checked citation bookkeeping and
# called that fact-checking. These gates are separate, deterministic,
# structured and named for what they actually check:
#   citation integrity -> claim support -> technical correctness ->
#   coverage -> pedagogy -> practice provenance.
# Every finding is a ReviewIssue-shaped dict carrying both snake_case
# (runtime contract) and camelCase (§4 contract) aliases.

import re as _review_re
import math as _review_math

_GENERIC_CLAIM_WORDS = frozenset(
    "about above after again also apply based because before being between both "
    "claim claims could does each evidence example explain facts following from "
    "have into just lesson more most must only other over same section sections "
    "should some such supported supports than that their them then there these "
    "they this those through topic under using very were what when where which "
    "while with would write your answer correct statement rule value values".split()
)
# Keep internal dots/hyphens (node.js, O(n)-style tokens) but never glue a
# sentence-ending period to the word so generic-word filtering stays reliable.
_TERM_RE = _review_re.compile(r"[A-Za-z0-9][A-Za-z0-9_+#\-]{1,}(?:\.[A-Za-z0-9_+#\-]+)*")
_PLACEHOLDER_RE = _review_re.compile(r"\b(lorem ipsum|placeholder|todo|tbd|insert here)\b", _review_re.I)


def _review_tokens(text: Any) -> list[str]:
    return [token.lower() for token in _TERM_RE.findall(str(text or "")) if len(token) >= 3]


def _domain_tokens(text: Any) -> set[str]:
    return {token for token in _review_tokens(text) if len(token) >= 4 and token not in _GENERIC_CLAIM_WORDS}


def _issue(
    category: str,
    severity: str,
    reason: str,
    *,
    fix: str,
    section_id: str | None = None,
    claim_id: str | None = None,
    evidence: str = "",
    index: int = 0,
) -> dict[str, Any]:
    # Stable across processes (builtin hash() is salted per run), so the same
    # finding keeps its id through retries, resume and log correlation.
    digest = hashlib.sha1(str(reason).encode("utf-8")).hexdigest()[:10]
    issue_id = f"{category}-{section_id or claim_id or index}-{digest}"
    return {
        "issue_id": issue_id,
        "id": issue_id,
        "severity": severity,
        "section_id": section_id,
        "sectionId": section_id,
        "claim_id": claim_id,
        "claimId": claim_id,
        "category": category,
        "evidence": str(evidence or reason)[:600],
        "reason": reason,
        "recommended_fix": fix,
        "fix": fix,
    }


def _manifest_of(package: dict[str, Any], manifest: dict[str, Any] | None = None) -> dict[str, Any] | None:
    for value in (
        manifest,
        package.get("manifest"),
        package.get("blueprint"),
        package.get("chapterBlueprint"),
        package.get("chapter_blueprint"),
        (package.get("edition") or {}).get("manifest") if isinstance(package.get("edition"), dict) else None,
    ):
        if isinstance(value, dict) and (
            isinstance(value.get("sections"), list) or isinstance(value.get("objectives"), list)
        ):
            return value
    return None


def _sections_of(package: dict[str, Any]) -> list[dict[str, Any]]:
    notes = package.get("notes")
    sections = notes.get("sections") if isinstance(notes, dict) else None
    if not isinstance(sections, list):
        sections = package.get("sections") if isinstance(package.get("sections"), list) else []
    return [section for section in sections if isinstance(section, dict)]


def validate_citation_integrity(
    package: dict[str, Any], evidence: list[dict[str, Any]], mode: str = "indexed"
) -> list[dict[str, Any]]:
    """Gate 1: ids exist, source metadata valid, provenance references valid."""
    issues: list[dict[str, Any]] = []
    synthesis = mode == "synthesis"
    evidence_by_id = {str(item.get("chunk_id")): item for item in evidence if isinstance(item, dict) and item.get("chunk_id")}
    known = set(evidence_by_id)
    claims = package.get("claims", []) or []
    if not isinstance(claims, list):
        issues.append(_issue("evidence", "blocker", "claims is not a list", fix="Return a claims array."))
        claims = []
    source_ids = {item.get("source_id") for item in evidence if isinstance(item, dict) and item.get("source_id")}
    require_two_sources = mode in {"indexed", "local-kit", "curriculum-preview"}
    if require_two_sources and len(source_ids) < 2 and not synthesis:
        issues.append(_issue(
            "evidence", "blocker", "At least two independent trusted sources are required",
            fix="Retrieve evidence from a second independent source before publishing.", evidence=str(sorted(source_ids)),
        ))
    if not synthesis and not claims:
        issues.append(_issue("evidence", "blocker", "No factual claims were produced", fix="Author atomic claims tied to evidence."))
    valid_claim_ids = set(range(len(claims)))
    for index, claim in enumerate(claims):
        if not isinstance(claim, dict) or not str(claim.get("text", "")).strip():
            issues.append(_issue("evidence", "major", f"Claim {index + 1} has no text", fix="Rewrite the claim with a checkable sentence.", claim_id=str(index)))
            continue
        raw = claim.get("evidenceIds")
        if isinstance(raw, (str, int)):
            raw = [raw]
        cited = [str(value) for value in (raw or []) if str(value).strip()]
        valid = [item for item in cited if item in known]
        unknown = [item for item in cited if item not in known]
        if synthesis:
            if unknown:
                issues.append(_issue(
                    "evidence", "major", f"Claim {index + 1} cites an unknown chunk id",
                    fix="Remove invented chunk ids or re-cite from real evidence.",
                    claim_id=str(index), evidence=", ".join(unknown[:4]),
                ))
            continue
        if len(valid) < 2:
            issues.append(_issue(
                "evidence", "blocker", f"Claim {index + 1} needs at least two valid citations",
                fix="Cite exact supporting evidence spans from the provided evidence map.",
                claim_id=str(index), evidence=", ".join(cited[:4]),
            ))
        elif require_two_sources and len({evidence_by_id[item].get("source_id") for item in valid}) < 2:
            issues.append(_issue(
                "evidence", "major", f"Claim {index + 1} lacks two independent sources",
                fix="Support the claim with evidence from a second independent source.",
                claim_id=str(index), evidence=", ".join(valid[:4]),
            ))
        if unknown:
            issues.append(_issue(
                "evidence", "blocker", f"Claim {index + 1} cites an unknown chunk id",
                fix="Remove fabricated chunk ids; cite only real evidence.",
                claim_id=str(index), evidence=", ".join(unknown[:4]),
            ))
    check_provenance = bool(claims) or not synthesis
    for artifact in ("flashcards", "quiz", "pyqs"):
        values = package.get(artifact)
        if not values:
            issues.append(_issue("evidence", "blocker", f"{artifact} is missing", fix=f"Provide at least one {artifact} item."))
            continue
        if check_provenance:
            for index, item in enumerate(values):
                if not isinstance(item, dict):
                    issues.append(_issue("evidence", "major", f"{artifact} item {index + 1} is malformed", fix="Return objects for every practice item."))
                    continue
                claim_ids = item.get("claimIds", [])
                if synthesis and not claims and claim_ids:
                    issues.append(_issue("evidence", "minor", f"{artifact} synthesis item has unsupported claim ids", fix="Use empty claimIds in synthesis mode."))
                elif not isinstance(claim_ids, list) or not claim_ids or not set(claim_ids) <= valid_claim_ids:
                    issues.append(_issue(
                        "evidence", "major", f"{artifact} item {index + 1} lacks valid claim provenance",
                        fix="Attach claimIds that refer to existing verified claims.", claim_id=str(index),
                    ))
    sections = _sections_of(package)
    if not sections:
        issues.append(_issue("coverage", "blocker", "Notes Author produced no sections", fix="Draft all required chapter sections."))
    elif check_provenance:
        for index, section in enumerate(sections):
            claim_ids = section.get("claimIds", [])
            if not isinstance(claim_ids, list) or (claims and (not claim_ids or not set(claim_ids) <= valid_claim_ids)):
                issues.append(_issue(
                    "evidence", "major", f"Notes section {index + 1} lacks valid claim provenance",
                    fix="Link every section to the claims it teaches.",
                    section_id=str(section.get("sectionId") or section.get("section_id") or index),
                ))
    return issues


def review_claim_support(package: dict[str, Any], evidence: list[dict[str, Any]], mode: str = "indexed") -> list[dict[str, Any]]:
    """Gate 2: cited spans must actually share substantive content with a claim."""
    if mode == "synthesis":
        return []
    issues: list[dict[str, Any]] = []
    evidence_by_id = {str(item.get("chunk_id")): item for item in evidence if isinstance(item, dict) and item.get("chunk_id")}
    for index, claim in enumerate(package.get("claims", []) or []):
        if not isinstance(claim, dict):
            continue
        text = str(claim.get("text", ""))
        domain = _domain_tokens(text)
        if not domain:
            continue
        raw = claim.get("evidenceIds") or []
        if isinstance(raw, (str, int)):
            raw = [raw]
        cited_text = " ".join(
            f"{evidence_by_id[str(cid)].get('heading', '')} {evidence_by_id[str(cid)].get('text', '')} "
            f"{evidence_by_id[str(cid)].get('title', '')}"
            for cid in raw if str(cid) in evidence_by_id
        )
        support_tokens = _domain_tokens(cited_text)
        shared = domain & support_tokens
        recall = len(shared) / len(domain) if domain else 1.0
        # Numbers are unforgiving: a claim that says O(n log n) or 42 ms must
        # see that exact token in its cited text, never a nearby number.
        claim_numbers = {token for token in domain if token.replace(".", "", 1).isdigit()}
        missing_numbers = sorted(claim_numbers - support_tokens)
        if not support_tokens or recall < 0.5 or missing_numbers:
            # One shared stem is not support: a valid-but-irrelevant citation
            # must fail like an invalid one.
            issues.append(_issue(
                "evidence", "major", f"Claim {index + 1} is not supported by its cited evidence",
                fix="Cite the exact passage that entails this claim or rewrite the claim to match the evidence.",
                claim_id=str(index),
                evidence=f"support={recall:.0%}; missing numbers={missing_numbers[:4]}; claim tokens={sorted(domain)[:8]}; cited tokens={sorted(support_tokens)[:8]}",
            ))
    return issues


def review_technical_correctness(package: dict[str, Any]) -> list[dict[str, Any]]:
    """Gate 3: deterministic checks on arithmetic and executable code fences."""
    issues: list[dict[str, Any]] = []
    arithmetic = _review_re.compile(r"(?<![\w.])(-?\d+(?:\.\d+)?)\s*([+\-*/])\s*(-?\d+(?:\.\d+)?)\s*=\s*(-?\d+(?:\.\d+)?)")
    blocks: list[tuple[str | None, str]] = []
    for index, section in enumerate(_sections_of(package)):
        sid = str(section.get("sectionId") or section.get("section_id") or section.get("heading") or index)
        body = str(section.get("body", ""))
        for match in arithmetic.finditer(body):
            left, op, right, claimed = match.groups()
            a, b, c = float(left), float(right), float(claimed)
            try:
                actual = a + b if op == "+" else a - b if op == "-" else a * b if op == "*" else a / b
            except ZeroDivisionError:
                issues.append(_issue("accuracy", "blocker", f"Arithmetic example divides by zero: {match.group(0)}", fix="Fix the worked calculation.", section_id=sid, evidence=match.group(0)))
                continue
            if not _review_math.isclose(actual, c, rel_tol=1e-9, abs_tol=1e-9):
                issues.append(_issue(
                    "accuracy", "blocker", f"Incorrect arithmetic in worked example: {match.group(0)} (actual {actual:g})",
                    fix="Correct the calculation and show intermediate steps.", section_id=sid, evidence=match.group(0),
                ))
        for found in _review_re.finditer(r"```([A-Za-z0-9_+-]*)\n(.*?)```", body, _review_re.S):
            blocks.append((sid, found.group(1).lower() + "\n" + found.group(2)))
        if _PLACEHOLDER_RE.search(body):
            issues.append(_issue("format", "blocker", "Placeholder text found in section", fix="Replace placeholders with complete teaching prose.", section_id=sid, evidence=_PLACEHOLDER_RE.search(body).group(0)))
    for sid, block in blocks:
        language, _, code = block.partition("\n")
        if language in {"python", "py"}:
            try:
                compile(code, f"<section:{sid}>", "exec")
            except SyntaxError as exc:
                issues.append(_issue("accuracy", "blocker", f"Python code example has a syntax error: {exc.msg}", fix="Fix the code example and re-check it.", section_id=sid, evidence=f"line {exc.lineno}"))
    return issues


def review_coverage(package: dict[str, Any], manifest: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    """Gate 4: required sections/objectives present, section lengths and parity."""
    blueprint = _manifest_of(package, manifest)
    if not blueprint:
        return []
    issues: list[dict[str, Any]] = []
    sections = _sections_of(package)
    by_id: dict[str, dict[str, Any]] = {}
    by_heading: dict[str, dict[str, Any]] = {}
    for section in sections:
        sid = str(section.get("sectionId") or section.get("section_id") or "").strip()
        if sid:
            by_id[sid] = section
        heading = str(section.get("heading") or section.get("title") or "").strip().casefold()
        if heading:
            by_heading[heading] = section

    def locate(spec: dict[str, Any]) -> dict[str, Any] | None:
        sid = str(spec.get("id") or spec.get("section_id") or "").strip()
        if sid and sid in by_id:
            return by_id[sid]
        title = str(spec.get("title") or spec.get("heading") or sid).strip().casefold()
        return by_heading.get(title)

    present_ids: set[str] = set()
    for spec in blueprint.get("sections") or []:
        if not isinstance(spec, dict):
            continue
        sid = str(spec.get("id") or spec.get("section_id") or spec.get("title") or "").strip()
        found = locate(spec)
        if found is None:
            issues.append(_issue(
                "coverage", "blocker", f"Required section missing: {sid}",
                fix=f"Draft the missing section '{spec.get('title') or sid}' using its manifest contract.",
                section_id=sid, evidence=f"missing from {len(sections)} drafted sections",
            ))
            continue
        present_ids.add(sid)
        target = spec.get("targetWords") or spec.get("target_words") or {}
        min_words = int(target.get("min") or 0) if isinstance(target, dict) else 0
        if min_words and not found.get("justifiedShort"):
            body = str(found.get("body") or found.get("markdown") or "")
            words = len(body.split())
            if words < min_words:
                issues.append(_issue(
                    "coverage", "major", f"Section '{spec.get('title') or sid}' is too short: {words} words < target minimum {min_words}",
                    fix="Expand the section with real explanation, cause, and a checked example, or record an explicit planner justification.",
                    section_id=sid, evidence=f"{words} words / minimum {min_words}",
                ))
        required_terms = [str(term) for term in (spec.get("requiredTerms") or spec.get("required_terms") or []) if str(term).strip()]
        body_cf = str(found.get("body") or found.get("markdown") or "").casefold()
        missing_terms = [term for term in required_terms if term.casefold() not in body_cf]
        if missing_terms:
            issues.append(_issue(
                "pedagogy", "major", f"Required key term(s) missing from section '{spec.get('title') or sid}': {', '.join(missing_terms[:4])}",
                fix="Define each required term on first use with a plain sentence or example.",
                section_id=sid, evidence=", ".join(missing_terms[:6]),
            ))
        components = [str(value) for value in (spec.get("requiredComponents") or spec.get("required_components") or [])]
        if "worked_example" in components and not any(_review_re.search(pattern, body_cf) for pattern in (r"\bexample\b", r"\bstep\b", r"\bsuppose\b", r"\btrace\b", r"\bworked\b")):
            issues.append(_issue(
                "pedagogy", "major", f"Section '{spec.get('title') or sid}' requires a worked example but none is visible",
                fix="Add a fully worked example with intermediate states and a checked result.",
                section_id=sid, evidence="no worked-example markers in section body",
            ))
        if "derivation" in components and not any(word in body_cf for word in ("because", "therefore", "since", "step", "derive", "proof")):
            issues.append(_issue(
                "pedagogy", "major", f"Section '{spec.get('title') or sid}' skips its required derivation",
                fix="Show the derivation step by step and justify each step.",
                section_id=sid, evidence="no intermediate reasoning markers in section body",
            ))

    objectives = blueprint.get("objectives") or []
    if objectives:
        # A critical objective is covered when at least one drafted section
        # belongs to it (stable objective id) or explicitly lists it.
        present_objectives: set[str] = set()
        for spec in blueprint.get("sections") or []:
            if not isinstance(spec, dict):
                continue
            sid = str(spec.get("id") or spec.get("section_id") or "").strip()
            if not any(sid == pid or (locate(spec) is not None and present_ids and sid in present_ids) for pid in present_ids):
                continue
            for oid in spec.get("objectiveIds") or spec.get("objective_ids") or []:
                present_objectives.add(str(oid))
        for section in sections:
            for oid in section.get("objectiveIds") or section.get("objective_ids") or []:
                present_objectives.add(str(oid))
        for index, objective in enumerate(objectives):
            if not isinstance(objective, dict):
                continue
            if objective.get("importance") not in {"critical", "core"}:
                continue
            oid = str(objective.get("id") or index)
            if oid not in present_objectives:
                # If sections don't carry objective ids at all, do not
                # double-penalize missing sections; only flag when ids are used.
                if any((s.get("objectiveIds") or s.get("objective_ids")) for s in sections):
                    issues.append(_issue(
                        "coverage", "blocker", f"Required learning objective not covered: {objective.get('statement') or oid}",
                        fix="Map a drafted section to this objective and teach it fully.",
                        section_id=None, evidence=str(oid),
                    ))

    mode = str(blueprint.get("mode") or blueprint.get("generationMode") or package.get("generationMode") or "")
    source_words = int(blueprint.get("sourceWordCount") or blueprint.get("source_word_count") or 0)
    total_words = sum(len(str(section.get("body") or section.get("markdown") or "").split()) for section in sections)
    explicit_floor = blueprint.get("wordFloor") or blueprint.get("word_floor")
    if mode in {"complete_chapter", "deep_mastery"} and (source_words or explicit_floor):
        floor = int(explicit_floor) if explicit_floor else source_words
        if mode == "deep_mastery" and not explicit_floor:
            floor = int(source_words * 1.15)
        if total_words < floor:
            issues.append(_issue(
                "coverage", "blocker", f"Chapter is below source-parity word floor: {total_words} words < {floor}",
                fix="Expand under-length sections; do not publish a complete chapter that drops source coverage.",
                evidence=f"{total_words} words / floor {floor} (source {source_words})",
            ))
    elif mode == "quick_revision":
        floor = int(explicit_floor) if explicit_floor else 600
        ceiling = blueprint.get("wordCeiling") or blueprint.get("word_ceiling") or 1000
        ceiling = int(ceiling)
        if total_words < floor:
            issues.append(_issue(
                "coverage", "blocker", f"Quick revision is below its declared floor: {total_words} words < {floor}",
                fix="Expand the revision sections with the required recap and worked refresher.",
                evidence=f"{total_words} words / floor {floor}",
            ))
        if total_words > ceiling:
            issues.append(_issue(
                "coverage", "major", f"Quick revision exceeds its labelled summary ceiling: {total_words} words > {ceiling}",
                fix="Trim to a genuine revision summary or generate a complete chapter instead.",
                evidence=f"{total_words} words / ceiling {ceiling}",
            ))
    if _PLACEHOLDER_RE.search("\n".join(str(s.get("body", "")) for s in sections)):
        if not any(issue["category"] == "format" for issue in issues):
            issues.append(_issue("format", "blocker", "Placeholder text found in chapter", fix="Replace placeholders with complete prose."))
    return issues


def review_pedagogy(package: dict[str, Any], manifest: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    """Gate 5: beginner pedagogy and repetition/consistency checks."""
    blueprint = _manifest_of(package, manifest)
    issues: list[dict[str, Any]] = []
    sections = _sections_of(package)
    if blueprint:
        by_id = {str(s.get("sectionId") or s.get("section_id") or ""): s for s in sections}
        by_heading = {str(s.get("heading") or "").strip().casefold(): s for s in sections}
        for spec in blueprint.get("sections") or []:
            if not isinstance(spec, dict):
                continue
            sid = str(spec.get("id") or spec.get("section_id") or "").strip()
            title = str(spec.get("title") or sid).strip().casefold()
            section = by_id.get(sid) or by_heading.get(title)
            if not section:
                continue
            body = str(section.get("body") or section.get("markdown") or "")
            words = len(body.split())
            if words < 25:
                issues.append(_issue(
                    "pedagogy", "major", f"Section '{spec.get('title') or sid}' is too thin to teach ({words} words)",
                    fix="Explain why the idea exists, define terms, and show a worked or applied step.",
                    section_id=sid, evidence=f"{words} words",
                ))
            terms = [str(term) for term in (spec.get("requiredTerms") or spec.get("required_terms") or []) if str(term).strip()]
            if len(terms) > 8 and words < len(terms) * 12:
                issues.append(_issue(
                    "pedagogy", "major", f"Section '{spec.get('title') or sid}' introduces too many terms for its length",
                    fix="Define vocabulary one layer at a time and split or expand the explanation.",
                    section_id=sid, evidence=f"{len(terms)} terms / {words} words",
                ))
    # repetition: identical bodies/headings or near-duplicate paragraphs
    seen_bodies: dict[str, str] = {}
    for section in sections:
        sid = str(section.get("sectionId") or section.get("section_id") or section.get("heading") or "")
        body = " ".join(str(section.get("body") or "").split())
        if len(body) < 40:
            continue
        norm = body.casefold()
        if norm in seen_bodies:
            issues.append(_issue(
                "repetition", "major", f"Section '{sid}' repeats section '{seen_bodies[norm]}' verbatim",
                fix="Consolidate the duplicate material and give each section a distinct purpose.",
                section_id=sid, evidence=f"duplicate of {seen_bodies[norm]}",
            ))
        else:
            seen_bodies[norm] = sid
    paragraphs: dict[str, str] = {}
    for section in sections:
        sid = str(section.get("sectionId") or section.get("section_id") or section.get("heading") or "")
        for para in _review_re.split(r"\n\s*\n", str(section.get("body") or "")):
            clean = " ".join(para.split()).casefold()
            if len(clean.split()) < 18:
                continue
            if clean in paragraphs and paragraphs[clean] != sid:
                issues.append(_issue(
                    "repetition", "major", f"Repeated paragraph across sections '{paragraphs[clean]}' and '{sid}'",
                    fix="Remove the repetition or specialize the explanation to the section objective.",
                    section_id=sid, evidence=clean[:140],
                ))
            else:
                paragraphs.setdefault(clean, sid)
    return issues


def review_practice_provenance(package: dict[str, Any]) -> list[dict[str, Any]]:
    """Explicit practice provenance: verified PYQ vs generated practice."""
    issues: list[dict[str, Any]] = []
    pyqs = package.get("pyqs")
    if not pyqs:
        return issues
    for index, item in enumerate(pyqs):
        if not isinstance(item, dict):
            issues.append(_issue("evidence", "blocker", f"Practice item {index + 1} is malformed", fix="Return a typed practice object."))
            continue
        source_type = item.get("sourceType")
        if source_type == "verified_pyq":
            required_strings = ("paper", "exam", "session", "questionNumber", "sourceUrl", "evidence", "difficulty")
            missing = [key for key in required_strings if not str(item.get(key) or "").strip()]
            if not isinstance(item.get("year"), int) or item.get("year") < 1950:
                missing.append("year")
            if not isinstance(item.get("marks"), (int, float)):
                missing.append("marks")
            if item.get("sourceUrl") and not str(item.get("sourceUrl")).startswith(("http://", "https://")):
                missing.append("sourceUrl(url)")
            if missing:
                issues.append(_issue(
                    "evidence", "blocker", f"Verified PYQ {index + 1} lacks complete provenance: {', '.join(missing)}",
                    fix="Provide paper, exam, year, session, questionNumber, marks, sourceUrl and evidence, or label it generated_practice.",
                    claim_id=str(index), evidence=", ".join(missing),
                ))
        elif source_type == "generated_practice":
            if not str(item.get("label") or "").strip():
                issues.append(_issue(
                    "evidence", "major", f"Generated practice {index + 1} lacks an explicit AI-generated label",
                    fix="Set sourceType='generated_practice' and label='AI-generated practice'.",
                    claim_id=str(index),
                ))
            if "year" in item and item.get("year") is not None:
                issues.append(_issue(
                    "evidence", "blocker", f"Generated practice {index + 1} carries a fabricated year",
                    fix="Remove year from generated practice; only verified PYQs may declare a historical year.",
                    claim_id=str(index), evidence=str(item.get("year")),
                ))
            if str(item.get("label") or "").strip().lower() == "verified pyq":
                issues.append(_issue("evidence", "blocker", f"Generated practice {index + 1} is mislabelled as a PYQ", fix="Use an explicit AI-generated practice label.", claim_id=str(index)))
            if not str(item.get("difficulty") or "").strip():
                issues.append(_issue("format", "minor", f"Generated practice {index + 1} lacks a difficulty", fix="Set difficulty to easy, medium or hard.", claim_id=str(index)))
        else:
            issues.append(_issue(
                "evidence", "blocker", f"Practice item {index + 1} has no explicit sourceType",
                fix="Mark it generated_practice (no year) or verified_pyq with complete provenance.",
                claim_id=str(index), evidence=str(source_type),
            ))
    return issues


def validate_package(
    package: dict[str, Any],
    evidence: list[dict[str, Any]],
    mode: str = "indexed",
    manifest: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Composite publication gate returning structured ReviewIssues.

    High-severity (blocker/major) unresolved issues block publication. The
    returned shape also keeps the legacy ``status``/``errors`` fields so the
    existing runtime and tests remain compatible.
    """
    blueprint = _manifest_of(package, manifest)
    citation = validate_citation_integrity(package, evidence, mode)
    support = review_claim_support(package, evidence, mode)
    technical = review_technical_correctness(package)
    coverage = review_coverage(package, manifest)
    pedagogy = review_pedagogy(package, manifest)
    provenance = review_practice_provenance(package)
    issues = citation + support + technical + coverage + pedagogy + provenance
    blocking = [issue for issue in issues if issue["severity"] in {"blocker", "major"}]
    errors = [f"[{issue['severity']}] {issue['category']}: {issue['reason']}" for issue in issues]
    claims = package.get("claims", []) or []
    return {
        "status": "approved" if not blocking else "rejected",
        "claimsChecked": len(claims) if isinstance(claims, list) else 0,
        "sources": sorted({str(item.get("title")) for item in evidence if isinstance(item, dict) and item.get("title")}),
        "errors": errors,
        "issues": issues,
        "blockingIssues": blocking,
        "gates": {
            "citationIntegrity": {"ok": not any(i["severity"] in {"blocker", "major"} for i in citation), "issues": citation},
            "claimSupport": {"ok": not any(i["severity"] in {"blocker", "major"} for i in support), "issues": support},
            "technicalCorrectness": {"ok": not any(i["severity"] in {"blocker", "major"} for i in technical), "issues": technical},
            "coverage": {"ok": not any(i["severity"] in {"blocker", "major"} for i in coverage), "issues": coverage},
            "pedagogy": {"ok": not any(i["severity"] in {"blocker", "major"} for i in pedagogy), "issues": pedagogy},
            "practiceProvenance": {"ok": not any(i["severity"] in {"blocker", "major"} for i in provenance), "issues": provenance},
        },
        "evidenceMode": mode,
        "synthesis": mode == "synthesis",
        "manifest": blueprint,
    }
