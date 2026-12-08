"""Sprint 3 (EduSwarm 2.0) regression tests: Feynman examiner + adversarial code review."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app import main as main_module
from app.feynman import grade_teachback, local_grade
from app.main import app

client = TestClient(app)

RICH_TEXT = (
    "Binary search works because the array is sorted, so comparing the middle "
    "element lets us discard half the interval every step. The invariant is that "
    "the target always remains inside the current range. With empty input there "
    "is nothing to search, and the worst case is logarithmic."
)
TERMS = ["binary", "sorted", "invariant", "interval", "logarithmic", "target"]


def test_local_rubric_rewards_invariant_and_edge_language():
    rich = local_grade(RICH_TEXT, TERMS)
    poor = local_grade("It halves the array somehow and is fast.", TERMS)
    assert rich["score"]["total"] > poor["score"]["total"] + 25
    assert rich["score"]["accuracy"] <= 40
    assert rich["score"]["invariantClarity"] <= 30
    assert rich["score"]["edgeCases"] <= 30
    assert len(rich["followUps"]) == 2
    assert rich["provider"] == "runtime-local"


class _BrokenRag:
    def structured_generate(self, prompt, validator=None, long=False):
        raise RuntimeError("provider asleep")


def test_grade_teachback_falls_back_when_the_provider_fails():
    graded = grade_teachback(RICH_TEXT, "Binary Search", TERMS, "excerpt", _BrokenRag())
    assert graded["provider"] == "runtime-local"
    assert graded["score"]["total"] == (
        graded["score"]["accuracy"] + graded["score"]["invariantClarity"] + graded["score"]["edgeCases"]
    )


class _GradingRag:
    prompts: list[str] = []

    def structured_generate(self, prompt, validator=None, long=False):
        _GradingRag.prompts.append(prompt)
        value = {
            "score": {"accuracy": 999, "invariantClarity": 25, "edgeCases": -4, "total": 999},
            "feedback": "Good core.",
            "followUps": ["Why sorted?", "Empty input?"],
            "misconceptions": ["confuses halves with thirds"],
        }
        if validator is not None:
            validator(value)
        return value


def test_grade_teachback_clamps_model_scores_to_the_rubric():
    graded = grade_teachback(RICH_TEXT, "Binary Search", TERMS, "excerpt", _GradingRag())
    assert graded["provider"] == "agent"
    assert graded["score"] == {"accuracy": 40, "invariantClarity": 25, "edgeCases": 0, "total": 65}
    assert graded["followUps"] == ["Why sorted?", "Empty input?"]


def test_feynman_endpoint_shape_without_a_provider_key(monkeypatch):
    monkeypatch.setenv("LLM_API_KEY", "")
    response = client.post("/v1/feynman", json={
        "topic_id": "algo-complexity", "topic_title": "Binary Search",
        "text": RICH_TEXT, "key_terms": TERMS, "lesson_excerpt": "excerpt",
    })
    assert response.status_code == 200
    body = response.json()
    assert body["score"]["total"] <= 100
    assert len(body["followUps"]) == 2


def test_evaluate_code_prompt_requests_adversarial_inputs(monkeypatch):
    captured = {}

    class FakeRag:
        def structured_generate(self, prompt):
            captured["prompt"] = prompt
            return {
                "verdict": "risky", "score": 40, "findings": ["fails on empty"],
                "strengths": [], "complexity": "O(n)", "corrected_code": None,
                "adversarial_inputs": ["[]", ""],
            }

    monkeypatch.setattr(main_module, "OpenRouterRag", FakeRag)
    response = client.post("/v1/evaluate-code", json={
        "language": "python", "code": "def f(a):\n  return a[0]", "problem": "first element",
    })
    assert response.status_code == 200
    assert "adversarial_inputs" in captured["prompt"]
    assert response.json()["adversarial_inputs"] == ["[]", ""]
