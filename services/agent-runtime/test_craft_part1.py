"""Craft Part 1 runtime tests.

Covers the Python half of the upgrade:

* provider-pool configuration (``LLM_PROVIDERS`` JSON and numbered vars),
  legacy single-provider compatibility, and per-provider circuit breakers
  with telemetry;
* RAG provider targets derived from the pool;
* the shared ``AgentRuntime`` (workspace redaction, inert ``<sandbox_demo>``
  extraction, tool/widget event folding);
* the new runtime endpoints ``/v1/agent/interact``, ``/v1/craft/field-note``
  and ``/v1/craft/articles/expand``.

No network: model calls are monkeypatched, and the runtime gate is satisfied
by conftest's ``ALLOW_OPEN_RUNTIME=1``.
"""
from __future__ import annotations

import json
import os

import pytest
from fastapi.testclient import TestClient

from app import llm_gateway
from app.agent_runtime import AgentRuntime, SandboxDemoStream, extract_sandbox_demos
from app.main import app
from app.rag import OpenRouterRag, Settings
from app.tools import sanitize_workspace_context

client = TestClient(app)

POOL = [
    {
        "id": "alpha",
        "name": "Alpha",
        "base_url": "https://one.example.com/v1",
        "api_key": "alpha-key",
        "strong_model": "one-large",
        "fast_model": "one-small",
        "fallback_models": ["one-alt"],
    },
    {
        "id": "beta",
        "name": "Beta",
        "base_url": "https://two.example.com/v1",
        "api_key": "beta-key",
        "strong_model": "two-large",
        "fallback_models": ["two-alt"],
    },
]


@pytest.fixture(autouse=True)
def clean_provider_env(monkeypatch):
    for key in list(os.environ):
        if key == "LLM_PROVIDERS" or key.startswith("LLM_PROVIDER_"):
            monkeypatch.delenv(key, raising=False)
    for key in (
        "LLM_BASE_URL", "LLM_API_KEY", "LLM_STRONG_MODEL", "LLM_FAST_MODEL",
        "LLM_FALLBACK_MODELS", "OPENROUTER_BASE_URL", "OPENROUTER_API_KEY", "OPENROUTER_MODEL",
    ):
        monkeypatch.delenv(key, raising=False)
    llm_gateway.reset_provider_circuits()
    llm_gateway.reset_capabilities()
    yield
    llm_gateway.reset_provider_circuits()


# ------------------------------------------------------------ provider pool

