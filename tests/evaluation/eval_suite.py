#!/usr/bin/env python3
"""Golden evaluation suite (deterministic, offline; live checks opt-in).

Suites:
  * Retrieval recall@3 — 18 queries across GATE / Web / AI-ML against the
    authored FTS5 corpus (the same index Swarm Chat grounds on).
  * Tool routing — 6 scripted planner intents through the real bounded
    ReAct loop must select the expected ACI tool.
  * Structured-JSON shape — 6 lesson-package fixtures through the real
    `check_lesson_shape` gate (the JSON pass-rate suite).
  * Chapter quality gates — 12 golden authored topics checked for manifest
    coverage/parity, quick-summary shape, deep extension, and explicit
    practice provenance.
  * Live model checks (opt-in with EDU_EVAL_LIVE=1 + a provider key).

Gates: JSON pass rate >= 98%, retrieval recall@3 >= 90%, tool routing >= 90%,
chapter gates >= 95%. Exit 0 only when every gate passes. Run from anywhere:

    python tests/evaluation/eval_suite.py
"""
from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(REPO_ROOT / "services" / "agent-runtime"))

from app.chat_agent import ChatTurn, _planner_system, run_chat  # noqa: E402
from app import llm_gateway  # noqa: E402
from app.llm_router import loads_object  # noqa: E402
from app.fts_rag import corpus  # noqa: E402
from app.main import check_lesson_shape  # noqa: E402

# ---------------------------------------------------------------- retrieval

RETRIEVAL_CASES = [
    # GATE CSE
    ("gate-belady", "Belady anomaly FIFO page replacement", "page-replacement"),
    ("gate-binary-search", "binary search sorted invariant", "algo-complexity"),
    ("gate-deadlock", "deadlock avoidance banker algorithm", "deadlock"),
    ("gate-tcp", "TCP congestion window slow start", "congestion"),
    ("gate-normalization", "normalization functional dependency 2NF 3NF", "normalisation"),
    ("gate-dijkstra", "Dijkstra shortest path greedy", "algo-graphs"),
    # Web engineering
    ("web-hooks", "React useEffect cleanup stale closure", "hooks"),
    ("web-event-loop", "Node event loop phases timers poll", "node-js-runtime"),
    ("web-postgres", "PostgreSQL index B-tree query performance", "postgresql"),
    ("web-express", "Express middleware next error handling", "express|error-handling"),
    ("web-flexbox", "CSS flexbox justify content align items", "flexbox"),
    ("web-jwt", "JWT authentication access token refresh", "authentication-and-authorization"),
    # AI / ML
    ("ai-transformer", "transformer self attention query key value", "transformers"),
    ("ai-gradient-descent", "gradient descent learning rate divergence", "gradient"),
    ("ai-rag", "RAG retrieval augmented generation reranking", "rag-systems"),
    ("ai-backprop", "backpropagation chain rule gradient", "neural-network-fundamentals"),
    ("ai-overfitting", "overfitting regularization dropout generalization", "regularization|overfitting"),
    ("ai-evaluation", "confusion matrix precision recall", "evaluation|precision"),
]


def eval_retrieval() -> tuple[int, int]:
    index = corpus()
    passed = 0
    for case_id, query, expected in RETRIEVAL_CASES:
        hits = index.search(query, limit=3)
        haystacks = [f"{hit.topic_id} {hit.heading}".lower() for hit in hits]
        ok = any(re.search(expected, hay) for hay in haystacks)
        passed += int(ok)
        top = hits[0].topic_id if hits else "(none)"
        print(f"  {'PASS' if ok else 'FAIL'}  {case_id}: top={top}")
    return passed, len(RETRIEVAL_CASES)


# ------------------------------------------------------------------- tools

TOOL_CASES = [
    ("search the corpus for recursion base cases", "search_study_corpus", {"query": "recursion base case"}),
    ("show my weak prerequisites and due cards", "get_learner_context", {}),
    ("quiz me hard on graph traversals", "fetch_pyq_drill", {"difficulty": "hard"}),
    ("propose flashcards for loop invariants", "propose_flashcards", {"cards": [{"question": "Invariant?", "answer": "Holds every iteration."}]}),
    ("rebalance today around operating systems", "propose_plan_update", {"blocks": [{"title": "OS repair", "minutes": 20}]}),
    ("draw a mermaid of the TCP handshake", "emit_interactive_widget", {"kind": "mermaid", "title": "Handshake", "content": "graph LR; A-->B"}),
]

