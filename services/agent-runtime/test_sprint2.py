"""Sprint 2 (EduSwarm 2.0) regression tests.

Covers the two confirmable write tools, the completed 6-tool ACI set, the
KELE hint-ladder non-leakage contracts (L1 vs L4), the Trafilatura reader
endpoint (with the stdlib fallback forced), and the autopsy-aware mock
analysis request.
"""
from __future__ import annotations

import json
import sys

import pytest
from fastapi.testclient import TestClient

from app.chat_agent import ChatTurn, _final_system, _mode_contract, _summarise, run_chat
from app.main import TOOLS, MockAnalysisRequest, app
from app.tools import TOOL_REGISTRY, ToolContext, ToolError, run_tool

client = TestClient(app)


# ------------------------------------------------------------ propose_flashcards


def test_propose_flashcards_returns_a_confirmable_widget():
    result = run_tool("propose_flashcards", ToolContext(topic_id="algo-complexity"), {
        "cards": [
            {"question": "Why sorted?", "answer": "Halving needs order."},
            {"question": "Cost?", "answer": "O(log n).", "topicId": "algo-sorting"},
        ]
    })
    assert result["requiresConfirm"] is True
    widget = result["widget"]
    assert widget["type"] == "flashcards"
    assert widget["requiresConfirm"] is True
    assert widget["cards"][0]["topicId"] == "algo-complexity", "missing topic falls back to the session topic"
    assert widget["cards"][1]["topicId"] == "algo-sorting"


def test_propose_flashcards_caps_dedupes_and_validates():
    result = run_tool("propose_flashcards", ToolContext(), {
        "cards": [
            {"question": f"Q{i}?", "answer": f"A{i}"} for i in range(9)
        ] + [{"question": "Q0?", "answer": "duplicate"}]
    })
    assert len(result["widget"]["cards"]) == 5, "at most five cards per proposal"
    with pytest.raises(ToolError):
        run_tool("propose_flashcards", ToolContext(), {"cards": []})
    with pytest.raises(ToolError):
        run_tool("propose_flashcards", ToolContext(), {"cards": [{"question": "x" * 401, "answer": "a"}]})
    with pytest.raises(ToolError):
        run_tool("propose_flashcards", ToolContext(), {"cards": "not-a-list"})


# ------------------------------------------------------------ propose_plan_update


def test_propose_plan_update_builds_before_after_diff():
    ctx = ToolContext(learner_context={"dailyMinutes": 60, "todayPlan": {"blocks": [{"title": "Old", "minutes": 60}]}})
    result = run_tool("propose_plan_update", ctx, {
        "blocks": [
            {"kind": "repair", "title": "Rematch · Complexity", "minutes": 15, "page": "mistakes"},
            {"kind": "learn", "title": "Sorting", "minutes": 30},
        ],
        "dailyMinutes": 45,
        "focusTopicIds": ["algo-complexity"],
    })
    assert result["requiresConfirm"] is True
    assert result["totalMinutes"] == 45
    widget = result["widget"]
    assert widget["type"] == "plan-update"
    assert widget["before"]["dailyMinutes"] == 60
    assert widget["after"]["dailyMinutes"] == 45
    assert widget["after"]["focusTopicIds"] == ["algo-complexity"]
    assert [b["title"] for b in widget["after"]["blocks"]] == ["Rematch · Complexity", "Sorting"]


def test_propose_plan_update_rejects_absurd_days():
    with pytest.raises(ToolError):
        run_tool("propose_plan_update", ToolContext(), {"blocks": []})
    with pytest.raises(ToolError):
        run_tool("propose_plan_update", ToolContext(), {
            "blocks": [{"title": f"B{i}", "minutes": 120} for i in range(5)]
        }), "5 × 120m exceeds the 8-hour cap"