def test_json_provider_pool_is_ordered_and_non_secret(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDERS", json.dumps(POOL))
    assert llm_gateway.provider_pool_configured() is True
    providers = llm_gateway.configured_providers()
    assert [provider.id for provider in providers] == ["alpha", "beta"]
    assert providers[0].legacy is False
    assert providers[0].openrouter is False
    assert providers[1].fallback_models == ("two-alt",)
    assert llm_gateway.base_url() == "https://one.example.com/v1"
    assert llm_gateway.strong_model() == "one-large"
    assert llm_gateway.fast_model() == "one-small"
    assert llm_gateway.llm_configured() is True
    assert llm_gateway.provider_name() == "openai-compatible"
    assert llm_gateway.configured_models() == [
        "one-large", "one-small", "one-alt", "two-large", "two-alt",
    ]

    telemetry = llm_gateway.llm_router_telemetry()
    assert telemetry["poolConfigured"] is True
    assert telemetry["failureThreshold"] == 3
    assert telemetry["cooldownMs"] == 60_000
    assert [entry["id"] for entry in telemetry["providers"]] == ["alpha", "beta"]
    assert all("apiKey" not in entry and "api_key" not in entry for entry in telemetry["providers"])


def test_numbered_provider_variables_build_the_same_pool(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDER_1_BASE_URL", "https://one.example.com/v1")
    monkeypatch.setenv("LLM_PROVIDER_1_API_KEY", "k1")
    monkeypatch.setenv("LLM_PROVIDER_1_STRONG_MODEL", "one-large")
    monkeypatch.setenv("LLM_PROVIDER_2_BASE_URL", "https://two.example.com/v1")
    monkeypatch.setenv("LLM_PROVIDER_2_API_KEY", "k2")
    monkeypatch.setenv("LLM_PROVIDER_2_STRONG_MODEL", "two-large")
    monkeypatch.setenv("LLM_PROVIDER_2_FALLBACK_MODELS", "two-alt")
    assert llm_gateway.provider_pool_configured() is True
    providers = llm_gateway.configured_providers()
    assert [provider.id for provider in providers] == ["provider-1", "provider-2"]
    assert providers[1].fallback_models == ("two-alt",)


def test_invalid_pool_json_falls_back_to_the_legacy_provider(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDERS", "{not json")
    monkeypatch.setenv("LLM_BASE_URL", "https://legacy.example.com/v1")
    monkeypatch.setenv("LLM_API_KEY", "legacy-key")
    monkeypatch.setenv("LLM_STRONG_MODEL", "legacy-large")
    assert llm_gateway.provider_pool_configured() is False
    providers = llm_gateway.configured_providers()
    assert len(providers) == 1
    assert providers[0].id == "legacy"
    assert providers[0].legacy is True
    assert providers[0].strong_model == "legacy-large"
    assert llm_gateway.base_url() == "https://legacy.example.com/v1"


# ---------------------------------------------------------- circuit breaker

def test_three_failures_open_a_circuit_and_one_half_open_probe(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDERS", json.dumps(POOL))
    provider = llm_gateway.configured_providers()[0]

    for _ in range(3):
        llm_gateway.record_provider_failure(provider, "boom")
    snapshot = {entry["id"]: entry for entry in llm_gateway.provider_circuit_snapshot()}
    assert snapshot["alpha"]["state"] == "open"
    assert snapshot["alpha"]["consecutiveFailures"] == 3
    assert snapshot["alpha"]["cooldownRemainingMs"] > 0
    assert snapshot["beta"]["state"] == "closed"
    assert llm_gateway.acquire_provider_circuit(provider) is False

    real_monotonic = llm_gateway.time.monotonic
    monkeypatch.setattr(llm_gateway.time, "monotonic", lambda: real_monotonic() + 61.0)
    assert llm_gateway.acquire_provider_circuit(provider) is True, "cooldown elapsed: one probe"
    assert llm_gateway.acquire_provider_circuit(provider) is False, "a second concurrent probe is refused"
    llm_gateway.record_provider_failure(provider, "probe failed")
    snapshot = {entry["id"]: entry for entry in llm_gateway.provider_circuit_snapshot()}
    assert snapshot["alpha"]["state"] == "open", "a failed probe reopens the circuit"
    assert snapshot["alpha"]["totalFailures"] == 4


def test_success_closes_the_circuit_and_resets_counters(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDERS", json.dumps(POOL))
    provider = llm_gateway.configured_providers()[0]
    for _ in range(3):
        llm_gateway.record_provider_failure(provider, "boom")
    llm_gateway.record_provider_success(provider)
    snapshot = {entry["id"]: entry for entry in llm_gateway.provider_circuit_snapshot()}
    assert snapshot["alpha"]["state"] == "closed"
    assert snapshot["alpha"]["consecutiveFailures"] == 0
    assert snapshot["alpha"]["totalSuccesses"] == 1
    assert snapshot["alpha"]["lastError"] is None


# ---------------------------------------------------------------- RAG pool

def test_rag_provider_targets_follow_the_pool(monkeypatch):
    monkeypatch.setenv("LLM_PROVIDERS", json.dumps(POOL))
    settings = Settings(
        api_key="k", qdrant_url="", qdrant_api_key="", collection="c",
        model="one-large", base_url="https://one.example.com/v1", fast_model="one-small",
    )
    rag = OpenRouterRag(settings)
    targets = rag._provider_targets()
    assert len(targets) == 2
    assert targets[0][0] is rag, "the client matching a provider is reused"
    assert targets[0][1].id == "alpha"
    assert targets[1][1].id == "beta"
    assert targets[1][0].settings.base_url == "https://two.example.com/v1"


def test_rag_without_a_pool_keeps_the_single_legacy_target():
    settings = Settings(api_key="k", qdrant_url="", qdrant_api_key="", collection="c", model="m", base_url="https://legacy.example.com/v1")
    rag = OpenRouterRag(settings)
    targets = rag._provider_targets()
    assert len(targets) == 1
    assert targets[0] == (rag, None)


# -------------------------------------------------------------- AgentRuntime

def test_sandbox_demos_are_extracted_inert():
    raw = (
        '<sandbox_demo title="Counter">'
        '<button onclick="alert(1)">Go</button>'
        '<script>alert(2)</script>'
        '<a href="javascript:alert(3)">x</a>'
        '<style>body{background:url(https://evil.example/x.png)}</style>'
        '</sandbox_demo>'
    )
    reply, demos = extract_sandbox_demos(raw)
    assert reply == ""
    assert len(demos) == 1
    demo = demos[0]
    assert demo["kind"] == "sandbox_demo"
    assert demo["title"] == "Counter"
    assert demo["sanitized"] is True
    markup = demo["html"].lower()
    assert "script" not in markup
    assert "onclick" not in markup
    assert "javascript:" not in markup
    assert "evil.example" not in markup
    assert "<button>go</button>" in markup


def test_sandbox_demos_are_capped_per_reply():
    raw = "".join(f'<sandbox_demo title="D{index}"><p>Demo {index}</p></sandbox_demo>' for index in range(7))
    _reply, demos = extract_sandbox_demos(raw)
    assert len(demos) == 4


def test_workspace_context_is_bounded_and_redacted():
    cleaned = sanitize_workspace_context({
        "api_key": "sk-live-abcdef1234567890",
        "tree": "x" * 5000,
        "files": [{"path": "a.ts", "content": "const token = 'sk-live-abcdef1234567890';"}],
    })
    dumped = json.dumps(cleaned)
    assert "sk-live-abcdef1234567890" not in dumped
    assert "[redacted]" in dumped
    assert len(cleaned["tree"]) <= 1200
    assert cleaned["files"][0]["path"] == "a.ts"


def test_agent_runtime_folds_events_into_one_result(monkeypatch):
    events = [
        {"type": "text_delta", "text": "Here you go <sandbox_demo title=\"T\"><p>Hi</p></sandbox_demo>"},
        {"type": "tool_start", "tool": "mastery", "step": 1, "args": {"topic": "dp"}},
        {"type": "tool_result", "tool": "mastery", "step": 1, "ok": True, "summary": "done"},
        {"type": "ui_widget", "widget": {"type": "quiz"}},
        {"type": "done", "model": "fake-model"},
    ]
    monkeypatch.setattr("app.agent_runtime.run_chat", lambda turn, rag: iter(events))

    class FakeRag:
        last_meta = {"provider": "fake"}

    runtime = AgentRuntime(rag=FakeRag())
    result = runtime.handle_user_interaction({
        "message": "hello",
        "workspace_context": {"tree": "src", "api_key": "sk-live-abcdef1234567890"},
    })
    assert result["ok"] is True
    assert result["model"] == "fake-model"
    assert result["provider"] == "fake"
    assert result["workspaceApplied"] is True
    assert result["sandboxDemos"][0]["sanitized"] is True
    assert result["toolCalls"][0]["status"] == "done"
    assert result["toolCalls"][0]["ok"] is True
    assert result["widgets"] == [{"type": "quiz"}]


def test_agent_runtime_requires_a_message():
    runtime = AgentRuntime(rag=object())
    with pytest.raises(ValueError):
        runtime.handle_user_interaction({"message": "   "})


# ------------------------------------------------------------------ endpoints

def test_agent_interact_endpoint(monkeypatch):
    def fake_interact(self, request, rag=None):
        return {"ok": True, "reply": "hello back", "mode": "solve", "sandboxDemos": [], "toolCalls": []}

    monkeypatch.setattr(AgentRuntime, "handle_user_interaction", fake_interact)
    response = client.post("/v1/agent/interact", json={"message": "hello"})
    assert response.status_code == 200, response.text
    assert response.json()["reply"] == "hello back"


def test_agent_interact_empty_message_is_422():
    response = client.post("/v1/agent/interact", json={"message": ""})
    assert response.status_code == 422


def _fake_structured(value):
    def fake(self, prompt, validator=None, long=False):
        if validator is not None:
            validator(value)
        return value
    return fake


def test_craft_field_note_endpoint_normalizes(monkeypatch):
    monkeypatch.setattr("app.main.OpenRouterRag.structured_generate", _fake_structured({
        "title": "Your June field note",
        "subtitle": "Steady progress",
        "summary": "You moved forward.",
        "topics": ["algorithms", "<b>ml</b>"],
        "sections": [
            {"heading": "Where you moved", "body": "You completed two topics this month and kept a steady review cadence."},
            {"heading": "Weak spot", "body": "Dynamic programming still slips under time pressure."},
            {"heading": "Drill", "body": "Do five mixed DP questions without notes, then review only the failures."},
        ],
    }))
    response = client.post("/v1/craft/field-note", json={
        "goal": "gate-cs", "periodKey": "gate-cs:2026-06", "depth": "standard",
        "delta": {"current": {"reviews": 4}}, "snapshot": {}, "learner": {"dailyMinutes": 60},
        "evidence": [{"title": "A paper", "url": "https://example.com/paper", "excerpt": "Useful"}],
    })
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["title"] == "Your June field note"
    assert body["topics"] == ["algorithms", "ml"]
    assert len(body["sections"]) == 3
    assert body["readingMinutes"] >= 1
    assert "provider" in body


def test_craft_field_note_rejects_an_invalid_note(monkeypatch):
    def unvalidated(self, prompt, validator=None, long=False):
        return {"title": "", "sections": []}

    monkeypatch.setattr("app.main.OpenRouterRag.structured_generate", unvalidated)
    response = client.post("/v1/craft/field-note", json={"goal": "gate-cs", "depth": "standard"})
    assert response.status_code == 502, "a note that normalizes to empty is the provider's invalid output"

    monkeypatch.setattr("app.main.OpenRouterRag.structured_generate", _fake_structured({"title": "", "sections": []}))
    response = client.post("/v1/craft/field-note", json={"goal": "gate-cs", "depth": "standard"})
    assert response.status_code == 503, "a validator rejection means the provider could not produce a usable note"


def test_craft_expand_endpoint_appends_a_section(monkeypatch):
    monkeypatch.setattr("app.main.OpenRouterRag.structured_generate", _fake_structured({
        "heading": "Practice lab: DP",
        "body": "Work through five mixed dynamic-programming questions without notes, then review only the failures.",
    }))
    response = client.post("/v1/craft/articles/expand", json={
        "articleId": "article_1", "title": "Monthly note", "goal": "gate-cs",
        "sections": [{"heading": "Month at a glance", "body": "Existing body."}],
        "focus": "dynamic programming",
    })
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["heading"] == "Practice lab: DP"
    assert body["body"].startswith("Work through")
    assert "provider" in body


def test_craft_expand_rejects_a_duplicate_heading(monkeypatch):
    monkeypatch.setattr("app.main.OpenRouterRag.structured_generate", _fake_structured({
        "heading": "Month at a glance",
        "body": "This repeats an existing heading and must not be appended to the article.",
    }))
    response = client.post("/v1/craft/articles/expand", json={
        "articleId": "article_1", "title": "Monthly note", "goal": "gate-cs",
        "sections": [{"heading": "Month at a glance", "body": "Existing body."}],
    })
    assert response.status_code == 503


# ------------------------------------------------- SandboxDemoStream (chat)

def test_demo_stream_holds_partial_tags_and_emits_when_closed():
    stream = SandboxDemoStream()
    visible, demos = stream.push("Hello <sand")
    assert visible == "Hello "
    assert demos == []
    visible, demos = stream.push("box_demo title='Split'><button>Go</button></sandbox_demo> world")
    assert visible == " world"
    assert demos and demos[0]["title"] == "Split"
    assert "script" not in demos[0]["html"].lower()
    assert "<button>Go</button>" in demos[0]["html"]
    # Duplicate blocks never render twice.
    _visible, again = stream.push('<sandbox_demo title="Split"><button>Go</button></sandbox_demo>')
    assert again == []


def test_demo_stream_handles_text_split_mid_demo():
    stream = SandboxDemoStream()
    assert stream.push("A <sandbox_demo title='T'><p>one") == ("A ", [])
    visible, demos = stream.push(" two</p></sandbox_demo> B")
    assert visible == " B"
    assert len(demos) == 1
    assert "one two" in demos[0]["html"]


def test_demo_stream_flush_drops_unclosed_tail():
    stream = SandboxDemoStream()
    visible, _demos = stream.push("Before <sandbox_demo title='Never closes'><p>half")
    assert visible == "Before "
    visible, demos = stream.flush()
    assert demos == []
    assert "sandbox_demo" not in visible
    assert "half" not in visible


def test_demo_stream_holds_partial_close_tags():
    stream = SandboxDemoStream()
    visible, _demos = stream.push("done </sandbox")
    assert visible == "done "
    visible, demos = stream.flush()
    assert demos == []
    # The partial tag was held back and dropped, never echoed as text.
    assert visible == ""
    assert "sandbox" not in visible


def test_demo_stream_caps_demos_per_reply():
    stream = SandboxDemoStream()
    raw = "".join(f'<sandbox_demo title="D{index}"><p>Demo {index}</p></sandbox_demo>' for index in range(7))
    visible, demos = stream.push(raw)
    assert visible == ""
    assert len(demos) == 4


# ------------------------------------------------------ /v1/chat demo relay

def test_chat_stream_strips_demo_markup_and_emits_demo_events(monkeypatch):
    seen = {}

    def fake_run_chat(turn, rag):
        seen["workspace"] = dict(turn.workspace_context)
        yield {"type": "start", "mode": turn.mode, "hintLevel": turn.hint_level}
        yield {"type": "text_delta", "text": "Hello <sandbox_demo title='Split'><button>Go</button>"}
        yield {"type": "text_delta", "text": "</sandbox_demo> world"}
        yield {"type": "done", "model": "fake", "mode": turn.mode}

    monkeypatch.setattr("app.main.run_chat", fake_run_chat)
    monkeypatch.setattr("app.main.OpenRouterRag", lambda: object())
    response = client.post("/v1/chat", json={
        "messages": [{"role": "user", "content": "hi"}],
        "workspace_context": {"source": "craft", "title": "Scaling a queue"},
    })
    assert response.status_code == 200, response.text
    raw = response.text
    assert seen["workspace"]["title"] == "Scaling a queue"
    assert "<sandbox_demo" not in raw
    assert "event: sandbox_demo" in raw
    assert '"title": "Split"' in raw
    assert "Hello " in raw and "world" in raw


def test_craft_build_plan_normalizes_steps(monkeypatch):
    monkeypatch.setattr("app.main.OpenRouterRag.structured_generate", _fake_structured({
        "title": "Build a token bucket",
        "pitch": "A rate limiter you can test.",
        "minutes": 40,
        "steps": [
            {"title": "Run the bucket", "task": "Run it and print the tokens left.", "code": "tokens = 10", "language": "python", "checkpoint": "Tokens decrease."},
            {"title": "Add refill", "task": "Refill one token per second.", "code": "tokens += 1", "language": "py"},
            {"title": "Test the burst", "task": "Send 20 requests at once and check the cap.", "code": "console.log(20)", "language": "js"},
        ],
        "stretch": ["Move the bucket to Redis"],
    }))
    response = client.post("/v1/craft/build-plan", json={"title": "Rate limiting", "content": "A token bucket article."})
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["title"] == "Build a token bucket"
    assert body["minutes"] == 40
    assert len(body["steps"]) == 3
    assert body["steps"][1]["language"] == "python"
    assert body["steps"][2]["language"] == "javascript"
    assert body["stretch"] == ["Move the bucket to Redis"]


def test_craft_build_plan_rejects_a_thin_plan(monkeypatch):
    monkeypatch.setattr("app.main.OpenRouterRag.structured_generate", _fake_structured({
        "title": "Too small", "steps": [{"title": "One", "task": "Do a thing"}],
    }))
    response = client.post("/v1/craft/build-plan", json={"title": "T"})
    assert response.status_code == 502
