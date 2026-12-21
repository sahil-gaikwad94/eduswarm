"""Self-healing, provider-agnostic model router (standard library only).

Works with any OpenAI-compatible endpoint via ``LLM_BASE_URL`` +
``LLM_API_KEY`` (see ``app.llm_gateway``). OpenRouter keeps its free-model
discovery, but a bring-your-own provider is never filtered by OpenRouter's
pricing metadata and never receives the ``openrouter/free`` alias.

Model ids also churn: an id that works today returns 404 next week, and a model
that used to answer starts spending its whole token budget on hidden reasoning.
Hard-coding two ids in the environment therefore guarantees a future outage,
which is exactly what happened to the Notes Author.

This module removes the model id from the deployment's critical path:

* the live OpenRouter catalogue is fetched (cached, best effort, never
  blocking) and used to discover which free models actually exist right now;
* configured ids are demoted to *hints* — they are used only while they still
  exist in the catalogue;
* every failure feeds an in-memory cool-down ledger so a dead model drifts to
  the end of the chain instead of burning the first attempt of every request;
* the last model that produced a valid answer is tried first next time.

Nothing here raises on catalogue problems. If OpenRouter's `/models` endpoint is
unreachable the router degrades to "assume every configured/curated id exists",
which is the old behaviour plus cool-downs.
"""
from __future__ import annotations

import json
import os
import re
import threading
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Iterable

from app.llm_gateway import (
    byo_mode,
    configured_models,
    is_openrouter,
    paid_fallback_model as _gateway_paid_fallback,
    reset_provider_circuits,
)

# --------------------------------------------------------------------------- #
# Tunables
# --------------------------------------------------------------------------- #

CATALOGUE_TTL_SECONDS = 20 * 60
CATALOGUE_RETRY_SECONDS = 60
CATALOGUE_TIMEOUT_SECONDS = 8

MIN_CONTEXT = 32_000
MIN_PARAMETER_BILLIONS = 8.0
MAX_DISCOVERED = 8

# Models that cannot write a lesson: safety/guard classifiers, embedding and
# rerank endpoints, media models, and small/experimental families that reliably
# fail structured JSON.
EXCLUDED_ID = re.compile(
    r"safety|guard|moderat|embed|rerank|lyria|tts|whisper|vision|image|audio|omni|lfm|dolphin|(?:^|[-_/])vl(?:[-_/]|$)|jev|judge|reward|arbiter|classifier",
    re.IGNORECASE,
)

LAST_RESORT_MODEL = "openrouter/free"

# Verified against the live catalogue before use — this is only a starting
# order, never a requirement. Mirrors apps/api/src/llm.ts exactly (the old
# unprefixed "deepseek-v4.1-flash-free" entry drifted and wasted attempts).
CURATED_MODELS = [
    "qwen/qwen3-next-80b-a3b-instruct:free",
    "meta-llama/llama-3.3-70b-instruct:free",
    "openai/gpt-oss-120b:free",
    "google/gemma-4-31b-it:free",
    "nvidia/nemotron-3-super-120b-a12b:free",
    "nousresearch/hermes-3-llama-3.1-405b:free",
    "nvidia/nemotron-3-ultra-550b-a55b:free",
    "poolside/laguna-m.1:free",
    "openai/gpt-oss-20b:free",
]

# Cool-down lengths in seconds, keyed by failure class.
COOLDOWN_SECONDS = {
    "gone": 6 * 60 * 60,        # 404 / 410 — the id no longer exists
    "bad_request": 60 * 60,     # 400 / 422 — payload the model cannot accept
    "denied": 60 * 60,          # 402 / 403 — often model- or tier-specific
    "rate_limited": 2 * 60,     # 429 — short burst limit
    "rate_limited_day": 3 * 60 * 60,  # 429 with a per-day message
    "transient": 2 * 60,        # 5xx / timeout / network
    "unusable": 15 * 60,        # empty body or output that never parses
}


