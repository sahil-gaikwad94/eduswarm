"""Craft Part 3 runtime tests: self-verifying LangGraph build compiler.

No network: model calls are monkeypatched. The deterministic gate (sentinels +
syntax/AST) and the public endpoints (compile SSE, repair, hint) are covered.
"""
from __future__ import annotations

import json
import re

import pytest
from fastapi.testclient import TestClient

from app import build_compiler as bc
from app.main import app
from app.rag import OpenRouterRag

client = TestClient(app)

ARCHITECT_REPLY = {
    "title": "Tiny ring buffer",
    "subtitle": "Four commits from skeleton to bounded queue",
    "difficulty": "intermediate",
    "estimated_mins": 45,
    "concept_tags": ["Ring Buffer", "data-structures", "typescript"],
    "commits": [
        {
            "title": "Allocate the ring",
            "mental_model": "A fixed array plus a head pointer.",
            "production_reality": "Unvalidated capacity breaks modulo math.",
            "contract_spec": "Ring(capacity) validates capacity >= 1; push returns a boolean.",
            "focus_file": "src/ring.js",
            "diagram_svg": '<svg viewBox="0 0 10 10"><rect width="10" height="10"></rect></svg>',
        },
        {
            "title": "Read and peek",
            "mental_model": "Reading must not reorder items.",
            "production_reality": "Empty reads should return undefined, not throw.",
            "contract_spec": "peek() and pop() return the oldest item without corrupting head.",
            "focus_file": "src/ring.js",
            "diagram_svg": "",
        },
        {
            "title": "Grow the ring",
            "mental_model": "Growth copies items in logical order.",
            "production_reality": "Naive copy wraps items out of order.",
            "contract_spec": "resize(n) copies items oldest-first and preserves size.",
            "focus_file": "src/ring.js",
            "diagram_svg": "",
        },
        {
            "title": "Drain and snapshot",
            "mental_model": "Snapshots are copies; drain empties the ring.",
            "production_reality": "Returning the live array leaks the internal buffer.",
            "contract_spec": "snapshot() returns {capacity, items}; drain() returns items and clears the ring.",
            "focus_file": "src/ring.js",
            "diagram_svg": "",
        },
    ],
}

VALID_REFERENCE = """// Ring buffer focus file
class Ring {
  // <EDUSWARM_FOCUS_START>
  constructor(capacity = 4) {
    this.capacity = Math.max(1, Number(capacity) || 1);
    this.items = [];
  }
  // <EDUSWARM_FOCUS_END>
}
"""
VALID_SEED = """// Ring buffer focus file
class Ring {
  // <EDUSWARM_FOCUS_START>
  // TODO: implement Ring
  // <EDUSWARM_FOCUS_END>
}
"""
BROKEN_REFERENCE = """// Ring buffer focus file (broken on purpose)
class Ring {
  // <EDUSWARM_FOCUS_START>
  constructor(capacity = 4) {
    this.capacity = capacity;
    this.items = [;
  }
  // <EDUSWARM_FOCUS_END>
}
"""
VALID_TESTS = """test('ring constructs', () => {
  const ring = new Ring(2);
  assertEqual(ring.capacity, 2);
});
"""
CHAOS_TESTS = """test('chaos: capacity floors at one', () => {
  assertEqual(new Ring(0).capacity, 1);
});
"""


def scaffold_reply(starter: bool = False) -> dict:
    reply = {
        "seed_code": VALID_SEED,
        "reference_solution": VALID_REFERENCE,
        "test_code": VALID_TESTS,
        "chaos_test_code": CHAOS_TESTS,
    }
    if starter:
        reply["starter_files"] = [
            {"path": "README.md", "content": "# Ring buffer", "locked": True},
            {"path": "src/ring.js", "content": "// duplicate focus file is dropped", "locked": True},
        ]
    return reply


def fake_generate_factory(counter: dict | None = None):
    counter = counter if counter is not None else {}

    def fake(prompt: str, validator=None, long: bool = False):
        if "principal build architect" in prompt:
            counter["architect"] = counter.get("architect", 0) + 1
            reply = json.loads(json.dumps(ARCHITECT_REPLY))
        else:
            counter["scaffold"] = counter.get("scaffold", 0) + 1
            if "PRIOR VERIFICATION FAILURES" in prompt:
                counter["repair_prompt"] = counter.get("repair_prompt", 0) + 1
            reply = scaffold_reply(starter="Commit 1 of 4" in prompt)
        if validator is not None:
            validator(reply)
        return reply

    return fake


