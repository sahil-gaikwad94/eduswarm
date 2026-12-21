"""Shared AgentRuntime for interactive, workspace-aware interactions.

One runtime path serves every interactive agent call:

* normalises and validates the interaction (message/history/mode/goal/topic);
* bounds and redacts learner-supplied workspace context (project data only);
* runs the existing bounded ReAct tool loop in ``app.chat_agent.run_chat``
  with the six ACI tools in ``app.tools``;
* extracts ``<sandbox_demo>`` blocks from the reply, sanitises their HTML
  (no scripts, no event handlers, no ``javascript:`` URLs, no external
  iframes/objects) and returns them as inert ``sandboxDemo`` artifacts. The
  demo markup is never executed or rendered server-side.
"""
from __future__ import annotations

import hashlib
import html
import re
from html.parser import HTMLParser
from typing import Any, Callable

from app.chat_agent import MODES, ChatTurn, run_chat
from app.tools import sanitize_workspace_context

MAX_DEMO_HTML = 60_000
MAX_DEMOS_PER_REPLY = 4
MAX_MESSAGE_CHARS = 12_000

_SANDBOX_DEMO_RE = re.compile(
    r"<sandbox_demo\b(?P<attrs>[^>]*)>(?P<body>.*?)</sandbox_demo\s*>",
    re.IGNORECASE | re.DOTALL,
)
_ATTR_RE = re.compile(r"""([A-Za-z_:][-A-Za-z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))""")
_FENCE_RE = re.compile(r"^\s*```[A-Za-z0-9_-]*\s*\n(.*?)\n```\s*$", re.DOTALL)

_DANGEROUS_BLOCKS = ("script", "noscript", "template", "iframe", "object", "embed", "applet", "svg", "math")
_DANGEROUS_VOID = ("base", "meta", "link", "param", "source", "track")
_ALLOWED_TAGS = {
    "html", "head", "body", "style", "div", "span", "p", "h1", "h2", "h3", "h4", "h5", "h6",
    "ul", "ol", "li", "dl", "dt", "dd", "a", "button", "input", "label", "select", "option",
    "textarea", "fieldset", "legend", "section", "header", "footer", "main", "article",
    "aside", "nav", "code", "pre", "strong", "em", "b", "i", "u", "s", "small", "mark",
    "br", "hr", "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "blockquote",
    "figure", "figcaption", "img", "canvas", "details", "summary", "progress", "meter", "time",
    "abbr", "sup", "sub", "kbd", "samp", "var", "output",
}
_VOID_TAGS = {"br", "hr", "img", "input"}
_ALLOWED_ATTRS = {
    "class", "id", "title", "style", "type", "value", "placeholder", "disabled", "checked",
    "selected", "readonly", "name", "for", "rows", "cols", "min", "max", "step", "width",
    "height", "alt", "href", "src", "target", "rel", "spellcheck", "autocomplete", "tabindex",
    "role", "colspan", "rowspan", "scope", "open", "controls", "wrap", "maxlength",
    "minlength", "size", "multiple", "required", "start", "reversed", "datetime", "download",
}
_URL_ATTRS = {"href", "src"}
_DATA_IMAGE_RE = re.compile(r"^data:image/(?:png|jpeg|jpg|gif|webp);base64,[A-Za-z0-9+/=\s]+$", re.IGNORECASE)
_SAFE_URL_PREFIXES = ("#", "/", "./", "../", "?", "mailto:", "tel:")
_TAG_STRIP_RE = re.compile(r"</?[A-Za-z][^>]*>")


def _safe_url(value: str) -> str | None:
    text = str(value or "").strip()
    if not text or len(text) > 2048:
        return None
    lowered = text.lower()
    if any(lowered.startswith(prefix) for prefix in _SAFE_URL_PREFIXES):
        return text
    scheme = lowered.split(":", 1)[0] if ":" in lowered else ""
    if scheme in ("http", "https"):
        return text
    if scheme == "data" and _DATA_IMAGE_RE.match(text):
        return text
    return None


