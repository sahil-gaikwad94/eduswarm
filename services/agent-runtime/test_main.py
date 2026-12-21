import json
import re
import time

import pytest

from fastapi.testclient import TestClient

from app.main import app, STATE_DIR, reference_routes, resolve_topic
from app.curriculum import curriculum_topics
from app.rag import EvidenceChunk

client = TestClient(app)


def _authored_section_count() -> int:
    """Sections in the authored algo-complexity chapter.

    Derived from the live manifest instead of pinned to a number: authored
    content changes often, and a content edit must not fail the pipeline tests.
    """
    from app.chapter import build_authored_manifest
    from app.fts_rag import lesson_record

    manifest = build_authored_manifest(
        'algo-complexity', resolve_topic('algo-complexity'), lesson_record('algo-complexity'),
        mode='complete_chapter', reading_level='beginner',
    )
    return len([section for section in (manifest.get('sections') or []) if isinstance(section, dict)])


AUTHORED_SECTIONS = _authored_section_count()
DEEP_SECTIONS = AUTHORED_SECTIONS + 3


def _parse_prompt_sections(prompt: str) -> list[dict]:
    """Read the section contracts the production prompt asks the model to write."""
    if "SECTION CONTRACTS:" not in prompt:
        return []
    body = prompt.split("SECTION CONTRACTS:", 1)[1].split("\nEVIDENCE:", 1)[0]
    out: list[dict] = []
    for block in re.split(r"\n(?=- sectionId: )", body):
        sid = re.search(r"^- sectionId: (.+)$", block, re.M)
        if not sid:
            continue
        heading = re.search(r"^  heading: (.+)$", block, re.M)
        target = re.search(r"target words: (\d+)-(\d+) \(aim for (\d+)\)", block)
        terms_line = re.search(r"^  required terms[^:]*: (.+)$", block, re.M)
        comps_line = re.search(r"^  required components: (.+)$", block, re.M)
        out.append({
            "id": sid.group(1).strip(),
            "heading": heading.group(1).strip() if heading else sid.group(1).strip(),
            "target": {"min": int(target.group(1)), "ideal": int(target.group(3)), "max": int(target.group(2))}
            if target else {"min": 40, "ideal": 120, "max": 200},
            "terms": [t.strip() for t in terms_line.group(1).split(",") if t.strip()] if terms_line else [],
            "components": [c.strip() for c in comps_line.group(1).split(",") if c.strip()] if comps_line else [],
        })
    return out


def _parse_prompt_evidence(prompt: str) -> list[dict]:
    if "EVIDENCE:" not in prompt or "EVIDENCE: none" in prompt:
        return []
    tail = prompt.split("EVIDENCE:", 1)[1]
    items: list[dict] = []
    for raw in re.split(r"\n\n(?=\[chunk_id=)", tail.strip()):
        match = re.match(r"\[chunk_id=([^;\]]+); source=([^;\]]+); title=(.*?); url=([^\]]*)\]\n?(.*)", raw, re.S)
        if not match:
            continue
        chunk_id, source_id, title, url, text = match.groups()
        items.append({
            "chunk_id": chunk_id.strip(),
            "source_id": source_id.strip(),
            "title": title.strip(),
            "url": url.strip(),
            "text": text.strip(),
        })
    return items


def _compliant_body(spec: dict, index: int) -> str:
    sid = spec["id"]
    heading = spec["heading"]
    ideal = max(20, int(spec["target"]["ideal"]))
    terms = spec.get("terms") or []
    parts = [f"In section {sid} we study {heading} with a concrete beginner-first explanation."]
    if terms:
        parts.append("The key vocabulary is defined now: " + ", ".join(terms) + " each means one precise idea used below.")
    parts.append(
        f"The mechanism for {heading} works step by step: first observe the input, then apply the invariant, "
        f"therefore the result follows because every intermediate state satisfies the rule."
    )
    parts.append(
        "For example, suppose a small worked example for step one, step two and step three; the checked result matches the rule."
    )
    parts.append(
        f"An important edge case and common misconception in {sid} is assuming the rule holds without its assumptions; "
        f"in application, trade-offs decide when it is useful."
    )
    words = " ".join(parts).split()
    counter = 1
    while len(words) < ideal:
        words.extend(
            f"For {sid}, layer {counter} checks {heading} and confirms step {counter} keeps the invariant distinct.".split()
        )
        counter += 1
    return " ".join(words[:max(ideal, 30)])