# Budgets (env-tunable, read at call time via the accessors below so tests and
# deployments can shorten them without a code change):
#  - per provider call: LLM_CALL_TIMEOUT_MS (default 600s) — a slow primary is
#    abandoned at this cap so fallbacks still get time (urllib's `timeout` is
#    the socket connect/read timeout; there is no separate httpx/openai client
#    here, and no hidden 90s default anywhere on this path);
#  - whole chain: LLM_TOTAL_BUDGET_MS (default 300s) for chat; the structured
#    lesson chain keeps 1800s (LLM_STRUCTURED_TOTAL_BUDGET_MS) inside the API's
#    600s job wait window.
# Every attempt's deadline is min(per-call, remaining-total): variant retries
# share one deadline (see rag._attempt_model), never a fresh full timeout.
def _env_budget_seconds(name: str, default_ms: float) -> float:
    raw = os.getenv(name, "").strip()
    try:
        value = float(raw)
    except ValueError:
        return default_ms / 1000.0
    return value / 1000.0 if value >= 100 else default_ms / 1000.0


def call_timeout_seconds() -> float:
    """Per-provider-call socket timeout in seconds (default 180)."""
    return _env_budget_seconds("LLM_CALL_TIMEOUT_MS", 600_000)


def chat_total_budget_seconds() -> float:
    """Whole chat chain budget in seconds (default 300)."""
    return _env_budget_seconds("LLM_TOTAL_BUDGET_MS", 1_200_000)


def structured_total_budget_seconds() -> float:
    """Whole structured chain budget in seconds (default 1800)."""
    return _env_budget_seconds("LLM_STRUCTURED_TOTAL_BUDGET_MS", 1_800_000)


def http_timeout_config() -> dict[str, float]:
    """Explicit transport timeouts, assertable by tests/ops.

    urllib exposes a single socket timeout (connect + each read stage to the
    same value), so `read` carries the per-call budget while connect is
    documented at 10s; `write` mirrors read (180s) as the design target for
    any future httpx migration. Pool acquisition is instantaneous (urllib
    opens a fresh connection per request), hence 10s.
    """
    call = call_timeout_seconds()
    return {"connect": 10.0, "read": call, "write": call, "pool": 10.0}


STRUCTURED_MAX_TOKENS = 4096
# The deep lesson is long form: ~3000 words of notes in its own call needs far
# more room than the standard budget, or the JSON truncates mid-object. Deep
# splits notes and practice across two calls so each one fits this budget.
STRUCTURED_MAX_TOKENS_LONG = 9000
STRUCTURED_MAX_ATTEMPTS = 6
# Defaults evaluated at import (kept for existing importers/tests); the live
# chain code calls the accessors above so env changes apply without reimport.
STRUCTURED_ATTEMPT_TIMEOUT = 600
STRUCTURED_TOTAL_BUDGET = 1800
CHAT_MAX_TOKENS = 3000
CHAT_ATTEMPT_TIMEOUT = 600
CHAT_TOTAL_BUDGET = 1200


def paid_fallback_model() -> str:
    """Optional single cheap paid model, tried only after the main chain."""
    return _gateway_paid_fallback()


# --------------------------------------------------------------------------- #
# Catalogue
# --------------------------------------------------------------------------- #


def configured_hints() -> list[str]:
    """Configured strong/fast/fallback ids, in tier preference order."""
    return configured_models()


def _as_float(value: Any) -> float | None:
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def parameter_billions(model_id: str, entry: dict[str, Any] | None = None) -> float | None:
    """Best-effort parameter count in billions, parsed from the id or metadata.

    Returns None when the size is genuinely unknown — unknown-size models stay
    eligible, because plenty of capable models do not advertise a size.
    """
    if entry:
        declared = _as_float(entry.get("parameter_count") or (entry.get("top_provider") or {}).get("parameter_count"))
        if declared:
            return declared / 1e9 if declared > 1e6 else declared
    sizes = [
        float(match.group(1)) * (1000.0 if match.group(2).lower() == "t" else 1.0)
        for match in re.finditer(r"(?<![a-z0-9.])(\d+(?:\.\d+)?)\s*([bt])(?![a-z0-9])", model_id.lower())
    ]
    # "80b-a3b" means 80B total with 3B active: judge the model on total size.
    return max(sizes) if sizes else None