def _safe_style(value: str) -> str:
    text = str(value or "")
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.DOTALL)
    text = re.sub(r"@import[^;]*;?", "", text, flags=re.IGNORECASE)
    text = re.sub(r"expression\s*\([^)]*\)", "", text, flags=re.IGNORECASE)
    text = re.sub(r"javascript\s*:", "", text, flags=re.IGNORECASE)
    text = re.sub(r"behavior\s*:[^;]*;?", "", text, flags=re.IGNORECASE)
    text = re.sub(r"-moz-binding\s*:[^;]*;?", "", text, flags=re.IGNORECASE)
    text = re.sub(
        r"url\s*\((?!\s*['\"]?data:image/(?:png|jpeg|jpg|gif|webp);base64,)[^)]*\)",
        "",
        text,
        flags=re.IGNORECASE,
    )
    return text[:4000]


class _DemoSanitizer(HTMLParser):
    """Rebuild a safe HTML fragment from untrusted model output."""

    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self._parts: list[str] = []
        self._in_style = 0

    def _sanitize_attrs(self, tag: str, attrs: list[tuple[str, str | None]]) -> str:
        pieces: list[str] = []
        for raw_name, raw_value in attrs:
            name = str(raw_name or "").lower()
            if not name or name.startswith("on"):
                continue
            if not (name in _ALLOWED_ATTRS or name.startswith("aria-") or name.startswith("data-")):
                continue
            if tag == "style" or name == "srcset" or name == "formaction" or name == "action":
                continue
            value = "" if raw_value is None else str(raw_value)
            if name in _URL_ATTRS:
                safe = _safe_url(value)
                if safe is None:
                    continue
                value = safe
            elif name == "style":
                value = _safe_style(value)
                if not value.strip():
                    continue
            elif name == "target":
                continue
            value = value[:2000]
            pieces.append(f' {name}="{html.escape(value, quote=True)}"')
        if tag == "a" and any("href" in piece for piece in pieces):
            pieces.append(' rel="noopener noreferrer"')
        return "".join(pieces)

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag = tag.lower()
        if tag not in _ALLOWED_TAGS:
            return
        self._parts.append(f"<{tag}{self._sanitize_attrs(tag, attrs)}>")
        if tag == "style":
            self._in_style += 1
        if tag in _VOID_TAGS:
            pass

    def handle_startendtag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        tag = tag.lower()
        if tag not in _ALLOWED_TAGS:
            return
        self._parts.append(f"<{tag}{self._sanitize_attrs(tag, attrs)}>")
        if tag not in _VOID_TAGS:
            self._parts.append(f"</{tag}>")

    def handle_endtag(self, tag: str) -> None:
        tag = tag.lower()
        if tag not in _ALLOWED_TAGS or tag in _VOID_TAGS:
            return
        if tag == "style" and self._in_style > 0:
            self._in_style -= 1
        self._parts.append(f"</{tag}>")

    def handle_data(self, data: str) -> None:
        if not data:
            return
        if self._in_style > 0:
            self._parts.append(_safe_style(data))
        else:
            self._parts.append(html.escape(data, quote=False))

    def handle_comment(self, data: str) -> None:
        # Comments can hide conditional markup or instructions; drop them.
        return

    def result(self) -> str:
        return "".join(self._parts)


def _strip_dangerous_blocks(raw: str) -> str:
    cleaned = re.sub(r"<!--.*?-->", "", str(raw or ""), flags=re.DOTALL)
    cleaned = re.sub(r"<\?xml[^>]*\?>", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"<!DOCTYPE[^>]*>", "", cleaned, flags=re.IGNORECASE)
    for tag in _DANGEROUS_BLOCKS:
        cleaned = re.sub(rf"<{tag}\b[^>]*>.*?</{tag}\s*>", "", cleaned, flags=re.IGNORECASE | re.DOTALL)
        cleaned = re.sub(rf"<{tag}\b[^>]*/?>", "", cleaned, flags=re.IGNORECASE)
    for tag in _DANGEROUS_VOID:
        cleaned = re.sub(rf"<{tag}\b[^>]*/?>", "", cleaned, flags=re.IGNORECASE)
    return cleaned


