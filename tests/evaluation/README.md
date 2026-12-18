# Agent evaluation fixture

The pilot pipeline must publish only when `verification.status` is `approved`, includes two or more trusted sources, and reports non-zero claim coverage. CI uses the deterministic provider so this gate is reproducible; future model providers should be evaluated against a held-out answer key before enabling them in production.

## Golden suite (`eval_suite.py` + `golden_chapters.json`)

Deterministic offline gates (no provider key needed), run from anywhere:

```bash
python tests/evaluation/eval_suite.py
```

- Retrieval recall@3 over the authored FTS5 corpus (gate ≥ 90%).
- Tool routing through the real bounded ReAct loop (gate ≥ 90%).
- Structured-JSON shape through `check_lesson_shape` (gate ≥ 98%).
- Chapter quality: the 12 pinned cases in `golden_chapters.json` are checked
  for exact section/objective/source-word counts, required section ids,
  complete-mode source parity, quick-summary floor/ceiling, deep extension and
  practice provenance (gate ≥ 95%). Changing an authored lesson or the
  manifest builder means regenerating the golden file deliberately in the same
  change.
- Live model checks are opt-in with `EDU_EVAL_LIVE=1` and a provider key.

## Sprint 2 eval (`eval_sprint2.py`)

Deterministic offline gates (no provider key needed), run from
`services/agent-runtime`:

```bash
python ../../tests/evaluation/eval_sprint2.py
```

- KELE L1 non-leakage contract: 20 coach prompts must carry the strict
  non-leakage ban and must not carry the L4 allowance (gate ≥ 90%).
- Tool routing plumbing: 10 scripted planner intents through the real
  bounded ReAct loop must select the expected ACI tool (gate ≥ 90%).

Live-model leak/tool accuracy still requires a deployment-side eval with a
real `LLM_BASE_URL` key; this harness measures the contract and plumbing
those evals depend on.
