"""Feynman Teach-Back Examiner (Sprint 3).

A curious junior peer asks two targeted follow-ups while a rubric grader
scores Accuracy (40), Invariant Clarity (30), and Edge Cases (30). One
structured model call does both; when no provider is configured (or the call
fails), a deterministic keyword rubric grades locally so the mastery gate
never depends on a sleeping runtime.
"""
from __future__ import annotations

import re
from typing import Any

RUBRIC_SHAPE = (
    '{"score": {"accuracy": int 0-40, "invariantClarity": int 0-30, "edgeCases": int 0-30, "total": int 0-100}, '
    '"feedback": str, "followUps": [str, str], '
    '"misconceptions": [str]}  # up to 3 short strings naming exactly what the learner got wrong or omitted'
)


def _clamp_score(raw: Any) -> dict[str, int]:
    if not isinstance(raw, dict):
        raw = {}
    accuracy = max(0, min(40, int(raw.get("accuracy") or 0)))
    invariant = max(0, min(30, int(raw.get("invariantClarity") or 0)))
    edge = max(0, min(30, int(raw.get("edgeCases") or 0)))
    return {"accuracy": accuracy, "invariantClarity": invariant, "edgeCases": edge, "total": accuracy + invariant + edge}


def local_grade(text: str, key_terms: list[str]) -> dict[str, Any]:
    """Deterministic fallback rubric: coverage + invariant/edge language."""
    lower = text.lower()
    terms = [t for t in key_terms if t]
    hits = [t for t in terms if t.lower() in lower]
    coverage = len(hits) / len(terms) if terms else 0.5
    invariant_hits = sum(1 for w in ("invariant", "always holds", "never changes", "at every step", "preserved", "guarantee") if w in lower)
    edge_hits = sum(1 for w in ("empty", "edge", "zero", "null", "none", "overflow", "worst case", "boundary", "single") if w in lower)
    accuracy = round(40 * min(1.0, 0.25 + coverage * 0.95))
    invariant = round(30 * (1.0 if invariant_hits >= 2 else 0.7 if invariant_hits == 1 else 0.4 if len(text) > 400 else 0.15))
    edge = round(30 * min(1.0, edge_hits * 0.34))
    missed = [t for t in terms if t not in hits][:3]
    return {
        "score": {"accuracy": accuracy, "invariantClarity": invariant, "edgeCases": edge, "total": accuracy + invariant + edge},
        "feedback": (
            "Solid core — you covered most of the chapter's key ideas in your own words."
            if coverage >= 0.5
            else "Partial coverage: name the governing invariant explicitly and weave in the chapter's key terms."
        ),
        "followUps": [
            f"You didn't mention “{missed[0]}” — where does it bite first?" if missed else "What is the smallest input that could break your explanation?",
            "Walk that edge case step by step — what stays true?" if edge_hits else "What happens with an empty or single-element input?",
        ],
        "misconceptions": [f"Teach-back skipped “{t}”" for t in missed],
        "provider": "runtime-local",
    }


def grade_teachback(text: str, topic_title: str, key_terms: list[str], lesson_excerpt: str, rag: Any) -> dict[str, Any]:
    """Grade via the strong tier when available; local rubric otherwise."""
    prompt = (
        f"Return JSON only with this exact shape:\n{RUBRIC_SHAPE}\n\n"
        f'Topic: "{topic_title}". The learner was asked to teach this back in their own words.\n\n'
        f"LEARNER TEACH-BACK:\n{text[:2500]}\n\n"
        f"LESSON GROUND TRUTH (first sections):\n{lesson_excerpt[:3000]}\n\n"
        f"Key terms the chapter cares about: {', '.join(key_terms[:24]) or '(derive from the excerpt)'}\n\n"
        "Grade strictly but fairly: Accuracy = factual correctness against the ground truth (40). "
        "Invariant Clarity = did they state the property that stays true, in their own words (30). "
        "Edge Cases = empty/tiny/worst inputs handled (30). "
        "Ask exactly two follow-up questions a curious junior peer would ask next. "
        "List misconceptions only for things actually wrong or missing."
    )

    def check(package: Any) -> None:
        if not isinstance(package, dict) or not isinstance(package.get("score"), dict):
            raise ValueError("the grading reply is missing its score object")
        if not isinstance(package.get("followUps"), list):
            raise ValueError("the grading reply is missing followUps")

    try:
        graded = rag.structured_generate(prompt, validator=check)
    except Exception:
        return local_grade(text, key_terms)
    follow_ups = [str(f)[:300] for f in (graded.get("followUps") or [])][:2]
    while len(follow_ups) < 2:
        follow_ups.append("What happens with the smallest possible input?" if len(follow_ups) == 0 else "Where could this explanation break at the edges?")
    return {
        "score": _clamp_score(graded.get("score")),
        "feedback": re.sub(r"\s+", " ", str(graded.get("feedback") or ""))[:600],
        "followUps": follow_ups,
        "misconceptions": [str(m)[:200] for m in (graded.get("misconceptions") or [])][:3],
        "provider": "agent",
    }