def _notes_package(prompt: str) -> dict:
    specs = _parse_prompt_sections(prompt)
    if not specs and '"notes"' not in prompt:
        return {}
    evidence = _parse_prompt_evidence(prompt)
    synthesis = not evidence
    claims: list[dict] = []
    sections: list[dict] = []
    # Select deterministic, source-diverse citations from this batch's evidence.
    chosen: list[dict] = []
    if evidence:
        chosen.append(evidence[0])
        second = next((item for item in evidence if item["source_id"] != evidence[0]["source_id"]), None)
        if second is None and len(evidence) > 1:
            second = evidence[1]
        if second is not None and second["chunk_id"] != evidence[0]["chunk_id"]:
            chosen.append(second)
        if len(chosen) == 1 and len(evidence) > 1:
            chosen.append(evidence[1])
    evidence_ids = [item["chunk_id"] for item in chosen]
    evidence_text = " ".join(item["text"][:180] for item in chosen).strip()
    for index, spec in enumerate(specs):
        claim_ids: list[int] = []
        if not synthesis and evidence_ids:
            claim_text = (evidence_text or "grounded course explanation") + f" Section {spec['id']} applies this principle."
            claims.append({"text": claim_text, "evidenceIds": list(evidence_ids)})
            claim_ids = [index]
        sections.append({
            "sectionId": spec["id"],
            "heading": spec["heading"],
            "body": _compliant_body(spec, index),
            "claimIds": claim_ids,
        })
    return {"notes": {"sections": sections}, "claims": claims}


def _practice_package(prompt: str) -> dict:
    match = re.search(r"Create exactly (\d+) active-recall flashcards, (\d+) four-option quiz questions, and (\d+) application", prompt)
    cards, quizzes, prompts = (int(match.group(i)) for i in (1, 2, 3)) if match else (5, 4, 3)
    return {
        "flashcards": [{"question": f"Flashcard {i}: what is the key idea?", "answer": f"Grounded answer {i}.", "claimIds": [i % 5]} for i in range(cards)],
        "quiz": [{
            "question": f"Quiz {i}: which option follows the reasoning?",
            "options": ["Grounded option", "A contradicted option", "An unrelated option", "None"],
            "answer": 0,
            "explanation": "The first option follows the governing rule; the tempting distractor drops an assumption.",
            "claimIds": [i % 5],
        } for i in range(quizzes)],
        "pyqs": [{
            "sourceType": "generated_practice",
            "label": "AI-generated practice — not a verified PYQ",
            "question": f"Apply the claim in a multi-step problem {i}.",
            "difficulty": ("easy", "medium", "hard")[i % 3],
            "claimIds": [i % 5],
        } for i in range(prompts)],
    }


class FakeProviderRag:
    def retrieve(self, _query, _topic_id):
        return [
            EvidenceChunk('mit-0', 'mit', 'MIT Algorithms', 'https://ocw.mit.edu/example', 'Binary search repeatedly removes half of a sorted search interval.'),
            EvidenceChunk('nptel-0', 'nptel', 'NPTEL Algorithms', 'https://nptel.ac.in/example', 'Asymptotic analysis describes growth as input size increases.'),
        ]

    @staticmethod
    def sections_requested(prompt, default=6):
        specs = _parse_prompt_sections(prompt)
        if specs:
            return len(specs)
        match = re.search(r'Write exactly (\d+) note sections', prompt, re.IGNORECASE)
        return int(match.group(1)) if match else default

    def structured_generate(self, prompt, validator=None, long=False):
        if '"notes"' in prompt:
            package = _notes_package(prompt)
        else:
            package = _practice_package(prompt)
        if validator:
            validator(package)
        return package


