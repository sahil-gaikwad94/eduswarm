"""Phase 1 companion core: intent routing, CodeAct pause/resume, vision."""
from __future__ import annotations

import json

from app.chat_agent import ChatTurn, _final_system, route_intent, run_chat
from app.main import ChatRequest


def test_heuristic_routes_fenced_code_to_verification():
    turn = ChatTurn(messages=[{"role": "user", "content": "Check this:\n```python\nassert 17 * 24 + 3 == 411\n```"}]).clean()
    route = route_intent(turn)
    assert route["needsVerification"] is True
    assert route["verification"]["language"] == "python"
    assert route["verification"]["checks"] == 1


def test_heuristic_routes_arithmetic_to_verify_math():
    turn = ChatTurn(messages=[{"role": "user", "content": "Compute 17 * 24 + 3 for me"}]).clean()
    route = route_intent(turn)
    assert route["intent"] == "verify_math"
    assert route["needsVerification"] is True
    assert "17 * 24 + 3" in route["verification"]["code"]


def test_heuristic_routes_why_questions_to_socratic_hint():
    turn = ChatTurn(messages=[{"role": "user", "content": "Why does binary search need sorted input?"}]).clean()
    route = route_intent(turn)
    assert route["intent"] == "socratic_hint"
    assert route["needsVerification"] is False


class _IntentFakeRag:
    def chat_with_model(self, messages, system, tier="strong"):
        if "route_intent" in system:
            return json.dumps({
                "intent": "drill", "needsVerification": False, "hintDepth": 2,
                "likelyMisconception": "", "strategy": "invariant_check", "verification": None,
            }), "fast-model"
        return json.dumps({"thought": "enough", "action": "final"}), "fast-model"

    def stream_chat(self, messages, system, tier="strong"):
        yield "delta", "Here is your question."
        yield "model", "strong-model"


def test_fast_tier_route_intent_overrides_heuristic():
    turn = ChatTurn(messages=[{"role": "user", "content": "Explain binary search"}]).clean()
    route = route_intent(turn, _IntentFakeRag())
    assert route["intent"] == "drill"


class _CodeActRag:
    """Planner finishes immediately; the browser sandbox is injected."""

    def __init__(self, results):
        self.results = list(results)
        self.wait_calls = []

    def chat_with_model(self, messages, system, tier="strong"):
        if "self-repair" in system:
            return json.dumps({"language": "python", "code": "print(17 * 24 + 3)"}), "fast-model"
        if "pedagogy consultant" in system:
            return json.dumps({"strategy": "invariant_check", "misconception": ""}), "fast-model"
        return json.dumps({"thought": "enough", "action": "final"}), "fast-model"

    def wait_client_tool(self, call_id, timeout_seconds=12.0):
        self.wait_calls.append(call_id)
        return self.results.pop(0)

    def stream_chat(self, messages, system, tier="strong"):
        yield "delta", "The verified answer is 411."
        yield "model", "strong-model"


def test_codeact_pauses_for_browser_result_then_answers():
    rag = _CodeActRag([{"passed": True, "stdout": "411", "stderr": "", "durationMs": 9, "checksPassed": 1, "checksTotal": 1}])
    turn = ChatTurn(messages=[{"role": "user", "content": "Compute 17 * 24 + 3"}]).clean()
    events = list(run_chat(turn, rag))
    kinds = [event["type"] for event in events]
    assert "intent" in kinds
    assert "client_tool_request" in kinds
    proof_idx = kinds.index("verification")
    assert kinds.index("client_tool_request") < proof_idx < kinds.index("text_delta")
    proof = events[proof_idx]
    assert proof["passed"] is True
    assert proof["stdout"] == "411"
    assert proof["checksPassed"] == 1 and proof["checksTotal"] == 1
    assert len(rag.wait_calls) == 1