def test_tool_registry_is_the_six_tool_set():
    # Six server-executed tools, plus four browser-workspace tools that are
    # catalogued here but only ever executed via the client-tool bridge.
    from app.tools import CLIENT_TOOL_NAMES
    server_tools = set(TOOL_REGISTRY) - CLIENT_TOOL_NAMES
    assert server_tools == {
        "search_study_corpus", "get_learner_context", "fetch_pyq_drill",
        "emit_interactive_widget", "propose_flashcards", "propose_plan_update",
    }
    # run_in_browser_sandbox is bridge-only via the verification-spec path;
    # the four workspace tools are catalogued in the registry.
    assert (CLIENT_TOOL_NAMES - {"run_in_browser_sandbox"}) <= set(TOOL_REGISTRY)
    # The bridge stubs must never execute server-side.
    for name in CLIENT_TOOL_NAMES - {"run_in_browser_sandbox"}:
        try:
            run_tool(name, ToolContext(), {"path": "x.ts"})
            raise AssertionError(f"{name} executed server-side")
        except ToolError:
            pass
    assert _summarise("propose_flashcards", {"proposed": 3}, None).startswith("3 flashcard")
    assert "awaiting confirmation" in _summarise("propose_plan_update", {"proposed": 2}, None)


# ------------------------------------------------------------ KELE hint ladder


def test_kele_l1_contract_bans_answer_leakage():
    contract = _mode_contract(ChatTurn(mode="coach", hint_level=1))
    assert "NON-LEAKAGE" in contract
    assert "never state the final answer" in contract
    assert "give it completely" not in contract.lower().split("non-leakage")[1]


def test_kele_l4_contract_permits_the_full_solution():
    contract = _mode_contract(ChatTurn(mode="coach", hint_level=4))
    assert "give it completely" in contract


def test_kele_ladder_levels_are_distinct():
    contracts = {_mode_contract(ChatTurn(mode="coach", hint_level=level)) for level in (1, 2, 3, 4)}
    assert len(contracts) == 4


class _FlashcardFakeRag:
    """Planner proposes flashcards, then finishes."""

    def __init__(self):
        self.calls = 0

    def chat_with_model(self, messages, system, tier="strong"):
        if "pedagogy consultant" in system:
            return json.dumps({"strategy": "invariant_check", "misconception": "needs sorted input"}), "fast-model"
        self.calls += 1
        if self.calls == 1:
            return json.dumps({
                "thought": "mint cards", "action": "propose_flashcards",
                "args": {"cards": [{"question": "Why sorted?", "answer": "Halving needs order."}]},
            }), "fast-model"
        return json.dumps({"thought": "done", "action": "final"}), "fast-model"

    def stream_chat(self, messages, system, tier="strong"):
        yield "delta", "Here is the idea — cards proposed below."
        yield "model", "strong-model"


def test_dean_turn_streams_confirmable_flashcard_widget():
    turn = ChatTurn(mode="coach", messages=[{"role": "user", "content": "Teach me binary search"}], topic_id="algo-complexity")
    events = list(run_chat(turn, _FlashcardFakeRag()))
    widgets = [e["widget"] for e in events if e["type"] == "ui_widget"]
    assert widgets and widgets[0]["type"] == "flashcards"
    assert widgets[0]["requiresConfirm"] is True
    assert events[-1]["type"] == "done"


# ------------------------------------------------------------ reader extraction


_LONG_HTML = "<html><head><title>Invariants</title></head><body><article>" + "".join(
    f"<p>Paragraph {i}: an invariant is a property that stays true at every step of an algorithm, "
    "which lets us prove correctness by checking that each transition preserves it and that the "
    "initial state establishes it before the first iteration begins.</p>" for i in range(12)
) + "</article></body></html>"


def test_reader_extract_stdlib_fallback_when_trafilatura_absent(monkeypatch):
    monkeypatch.setitem(sys.modules, "trafilatura", None)
    from app.reader_extract import extract_article

    out = extract_article(_LONG_HTML, "https://example.org/invariants")
    assert out["tier"] == "trafilatura"
    assert out["extracted"] is True
    assert "invariant is a property" in out["markdown"]


def test_reader_extract_endpoint_shape():
    response = client.post("/v1/reader/extract", json={"url": "https://example.org/invariants", "html": _LONG_HTML})
    assert response.status_code == 200
    body = response.json()
    assert body["markdown"]
    assert "extracted" in body
    # Malformed payloads are rejected by schema, never extracted.
    bad = client.post("/v1/reader/extract", json={"url": "ftp://x", "html": "tiny"})
    assert bad.status_code == 422


# ------------------------------------------------------------ mock analysis