@pytest.fixture(autouse=True)
def fake_rag(monkeypatch):
    monkeypatch.setattr('app.main.OpenRouterRag', FakeProviderRag)


def test_health_reports_agent_graph_mode_and_effective_generation_settings():
    response = client.get('/health')
    assert response.status_code == 200
    body = response.json()
    assert body['mode'] == 'langgraph-byo-fts5'
    assert body['generation']['defaultMode'] == 'complete_chapter'
    assert body['generation']['modes'] == ['complete_chapter', 'deep_mastery', 'quick_revision']
    assert body['generation']['readingLevels'] == ['advanced', 'beginner', 'intermediate']
    assert body['generation']['structuredMaxTokensLong'] > body['generation']['structuredMaxTokens']


def test_every_live_topic_has_its_real_scope_and_two_reference_routes():
    topics = curriculum_topics()
    # 299 = 48 GATE CSE chapters (Notion CSE! 47 + Complexity Classes fill, 2026-12-06) + 128 web-dev + 123 ai-ml topics.
    assert len(topics) == 299
    node_id = 'web-dev-backend-with-node-js-node-js-runtime'
    assert resolve_topic(node_id)['description'].startswith('Modules, streams')
    node_routes = reference_routes(node_id, resolve_topic(node_id)['title'])
    assert node_routes[0]['url'] == 'https://www.geeksforgeeks.org/node-js/nodejs/'
    for topic_id, topic in topics.items():
        assert topic['description']
        assert len(reference_routes(topic_id, topic['title'])) >= 2


def test_topic_job_runs_agents_and_publishes_verified_package():
    job_id = 'test-agent-graph'
    (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)
    response = client.post('/v1/topic-jobs', json={'job_id': job_id, 'topic_id': 'algo-complexity'})
    assert response.status_code == 202

    result = None
    for _ in range(200):
        result = client.get(f'/v1/topic-jobs/{job_id}').json()
        if result['status'] in {'completed', 'failed'}:
            break
        time.sleep(0.02)

    assert result is not None
    assert result['status'] == 'completed', result.get('error')
    assert result['package']['verification']['status'] == 'approved'
    assert len(result['package']['verification']['sources']) >= 2
    assert result['package']['notes']['sections']
    # Complete Chapter is the default: it follows the authored chapter, not
    # the old 6-section / 900-word compact contract.
    assert result['generation_mode'] == 'complete_chapter'
    assert result['context']['section_target'] == AUTHORED_SECTIONS
    assert result['context']['word_budget'] >= result['context']['word_floor'] >= 4000
    assert len(result['package']['notes']['sections']) == AUTHORED_SECTIONS
    assert result['package']['videos'] == []
    for item in result['package']['pyqs']:
        assert item['sourceType'] == 'generated_practice'
        assert 'year' not in item

    trace = client.get(f'/v1/topic-jobs/{job_id}/trace').json()
    agents = [run['agent'] for run in trace['trace']]
    assert agents[0:2] == ['Dean', 'Researcher']
    assert agents.count('Notes Author') >= 5
    assert agents[-3:] == ['Practice Team', 'Fact-Checker', 'Publisher']
    practice = next(run for run in trace['trace'] if run['agent'] == 'Practice Team')
    assert practice['tool'] == 'local_practice_curator'
    assert practice['output']['curated_locally'] is True
    assert trace['checkpoints'] >= 8
    first = trace['trace'][0]
    assert first['input']['prompt_version'] == 'chapter-pipeline-v2'
    assert first['input']['manifest_hash']
    assert first['input_hash'] and first['output_hash']

    (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)