def sanitize_demo_html(raw: str) -> str:
    """Return an inert, sanitised HTML fragment for a sandbox demo."""
    cleaned = _strip_dangerous_blocks(raw)
    if cleaned.strip().startswith("```"):
        match = _FENCE_RE.match(cleaned)
        if match:
            cleaned = match.group(1)
    parser = _DemoSanitizer()
    try:
        parser.feed(cleaned)
        parser.close()
    except Exception:
        # HTMLParser is tolerant, but a pathological fragment still never
        # reaches the client raw.
        return html.escape(_TAG_STRIP_RE.sub("", cleaned), quote=False)[:MAX_DEMO_HTML]
    sanitized = parser.result().strip()
    if len(sanitized) > MAX_DEMO_HTML:
        sanitized = sanitized[:MAX_DEMO_HTML]
    return sanitized


def _demo_attrs(raw_attrs: str) -> dict[str, str]:
    attrs: dict[str, str] = {}
    for match in _ATTR_RE.finditer(str(raw_attrs or "")):
        key = match.group(1).lower()
        value = match.group(2) or match.group(3) or match.group(4) or ""
        attrs[key] = html.unescape(value).strip()
    return attrs


def extract_sandbox_demos(text: str) -> tuple[str, list[dict[str, Any]]]:
    """Extract ``<sandbox_demo>`` blocks from a reply.

    Returns ``(reply_without_demo_tags, demos)``. Every demo is sanitised and
    made inert; at most four demos are kept per reply. The markup is never
    executed here.
    """
    raw = str(text or "")
    demos: list[dict[str, Any]] = []

    def replace(match: re.Match[str]) -> str:
        if len(demos) >= MAX_DEMOS_PER_REPLY:
            return ""
        attrs = _demo_attrs(match.group("attrs"))
        body = match.group("body") or ""
        sanitized = sanitize_demo_html(body)
        if not sanitized:
            return ""
        title = _TAG_STRIP_RE.sub("", attrs.get("title") or attrs.get("name") or "").strip()[:200] or "Interactive demo"
        language = _TAG_STRIP_RE.sub("", attrs.get("language") or attrs.get("lang") or "html").strip()[:40] or "html"
        digest = hashlib.sha256(f"{title}\0{sanitized}".encode("utf-8")).hexdigest()[:12]
        demos.append(
            {
                "id": f"demo_{digest}",
                "kind": "sandbox_demo",
                "title": title,
                "language": language,
                "html": sanitized,
                "sanitized": True,
                "bytes": len(sanitized.encode("utf-8")),
            }
        )
        return "\n"

    remaining = _SANDBOX_DEMO_RE.sub(replace, raw)
    # Unclosed/malformed demo opening tags are never echoed verbatim either.
    remaining = re.sub(r"<sandbox_demo\b[^>]*>", "", remaining, flags=re.IGNORECASE)
    remaining = re.sub(r"</sandbox_demo\s*>", "", remaining, flags=re.IGNORECASE)
    remaining = re.sub(r"\n{3,}", "\n\n", remaining).strip()
    return remaining, demos


_SANDBOX_OPEN = "<sandbox_demo"
_SANDBOX_CLOSE = "</sandbox_demo>"