def blueprint_payload() -> dict:
    commits = []
    for index, entry in enumerate(ARCHITECT_REPLY["commits"]):
        commits.append(
            {
                "index": index,
                "hash": bc.commit_hash("webworker_js", "Tiny ring buffer", index, entry["title"], entry["contract_spec"]),
                "title": entry["title"],
                "mentalModel": entry["mental_model"],
                "diagramSvg": entry["diagram_svg"],
                "productionReality": entry["production_reality"],
                "contractSpec": entry["contract_spec"],
                "focusFile": "src/ring.js",
                "seedCode": VALID_SEED,
                "testCode": VALID_TESTS,
                "chaosTestCode": CHAOS_TESTS,
                "referenceSolution": VALID_REFERENCE,
            }
        )
    return {
        "title": "Tiny ring buffer",
        "subtitle": "Four commits",
        "track": "read_practical",
        "runtime": "webworker_js",
        "language": "javascript",
        "difficulty": "intermediate",
        "estimatedMins": 45,
        "conceptTags": ["ring-buffer"],
        "sourceCardId": None,
        "verificationStatus": "failed",
        "verificationErrors": ["Commit 0 test failed: expected 2, got 3"],
        "repairAttempts": 0,
        "starterFiles": [],
        "commits": commits,
        "generatedBy": "runtime",
        "sourceContext": "A ring buffer article.",
    }


def sse_events(raw: str) -> list[tuple[str, dict]]:
    events: list[tuple[str, dict]] = []
    for block in raw.replace("\r\n", "\n").split("\n\n"):
        event = None
        data_lines = []
        for line in block.split("\n"):
            if line.startswith("event:"):
                event = line[6:].strip()
            elif line.startswith("data:"):
                data_lines.append(line[5:].strip())
        if event and data_lines:
            events.append((event, json.loads("\n".join(data_lines))))
    return events


# ------------------------------------------------------------ deterministic gate


def test_syntax_gate_checks_python_js_and_sql_without_executing():
    assert bc.syntax_error_for("def ok():\n    return 1\n", "pyodide") is None
    py_error = bc.syntax_error_for("def broken(:\n    pass\n", "pyodide")
    assert py_error and "Python syntax error" in py_error
    # ast.parse must never execute top-level side effects.
    dangerous = "import os\nos.environ['EDUSWARM_GATE_EXECUTED'] = '1'\n"
    assert bc.syntax_error_for(dangerous, "pyodide") is None
    import os

    assert "EDUSWARM_GATE_EXECUTED" not in os.environ

    assert bc.syntax_error_for("function ok() { return 1; }", "webworker_js") is None
    js_error = bc.syntax_error_for("function broken() { return [1, 2; }", "webworker_js")
    assert js_error and "unbalanced" in js_error
    assert bc.syntax_error_for("CREATE TABLE t (id INTEGER);", "sqljs") is None
    sql_error = bc.syntax_error_for("CREATE TABLE t (id INTEGER;", "sqljs")
    assert sql_error and "unclosed" in sql_error
    assert bc.syntax_error_for("", "webworker_js") is not None


def test_sentinels_and_svg_sanitizer():
    code = "// pre\n// <EDUSWARM_FOCUS_START>\nconst x = 1;\n// <EDUSWARM_FOCUS_END>\n// post"
    zone = bc.split_focus_zone(code)
    assert zone is not None and zone[0] < zone[1]
    stripped = bc.strip_sentinels(code)
    assert "<EDUSWARM_FOCUS_START>" not in stripped
    assert "const x = 1;" in stripped and "// pre" in stripped and "// post" in stripped
    assert bc.split_focus_zone("const x = 1;") is None

    dirty = (
        '<svg viewBox="0 0 10 10" onload="alert(1)">'
        '<script>alert(1)</script>'
        '<a xlink:href="javascript:alert(1)"><rect width="4" height="4"/></a>'
        '<a href="#safe"><rect width="2" height="2"/></a>'
        '<use href="#removed"/><foreignObject><div>x</div></foreignObject>'
        "</svg>"
    )
    clean = bc._sanitize_svg(dirty)
    assert "<script" not in clean.lower()
    assert "onload" not in clean.lower()
    assert "foreignObject" not in clean
    assert "javascript:" not in clean.lower()
    assert "<use" not in clean
    assert 'href="#safe"' in clean
    assert bc._sanitize_svg("<div>not svg</div>") == ""


