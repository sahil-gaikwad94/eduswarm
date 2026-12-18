"""Chapter blueprint and contract helpers (audit P0/P1).

The authored chapter is the specification. This module converts the authored
``TopicLesson`` record into the same stable section/objective manifest used by
``apps/api/src/authoredPack.ts`` and normalises manifests sent by the API so a
job can be reconstructed from durable artifacts.
"""
from __future__ import annotations

import hashlib
import json
import re
from typing import Any, Iterable

GENERATION_MODES = ("complete_chapter", "quick_revision", "deep_mastery")
READING_LEVELS = ("beginner", "intermediate", "advanced")
LEGACY_DEPTH_TO_MODE = {
    "standard": "complete_chapter",
    "eli5": "quick_revision",
    "deep": "deep_mastery",
}
MODE_TO_LEGACY_DEPTH = {value: key for key, value in LEGACY_DEPTH_TO_MODE.items()}
PROMPT_VERSION = "chapter-pipeline-v2"

_TERM_SPLIT = re.compile(r"[^A-Za-z0-9+#]+")
_TERM_STOP = frozenset(
    "and the for with from into over under about between across through "
    "this that these those your our their its are was were will can may "
    "how why what when where which who whom not all any both each more most".split()
)


def word_count(text: Any) -> int:
    return len(str(text or "").split())


def _clean_title_terms(title: str) -> list[str]:
    terms = [part for part in _TERM_SPLIT.split(str(title or "")) if len(part) > 2]
    useful = [term for term in terms if term.casefold() not in _TERM_STOP]
    return useful[:5] or terms[:5]


def _revision_plan(title: str) -> list[str]:
    return [
        f"Day 0 — read the chapter once and solve the worked examples with the page closed.",
        f"Day 1 — recall the definitions and redo one worked example from memory; check every step against the chapter.",
        f"Day 3 — attempt the exam questions under time, then mark the exact step where a wrong answer first diverged.",
        f"Day 7 — mix {title} with two neighbouring topics and solve a short mixed set.",
        f"Day 21 — revisit only the cheat sheet and one full-length problem; if either feels slow, re-read the matching concept section.",
    ]


def _worked_body(lesson: dict) -> str:
    return "\n\n".join(
        f"### Example {index + 1}: {item.get('title', '')}\n\n{item.get('body', '')}"
        for index, item in enumerate(lesson.get("worked") or [])
        if isinstance(item, dict)
    )


def _exam_body(lesson: dict) -> str:
    return "\n\n".join(
        f"### Question {index + 1}\n\n{item.get('question', '')}\n\n**Full solution.** {item.get('answer', '')}"
        for index, item in enumerate(lesson.get("exam") or [])
        if isinstance(item, dict)
    )


