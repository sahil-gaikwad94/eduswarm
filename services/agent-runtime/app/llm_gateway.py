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

Optional provider pool (three-provider routing with automatic fallback):

* ``LLM_PROVIDERS`` — JSON array of provider objects::

      [{"id":"primary","base_url":"https://api.one/v1","api_key":"...",
        "strong_model":"large","fast_model":"small",
        "fallback_models":["alt"],"paid_fallback_model":"paid"}]

* or numbered variables ``LLM_PROVIDER_1_BASE_URL``, ``_API_KEY``,
  ``_STRONG_MODEL``, ``_FAST_MODEL``, ``_FALLBACK_MODELS`` … up to 16.

When neither is set, the legacy single-provider environment below is used
unchanged. Each provider gets its own circuit breaker: three consecutive
failures open the circuit for 60 seconds, then a single half-open probe is
allowed. Telemetry is exposed through ``provider_circuit_snapshot()`` and
``llm_router_telemetry()``.
"""
from __future__ import annotations

import json
import os
import re
import threading
import time
from dataclasses import dataclass
from typing import Any
from urllib.parse import urlparse

DEFAULT_OPENROUTER_BASE = "https://openrouter.ai/api/v1"
PROVIDER_FAILURE_THRESHOLD = 3
PROVIDER_CIRCUIT_COOLDOWN_MS = 60_000


def _first_env(*names: str) -> str:
    for name in names:
        value = os.getenv(name, "").strip()
        if value:
            return value
    return ""


def _normalize_base_url(raw: str) -> str:
    text = str(raw or "").strip()
    if text.endswith("/chat/completions/"):
        text = text[: -len("/chat/completions/")]
    elif text.endswith("/chat/completions"):
        text = text[: -len("/chat/completions")]
    return text.rstrip("/")


def _split_list(value: Any) -> list[str]:
    if isinstance(value, (list, tuple)):
        return [str(item).strip() for item in value if str(item or "").strip()]
    if value is None:
        return []
    return [part.strip() for part in str(value).split(",") if part.strip()]


def _is_openrouter_url(candidate: str) -> bool:
    try:
        host = (urlparse(candidate).hostname or "").lower()
    except ValueError:
        host = ""
    return host == "openrouter.ai" or host.endswith(".openrouter.ai")


@dataclass(frozen=True)
class LlmProvider:
    id: str
    name: str
    base_url: str
    api_key: str = ""
    strong_model: str = ""
    fast_model: str = ""
    vision_model: str = ""
    fallback_models: tuple[str, ...] = ()
    paid_fallback_model: str = ""
    openrouter: bool = False
    legacy: bool = False


def _sanitize_provider_id(value: Any, fallback: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", str(value or "").strip()).strip("-")[:64]
    return cleaned or fallback


def _provider_from_mapping(entry: Any, fallback_id: str, seen: set[str]) -> LlmProvider | None:
    if not isinstance(entry, dict):
        return None
    base_raw = str(
        entry.get("baseUrl")
        or entry.get("base_url")
        or entry.get("url")
        or entry.get("endpoint")
        or ""
    ).strip()
    if not base_raw:
        return None
    base_url = _normalize_base_url(base_raw)
    parsed = urlparse(base_url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return None

    models_raw = entry.get("models") if "models" in entry else entry.get("model_list")
    models = _split_list(models_raw)
    strong = str(
        entry.get("strongModel")
        or entry.get("strong_model")
        or entry.get("strong")
        or entry.get("model")
        or (models[0] if models else "")
        or ""
    ).strip()
    fast = str(entry.get("fastModel") or entry.get("fast_model") or entry.get("fast") or "").strip()
    vision = str(entry.get("visionModel") or entry.get("vision_model") or entry.get("vision") or "").strip()
    if "fallbackModels" in entry or "fallback_models" in entry or "fallbacks" in entry:
        fallback_raw = entry.get("fallbackModels", entry.get("fallback_models", entry.get("fallbacks")))
        fallbacks = _split_list(fallback_raw)
    else:
        fallbacks = models[1:]
    fallbacks = [model for model in fallbacks if model != strong and model != fast]
    paid = str(
        entry.get("paidFallbackModel")
        or entry.get("paid_fallback_model")
        or entry.get("paidFallback")
        or ""
    ).strip()
    api_key = str(entry.get("apiKey") or entry.get("api_key") or entry.get("key") or entry.get("token") or "").strip()
    if not api_key:
        api_key = _first_env("LLM_API_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY")

    provider_id = _sanitize_provider_id(entry.get("id") or entry.get("name"), fallback_id)
    if provider_id in seen:
        suffix = 2
        while f"{provider_id}-{suffix}" in seen:
            suffix += 1
        provider_id = f"{provider_id}-{suffix}"
    seen.add(provider_id)
    display_name = str(entry.get("name") or entry.get("label") or provider_id).strip()[:120] or provider_id
    return LlmProvider(
        id=provider_id,
        name=display_name,
        base_url=base_url,
        api_key=api_key,
        strong_model=strong,
        fast_model=fast,
        vision_model=vision,
        fallback_models=tuple(fallbacks),
        paid_fallback_model=paid,
        openrouter=_is_openrouter_url(base_url),
        legacy=False,
    )


def _pool_from_env() -> list[LlmProvider]:
    seen: set[str] = set()
    raw_json = os.getenv("LLM_PROVIDERS", "").strip()
    if raw_json:
        try:
            parsed = json.loads(raw_json)
            entries = parsed if isinstance(parsed, list) else (parsed.get("providers") if isinstance(parsed, dict) else [])
            providers: list[LlmProvider] = []
            for index, entry in enumerate(entries or []):
                built = _provider_from_mapping(entry, f"provider-{index + 1}", seen)
                if built:
                    providers.append(built)
            if providers:
                return providers
        except (ValueError, TypeError):
            pass

    numbered: list[LlmProvider] = []
    for index in range(1, 17):
        prefix = f"LLM_PROVIDER_{index}_"
        base_raw = (
            os.getenv(f"{prefix}BASE_URL")
            or os.getenv(f"{prefix}URL")
            or os.getenv(f"{prefix}ENDPOINT")
            or ""
        ).strip()
        if not base_raw:
            continue
        built = _provider_from_mapping(
            {
                "id": os.getenv(f"{prefix}ID") or os.getenv(f"{prefix}NAME") or f"provider-{index}",
                "name": os.getenv(f"{prefix}NAME") or os.getenv(f"{prefix}ID") or f"provider-{index}",
                "base_url": base_raw,
                "api_key": os.getenv(f"{prefix}API_KEY"),
                "strong_model": os.getenv(f"{prefix}STRONG_MODEL") or os.getenv(f"{prefix}MODEL"),
                "fast_model": os.getenv(f"{prefix}FAST_MODEL"),
                "vision_model": os.getenv(f"{prefix}VISION_MODEL"),
                "fallback_models": os.getenv(f"{prefix}FALLBACK_MODELS"),
                "paid_fallback_model": os.getenv(f"{prefix}PAID_FALLBACK_MODEL"),
            },
            f"provider-{index}",
            seen,
        )
        if built:
            numbered.append(built)
    return numbered


def provider_pool_configured() -> bool:
    """True when ``LLM_PROVIDERS`` or numbered provider variables are set."""
    return bool(_pool_from_env())


def _legacy_provider() -> LlmProvider:
    configured = _first_env("LLM_BASE_URL", "OPENROUTER_BASE_URL")
    raw = configured or DEFAULT_OPENROUTER_BASE
    base = _normalize_base_url(raw)
    return LlmProvider(
        id="legacy",
        name="legacy",
        base_url=base,
        api_key=_first_env("LLM_API_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY"),
        strong_model=_first_env("LLM_STRONG_MODEL", "OPENROUTER_MODEL"),
        fast_model=_first_env("LLM_FAST_MODEL"),
        vision_model=_first_env("LLM_VISION_MODEL"),
        fallback_models=tuple(_split_list(_first_env("LLM_FALLBACK_MODELS", "OPENROUTER_FALLBACK_MODELS"))),
        paid_fallback_model=_first_env("LLM_PAID_FALLBACK_MODEL", "OPENROUTER_PAID_FALLBACK_MODEL"),
        openrouter=_is_openrouter_url(base),
        legacy=True,
    )


def configured_providers() -> list[LlmProvider]:
    """Ordered provider pool, or the single legacy provider when no pool is set."""
    pool = _pool_from_env()
    return pool if pool else [_legacy_provider()]


def base_url() -> str:
    pool = _pool_from_env()
    if pool:
        return pool[0].base_url
    explicit = _first_env("LLM_BASE_URL", "OPENROUTER_BASE_URL")
    return _normalize_base_url(explicit) if explicit else DEFAULT_OPENROUTER_BASE


def api_key() -> str:
    pool = _pool_from_env()
    if pool:
        return pool[0].api_key
    return _first_env("LLM_API_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY")


def llm_configured() -> bool:
    """True when at least one configured provider has an API key."""
    return any(provider.api_key for provider in configured_providers())


def is_openrouter(base: str | None = None) -> bool:
    """True only when the endpoint is actually OpenRouter."""
    candidate = base or base_url()
    return _is_openrouter_url(candidate)


def byo_mode(base: str | None = None) -> bool:
    """True when the configured endpoint is an explicit BYO provider.

    With a provider pool, every non-OpenRouter provider is BYO (its models are
    never filtered by OpenRouter pricing and never receive the alias). Without
    a pool, BYO mode is selected by setting ``LLM_BASE_URL`` (or the legacy
    ``OPENROUTER_BASE_URL``) to a non-OpenRouter endpoint. Without either, the
    legacy OpenRouter discovery chain applies (including against a localhost
    stand-in), which keeps existing deployments and tests behaving as before.
    """
    pool = _pool_from_env()
    if pool:
        return not is_openrouter(base or base_url())
    configured = _first_env("LLM_BASE_URL", "OPENROUTER_BASE_URL")
    if not configured:
        return False
    return not is_openrouter(base or configured)


def provider_name(base: str | None = None) -> str:
    if base is not None:
        return "openai-compatible" if byo_mode(base) else "openrouter"
    pool = _pool_from_env()
    if pool:
        return "openrouter" if all(provider.openrouter for provider in pool) else "openai-compatible"
    return "openai-compatible" if byo_mode() else "openrouter"


def strong_model() -> str:
    pool = _pool_from_env()
    if pool:
        return pool[0].strong_model
    return _first_env("LLM_STRONG_MODEL", "OPENROUTER_MODEL")


def fast_model() -> str:
    pool = _pool_from_env()
    if pool:
        return pool[0].fast_model
    return _first_env("LLM_FAST_MODEL")


def vision_model() -> str:
    pool = _pool_from_env()
    if pool:
        return pool[0].vision_model or _first_env("LLM_VISION_MODEL")
    return _first_env("LLM_VISION_MODEL")


def fallback_models() -> list[str]:
    pool = _pool_from_env()
    if pool:
        return list(pool[0].fallback_models)
    return _split_list(_first_env("LLM_FALLBACK_MODELS", "OPENROUTER_FALLBACK_MODELS"))


def paid_fallback_model() -> str:
    pool = _pool_from_env()
    if pool:
        return pool[0].paid_fallback_model
    return _first_env("LLM_PAID_FALLBACK_MODEL", "OPENROUTER_PAID_FALLBACK_MODEL")


def provider_configured_models(provider: LlmProvider, tier: str = "strong") -> list[str]:
    """Configured ids for one provider in tier preference order, deduplicated."""
    ordered = (
        [provider.vision_model, provider.strong_model, provider.fast_model]
        if tier == "vision"
        else [provider.fast_model, provider.strong_model]
        if tier == "fast"
        else [provider.strong_model, provider.fast_model]
    )
    return list(dict.fromkeys([model for model in [*ordered, *provider.fallback_models] if model]))


def configured_models(tier: str = "strong") -> list[str]:
    """Configured ids in preference order for a tier, deduplicated."""
    pool = _pool_from_env()
    if pool:
        out: list[str] = []
        for provider in pool:
            for model in provider_configured_models(provider, tier):
                if model not in out:
                    out.append(model)
        return out
    return provider_configured_models(_legacy_provider(), tier)


def prefer_tier(
    chain: list[str],
    tier: str,
    is_cooling: Any = None,
    preferred: str | None = None,
) -> list[str]:
    """Move the tier's configured model to the front when it is in the chain and healthy."""
    if preferred is None:
        preferred = fast_model() if tier == "fast" else vision_model() if tier == "vision" else strong_model()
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


