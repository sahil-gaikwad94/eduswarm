# Agent evaluation fixture

The pilot pipeline must publish only when `verification.status` is `approved`, includes two or more trusted sources, and reports non-zero claim coverage. CI uses the deterministic provider so this gate is reproducible; future model providers should be evaluated against a held-out answer key before enabling them in production.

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