def authored_sections(lesson: dict, title: str) -> list[dict[str, Any]]:
    """Exact stable section inventory matching buildAuthoredPack()."""
    out: list[dict[str, Any]] = []
    concepts = [item for item in (lesson.get("concepts") or []) if isinstance(item, dict)]
    worked = [item for item in (lesson.get("worked") or []) if isinstance(item, dict)]
    exam = [item for item in (lesson.get("exam") or []) if isinstance(item, dict)]
    concept_ids = [f"concept-{index + 1}" for index in range(len(concepts))]

    out.append({
        "id": "intro", "heading": "Definition and scope", "body": str(lesson.get("intro") or ""),
        "kind": "intro", "conceptIds": ["intro"],
        "requiredTerms": [], "components": ["intuition", "definition"],
    })
    prereq = str(lesson.get("prereq") or "").strip()
    if prereq:
        out.append({
            "id": "prerequisite-bridge", "heading": "Prerequisite bridge", "body": prereq,
            "kind": "prereq", "conceptIds": ["prereq"],
            "requiredTerms": [], "components": ["intuition", "definition"],
        })
    out.append({
        "id": "foundations", "heading": "Foundations", "body": str(lesson.get("foundations") or ""),
        "kind": "foundations", "conceptIds": ["foundations"],
        "requiredTerms": [], "components": ["definition", "mechanism"],
    })
    for index, concept in enumerate(concepts):
        out.append({
            "id": f"concept-{index + 1}", "heading": str(concept.get("title") or "Core concept"),
            "body": str(concept.get("body") or ""), "kind": "concept", "conceptIds": [f"concept-{index + 1}"],
            "requiredTerms": _clean_title_terms(str(concept.get("title") or "")),
            "components": ["intuition", "definition", "mechanism", "worked_example"],
        })
    if worked:
        out.append({
            "id": "worked-examples", "heading": "Worked examples", "body": _worked_body(lesson),
            "kind": "worked", "conceptIds": concept_ids,
            "requiredTerms": [str(item.get("title") or "") for item in worked if item.get("title")][:5],
            "components": ["worked_example", "edge_cases"],
        })
    code = lesson.get("code")
    if isinstance(code, dict) and code.get("code"):
        title = str(code.get("title") or "walkthrough").strip()
        out.append({
            "id": "code-walkthrough", "heading": f"Code walkthrough: {title}",
            "body": f"{code.get('explanation', '')}\n\n```{code.get('language', '')}\n{code.get('code', '')}\n```",
            "kind": "code", "conceptIds": ["code"],
            "requiredTerms": _clean_title_terms(title)[:4],
            "components": ["worked_example", "application"],
        })
    diagram = lesson.get("diagram")
    if isinstance(diagram, dict) and diagram.get("mermaid"):
        title = str(diagram.get("title") or "diagram").strip()
        out.append({
            "id": "visual-map", "heading": f"Visual map: {title}",
            "body": f"{diagram.get('caption', '')}\n\n```mermaid\n{diagram.get('mermaid', '')}\n```",
            "kind": "diagram", "conceptIds": ["diagram"],
            "requiredTerms": [], "components": ["intuition", "mechanism"],
        })
    if exam:
        out.append({
            "id": "exam-practice", "heading": "Exam practice with full solutions", "body": _exam_body(lesson),
            "kind": "exam", "conceptIds": concept_ids,
            "requiredTerms": [], "components": ["worked_example", "practice"],
        })
    cheat = [str(line) for line in (lesson.get("cheat") or []) if str(line).strip()]
    if cheat:
        out.append({
            "id": "cheat-sheet", "heading": "Cheat sheet",
            "body": "\n".join(f"- {line}" for line in cheat),
            "kind": "cheat", "conceptIds": ["recap"],
            "requiredTerms": [], "components": ["practice"],
        })
    out.append({
        "id": "recap", "heading": "Recap", "body": str(lesson.get("recap") or ""),
        "kind": "recap", "conceptIds": concept_ids + ["recap"],
        "requiredTerms": [], "components": ["definition", "practice"],
    })
    plan = "\n".join(f"- {line}" for line in _revision_plan(title))
    out.append({
        "id": "revision-schedule", "heading": "Revision schedule", "body": plan,
        "kind": "schedule", "conceptIds": ["revision"],
        "requiredTerms": [], "components": ["practice"],
    })
    return out


def _target_words(source_words: int) -> dict[str, int]:
    ideal = max(source_words, 120)
    return {
        "min": max(40, int(source_words * 0.8)),
        "ideal": ideal,
        "max": int(ideal * 1.35) + 80,
    }