def test_all_advertised_topics_publish_and_path_ids_are_rejected():
    for topic_id in ('algo-complexity', 'algo-arrays', 'algo-graphs'):
        job_id = f'test-{topic_id}'
        (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)
        response = client.post('/v1/topic-jobs', json={'job_id': job_id, 'topic_id': topic_id, 'learner_level': 'advanced', 'daily_minutes': 90})
        assert response.status_code == 202
        result = client.get(f'/v1/topic-jobs/{job_id}').json()
        assert result['status'] == 'completed', result.get('error')
        assert result['package']['verification']['claimsChecked'] > 0
        (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)
    invalid = client.post('/v1/topic-jobs', json={'job_id': '../escape', 'topic_id': 'algo-complexity'})
    assert invalid.status_code == 422


def test_generation_mode_and_reading_level_are_validated():
    unknown = client.post('/v1/topic-jobs', json={'job_id': 'bad-mode', 'topic_id': 'algo-complexity', 'generation_mode': 'compact'})
    assert unknown.status_code == 422
    quick = client.post('/v1/topic-jobs', json={'job_id': 'quick-mode-test', 'topic_id': 'algo-complexity', 'generation_mode': 'quick_revision', 'reading_level': 'advanced'})
    assert quick.status_code == 202
    body = client.get('/v1/topic-jobs/quick-mode-test').json()
    assert body['generation_mode'] == 'quick_revision'
    assert body['reading_level'] == 'advanced'
    if body['status'] == 'completed':
        assert body['package']['manifest']['mode'] == 'quick_revision'
        assert body['package']['manifest']['summary'] is True
        assert 600 <= body['package']['wordCount'] <= 1000
    (STATE_DIR / 'quick-mode-test.json').unlink(missing_ok=True)


def test_missing_provider_configuration_fails_job_without_crashing_request(monkeypatch):
    monkeypatch.delenv('OPENROUTER_API_KEY', raising=False)
    monkeypatch.delenv('OPENAI_API_KEY', raising=False)
    monkeypatch.setattr('app.main.OpenRouterRag', lambda: (_ for _ in ()).throw(RuntimeError('OPENROUTER_API_KEY is required for the intelligent agent runtime')))
    job_id = 'missing-provider-regression'
    (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)

    response = client.post('/v1/topic-jobs', json={'job_id': job_id, 'topic_id': 'algo-complexity'})

    assert response.status_code == 202
    result = client.get(f'/v1/topic-jobs/{job_id}').json()
    assert result['status'] == 'failed'
    assert 'OPENROUTER_API_KEY' in result['error']
    (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)


def test_unindexed_curriculum_topic_grounds_in_the_authored_fts_corpus(monkeypatch):
    topic_id = 'gate-cs-engineering-mathematics-discrete-mathematics-logic-relations-graphs-counting'
    from app.fts_rag import corpus
    topic = resolve_topic(topic_id)
    research_query = f"{topic['title']}: {topic['description']}"
    chunk_ids = [chunk.chunk_id for chunk in corpus().search(research_query, topic_id, limit=2)]
    assert len(chunk_ids) == 2, 'the authored corpus must ground every curriculum topic'

    class EmptyEvidenceRag(FakeProviderRag):
        def retrieve(self, _query, _topic_id):
            return []

    monkeypatch.setattr('app.main.OpenRouterRag', EmptyEvidenceRag)
    job_id = 'unindexed-curriculum-authored'
    (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)

    response = client.post('/v1/topic-jobs', json={'job_id': job_id, 'topic_id': topic_id})

    assert response.status_code == 202
    result = client.get(f'/v1/topic-jobs/{job_id}').json()
    assert result['status'] == 'completed', result.get('error')
    assert result['package']['verification']['status'] == 'approved'
    assert result['context']['evidence_mode'] == 'authored-grounded'
    (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)


