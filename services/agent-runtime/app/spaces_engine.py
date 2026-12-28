"""Interactive Space generation + null-origin wrapping (Phase 3).

Two tiers:
* ``widget_board`` — blocks bound to the native lab catalog kinds (the API
  allowlists kind strings; the web catalog constrains the picker UI).
* ``live_simulator`` — companion-authored {html, css, js} rendered inside a
  null-origin iframe (`sandbox="allow-scripts"` only, CSP `default-src
  'none'`). Validation refuses external references at generation time; the
  frame CSP is the second line of defence.
"""
from __future__ import annotations

import re
from typing import Any

from app.build_planner import _clean_text

MAX_HTML = 60_000
MAX_CSS = 20_000
MAX_JS = 40_000
_EXTERNAL_RE = re.compile(r"https?://|<script[^>]+src\s*=|@import\s+url\s*\(", re.IGNORECASE)
_KIND_RE = re.compile(r"^[a-z0-9][a-z0-9-]{0,39}$")

_THEME_LISTENER = (
    "<script>"
    "window.addEventListener('message', function (e) {"
    "  if (!e.data || e.data.type !== 'eduswarm:theme') return;"
    "  var vars = e.data.vars || {};"
    "  var root = document.documentElement;"
    "  Object.keys(vars).forEach(function (k) { root.style.setProperty(k, vars[k]); });"
    "});"
    "</script>"
)


def validate_widget_blocks(raw: Any) -> list[dict[str, Any]]:
    if raw is None:
        return []
    if not isinstance(raw, list) or len(raw) > 24:
        raise ValueError("widgetBlocks must list at most 24 blocks")
    blocks: list[dict[str, Any]] = []
    for entry in raw:
        if not isinstance(entry, dict):
            raise ValueError("widget block must be an object")
        kind = str(entry.get("kind") or "")
        if not _KIND_RE.match(kind):
            raise ValueError(f"unsafe widget kind: {kind}")
        block: dict[str, Any] = {"kind": kind}
        if entry.get("id"):
            block["id"] = _clean_text(entry.get("id"), 80)
        if entry.get("title"):
            block["title"] = _clean_text(entry.get("title"), 120)
        if isinstance(entry.get("config"), dict):
            block["config"] = entry["config"]
        blocks.append(block)
    return blocks


def validate_simulator_code(raw: Any, previous_version: int = 0) -> dict[str, Any] | None:
    if raw is None:
        return None
    if not isinstance(raw, dict):
        raise ValueError("simulatorCode must be an object")
    html = str(raw.get("html") or "")
    css = str(raw.get("css") or "")
    js = str(raw.get("js") or "")
    if len(html) > MAX_HTML or len(css) > MAX_CSS or len(js) > MAX_JS:
        raise ValueError("simulator code too large")
    if _EXTERNAL_RE.search(f"{html}\n{css}\n{js}"):
        raise ValueError("simulator code must not reference external resources")
    return {"html": html, "css": css, "js": js, "version": int(previous_version) + 1}


def validate_space(raw: Any) -> dict[str, Any]:
    if not isinstance(raw, dict):
        raise ValueError("space must be a JSON object")
    kind = str(raw.get("kind") or "widget_board")
    if kind not in ("widget_board", "live_simulator"):
        raise ValueError("kind must be widget_board or live_simulator")
    title = _clean_text(raw.get("title"), 160)
    if len(title) < 3:
        raise ValueError("title too short")
    code = raw.get("simulatorCode") if isinstance(raw.get("simulatorCode"), dict) else None
    return {
        "title": title,
        "kind": kind,
        "widgetBlocks": validate_widget_blocks(raw.get("widgetBlocks")),
        "simulatorCode": validate_simulator_code(code, int(raw.get("version") or 0)) if kind == "live_simulator" else None,
    }


def generate_space(rag: Any, request: dict[str, Any]) -> dict[str, Any]:
    """LLM-authored Space (strict validation + router retry), deterministic floor."""
    prompt_text = _clean_text(request.get("prompt"), 1200)
    widget_kinds = request.get("widgetKinds") or []
    prompt = (
        "You are EduSwarm's Space designer. Turn the learner's intent into ONE interactive Learning Space.\n"
        f"Intent: {prompt_text}\n"
        f"Available native lab kinds (widget_board blocks may only use these): {widget_kinds}\n"
        "Rules: pick kind widget_board (compose 2-6 lab blocks) OR live_simulator (author a "
        "self-contained simulation as {html, css, js} — no external URLs, no network, no "
        "localStorage; expose 2-4 controls and read the CSS variables --bg/--surface/--ink/--line/"
        "--accent-strong provided by the host theme). Return JSON only: "
        "{title, kind, widgetBlocks:[{kind,title}], simulatorCode:{html,css,js}}."
    )
    if rag is not None and hasattr(rag, "structured_generate"):
        generated = rag.structured_generate(prompt, validator=lambda value: validate_space(value))
        return validate_space(generated)
    # Deterministic floor: a counter widget board the learner can iterate on.
    return validate_space({
        "title": _clean_text(request.get("title"), 160) or "My Space",
        "kind": "widget_board",
        "widgetBlocks": [{"kind": "counter", "title": "Start here"}],
    })


def wrap_simulator_document(code: dict[str, Any]) -> str:
    """Build the null-origin srcDoc: strict CSP + theme-var listener + code."""
    html = str(code.get("html") or "")
    css = str(code.get("css") or "")
    js = str(code.get("js") or "")
    return (
        "<!doctype html><html><head><meta charset=\"utf-8\">"
        "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:;\">"
        f"<style>{css}</style></head><body>{html}{_THEME_LISTENER}"
        f"<script>{js}</script></body></html>"
    )
