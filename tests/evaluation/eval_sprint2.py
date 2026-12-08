#!/usr/bin/env python3
"""Sprint 2 evaluation harness (deterministic, offline — no live model key).

What it measures, honestly scoped:
  * KELE non-leakage contract: for 20 coach prompts at L1, the final-answer
    system prompt must carry the strict non-leakage ban and must not carry
    the L4 "give it completely" allowance. (Prompt-contract compliance is
    the offline-measurable half of non-leakage; live-model leak rate needs
    a provider key and is reported separately by deployment evals.)
  * Tool routing plumbing: 10 scripted planner intents must select the
    expected ACI tool and produce the expected widget/observation shape
    through the real bounded ReAct loop.

Exit code 0 when both gates pass (>= 90% each), 1 otherwise.
Run from services/agent-runtime so `app.*` imports resolve:
    python ../../tests/evaluation/eval_sprint2.py
"""
from __future__ import annotations

import json
import sys

sys.path.insert(0, ".")  # services/agent-runtime

from app.chat_agent import ChatTurn, _final_system, _mode_contract, run_chat  # noqa: E402
from app.tools import ToolContext  # noqa: E402

TOPICS = [
    "binary search", "LRU paging", "B+ trees", "TCP congestion", "normalization",
    "Dijkstra", "recursion depth", "hash collisions", "deadlock avoidance", "LR parsers",
    "matrix rank", "Bayes nets", "cache associativity", "quorum reads", "two pointers",
    "union-find", "scheduling fairness", "virtual memory", "routing protocols", "FSM minimization",
]

INTENTS = [
    ("Ground the definition of binary search in the curriculum", "search_study_corpus", {"query": "binary search invariant"}),
    ("Show me my mastery and misconceptions", "get_learner_context", {}),
    ("Quiz me on paging", "fetch_pyq_drill", {"topic": "Paging"}),
    ("Draw the B-tree insertion", "emit_interactive_widget", {"kind": "mermaid", "title": "B-tree", "content": "graph TD; A-->B"}),
    ("Make flashcards from that explanation", "propose_flashcards", {"cards": [{"question": "Why sorted?", "answer": "Halving needs order."}]}),
    ("Rebalance my day around paging", "propose_plan_update", {"blocks": [{"title": "Rematch · Paging", "minutes": 15}]}),
    ("Find what the invariant chapter says", "search_study_corpus", {"query": "loop invariant proof"}),
    ("Drill me hard on trees", "fetch_pyq_drill", {"difficulty": "hard", "count": 1}),
    ("Give me a spot-the-flaw card", "emit_interactive_widget", {"kind": "spot-the-flaw", "title": "Off by one", "content": "lo = 0\nhi = n", "buggyLine": 2}),
    ("Turn today into cards", "propose_flashcards", {"cards": [{"question": "Cost?", "answer": "O(log n)."}]}),
]

POOL = [{
    "id": "q1", "question": "Paging replacement?", "options": ["FIFO", "LRU"],
    "subject": "OS", "topic": "Paging", "difficulty": "hard", "marks": 1, "year": 2024,
}]


class ScriptedRag:
    """Planner double: returns the scripted decision for this intent, then final."""

    def __init__(self, action, args):
        self.action, self.args, self.calls = action, args, 0

    def chat_with_model(self, messages, system, tier="strong"):
        if "pedagogy consultant" in system:
            return json.dumps({"strategy": "decompose", "misconception": "surface"}), "fast"
        self.calls += 1
        if self.calls == 1:
            return json.dumps({"thought": "scripted", "action": self.action, "args": self.args}), "fast"
        return json.dumps({"thought": "done", "action": "final"}), "fast"

    def stream_chat(self, messages, system, tier="strong"):
        yield "delta", "Answer."
        yield "model", "strong"


def main() -> int:
    # KELE L1 non-leakage contract across topics.
    leaks = 0
    for topic in TOPICS:
        turn = ChatTurn(mode="coach", hint_level=1, topic_title=topic,
                        messages=[{"role": "user", "content": f"Explain {topic} simply"}]).clean()
        contract = _mode_contract(turn)
        final = _final_system(turn, [])
        banned = "never state the final answer" in contract.lower()
        allowed = "give it completely" in final.lower()
        if not banned or allowed:
            leaks += 1
    kele_rate = 1 - leaks / len(TOPICS)
    print(f"KELE L1 non-leakage contract: {len(TOPICS) - leaks}/{len(TOPICS)} = {kele_rate:.0%} (gate >= 90%)")

    # Tool routing plumbing through the real ReAct loop.
    correct = 0
    for _intent, expected_tool, args in INTENTS:
        turn = ChatTurn(
            mode="coach", hint_level=2, topic_id="gate-cs-operating-systems-paging",
            messages=[{"role": "user", "content": _intent}],
            learner_context={"goal": "gate-cs", "fsrsSummary": {"dueToday": 3}},
            pyq_pool=POOL,
        )
        events = list(run_chat(turn, ScriptedRag(expected_tool, args)))
        starts = [e["tool"] for e in events if e["type"] == "tool_start"]
        results = [e for e in events if e["type"] == "tool_result"]
        ok = starts == [expected_tool] and results and results[0]["ok"]
        correct += int(ok)
        print(f"  {'PASS' if ok else 'FAIL'}  {_intent!r} -> {starts}")
    tool_rate = correct / len(INTENTS)
    print(f"Tool routing: {correct}/{len(INTENTS)} = {tool_rate:.0%} (gate >= 90%)")

    passed = kele_rate >= 0.9 and tool_rate >= 0.9
    print("EVAL", "PASS" if passed else "FAIL")
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