class FakeSpecialistRag(FakeProviderRag):
    def retrieve(self, query, topic_id, limit=6):
        return FakeProviderRag.retrieve(self, query, topic_id)[:limit]

    def search(self, query, topic_id=None, limit=6):
        return self.retrieve(query, topic_id or "algo-complexity", limit)[:limit]

    def chat(self, messages, system):
        return self.chat_with_model(messages, system)[0]

    def chat_with_model(self, messages, system):
        latest = messages[-1].get("content", messages[-1].get("text", "")) if messages else ""
        FakeSpecialistRag.last_system = system
        return f"Grounded answer to: {latest[:60]}", "fake-model:free"

    def model_chain(self, fetch=True):
        return ["fake-model:free"]


def test_doubt_solve_returns_grounded_answer(monkeypatch):
    monkeypatch.setattr("app.main.OpenRouterRag", FakeSpecialistRag)
    response = client.post("/v1/doubt-solve", json={"topic_id": "algo-complexity", "messages": [{"role": "user", "content": "Why is binary search O(log n)?"}]})
    assert response.status_code == 200
    body = response.json()
    assert "binary search" in body["reply"].lower()
    assert body["sources"]


def test_doubt_solve_degrades_to_503_without_provider(monkeypatch):
    monkeypatch.setattr("app.main.OpenRouterRag", lambda: (_ for _ in ()).throw(RuntimeError("OPENROUTER_API_KEY is required")))
    response = client.post("/v1/doubt-solve", json={"messages": [{"role": "user", "content": "Why?"}]})
    assert response.status_code == 503


def test_study_plan_returns_timeboxed_blocks(monkeypatch):
    class PlanRag(FakeSpecialistRag):
        def structured_generate(self, prompt, validator=None, long=False):
            return {"totalMinutes": 60, "intensity": "focused", "blocks": [{"kind": "review", "title": "Review due cards", "detail": "SRS", "minutes": 15}, {"kind": "learn", "title": "New kit", "detail": "Study", "minutes": 45}]}

    monkeypatch.setattr("app.main.OpenRouterRag", PlanRag)
    response = client.post("/v1/study-plan", json={"goal": "gate-cs", "daily_minutes": 60, "due_reviews": 5})
    assert response.status_code == 200
    body = response.json()
    assert body["totalMinutes"] == 60
    assert len(body["blocks"]) == 2


def test_evaluate_code_returns_rubric(monkeypatch):
    class ReviewRag(FakeSpecialistRag):
        def structured_generate(self, prompt, validator=None, long=False):
            return {"verdict": "Good", "score": 82, "findings": ["Missing empty-input guard"], "strengths": ["Clean loop"], "complexity": "O(n) time, O(1) space", "corrected_code": None}

    monkeypatch.setattr("app.main.OpenRouterRag", ReviewRag)
    response = client.post("/v1/evaluate-code", json={"language": "javascript", "code": "function solve(a) { return a; }", "problem": "Identity"})
    assert response.status_code == 200
    assert response.json()["score"] == 82


def test_mock_analysis_returns_next_steps(monkeypatch):
    class ExamRag(FakeSpecialistRag):
        def structured_generate(self, prompt, validator=None, long=False):
            return {"summary": "Solid", "strengths": ["Accuracy"], "weaknesses": ["Speed"], "next_steps": ["Drill CN subnetting"]}

    monkeypatch.setattr("app.main.OpenRouterRag", ExamRag)
    response = client.post("/v1/mock-analysis", json={"course": "gate-cs", "score": 7, "max_marks": 10, "accuracy": 70})
    assert response.status_code == 200
    assert response.json()["next_steps"] == ["Drill CN subnetting"]


def test_knowledge_search_lists_chunks(monkeypatch):
    monkeypatch.setattr("app.main.OpenRouterRag", FakeSpecialistRag)
    response = client.get("/v1/knowledge/search", params={"q": "binary search", "topic_id": "algo-complexity"})
    assert response.status_code == 200
    assert len(response.json()["chunks"]) == 2