def test_mock_analysis_request_carries_the_autopsy():
    request = MockAnalysisRequest(
        course="gate-cs", score=3.5, max_marks=10, accuracy=50,
        autopsy={"quadrants": {"fast-wrong": 2, "slow-wrong": 1}, "negativeLeakage": 1.0, "repairTopics": ["Paging"]},
    )
    assert request.autopsy["repairTopics"] == ["Paging"]
    assert MockAnalysisRequest().autopsy is None, "older callers without an autopsy still validate"


# ------------------------------------------------------------ audit regressions


def test_citation_gate_accepts_three_independent_sources():
    evidence = [
        {"chunk_id": "a-0", "source_id": "src-a", "title": "A", "url": "https://a.example", "text": "x"},
        {"chunk_id": "b-0", "source_id": "src-b", "title": "B", "url": "https://b.example", "text": "x"},
        {"chunk_id": "c-0", "source_id": "src-c", "title": "C", "url": "https://c.example", "text": "x"},
    ]
    package = {
        "notes": {"sections": [{"heading": "H", "body": "B", "claimIds": [0]}]},
        "claims": [{"text": "A claim.", "evidenceIds": ["a-0", "b-0", "c-0"]}],
        "flashcards": [{"question": "Q?", "answer": "A.", "claimIds": [0]}],
        "quiz": [{"question": "Q?", "options": ["a", "b", "c", "d"], "answer": 0, "claimIds": [0]}],
        "pyqs": [{
            "sourceType": "generated_practice",
            "label": "AI-generated practice — not a verified PYQ",
            "question": "Apply?", "claimIds": [0],
        }],
    }
    result = TOOLS.validate_package(package, evidence, "indexed")
    assert result["status"] == "approved", result


def test_pyq_drill_refuses_to_substitute_an_unrelated_topic():
    pool = [{
        "id": "q1", "question": "Paging?", "options": ["FIFO", "LRU"],
        "subject": "OS", "topic": "Paging", "difficulty": "easy", "marks": 1, "year": 2024,
    }]
    with pytest.raises(ToolError):
        run_tool("fetch_pyq_drill", ToolContext(pyq_pool=pool), {"topic": "Compilers"})


def test_consultant_diagnosis_reaches_the_teacher_prompt():
    turn = ChatTurn(mode="coach", hint_level=1, messages=[{"role": "user", "content": "why sorted?"}])
    system = _final_system(turn, [], {"strategy": "minimal_counterexample", "misconception": "assumes unsorted input works"})
    assert "minimal_counterexample" in system
    assert "assumes unsorted input works" in system


def test_confirmable_proposal_is_not_reported_as_applied():
    turn = ChatTurn(mode="coach", messages=[{"role": "user", "content": "cards please"}])
    observations = [{
        "tool": "propose_flashcards", "args": {},
        "result": {"proposed": 2, "requiresConfirm": True, "cards": []}, "error": None,
    }]
    system = _final_system(turn, observations, None)
    assert "NOT been saved" in system


# ---------------------------------------------------- chapter quality gates

def _two_section_manifest():
    return {
        "topicId": "algo-complexity", "mode": "complete_chapter", "readingLevel": "beginner",
        "sourceWordCount": 200, "wordFloor": 200,
        "sections": [
            {"id": "intro", "title": "Definition and scope", "objectiveIds": ["intro:objective"],
             "targetWords": {"min": 40, "ideal": 60, "max": 90}, "requiredTerms": [], "requiredComponents": []},
            {"id": "recap", "title": "Recap", "objectiveIds": ["recap:objective"],
             "targetWords": {"min": 40, "ideal": 60, "max": 90}, "requiredTerms": [], "requiredComponents": []},
        ],
        "objectives": [
            {"id": "intro:objective", "importance": "critical"},
            {"id": "recap:objective", "importance": "critical"},
        ],
    }


def _supported_evidence(text: str = "Asymptotic analysis describes growth as input size increases."):
    return [
        {"chunk_id": "mit-0", "source_id": "mit", "title": "MIT Algorithms", "url": "https://mit.example", "text": text},
        {"chunk_id": "nptel-0", "source_id": "nptel", "title": "NPTEL Algorithms", "url": "https://nptel.example", "text": text},
    ]