def _make_section_spec(
    topic_id: str,
    topic: dict[str, Any],
    section: dict[str, Any],
    *,
    reading_level: str,
    prerequisites: list[str] | None = None,
    extra_components: list[str] | None = None,
    target: dict[str, int] | None = None,
) -> tuple[dict[str, Any], dict[str, Any]]:
    source_words = word_count(section.get("body"))
    target = dict(target) if isinstance(target, dict) else _target_words(source_words)
    sid = section["id"]
    objective_id = f"{sid}:objective"
    source_label = "revision schedule" if section.get("kind") == "schedule" else section.get("heading", sid)
    components = list(section.get("components") or [])
    for component in extra_components or []:
        if component not in components:
            components.append(component)
    spec = {
        "id": sid,
        "section_id": sid,
        "title": section.get("heading", sid),
        "heading": section.get("heading", sid),
        "objectiveIds": [objective_id],
        "objective_ids": [objective_id],
        "sourceConceptIds": list(section.get("conceptIds") or []),
        "source_concept_ids": list(section.get("conceptIds") or []),
        "intent": f"Teach and explain {source_label} for {topic.get('title', topic_id)} at a {reading_level} reading level without dropping source coverage.",
        "prerequisites": list(prerequisites or []),
        "requiredTerms": list(section.get("requiredTerms") or []),
        "required_terms": list(section.get("requiredTerms") or []),
        "requiredComponents": components,
        "required_components": components,
        "sourceQueries": [
            f"{topic.get('title', topic_id)}: {section.get('heading', sid)}",
            f"{section.get('heading', sid)} {topic.get('description', '')}".strip(),
        ],
        "source_queries": [
            f"{topic.get('title', topic_id)}: {section.get('heading', sid)}",
            f"{section.get('heading', sid)} {topic.get('description', '')}".strip(),
        ],
        "targetWords": target,
        "target_words": target,
        "acceptanceChecks": [
            "Section is present and non-empty",
            f"Explains {source_label} with the required components: {', '.join(components)}",
            f"Meets the declared word floor ({target['min']} words) or records a justified consolidation",
        ],
        "acceptance_checks": [
            "Section is present and non-empty",
            f"Explains {source_label} with the required components: {', '.join(components)}",
            f"Meets the declared word floor ({target['min']} words) or records a justified consolidation",
        ],
    }
    importance = "critical" if section.get("kind") in {"intro", "foundations", "concept", "worked", "recap"} else "core"
    objective = {
        "id": objective_id,
        "statement": f"Learner can explain and apply {source_label} in {topic.get('title', topic_id)}.",
        "importance": importance,
        "sourceConceptIds": list(section.get("conceptIds") or []),
        "source_concept_ids": list(section.get("conceptIds") or []),
    }
    return spec, objective


def build_authored_manifest(
    topic_id: str,
    topic: dict[str, Any],
    lesson: dict | None,
    *,
    mode: str = "complete_chapter",
    reading_level: str = "beginner",
    source_edition_id: str | None = None,
) -> dict[str, Any]:
    source_id = source_edition_id or f"authored:{topic_id}:v1"
    if not isinstance(lesson, dict) or not lesson:
        # Unknown corpus topic (legacy runtime alias): construct a minimal
        # contract from the topic metadata so the pipeline still produces a
        # structured, label-honest synthesis instead of a fixed 6-section cap.
        title = str(topic.get("title") or topic_id)
        description = str(topic.get("description") or title)
        base = [
            {
                "id": "intro", "heading": "Definition and scope", "body": f"{title}: {description}",
                "kind": "intro", "conceptIds": ["intro"], "requiredTerms": [title],
                "components": ["intuition", "definition"],
            },
            {
                "id": "foundations", "heading": "Foundations", "body": description,
                "kind": "foundations", "conceptIds": ["foundations"], "requiredTerms": [],
                "components": ["definition", "mechanism"],
            },
            {
                "id": "worked-examples", "heading": "Worked examples", "body": "",
                "kind": "worked", "conceptIds": ["foundations"], "requiredTerms": [],
                "components": ["worked_example"],
            },
            {
                "id": "exam-practice", "heading": "Exam practice with full solutions", "body": "",
                "kind": "exam", "conceptIds": ["foundations"], "requiredTerms": [],
                "components": ["practice"],
            },
            {
                "id": "recap", "heading": "Recap", "body": "",
                "kind": "recap", "conceptIds": ["recap"], "requiredTerms": [],
                "components": ["definition", "practice"],
            },
        ]
        rendered = base
    else:
        rendered = authored_sections(lesson, str(topic.get("title") or topic_id))

    sections: list[dict[str, Any]] = []
    objectives: list[dict[str, Any]] = []
    seen_objectives: set[str] = set()
    prerequisites = [s["id"] for s in rendered if s.get("kind") == "prereq"]
    for section in rendered:
        spec, objective = _make_section_spec(
            topic_id, topic, section, reading_level=reading_level,
            prerequisites=prerequisites if section.get("kind") != "prereq" else [],
        )
        sections.append(spec)
        if objective["id"] not in seen_objectives:
            seen_objectives.add(objective["id"])
            objectives.append(objective)
    total_words = sum(word_count(section.get("body")) for section in rendered)
    return {
        "topicId": topic_id,
        "topic_id": topic_id,
        "title": str(topic.get("title") or topic_id),
        "sourceEditionId": source_id,
        "source_edition_id": source_id,
        "mode": mode,
        "generationMode": mode,
        "generation_mode": mode,
        "readingLevel": reading_level,
        "reading_level": reading_level,
        "objectives": objectives,
        "sections": sections,
        "excludedScope": ["Unrelated textbook padding outside this authored chapter", "Invented sources or unverified PYQ claims"],
        "excluded_scope": ["Unrelated textbook padding outside this authored chapter", "Invented sources or unverified PYQ claims"],
        "promptVersion": PROMPT_VERSION,
        "prompt_version": PROMPT_VERSION,
        "sourceWordCount": total_words,
        "source_word_count": total_words,
        "source_section_count": len(sections),
        "sourceSectionCount": len(sections),
        "wordFloor": total_words,
        "word_floor": total_words,
        "label": "Complete chapter",
    }