def test_agent_chat_uses_the_api_supplied_system_prompt_and_reports_its_model(monkeypatch):
    monkeypatch.setattr("app.main.OpenRouterRag", FakeSpecialistRag)
    response = client.post("/v1/agent-chat", json={
        "agent_id": "pyq-coach",
        "agent_name": "PYQ Coach",
        "agent_role": "Exam strategist",
        "topic_id": "algo-complexity",
        "topic_title": "Time and Space Complexity",
        "goal": "gate-cs",
        "system": "You are PYQ Coach. Answer the option list they pasted and eliminate each wrong option.",
        "messages": [{"role": "user", "text": "Worst case of binary search on a sorted array?"}],
    })
    assert response.status_code == 200
    body = response.json()
    assert "binary search" in body["reply"].lower()
    assert body["model"] == "fake-model:free"
    assert body["provider"] == "openrouter"
    assert "eliminate each wrong option" in FakeSpecialistRag.last_system
    assert "Time and Space Complexity" in FakeSpecialistRag.last_system
    assert body["sources"]


def test_agent_chat_requires_a_learner_message():
    response = client.post("/v1/agent-chat", json={"agent_id": "doubt-solver", "messages": [{"role": "assistant", "text": "Hello"}]})
    assert response.status_code == 422


def test_agent_chat_falls_back_to_its_own_prompt_without_a_system(monkeypatch):
    monkeypatch.setattr("app.main.OpenRouterRag", FakeSpecialistRag)
    response = client.post("/v1/agent-chat", json={
        "agent_id": "socratic-tutor", "agent_name": "Socratic Tutor", "agent_role": "Concept guide",
        "messages": [{"role": "user", "text": "Why does my recursion blow up?"}],
    })
    assert response.status_code == 200
    assert "Socratic Tutor" in FakeSpecialistRag.last_system
    assert "generic study advice" in FakeSpecialistRag.last_system


def test_an_unreachable_index_falls_through_instead_of_failing_the_topic(monkeypatch):
    """Qdrant is an optimisation, not a dependency: an outage must not fail jobs."""
    class DeadIndexRag(FakeProviderRag):
        def retrieve(self, _query, _topic_id):
            raise ConnectionRefusedError('[Errno 111] Connection refused')

    monkeypatch.setattr('app.main.OpenRouterRag', DeadIndexRag)
    job_id = 'dead-index-regression'
    (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)

    client.post('/v1/topic-jobs', json={'job_id': job_id, 'topic_id': 'algo-complexity'})

    result = client.get(f'/v1/topic-jobs/{job_id}').json()
    assert result['status'] == 'completed', result.get('error')
    assert result['package']['verification']['status'] == 'approved'
    assert result['context']['evidence_mode'] == 'authored-grounded'
    researcher = next(run for run in result['trace'] if run['agent'] == 'Researcher')
    assert 'Connection refused' in researcher['output']['index_unavailable'], 'the outage is reported, not hidden'
    (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)


def test_every_legacy_depth_publishes_and_maps_to_generation_modes():
    """Legacy depth is accepted, but complete_chapter/deep_mastery are no longer compact."""
    counts = {}
    modes = {}
    for depth, mode in (('eli5', 'quick_revision'), ('standard', 'complete_chapter'), ('deep', 'deep_mastery')):
        job_id = f'depth-{depth}'
        (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)
        client.post('/v1/topic-jobs', json={'job_id': job_id, 'topic_id': 'algo-complexity', 'depth': depth})
        result = client.get(f'/v1/topic-jobs/{job_id}').json()
        assert result['status'] == 'completed', result.get('error')
        counts[depth] = len(result['package']['notes']['sections'])
        modes[depth] = result['generation_mode']
        if mode == 'quick_revision':
            assert result['package']['manifest']['summary'] is True
            assert 600 <= result['package']['wordCount'] <= 1000
        else:
            assert result['package']['wordCount'] >= result['package']['manifest']['wordFloor']
        (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)

    assert modes == {'eli5': 'quick_revision', 'standard': 'complete_chapter', 'deep': 'deep_mastery'}
    assert counts['eli5'] == 4, counts
    assert counts['standard'] == AUTHORED_SECTIONS, counts
    assert counts['deep'] == DEEP_SECTIONS, 'deep mastery extends the complete chapter rather than shrinking it'
    assert counts['deep'] > counts['standard'] > counts['eli5']


