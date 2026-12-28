"""Provider-agnostic grounded generation, FTS5 retrieval, optional Qdrant.

Generation uses any OpenAI-compatible endpoint (see `app.llm_gateway`).

Retrieval is hybrid by tier:

1. SQLite FTS5 BM25 over all 299 authored chapters (`app.fts_rag`) — always
   available, ~2 MB RAM, no service to fall over.
2. Qdrant when configured — lexical hash vectors (Blake2b word/bigram/
   character features), NOT a learned semantic embedding. Results are
   reranked by keyword overlap and deduplicated by chunk id, so this tier is
   an approximate lexical index kept for collection compatibility.

Either tier may be empty or unreachable; the other still answers. The lesson
pipeline picks the strongest available evidence mode.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import time
import urllib.error
import urllib.request
import uuid
from dataclasses import dataclass, replace
from typing import Any, Callable

# Qdrant is an optional acceleration tier. Importing its client eagerly costs
# tens of MB of RSS on every boot, so it loads lazily on first real use.
_QDRANT: tuple | None = None


def _load_qdrant():
    global _QDRANT
    if _QDRANT is None:
        from qdrant_client import QdrantClient, models

        _QDRANT = (QdrantClient, models)
    return _QDRANT

from app.llm_gateway import (
    LlmProvider,
    acquire_provider_circuit,
    api_key as gateway_api_key,
    base_url as gateway_base_url,
    byo_mode,
    configured_providers,
    fast_model as gateway_fast_model,
    is_openrouter,
    mark_unsupported,
    prefer_tier,
    provider_configured_models,
    provider_pool_configured,
    record_provider_failure,
    record_provider_success,
    release_provider_probe,
    strong_model,
    supports,
    vision_model as gateway_vision_model,
)
from app.llm_router import (
    CHAT_ATTEMPT_TIMEOUT,
    CHAT_MAX_TOKENS,
    CHAT_TOTAL_BUDGET,
    ROUTER,
    STRUCTURED_ATTEMPT_TIMEOUT,
    STRUCTURED_MAX_ATTEMPTS,
    STRUCTURED_MAX_TOKENS,
    STRUCTURED_MAX_TOKENS_LONG,
    STRUCTURED_TOTAL_BUDGET,
    call_timeout_seconds,
    chat_total_budget_seconds,
    loads_object,
    paid_fallback_model,
    structured_total_budget_seconds,
)

EMBEDDING_SIZE = 3072


def _normalize_chat_messages(messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Keep string content as-is; preserve multimodal part lists (vision)."""
    normalized: list[dict[str, Any]] = []
    for message in messages or []:
        if not isinstance(message, dict):
            continue
        content = message.get("content", message.get("text", ""))
        if isinstance(content, list):
            if content:
                normalized.append({"role": str(message.get("role", "user")), "content": content})
        elif content:
            normalized.append({"role": str(message.get("role", "user")), "content": str(content)})
    return normalized


def _latest_message_text(normalized: list[dict[str, Any]]) -> str:
    if not normalized:
        return ""
    content = normalized[-1].get("content")
    if isinstance(content, list):
        return "\n".join(str(part.get("text") or "") for part in content if isinstance(part, dict) and part.get("type") == "text")
    return str(content or "")


class ModelAttemptError(Exception):
    """One model failed. `kind` selects its cool-down in the router ledger."""

    def __init__(self, model: str, kind: str, detail: str, status: int | None = None):
        super().__init__(detail)
        self.model = model
        self.kind = kind
        self.detail = detail
        self.status = status


def _clean_detail(detail: str) -> str:
    """One short human line from a provider error body.

    Raw upstream JSON must never reach a learner-facing message (it leaked
    provider internals mid-object in the job banner); secrets are redacted
    defensively.
    """
    import re as _re

    text = str(detail or "")
    try:
        parsed = json.loads(text)
    except Exception:
        parsed = None
    if isinstance(parsed, dict):
        error = parsed.get("error") if isinstance(parsed.get("error"), dict) else {}
        picked = error.get("message") or error.get("code") or parsed.get("message") or parsed.get("detail")
        if picked:
            text = str(picked)
    text = _re.sub(r"\s+", " ", text).strip()
    text = _re.sub(r"sk-[A-Za-z0-9_-]{8,}", "[redacted]", text)
    return text[:160]

STOPWORDS = frozenset(
    "a an the and or but of to in on for with is are was were be been being "
    "this that these those it its as at by from into over after before between "
    "what which who whom whose when where why how do does did can could should "
    "would may might will shall your you we our they them their there here than "
    "then so such very too also just only not no yes if else".split()
)


@dataclass(frozen=True)
class Settings:
    api_key: str
    qdrant_url: str
    qdrant_api_key: str
    collection: str
    model: str
    base_url: str
    fast_model: str = ""
    provider_id: str = ""

    @classmethod
    def from_env(cls) -> "Settings":
        pool = configured_providers() if provider_pool_configured() else []
        return cls(
            gateway_api_key(),
            os.getenv("QDRANT_URL", "http://localhost:6333"),
            os.getenv("QDRANT_API_KEY", ""),
            os.getenv("QDRANT_COLLECTION", "eduswarm_knowledge"),
            strong_model(),  # an optional hint, not a requirement
            gateway_base_url(),
            gateway_fast_model(),
            pool[0].id if pool else "",
        )