# -------------------------------------------------------------- circuit breaker

@dataclass
class _ProviderHealth:
    state: str = "closed"
    consecutive_failures: int = 0
    opened_at: float | None = None
    open_until: float | None = None
    total_successes: int = 0
    total_failures: int = 0
    last_error: str | None = None
    half_open_in_flight: bool = False


_PROVIDER_HEALTH: dict[str, _ProviderHealth] = {}
_HEALTH_LOCK = threading.RLock()


def _provider_key(provider: LlmProvider | str) -> str:
    return provider.id if isinstance(provider, LlmProvider) else str(provider)


def _health_for(provider: LlmProvider | str) -> _ProviderHealth:
    key = _provider_key(provider)
    with _HEALTH_LOCK:
        health = _PROVIDER_HEALTH.get(key)
        if health is None:
            health = _ProviderHealth()
            _PROVIDER_HEALTH[key] = health
        return health


def acquire_provider_circuit(provider: LlmProvider | str) -> bool:
    """Claim the right to call a provider.

    Closed circuits allow every request. An open circuit blocks until its 60s
    cooldown elapses, then allows exactly one half-open probe so recovery is
    detected without a stampede.
    """
    health = _health_for(provider)
    now = time.monotonic()
    with _HEALTH_LOCK:
        if health.state == "open":
            if health.open_until is not None and now >= health.open_until:
                health.state = "half_open"
                health.half_open_in_flight = True
                return True
            return False
        if health.state == "half_open":
            if health.half_open_in_flight:
                return False
            health.half_open_in_flight = True
            return True
        return True