def test_runtime_normalization_and_commit_hash_are_stable():
    assert bc.normalize_runtime("TypeScript") == "webworker_js"
    assert bc.normalize_runtime("python") == "pyodide"
    assert bc.normalize_runtime("sqlite") == "sqljs"
    assert bc.normalize_runtime("unknown-runtime") == "webworker_js"
    assert bc.language_for_runtime("pyodide") == "python"
    first = bc.commit_hash("webworker_js", "Tiny", 0, "Allocate", "contract")
    second = bc.commit_hash("webworker_js", "Tiny", 0, "Allocate", "contract")
    assert first == second and re.fullmatch(r"[0-9a-f]{7}", first)


# -------------------------------------------------------------- LangGraph compile


def test_compile_blueprint_runs_architect_scaffold_verify_graph():
    counter: dict = {}
    events: list[dict] = []
    blueprint = bc.compile_blueprint(
        {
            "title": "Tiny ring buffer",
            "source_context": "An article about ring buffers and bounded queues.",
            "runtime": "js",
            "track": "read_practical",
        },
        generate=fake_generate_factory(counter),
        on_event=events.append,
    )
    assert counter == {"architect": 1, "scaffold": 4}
    assert blueprint["title"] == "Tiny ring buffer"
    assert blueprint["runtime"] == "webworker_js"
    assert blueprint["language"] == "javascript"
    assert blueprint["verificationStatus"] == "pending_client_verify"
    assert blueprint["verificationErrors"] == []
    assert blueprint["repairAttempts"] == 0
    assert blueprint["generatedBy"] == "runtime"
    assert len(blueprint["commits"]) == 4
    assert [commit["index"] for commit in blueprint["commits"]] == [0, 1, 2, 3]
    assert all(commit["hash"] for commit in blueprint["commits"])
    assert all("<EDUSWARM_FOCUS_START>" in commit["referenceSolution"] for commit in blueprint["commits"])
    assert all("<EDUSWARM_FOCUS_START>" in commit["seedCode"] for commit in blueprint["commits"])
    assert blueprint["conceptTags"] == ["ring-buffer", "data-structures", "typescript"]
    assert [entry["path"] for entry in blueprint["starterFiles"]] == ["README.md"]
    stages = [event.get("stage") for event in events if event.get("type") == "status"]
    assert "architect" in stages and "scaffold" in stages and "verify" in stages


def test_verify_gate_repairs_a_syntax_broken_scaffold_then_passes():
    calls = {"architect": 0, "scaffold": 0, "repair_prompts": 0}

    def generate(prompt: str, validator=None, long: bool = False):
        if "principal build architect" in prompt:
            calls["architect"] += 1
            reply = json.loads(json.dumps(ARCHITECT_REPLY))
        else:
            calls["scaffold"] += 1
            if "PRIOR VERIFICATION FAILURES" in prompt:
                calls["repair_prompts"] += 1
                reply = scaffold_reply()
            else:
                reply = scaffold_reply()
                reply["reference_solution"] = BROKEN_REFERENCE
        if validator is not None:
            validator(reply)
        return reply

    blueprint = bc.compile_blueprint(
        {"title": "Tiny ring buffer", "source_context": "Ring buffers.", "runtime": "webworker_js"},
        generate=generate,
    )
    assert calls["architect"] == 1
    assert calls["repair_prompts"] >= 1
    assert blueprint["repairAttempts"] == 1
    assert blueprint["verificationStatus"] == "pending_client_verify"
    assert blueprint["verificationErrors"] == []