def _chapter_package(sections, claim_text: str = "Asymptotic analysis describes growth as input size increases."):
    return {
        "notes": {"sections": sections},
        "claims": [{"text": claim_text, "evidenceIds": ["mit-0", "nptel-0"]}],
        "flashcards": [{"question": "Q?", "answer": "A.", "claimIds": [0]}],
        "quiz": [{"question": "Q?", "options": ["a", "b", "c", "d"], "answer": 0, "claimIds": [0]}],
        "pyqs": [{"sourceType": "generated_practice", "label": "AI-generated practice — not a verified PYQ", "question": "Apply?", "claimIds": [0]}],
    }


def test_coverage_gate_blocks_a_missing_critical_section():
    body = "Asymptotic analysis describes growth as input size increases. " * 8
    package = _chapter_package([{"sectionId": "intro", "heading": "Definition and scope", "body": body, "claimIds": [0]}])
    result = TOOLS.validate_package(package, _supported_evidence(), "indexed", _two_section_manifest())
    assert result["status"] == "rejected"
    assert any(issue["category"] == "coverage" and "recap" in issue["reason"].lower() for issue in result["blockingIssues"]), result["blockingIssues"]


def test_coverage_gate_flags_a_section_below_its_contract_minimum():
    long_body = "Asymptotic analysis describes growth as input size increases. " * 8
    package = _chapter_package([
        {"sectionId": "intro", "heading": "Definition and scope", "body": long_body, "claimIds": [0]},
        {"sectionId": "recap", "heading": "Recap", "body": "Too short to teach anything.", "claimIds": []},
    ])
    result = TOOLS.validate_package(package, _supported_evidence(), "indexed", _two_section_manifest())
    assert result["status"] == "rejected"
    assert any(issue["category"] == "coverage" and "too short" in issue["reason"].lower() and issue["sectionId"] == "recap" for issue in result["blockingIssues"]), result["blockingIssues"]


def test_claim_support_rejects_a_valid_but_irrelevant_citation():
    body = "Asymptotic analysis describes growth as input size increases. " * 8
    package = _chapter_package([
        {"sectionId": "intro", "heading": "Definition and scope", "body": body, "claimIds": [0]},
        {"sectionId": "recap", "heading": "Recap", "body": body, "claimIds": [0]},
    ])
    irrelevant = _supported_evidence("Cooking pasta requires boiling water and a pinch of salt.")
    result = TOOLS.validate_package(package, irrelevant, "indexed", _two_section_manifest())
    assert result["status"] == "rejected"
    assert any(issue["category"] == "evidence" and "not supported" in issue["reason"].lower() for issue in result["blockingIssues"]), result["blockingIssues"]


def test_technical_gate_catches_a_broken_code_example():
    body = "Here is the rule explained in prose for a beginner with enough context words. " * 3
    broken = body + "\n```python\ndef broken(:\n    return 1\n```"
    package = _chapter_package([
        {"sectionId": "intro", "heading": "Definition and scope", "body": broken, "claimIds": [0]},
        {"sectionId": "recap", "heading": "Recap", "body": body, "claimIds": [0]},
    ])
    result = TOOLS.validate_package(package, _supported_evidence(), "indexed", _two_section_manifest())
    assert result["status"] == "rejected"
    assert any(issue["category"] == "accuracy" and "syntax" in issue["reason"].lower() for issue in result["blockingIssues"]), result["blockingIssues"]


def test_practice_provenance_gate_rejects_invented_years_and_incomplete_pyqs():
    from app.tools import review_practice_provenance

    invented = review_practice_provenance({"pyqs": [{"sourceType": "generated_practice", "label": "AI practice", "year": 2026}]})
    assert any("fabricated year" in issue["reason"].lower() for issue in invented), invented

    incomplete = review_practice_provenance({"pyqs": [{"sourceType": "verified_pyq", "question": "Q?", "year": 2024}]})
    assert any("lacks complete provenance" in issue["reason"].lower() for issue in incomplete), incomplete

    untyped = review_practice_provenance({"pyqs": [{"question": "Q?"}]})
    assert any("no explicit sourcetype" in issue["reason"].lower() for issue in untyped), untyped

    honest = review_practice_provenance({"pyqs": [{"sourceType": "generated_practice", "label": "AI-generated practice — not a verified PYQ", "question": "Q?", "difficulty": "medium"}]})
    assert honest == []