def test_a_deep_lesson_asks_for_a_larger_output_budget():
    """Deep needs more tokens than the compact quick revision path."""
    from app.llm_router import STRUCTURED_MAX_TOKENS, STRUCTURED_MAX_TOKENS_LONG

    seen: list[bool] = []

    class BudgetRag(FakeProviderRag):
        def structured_generate(self, prompt, validator=None, long=False):
            seen.append(long)
            return FakeProviderRag.structured_generate(self, prompt, validator, long=long)

    assert STRUCTURED_MAX_TOKENS_LONG > STRUCTURED_MAX_TOKENS

    import app.main as main_module
    original = main_module.OpenRouterRag
    main_module.OpenRouterRag = BudgetRag
    try:
        for depth, expected in (('eli5', False), ('deep', True)):
            job_id = f'budget-{depth}'
            (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)
            seen.clear()
            client.post('/v1/topic-jobs', json={'job_id': job_id, 'topic_id': 'algo-complexity', 'depth': depth})
            assert seen and seen[0] is expected, f'{depth} should request long={expected}: {seen}'
            (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)
    finally:
        main_module.OpenRouterRag = original


def test_deep_splits_notes_and_practice_into_bounded_calls():
    """Deep batches are bounded, long-budget and checkpointed, then practice runs separately."""
    calls: list[str] = []
    seen_batches: list[int] = []

    class TwoCallRag(FakeProviderRag):
        def structured_generate(self, prompt, validator=None, long=False):
            calls.append('notes' if '"notes"' in prompt else 'practice')
            assert long, 'deep calls need the long output budget'
            if '"notes"' in prompt:
                seen_batches.append(len(_parse_prompt_sections(prompt)))
            package = FakeProviderRag.structured_generate(self, prompt, validator, long=long)
            return package

    import app.main as main_module
    original = main_module.OpenRouterRag
    main_module.OpenRouterRag = TwoCallRag
    job_id = 'deep-two-call'
    try:
        (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)
        client.post('/v1/topic-jobs', json={'job_id': job_id, 'topic_id': 'algo-complexity', 'depth': 'deep'})
        result = client.get(f'/v1/topic-jobs/{job_id}').json()
    finally:
        main_module.OpenRouterRag = original

    assert result['status'] == 'completed', result.get('error')
    assert calls[-1] == 'practice' and calls.count('notes') >= 5, calls
    assert all(2 <= size <= 4 for size in seen_batches), seen_batches
    package = result['package']
    assert len(package['notes']['sections']) == DEEP_SECTIONS
    assert result['context']['word_budget'] >= result['context']['word_floor'] > 5136
    assert result['context']['section_target'] == DEEP_SECTIONS
    claim_count = len(package.get('claims') or [])
    assert claim_count >= 20, claim_count
    for section in package['notes']['sections']:
        assert set(section.get('claimIds') or []) <= set(range(claim_count)), section
    assert len(package['flashcards']) == 10 and len(package['quiz']) == 8 and len(package['pyqs']) == 5
    agents = [run['agent'] for run in result['trace']]
    assert agents[:2] == ['Dean', 'Researcher'] and 'Practice Author' in agents, agents
    (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)