class SandboxDemoStream:
    """Incrementally strips ``<sandbox_demo>`` blocks from streamed text.

    A possible opening tag (or an unclosed block) is held back, so a demo never
    leaks into the visible answer half-rendered. Completed blocks go through
    the same sanitiser as non-streaming replies and are emitted once each,
    capped per reply. ``flush`` drops an unclosed tail rather than echoing it.
    """

    def __init__(self) -> None:
        self._pending = ""
        self._seen: set[str] = set()
        self._count = 0

    def push(self, text: str) -> tuple[str, list[dict[str, Any]]]:
        self._pending += str(text or "")
        visible: list[str] = []
        demos: list[dict[str, Any]] = []
        while True:
            lowered = self._pending.lower()
            start = lowered.find(_SANDBOX_OPEN)
            if start < 0:
                keep = self._partial_tag_suffix_of(self._pending)
                if keep:
                    visible.append(self._pending[:-keep])
                    self._pending = self._pending[-keep:]
                else:
                    visible.append(self._pending)
                    self._pending = ""
                break
            visible.append(self._pending[:start])
            rest = self._pending[start:]
            end = rest.lower().find(_SANDBOX_CLOSE)
            if end < 0:
                self._pending = rest
                break
            block = rest[: end + len(_SANDBOX_CLOSE)]
            self._pending = rest[end + len(_SANDBOX_CLOSE):]
            self._collect(block, demos)
        return "".join(visible), demos

    def flush(self) -> tuple[str, list[dict[str, Any]]]:
        pending, self._pending = self._pending, ""
        if not pending:
            return "", []
        start = pending.lower().find(_SANDBOX_OPEN)
        if start >= 0:
            # Unclosed demo at end of stream: drop its tail, never echo markup.
            pending = pending[:start]
        keep = self._partial_tag_suffix_of(pending)
        if keep:
            pending = pending[:-keep]
        demos: list[dict[str, Any]] = []
        remaining, extracted = extract_sandbox_demos(pending)
        for demo in extracted:
            if self._remember(demo):
                demos.append(demo)
        return remaining, demos

    @staticmethod
    def _partial_tag_suffix_of(text: str) -> int:
        """Longest tail that could still become an open/close demo tag."""
        lowered = text.lower()
        best = 0
        for tag in (_SANDBOX_OPEN, _SANDBOX_CLOSE):
            limit = min(len(lowered), len(tag))
            for size in range(limit, best, -1):
                if lowered.endswith(tag[:size]):
                    best = size
                    break
        return best

    def _collect(self, block: str, demos: list[dict[str, Any]]) -> None:
        _remaining, extracted = extract_sandbox_demos(block)
        for demo in extracted:
            if self._remember(demo):
                demos.append(demo)

    def _remember(self, demo: dict[str, Any]) -> bool:
        demo_id = str(demo.get("id") or "")
        if not demo_id or demo_id in self._seen or self._count >= MAX_DEMOS_PER_REPLY:
            return False
        self._seen.add(demo_id)
        self._count += 1
        return True