def build_quick_manifest(
    topic_id: str,
    topic: dict[str, Any],
    lesson: dict | None,
    reading_level: str,
) -> dict[str, Any]:
    title = str(topic.get("title") or topic_id)
    concepts = [c for c in ((lesson or {}).get("concepts") or []) if isinstance(c, dict)]
    worked = [w for w in ((lesson or {}).get("worked") or []) if isinstance(w, dict)]
    exam = [e for e in ((lesson or {}).get("exam") or []) if isinstance(e, dict)]
    terms: list[str] = []
    for concept in concepts[:6]:
        for term in _clean_title_terms(str(concept.get("title") or "")):
            if term not in terms:
                terms.append(term)
    sections_src = [
        {
            "id": "quick-overview", "heading": "Quick revision overview",
            "body": str((lesson or {}).get("intro") or topic.get("description") or title),
            "kind": "intro", "conceptIds": ["intro"], "requiredTerms": [],
            "components": ["intuition", "definition"], "target": {"min": 120, "ideal": 170, "max": 230},
        },
        {
            "id": "quick-core-concepts", "heading": "Key concepts and definitions",
            "body": " ".join(str(c.get("body") or "") for c in concepts[:3]),
            "kind": "concept", "conceptIds": [f"concept-{i + 1}" for i in range(len(concepts))],
            "requiredTerms": terms[:4], "components": ["definition", "mechanism"],
            "target": {"min": 180, "ideal": 250, "max": 330},
        },
        {
            "id": "quick-worked-example", "heading": "Worked example refresher",
            "body": " ".join(str(w.get("body") or "") for w in worked[:1]) or str((lesson or {}).get("foundations") or ""),
            "kind": "worked", "conceptIds": ["foundations", "worked-examples"],
            "requiredTerms": [], "components": ["worked_example"],
            "target": {"min": 150, "ideal": 220, "max": 300},
        },
        {
            "id": "quick-exam-traps", "heading": "Exam traps, recap and self-check",
            "body": " ".join(str(e.get("answer") or "") for e in exam[:1]) or str((lesson or {}).get("recap") or ""),
            "kind": "recap", "conceptIds": ["recap"], "requiredTerms": [], "components": ["practice"],
            "target": {"min": 150, "ideal": 210, "max": 290},
        },
    ]
    sections: list[dict[str, Any]] = []
    objectives: list[dict[str, Any]] = []
    for src in sections_src:
        spec, objective = _make_section_spec(
            topic_id, topic, src, reading_level=reading_level,
            extra_components=["intuition"] if src["id"] == "quick-overview" else None,
            target=src["target"],
        )
        spec["explanationPattern"] = "revision_summary"
        sections.append(spec)
        objective["importance"] = "core"
        objectives.append(objective)
    source_id = f"authored:{topic_id}:v1"
    return {
        "topicId": topic_id, "topic_id": topic_id, "title": title,
        "sourceEditionId": source_id, "source_edition_id": source_id,
        "mode": "quick_revision", "generationMode": "quick_revision", "generation_mode": "quick_revision",
        "readingLevel": reading_level, "reading_level": reading_level,
        "objectives": objectives, "sections": sections,
        "excludedScope": ["Full chapter coverage is intentionally replaced by an explicitly labelled revision summary"],
        "excluded_scope": ["Full chapter coverage is intentionally replaced by an explicitly labelled revision summary"],
        "promptVersion": PROMPT_VERSION, "prompt_version": PROMPT_VERSION,
        "sourceWordCount": 0, "source_word_count": 0,
        "source_section_count": len(sections), "sourceSectionCount": len(sections),
        "wordFloor": 600, "word_floor": 600, "wordCeiling": 1000, "word_ceiling": 1000,
        "label": "Quick revision summary — not a complete chapter",
        "summary": True,
    }