def _is_expired(entry: dict[str, Any]) -> bool:
    for key in ("expires_at", "expiry", "deprecated_at", "deprecation_date", "sunset_at"):
        raw = entry.get(key)
        if not raw:
            continue
        try:
            if isinstance(raw, (int, float)):
                moment = datetime.fromtimestamp(float(raw), tz=timezone.utc)
            else:
                moment = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
                if moment.tzinfo is None:
                    moment = moment.replace(tzinfo=timezone.utc)
        except (TypeError, ValueError):
            continue
        if moment <= datetime.now(timezone.utc):
            return True
    return bool(entry.get("deprecated")) or bool(entry.get("is_deprecated"))


def is_free(entry: dict[str, Any]) -> bool:
    pricing = entry.get("pricing") or {}
    prompt = _as_float(pricing.get("prompt"))
    completion = _as_float(pricing.get("completion"))
    return prompt == 0.0 and completion == 0.0


def is_text_output(entry: dict[str, Any]) -> bool:
    architecture = entry.get("architecture") or {}
    modalities = architecture.get("output_modalities")
    if isinstance(modalities, list) and modalities:
        return [str(item).lower() for item in modalities] == ["text"]
    modality = str(architecture.get("modality") or "")
    return "->text" in modality.replace(" ", "") or modality == "" or modality.endswith("text")


def is_eligible(entry: dict[str, Any], openrouter: bool | None = None) -> bool:
    """Can this catalogue entry plausibly answer a learner?

    OpenRouter keeps the strict free-tier filter (pricing, context, size).
    Other providers usually expose only ``{id}``; requiring pricing there
    would drop every model, so only the id and non-chat families are checked.
    """
    model_id = str(entry.get("id") or "")
    if not model_id or EXCLUDED_ID.search(model_id):
        return False
    if not is_text_output(entry) or _is_expired(entry):
        return False
    if openrouter is None:
        openrouter = is_openrouter()
    if not openrouter:
        return True
    if not is_free(entry):
        return False
    context = _as_float(entry.get("context_length")) or _as_float((entry.get("top_provider") or {}).get("context_length")) or 0.0
    if context < MIN_CONTEXT:
        return False
    size = parameter_billions(model_id, entry)
    if size is not None and size < MIN_PARAMETER_BILLIONS:
        return False
    return True


def supports_structured_output(entry: dict[str, Any]) -> bool:
    parameters = entry.get("supported_parameters") or []
    if isinstance(parameters, list) and any(str(item) in {"response_format", "structured_outputs"} for item in parameters):
        return True
    return bool((entry.get("architecture") or {}).get("structured_outputs"))


@dataclass
class _CatalogueCache:
    entries: dict[str, dict[str, Any]] | None = None
    base_url: str = ""
    fetched_at: float = 0.0
    failed_at: float = 0.0