def test_deep_keeps_its_notes_when_the_practice_call_fails():
    """A practice outage must not throw away an expensive long-form lesson."""
    class FlakyPracticeRag(FakeProviderRag):
        def structured_generate(self, prompt, validator=None, long=False):
            if '"notes"' not in prompt:
                raise RuntimeError('Every free AI model was busy (tried 6).')
            return FakeProviderRag.structured_generate(self, prompt, validator, long=long)

    import app.main as main_module
    original = main_module.OpenRouterRag
    main_module.OpenRouterRag = FlakyPracticeRag
    job_id = 'deep-practice-outage'
    try:
        (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)
        client.post('/v1/topic-jobs', json={'job_id': job_id, 'topic_id': 'algo-complexity', 'depth': 'deep'})
        result = client.get(f'/v1/topic-jobs/{job_id}').json()
    finally:
        main_module.OpenRouterRag = original

    assert result['status'] == 'completed', result.get('error')
    assert len(result['package']['notes']['sections']) == DEEP_SECTIONS, 'the long-form notes survived'
    assert result['package']['flashcards'], 'the local curator filled practice from the claims'
    assert all(item['sourceType'] == 'generated_practice' and 'year' not in item for item in result['package']['pyqs'])
    (STATE_DIR / f'{job_id}.json').unlink(missing_ok=True)


def test_compose_resumes_only_missing_sections_and_keeps_approved_drafts():
    """Mid-job restart: approved section checkpoints are never rewritten."""
    from app.chapter import manifest_hash, normalize_manifest
    from app.fts_rag import lesson_record
    from app.main import AgentGraph, JobState, resolve_topic

    topic_id = 'algo-complexity'
    topic = resolve_topic(topic_id)
    manifest = normalize_manifest(topic_id, topic, lesson_record(topic_id), mode='complete_chapter', reading_level='beginner')
    state = JobState(
        job_id='resume-section-checkpoints', topic_id=topic_id, depth='standard',
        generation_mode='complete_chapter', reading_level='beginner', manifest=manifest,
    )
    graph = AgentGraph(state)
    graph.state.context = {
        'topic': topic, 'manifest': manifest, 'manifest_hash': manifest_hash(manifest),
        'generation_mode': 'complete_chapter', 'reading_level': 'beginner',
        'tone': 'a patient tutor', 'evidence_mode': 'synthesis',
        'section_evidence': {}, 'evidence': [],
    }
    specs = [spec for spec in manifest['sections'] if isinstance(spec, dict)]
    approved = {
        spec['id']: {
            'status': 'approved', 'idempotencyKey': graph._section_key(spec['id']),
            'body': 'Approved authored body that must stay untouched.',
            'heading': spec['title'], 'claims': [], 'claimIdsLocal': [],
        }
        for spec in specs[:-1]
    }
    graph.state.section_drafts = dict(approved)
    calls: list[list[str]] = []

    class OneBatchRag:
        last_meta: dict = {}

        def structured_generate(self, prompt, validator=None, long=False):
            batch = _parse_prompt_sections(prompt)
            calls.append([spec['id'] for spec in batch])
            package = {
                'notes': {'sections': [
                    {
                        'sectionId': spec['id'], 'heading': spec['heading'],
                        'body': 'Freshly written teaching prose for the missing section with enough words to pass the validator. ' * 4,
                        'claimIds': [],
                    } for spec in batch
                ]},
                'claims': [],
            }
            if validator:
                validator(package)
            return package

    graph.rag = OneBatchRag()
    graph._author_practice = lambda: None
    graph.compose()

    missing_id = specs[-1]['id']
    assert calls == [[missing_id]], calls
    for section_id, draft in approved.items():
        assert graph.state.section_drafts[section_id]['body'] == draft['body']
    assert graph.state.section_drafts[missing_id]['body']
    assert graph.state.section_drafts[missing_id]['idempotencyKey'] == graph._section_key(missing_id)


def test_trace_redaction_hides_secrets_and_bounds_values():
    from app.chapter import redact_text, redact_value

    redacted = redact_value({
        "api_key": "sk-live-123456789",
        "nested": {"authorization": "Bearer abcdefghijkl", "note": "kept"},
        "items": ["x" * 5000],
    })
    assert redacted["api_key"] == "[redacted]"
    assert redacted["nested"]["authorization"] == "[redacted]"
    assert redacted["nested"]["note"] == "kept"
    assert len(redacted["items"][0]) <= 2000, "trace strings are bounded"
    assert "sk-live-123456789" not in json.dumps(redacted)
    assert "[redacted]" in redact_text("token=supersecret")
