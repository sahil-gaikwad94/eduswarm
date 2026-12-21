"""Authored-corpus loader regressions.

The FTS corpus parses the API's TypeScript lesson literals without executing
them. Two shapes used to break it silently:

* aggregator barrels that spread imported lesson maps (the parser cannot
  resolve imports, so spreads are skipped and the nested modules are indexed
  as overrides instead);
* nested override modules (``principal-rewrites/``) that must win over the
  top-level file defining the same topic, matching the app's spread order.
"""
from __future__ import annotations

from pathlib import Path

from app.fts_rag import _load_corpus, parse_lesson_file

REPO = Path(__file__).resolve().parents[2]
LESSONS = REPO / "apps" / "api" / "src" / "lessons"


def test_spread_barrel_parses_and_keeps_literal_entries(tmp_path: Path):
    barrel = tmp_path / "barrel.ts"
    barrel.write_text(
        "import { a } from './a.js';\n"
        "export const lessons: Record<string, TopicLesson> = {\n"
        "  ...a,\n"
        "  'kept': { intro: 'Literal entries still parse.', concepts: [{ title: 'T', body: 'B' }] },\n"
        "  ...(process.env.EXTRA ? a : {}),\n"
        "};\n",
        encoding="utf-8",
    )
    parsed = parse_lesson_file(barrel)
    assert list(parsed) == ["kept"]
    assert parsed["kept"]["intro"] == "Literal entries still parse."


def test_nested_override_modules_win_in_the_authored_corpus():
    source = _load_corpus()
    assert len(source.lessons) > 100, "the authored corpus must not silently empty out"

    rewrite_dir = LESSONS / "principal-rewrites"
    rewrites = sorted(rewrite_dir.glob("*.ts"))
    assert rewrites, "expected the principal rewrite modules to exist"
    checked = 0
    for path in rewrites:
        for topic_id, lesson in parse_lesson_file(path).items():
            assert source.lessons.get(topic_id) == lesson, f"{path.name} did not override {topic_id}"
            checked += 1
    assert checked > 0
