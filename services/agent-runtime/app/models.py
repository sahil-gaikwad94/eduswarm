"""Shared agent-awareness models (Phase 1 — Living Companion Core).

These Pydantic models mirror ``packages/contracts/agentAwareness.ts``. The
API builds a :class:`WorkspaceContextPacket` server-side and ships it with
every chat turn; the runtime treats it as read-only learner data. Intent
routing and browser-sandbox verification results are typed here so the
CodeAct pause/resume loop can never smuggle unvalidated shapes across the
wire.
"""
from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field

CompanionShellId = Literal["medallion", "orbit", "beacon", "prism"]
AgentMemoryKind = Literal["preference", "project", "analogy", "misconception", "goal"]
AgentIntent = Literal[
    "explain", "debug", "socratic_hint", "drill", "verify_math", "build_space", "workspace_action"
]
SandboxLanguage = Literal["python", "javascript", "sql"]


class CompanionPreference(BaseModel):
    name: str = Field(default="", max_length=40)
    shellId: CompanionShellId = "medallion"


class RelevantMemory(BaseModel):
    id: str = ""
    kind: AgentMemoryKind = "preference"
    summary: str = Field(default="", max_length=600)
    invariantBroken: str | None = Field(default=None, max_length=400)


class WeakPrerequisite(BaseModel):
    topicId: str = ""
    title: str = ""
    mastery: float = 0


class LearnerPacket(BaseModel):
    goal: Literal["gate-cs", "web-dev", "ai-ml"] = "gate-cs"
    skillLevel: Literal["beginner", "intermediate", "advanced"] = "beginner"
    preferredRuntime: Literal["typescript", "python"] = "typescript"
    dueFlashcards: int = Field(default=0, ge=0)
    weakPrerequisites: list[WeakPrerequisite] = Field(default_factory=list, max_length=10)
    relevantMemories: list[RelevantMemory] = Field(default_factory=list, max_length=12)


class LessonPacket(BaseModel):
    topicId: str = ""
    title: str = ""
    sectionIndex: int = Field(default=0, ge=0)
    selectedPassage: str | None = Field(default=None, max_length=3000)


class RepeatedMistake(BaseModel):
    topicId: str = ""
    title: str = ""
    count: int = Field(default=0, ge=0)
    invariantBroken: str | None = Field(default=None, max_length=400)


class ArenaPacket(BaseModel):
    repeatedMistakes: list[RepeatedMistake] = Field(default_factory=list, max_length=12)


class WorkspaceContextPacket(BaseModel):
    surface: Literal["ask", "build", "lesson", "arena", "space"] = "ask"
    learner: LearnerPacket = Field(default_factory=LearnerPacket)
    lesson: LessonPacket | None = None
    arena: ArenaPacket | None = None
    # Phase 2/3 sections (build workspace, learning spaces) ride along
    # additively as bounded dicts until their typed models land.
    build: dict | None = None
    space: dict | None = None


class VerificationSpec(BaseModel):
    language: SandboxLanguage = "python"
    code: str = Field(default="", max_length=8000)
    checks: int | None = Field(default=None, ge=0, le=64)


class IntentRoute(BaseModel):
    """Result of ``route_intent``: replaces manual Coach/Solve/Quiz + L1–L4 knobs."""

    intent: AgentIntent = "explain"
    needsVerification: bool = False
    hintDepth: int = Field(default=2, ge=1, le=4)
    likelyMisconception: str | None = Field(default=None, max_length=300)
    verification: VerificationSpec | None = None
    # Silent-consultant diagnosis (fast tier), applied never quoted.
    strategy: str | None = Field(default=None, max_length=60)


class ClientToolResult(BaseModel):
    """Browser outcome relayed back over Redis (`tool:result:<callId>`).

    Sandbox verifications use passed/stdout/checks*; generalized workspace
    tools use tool/ok/data/error. Both shapes share one channel.
    """

    callId: str = Field(default="", max_length=120)
    passed: bool = False
    stdout: str = Field(default="", max_length=8000)
    stderr: str = Field(default="", max_length=4000)
    durationMs: float = Field(default=0, ge=0)
    checksPassed: int | None = Field(default=None, ge=0, le=64)
    checksTotal: int | None = Field(default=None, ge=0, le=64)
    tool: str = Field(default="", max_length=64)
    ok: bool | None = None
    data: dict[str, Any] | None = None
    error: str = Field(default="", max_length=500)


# --------------------------------------------------------------- Build Studio

BuildRuntime = Literal["typescript", "python"]
BuildInspectorMode = Literal["api_db", "metrics", "protocol", "preview", "none"]


class BuildMilestoneOutline(BaseModel):
    title: str = Field(default="", max_length=200)
    stageLabel: str = Field(default="", max_length=120)
    summary: str = Field(default="", max_length=600)
    concepts: list[str] = Field(default_factory=list, max_length=12)
    invariants: list[str] = Field(default_factory=list, max_length=12)
    moduleId: str = Field(default="", max_length=80)


class BuildFileSpec(BaseModel):
    path: str = Field(default="", max_length=300)
    content: str = Field(default="", max_length=40_000)
    editableLines: list[list[int]] = Field(default_factory=list, max_length=24)


class BuildAdrOption(BaseModel):
    decision: str = Field(default="", max_length=200)
    options: list[str] = Field(default_factory=list, max_length=8)


class BuildRouteSpec(BaseModel):
    method: str = Field(default="GET", max_length=12)
    path: str = Field(default="/", max_length=300)
    body: str = Field(default="", max_length=1000)


class BuildMilestoneDetail(BaseModel):
    briefWhy: str = Field(default="", max_length=1200)
    briefPitfall: str = Field(default="", max_length=800)
    acceptance: list[str] = Field(default_factory=list, max_length=12)
    files: list[BuildFileSpec] = Field(default_factory=list, max_length=40)
    entryFile: str = Field(default="", max_length=300)
    testCode: str = Field(default="", max_length=40_000)
    adrOptions: list[BuildAdrOption] = Field(default_factory=list, max_length=6)
    routes: list[BuildRouteSpec] = Field(default_factory=list, max_length=24)


class BuildProposal(BaseModel):
    title: str = Field(default="", max_length=200)
    pitch: str = Field(default="", max_length=800)
    runtime: BuildRuntime = "typescript"
    inspectorMode: BuildInspectorMode = "none"
    architectureMd: str = Field(default="", max_length=12000)
    mermaidDiagram: str = Field(default="", max_length=8000)
    milestones: list[BuildMilestoneOutline] = Field(default_factory=list, max_length=12)
    firstMilestone: BuildMilestoneDetail | None = None
    adrs: list[dict] = Field(default_factory=list, max_length=12)