def record_provider_success(provider: LlmProvider | str) -> None:
    health = _health_for(provider)
    with _HEALTH_LOCK:
        health.state = "closed"
        health.consecutive_failures = 0
        health.opened_at = None
        health.open_until = None
        health.half_open_in_flight = False
        health.total_successes += 1
        health.last_error = None


def record_provider_failure(provider: LlmProvider | str, detail: str = "") -> None:
    health = _health_for(provider)
    now = time.monotonic()
    with _HEALTH_LOCK:
        health.consecutive_failures += 1
        health.total_failures += 1
        health.last_error = str(detail or "provider failure")[:240]
        if health.state == "half_open" or health.consecutive_failures >= PROVIDER_FAILURE_THRESHOLD:
            health.state = "open"
            health.opened_at = now
            health.open_until = now + (PROVIDER_CIRCUIT_COOLDOWN_MS / 1000.0)
            health.half_open_in_flight = False


def release_provider_probe(provider: LlmProvider | str) -> None:
    """Release a half-open claim without recording success or failure."""
    health = _health_for(provider)
    with _HEALTH_LOCK:
        if health.state == "half_open":
            health.half_open_in_flight = False


def reset_provider_circuits() -> None:
    """Test helper: clear circuit-breaker state and counters."""
    with _HEALTH_LOCK:
        _PROVIDER_HEALTH.clear()