class AgentRuntime:
    """Shared runtime for workspace-aware agent interactions."""

    def __init__(self, rag: Any = None, rag_factory: Callable[[], Any] | None = None):
        self.rag = rag
        self.rag_factory = rag_factory

    def _resolve_rag(self, override: Any = None) -> Any:
        if override is not None:
            return override
        if self.rag is not None:
            return self.rag
        if self.rag_factory is not None:
            return self.rag_factory()
        from app.rag import OpenRouterRag

        return OpenRouterRag()

    @staticmethod
    def _assemble_turn(request: Any) -> ChatTurn:
        if hasattr(request, "model_dump"):
            payload = request.model_dump()
        elif isinstance(request, dict):
            payload = dict(request)
        else:
            payload = {
                key: getattr(request, key)
                for key in (
                    "message", "messages", "history", "mode", "goal", "topic_id", "topic_title",
                    "workspace_context", "workspace", "learner_context", "lesson_context",
                    "passage", "attachments", "tutorial_context", "pyq_pool", "hint_level",
                )
                if hasattr(request, key)
            }
        message = str(payload.get("message") or "").strip()[:MAX_MESSAGE_CHARS]
        history = payload.get("messages")
        if not isinstance(history, list):
            history = payload.get("history")
        messages: list[dict[str, str]] = []
        if isinstance(history, list):
            for entry in history[-24:]:
                if not isinstance(entry, dict):
                    continue
                role = "assistant" if str(entry.get("role") or "user") == "assistant" else "user"
                content = str(entry.get("content", entry.get("text", "")) or "").strip()
                if content:
                    messages.append({"role": role, "content": content[:6000]})
        if message:
            if not (messages and messages[-1]["role"] == "user" and messages[-1]["content"] == message):
                messages.append({"role": "user", "content": message})
        if not any(entry["content"].strip() for entry in messages):
            raise ValueError("A learner message is required")
        mode = str(payload.get("mode") or "solve").strip().lower()
        if mode not in MODES:
            mode = "solve"
        workspace = payload.get("workspace_context")
        if workspace is None:
            workspace = payload.get("workspace")
        try:
            hint_level = int(payload.get("hint_level") or 1)
        except (TypeError, ValueError):
            hint_level = 1
        return ChatTurn(
            mode=mode,
            messages=messages,
            topic_id=payload.get("topic_id"),
            topic_title=payload.get("topic_title"),
            goal=str(payload.get("goal") or "gate-cs")[:80],
            lesson_context=str(payload.get("lesson_context") or "")[:8000],
            passage=str(payload.get("passage") or "")[:4000],
            learner_context=payload.get("learner_context") if isinstance(payload.get("learner_context"), dict) else {},
            pyq_pool=payload.get("pyq_pool") if isinstance(payload.get("pyq_pool"), list) else [],
            hint_level=max(1, min(4, hint_level)),
            attachments=payload.get("attachments") if isinstance(payload.get("attachments"), list) else [],
            tutorial_context=payload.get("tutorial_context") if isinstance(payload.get("tutorial_context"), list) else [],
            workspace_context=sanitize_workspace_context(workspace if isinstance(workspace, dict) else {}),
        ).clean()

    def handle_user_interaction(self, request: Any, rag: Any = None) -> dict[str, Any]:
        """Run one workspace-aware interaction through the shared tool loop."""
        turn = self._assemble_turn(request)
        runtime_rag = self._resolve_rag(rag)
        reply_parts: list[str] = []
        model = ""
        tool_calls: list[dict[str, Any]] = []
        widgets: list[dict[str, Any]] = []
        errors: list[str] = []

        for event in run_chat(turn, runtime_rag):
            kind = event.get("type")
            if kind == "text_delta":
                reply_parts.append(str(event.get("text") or ""))
            elif kind == "done":
                model = str(event.get("model") or model)
            elif kind == "tool_start":
                tool_calls.append(
                    {
                        "tool": str(event.get("tool") or ""),
                        "step": event.get("step"),
                        "args": event.get("args") or {},
                        "status": "started",
                    }
                )
            elif kind == "tool_result":
                tool_name = str(event.get("tool") or "")
                step = event.get("step")
                target = next(
                    (
                        call
                        for call in reversed(tool_calls)
                        if call.get("tool") == tool_name and call.get("step") == step
                    ),
                    None,
                )
                if target is None:
                    target = {"tool": tool_name, "step": step, "args": {}, "status": "started"}
                    tool_calls.append(target)
                target["status"] = "done"
                target["ok"] = bool(event.get("ok"))
                target["summary"] = str(event.get("summary") or "")
            elif kind == "ui_widget":
                widget = event.get("widget")
                if isinstance(widget, dict):
                    widgets.append(widget)
            elif kind == "error":
                errors.append(str(event.get("message") or "The agent runtime failed"))

        raw_reply = "".join(reply_parts).strip()
        clean_reply, demos = extract_sandbox_demos(raw_reply)
        if not clean_reply and demos:
            clean_reply = f"Interactive demo ready: {demos[0]['title']}."
        error = errors[-1][:500] if errors else None
        ok = bool(clean_reply or demos) and error is None
        meta = getattr(runtime_rag, "last_meta", {})
        provider = ""
        if isinstance(meta, dict):
            provider = str(meta.get("provider") or "")
        if not provider:
            try:
                from app import llm_gateway

                provider = llm_gateway.provider_name()
            except Exception:
                provider = ""
        return {
            "ok": ok,
            "reply": clean_reply,
            "model": model,
            "provider": provider,
            "mode": turn.mode,
            "sandboxDemos": demos,
            "sandboxDemo": demos[0] if demos else None,
            "artifacts": demos,
            "widgets": widgets,
            "toolCalls": tool_calls,
            "error": error if not ok else None,
            "workspaceApplied": bool(turn.workspace_context),
        }