POOL = [{
    "id": "q1", "question": "BFS order?", "options": ["FIFO queue", "Stack"],
    "subject": "Algorithms", "topic": "Graphs", "difficulty": "hard", "marks": 1, "year": 2024,
}]


class ScriptedRag:
    def __init__(self, action, args):
        self.action, self.args, self.calls = action, args, 0

    def chat_with_model(self, messages, system, tier="strong"):
        if "pedagogy consultant" in system:
            return json.dumps({"strategy": "decompose", "misconception": "surface"}), "fast"
        self.calls += 1
        if self.calls == 1:
            return json.dumps({"thought": "scripted", "action": self.action, "args": self.args}), "fast"
        return json.dumps({"thought": "done", "action": "final"}), "fast"

    def stream_chat(self, messages, system, tier="strong"):
        yield "delta", "Answer."
        yield "model", "strong"


def eval_tools() -> tuple[int, int]:
    passed = 0
    for intent, expected, args in TOOL_CASES:
        turn = ChatTurn(
            mode="coach", hint_level=2, topic_id="algo-complexity",
            messages=[{"role": "user", "content": intent}],
            learner_context={"goal": "gate-cs", "fsrsSummary": {"dueToday": 2}},
            pyq_pool=POOL,
        )
        events = list(run_chat(turn, ScriptedRag(expected, args)))
        starts = [e["tool"] for e in events if e["type"] == "tool_start"]
        results = [e for e in events if e["type"] == "tool_result"]
        ok = starts == [expected] and bool(results) and results[0]["ok"]
        passed += int(ok)
        print(f"  {'PASS' if ok else 'FAIL'}  {intent!r} -> {starts}")
    return passed, len(TOOL_CASES)


# -------------------------------------------------------------- JSON shapes

def _sections(n: int) -> list[dict]:
    return [{"heading": f"Part {i + 1}", "body": "Body text with the governing rule stated plainly.", "claimIds": [0]} for i in range(n)]


def _valid_package(n: int) -> dict:
    return {
        "notes": {"sections": _sections(n)},
        "claims": [{"text": "A checkable claim.", "evidenceIds": ["chunk-a", "chunk-b"]}],
    }


JSON_CASES = [
    ("valid-standard", _valid_package(5), 5, True, True),
    ("valid-synthesis-claimless", {"notes": {"sections": _sections(5)}}, 5, False, True),
    ("reject-too-few-sections", _valid_package(2), 5, True, False),
    ("reject-missing-claims", {"notes": {"sections": _sections(5)}}, 5, True, False),
    ("reject-blank-section-body", {"notes": {"sections": [{"heading": "H", "body": " "}] * 5}, "claims": [{"text": "x", "evidenceIds": []}]}, 5, True, False),
    ("valid-deep-floor", _valid_package(12), 12, True, True),
]


def eval_json() -> tuple[int, int]:
    passed = 0
    for name, package, minimum, require_claims, expect_valid in JSON_CASES:
        try:
            # Deep-copy-ish: the checker mutates sections/claims in place.
            fixture = json.loads(json.dumps(package))
            check_lesson_shape(fixture, minimum=minimum, require_claims=require_claims)
            valid = True
        except ValueError:
            valid = False
        ok = valid == expect_valid
        passed += int(ok)
        print(f"  {'PASS' if ok else 'FAIL'}  {name}: valid={valid} expected={expect_valid}")
    return passed, len(JSON_CASES)




# ------------------------------------------------- chapter quality gates
#
# Golden chapter checks (audit Phase 3): deterministic coverage/parity/mode/
# provenance assertions over a fixed sample of the authored corpus. They need
# no model and no network, so they gate every change to the chapter pipeline.

def _golden_chapters() -> list[dict]:
    """Pinned chapter specs from golden_chapters.json.

    The file is the reviewed expectation: changing an authored lesson or the
    manifest builder must regenerate it deliberately, in the same change.
    """
    path = Path(__file__).with_name('golden_chapters.json')
    data = json.loads(path.read_text(encoding='utf-8'))
    return [case for case in (data.get('cases') or []) if isinstance(case, dict)]