def provider_circuit_snapshot() -> list[dict[str, Any]]:
    """Non-secret per-provider circuit state and counters."""
    now = time.monotonic()
    snapshot: list[dict[str, Any]] = []
    for provider in configured_providers():
        health = _health_for(provider)
        with _HEALTH_LOCK:
            cooldown_ms = (
                max(0, int(round((health.open_until - now) * 1000)))
                if health.open_until is not None
                else 0
            )
            snapshot.append(
                {
                    "id": provider.id,
                    "name": provider.name,
                    "baseHost": (urlparse(provider.base_url).hostname or ""),
                    "openrouter": provider.openrouter,
                    "legacy": provider.legacy,
                    "state": health.state,
                    "consecutiveFailures": health.consecutive_failures,
                    "openedAt": health.opened_at,
                    "openUntil": health.open_until,
                    "cooldownRemainingMs": cooldown_ms,
                    "totalSuccesses": health.total_successes,
                    "totalFailures": health.total_failures,
                    "lastError": health.last_error,
                }
            )
    return snapshot


def llm_router_telemetry() -> dict[str, Any]:
    """Structured router telemetry for health endpoints and observability tests."""
    from datetime import datetime, timezone

    return {
        "generatedAt": datetime.now(timezone.utc).isoformat(),
        "poolConfigured": provider_pool_configured(),
        "failureThreshold": PROVIDER_FAILURE_THRESHOLD,
        "cooldownMs": PROVIDER_CIRCUIT_COOLDOWN_MS,
        "providers": provider_circuit_snapshot(),
    }