def _normalise_section(raw: dict[str, Any], topic_id: str, topic: dict[str, Any]) -> tuple[dict[str, Any], dict[str, Any] | None]:
    if not isinstance(raw, dict):
        return raw, None
    sid = str(raw.get("id") or raw.get("section_id") or raw.get("sectionId") or "").strip()
    title = str(raw.get("title") or raw.get("heading") or sid).strip()
    if not sid:
        sid = re.sub(r"[^a-z0-9]+", "-", title.casefold()).strip("-")[:80] or "section"
    spec = dict(raw)
    spec["id"] = sid
    spec["section_id"] = sid
    spec["title"] = title
    spec["heading"] = title
    spec["intent"] = str(raw.get("intent") or raw.get("description") or f"Teach {title} in {topic.get('title', topic_id)}")
    obj_ids = raw.get("objectiveIds") or raw.get("objective_ids")
    if not isinstance(obj_ids, list) or not obj_ids:
        obj_ids = [f"{sid}:objective"]
    spec["objectiveIds"] = [str(value) for value in obj_ids]
    spec["objective_ids"] = list(spec["objectiveIds"])
    for camel, snake in (
        ("sourceConceptIds", "source_concept_ids"),
        ("prerequisites", "prerequisites"),
        ("requiredTerms", "required_terms"),
        ("requiredComponents", "required_components"),
        ("sourceQueries", "source_queries"),
        ("acceptanceChecks", "acceptance_checks"),
    ):
        value = raw.get(camel) if camel in raw else raw.get(snake)
        spec[camel] = list(value) if isinstance(value, list) else []
        spec[snake] = list(spec[camel])
    target = raw.get("targetWords") or raw.get("target_words")
    if not isinstance(target, dict):
        target = {}
    ideal = target.get("ideal")
    if not isinstance(ideal, (int, float)):
        ideal = target.get("max") if isinstance(target.get("max"), (int, float)) else 200
    ideal = max(40, int(ideal))
    target_min = target.get("min") if isinstance(target.get("min"), (int, float)) else max(30, int(ideal * 0.75))
    target_max = target.get("max") if isinstance(target.get("max"), (int, float)) else int(ideal * 1.35) + 80
    target = {"min": max(20, int(target_min)), "ideal": ideal, "max": max(ideal, int(target_max))}
    spec["targetWords"] = target
    spec["target_words"] = dict(target)
    objectives: list[dict[str, Any]] | None = None
    if spec["objectiveIds"]:
        objectives = [
            {
                "id": oid,
                "statement": f"Learner can explain and apply {title}.",
                "importance": "critical" if raw.get("importance") == "critical" else "core",
                "sourceConceptIds": list(spec["sourceConceptIds"]),
            }
            for oid in spec["objectiveIds"]
        ]
    return spec, objectives[0] if objectives else None