class ModelRouter:
    """Shared, process-wide model ordering and failure memory.

    All state is in memory on purpose: the ledger must survive the individual
    request (so a dead model is not retried first every time) but must not
    outlive a deploy, where the catalogue is refetched anyway.
    """

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._caches: dict[str, _CatalogueCache] = {}
        self._cooldowns: dict[str, tuple[float, str]] = {}
        self._last_good_by: dict[str | None, str] = {}

    # ----------------------------------------------------------- catalogue --
    def _fetch_catalogue(self, base_url: str, api_key: str) -> dict[str, dict[str, Any]] | None:
        request = urllib.request.Request(
            f"{base_url.rstrip('/')}/models",
            headers={
                "Accept": "application/json",
                "User-Agent": "EduSwarm/1.2",
                **({"Authorization": f"Bearer {api_key}"} if api_key else {}),
            },
            method="GET",
        )
        try:
            with urllib.request.urlopen(request, timeout=CATALOGUE_TIMEOUT_SECONDS) as response:
                body = json.loads(response.read().decode("utf-8"))
        except Exception:  # network, HTTP, decode — never fatal
            return None
        data = body.get("data") if isinstance(body, dict) else body
        if not isinstance(data, list):
            return None
        entries: dict[str, dict[str, Any]] = {}
        for entry in data:
            if isinstance(entry, dict) and entry.get("id"):
                entries[str(entry["id"])] = entry
        return entries or None

    def catalogue(self, base_url: str, api_key: str = "", fetch: bool = True) -> dict[str, dict[str, Any]] | None:
        """Cached catalogue for one base URL. Returns None when never fetched."""
        normalized_base = base_url.rstrip("/")
        now = time.monotonic()
        with self._lock:
            cached = self._caches.get(normalized_base)
            if cached is not None:
                fresh = (
                    cached.entries is not None
                    and (now - cached.fetched_at) < CATALOGUE_TTL_SECONDS
                )
                retry_ok = (now - cached.failed_at) >= CATALOGUE_RETRY_SECONDS
                if not fetch or fresh or not retry_ok:
                    return cached.entries
            elif not fetch:
                return None
        entries = self._fetch_catalogue(normalized_base, api_key)
        with self._lock:
            cache = self._caches.setdefault(
                normalized_base, _CatalogueCache(base_url=normalized_base)
            )
            if entries:
                cache.entries = entries
                cache.base_url = normalized_base
                cache.fetched_at = time.monotonic()
            else:
                # Keep serving the previous catalogue; just remember the failure.
                cache.base_url = normalized_base
                cache.failed_at = time.monotonic()
            return cache.entries

    # ------------------------------------------------------------- ledger ---
    @staticmethod
    def _ledger_key(model: str, provider_id: str | None = None) -> str:
        return f"{provider_id}\0{model}" if provider_id else model

    def cooldown_remaining(self, model: str, provider_id: str | None = None) -> float:
        key = self._ledger_key(model, provider_id)
        with self._lock:
            until, _reason = self._cooldowns.get(key, (0.0, ""))
        return max(0.0, until - time.monotonic())

    def penalise(self, model: str, kind: str, detail: str = "", provider_id: str | None = None) -> None:
        seconds = COOLDOWN_SECONDS.get(kind, COOLDOWN_SECONDS["transient"])
        key = self._ledger_key(model, provider_id)
        with self._lock:
            until = time.monotonic() + seconds
            existing, _ = self._cooldowns.get(key, (0.0, ""))
            self._cooldowns[key] = (max(existing, until), detail or kind)
            if self._last_good_by.get(provider_id) == model:
                self._last_good_by.pop(provider_id, None)

    def mark_ok(self, model: str, provider_id: str | None = None) -> None:
        key = self._ledger_key(model, provider_id)
        with self._lock:
            self._last_good_by[provider_id] = model
            self._cooldowns.pop(key, None)

    def last_good(self, provider_id: str | None = None) -> str | None:
        with self._lock:
            return self._last_good_by.get(provider_id)

    def reset(self) -> None:
        """Test helper: forget catalogues, cool-downs, last-good and circuits."""
        with self._lock:
            self._caches.clear()
            self._cooldowns.clear()
            self._last_good_by.clear()
        reset_provider_circuits()

    @staticmethod
    def classify(status: int | None, message: str = "") -> str:
        """Map an HTTP status (or None for network errors) to a cool-down class."""
        if status in (404, 410):
            return "gone"
        if status in (400, 422):
            return "bad_request"
        if status in (402, 403):
            return "denied"
        if status == 429:
            return "rate_limited_day" if re.search(r"per[-\s]?day|daily|per day", message, re.IGNORECASE) else "rate_limited"
        if status and status >= 500:
            return "transient"
        if status is None:
            return "transient"
        return "unusable"

    # -------------------------------------------------------------- chain ---
    def discovered(self, entries: dict[str, dict[str, Any]], exclude: Iterable[str], openrouter: bool | None = None) -> list[str]:
        """Eligible chat models, best first.

        Newest-first alone surfaces freshly-published experimental junk (the
        `jev-*` judge models that broke Notes generation). Rank instead by:
        structured-output support, then parameter size (declared or parsed
        from the id; unknown size gets a neutral score), then context, and
        only then recency.
        """
        skip = set(exclude)
        candidates = [entry for model_id, entry in entries.items() if model_id not in skip and is_eligible(entry, openrouter)]

        def rank(entry: dict[str, Any]) -> tuple[Any, ...]:
            model_id = str(entry.get("id") or "")
            size = parameter_billions(model_id, entry) or 12.0
            context = _as_float(entry.get("context_length")) or _as_float((entry.get("top_provider") or {}).get("context_length")) or 0.0
            return (
                0 if supports_structured_output(entry) else 1,
                -size,
                -context,
                -(_as_float(entry.get("created")) or 0.0),
            )

        candidates.sort(key=rank)
        return [str(entry["id"]) for entry in candidates[:MAX_DISCOVERED]]

    def model_chain(
        self,
        base_url: str,
        api_key: str = "",
        fetch: bool = True,
        include_paid: bool = False,
        *,
        hints: list[str] | None = None,
        provider_id: str | None = None,
        openrouter: bool | None = None,
        paid: str | None = None,
    ) -> list[str]:
        """Ordered model ids to try for one request.

        BYO provider: configured strong/fast/fallback ids, then whatever the
        provider's /models endpoint advertises. No pricing filter and no
        ``openrouter/free``.

        OpenRouter: last-known-good, environment hints that still exist, the
        curated list, freshly discovered free models, then ``openrouter/free``.
        Models on cool-down are pushed to the end rather than dropped, so a
        total outage still has something to try.
        """
        entries = self.catalogue(base_url, api_key, fetch=fetch)
        if openrouter is None:
            # BYO mode only when explicitly selected; legacy deployments and
            # tests without LLM_BASE_URL keep the OpenRouter discovery chain.
            openrouter = not byo_mode(base_url)
        known = set(entries) if entries else None  # None => assume everything exists

        def exists(model_id: str) -> bool:
            # A BYO provider may serve ids its /models endpoint does not list.
            return known is None or model_id in known or not openrouter

        chain: list[str] = []

        def add(model_id: str) -> None:
            if model_id and model_id not in chain and exists(model_id):
                chain.append(model_id)

        # Explicit configuration wins. An operator who sets LLM_STRONG_MODEL is
        # making a deliberate choice and must see it take effect on the very
        # next request.
        configured = configured_hints() if hints is None else list(hints)
        for model_id in configured:
            add(model_id)
        last_good = self.last_good(provider_id)
        if last_good and last_good not in configured:
            add(last_good)
        if openrouter:
            for model_id in CURATED_MODELS:
                add(model_id)
        if entries:
            for model_id in self.discovered(entries, exclude=chain, openrouter=openrouter):
                add(model_id)
        if openrouter:
            # The aggregator alias is a genuine last resort on OpenRouter only.
            if LAST_RESORT_MODEL not in chain:
                chain.append(LAST_RESORT_MODEL)
            else:
                chain.append(chain.pop(chain.index(LAST_RESORT_MODEL)))

        ready = [model for model in chain if not self.cooldown_remaining(model, provider_id)]
        cooling = [model for model in chain if self.cooldown_remaining(model, provider_id)]
        cooling.sort(key=lambda model: self.cooldown_remaining(model, provider_id))
        ordered = ready + cooling
        if include_paid:
            paid_model = paid if paid is not None else paid_fallback_model()
            if paid_model and paid_model not in ordered:
                ordered.append(paid_model)
        return ordered


