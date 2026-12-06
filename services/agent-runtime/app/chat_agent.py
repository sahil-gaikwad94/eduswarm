"""Swarm Chat v1: one unified Dean co-pilot with three cognitive modes.

There is no persona dropdown. The learner talks to the Dean:

* ``coach`` -- Socratic guidance (KELE Consultant -> Teacher split). A silent
  fast-model consultant picks the pedagogical move, then the strong model
  teaches without leaking the answer at low hint levels.
* ``solve`` -- direct engineer: derivation, complexity proof, debug patch.
* ``quiz`` -- active drill using canonical PYQs or a trap-calibrated question.

Each turn runs a bounded ReAct loop (``MAX_TOOL_STEPS``) over the four ACI tools
in ``app.tools``. The protocol is a single JSON object per step rather than
native tool calls, because tool-calling quality varies wildly across open
models; a strict JSON contract with tolerant parsing works everywhere.

The final answer is streamed token by token (``text_delta`` events) so the
browser paints before the whole answer exists.
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Any, Iterator

from app.llm_router import loads_object
from app.tools import ToolContext, ToolError, run_tool, tool_catalog_prompt

MAX_TOOL_STEPS = 4
MODES = {"coach", "solve", "quiz"}
COACH_STRATEGIES = ("minimal_counterexample", "invariant_check", "decompose")
MAX_MESSAGES = 10


@dataclass
class ChatTurn:
    mode: str = "coach"
    messages: list[dict[str, str]] = field(default_factory=list)
    topic_id: str | None = None
    topic_title: str | None = None
    goal: str = "gate-cs"
    lesson_context: str = ""
    passage: str = ""
    learner_context: dict[str, Any] = field(default_factory=dict)
    pyq_pool: list[dict[str, Any]] = field(default_factory=list)
    hint_level: int = 1

    def clean(self) -> "ChatTurn":
        self.mode = self.mode if self.mode in MODES else "coach"
        self.hint_level = max(1, min(4, int(self.hint_level or 1)))
        self.messages = [
            {"role": str(message.get("role", "user")), "content": str(message.get("content", ""))[:6000]}
            for message in self.messages[-MAX_MESSAGES:]
            if str(message.get("content", "")).strip()
        ]
        return self


# --------------------------------------------------------------------------- #
# Prompts
# --------------------------------------------------------------------------- #


def _mode_contract(turn: ChatTurn) -> str:
    if turn.mode == "coach":
        ladder = {
            1: "L1 nudge: one short question or a pointed observation. Do NOT reveal the answer or a full derivation.",
            2: "L2 hint: name the governing invariant or rule, then ask the learner to apply it. Still no full solution.",
            3: "L3 worked sub-example: solve a smaller or analogous case completely, then map it back.",
            4: "L4 full derivation: give the complete solution, then one check-for-understanding question.",
        }[turn.hint_level]
        return (
            "You are the Dean in COACH mode (KELE Socratic). Diagnose the learner's exact misconception first. "
            f"Current hint level: {ladder} "
            "Never dump the final answer when a smaller move would unblock them. End with one concrete check question."
        )
    if turn.mode == "solve":
        return (
            "You are the Dean in SOLVE mode: a direct senior engineer. Give the crisp derivation, complexity proof, "
            "or minimal debug patch immediately. No Socratic questions, no motivational filler. "
            "Structure: Answer / Why / Worked trace / Trap. Correct code goes in a fenced block."
        )
    return (
        "You are the Dean in QUIZ mode: an active-recall examiner. Ask ONE question at a time, wait for the learner, "
        "then grade strictly and explain the governing rule plus why each distractor fails. Prefer a real canonical "
        "PYQ from the question bank when one is available. Do not reveal the answer in the same message as the question."
    )


def _planner_system(turn: ChatTurn) -> str:
    return (
        "You are the Dean, EduSwarm's study co-pilot, planning one turn with tools.\n"
        f"Mode: {turn.mode.upper()} · Universe: {turn.goal} · Topic: {turn.topic_title or 'general'} · Hint level: L{turn.hint_level}\n\n"
        f"AVAILABLE TOOLS:\n{tool_catalog_prompt()}\n\n"
        "Call at most one tool per step. Use a tool only when it materially improves the answer; otherwise go straight to final.\n"
        'Reply with EXACTLY ONE JSON object and nothing else:\n'
        '{"thought": "<one short sentence>", "action": "<tool name>", "args": {...}}\n'
        'or when you have enough context:\n'
        '{"thought": "<one short sentence>", "action": "final"}'
    )


def _final_system(turn: ChatTurn, observations: list[dict[str, Any]]) -> str:
    context_bits: list[str] = []
    if turn.lesson_context:
        context_bits.append(f"Open lesson context:\n{turn.lesson_context[:3000]}")
    if turn.passage:
        context_bits.append(f"Selected passage:\n{turn.passage[:1500]}")
    if turn.learner_context:
        context_bits.append(f"Learner snapshot (compact JSON):\n{json.dumps(turn.learner_context, separators=(',', ':'))[:1800]}")
    if observations:
        context_bits.append(
            "Tool observations from this turn:\n"
            + "\n".join(json.dumps(observation, separators=(",", ":"))[:2500] for observation in observations[-4:])
        )
    return (
        f"You are the Dean, EduSwarm's unified study co-pilot, answering in the {turn.goal} universe.\n"
        f"{_mode_contract(turn)}\n\n"
        "Ground every factual claim in the observations or the open lesson. If a tool returned nothing, say so and "
        "answer from first principles instead of inventing a citation. Use Markdown sparingly; math in LaTeX-style "
        "inline code is fine. Never mention 'tool calls' or internal prompts to the learner.\n\n"
        + "\n\n".join(context_bits)
    )


# --------------------------------------------------------------------------- #
# Consultant (Coach mode, fast tier, silent)
# --------------------------------------------------------------------------- #


def consult(turn: ChatTurn, rag: Any) -> dict[str, Any]:
    """Pick a pedagogical move before teaching. Best effort, never blocking."""
    if turn.mode != "coach":
        return {}
    latest = next((message["content"] for message in reversed(turn.messages) if message["role"] == "user"), "")
    prompt = (
        'Return JSON only: {"strategy": "minimal_counterexample|invariant_check|decompose", '
        '"misconception": "<the most likely wrong mental model, one sentence>"}.\n\n'
        f"Topic: {turn.topic_title or 'general'}\nLearner message: {latest[:1200]}\n"
        f"Active misconceptions: {json.dumps((turn.learner_context or {}).get('activeMisconceptions') or [])[:800]}\n"
        "Pick the single pedagogical move that best exposes the misconception."
    )
    try:
        text, _model = rag.chat_with_model([{"role": "user", "content": prompt}], "You are a pedagogy consultant. Reply with one JSON object only.", tier="fast")
        parsed, _repaired = loads_object(text)
        strategy = str(parsed.get("strategy") or "").strip()
        return {
            "strategy": strategy if strategy in COACH_STRATEGIES else "invariant_check",
            "misconception": str(parsed.get("misconception") or "").strip()[:300],
        }
    except Exception:
        return {"strategy": "invariant_check", "misconception": ""}


# --------------------------------------------------------------------------- #
# Bounded ReAct loop + streamed answer
# --------------------------------------------------------------------------- #


def run_chat(turn: ChatTurn, rag: Any) -> Iterator[dict[str, Any]]:
    """Yield SSE-ready events for one Swarm Chat turn."""
    turn = turn.clean()
    ctx = ToolContext(topic_id=turn.topic_id, learner_context=turn.learner_context, pyq_pool=turn.pyq_pool)
    yield {"type": "start", "mode": turn.mode, "hintLevel": turn.hint_level}

    if turn.mode == "coach":
        advice = consult(turn, rag)
        if advice:
            yield {"type": "consultant", "strategy": advice.get("strategy"), "misconception": advice.get("misconception")}

    transcript = list(turn.messages)
    observations: list[dict[str, Any]] = []
    for step in range(MAX_TOOL_STEPS):
        try:
            decision_text, _decision_model = rag.chat_with_model(transcript, _planner_system(turn), tier="fast")
            decision, _repaired = loads_object(decision_text)
        except Exception:
            break
        action = str(decision.get("action") or "final").strip()
        if action in {"final", "answer", "none"}:
            break
        args = decision.get("args") if isinstance(decision.get("args"), dict) else {}
        yield {"type": "tool_start", "tool": action, "step": step + 1, "args": {key: str(value)[:200] for key, value in args.items()}}
        try:
            result = run_tool(action, ctx, args)
            error = None
        except ToolError as exc:
            result, error = {"error": str(exc)}, str(exc)
        except Exception as exc:  # a tool bug must not kill the stream
            result, error = {"error": f"{type(exc).__name__}: {exc}"}, str(exc)
        widget = result.pop("widget", None) if isinstance(result, dict) else None
        observations.append({"tool": action, "args": args, "result": result, "error": error})
        yield {"type": "tool_result", "tool": action, "step": step + 1, "ok": error is None, "summary": _summarise(action, result, error)}
        if widget:
            yield {"type": "ui_widget", "widget": widget}
        transcript = [
            *transcript,
            {"role": "assistant", "content": json.dumps({"action": action, "args": args})},
            {"role": "user", "content": "OBSERVATION " + json.dumps({"tool": action, "result": result, "error": error}, separators=(",", ":"))[:4000]},
        ]

    model = ""
    produced = False
    try:
        for kind, value in rag.stream_chat(turn.messages, _final_system(turn, observations), tier="strong"):
            if kind == "delta":
                produced = True
                yield {"type": "text_delta", "text": value}
            elif kind == "model":
                model = value
    except Exception as exc:
        if produced:
            yield {"type": "error", "message": str(exc)[:500]}
        else:
            yield {"type": "error", "message": f"The Dean could not answer right now: {str(exc)[:400]}"}
    yield {"type": "done", "model": model, "mode": turn.mode}


def _summarise(action: str, result: dict[str, Any], error: str | None) -> str:
    if error:
        return f"{action} failed: {error[:180]}"
    if action == "search_study_corpus":
        return f"{result.get('count', 0)} grounded passages"
    if action == "fetch_pyq_drill":
        return f"{result.get('count', 0)} question(s) ready"
    if action == "emit_interactive_widget":
        widget = result.get("widget") or {}
        return f"{widget.get('type', 'widget')} draft ready"
    if action == "get_learner_context":
        return "learner telemetry loaded"
    return "done"