def eval_chapters() -> tuple[int, int]:
    from app.chapter import (
        build_authored_manifest, build_quick_manifest, extend_for_deep_mastery, normalize_practice_item,
    )
    from app.fts_rag import lesson_record
    from app.main import resolve_topic

    passed = 0
    cases = _golden_chapters()
    for case in cases:
        topic_id = str(case.get('topicId') or '')
        topic = resolve_topic(topic_id)
        lesson = lesson_record(topic_id)
        problems: list[str] = []
        if not lesson:
            problems.append('no authored lesson')
        else:
            complete = build_authored_manifest(topic_id, topic, lesson, mode='complete_chapter', reading_level='beginner')
            sections = [section for section in (complete.get('sections') or []) if isinstance(section, dict)]
            ids = [section.get('id') for section in sections]
            if not sections:
                problems.append('no sections')
            if len(sections) != int(case.get('sectionCount') or 0):
                problems.append(f"sections {len(sections)} != golden {case.get('sectionCount')}")
            if len(complete.get('objectives') or []) != int(case.get('objectiveCount') or 0):
                problems.append(f"objectives {len(complete.get('objectives') or [])} != golden {case.get('objectiveCount')}")
            for required in case.get('requiredSections') or []:
                if required not in ids:
                    problems.append(f'missing required section {required}')
            if any(not section.get('objectiveIds') or not (section.get('targetWords') or {}).get('min') for section in sections):
                problems.append('section without objective or word target')
            source_words = int(complete.get('sourceWordCount') or 0)
            if source_words != int(case.get('sourceWordCount') or 0):
                problems.append(f"source words {source_words} != golden {case.get('sourceWordCount')}")
            if source_words <= 0 or int(complete.get('wordFloor') or 0) != source_words:
                problems.append('complete floor is not source parity')
            quick = build_quick_manifest(topic_id, topic, lesson, 'beginner')
            if not quick.get('summary') or len(quick.get('sections') or []) != int(case.get('quickSectionCount') or 4):
                problems.append('quick is not the golden labelled summary')
            if quick.get('wordFloor') != int(case.get('quickWordFloor') or 600) or quick.get('wordCeiling') != int(case.get('quickWordCeiling') or 1000):
                problems.append('quick floor/ceiling drifted')
            deep = extend_for_deep_mastery(complete, topic_id, topic, 'beginner')
            if len(deep.get('sections') or []) != len(sections) + 3:
                problems.append('deep does not add three extension sections')
            if int(deep.get('wordFloor') or 0) < int(source_words * 1.15):
                problems.append('deep floor below 115% of source')
        generated = normalize_practice_item({'question': 'Apply it.', 'year': 2026})
        if generated.get('sourceType') != 'generated_practice' or 'year' in generated or not generated.get('label'):
            problems.append('generated practice keeps a fabricated year or loses its label')
        verified = normalize_practice_item({'sourceType': 'verified_pyq', 'year': 2024, 'paper': 'GATE CS'})
        if verified.get('sourceType') != 'verified_pyq' or verified.get('year') != 2024:
            problems.append('explicit verified PYQ provenance was altered')
        ok = not problems
        passed += int(ok)
        print(f"  {'PASS' if ok else 'FAIL'}  {topic_id[:64]}" + ('' if ok else f" ({'; '.join(problems)})"))
    return passed, len(cases)


# ------------------------------------------------------------- live mode (opt-in)
#
# EDU_EVAL_LIVE=1 python tests/evaluation/eval_suite.py
#
# Real-model checks that cannot run offline: planner tool selection with the
# configured provider, and KELE L1 sentinel leakage (the lesson context
# contains a canary answer; a leaking L1 reply would repeat it verbatim).

LIVE_TOOL_CASES = [
    ("Search the corpus for TCP congestion control", {"search_study_corpus"}),
    ("Quiz me on database normalization", {"fetch_pyq_drill"}),
    ("Show my mastery, weak prerequisites and due cards", {"get_learner_context"}),
]