ROUTER = ModelRouter()


# --------------------------------------------------------------------------- #
# Tolerant JSON parsing
# --------------------------------------------------------------------------- #

_THINK_BLOCK = re.compile(r"<(think|thinking|reasoning|scratchpad)>.*?</\1>", re.IGNORECASE | re.DOTALL)
_TRAILING_COMMA = re.compile(r",\s*([}\]])")


def strip_wrappers(text: str) -> str:
    """Remove reasoning blocks and Markdown fences from a model reply."""
    cleaned = _THINK_BLOCK.sub(" ", str(text or ""))
    if re.search(r"<(think|thinking|reasoning|scratchpad)>", cleaned, re.IGNORECASE):
        # An unterminated reasoning block: keep only what follows its opening tag,
        # which is where a cut-off model usually starts emitting real content.
        cleaned = re.sub(r"^.*<(think|thinking|reasoning|scratchpad)>", " ", cleaned, flags=re.IGNORECASE | re.DOTALL)
    for fence in re.finditer(r"```(?:json|jsonc|json5)?\s*(.*?)```", cleaned, re.DOTALL | re.IGNORECASE):
        candidate = fence.group(1).strip()
        if candidate.startswith("{"):
            return candidate
    cleaned = re.sub(r"```(?:json|jsonc|json5)?", " ", cleaned, flags=re.IGNORECASE).replace("```", " ")
    return cleaned.strip()