def test_codeact_self_repairs_once_then_passes():
    rag = _CodeActRag([
        {"passed": False, "stdout": "", "stderr": "SyntaxError", "durationMs": 5},
        {"passed": True, "stdout": "411", "stderr": "", "durationMs": 7, "checksPassed": 1, "checksTotal": 1},
    ])
    turn = ChatTurn(messages=[{"role": "user", "content": "Compute 17 * 24 + 3"}]).clean()
    events = list(run_chat(turn, rag))
    proofs = [event for event in events if event["type"] == "verification"]
    assert [proof["passed"] for proof in proofs] == [False, True]
    assert len(rag.wait_calls) == 2


class _VisionRag(_CodeActRag):
    def __init__(self):
        super().__init__([])
        self.seen_tier = None
        self.seen_messages = None

    def stream_chat(self, messages, system, tier="strong"):
        self.seen_tier = tier
        self.seen_messages = messages
        yield "delta", "I see a diagram."
        yield "model", "vision-model"


def test_image_turns_route_to_vision_with_multimodal_parts():
    rag = _VisionRag()
    turn = ChatTurn(
        messages=[{"role": "user", "content": "What does this diagram show?"}],
        attachments=[{
            "name": "diagram.png", "kind": "image", "mime": "image/png", "size": 100,
            "text": "", "imageDataUrl": "data:image/webp;base64,UklGRg==",
        }],
    ).clean()
    events = list(run_chat(turn, rag))
    assert rag.seen_tier == "vision"
    last = rag.seen_messages[-1]["content"]
    assert isinstance(last, list)
    assert any(part.get("type") == "image_url" for part in last if isinstance(part, dict))
    assert events[-1]["model"] == "vision-model"
    system = _final_system(turn, [])
    assert "[image attached: diagram.png" in system
    assert "cannot see" not in system


def test_chat_request_awareness_defaults_for_old_payloads():
    request = ChatRequest(messages=[{"role": "user", "content": "hi"}])
    assert request.awareness == {}
    assert request.companion is None
    turn = ChatTurn(messages=[{"role": "user", "content": "hi"}], awareness=request.awareness, companion=request.companion or {}).clean()
    assert turn.companion_name == "Companion"


def test_build_awareness_rides_into_final_system_prompt():
    turn = ChatTurn(
        messages=[{"role": "user", "content": "explain the next step in my code"}],
        awareness={
            "build": {
                "projectId": "p1", "title": "Dispatch", "runtime": "typescript",
                "inspectorMode": "api_db", "currentMilestoneIndex": 1,
                "milestoneTitle": "Matching", "stageLabel": "engine",
                "chosenAdrs": [{"decision": "Assignment", "choice": "Optimistic locking"}],
                "vfsManifest": [{"path": "src/db.ts", "exports": ["createDb"]}],
                "activeFile": {"path": "src/db.ts", "content": "export const x = 1;", "cursorLine": 3},
            },
        },
    ).clean()
    system = _final_system(turn, [])
    assert "Build workspace context" in system
    assert "Dispatch" in system and "Matching" in system
    assert "src/db.ts" in system and "Optimistic locking" in system


def test_space_awareness_rides_into_final_system_prompt():
    turn = ChatTurn(
        messages=[{"role": "user", "content": "what happens if I raise the learning rate"}],
        awareness={
            "space": {
                "spaceId": "s1", "title": "Algorithms Lab", "kind": "live_simulator",
                "version": 2, "simulatorPreset": "loss-curve",
            },
        },
    ).clean()
    system = _final_system(turn, [])
    assert "Space Studio context" in system
    assert "Algorithms Lab" in system and "loss-curve" in system


def test_workspace_context_routes_edit_requests_to_workspace_action():
    turn = ChatTurn(
        messages=[{"role": "user", "content": "highlight the lines I should change"}],
        awareness={"build": {"projectId": "p1", "title": "T"}},
    ).clean()
    assert route_intent(turn)["intent"] == "workspace_action"