def normalize_manifest(
    topic_id: str,
    topic: dict[str, Any],
    lesson: dict | None,
    *,
    mode: str,
    reading_level: str,
    incoming: dict[str, Any] | None = None,
    source_edition_id: str | None = None,
) -> dict[str, Any]:
    """Resolve the chapter blueprint from incoming API manifest or corpus."""
    if mode not in GENERATION_MODES:
        raise ValueError(f"unsupported generation mode: {mode}")
    if reading_level not in READING_LEVELS:
        raise ValueError(f"unsupported reading level: {reading_level}")
    incoming = incoming if isinstance(incoming, dict) and incoming else None
    incoming_mode = None
    if incoming:
        incoming_mode = incoming.get("mode") or incoming.get("generationMode") or incoming.get("generation_mode")
    source_id = (
        source_edition_id
        or (incoming or {}).get("sourceEditionId")
        or (incoming or {}).get("source_edition_id")
        or f"authored:{topic_id}:v1"
    )

    if mode == "quick_revision":
        # A deliberately short revision summary, never a complete-chapter
        # expansion. Preserve an explicit quick manifest if the caller gave one.
        if incoming and incoming_mode == "quick_revision" and isinstance(incoming.get("sections"), list) and 1 <= len(incoming["sections"]) <= 6:
            manifest = _normalize_existing(topic_id, topic, lesson, incoming, mode, reading_level, source_id)
        else:
            manifest = build_quick_manifest(topic_id, topic, lesson, reading_level)
        return manifest

    if incoming and isinstance(incoming.get("sections"), list) and incoming.get("sections"):
        manifest = _normalize_existing(topic_id, topic, lesson, incoming, mode, reading_level, source_id)
    else:
        manifest = build_authored_manifest(
            topic_id, topic, lesson, mode=mode, reading_level=reading_level, source_edition_id=source_id,
        )

    if mode == "deep_mastery":
        manifest = extend_for_deep_mastery(manifest, topic_id, topic, reading_level)
    return manifest


def _normalize_existing(
    topic_id: str,
    topic: dict[str, Any],
    lesson: dict | None,
    incoming: dict[str, Any],
    mode: str,
    reading_level: str,
    source_id: str,
) -> dict[str, Any]:
    sections: list[dict[str, Any]] = []
    objectives: list[dict[str, Any]] = []
    seen_objectives: set[str] = set()
    for raw in incoming.get("sections") or []:
        spec, objective = _normalise_section(raw, topic_id, topic)
        if not isinstance(spec, dict):
            continue
        sections.append(spec)
        for value in spec["objectiveIds"]:
            if value in seen_objectives:
                continue
            seen_objectives.add(value)
            obj = None
            if objective and objective["id"] == value:
                obj = objective
            for candidate in incoming.get("objectives") or []:
                if isinstance(candidate, dict) and str(candidate.get("id")) == value:
                    obj = dict(candidate)
                    break
            if obj is None:
                obj = {
                    "id": value,
                    "statement": f"Learner can explain and apply {spec['title']}.",
                    "importance": "core",
                    "sourceConceptIds": list(spec["sourceConceptIds"]),
                }
            obj.setdefault("importance", "core")
            obj.setdefault("sourceConceptIds", list(spec["sourceConceptIds"]))
            obj.setdefault("source_concept_ids", list(obj["sourceConceptIds"]))
            objectives.append(obj)
    # Include extra incoming objectives that are not attached to a section so
    # the coverage gate can still require them.
    for candidate in incoming.get("objectives") or []:
        if not isinstance(candidate, dict):
            continue
        oid = str(candidate.get("id") or "").strip()
        if oid and oid not in seen_objectives:
            seen_objectives.add(oid)
            obj = dict(candidate)
            obj["id"] = oid
            obj["statement"] = str(obj.get("statement") or f"Learner can explain {oid}.")
            obj.setdefault("importance", "core")
            obj.setdefault("sourceConceptIds", [])
            objectives.append(obj)

    source_words = incoming.get("sourceWordCount") or incoming.get("source_word_count")
    if not isinstance(source_words, (int, float)):
        if lesson:
            source_words = sum(word_count(s.get("body")) for s in authored_sections(lesson, str(topic.get("title") or topic_id)))
        else:
            source_words = sum(int((s.get("targetWords") or {}).get("ideal") or 0) for s in sections)
    source_words = max(0, int(source_words))
    floor = incoming.get("wordFloor") or incoming.get("word_floor")
    floor = int(floor) if isinstance(floor, (int, float)) else source_words
    manifest = dict(incoming)
    manifest.update({
        "topicId": topic_id, "topic_id": topic_id,
        "title": str(incoming.get("title") or topic.get("title") or topic_id),
        "sourceEditionId": source_id, "source_edition_id": source_id,
        "mode": mode, "generationMode": mode, "generation_mode": mode,
        "readingLevel": reading_level, "reading_level": reading_level,
        "objectives": objectives,
        "sections": sections,
        "excludedScope": list(incoming.get("excludedScope") or incoming.get("excluded_scope") or []),
        "excluded_scope": list(incoming.get("excludedScope") or incoming.get("excluded_scope") or []),
        "promptVersion": PROMPT_VERSION, "prompt_version": PROMPT_VERSION,
        "sourceWordCount": source_words, "source_word_count": source_words,
        "source_section_count": len(sections), "sourceSectionCount": len(sections),
        "wordFloor": floor, "word_floor": floor,
    })
    if mode == "quick_revision":
        manifest.setdefault("wordFloor", 600)
        manifest["word_floor"] = manifest.get("wordFloor")
        manifest.setdefault("label", "Quick revision summary — not a complete chapter")
        manifest["summary"] = True
    return manifest