@dataclass(frozen=True)
class EvidenceChunk:
    chunk_id: str
    source_id: str
    title: str
    url: str
    text: str
    score: float = 0.0

    def as_prompt(self) -> str:
        return f"[chunk_id={self.chunk_id}; source={self.title}; url={self.url}]\n{self.text}"


class OpenRouterRag:
    def __init__(self, settings: Settings | None = None):
        self.settings = settings or Settings.from_env()
        # The API key is required for generation, but Qdrant-only operations
        # (ingest/search) work without it so knowledge tooling stays usable.
        # The client itself is built lazily by the `qdrant` property below.
        self._qdrant = None
        # Budgets are fixed constants in `llm_router` — there is nothing to
        # tune, and nothing a stale dashboard value can break.
        self.request_timeout = call_timeout_seconds()
        # Generation observability (audit P1/P2): populated after every model
        # attempt/chain so traces can persist model, finish_reason, token
        # usage, retries and hashes without trusting callers to re-derive it.
        self.last_meta: dict[str, Any] = {}
        self._last_attempt_meta: dict[str, Any] = {}

    @property
    def qdrant(self):
        if self._qdrant is None:
            QdrantClient, _models = _load_qdrant()
            self._qdrant = QdrantClient(url=self.settings.qdrant_url, api_key=self.settings.qdrant_api_key or None)
        return self._qdrant

    @qdrant.setter
    def qdrant(self, value) -> None:
        self._qdrant = value

    def _require_key(self) -> None:
        if self.settings.api_key:
            return
        if provider_pool_configured() and any(provider.api_key for provider in configured_providers()):
            return
        raise RuntimeError("LLM_API_KEY (or OPENROUTER_API_KEY) is required for the intelligent agent runtime")

    @staticmethod
    def _tokens(text: str) -> list[str]:
        return [token for token in "".join(ch.lower() if ch.isalnum() else " " for ch in text).split() if token not in STOPWORDS and len(token) > 1]

    @staticmethod
    def _embed(text: str) -> list[float]:
        """Lexical hashing vector (NOT a learned semantic embedding).

        Word and bigram hashing plus character trigrams give related
        educational text useful lexical overlap while keeping the vector
        dimension compatible with the existing Qdrant collection. Results are
        always reranked by keyword overlap and deduplicated by chunk id.
        """
        vector = [0.0] * EMBEDDING_SIZE
        normalized = " ".join(text.lower().split())
        tokens = OpenRouterRag._tokens(text)
        bigrams = [f"{tokens[i]} {tokens[i + 1]}" for i in range(len(tokens) - 1)]
        features = tokens + bigrams + tokens + [normalized[index:index + 3] for index in range(max(0, len(normalized) - 2))]
        for feature in features:
            digest = hashlib.blake2b(feature.encode("utf-8"), digest_size=8).digest()
            index = int.from_bytes(digest, "big") % EMBEDDING_SIZE
            vector[index] += 1.0
        norm = math.sqrt(sum(value * value for value in vector)) or 1.0
        return [value / norm for value in vector]

    @staticmethod
    def keyword_overlap(query: str, text: str) -> float:
        query_tokens = set(OpenRouterRag._tokens(query))
        if not query_tokens:
            return 0.0
        doc_tokens = set(OpenRouterRag._tokens(text))
        return len(query_tokens & doc_tokens) / len(query_tokens)

    def ensure_collection(self) -> None:
        _client, models = _load_qdrant()
        if not self.qdrant.collection_exists(self.settings.collection):
            self.qdrant.create_collection(
                self.settings.collection,
                vectors_config=models.VectorParams(size=EMBEDDING_SIZE, distance=models.Distance.COSINE),
            )

    def ingest(self, source_id: str, title: str, url: str, text: str, topic_ids: list[str]) -> int:
        _client, models = _load_qdrant()
        self.ensure_collection()
        chunks = [text[index:index + 1500] for index in range(0, len(text), 1200)]
        points = []
        for index, chunk in enumerate(chunks):
            points.append(
                models.PointStruct(
                    id=str(uuid.uuid4()),
                    vector=self._embed(chunk),
                    payload={"chunk_id": f"{source_id}-{index}", "source_id": source_id, "title": title, "url": url, "text": chunk, "topic_ids": topic_ids},
                )
            )
        self.qdrant.upsert(self.settings.collection, points=points, wait=True)
        return len(points)

    def _search_fts(self, query: str, topic_id: str | None, limit: int) -> list[EvidenceChunk]:
        try:
            from app.fts_rag import corpus as authored_corpus

            return [
                EvidenceChunk(
                    chunk.chunk_id, chunk.source_id, chunk.title, chunk.url, chunk.text,
                    heading=chunk.heading, score=chunk.score,
                    publisher=getattr(chunk, "publisher", ""),
                    accessed_at=getattr(chunk, "accessed_at", ""),
                    source_version=getattr(chunk, "source_version", ""),
                )
                for chunk in authored_corpus().search(query, topic_id, limit=limit)
            ]
        except Exception:
            return []

    def _search_qdrant(self, query: str, topic_id: str | None, limit: int) -> list[EvidenceChunk]:
        """Approximate lexical search in Qdrant, reranked by keyword overlap."""
        _client, models = _load_qdrant()
        self.ensure_collection()
        fetch = max(limit * 3, 12)
        query_filter = None
        if topic_id:
            query_filter = models.Filter(must=[models.FieldCondition(key="topic_ids", match=models.MatchAny(any=[topic_id]))])
        results = self.qdrant.query_points(
            collection_name=self.settings.collection,
            query=self._embed(query),
            query_filter=query_filter,
            limit=fetch,
            with_payload=True,
        ).points
        ranked = []
        for point in results:
            payload = point.payload or {}
            text = str(payload.get("text", ""))
            combined = float(point.score) + 0.35 * self.keyword_overlap(query, text)
            ranked.append((
                combined,
                EvidenceChunk(
                    chunk_id=str(payload.get("chunk_id", point.id)),
                    source_id=str(payload.get("source_id", "unknown")),
                    title=str(payload.get("title", "Untitled")),
                    url=str(payload.get("url", "")),
                    text=text,
                    heading=str(payload.get("heading", "")),
                    score=float(point.score),
                    publisher=str(payload.get("publisher", "")),
                    published_at=str(payload.get("published_at", "")),
                    accessed_at=str(payload.get("accessed_at", "")),
                    source_version=str(payload.get("source_version", "")),
                ),
            ))
        ranked.sort(key=lambda item: item[0], reverse=True)
        return [chunk for _, chunk in ranked[:limit]]

    def search(self, query: str, topic_id: str | None = None, limit: int = 6) -> list[EvidenceChunk]:
        """Hybrid retrieval: authored FTS5 first, Qdrant merged when configured.

        Qdrant is attempted only when QDRANT_URL is explicitly set: importing
        its client costs tens of MB, and an unconfigured deployment should
        never pay it (or wait on a connection timeout). Results are
        deduplicated by chunk id.
        """
        merged: list[EvidenceChunk] = []
        seen: set[str] = set()
        for chunk in self._search_fts(query, topic_id, limit):
            if chunk.chunk_id not in seen:
                seen.add(chunk.chunk_id)
                merged.append(chunk)
        self.last_retrieval_meta = {"fts_count": len(merged), "qdrant_count": 0, "qdrant_error": None}
        if os.getenv("QDRANT_URL", "").strip():
            try:
                qdrant_hits = self._search_qdrant(query, topic_id, limit)
                self.last_retrieval_meta["qdrant_count"] = len(qdrant_hits)
                for chunk in qdrant_hits:
                    if chunk.chunk_id not in seen:
                        seen.add(chunk.chunk_id)
                        merged.append(chunk)
            except Exception as exc:
                # Qdrant is optional: the FTS hits above still answer, but the
                # outage is recorded (never silently swallowed) and surfaces in
                # the job's retrieval diagnostics.
                self.last_retrieval_meta["qdrant_error"] = f"{type(exc).__name__}: {exc}"[:200]
        return merged[:limit]

    def retrieve(self, query: str, topic_id: str, limit: int = 6) -> list[EvidenceChunk]:
        return self.search(query, topic_id=topic_id, limit=limit)

    # ------------------------------------------------------------ requests --
    def _headers(self) -> dict[str, str]:
        headers = {
            "Authorization": f"Bearer {self.settings.api_key}",
            "Content-Type": "application/json",
            "User-Agent": "EduSwarm/1.2",
        }
        # Attribution headers are an OpenRouter convention; strict
        # OpenAI-compatible servers may reject unknown headers.
        if not byo_mode(self.settings.base_url):
            headers["HTTP-Referer"] = os.getenv("WEB_URL", "https://eduswarm-web.onrender.com")
            headers["X-Title"] = "EduSwarm"
        return headers

    def _post(self, payload: dict[str, Any], timeout: float) -> tuple[int | None, dict[str, Any] | None, str]:
        """POST one chat completion. Returns (status, body, detail).

        `status` is None for a network/timeout failure and 200 for a decoded
        body. A 200 response carrying an `error` object is reported with that
        error's status, because OpenRouter returns upstream provider failures
        that way and they must not be parsed as content.
        """
        request = urllib.request.Request(
            f"{self.settings.base_url}/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers=self._headers(),
            method="POST",
        )
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                raw = response.read().decode("utf-8", errors="replace")
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")[:1000]
            return exc.code, None, detail
        except Exception as exc:  # URLError, timeout, socket error
            return None, None, f"{type(exc).__name__}: {exc}"
        try:
            body = json.loads(raw)
        except json.JSONDecodeError:
            return 200, None, f"non-JSON response body: {raw[:200]}"
        if isinstance(body, dict) and isinstance(body.get("error"), dict):
            error = body["error"]
            status = error.get("code") if isinstance(error.get("code"), int) else 502
            return int(status), None, str(error.get("message", "provider error"))[:300]
        return 200, body if isinstance(body, dict) else None, ""

    @staticmethod
    def _message_text(body: dict[str, Any]) -> tuple[str, str]:
        """Extract (content, finish_reason), tolerating list or null content."""
        choices = body.get("choices") or []
        if not choices or not isinstance(choices[0], dict):
            return "", ""
        choice = choices[0]
        message = choice.get("message") or {}
        content = message.get("content")
        if isinstance(content, list):
            content = "".join(part.get("text", "") for part in content if isinstance(part, dict))
        text = "" if content is None else str(content).strip()
        if not text:
            # Reasoning-first models sometimes put the whole answer here when
            # the content field is drained by hidden reasoning tokens.
            # Providers disagree on the field name.
            for key in ("reasoning", "reasoning_content"):
                reasoning = message.get(key)
                if isinstance(reasoning, str) and reasoning.strip():
                    text = reasoning.strip()
                    break
        return text, str(choice.get("finish_reason") or "")

    def _attempt_model(self, model: str, messages: list[dict[str, str]], *, max_tokens: int, temperature: float, json_mode: bool, deadline: float) -> tuple[str, str]:
        """Ask one model, adapting the request to what that model accepts.

        `reasoning` is sent only to OpenRouter. JSON mode is attempted only
        while the model has not rejected it. A 400/422 flips the cached
        capability off and resends the request bare; an empty reply gets one
        plain retry.

        Returns (text, finish_reason). Raises ModelAttemptError on failure.
        """
        openrouter = not byo_mode(self.settings.base_url)
        base: dict[str, Any] = {"model": model, "messages": messages, "temperature": temperature, "max_tokens": max_tokens, "stream": False}
        want_json = json_mode and supports(model, "json_object", self.settings.base_url)
        variants: list[dict[str, Any]] = []
        if openrouter:
            variants.append({**base, **({"response_format": {"type": "json_object"}} if want_json else {}), "reasoning": {"enabled": False}})
        else:
            variants.append({**base, **({"response_format": {"type": "json_object"}} if want_json else {})})
        detail = ""
        index = 0
        while index < len(variants) and index < 4:
            # Variant retries share this model's deadline: each post gets only
            # the time still remaining (already ≤ the per-call cap), so a
            # json-mode flip cannot stack a second full timeout.
            remaining = deadline - time.monotonic()
            if remaining <= 1:
                raise ModelAttemptError(model, "transient", "the time budget for this model was exhausted")
            payload = variants[index]
            index += 1
            status, body, detail = self._post(payload, max(1.0, remaining))
            if status == 200 and body is not None:
                text, finish = self._message_text(body)
                usage = body.get("usage") if isinstance(body.get("usage"), dict) else {}
                self._last_attempt_meta = {
                    "model": model,
                    "provider": "openrouter" if openrouter else "openai-compatible",
                    "finish_reason": finish or "unknown",
                    "usage": {
                        "prompt_tokens": usage.get("prompt_tokens", usage.get("input_tokens")),
                        "completion_tokens": usage.get("completion_tokens", usage.get("output_tokens")),
                        "total_tokens": usage.get("total_tokens"),
                    },
                    "max_tokens": max_tokens,
                    "json_mode": json_mode,
                }
                if text:
                    return text, finish
                detail = f"empty content (finish_reason={finish or 'unknown'})"
                if openrouter and not any(variant.get("reasoning", {}).get("effort") for variant in variants):
                    # The budget went to hidden reasoning. OpenRouter accepts an
                    # explicit low effort; no other provider receives the field.
                    variants.append({**base, "reasoning": {"effort": "low"}})
                    continue
                if len(variants) == 1:
                    variants.append({**base})
                    continue
                raise ModelAttemptError(model, "unusable", detail)
            if status in (400, 422):
                if payload.get("response_format"):
                    mark_unsupported(model, "json_object", self.settings.base_url)
                    variants.append({**base})
                    continue
                if payload.get("reasoning"):
                    mark_unsupported(model, "reasoning", self.settings.base_url)
                    variants.append({**base, **({"response_format": {"type": "json_object"}} if want_json else {})})
                    continue
            raise ModelAttemptError(model, ROUTER.classify(status, detail), f"HTTP {status}: {detail}" if status else detail, status)
        raise ModelAttemptError(model, "unusable", detail or "no usable reply")

    # ------------------------------------------------------ provider targets --
    def _provider_targets(self) -> list[tuple["OpenRouterRag", LlmProvider | None]]:
        """(rag client, provider config) pairs in configured fallback order.

        Without a provider pool this is exactly the legacy single client.
        With a pool, the client whose settings already match a provider is
        reused (so tests can monkeypatch ``_post`` on the primary) and each
        other provider gets a lightweight child client carrying its own base
        URL, key and models.
        """
        if not provider_pool_configured():
            return [(self, None)]
        targets: list[tuple["OpenRouterRag", LlmProvider | None]] = []
        for provider in configured_providers():
            matches = (
                (self.settings.provider_id == provider.id)
                or (
                    not self.settings.provider_id
                    and self.settings.base_url.rstrip("/") == provider.base_url
                )
            )
            if matches:
                targets.append((self, provider))
                continue
            child = OpenRouterRag(
                replace(
                    self.settings,
                    api_key=provider.api_key,
                    base_url=provider.base_url,
                    model=provider.strong_model,
                    fast_model=provider.fast_model,
                    provider_id=provider.id,
                )
            )
            targets.append((child, provider))
        return targets

    def _attempts_for_target(
        self,
        rag: "OpenRouterRag",
        provider: LlmProvider | None,
        *,
        tier: str,
        fetch: bool,
        max_attempts: int,
    ) -> list[str]:
        if provider is None:
            chain = ROUTER.model_chain(
                rag.settings.base_url,
                rag.settings.api_key,
                fetch=fetch,
                include_paid=True,
            )
            chain = prefer_tier(
                chain,
                tier,
                is_cooling=lambda model: ROUTER.cooldown_remaining(model) > 0,
            )
            paid = paid_fallback_model()
        else:
            paid = provider.paid_fallback_model
            preferred = (
                provider.fast_model if tier == "fast"
                else (provider.vision_model or gateway_vision_model()) if tier == "vision"
                else provider.strong_model
            )
            chain = ROUTER.model_chain(
                provider.base_url,
                provider.api_key,
                fetch=fetch,
                include_paid=True,
                hints=provider_configured_models(provider, "strong"),
                provider_id=provider.id,
                openrouter=provider.openrouter,
                paid=paid,
            )
            chain = prefer_tier(
                chain,
                tier,
                is_cooling=lambda model: ROUTER.cooldown_remaining(model, provider.id) > 0,
                preferred=preferred,
            )
        free_chain = [model for model in chain if model != paid][:max_attempts]
        return free_chain + ([paid] if paid and paid not in free_chain else [])

    @staticmethod
    def _provider_ref(rag: "OpenRouterRag", provider: LlmProvider | None) -> str:
        if provider is not None:
            return provider.id
        return rag.settings.provider_id or "legacy"

    def _run_chain(self, *, messages: list[dict[str, str]], max_tokens: int, temperature: float, json_mode: bool, attempt_timeout: float, total_budget: float, max_attempts: int, handle: Callable[[str, str], Any], tier: str = "strong", corrective: bool = False) -> tuple[Any, str]:
        """Walk the provider pool and each provider's model chain until one answers.

        `handle(text, model)` returns the caller's value, or raises ValueError
        to reject this model's output and move on. Every provider has its own
        circuit breaker: while open (3 consecutive failures) it is skipped
        until the 60s cooldown elapses, then one half-open probe is allowed.

        With `corrective`, a validation rejection earns the *same* model one
        retry carrying the exact rejection reason: free models routinely
        return four sections instead of six, and "you returned 4 sections;
        at least 5 are required — fix it" fixes that far more often than
        discarding the model outright.
        """
        self._require_key()
        started = time.monotonic()
        failures: list[str] = []
        attempts_log: list[dict[str, Any]] = []
        input_hash = hashlib.sha256(json.dumps(messages, sort_keys=True, ensure_ascii=False).encode("utf-8")).hexdigest()
        self.last_meta = {
            "input_hash": input_hash,
            "requested_max_tokens": max_tokens,
            "json_mode": json_mode,
            "attempts": attempts_log,
        }
        tried = 0
        had_models = False
        auth_error: ModelAttemptError | None = None

        for target_rag, provider in self._provider_targets():
            models_to_try = self._attempts_for_target(
                target_rag,
                provider,
                tier=tier,
                fetch=True,
                max_attempts=max_attempts,
            )
            if not models_to_try:
                continue
            had_models = True
            provider_ref = self._provider_ref(target_rag, provider)
            provider_label = provider.id if provider is not None else ""
            provider_id = provider.id if provider is not None else None
            if not acquire_provider_circuit(provider_ref):
                failures.append(f"{provider_label or provider_ref} → provider circuit open (retrying after cooldown)")
                continue
            provider_auth_failed = False
            budget_exhausted = False
            for model in models_to_try:
                attempt_messages = list(messages)
                for attempt in range(2 if corrective else 1):
                    remaining = total_budget - (time.monotonic() - started)
                    if remaining <= 5:
                        failures.append("the time budget for this step was exhausted")
                        budget_exhausted = True
                        break
                    try:
                        text, finish = target_rag._attempt_model(
                            model, attempt_messages,
                            max_tokens=max_tokens, temperature=temperature, json_mode=json_mode,
                            deadline=time.monotonic() + min(attempt_timeout, remaining),
                        )
                    except ModelAttemptError as exc:
                        if exc.status == 401:
                            # A rejected key is a provider-level failure. In a
                            # pool the next provider still gets a chance; the
                            # legacy single-provider path fails fast as before.
                            record_provider_failure(provider_ref, f"{model}: HTTP 401: {exc.detail}")
                            attempts_log.append({
                                "model": model,
                                "provider": target_rag.settings.provider_id or provider_ref,
                                "finish_reason": "error",
                                "error": _clean_detail(exc.detail),
                            })
                            if provider is None:
                                raise RuntimeError(f"The AI provider rejected the API key — {_clean_detail(exc.detail)}") from exc
                            auth_error = exc
                            provider_auth_failed = True
                            break
                        ROUTER.penalise(model, exc.kind, exc.detail, provider_id=provider_id)
                        record_provider_failure(provider_ref, f"{model}: {exc.detail}")
                        prefix = f"{provider_label}/" if provider_label else ""
                        failures.append(f"{prefix}{model} {_clean_detail(exc.detail)}")
                        attempts_log.append({
                            "model": model,
                            "provider": target_rag.settings.provider_id or provider_ref,
                            "finish_reason": "error",
                            "error": _clean_detail(exc.detail),
                        })
                        break
                    tried += 1
                    attempt_meta = dict(getattr(target_rag, "_last_attempt_meta", {}) or {})
                    attempt_meta.update({
                        "model": model,
                        "provider": target_rag.settings.provider_id or attempt_meta.get("provider", provider_ref),
                        "finish_reason": finish or "unknown",
                        "retry": attempt,
                    })
                    attempt_meta["output_hash"] = hashlib.sha256(text.encode("utf-8")).hexdigest()
                    attempts_log.append(attempt_meta)
                    try:
                        if json_mode and finish == "length":
                            # Audit P1: truncation is a failed generation, not a
                            # salvaged chapter. Surface the exact cause so the
                            # corrective retry continues with the full schema.
                            raise ValueError(
                                "provider stopped at finish_reason=length (truncated JSON); continue the full required output"
                            )
                        value = handle(text, model)
                    except ValueError as exc:
                        remaining = total_budget - (time.monotonic() - started)
                        if corrective and attempt == 0 and remaining > 90:
                            attempt_messages = [
                                *messages,
                                {"role": "user", "content": (
                                    f"Your previous reply was rejected: {_clean_detail(str(exc))}. "
                                    "Continue from the last complete item and return a corrected complete JSON object that fixes exactly that — "
                                    "same shape, complete content, no commentary, no Markdown fences."
                                )},
                            ]
                            continue
                        ROUTER.penalise(model, "unusable", str(exc), provider_id=provider_id)
                        record_provider_failure(provider_ref, f"{model}: {exc}")
                        prefix = f"{provider_label}/" if provider_label else ""
                        failures.append(f"{prefix}{model} returned unusable output: {_clean_detail(str(exc))}")
                        attempt_meta["validation_error"] = _clean_detail(str(exc))
                        break
                    ROUTER.mark_ok(model, provider_id=provider_id)
                    record_provider_success(provider_ref)
                    self.last_meta.update({
                        "model": model,
                        "provider": attempt_meta.get(
                            "provider",
                            "openai-compatible" if byo_mode(target_rag.settings.base_url) else "openrouter",
                        ),
                        "providerId": target_rag.settings.provider_id or "",
                        "finish_reason": finish or "unknown",
                        "usage": attempt_meta.get("usage", {}),
                        "retries": max(0, len(attempts_log) - 1),
                        "validation_passed": True,
                        "output_hash": attempt_meta.get("output_hash"),
                        "input_hash": input_hash,
                        "requested_max_tokens": max_tokens,
                        "attempts": attempts_log,
                    })
                    return value, model
                if budget_exhausted or provider_auth_failed:
                    break
            if budget_exhausted:
                break
            if provider_auth_failed:
                continue

        if not had_models:
            raise RuntimeError("No AI model is configured. Set LLM_STRONG_MODEL (and optionally LLM_FAST_MODEL) for your provider.")
        if auth_error is not None:
            raise RuntimeError(f"The AI provider rejected the API key — {_clean_detail(auth_error.detail)}") from auth_error
        label = "configured" if (provider_pool_configured() or byo_mode(self.settings.base_url)) else "free"
        self.last_meta.update({
            "finish_reason": attempts_log[-1].get("finish_reason", "error") if attempts_log else "error",
            "retries": max(0, len(attempts_log) - 1),
            "validation_passed": False,
            "attempts": attempts_log,
            "input_hash": input_hash,
        })
        raise RuntimeError(
            f"Every {label} AI model was busy, unavailable or returned unusable output (tried {tried}). "
            "Please retry in a minute. — " + " | ".join(failures[:4])
        )

    def structured_generate(self, prompt: str, validator: Callable[[dict[str, Any]], None] | None = None, long: bool = False) -> dict[str, Any]:
        """Generate one JSON object, walking models until one is usable.

        `validator` may raise ValueError to reject a structurally wrong reply;
        the router then tries the next model instead of failing the job. A
        reply salvaged from a truncated response is only accepted when the
        validator passes, so a half-written lesson never reaches a learner.

        Set `long` for a deep lesson, which needs a larger output budget than
        the standard one to fit its extra sections without being truncated.
        """
        messages = [
            {"role": "system", "content": "You are a JSON API. Reply with one valid JSON object and nothing else: no Markdown fences, no commentary, no reasoning text."},
            {"role": "user", "content": prompt},
        ]

        def handle(text: str, _model: str) -> dict[str, Any]:
            value, repaired = loads_object(text)  # raises ValueError when hopeless
            if validator is not None:
                validator(value)
            elif repaired and not value:
                raise ValueError("the repaired reply was empty")
            return value

        result, _model = self._run_chain(
            messages=messages,
            max_tokens=STRUCTURED_MAX_TOKENS_LONG if long else STRUCTURED_MAX_TOKENS,
            temperature=0.2,
            json_mode=True,
            attempt_timeout=call_timeout_seconds(),
            total_budget=structured_total_budget_seconds(),
            max_attempts=STRUCTURED_MAX_ATTEMPTS,
            handle=handle,
            corrective=True,
        )
        return result

    def chat(self, messages: list[dict[str, str]], system: str) -> str:
        return self.chat_with_model(messages, system)[0]

    def stream_chat(self, messages: list[dict[str, str]], system: str, tier: str = "strong"):
        """Stream a chat answer, yielding ('delta', text) then ('model', id).

        Falls back across models and providers only before the first delta:
        once a learner has seen part of an answer, switching models mid-stream
        would splice two different voices together. Image attachments arrive
        as multimodal content parts and route on the ``vision`` tier.
        """
        self._require_key()
        normalized = _normalize_chat_messages(messages)
        latest = _latest_message_text(normalized)
        reinforced = system + f"\n\nThe latest learner message is exactly: <learner_message>{latest}</learner_message>\nAnswer it directly."
        full_messages = [{"role": "system", "content": reinforced}, *normalized]
        started = time.monotonic()
        total_budget = chat_total_budget_seconds()
        failures: list[str] = []
        tried = 0
        had_models = False
        auth_error: ModelAttemptError | None = None
        pending_probe: str | None = None
        try:
            for target_rag, provider in self._provider_targets():
                attempts = self._attempts_for_target(
                    target_rag,
                    provider,
                    tier=tier,
                    fetch=True,
                    max_attempts=STRUCTURED_MAX_ATTEMPTS - 1,
                )
                if not attempts:
                    continue
                had_models = True
                provider_ref = self._provider_ref(target_rag, provider)
                provider_label = provider.id if provider is not None else ""
                provider_id = provider.id if provider is not None else None
                if not acquire_provider_circuit(provider_ref):
                    failures.append(f"{provider_label or provider_ref} → provider circuit open (retrying after cooldown)")
                    continue
                pending_probe = provider_ref
                provider_auth_failed = False
                for model in attempts:
                    remaining = total_budget - (time.monotonic() - started)
                    if remaining <= 5:
                        failures.append("the time budget for this step was exhausted")
                        break
                    tried += 1
                    base_payload: dict[str, Any] = {
                        "model": model, "messages": full_messages, "temperature": 0.35,
                        "max_tokens": CHAT_MAX_TOKENS, "stream": True,
                    }
                    payloads = [base_payload]
                    provider_openrouter = (
                        provider.openrouter if provider is not None
                        else not byo_mode(target_rag.settings.base_url)
                    )
                    if provider_openrouter and supports(model, "reasoning", target_rag.settings.base_url):
                        payloads = [{**base_payload, "reasoning": {"enabled": False}}]
                    produced = False
                    index = 0
                    while index < len(payloads):
                        payload = payloads[index]
                        index += 1
                        remaining = total_budget - (time.monotonic() - started)
                        if remaining <= 5:
                            break
                        try:
                            # urllib timeout = per-socket-operation (connect / first byte /
                            # each next chunk read), bounded by min(per-call, remaining).
                            for delta in target_rag._post_stream(payload, min(call_timeout_seconds(), remaining)):
                                produced = True
                                yield "delta", delta
                            if not produced:
                                raise ModelAttemptError(model, "unusable", "the stream produced no content")
                            ROUTER.mark_ok(model, provider_id=provider_id)
                            record_provider_success(provider_ref)
                            pending_probe = None
                            self.last_meta = {
                                **getattr(self, "last_meta", {}),
                                "model": model,
                                "provider": "openai-compatible" if byo_mode(target_rag.settings.base_url) else "openrouter",
                                "providerId": target_rag.settings.provider_id or "",
                                "validation_passed": True,
                            }
                            yield "model", model
                            return
                        except ModelAttemptError as exc:
                            if exc.status == 401:
                                record_provider_failure(provider_ref, f"{model}: HTTP 401: {exc.detail}")
                                pending_probe = None
                                if provider is None:
                                    raise RuntimeError(f"The AI provider rejected the API key — {_clean_detail(exc.detail)}") from exc
                                auth_error = exc
                                provider_auth_failed = True
                                break
                            if not produced and exc.status in (400, 422) and payload.get("reasoning") and len(payloads) == 1:
                                mark_unsupported(model, "reasoning", target_rag.settings.base_url)
                                payloads.append(base_payload)
                                continue
                            ROUTER.penalise(model, exc.kind, exc.detail, provider_id=provider_id)
                            record_provider_failure(provider_ref, f"{model}: {exc.detail}")
                            pending_probe = None
                            prefix = f"{provider_label}/" if provider_label else ""
                            failures.append(f"{prefix}{model} {_clean_detail(exc.detail)}")
                            if produced:
                                # The learner already saw partial text; never splice.
                                raise RuntimeError(f"The stream failed after it started — {exc.detail}") from exc
                            break
                    if provider_auth_failed:
                        break
                if provider_auth_failed:
                    continue
        finally:
            if pending_probe is not None:
                release_provider_probe(pending_probe)

        if not had_models:
            raise RuntimeError("No AI model is configured. Set LLM_STRONG_MODEL (and optionally LLM_FAST_MODEL) for your provider.")
        if auth_error is not None:
            raise RuntimeError(f"The AI provider rejected the API key — {_clean_detail(auth_error.detail)}") from auth_error
        label = "configured" if (provider_pool_configured() or byo_mode(self.settings.base_url)) else "free"
        raise RuntimeError(
            f"Every {label} AI model was busy, unavailable or returned unusable output (tried {tried}). "
            "Please retry in a minute. — " + " | ".join(failures[:4])
        )

    def _post_stream(self, payload: dict[str, Any], timeout: float):
        """Yield content deltas from one streaming chat completion."""
        request = urllib.request.Request(
            f"{self.settings.base_url}/chat/completions",
            data=json.dumps(payload).encode("utf-8"),
            headers=self._headers(),
            method="POST",
        )
        try:
            response = urllib.request.urlopen(request, timeout=timeout)
        except urllib.error.HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")[:1000]
            raise ModelAttemptError(str(payload.get("model")), ROUTER.classify(exc.code, detail), f"HTTP {exc.code}: {detail}", exc.code) from exc
        except Exception as exc:
            raise ModelAttemptError(str(payload.get("model")), "transient", f"{type(exc).__name__}: {exc}") from exc
        with response:
            for raw in response:
                line = raw.decode("utf-8", errors="replace").strip()
                if not line or line.startswith(":"):
                    continue
                if not line.startswith("data:"):
                    continue
                data = line[5:].strip()
                if data == "[DONE]":
                    return
                try:
                    body = json.loads(data)
                except json.JSONDecodeError:
                    continue
                if not isinstance(body, dict):
                    continue
                if isinstance(body.get("error"), dict):
                    error = body["error"]
                    status = error.get("code") if isinstance(error.get("code"), int) else 502
                    raise ModelAttemptError(str(payload.get("model")), ROUTER.classify(status, str(error.get("message", ""))), str(error.get("message", "provider error"))[:300], status)
                choices = body.get("choices") or []
                if not choices or not isinstance(choices[0], dict):
                    continue
                delta = choices[0].get("delta") or {}
                content = delta.get("content")
                if isinstance(content, list):
                    content = "".join(part.get("text", "") for part in content if isinstance(part, dict))
                if isinstance(content, str) and content:
                    yield content

    def model_chain(self, fetch: bool = True) -> list[str]:
        """Ordered model ids to try. `fetch=False` uses the cached catalogue."""
        if not provider_pool_configured():
            return ROUTER.model_chain(self.settings.base_url, self.settings.api_key, fetch=fetch)
        merged: list[str] = []
        for provider in configured_providers():
            chain = ROUTER.model_chain(
                provider.base_url,
                provider.api_key,
                fetch=fetch,
                include_paid=False,
                hints=provider_configured_models(provider, "strong"),
                provider_id=provider.id,
                openrouter=provider.openrouter,
                paid=provider.paid_fallback_model,
            )
            for model in chain:
                if model not in merged:
                    merged.append(model)
        return merged

    def chat_with_model(self, messages: list[dict[str, str]], system: str, tier: str = "strong") -> tuple[str, str]:
        """Complete a chat, falling back across models. Returns (text, model)."""
        normalized = _normalize_chat_messages(messages)
        latest = _latest_message_text(normalized)
        reinforced_system = system + f"\n\nThe latest learner message is exactly: <learner_message>{latest}</learner_message>\nYou must answer that message directly. Do not ask the learner to provide the message again when it is present."

        def handle(text: str, _model: str) -> str:
            if len(text.strip()) < 40:
                raise ValueError("the reply was too short to be an answer")
            return text.strip()

        return self._run_chain(
            messages=[{"role": "system", "content": reinforced_system}, *normalized],
            max_tokens=CHAT_MAX_TOKENS,
            temperature=0.35,
            json_mode=False,
            attempt_timeout=call_timeout_seconds(),
            total_budget=chat_total_budget_seconds(),
            max_attempts=STRUCTURED_MAX_ATTEMPTS - 1,
            handle=handle,
            tier=tier,
        )


RagProvider = OpenRouterRag
