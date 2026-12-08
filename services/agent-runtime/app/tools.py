"""The Dean's ACI tools: six sharp, non-overlapping capabilities.

Open models lose tool-selection accuracy quickly past a handful of tools, so
the Dean gets exactly six (Sprint 2 completes the set):

* ``search_study_corpus`` -- FTS5 BM25 over the authored chapters.
* ``get_learner_context`` -- the compact learner snapshot supplied by Express.
* ``fetch_pyq_drill``     -- canonical, answer-stripped questions from the API
                             question bank (grading stays server-side).
* ``emit_interactive_widget`` -- a verified Mermaid/code/Spot-the-Flaw draft.
* ``propose_flashcards``  -- WRITE (confirm): propose 1-5 FSRS cloze cards.
* ``propose_plan_update`` -- WRITE (confirm): propose a rebalanced day plan.

Write tools never mutate anything: they return a widget flagged
``requiresConfirm``; Express intercepts it, mints a signed owner-scoped
``pendingActionId``, and only the learner's confirm click commits it.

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
            "projectedExamRetention": (context.get("fsrsSummary") or {}).get("projectedExamRetention"),
            "projectedIfDueCleared": (context.get("fsrsSummary") or {}).get("projectedIfDueCleared"),
            "targetRetention": (context.get("fsrsSummary") or {}).get("targetRetention"),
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
        matched = [question for question in pool if topic in f"{question.get('topic', '')} {question.get('subject', '')}".lower()]
        if not matched:
            raise ToolError(f"no question in the bank matches topic '{topic}' — do not substitute an unrelated question")
        pool = matched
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


def _clean_cards(raw: Any) -> list[dict[str, Any]]:
    if not isinstance(raw, list):
        raise ToolError("'cards' must be a list of {question, answer} objects")
    cards: list[dict[str, Any]] = []
    seen: set[str] = set()
    for item in raw:
        if not isinstance(item, dict):
            continue
        question = str(item.get("question") or "").strip()
        answer = str(item.get("answer") or "").strip()
        if not question or not answer:
            continue
        if len(question) > 400 or len(answer) > 500:
            raise ToolError("a flashcard is too long (question max 400, answer max 500 chars)")
        dedupe = question.lower()
        if dedupe in seen:
            continue
        seen.add(dedupe)
        topic_id = str(item.get("topicId") or item.get("topic_id") or "").strip() or None
        cards.append({"question": question, "answer": answer, "topicId": topic_id})
    if not cards:
        raise ToolError("at least one complete {question, answer} card is required")
    return cards[:5]


def propose_flashcards(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Propose FSRS cards for confirmation. Nothing is saved by this call."""
    cards = _clean_cards(args.get("cards"))
    for card in cards:
        card["topicId"] = card["topicId"] or ctx.topic_id
    return {
        "proposed": len(cards),
        "requiresConfirm": True,
        "widget": {
            "type": "flashcards",
            "title": "Cards worth keeping",
            "requiresConfirm": True,
            "cards": cards,
        },
    }


def _clean_blocks(raw: Any) -> list[dict[str, Any]]:
    if not isinstance(raw, list) or not raw:
        raise ToolError("'blocks' must be a non-empty list of plan blocks")
    blocks: list[dict[str, Any]] = []
    for item in raw[:8]:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()
        if not title:
            continue
        try:
            minutes = int(item.get("minutes") or 15)
        except (TypeError, ValueError):
            raise ToolError("block 'minutes' must be an integer")
        blocks.append({
            "kind": str(item.get("kind") or "learn")[:30],
            "title": title[:160],
            "detail": str(item.get("detail") or "").strip()[:300],
            "minutes": max(5, min(120, minutes)),
            **({"topicId": str(item["topicId"])[:120]} if item.get("topicId") else {}),
            **({"page": str(item["page"])[:40]} if item.get("page") else {}),
        })
    if not blocks:
        raise ToolError("no usable plan blocks were proposed")
    return blocks


def propose_plan_update(ctx: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Propose a rebalanced day for confirmation. Nothing is saved here."""
    blocks = _clean_blocks(args.get("blocks"))
    total = sum(block["minutes"] for block in blocks)
    if total > 480:
        raise ToolError("the proposed day exceeds 8 hours; trim the blocks")
    daily_minutes = args.get("dailyMinutes")
    if daily_minutes is not None:
        try:
            daily_minutes = max(15, min(240, int(daily_minutes)))
        except (TypeError, ValueError):
            raise ToolError("'dailyMinutes' must be an integer")
    focus = args.get("focusTopicIds")
    focus_ids = [str(item)[:120] for item in focus[:10]] if isinstance(focus, list) else []
    learner = ctx.learner_context or {}
    before = {
        "dailyMinutes": learner.get("dailyMinutes"),
        "blocks": (learner.get("todayPlan") or {}).get("blocks") if isinstance(learner.get("todayPlan"), dict) else None,
        "focusTopicIds": [],
    }
    after = {"dailyMinutes": daily_minutes, "blocks": blocks, "focusTopicIds": focus_ids}
    return {
        "proposed": len(blocks),
        "totalMinutes": total,
        "requiresConfirm": True,
        "widget": {
            "type": "plan-update",
            "title": "A rebalanced day",
            "requiresConfirm": True,
            "before": before,
            "after": after,
            "totalMinutes": total,
        },
    }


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
    "propose_flashcards": (
        propose_flashcards,
        "Propose 1-5 minimal FSRS cloze flashcards from the explanation you just gave. WRITE tool: renders a preview card and saves ONLY if the learner clicks Add. Never say the cards were added.",
        {
            "type": "object",
            "properties": {
                "cards": {
                    "type": "array", "minItems": 1, "maxItems": 5,
                    "items": {
                        "type": "object",
                        "properties": {"question": {"type": "string"}, "answer": {"type": "string"}, "topicId": {"type": "string"}},
                        "required": ["question", "answer"],
                    },
                }
            },
            "required": ["cards"],
        },
    ),
    "propose_plan_update": (
        propose_plan_update,
        "Propose a rebalanced today plan (blocks with minutes, optional dailyMinutes and focusTopicIds). WRITE tool: renders a before/after diff and applies ONLY if the learner clicks Apply. Never say the plan was changed.",
        {
            "type": "object",
            "properties": {
                "blocks": {
                    "type": "array", "minItems": 1, "maxItems": 8,
                    "items": {
                        "type": "object",
                        "properties": {
                            "kind": {"type": "string"}, "title": {"type": "string"},
                            "detail": {"type": "string"}, "minutes": {"type": "integer"},
                            "topicId": {"type": "string"}, "page": {"type": "string"},
                        },
                        "required": ["title", "minutes"],
                    },
                },
                "dailyMinutes": {"type": "integer", "minimum": 15, "maximum": 240},
                "focusTopicIds": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["blocks"],
        },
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