def extend_for_deep_mastery(
    manifest: dict[str, Any], topic_id: str, topic: dict[str, Any], reading_level: str
) -> dict[str, Any]:
    manifest = dict(manifest)
    sections = list(manifest.get("sections") or [])
    existing_ids = {str(s.get("id")) for s in sections if isinstance(s, dict)}
    title = str(topic.get("title") or topic_id)
    extras = [
        {
            "id": "deep-edge-cases-counterexamples", "heading": "Counterexamples and edge cases",
            "body": "", "kind": "concept", "conceptIds": ["foundations", "recap"],
            "requiredTerms": [], "components": ["edge_cases", "worked_example", "intuition"],
            "intent": f"Challenge assumptions in {title} with counterexamples and edge cases at an advanced level.",
            "target": {"min": 150, "ideal": 210, "max": 280},
        },
        {
            "id": "deep-derivations-applications", "heading": "Derivations and production applications",
            "body": "", "kind": "concept", "conceptIds": ["foundations"],
            "requiredTerms": [], "components": ["derivation", "application", "mechanism"],
            "intent": f"Derive key results in {title} step by step and apply them in engineering practice.",
            "target": {"min": 150, "ideal": 220, "max": 290},
        },
        {
            "id": "deep-transfer-problems", "heading": "Advanced transfer problems",
            "body": "", "kind": "worked", "conceptIds": ["recap"],
            "requiredTerms": [], "components": ["worked_example", "practice"],
            "intent": f"Solve advanced transfer problems for {title} with full reasoning and checked results.",
            "target": {"min": 130, "ideal": 190, "max": 260},
        },
    ]
    objectives = list(manifest.get("objectives") or [])
    existing_objectives = {str(o.get("id")) for o in objectives if isinstance(o, dict)}
    source_words = int(manifest.get("sourceWordCount") or manifest.get("source_word_count") or 0)
    floor = manifest.get("wordFloor") or manifest.get("word_floor")
    if not isinstance(floor, (int, float)) or floor <= source_words:
        floor = max(source_words, int(round(source_words * 1.15)))
    floor = int(floor)
    pending = [extra for extra in extras if extra["id"] not in existing_ids]
    base_ideal = sum(int((s.get("targetWords") or {}).get("ideal") or 0) for s in sections if isinstance(s, dict))
    planned_extra = sum(int(extra["target"]["ideal"]) for extra in pending)
    if pending and base_ideal + planned_extra < floor:
        deficit = floor - base_ideal - planned_extra
        share = deficit // len(pending)
        remainder = deficit - share * len(pending)
        for offset, extra in enumerate(pending):
            extra["target"] = dict(extra["target"])
            bump = share + (1 if offset < remainder else 0)
            extra["target"]["ideal"] += bump
            extra["target"]["min"] = max(40, int(extra["target"]["ideal"] * 0.8))
            extra["target"]["max"] = int(extra["target"]["ideal"] * 1.35) + 80
    for extra in pending:
        spec, objective = _make_section_spec(
            topic_id, topic, extra, reading_level=reading_level,
            prerequisites=[s["id"] for s in sections if s.get("kind") == "worked"],
            target=extra["target"],
        )
        spec["intent"] = extra["intent"]
        spec["requiredComponents"] = spec["required_components"] = list(extra["components"])
        sections.append(spec)
        existing_ids.add(extra["id"])
        if objective["id"] not in existing_objectives:
            objective["importance"] = "extension"
            objective["statement"] = f"Learner can extend {title} through {extra['heading']}."
            objectives.append(objective)
            existing_objectives.add(objective["id"])
    manifest.update({
        "sections": sections,
        "objectives": objectives,
        "source_section_count": len(sections), "sourceSectionCount": len(sections),
        "wordFloor": int(floor), "word_floor": int(floor),
        "wordBudget": int(round(max(source_words * 1.2, floor))), "word_budget": int(round(max(source_words * 1.2, floor))),
        "label": "Deep mastery edition — complete chapter plus advanced layers",
    })
    return manifest


