"""Item 9/N1 gate tests: fail-closed without secret, 401 with wrong secret,
open only with explicit ALLOW_OPEN_RUNTIME=1."""
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

CHAT_BODY = {"messages": [{"role": "user", "content": "hi"}]}


def _clear_secrets(monkeypatch):
    monkeypatch.delenv("RUNTIME_SECRET", raising=False)
    monkeypatch.delenv("AGENT_RUNTIME_SECRET", raising=False)
    monkeypatch.delenv("ALLOW_OPEN_RUNTIME", raising=False)


def test_mutating_endpoints_503_without_secret(monkeypatch):
    _clear_secrets(monkeypatch)
    for path, body in [
        ("/v1/chat", CHAT_BODY),
        ("/v1/agent-chat", CHAT_BODY),
        ("/v1/doubt-solve", {"messages": [{"role": "user", "content": "why?"}]}),
        ("/v1/topic-jobs", {"job_id": "gate-test-1", "topic_id": "algo-complexity"}),
        ("/v1/reader/extract", {"url": "https://example.com/a", "html": "<p>x</p>"}),
        ("/v1/knowledge/documents", {"source_id": "s1", "chunks": []}),
    ]:
        resp = client.post(path, json=body)
        assert resp.status_code == 503, (path, resp.status_code, resp.text)
        assert resp.json()["code"] == "runtime_not_configured"


def test_health_and_ready_stay_open_without_secret(monkeypatch):
    _clear_secrets(monkeypatch)
    assert client.get("/health").status_code == 200
    ready = client.get("/ready")
    # /ready may 503 without an LLM key, but must never be secret-gated.
    assert ready.status_code in (200, 503)
    if ready.status_code == 200:
        assert ready.json()["runtimeSecretConfigured"] is False
        assert ready.json()["configured"] is False


def test_allow_open_runtime_opt_in(monkeypatch):
    _clear_secrets(monkeypatch)
    monkeypatch.setenv("ALLOW_OPEN_RUNTIME", "1")
    resp = client.post("/v1/chat", json=CHAT_BODY)
    assert resp.status_code != 503
    assert resp.status_code != 401


def test_secret_set_rejects_missing_and_wrong_header(monkeypatch):
    _clear_secrets(monkeypatch)
    monkeypatch.setenv("RUNTIME_SECRET", "gate-secret")
    assert client.post("/v1/chat", json=CHAT_BODY).status_code == 401
    wrong = client.post("/v1/chat", json=CHAT_BODY, headers={"x-eduswarm-runtime-secret": "nope"})
    assert wrong.status_code == 401
    right = client.post("/v1/chat", json=CHAT_BODY, headers={"x-eduswarm-runtime-secret": "gate-secret"})
    assert right.status_code != 401
    assert right.status_code != 503