def test_verify_gate_stops_after_two_failed_attempts():
    calls = {"scaffold": 0}

    def generate(prompt: str, validator=None, long: bool = False):
        if "principal build architect" in prompt:
            reply = json.loads(json.dumps(ARCHITECT_REPLY))
        else:
            calls["scaffold"] += 1
            reply = scaffold_reply()
            reply["reference_solution"] = BROKEN_REFERENCE
        if validator is not None:
            validator(reply)
        return reply

    blueprint = bc.compile_blueprint(
        {"title": "Tiny ring buffer", "source_context": "Ring buffers.", "runtime": "webworker_js"},
        generate=generate,
    )
    assert calls["scaffold"] == 8  # 4 commits x 2 scaffold passes
    assert blueprint["repairAttempts"] == 2
    assert blueprint["verificationStatus"] == "failed"
    assert blueprint["verificationErrors"]
    assert all("Commit" in error for error in blueprint["verificationErrors"])


def test_missing_or_broken_sentinels_are_rejected_by_the_gate():
    commits = [
        {
            "index": commit["index"],
            "focus_file": commit["focusFile"],
            "reference_solution": commit["referenceSolution"],
            "seed_code": commit["seedCode"],
            "test_code": commit["testCode"],
            "chaos_test_code": commit["chaosTestCode"],
        }
        for commit in blueprint_payload()["commits"]
    ]
    commits[0]["reference_solution"] = "class Ring {}\n"
    commits[1]["seed_code"] = "class Ring {}\n"
    errors = bc.validate_blueprint(commits, "webworker_js")
    assert any("missing focus sentinels in reference_solution" in error for error in errors)
    assert any("missing focus sentinels in seed_code" in error for error in errors)


def test_architect_reply_with_fewer_than_four_commits_raises():
    def generate(prompt: str, validator=None, long: bool = False):
        reply = json.loads(json.dumps(ARCHITECT_REPLY))
        reply["commits"] = reply["commits"][:2]
        with pytest.raises(ValueError):
            if validator is not None:
                validator(reply)
        raise ValueError("a build blueprint needs at least 4 usable commits")

    with pytest.raises(ValueError, match="at least 4"):
        bc.compile_blueprint({"title": "Tiny", "source_context": "Ring."}, generate=generate)


# -------------------------------------------------------------------- repair


def test_repair_blueprint_consumes_failure_trace_and_flags_limit():
    seen_prompts: list[str] = []

    def generate(prompt: str, validator=None, long: bool = False):
        seen_prompts.append(prompt)
        reply = scaffold_reply()
        if validator is not None:
            validator(reply)
        return reply

    blueprint = blueprint_payload()
    repaired = bc.repair_blueprint(
        blueprint,
        [{"commitIndex": 2, "testName": "grow keeps order", "error": "expected [1,2,3], got [2,3,1]"}],
        generate=generate,
    )
    assert repaired["verificationStatus"] == "pending_client_verify"
    assert repaired["repairAttempts"] >= 1
    assert not repaired.get("repairLimitReached")
    joined = "\n".join(seen_prompts)
    assert "Commit 2 · grow keeps order: expected [1,2,3], got [2,3,1]" in joined
    # Repair starts at scaffold (no architect call) and runs once per commit.
    assert len(seen_prompts) == 4
    assert all("build scaffolder" in prompt for prompt in seen_prompts)

    blueprint["repairAttempts"] = 2
    limited = bc.repair_blueprint(blueprint, ["Commit 0 · test: boom"], generate=generate)
    assert limited["repairLimitReached"] is True
    assert limited["repairAttempts"] >= 2


# ------------------------------------------------------------------ endpoints


def test_compile_endpoint_streams_status_blueprint_and_done(monkeypatch):
    def fake_structured(self, prompt, validator=None, long=False):
        return fake_generate_factory()(prompt, validator=validator, long=long)

    monkeypatch.setattr(OpenRouterRag, "structured_generate", fake_structured)
    response = client.post(
        "/v1/craft/build/compile",
        json={
            "title": "Tiny ring buffer",
            "source_context": "Ring buffers keep the last N items in order.",
            "runtime": "webworker_js",
            "track": "read_practical",
        },
    )
    assert response.status_code == 200, response.text
    assert response.headers["content-type"].startswith("text/event-stream")
    events = sse_events(response.text)
    kinds = [kind for kind, _ in events]
    assert "status" in kinds and "blueprint" in kinds and kinds[-1] == "done"
    blueprint = next(data["blueprint"] for kind, data in events if kind == "blueprint")
    assert len(blueprint["commits"]) == 4
    assert blueprint["verificationStatus"] == "pending_client_verify"
    assert next(data for kind, data in events if kind == "done")["ok"] is True