def batched(items: list[Any], max_size: int = 3) -> list[list[Any]]:
    """Split into bounded batches of 2-4 (avoid a trailing singleton)."""
    if not items:
        return []
    max_size = max(2, min(4, max_size))
    groups: list[list[Any]] = []
    index = 0
    while index < len(items):
        remaining = len(items) - index
        take = min(max_size, remaining)
        if remaining - take == 1 and take > 1:
            take -= 1
        groups.append(items[index:index + take])
        index += take
    return groups


def stable_hash(value: Any) -> str:
    if isinstance(value, str):
        raw = value.encode("utf-8")
    else:
        raw = json.dumps(value, sort_keys=True, ensure_ascii=False, default=str).encode("utf-8")
    return hashlib.sha256(raw).hexdigest()


def manifest_hash(manifest: dict[str, Any]) -> str:
    """Stable hash over the contract fields, accepting camelCase or snake_case."""
    aliases = {
        "topicId": ("topicId", "topic_id"),
        "mode": ("mode", "generationMode", "generation_mode"),
        "readingLevel": ("readingLevel", "reading_level"),
        "sourceEditionId": ("sourceEditionId", "source_edition_id"),
        "sections": ("sections",),
        "objectives": ("objectives",),
    }
    resolved: dict[str, Any] = {}
    for key, names in aliases.items():
        for name in names:
            value = manifest.get(name)
            if value not in (None, "", []):
                resolved[key] = value
                break
    return stable_hash(resolved)


_REDACT_KEY = re.compile(r"(api[_-]?key|token|secret|password|authorization|cookie|credential)", re.I)
_REDACT_PATTERNS = (
    re.compile(r"sk-[A-Za-z0-9_-]{8,}"),
    re.compile(r"(?i)bearer\s+[A-Za-z0-9._~+/=-]{8,}"),
    re.compile(r"(?i)(api[_-]?key|secret|token|password)\s*[:=]\s*[^\s,;]+"),
)


def redact_text(text: Any, limit: int = 500) -> str:
    value = str(text or "")
    for pattern in _REDACT_PATTERNS:
        value = pattern.sub("[redacted]", value)
    return value[:limit]


def redact_value(value: Any, depth: int = 0) -> Any:
    if depth > 6:
        return "[truncated]"
    if isinstance(value, dict):
        out: dict[str, Any] = {}
        for key, item in value.items():
            key_text = str(key)
            if _REDACT_KEY.search(key_text):
                out[key_text] = "[redacted]"
            else:
                out[key_text] = redact_value(item, depth + 1)
        return out
    if isinstance(value, (list, tuple)):
        return [redact_value(item, depth + 1) for item in value[:80]]
    if isinstance(value, str):
        return redact_text(value, 2000)
    if isinstance(value, (int, float, bool)) or value is None:
        return value
    return redact_text(value, 500)




def normalize_practice_item(item: dict[str, Any]) -> dict[str, Any]:
    """Normalise provenance; never invent a current year for generated work."""
    out = dict(item)
    if out.get("sourceType") == "verified_pyq":
        # Explicit claim is left intact; review_practice_provenance rejects it
        # if paper/year/question provenance is incomplete.
        return out
    out.pop("year", None)
    out["sourceType"] = "generated_practice"
    if not str(out.get("label") or "").strip():
        out["label"] = "AI-generated practice — not a verified PYQ"
    if not str(out.get("difficulty") or "").strip():
        out["difficulty"] = "medium"
    out["label"] = str(out.get("label") or "").strip() or "AI-generated practice — not a verified PYQ"
    if out["label"].strip().lower() == "verified pyq":
        out["label"] = "AI-generated practice — not a verified PYQ"
    return out