def repair_truncated(fragment: str) -> str:
    """Close a JSON object that the provider cut off at its token limit.

    Drops the dangling tail (a half-written key or value), then closes any open
    string, array and object. The result is only ever *offered* to a validator;
    the caller decides whether the salvaged lesson is good enough to keep.
    """
    text = fragment.rstrip()
    in_string = False
    escaped = False
    stack: list[str] = []
    # Last index at which the document was structurally "safe" to cut.
    safe_cut = -1
    for index, char in enumerate(text):
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
            continue
        if char == '"':
            in_string = True
        elif char in "{[":
            stack.append("}" if char == "{" else "]")
        elif char in "}]":
            if stack:
                stack.pop()
            safe_cut = index
        elif char == ",":
            safe_cut = index - 1
    if in_string:
        # Cutting mid-string: prefer rewinding to the last completed element.
        if safe_cut >= 0:
            text = text[: safe_cut + 1]
            return repair_truncated(text)
        text += '"'
    body = text.rstrip().rstrip(",")
    if body.endswith(":"):
        body = body[:-1].rstrip()
        body = body[: body.rfind('"')].rstrip() if '"' in body else body
        body = body.rstrip().rstrip(",")
    # Re-scan the trimmed body so the closer stack matches what actually remains.
    stack = []
    in_string = False
    escaped = False
    for char in body:
        if in_string:
            if escaped:
                escaped = False
            elif char == "\\":
                escaped = True
            elif char == '"':
                in_string = False
            continue
        if char == '"':
            in_string = True
        elif char in "{[":
            stack.append("}" if char == "{" else "]")
        elif char in "}]" and stack:
            stack.pop()
    if in_string:
        body += '"'
    return body + "".join(reversed(stack))


def loads_object(text: str) -> tuple[dict[str, Any], bool]:
    """Parse the first JSON object in a model reply.

    Returns `(object, repaired)`. `repaired` is True when the text had to be
    salvaged from a truncated reply, so callers can be stricter about it.
    Raises ValueError when nothing usable is present.
    """
    cleaned = strip_wrappers(text)
    start = cleaned.find("{")
    if start < 0:
        raise ValueError("the reply contained no JSON object")
    fragment = cleaned[start:]
    decoder = json.JSONDecoder()
    for candidate, repaired in ((fragment, False), (_TRAILING_COMMA.sub(r"\1", fragment), False)):
        try:
            value, _end = decoder.raw_decode(candidate)
        except json.JSONDecodeError:
            continue
        if isinstance(value, dict):
            return value, repaired
    salvaged = _TRAILING_COMMA.sub(r"\1", repair_truncated(fragment))
    try:
        value, _end = decoder.raw_decode(salvaged)
    except json.JSONDecodeError as exc:
        raise ValueError(f"unparseable JSON reply ({exc.msg})") from exc
    if not isinstance(value, dict):
        raise ValueError("the reply was not a JSON object")
    return value, True
