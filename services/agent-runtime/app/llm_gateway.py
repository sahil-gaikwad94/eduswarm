"""One provider-agnostic OpenAI-compatible gateway.

EduSwarm does not require OpenRouter. Any OpenAI-compatible endpoint works:

    LLM_BASE_URL=https://api.your-provider.com/v1
    LLM_API_KEY=sk-...
    LLM_STRONG_MODEL=deepseek-chat
    LLM_FAST_MODEL=qwen-2.5-32b-instruct
    LLM_FALLBACK_MODELS=meta-llama/llama-3.3-70b-instruct

The legacy ``OPENROUTER_*`` names are accepted as aliases so an existing
deployment keeps working without a migration.

Three rules live here so every caller shares them:

1. ``reasoning`` is an OpenRouter-only request field. It is sent only when the
   base URL is actually openrouter.ai; strict OpenAI-compatible servers reject
   it with a 400/422.
2. ``openrouter/free`` is appended only for OpenRouter.
3. Model eligibility never requires OpenRouter's ``pricing`` object. Providers
   such as Groq, DeepSeek, Together, Fireworks, Cerebras, Ollama and vLLM omit
   it, and filtering on it used to drop 100% of their models.

Per-model capability flags (``json_object``, ``reasoning``) are learned from
the first rejection and cached for the process, so a picky model costs one
retry instead of one failed request per call.
"""
from __future__ import annotations

import os
import threading
from urllib.parse import urlparse

DEFAULT_OPENROUTER_BASE = "https://openrouter.ai/api/v1"


def _first_env(*names: str) -> str:
    for name in names:
        value = os.getenv(name, "").strip()
        if value:
            return value
    return ""


def base_url() -> str:
    raw = (_first_env("LLM_BASE_URL", "OPENROUTER_BASE_URL") or DEFAULT_OPENROUTER_BASE).strip().rstrip("/")
    # Tolerate a base URL pasted with the endpoint already appended (with or without a trailing slash).
    if raw.endswith("/chat/completions"):
        raw = raw[: -len("/chat/completions")]
    return raw.rstrip("/")


def api_key() -> str:
    return _first_env("LLM_API_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY")


def is_openrouter(base: str | None = None) -> bool:
    """True only when the endpoint is actually OpenRouter."""
    candidate = base or base_url()
    try:
        host = (urlparse(candidate).hostname or "").lower()
    except ValueError:
        host = ""
    return host == "openrouter.ai" or host.endswith(".openrouter.ai")


def byo_mode(base: str | None = None) -> bool:
    """True when the operator explicitly configured a BYO provider.

    BYO mode is selected by setting ``LLM_BASE_URL`` (or the legacy
    ``OPENROUTER_BASE_URL``) to a non-OpenRouter endpoint. Without either,
    the legacy OpenRouter discovery chain applies (including against a
    localhost stand-in), which keeps existing deployments and tests
    behaving exactly as before.
    """
    configured = _first_env("LLM_BASE_URL", "OPENROUTER_BASE_URL")
    if not configured:
        return False
    return not is_openrouter(base or configured)


def provider_name(base: str | None = None) -> str:
    return "openai-compatible" if byo_mode(base) else "openrouter"


def strong_model() -> str:
    return _first_env("LLM_STRONG_MODEL", "OPENROUTER_MODEL")


def fast_model() -> str:
    return _first_env("LLM_FAST_MODEL")


def fallback_models() -> list[str]:
    return [part.strip() for part in _first_env("LLM_FALLBACK_MODELS", "OPENROUTER_FALLBACK_MODELS").split(",") if part.strip()]


def paid_fallback_model() -> str:
    return _first_env("LLM_PAID_FALLBACK_MODEL", "OPENROUTER_PAID_FALLBACK_MODEL")


def configured_models(tier: str = "strong") -> list[str]:
    """Configured ids in preference order for a tier, deduplicated."""
    strong, fast = strong_model(), fast_model()
    ordered = [fast, strong] if tier == "fast" else [strong, fast]
    return list(dict.fromkeys([model for model in [*ordered, *fallback_models()] if model]))


def prefer_tier(chain: list[str], tier: str, is_cooling: Any = None) -> list[str]:
    """Move the tier's configured model to the front when it is in the chain and healthy."""
    preferred = fast_model() if tier == "fast" else strong_model()
    if preferred and preferred in chain and not (callable(is_cooling) and is_cooling(preferred)):
        return [preferred, *[model for model in chain if model != preferred]]
    return chain


# --------------------------------------------------------------- capabilities

_CAPABILITIES: dict[tuple[str, str], set[str]] = {}
_CAP_LOCK = threading.Lock()


def supports(model: str, capability: str, base: str | None = None) -> bool:
    """False only when this model has already rejected the capability."""
    with _CAP_LOCK:
        rejected = _CAPABILITIES.get((base or base_url(), model), set())
    return capability not in rejected


def mark_unsupported(model: str, capability: str, base: str | None = None) -> None:
    with _CAP_LOCK:
        _CAPABILITIES.setdefault((base or base_url(), model), set()).add(capability)


def reset_capabilities() -> None:
    """Test helper."""
    with _CAP_LOCK:
        _CAPABILITIES.clear()