def test_compile_endpoint_rejects_an_empty_brief():
    response = client.post("/v1/craft/build/compile", json={"runtime": "webworker_js"})
    assert response.status_code == 422


def test_repair_endpoint_returns_a_repaired_blueprint(monkeypatch):
    def fake_structured(self, prompt, validator=None, long=False):
        reply = scaffold_reply()
        if validator is not None:
            validator(reply)
        return reply

    monkeypatch.setattr(OpenRouterRag, "structured_generate", fake_structured)
    response = client.post(
        "/v1/craft/build/repair",
        json={
            "blueprint": blueprint_payload(),
            "failure_trace": [{"commitIndex": 0, "testName": "ring constructs", "error": "capacity mismatch"}],
        },
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["verificationStatus"] == "pending_client_verify"
    assert body["repairAttempts"] >= 1
    assert len(body["commits"]) == 4
    assert all("<EDUSWARM_FOCUS_START>" in commit["referenceSolution"] for commit in body["commits"])


def test_hint_endpoint_is_tiered_and_rejects_bad_levels(monkeypatch):
    captured: list[dict] = []

    def fake_chat(self, messages, system=None):
        captured.append({"messages": messages, "system": system})
        return "Which invariant does your add() break when a duplicate arrives?"

    monkeypatch.setattr(OpenRouterRag, "chat", fake_chat)
    response = client.post(
        "/v1/craft/build/hint",
        json={
            "commit_index": 1,
            "level": 1,
            "runtime": "webworker_js",
            "title": "Tiny ring buffer",
            "contract_spec": "add(item) rejects duplicates.",
            "mental_model": "A set-like store.",
            "diff": "+ if (this.items.includes(item)) return true;",
            "failure": "duplicate accepted",
            "chaos": True,
        },
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["hint"].startswith("Which invariant")
    assert body["level"] == 1
    assert captured and "LEVEL 1" in captured[0]["messages"][0]["content"]
    assert "duplicate accepted" in captured[0]["messages"][0]["content"]

    bad = client.post("/v1/craft/build/hint", json={"level": 4, "title": "x"})
    assert bad.status_code == 422


def test_repair_endpoint_rejects_malformed_payloads():
    response = client.post("/v1/craft/build/repair", json={"blueprint": "not-an-object"})
    assert response.status_code == 422


def test_js_balance_gate_handles_regex_templates_and_nested_braces():
    valid = r'''
function slug(text) {
  const cleaned = text.replace(/['"{}]/g, '').replace(/\/\//g, '/');
  const ratio = 10 / 2 / 1;
  const label = `value: ${cleaned || 'empty'} / ${ratio > 2 ? 'big' : 'small'}`;
  const nested = `outer ${`inner ${ { ok: true }.ok ? 'yes' : 'no' }`}`;
  if (/["']/.test(label)) return label + nested;
  return cleaned;
}
'''
    assert bc.syntax_error_for(valid, "webworker_js") is None
    assert bc.syntax_error_for("const re = /unterminated;\n", "webworker_js") is not None
    assert bc.syntax_error_for("const s = `open ${1 + 2`;\n", "webworker_js") is not None
    # Real unbalanced braces are still rejected after the tokeniser changes.
    assert bc.syntax_error_for("function bad() { return `${1 + 2`; }", "webworker_js") is not None
    assert bc.syntax_error_for("function bad() { if (true) { return 1; }", "webworker_js") is not None


def test_gate_rejects_identical_seed_and_reference_focus_zone():
    commits = [
        {
            "index": commit["index"],
            "focus_file": commit["focusFile"],
            "reference_solution": commit["referenceSolution"],
            "seed_code": commit["seedCode"],
            "test_code": commit["testCode"],
            "chaos_test_code": commit["chaosTestCode"],
        }
        for commit in blueprint_payload()["commits"]
    ]
    assert bc.validate_blueprint(commits, "webworker_js") == []
    commits[0]["seed_code"] = commits[0]["reference_solution"]
    errors = bc.validate_blueprint(commits, "webworker_js")
    assert any("same focus zone" in error for error in errors)
