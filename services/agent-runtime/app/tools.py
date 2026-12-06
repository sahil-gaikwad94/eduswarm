"""The Dean's ACI tools: four sharp, non-overlapping capabilities.

Open models lose tool-selection accuracy quickly past a handful of tools, so
Sprint 1 ships exactly four read/draft tools:

* ``search_study_corpus`` -- FTS5 BM25 over the 259 authored chapters.
* ``get_learner_context`` -- the compact learner snapshot supplied by Express.
* ``fetch_pyq_drill``     -- canonical, answer-stripped questions from the API
                             question bank (grading stays server-side).
* ``emit_interactive_widget`` -- a verified Mermaid/code/Spot-the-Flaw draft.

Every tool returns JSON-safe data. Arguments are validated explicitly so a bad
model call is a clear error observation, never a traceback in the stream.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, Callable

from app.fts_rag import corpus as authored_corpus

MAX_WIDGET_CHARS = 12_000


class ToolError(ValueError):
    """A recoverable tool-call error shown back to the model."""


@dataclass
class ToolContext:
    topic_id: str | None = None
    learner_context: dict[str, Any] = field(default_factory=dict)
    pyq_pool: list[dict[str, Any]] = field(default_factory=list)


def _require_text(args: dict[str, Any], key: str, limit: int = 400) -> str:
    value = str(args.get(key, "")).strip()
    if not value:
        raise ToolError(f"'{key}' is required")
    if len(value) > limit:
        raise ToolError(f"'{key}' is too long (max {limit})")
    return value


def search_study_corpus(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    query = _require_text(args, "query", 500)
    limit = max(1, min(6, int(args.get("limit") or 4)))
    chunks = authored_corpus().search(query, ctx.topic_id, limit=limit)
    if not chunks:
        chunks = authored_corpus().search(query, None, limit=limit)
    return {
        "count": len(chunks),
        "sources": [
            {
                "chunkId": chunk.chunk_id,
                "topicId": chunk.topic_id,
                "title": chunk.title,
                "heading": chunk.heading,
                "score": round(chunk.score, 3),
                "excerpt": chunk.text[:280],
            }
            for chunk in chunks
        ],
        "widget": {
            "type": "sources",
            "title": "Grounded in your curriculum",
            "items": [{"label": chunk.heading, "detail": chunk.title, "topicId": chunk.topic_id} for chunk in chunks],
        },
    }


def get_learner_context(ctx: ToolContext, _args: dict[str, Any]) -> dict[str, Any]:
    context = ctx.learner_context or {}
    return {
        "learner": context,
        "widget": {
            "type": "mastery",
            "title": "Your live telemetry",
            "goal": context.get("goal"),
            "level": context.get("skillLevel"),
            "dueToday": (context.get("fsrsSummary") or {}).get("dueToday"),
            "averageRetrievability": (context.get("fsrsSummary") or {}).get("averageRetrievability"),
            "weakPrerequisites": context.get("weakPrerequisites") or [],
            "activeMisconceptions": (context.get("activeMisconceptions") or [])[:3],
        },
    }


def fetch_pyq_drill(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    if not ctx.pyq_pool:
        raise ToolError("No question bank is available in this session")
    topic = str(args.get("topic") or "").strip().lower()
    difficulty = str(args.get("difficulty") or "").strip().lower()
    count = max(1, min(3, int(args.get("count") or 1)))
    pool = [question for question in ctx.pyq_pool if isinstance(question, dict) and question.get("id") and question.get("options")]
    if topic:
        pool = [question for question in pool if topic in f"{question.get('topic', '')} {question.get('subject', '')}".lower()] or pool
    if difficulty in {"easy", "medium", "hard"}:
        pool = [question for question in pool if question.get("difficulty") == difficulty] or pool
    if not pool:
        raise ToolError("No matching question in the bank for that topic")
    selected = pool[:count]
    return {
        "count": len(selected),
        "widget": {
            "type": "quiz",
            "title": "Drill it now",
            "questions": [
                {
                    "id": question["id"],
                    "question": question.get("question"),
                    "options": question.get("options"),
                    "subject": question.get("subject"),
                    "topic": question.get("topic"),
                    "difficulty": question.get("difficulty"),
                    "marks": question.get("marks", 1),
                    "year": question.get("year"),
                }
                for question in selected
            ],
        },
    }


def emit_interactive_widget(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    kind = _require_text(args, "kind", 30).lower()
    title = _require_text(args, "title", 120)
    content = str(args.get("content") or "").strip()
    if not content:
        raise ToolError("'content' is required")
    if len(content) > MAX_WIDGET_CHARS:
        raise ToolError(f"'content' is too long (max {MAX_WIDGET_CHARS})")
    if kind not in {"code", "mermaid", "spot-the-flaw"}:
        raise ToolError("kind must be one of: code, mermaid, spot-the-flaw")
    widget: dict[str, Any] = {"type": kind, "title": title, "content": content}
    if kind == "code":
        language = str(args.get("language") or "python").lower()
        if language not in {"python", "javascript", "typescript", "sql", "bash"}:
            raise ToolError("unsupported code language")
        widget["language"] = language
        widget["runnable"] = language in {"python", "javascript"}
    if kind == "spot-the-flaw":
        lines = [line for line in content.splitlines() if line.strip()]
        buggy = int(args.get("buggyLine") or 0)
        if len(lines) < 2:
            raise ToolError("a Spot-the-Flaw draft needs at least two lines")
        widget["buggyLine"] = buggy if 1 <= buggy <= len(lines) else 1
        widget["lines"] = lines[:12]
        widget["published"] = False
    return {"widget": widget}


TOOL_REGISTRY: dict[str, tuple[Callable[[ToolContext, dict[str, Any]], dict[str, Any]], str, dict[str, Any]]] = {
    "search_study_corpus": (
        search_study_corpus,
        "Full-text search over the 259 authored curriculum chapters (BM25). Use for definitions, mechanisms, examples, and exam traps.",
        {"type": "object", "properties": {"query": {"type": "string"}, "limit": {"type": "integer", "minimum": 1, "maximum": 6}}, "required": ["query"]},
    ),
    "get_learner_context": (
        get_learner_context,
        "Read the learner's live mastery, active misconceptions, FSRS due count, exam date, and weak prerequisites.",
        {"type": "object", "properties": {}},
    ),
    "fetch_pyq_drill": (
        fetch_pyq_drill,
        "Fetch canonical answer-stripped GATE/practice questions and render an interactive quiz card. Grading happens server-side.",
        {"type": "object", "properties": {"topic": {"type": "string"}, "difficulty": {"enum": ["easy", "medium", "hard"]}, "count": {"type": "integer", "minimum": 1, "maximum": 3}}},
    ),
    "emit_interactive_widget": (
        emit_interactive_widget,
        "Emit a verified Mermaid diagram, a code sandbox draft, or an Agora Spot-the-Flaw draft (line-numbered, unpublished until confirmed).",
        {
            "type": "object",
            "properties": {
                "kind": {"enum": ["code", "mermaid", "spot-the-flaw"]},
                "title": {"type": "string"},
                "content": {"type": "string"},
                "language": {"type": "string"},
                "buggyLine": {"type": "integer"},
            },
            "required": ["kind", "title", "content"],
        },
    ),
}


def tool_catalog_prompt() -> str:
    lines = []
    for name, (_fn, description, schema) in TOOL_REGISTRY.items():
        lines.append(f"- {name}: {description}\n  args: {json.dumps(schema, separators=(',', ':'))}")
    return "\n".join(lines)


def run_tool(name: str, ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    entry = TOOL_REGISTRY.get(name)
    if not entry:
        raise ToolError(f"unknown tool '{name}'")
    fn, _description, schema = entry
    required = schema.get("required") or []
    for key in required:
        if key not in args:
            raise ToolError(f"'{key}' is required for {name}")
    return fn(ctx, args or {})
