"""Phase 2 build planner validation tests."""
import pytest
from app.build_planner import validate_proposal, validate_expansion


def _valid_proposal():
    return {
        "title": "Test build",
        "pitch": "A pitch",
        "runtime": "typescript",
        "inspectorMode": "api_db",
        "architectureMd": "graph TD\n A-->B",
        "mermaidDiagram": "flowchart LR\n A-->B",
        "milestones": [
            {"index": 0, "title": "Core", "stageLabel": "s", "summary": "sum", "concepts": ["c"], "invariants": ["i"], "expanded": True},
            {"index": 1, "title": "More", "stageLabel": "s", "summary": "x", "concepts": ["c"], "invariants": ["i"], "expanded": False},
        ],
        "firstMilestone": {
            "briefWhy": "why",
            "briefPitfall": "pitfall",
            "acceptance": ["a"],
            "files": [{"path": "src/main.ts", "content": "export const x = 1;"}],
            "entryFile": "src/main.ts",
            "testCode": "test('x', () => {});",
        },
        "adrs": [],
    }


def test_validate_proposal_accepts_a_well_formed_proposal():
    out = validate_proposal(_valid_proposal())
    assert out["runtime"] == "typescript"
    assert len(out["milestones"]) == 2
    assert out["firstMilestone"]["entryFile"] == "src/main.ts"


def test_validate_proposal_rejects_unknown_runtime():
    raw = _valid_proposal()
    raw["runtime"] = "cobol"
    with pytest.raises(ValueError):
        validate_proposal(raw)


def test_validate_expansion_accepts_a_milestone_detail():
    detail = {
        "briefWhy": "why",
        "briefPitfall": "pitfall",
        "acceptance": ["a"],
        "files": [{"path": "src/main.ts", "content": "export const x = 1;"}],
        "entryFile": "src/main.ts",
        "testCode": "test('x', () => {});",
    }
    out = validate_expansion({"detail": detail})
    assert out["detail"]["entryFile"] == "src/main.ts"


def test_validate_expansion_rejects_a_missing_detail():
    with pytest.raises(ValueError):
        validate_expansion({})


# ------------------------------------------------------- deeper Phase 2 cases

class _FakeRag:
    """Captures the prompt and returns a canned structured payload."""

    def __init__(self, payload):
        self.payload = payload
        self.prompts: list[str] = []

    def structured_generate(self, prompt, validator=None):
        self.prompts.append(prompt)
        if validator is not None:
            validator(self.payload)
        return self.payload


def _detail(**overrides):
    detail = {
        "briefWhy": "why",
        "briefPitfall": "pitfall",
        "acceptance": ["a"],
        "files": [{"path": "src/main.ts", "content": "export const x = 1;"}],
        "entryFile": "src/main.ts",
        "testCode": "test('x', () => {});",
    }
    detail.update(overrides)
    return detail


def test_validate_expansion_rejects_unsafe_paths_and_bad_entry():
    with pytest.raises(ValueError, match="unsafe file path"):
        validate_expansion(_detail(files=[{"path": "../evil.ts", "content": "x"}], entryFile="../evil.ts"))
    with pytest.raises(ValueError, match="entryFile"):
        validate_expansion(_detail(entryFile="src/other.ts"))
    with pytest.raises(ValueError, match="needs executable tests"):
        validate_expansion(_detail(testCode="  "))


def test_validate_proposal_rejects_empty_arc_and_unknown_inspector():
    raw = _valid_proposal()
    raw["milestones"] = []
    with pytest.raises(ValueError, match="milestones"):
        validate_proposal(raw)
    raw = _valid_proposal()
    raw["inspectorMode"] = "sparkles"
    with pytest.raises(ValueError, match="inspectorMode"):
        validate_proposal(raw)


def test_expand_prompt_conditions_on_adrs_manifest_and_misconceptions():
    from app.build_planner import expand_milestone

    rag = _FakeRag({"detail": _detail()})
    out = expand_milestone(rag, {
        "title": "Dispatch",
        "runtime": "typescript",
        "inspectorMode": "api_db",
        "milestone": {"index": 1, "title": "Matching", "stageLabel": "engine"},
        "adrs": [{"decision": "Assignment", "choice": "Optimistic locking"}],
        "vfsManifest": [{"path": "src/db.ts", "exports": ["createDb"]}],
        "misconceptions": [{"concept": "atomicity", "summary": "thinks check-then-set is atomic"}],
    })
    assert out["detail"]["entryFile"] == "src/main.ts"
    prompt = rag.prompts[0]
    assert "Optimistic locking" in prompt
    assert "src/db.ts" in prompt and "createDb" in prompt
    assert "atomicity" in prompt


def test_propose_prompt_includes_catalog_seed_and_source_ref():
    from app.build_planner import propose_build

    rag = _FakeRag(_valid_proposal())
    propose_build(rag, {
        "prompt": "Build a dispatch backend",
        "goal": "web-dev",
        "awareness": {"learner": {"skillLevel": "beginner", "preferredRuntime": "typescript"}},
        "catalogSeed": {"id": "dispatch-backend", "title": "Dispatch Backend"},
        "sourceRef": {"title": "Matching drivers at scale", "summary": "Geo hashing basics"},
    })
    prompt = rag.prompts[0]
    assert "Dispatch Backend" in prompt
    assert "Geo hashing basics" in prompt
    assert "beginner" in prompt
