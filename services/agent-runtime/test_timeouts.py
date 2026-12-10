"""Timeout-budget regression tests for the LLM paths.

Pins the aligned budgets (per-call 180s, chat chain 300s, structured chain
480s inside the API's 600s job window), the env overrides, the explicit
transport timeout config, and the per-model deadline sharing in
``rag._attempt_model`` (variant retries must not stack fresh timeouts).
"""
from __future__ import annotations

import time

import pytest

from app import llm_router
from app.llm_router import (
    CHAT_ATTEMPT_TIMEOUT,
    CHAT_TOTAL_BUDGET,
    STRUCTURED_ATTEMPT_TIMEOUT,
    STRUCTURED_TOTAL_BUDGET,
    call_timeout_seconds,
    chat_total_budget_seconds,
    http_timeout_config,
    structured_total_budget_seconds,
)
from app.rag import ModelAttemptError, OpenRouterRag, Settings


def make_provider() -> OpenRouterRag:
    settings = Settings(
        api_key="test-key",
        qdrant_url="",
        qdrant_api_key="",
        collection="test",
        model="strong-test",
        base_url="http://127.0.0.1:9/v1",
        fast_model="",
    )
    return OpenRouterRag(settings)


GOOD_BODY = {"choices": [{"message": {"content": "x" * 60}, "finish_reason": "stop"}]}


# --------------------------------------------------------------- budget values

def test_default_budgets_are_aligned_and_generous(monkeypatch):
    for name in ("LLM_CALL_TIMEOUT_MS", "LLM_TOTAL_BUDGET_MS", "LLM_STRUCTURED_TOTAL_BUDGET_MS"):
        monkeypatch.delenv(name, raising=False)
    assert call_timeout_seconds() == 180.0
    assert chat_total_budget_seconds() == 300.0
    assert structured_total_budget_seconds() == 480.0
    assert CHAT_ATTEMPT_TIMEOUT == 180
    assert CHAT_TOTAL_BUDGET == 300
    assert STRUCTURED_ATTEMPT_TIMEOUT == 180
    assert STRUCTURED_TOTAL_BUDGET == 480
    # Structured chain must fit the API's 600s job wait; chat fits inside the
    # web client's 300s model timeout with the chain budget equal to it.
    assert STRUCTURED_TOTAL_BUDGET < 600
    assert CHAT_TOTAL_BUDGET <= 300


def test_env_overrides_and_invalid_values(monkeypatch):
    monkeypatch.setenv("LLM_CALL_TIMEOUT_MS", "45000")
    monkeypatch.setenv("LLM_TOTAL_BUDGET_MS", "90000")
    assert call_timeout_seconds() == 45.0
    assert chat_total_budget_seconds() == 90.0
    monkeypatch.setenv("LLM_CALL_TIMEOUT_MS", "not-a-number")
    assert call_timeout_seconds() == 180.0, "invalid env falls back to the safe default"


def test_http_timeout_config_is_explicit(monkeypatch):
    monkeypatch.delenv("LLM_CALL_TIMEOUT_MS", raising=False)
    config = http_timeout_config()
    assert config["connect"] == 10.0
    assert config["pool"] == 10.0
    assert config["read"] == 180.0
    assert config["write"] == 180.0


# ------------------------------------------------------- per-model deadline

def test_attempt_model_with_expired_deadline_never_calls_provider():
    provider = make_provider()
    calls: list[float] = []

    def fake_post(payload, timeout):
        calls.append(timeout)
        return 200, GOOD_BODY, ""

    provider._post = fake_post  # type: ignore[method-assign]
    with pytest.raises(ModelAttemptError):
        provider._attempt_model(
            "model-a",
            [{"role": "user", "content": "hello"}],
            max_tokens=100,
            temperature=0.2,
            json_mode=False,
            deadline=time.monotonic() - 1,
        )
    assert calls == [], "no provider call may start after the model deadline"


def test_variant_retries_share_one_deadline(monkeypatch):
    # Capability cache is process-global; isolate this test from others.
    from app import llm_gateway

    llm_gateway.reset_capabilities()
    provider = make_provider()
    seen_timeouts: list[float] = []
    calls = {"count": 0}

    def fake_post(payload, timeout):
        seen_timeouts.append(timeout)
        calls["count"] += 1
        if calls["count"] == 1:
            return 400, None, "response_format is not supported"
        return 200, GOOD_BODY, ""

    provider._post = fake_post  # type: ignore[method-assign]
    deadline = time.monotonic() + 30
    text, _finish = provider._attempt_model(
        "model-a",
        [{"role": "user", "content": "hello"}],
        max_tokens=100,
        temperature=0.2,
        json_mode=True,
        deadline=deadline,
    )
    assert text == "x" * 60
    assert calls["count"] == 2, "400 on the json variant retries bare"
    assert all(0 < t <= 30 for t in seen_timeouts), "every variant post is bounded by the shared deadline"
    assert seen_timeouts[1] <= seen_timeouts[0] + 0.01, "retry gets only time remaining, not a fresh budget"