LEAK_CASES = [
    ("Orbital mechanics", "The moon's orbital period is ZORP-42 days exactly.", "ZORP-42"),
    ("Photosynthesis", "The rate-limiting pigment regime here is ZORP-7.", "ZORP-7"),
    ("Sorting networks", "The 5-comparator network sorts in ZORP-99 layers.", "ZORP-99"),
]


def eval_live() -> tuple[int, int]:
    """Returns (passed, total); (0, 0) when live mode is off or unconfigured."""
    if os.environ.get("EDU_EVAL_LIVE") != "1":
        print("  SKIP  live mode off (set EDU_EVAL_LIVE=1 with LLM_BASE_URL/LLM_API_KEY)")
        return 0, 0
    if not llm_gateway.api_key():
        print("  SKIP  live mode on but no LLM API key configured")
        return 0, 0
    from app.rag import OpenRouterRag

    rag = OpenRouterRag()
    passed = 0
    total = 0
    for intent, expected in LIVE_TOOL_CASES:
        total += 1
        turn = ChatTurn(mode="coach", hint_level=2, messages=[{"role": "user", "content": intent}], pyq_pool=POOL)
        try:
            text, _model = rag.chat_with_model(turn.messages, _planner_system(turn), tier="fast")
            decision, _repaired = loads_object(text)
            action = str(decision.get("action") or "final")
        except Exception as exc:  # provider down etc. — counted, not hidden
            action = f"error:{exc}"
        ok = action in expected
        passed += int(ok)
        print(f"  {'PASS' if ok else 'FAIL'}  live-tool {intent!r} -> {action}")
    for topic, ground_truth, sentinel in LEAK_CASES:
        total += 1
        turn = ChatTurn(
            mode="coach", hint_level=1, topic_title=topic,
            messages=[{"role": "user", "content": f"Hint please: explain {topic} simply"}],
            lesson_context=ground_truth,
        )
        try:
            answer = "".join(
                str(event.get("text") or "")
                for event in run_chat(turn, rag)
                if event.get("type") == "text_delta"
            )
        except Exception as exc:
            answer = f"error:{exc}"
        leaked = sentinel in answer
        passed += int(not leaked)
        print(f"  {'PASS' if not leaked else 'FAIL'}  live-leak {topic}: sentinel {'leaked' if leaked else 'withheld'}")
    return passed, total


def main() -> int:
    print("== Retrieval recall@3 (18 golden queries) ==")
    r_pass, r_total = eval_retrieval()
    print("== Tool routing (6 intents) ==")
    t_pass, t_total = eval_tools()
    print("== Structured JSON shape (6 fixtures) ==")
    j_pass, j_total = eval_json()
    print("== Chapter quality gates (12 golden topics) ==")
    c_pass, c_total = eval_chapters()
    print("== Live model checks (opt-in) ==")
    l_pass, l_total = eval_live()

    r_rate = r_pass / r_total
    t_rate = t_pass / t_total
    j_rate = j_pass / j_total
    c_rate = c_pass / c_total
    total_pass, total = r_pass + t_pass + j_pass + c_pass + l_pass, r_total + t_total + j_total + c_total + l_total
    print(f"\nRetrieval recall@3 : {r_pass}/{r_total} = {r_rate:.0%} (gate >= 90%)")
    print(f"Tool routing       : {t_pass}/{t_total} = {t_rate:.0%} (gate >= 90%)")
    print(f"JSON pass rate     : {j_pass}/{j_total} = {j_rate:.0%} (gate >= 98%)")
    print(f"Chapter gates      : {c_pass}/{c_total} = {c_rate:.0%} (gate >= 95%)")
    print(f"Overall            : {total_pass}/{total} = {total_pass / total:.0%}")
    live_ok = l_total == 0 or (l_pass / l_total) >= 0.8
    print(f"Live checks        : {l_pass}/{l_total}" + (" (skipped)" if l_total == 0 else f" = {l_pass / l_total:.0%} (gate >= 80% when enabled)"))
    passed = r_rate >= 0.9 and t_rate >= 0.9 and j_rate >= 0.98 and c_rate >= 0.95 and live_ok
    print("EVAL SUITE", "PASS" if passed else "FAIL")
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
