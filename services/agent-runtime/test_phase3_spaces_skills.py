"""Phase 3: spaces engine (null-origin wrapping) + skills distillation/matching."""
import pytest

from app.spaces_engine import (
    validate_space,
    validate_simulator_code,
    wrap_simulator_document,
    generate_space,
)
from app.skills_engine import distill_skill, distill_skill_deterministic, match_skills


def test_wrap_document_has_strict_csp_and_no_same_origin():
    doc = wrap_simulator_document({"html": "<button id=b>Go</button>", "css": "body{color:red}", "js": "1+1"})
    assert "default-src 'none'" in doc
    assert "eduswarm:theme" in doc
    assert "allow-same-origin" not in doc


def test_validate_simulator_rejects_external_resources_and_oversize():
    with pytest.raises(ValueError, match="external"):
        validate_simulator_code({"html": "<script src='https://evil.test/x.js'></script>", "css": "", "js": ""})
    with pytest.raises(ValueError, match="too large"):
        validate_simulator_code({"html": "x" * 60_001, "css": "", "js": ""})


def test_validate_space_widget_board_and_simulator():
    board = validate_space({"title": "My Board", "kind": "widget_board", "widgetBlocks": [{"kind": "tcp", "title": "TCP"}]})
    assert board["kind"] == "widget_board"
    assert board["widgetBlocks"][0]["kind"] == "tcp"
    sim = validate_space({"title": "Sim", "kind": "live_simulator", "simulatorCode": {"html": "<p>x</p>", "css": "", "js": ""}})
    assert sim["simulatorCode"]["version"] == 1
    with pytest.raises(ValueError):
        validate_space({"title": "Bad Kind", "kind": "hologram"})


def test_generate_space_deterministic_floor_without_rag():
    out = generate_space(None, {"prompt": "help me visualise TCP", "title": "TCP Space", "widgetKinds": ["tcp"]})
    assert out["title"] == "TCP Space"
    assert out["kind"] == "widget_board"


def test_distill_deterministic_extracts_tools_and_name():
    transcript = "# Debug a race condition\nUse run_in_browser_sandbox to reproduce, then run_workspace_tests to verify.\n" * 3
    skill = distill_skill_deterministic(transcript)
    assert skill["name"] == "Debug a race condition"
    assert "run_in_browser_sandbox" in skill["requiredTools"]
    assert "verify" in skill["verificationRule"].lower()


def test_distill_uses_structured_generate_when_available():
    class FakeRag:
        def structured_generate(self, prompt, validator=None):
            payload = {
                "name": "Trace failing tests",
                "triggerPattern": "failing tests trace debug",
                "stepsMarkdown": "1. run tests\n2. read trace",
                "requiredTools": ["run_workspace_tests"],
                "verificationRule": "All workspace tests pass.",
                "public": False,
            }
            if validator is not None:
                validator(payload)
            return payload

    skill = distill_skill(FakeRag(), "some long enough transcript about tracing failing tests in the workspace")
    assert skill["name"] == "Trace failing tests"
    assert skill["requiredTools"] == ["run_workspace_tests"]


def test_match_skills_keyword_overlap():
    skills = [
        {"name": "Trace failing tests", "triggerPattern": "failing tests trace debug"},
        {"name": "Cook pasta", "triggerPattern": "italian cooking recipe"},
    ]
    hits = match_skills("my tests keep failing, help me debug the trace", skills)
    assert len(hits) == 1
    assert hits[0]["name"] == "Trace failing tests"
    assert match_skills("", skills) == []
