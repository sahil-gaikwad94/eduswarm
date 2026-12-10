"""Post-Sprint-4 audit regressions: runtime secret gate + curriculum parser."""
from __future__ import annotations

from fastapi.testclient import TestClient

from app.curriculum import curriculum_topics
from app.main import app

client = TestClient(app)

FEYNMAN_BODY = {
    "topic_id": "algo-complexity",
    "topic_title": "Binary Search",
    "text": "Binary search halves the sorted interval each step because the target stays inside it. Empty input returns nothing.",
    "key_terms": ["binary", "sorted", "invariant"],
    "lesson_excerpt": "excerpt",
}


def test_curriculum_parser_covers_the_full_catalog():
    topics = curriculum_topics()
    assert len(topics) >= 299
    assert topics["algo-complexity"]["title"]
    goals = {t["goal"] for t in topics.values()}
    assert goals == {"gate-cs", "web-dev", "ai-ml"}


def test_runtime_secret_gate_blocks_v1_without_the_header(monkeypatch):
    monkeypatch.setenv("RUNTIME_SECRET", "audit-secret")
    blocked = client.post("/v1/feynman", json=FEYNMAN_BODY)
    assert blocked.status_code == 401

    allowed = client.post(
        "/v1/feynman", json=FEYNMAN_BODY,
        headers={"x-eduswarm-runtime-secret": "audit-secret"},
    )
    assert allowed.status_code == 200

    wrong = client.post(
        "/v1/feynman", json=FEYNMAN_BODY,
        headers={"x-eduswarm-runtime-secret": "nope"},
    )
    assert wrong.status_code == 401


def test_runtime_secret_gate_leaves_health_open(monkeypatch):
    monkeypatch.setenv("RUNTIME_SECRET", "audit-secret")
    assert client.get("/health").status_code == 200


def test_runtime_without_secret_fails_closed(monkeypatch):
    # Item 9/N1: no secret + no ALLOW_OPEN_RUNTIME => 503, never open LLM.
    # (This test previously enshrined the fail-open behaviour.)
    monkeypatch.delenv("RUNTIME_SECRET", raising=False)
    monkeypatch.delenv("AGENT_RUNTIME_SECRET", raising=False)
    monkeypatch.delenv("ALLOW_OPEN_RUNTIME", raising=False)
    resp = client.post("/v1/feynman", json=FEYNMAN_BODY)
    assert resp.status_code == 503
    assert resp.json()["code"] == "runtime_not_configured"
