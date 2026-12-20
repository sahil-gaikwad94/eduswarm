import type { TopicLesson } from "../topicLessons.js";

/**
 * MLOps & Production AI — 11 authored chapters.
 * Experiment Tracking, Data & Model Versioning, Serving Models, Docker & Cloud GPUs,
 * Monitoring & Responsible AI, Interpretability, Inference Optimization, Feature Stores,
 * End-to-End ML Projects, CI/CD for ML, and AI Cost Engineering.
 */
export const mlopsAndProductionAi: Record<string, TopicLesson> = {
  "ai-ml-mlops-and-production-ai-experiment-tracking": {
    intro: `If your training results live in \`model_final_v3_ACTUALLY_BEST.pt\` and a half-remembered terminal tab, you are not doing machine learning—you are gambling! **Experiment tracking** turns chaotic trial-and-error into a reproducible scientific ledger linking exact **code commit + dataset hash + hyperparameters + hardware + metrics** for every single run.

| What gets logged | Why it matters 3 months later | Common blind spot |
|---|---|---|
| Code Git SHA + dirty diff | Know exact training script & loss function | Running uncommitted notebook edits! |
| Dataset snapshot / hash | Verify two runs saw identical train/val splits | Silent upstream table drift |
| Hyperparams + random seed | Separate true gains from seed luck | Logging LR but forgetting batch size or warmup |
| Curves + artifacts + system GPU | Spot overfitting, NaN spikes, and GPU starvation | Tracking only final scalar accuracy |`,
    prereq: `Git basics, train/val splits, and PyTorch/scikit-learn training loops.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Reproducibility tuple | Know \`Result = f(Code, Data, Config, Env, Seed)\` | Missing **any one** makes a run irreproducible |
| Seed variance | Understand $\\pm 0.5\\%$ swings can be pure random init | Run 3 seeds before declaring a small tweak a "win" |`,
    foundations: `### The Scientific Method for ML Runs

Change **one variable at a time** against a rock-solid baseline! When a researcher changes learning rate, data augmentation, and architecture simultaneously and validation AUC rises 0.8%, nobody knows which change helped and which quietly hurt.

### Hierarchical Tracking: Run $\\to$ Experiment $\\to$ Model Registry

Tools like **MLflow** and **Weights & Biases** separate three distinct lifecycles:
1. **Runs**: Hundreds of noisy training attempts with live loss/grad-norm curves.
2. **Artifacts**: Immutable versioned checkpoints, confusion matrices, and failure-slice CSVs.
3. **Model Registry**: The handful of audited models promoted through \`Staging $\\to$ Production $\\to$ Archived\` with explicit approval gates.`,
    concepts: [
      {
        title: "Logging system telemetry alongside loss curves",
        body: `Logging only train/val loss misses half the story. Always log **gradient norm** (early warning of divergence), **learning rate schedule**, **samples/sec**, and **GPU utilization + VRAM**—if GPU utilization oscillates between 0% and 100%, your DataLoader CPU workers are starving a \$4/hour GPU!

\`\`\`widget
{"kind":"datapipeline","preset":"leakage"}
\`\`\`

**Predict → Test → Explain.** Inspect how dataset split hygiene interacts with experiment tracking in the lab: if preprocessing or splitting changes silently between Run #12 and Run #13, your experiment tracker's leaderboard is comparing apples to oranges!

> **Common traps.** Cherry-picking the best random seed out of 10 runs and reporting it as your new SOTA! If standard deviation across seeds is 0.6%, a $+0.4\\%$ single-seed gain is statistical noise.`,
      },
      {
        title: "Slice-level evaluation inside every run",
        body: `Aggregate accuracy can jump from 91% to 92% while accuracy on **mobile users** or **rare classes** crashes from 85% to 62%! Log per-slice metrics and error-example tables directly into each tracked run so regressions jump out before promotion.`,
      },
      {
        title: "Hyperparameter sweeps: Grid vs Random vs Bayesian (Optuna)",
        body: `Never use dense Grid Search across 6 hyperparameters—it wastes 90% of trials repeating unimportant axes! **Random Search** explores far more unique values of the 1–2 parameters that matter (like LR and weight decay), and **Bayesian / TPE + Hyperband (Optuna)** prunes doomed runs at epoch 2 to save 5x GPU hours.`,
      },
    ],
    worked: [
      {
        title: "Diagnosing why yesterday's 94.2% model only hits 91.8% today",
        body: `**Investigation using tracked metadata:**
1. Compare Git SHA: identical.
2. Compare Config: identical (\`lr=3e-4, bs=64\`).
3. Compare \`dataset_sha256\`: **DIFFERENT!** A colleague deduplicated 400 leaked test rows out of the training table overnight.
4. **Conclusion:** Yesterday's 94.2% was inflated by data leakage; 91.8% is the true honest baseline. Without dataset hashing in the tracker, the team would have wasted a week chasing a phantom code regression!`,
      },
      {
        title: 'Isolating a 1.8% accuracy regression across 40 experiment runs',
        body: `**Scenario.** Run #38 drops validation F1 from \`0.862\` to \`0.844\`. Without tracking, the team guesses it's the new learning rate.
**Diffing logged run manifests (MLflow / W&B):** Comparing \`git_sha\`, \`dataset_hash\`, \`config_yaml\`, and \`pip_freeze\` reveals \`dataset_hash\` changed — an upstream ETL job silently dropped null imputation! Comparing immutable run tuples \`(code, data, config, seed)\` turns 3 days of guessing into a 30-second diff.`,
      },
    ],
    exam: [
      {
        question: "Why does Random Search consistently outperform Grid Search when tuning 5+ hyperparameters?",
        answer: "Model performance is usually dominated by 1–2 sensitive hyperparameters (like learning rate). Grid Search tests the same few values of the important parameter repeatedly across useless axes, whereas Random Search tests a unique value on every single trial.",
      },
      {
        question: "Why is logging only the Git commit hash insufficient to guarantee ML experiment reproducibility?",
        answer: "You must also log uncommitted working-tree diffs, the exact dataset version/hash, hyperparameters, library/CUDA versions, and random seeds—any one of these can change model outcomes.",
      },
      {
        question: 'Why is logging only validation loss and hyperparameters insufficient to reproduce a deep learning experiment 3 months later?',
        answer: 'Non-determinism also comes from the exact **dataset snapshot hash**, **git commit SHA**, **random seeds** (Python/NumPy/PyTorch/CUDA), and **exact dependency/CUDA wheel versions**. Without pinning all four alongside hyperparameters, a re-run can diverge silently.',
      },
    ],
    cheat: [
      "Log the full reproducibility tuple: Git SHA (+ clean tree), dataset hash, config, env, and seed.",
      "Change one variable at a time against a fixed baseline; run 3+ seeds for small gains.",
      "Log grad norms, GPU utilization, and per-slice metrics—not just scalar accuracy.",
      "Use Optuna / Bayesian + early pruning instead of wasteful Grid Search.",

      'Trap to avoid — Cherry-picking the best random seed out of 10 runs and reporting it as your new SOTA!',

      'Model performance is usually dominated by 1–2 sensitive hyperparameters (like learning rate).',
    ],
    recap: `Experiment tracking turns ML from folklore into repeatable engineering—pin code, data, config, and slices on every run so you always know **why** a model improved and can reproduce it months later.`,
    code: {
      title: "Lightweight zero-dependency JSONL run logger with content hashing",
      language: "python",
      code: `import hashlib, json, time

def dataset_hash(rows: list[str]) -> str:
    h = hashlib.sha256()
    for r in rows:
        h.update(r.encode("utf-8"))
    return h.hexdigest()[:12]

def log_run(config: dict, metrics: dict, data_rows: list[str]) -> dict:
    record = {
        "ts": int(time.time()),
        "data_sha": dataset_hash(data_rows),
        "config": config,
        "metrics": metrics,
    }
    return record

print(json.dumps(log_run({"lr": 3e-4, "seed": 42}, {"val_f1": 0.914}, ["row1", "row2"]), indent=2))`,
      explanation: "Captures a deterministic dataset fingerprint alongside hyperparameters and metrics in structured JSON.",
    },
    diagram: {
      title: "And Production Experiment Tracking — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Code["Git SHA + Config"] --> Run["Tracked Training Run"]
  Data["Dataset SHA256"] --> Run
  Run --> Curves["Loss / Grad Norm / Slices"]
  Curves --> Gate{"Beats Baseline?"}
  Gate -->|Yes| Reg["Model Registry (Staging -> Prod)"]`,
    },
  },

  "ai-ml-mlops-and-production-ai-data-and-model-versioning": {
    intro: `Git handles megabytes of source code effortlessly—and chokes instantly on a 40 GB Parquet dataset or a 14 GB model checkpoint. **Data & Model Versioning** solves this by storing **content-addressed immutable blobs** in object storage (S3/GCS) while keeping tiny cryptographic pointer files in Git, so checking out any historical commit restores the **exact** code, data, and weights together.

| Layer | Storage backend | Versioned by | Tool examples |
|---|---|---|---|
| Source Code & Configs | Git | Commit SHA | Git / GitHub |
| Datasets & Features | Object Store (S3/GCS) + Parquet | Content hash / Table snapshot | DVC, LakeFS, Delta Lake, Apache Iceberg |
| Model Weights | Object Store + Registry | Immutable digest + stage tag | MLflow Registry, HF Hub revisions, OCI |`,
    prereq: `Git commits, cryptographic hashing (SHA-256), and columnar Parquet files.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Immutability | Never overwrite \`train_v1.parquet\` in place | Always write a new snapshot ID (\`train_2026_04_15\`) |
| Lineage graph | Trace \`Prod Model -> Training Run -> Dataset Snapshot -> Raw Logs\` | Mandatory for rollbacks, debugging, and GDPR deletion audits |`,
    foundations: `### How Content-Addressed Storage Works (DVC / LakeFS / Iceberg)

Instead of pushing a 20 GB file into Git, you hash it (\`sha256 = 8f3a...\`), upload the blob to \`s3://ml-blobs/8f3a...\`, and commit a 100-byte pointer file (\`data/train.parquet.dvc\`) into Git. Benefits:
1. **Zero duplication**: Two datasets sharing 95% of chunks store those chunks only once.
2. **Time-travel queries**: Apache Iceberg / Delta Lake let you run \`SELECT * FROM events VERSION AS OF 42\` to recreate last quarter's exact training table!
3. **Instant rollback**: Rolling back a broken model in production is just flipping the \`production\` alias pointer back to \`v14\`.`,
    concepts: [
      {
        title: "Immutable snapshots and schema evolution contracts",
        body: `The #1 silent killer in ML pipelines is **in-place table mutation**: an analytics engineer renames \`price_cents\` to \`price_usd\` or changes \`NULL\` handling, and next week's retrained model silently degrades by 12%! Enforce **explicit schema contracts** (column names, dtypes, null bounds, valid ranges) at ingestion before data ever enters a versioned snapshot.

\`\`\`widget
{"kind":"datapipeline","preset":"schema"}
\`\`\`

**Predict → Test → Explain.** Switch to the **Schema Contract** tab in the data pipeline lab and toggle a breaking column change to see how contract validation halts corrupted data **before** it poisons your versioned training snapshot.

> **Common traps.** Tagging a model as \`:latest\` in production deployment manifests! When an incident hits at 3 AM, \`:latest\` tells you nothing about what weights are running. Always deploy by **immutable digest or explicit version number** (\`fraud-xgb:v23\`).`,
      },
      {
        title: "End-to-end lineage for audits and 'Right to Be Forgotten'",
        body: `If a customer requests GDPR deletion or a corrupt sensor corrupted 2 days of training data, lineage lets you answer in seconds: which datasets included those rows, which models trained on them, and which endpoints are currently serving those models?`,
      },
      {
        title: "Model artifact packaging: weights + tokenizer + preprocessing together",
        body: `A model weight file alone is useless—and dangerous—if served with the wrong scaler, vocabulary, or label map! Always bundle **weights + tokenizer/preprocessor + input/output schema + version metadata** into a single immutable artifact package.`,
      },
    ],
    worked: [
      {
        title: "Zero-downtime rollback when v15 spikes false positives",
        body: `**Incident.** Fraud model \`v15\` deploys at 10:00 AM; by 10:15 AM, false-decline rate jumps from 0.4% to 2.1%.

**Recovery with immutable versioning:**
1. Flip Model Registry alias \`prod\` from \`v15\` $\\to$ \`v14\` (takes 15 seconds—\`v14\`'s exact weights + preprocessor bundle are immutable and cached).
2. Diff \`v14\` vs \`v15\` lineage: discover \`v15\` trained on a dataset snapshot where an upstream null-fill switched from \`-1\` to \`0\`, colliding with real zero-dollar authorizations!`,
      },
      {
        title: 'Executing a zero-downtime model rollback using immutable Model Registry aliases',
        body: `**Incident.** Model \`v19\` (alias \`@production\`) triggers a 4× spike in false-positive blocks 12 minutes after rollout.
**Recovery:** Because artifacts are immutable (\`models:/fraud-scorer@v18\` with pinned feature-schema \`v4\`), flipping the \`@production\` alias back to \`v18\` restores serving in **<15 seconds** without rebuilding Docker images or re-training!`,
      },
    ],
    exam: [
      {
        question: "Why should a model artifact always bundle its preprocessing pipeline (scalers, encoders, tokenizer) alongside the weights?",
        answer: "Serving weights with a mismatched or slightly updated preprocessor causes silent training-serving skew that corrupts predictions without raising any runtime exception.",
      },
      {
        question: "How do DVC and LakeFS let you version 50 GB datasets alongside Git commits without bloating the Git repository?",
        answer: "They store immutable content-hashed data blobs in object storage (S3/GCS) and commit only tiny metadata pointer files containing the hashes into Git.",
      },
      {
        question: 'Why should you never store 500 MB model weights or 2 GB Parquet datasets directly inside Git commits?',
        answer: 'Git stores full compressed blobs permanently in `.git/objects` history, bloating every `git clone` and breaking CI. Store lightweight content-addressed pointers (DVC / LakeFS / Iceberg snapshot IDs / MLflow artifact URIs) in Git while keeping binary blobs in immutable object storage (S3/GCS).',
      },
    ],
    cheat: [
      "Never overwrite datasets or model files in place—always create immutable, content-hashed snapshots.",
      "Bundle weights + tokenizer/preprocessor + schema contract as one atomic versioned artifact.",
      "Deploy by immutable version/digest, never `:latest`.",
      "Maintain full lineage (`Raw -> Snapshot -> Run -> Registered Model`) for fast rollbacks and audits.",

      'Trap to avoid — Tagging a model as `:latest` in production deployment manifests!',

      'Serving weights with a mismatched or slightly updated preprocessor causes silent training-serving skew that corrupts predictions without raising any runtime.',
    ],
    recap: `Reliable MLOps treats data and models with the same immutability as compiled binaries: content-addressed snapshots, enforced schema contracts, atomic model+preprocessor bundles, and clear lineage for instant rollbacks.`,
    code: {
      title: "Content-addressed immutable artifact manifest generator",
      language: "python",
      code: `import hashlib, json

def create_manifest(model_bytes: bytes, schema: dict, data_snapshot: str) -> dict:
    digest = hashlib.sha256(model_bytes).hexdigest()
    return {
        "artifact_id": f"sha256:{digest[:16]}",
        "data_snapshot": data_snapshot,
        "input_schema": schema,
        "size_bytes": len(model_bytes),
    }

m = create_manifest(b"mock-safetensors-weights", {"amount": "float32", "country": "str"}, "iceberg://txns@snap_904")
print(json.dumps(m, indent=2))`,
      explanation: "Produces an immutable cryptographic manifest tying model weights, input schema, and exact dataset snapshot together.",
    },
    diagram: {
      title: "Data And Model Versioning — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Raw["Raw Data"] --> Snap["Immutable Snapshot (Iceberg/DVC)"]
  Snap --> Train["Training Run"]
  Train --> Bundle["Atomic Bundle (Weights + Preproc + Schema)"]
  Bundle --> Reg["Registry Alias: prod -> v14"]`,
    },
  },

  "ai-ml-mlops-and-production-ai-serving-models": {
    intro: `Training a model is an offline batch job; **serving** it under real user traffic is a live latency, throughput, and reliability problem. Choosing the right serving architecture—**batch precomputation**, **real-time REST/gRPC with dynamic batching**, or **continuous-batching LLM engines (vLLM / SGLang)**—can cut your infrastructure bill by **10x** while slashing P99 latency.

| Serving pattern | Latency | Cost efficiency | Best use case |
|---|---|---|---|
| Offline Batch Precompute | <5 ms lookup (Redis/DB) | Cheapest (10x+) | Daily recs, churn scores, email send-time |
| Real-Time Dynamic Batching (Triton/ONNX) | 10–100 ms | High GPU utilization | Vision, embeddings, tabular fraud scoring |
| Continuous Batching + PagedAttention (vLLM) | 50–300 ms TTFT | 5–20x higher LLM QPS | Streaming LLMs & multimodal chat |`,
    prereq: `HTTP/gRPC basics, GPU batching, and KV cache mechanics.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Dynamic batching | Wait up to 5 ms to group 16 requests into 1 GPU kernel | GPUs love big matrix multiplies, hate batch=1 |
| P99 vs mean latency | Know 1% of slow users ruin perceived quality | Always size queues & timeouts for P95/P99 |`,
    foundations: `### Rule #1 of Serving: Don't Serve Real-Time If Batch Works!

Before provisioning an autoscaling GPU cluster, ask: "Does the prediction actually depend on what the user clicked 200 milliseconds ago?" If not—precompute scores nightly in a cheap batch job and serve them from Redis/Postgres in **2 ms** with zero GPU uptime cost!

### Continuous Batching & PagedAttention (Why Naive FastAPI Fails for LLMs)

If you wrap Hugging Face \`model.generate()\` in FastAPI with static batching, a 20-token reply waits idle while a 2,000-token essay finishes—wasting 80% of GPU compute. **Continuous (iteration-level) batching** inserts new requests on the very next token step, while **PagedAttention** stores KV caches in non-contiguous memory pages (like OS virtual memory), eliminating 60–80% memory fragmentation and boosting throughput 5–20x!`,
    concepts: [
      {
        title: "Throughput vs latency trade-off and dynamic batching",
        body: `Increasing batch size boosts GPU throughput (tokens/sec or images/sec) until the GPU becomes compute-bound—at the cost of slightly higher per-request latency. Tuning \`max_batch_size\` and \`max_queue_delay_ms\` (e.g., 5–15 ms) finds the exact knee of the latency-cost curve.

\`\`\`widget
{"kind":"mlopsserve","preset":"quant"}
\`\`\`

**Predict → Test → Explain.** Slide the concurrent batch size upward in the serving calculator and watch total throughput surge while TTFT and KV memory climb—find the exact saturation point before VRAM overflows!

> **Common traps.** Running CPU-heavy tokenization or image decoding directly inside an \`async def\` FastAPI route! Blocking the Python event loop freezes health checks and cascades timeouts across every concurrent user—offload CPU prep to a process pool or dedicated serving runtime (Triton / vLLM).`,
      },
      {
        title: "Safe rollouts: Shadow, Canary, and Blue-Green deployments",
        body: `Never swap a production model cold. Use **Shadow mode** (mirror live traffic to the new model, log predictions, discard response) to catch latency/schema bugs with zero user impact, then ramp a **Canary** (5% $\\to$ 25% $\\to$ 100%) gated on P99 latency, error rate, and prediction distribution stability.`,
      },
      {
        title: "Graceful degradation and cold-start mitigation",
        body: `Loading a 14 GB model from S3 into GPU VRAM takes 20–90 seconds—too slow for traffic spikes! Keep warm minimum replicas, bake weights into local NVMe / fast container layers, enforce strict queue admission caps (load shedding with HTTP 429/503 instead of 30s timeouts), and maintain a tiny fast fallback model.`,
      },
    ],
    worked: [
      {
        title: "Right-sizing GPU replicas for 40 QPS of an embedding model",
        body: `**Benchmark on 1x L4 GPU (ONNX + FP16 + Dynamic Batch 32):**
- Throughput: 220 req/sec at P99 = 18 ms.
- Target traffic: 40 QPS normal, 120 QPS peak.
- **Sizing:** 1 replica handles normal traffic easily, but fails single-point-of-failure HA! Deploy **2 replicas** across 2 availability zones (capacity = 440 QPS, zero downtime during rolling updates, 3.6x peak headroom).`,
      },
      {
        title: 'Calculating batch-size latency vs. throughput trade-off with dynamic batching',
        body: `**GPU model:** Batch=1 takes \`8 ms\` (125 req/s); Batch=16 takes \`18 ms\` (889 req/s — **7.1× higher throughput**!).
**Dynamic batching (Triton / vLLM):** Wait up to \`max_queue_delay = 5 ms\` or until \`batch = 16\` fills. Worst-case latency stays at \`5 + 18 = 23 ms\` (well inside a 50 ms SLA!) while cutting GPU fleet size by **7×**.`,
      },
    ],
    exam: [
      {
        question: "Why does PagedAttention dramatically increase maximum LLM serving throughput?",
        answer: "Traditional engines pre-allocate a contiguous KV-cache block for max_seq_len per request, wasting 60–80% of VRAM on unused/fragmented space. PagedAttention allocates small non-contiguous KV pages on demand, fitting far larger concurrent batches in the same GPU memory.",
      },
      {
        question: "What is the difference between a Shadow deployment and a Canary deployment?",
        answer: "A Shadow deployment mirrors live requests to the new model asynchronously without returning its output to users (zero blast radius), whereas a Canary routes a small percentage (e.g., 5%) of real user responses to the new model to measure live UX and business metrics.",
      },
      {
        question: 'When should you choose **offline batch inference** (precomputing predictions into Redis/Postgres nightly) over **real-time online HTTP inference**?',
        answer: 'Choose offline batch inference whenever predictions do not depend on millisecond-fresh inputs (e.g., daily churn scores, email send-time optimization, homepage recommendations for inactive users). Batch serving delivers **<2 ms Redis lookup latency**, 10× cheaper spot-GPU compute, and zero model-crash blast radius on live traffic.',
      },
    ],
    cheat: [
      "Prefer offline batch precomputation + Redis lookup whenever real-time features aren't strictly needed.",
      "Use Triton/ONNX for vision/tabular dynamic batching; use vLLM/SGLang (continuous batching + PagedAttention) for LLMs.",
      "Never block the async event loop with CPU preprocessing; always load-shed instead of letting queues grow unbounded.",
      "Roll out models via Shadow -> Canary (5% -> 25% -> 100%) with automated rollback triggers.",

      'Trap to avoid — Running CPU-heavy tokenization or image decoding directly inside an `async def` FastAPI route!',

      'Traditional engines pre-allocate a contiguous KV-cache block for max_seq_len per request, wasting 60–80% of VRAM on unused/fragmented space.',
    ],
    recap: `Production model serving is about matching the workload to the right engine (batch vs dynamic batching vs continuous batching), protecting P99 latency with load shedding, and shipping safely via shadow and canary rollouts.`,
    code: {
      title: "Simple micro-batching queue simulator measuring latency vs throughput",
      language: "python",
      code: `import time

def run_batch(items: list[str], fixed_overhead_ms: float = 8.0, per_item_ms: float = 0.6) -> float:
    return fixed_overhead_ms + per_item_ms * len(items)

for bs in (1, 8, 32, 64):
    lat_ms = run_batch(["x"] * bs)
    qps = (bs / lat_ms) * 1000
    print(f"batch={bs:2d} | latency={lat_ms:5.1f} ms | throughput={qps:6.0f} req/s")`,
      explanation: "Illustrates why amortizing fixed GPU kernel launch overhead across a micro-batch multiplies throughput 10x+.",
    },
    diagram: {
      title: "And Production Serving Models — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Users["Live Traffic"] --> LB["API Gateway + Load Shedder"]
  LB --> Q["Dynamic / Continuous Batch Queue"]
  Q --> Engine["vLLM / Triton GPU Replicas"]
  Engine --> Shadow["Shadow Model (Async Log)"]`,
    },
  },

  "ai-ml-mlops-and-production-ai-docker-and-cloud-gpus": {
    intro: `"It worked on my CUDA 12.4 laptop" is the fastest way to burn a day debugging driver mismatches on a cloud cluster. **Containerizing ML workloads** with Docker + NVIDIA Container Toolkit locks your OS, Python, PyTorch, and CUDA user-space libraries into one reproducible image—while smart **cloud GPU selection and spot-instance checkpointing** can cut compute bills by 60–75%.

| GPU tier | VRAM & Bandwidth | Best workload | Cost-efficiency tip |
|---|---|---|---|
| T4 / L4 (24 GB) | 300 GB/s | Embeddings, small CNNs, 7B–8B INT4 serving | Cheapest 24/7 inference workhorse |
| A100 80 GB | 2.0 TB/s | 70B INT4 serving, LoRA/QLoRA, mid-scale training | Great spot availability |
| H100 80 GB / B200 | 3.35+ TB/s, FP8 | Large-scale pretraining, high-QPS FP8 LLM serving | Maximize MFU; never idle on data prep! |`,
    prereq: `Basic Linux CLI, Dockerfiles, and PyTorch GPU tensors.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Host driver vs CUDA runtime | Know host provides NVIDIA kernel driver; container brings CUDA toolkit | Container CUDA minor version must be $\\le$ host driver support |
| Multi-stage Docker builds | Keep compilers out of final runtime image | Shrinks bloated 18 GB ML images down to ~4–6 GB |`,
    foundations: `### Anatomy of a Fast, Lean GPU Dockerfile

Three rules prevent painful 20-minute Docker rebuilds:
1. **Layer caching order**: Copy \`requirements.txt\` / \`pyproject.toml\` and install PyTorch/dependencies **before** copying your \`src/\` folder so code edits rebuild in 2 seconds!
2. **Never bake 30 GB model weights into the Docker image**: Mount weights from fast object storage / persistent volume at startup (or pre-warm on node NVMe) so deploys stay tiny and fast.
3. **Always run as a non-root user** and pin exact wheel versions (\`torch==2.5.1+cu124\`).

### Spot / Preemptible GPUs & Fault-Tolerant Checkpointing

Cloud **Spot GPUs** cost **60–75% less** than on-demand—with one catch: the cloud provider can reclaim the VM with a 30–120 second warning! Make training **spot-proof** by saving periodic resumable checkpoints (model + optimizer + LR scheduler + dataloader step) to S3/GCS and catching \`SIGTERM\` to flush an emergency checkpoint before exit.`,
    concepts: [
      {
        title: "Matching GPU SKU to bottleneck: compute vs VRAM vs bandwidth",
        body: `Renting an H100 to run a CPU-bound Pandas script or batch=1 small-model inference wastes 90% of your budget! Profile first: if **VRAM** is the limit, quantize or pick high-VRAM (L40S/A100-80G); if **decode tok/s** is the limit, look at **HBM memory bandwidth (TB/s)**; if **training FLOPs** is the limit, use H100 BF16/FP8.

\`\`\`widget
{"kind":"mlopsserve","preset":"quant"}
\`\`\`

**Predict → Test → Explain.** Check how model size + precision determines minimum GPU VRAM in the serving calculator: shrinking a 70B model from FP16 (140 GB = 2x A100/H100) to INT4 (35 GB = 1x A100/L40S) cuts monthly GPU rental in half immediately!

> **Common traps.** Leaving interactive Jupyter GPU instances running idle overnight! Always attach an **auto-shutdown idle timer** (e.g., stop after 30 min of <5% GPU utilization) to every dev notebook VM.`,
      },
      {
        title: "Storage throughput: why slow network disks starve fast GPUs",
        body: `An 8x H100 node can consume gigabytes of training data per second. Reading millions of tiny 20 KB JPEG files over network storage (NFS/EFS) stalls GPUs at 10% utilization! Pack small files into sequential **WebDataset \`.tar\` shards or Parquet chunks** on local NVMe scratch SSDs.`,
      },
      {
        title: "Health probes, GPU OOM handling, and Kubernetes scheduling",
        body: `Expose \`/healthz\` (liveness) and \`/readyz\` (returns 200 **only after** model weights finish loading into GPU VRAM so the load balancer never sends traffic to a cold container). Request exact \`nvidia.com/gpu: 1\` resources and set explicit CPU/RAM limits to prevent noisy-neighbor OOM kills.`,
      },
    ],
    worked: [
      {
        title: "Shrinking a 24 GB ML Docker image and 18-minute CI build down to 4.8 GB and 45 seconds",
        body: `**Before.** \`COPY . .\` came **before** \`pip install\`, 12 GB of model weights were copied inside the image, and \`pip\` cache wasn't cleaned.

**Fixes:**
1. Copy \`requirements.txt\` first + \`pip install --no-cache-dir\` $\\to$ cached layer!
2. Remove model weights from image; stream from S3/HF cache volume at container startup.
3. Add \`.dockerignore\` excluding \`.git/\`, \`data/\`, \`checkpoints/\`.

**Result.** Image drops **24 GB $\\to$ 4.8 GB**, incremental builds drop **18 min $\\to$ 45 sec**, and cold pod pulls are 5x faster!`,
      },
      {
        title: 'Cutting an ML serving Docker image from 9.2 GB to 1.4 GB with multi-stage builds',
        body: `**Bloated image:** Installing \`build-essential\`, full CUDA toolkit (\`nvcc\`), and \`pip\` caches into one layer creates a 9.2 GB image that takes 4 minutes to pull during autoscaling spikes!
**Fix:** Use a multi-stage Dockerfile (\`builder\` compiles wheels; slim \`runtime\` copies only the venv + \`onnxruntime-gpu\` or \`torch\` runtime without \`nvcc\`), and mount model weights from fast NVMe/S3 cache at startup rather than baking 14 GB weights into the image — cutting cold-start scale-out from 4 minutes to **18 seconds**.`,
      },
    ],
    exam: [
      {
        question: "Why should you avoid baking 20 GB model weights directly inside a Docker container image?",
        answer: "It bloats image registry storage, slows CI builds and Kubernetes node pulls dramatically, and couples code bug-fixes to re-uploading huge static weight files. Mount or stream weights from object storage/volumes instead.",
      },
      {
        question: "What must a training script save to resume cleanly after a Spot GPU preemption?",
        answer: "Not just model weights—it must save optimizer states (Adam momentum/variance), learning-rate scheduler state, RNG states, and the exact dataloader epoch/step offset so training continues seamlessly without a loss spike.",
      },
      {
        question: 'Why do spot/preemptible cloud GPUs save 60–75% on training bills, and what single software requirement makes them safe to use?',
        answer: 'Cloud providers discount spare GPU capacity heavily in exchange for reclaiming nodes with 30–120 seconds notice. Spot GPUs are safe **only** when your training loop writes asynchronous, resumable checkpoints (weights + optimizer + RNG state + dataloader step offset) to durable object storage every 15–30 minutes and handles `SIGTERM` gracefully.',
      },
    ],
    cheat: [
      "Order Dockerfile layers least-changing to most-changing: base CUDA -> requirements -> src code.",
      "Never bake huge weights or datasets into Docker images; stream/mount from object storage or NVMe.",
      "Use Spot GPUs + SIGTERM checkpoint handlers for 60–75% training savings; auto-stop idle dev VMs.",
      "Gate `/readyz` on model load completion so load balancers never route to cold containers.",

      'Trap to avoid — Leaving interactive Jupyter GPU instances running idle overnight!',

      'It bloats image registry storage, slows CI builds and Kubernetes node pulls dramatically, and couples code bug-fixes to re-uploading huge static weight files.',
    ],
    recap: `Clean GPU infrastructure comes down to reproducible slim Docker images, right-sized GPU SKUs matched to VRAM and HBM bandwidth, NVMe-backed sharded data I/O, and spot-safe resumable checkpointing.`,
    code: {
      title: "Spot-safe SIGTERM handler for graceful PyTorch checkpointing",
      language: "python",
      code: `import signal, sys

preempted = False

def handle_sigterm(signum, frame):
    global preempted
    print("SIGTERM received (spot preemption warning) — flagging checkpoint flush!")
    preempted = True

signal.signal(signal.SIGTERM, handle_sigterm)

for step in range(1, 5):
    if preempted:
        print(f"Saving emergency checkpoint at step {step} and exiting cleanly.")
        sys.exit(0)
    print(f"Training step {step} complete.")`,
      explanation: "Catches cloud preemption signals so the training loop flushes an atomic checkpoint before VM termination.",
    },
    diagram: {
      title: "Docker And Cloud GPUS — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  DF["Slim CUDA Dockerfile (No Weights)"] --> Reg["Container Registry"]
  Reg --> Pod["GPU Pod (/readyz waits for load)"]
  S3["Object Store (Weights + Shards)"] --> Pod
  Pod -->|SIGTERM| Ckpt["Emergency Checkpoint -> S3"]`,
    },
  },

  "ai-ml-mlops-and-production-ai-monitoring-and-responsible-ai": {
    intro: `Traditional software fails loudly with a 500 stack trace; **ML models fail silently**—returning HTTP 200 with confident, completely wrong predictions while user behavior, upstream schemas, or world events shift underneath them! Production ML monitoring detects **data drift, concept drift, and subgroup degradation** long before business KPIs crash.

| Drift type | Mathematical change | Classic real-world cause | How to catch it |
|---|---|---|---|
| Data / Covariate Drift | $P(X)$ shifts | New app version, seasonal shift, broken sensor | PSI / KS test / embedding distance on inputs |
| Prediction Drift | $P(\\hat{Y})$ shifts | Upstream null bug or calibration shift | Track output histogram & confidence quantiles |
| Concept Drift | $P(Y \\mid X)$ shifts | Fraudsters adapt tactics; inflation shifts prices | Delayed ground-truth labels + proxy metrics |`,
    prereq: `Probability distributions, precision/recall, and data pipelines.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| PSI (Population Stability Index) | Read $\\text{PSI} = \\sum (p_i - q_i) \\ln(p_i / q_i)$ | $<0.1$ stable, $\\!0.1\\text{--}0.25$ watch, $>0.25$ major shift |
| Delayed labels | Know fraud/churn labels arrive 7–60 days after prediction | Pair delayed ground truth with fast proxy signals |`,
    foundations: `### Monitoring When Ground Truth Takes 30 Days to Arrive

In credit default or chargeback fraud, you don't learn the true label $Y$ for weeks! Therefore production monitoring runs on **three nested clocks**:
1. **Real-time (minutes)**: Service health (P99 latency, 5xx), **feature integrity** (% nulls, out-of-range values, schema changes), and **output distribution** (% predicted positive, mean score).
2. **Short-term (hours–days)**: **Covariate drift** (PSI on top features, embedding centroid shift) and **proxy feedback** (user edits, overrides, thumbs-down, escalation rates).
3. **Delayed ground truth (weeks)**: True precision/recall/AUC, calibration error (ECE), and **subgroup fairness parity** across demographics or regions.`,
    concepts: [
      {
        title: "Measuring drift without alert fatigue (PSI & feature importance weighting)",
        body: `If you put a statistical hypothesis test ($p < 0.05$) on 200 raw features at 1M rows/day, **every single feature triggers a false alarm every day** because huge $N$ makes tiny irrelevant shifts statistically significant! Monitor **effect size (PSI / Wasserstein distance)** weighted by **top-10 most important features** and **prediction distribution shift**.

\`\`\`widget
{"kind":"aisafety","preset":"fairness"}
\`\`\`

**Predict → Test → Explain.** Inspect subgroup error disparities in the Responsible AI lab: a model can hold steady at 92% overall accuracy while silently degrading by 15% on one newly onboarded region or demographic slice—aggregate dashboards completely hide it!

> **Common traps.** Auto-retraining a model blindly on a cron schedule every Sunday! If an upstream data bug corrupted Tuesday's logs, blind auto-retraining bakes the bug straight into your new production weights. Always gate retraining behind **automated data + slice-eval checks**.`,
      },
      {
        title: "Training-serving skew: the #1 silent accuracy killer",
        body: `Skew happens when offline training computes a feature differently from online serving (e.g., training uses exact SQL \`AVG(30d)\` while serving approximates it or misses timezone conversion). Log **exact serving feature vectors** at inference time and compare them directly against offline training joins!`,
      },
      {
        title: "Responsible AI guardrails in production",
        body: `Production responsibility is operational, not a slide deck: maintain an up-to-date **Model Card** (intended use, out-of-scope uses, subgroup metrics), enforce **PII redaction** in inference logs, track **subgroup error disparities**, and keep a tested **kill-switch / human-fallback path** if drift breaches critical thresholds.`,
      },
    ],
    worked: [
      {
        title: "Computing PSI to catch a broken mobile-app feature release",
        body: `**Feature:** \`session_duration_sec\` bucketed into 3 bins:
- Training baseline $q = [0.50, 0.35, 0.15]$.
- Live today $p = [0.82, 0.14, 0.04]$ (new iOS build started reporting milliseconds vs seconds or zeros!).
- $\\text{PSI} = (0.82-0.50)\\ln\\frac{0.82}{0.50} + (0.14-0.35)\\ln\\frac{0.14}{0.35} + (0.04-0.15)\\ln\\frac{0.04}{0.15} = 0.158 + 0.192 + 0.145 = \\mathbf{0.495} \\gg 0.25$.
Alert fires within 10 minutes—catching the broken telemetry **before** the model loses revenue all week!`,
      },
      {
        title: 'Diagnosing silent concept drift vs. covariate shift when ground-truth labels arrive 30 days late',
        body: `**Setup.** A loan-default model only learns true 30-day defaults a month later.
- **Day 1 (Early warning — Covariate Shift):** Monitor input feature PSI and **prediction score distribution shift** (e.g., mean predicted default rate jumps from 4.2% to 7.8%).
- **Day 30 (Ground Truth — Concept Drift):** Once actual labels mature, join \`prediction_id\` to outcomes and track **rolling cohort calibration & PR-AUC**. If input distributions stayed flat (PSI < 0.05) yet actual default rate doubled (macroeconomic recession), that is pure **concept drift** ($P(Y|X)$ changed) requiring immediate retraining.`,
      },
    ],
    exam: [
      {
        question: "Why do p-value tests (like standard KS tests) cause severe alert fatigue on high-volume production ML streams?",
        answer: "With millions of daily rows, even a tiny, practically meaningless 0.1% shift produces $p < 0.001$. Production monitors use effect-size metrics (like PSI or Wasserstein distance) focused on high-importance features and output shifts.",
      },
      {
        question: "What is the difference between covariate (data) drift and concept drift?",
        answer: "Covariate drift means the input distribution $P(X)$ changed while the true input-output relationship $P(Y|X)$ stayed the same. Concept drift means the actual relationship $P(Y|X)$ changed (e.g., consumer behavior or fraud tactics shifted).",
      },
      {
        question: 'Why must every production prediction log its **exact input feature vector + model version + prediction_id** at serving time?',
        answer: 'Without serving-time feature logging, reconstructing what the model saw 30 days ago requires joining against mutable production databases (causing **training-serving skew** and time-travel bugs). Immutable prediction logs enable exact offline replay, drift detection, shadow comparison, and clean next-generation training data.',
      },
    ],
    cheat: [
      "ML models fail silently with HTTP 200—monitor feature integrity, prediction drift, and delayed ground truth.",
      "Use effect-size metrics (PSI > 0.25) on top features, not raw p-values on 200 columns.",
      "Always slice metrics by region/platform/demographic so subgroup failures never hide behind global averages.",
      "Never auto-retrain without automated data-validation and slice-regression gates.",

      'Trap to avoid — Auto-retraining a model blindly on a cron schedule every Sunday!',

      'With millions of daily rows, even a tiny, practically meaningless 0.1% shift produces $p < 0.001$.',
    ],
    recap: `Production ML monitoring catches silent decay early by watching feature integrity and prediction distributions in real time, tracking effect-size drift on key inputs, auditing subgroup fairness, and gating every retrain.`,
    code: {
      title: "Compute Population Stability Index (PSI) for production drift alerts",
      language: "python",
      code: `import math

def compute_psi(expected: list[float], actual: list[float], eps: float = 1e-6) -> float:
    psi = 0.0
    for q, p in zip(expected, actual):
        q, p = max(q, eps), max(p, eps)
        psi += (p - q) * math.log(p / q)
    return psi

psi = compute_psi([0.50, 0.35, 0.15], [0.82, 0.14, 0.04])
status = "CRITICAL DRIFT" if psi > 0.25 else ("WATCH" if psi > 0.10 else "STABLE")
print(f"PSI = {psi:.3f} -> {status}")`,
      explanation: "Implements the industry-standard PSI effect-size detector for binned production features or model score distributions.",
    },
    diagram: {
      title: "Production Monitoring And Responsible — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Live["Live Predictions + Inputs"] --> RT["Real-Time: Nulls / Schema / Output Dist"]
  Live --> Drift["Daily: PSI on Top Features + Proxies"]
  GT["Delayed Ground Truth"] --> Perf["True Accuracy + Calibration + Fairness Slices"]
  Perf -->|Degraded| Gate["Gated Retrain / Rollback"]`,
    },
  },

  "ai-ml-mlops-and-production-ai-interpretability-and-explainability": {
    intro: `"The neural network said deny the loan" is illegal in regulated finance, useless to a doctor, and dangerous when your model secretly learned a shortcut (like classifying wolves by **snow in the background** instead of the wolf!). **Interpretability & Explainability (XAI)** cracks open both tabular and deep models so you can debug spurious correlations, satisfy regulators, and build human trust.

| Method | Scope | Works on | Key limitation |
|---|---|---|---|
| Intrinsic (Linear / GAM / Shallow Tree) | Global + exact local | Tabular | Lower capacity on raw images/text |
| Permutation Importance | Global feature rank | Any model | Misleading when features are strongly correlated |
| SHAP (Shapley Values) | Consistent local + global | Fast exact on trees (TreeSHAP) | Slow & sensitive to correlation on black-box KernelSHAP |
| Mechanistic / Probing / Circuits | Internal neural features | Transformers / CNNs | Research-heavy, active frontier |`,
    prereq: `Decision trees, gradients, and conditional probability.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Local vs Global | Explain one specific prediction vs **overall model behavior** | Loan applicants need local reasons; auditors need global behavior |
| Correlation $\\neq$ Causation | Remember SHAP explains **what the model used**, not real-world cause | High SHAP on "zip code" doesn't mean moving fixes credit risk |`,
    foundations: `### Shapley Values: Fair Credit Assignment From Game Theory

SHAP treats every input feature as a "player" in a cooperative game whose payout is the model's prediction $f(x) - \\mathbb{E}[f(X)]$. A feature's Shapley value $\\phi_i$ is its average marginal contribution across all possible subsets $S$ of other features:
$$\\phi_i = \\sum_{S \\subseteq F \\setminus \\{i\\}} \\frac{|S|!(|F|-|S|-1)!}{|F|!} \\big[f(S \\cup \\{i\\}) - f(S)\\big]$$
SHAP satisfies **Local Accuracy**: $\\sum_i \\phi_i + \\mathbb{E}[f(X)] = f(x)$—the feature contributions add up **exactly** to the prediction! For tree ensembles (XGBoost/LightGBM), **TreeSHAP** computes exact Shapley values in polynomial time instead of exponential $\\!2^{|F|}$.

### Why Saliency Maps Can Lie (Sanity Checks)

A famous study proved that several popular gradient/saliency heatmaps looked almost identical even after **randomizing the CNN's weights**—they were just acting as edge detectors! Always validate explainers with **faithfulness checks** (if masking the top-highlighted pixels/tokens doesn't drop confidence, the explanation is fake!).`,
    concepts: [
      {
        title: "TreeSHAP, Partial Dependence, and correlated-feature traps",
        body: `When two features are highly correlated (e.g., \`square_feet\` and \`num_rooms\`), naive permutation importance splits credit awkwardly or generates impossible synthetic combinations (a 10-bedroom, 200 sq-ft house!). Always check feature correlations and compare **Partial Dependence Plots (PDP)** with **ICE curves** (individual lines) to spot hidden subgroup interactions.

\`\`\`widget
{"kind":"treesensemble","preset":"split"}
\`\`\`

**Predict → Test → Explain.** Inspect how a decision tree partitions features in the lab: notice why **TreeSHAP** is exact and fast—it traces every root-to-leaf path directly without hallucinating impossible out-of-distribution inputs.

> **Common traps.** Showing raw SHAP log-odds directly to non-technical end users! Translate the top 2–3 drivers into plain, actionable **counterfactuals** ("Increasing your savings buffer by \$800 would flip this decision").`,
      },
      {
        title: "Counterfactual explanations and actionable recourse",
        body: `A **counterfactual** answers: "What is the smallest realistic change to input $x$ that flips the model's decision?" Unlike passive attribution scores, counterfactuals give users actionable recourse—and instantly expose unfairness if flipping a protected proxy flips the decision.`,
      },
      {
        title: "From post-hoc heatmaps to Sparse Autoencoders (SAEs) in LLMs",
        body: `In LLMs, individual neurons are **polysemantic** (one neuron fires for both French verbs and HTML tags due to superposition). **Sparse Autoencoders (SAEs)** decompose hidden activations into clean, monosemantic interpretable features—letting researchers locate and even steer specific concepts like sycophancy or refusal.`,
      },
    ],
    worked: [
      {
        title: "Catching a hospital-tag shortcut in a chest X-ray classifier",
        body: `**Situation.** A pneumonia CNN scores **97% AUC** on validation, yet drops to **61% AUC** at a new hospital!

**Diagnosis via faithful occlusion / Grad-CAM + mask test:**
- Top attributed region wasn't the lungs—it was a tiny metallic **"PORTABLE"** text marker in the top-left corner! (Sicker ICU patients got portable X-rays.)
- Masking out the corner dropped accuracy from 97% $\\to$ 64%, confirming the shortcut.

**Fix.** Crop/mask border text markers and retrain across multi-hospital cohorts—genuine lung-focused AUC rises to 89% and generalizes to new hospitals!`,
      },
      {
        title: 'Verifying SHAP\'s local additivity property on a credit-scoring decision',
        body: `**Baseline log-odds:** $\\phi_0 = -1.50$ (base default odds).
**Feature SHAP contributions for Applicant #42:**
- \`missed_payments = 2\`: $\\phi_1 = +1.10$
- \`utilization = 0.88\`: $\\phi_2 = +0.65$
- \`tenure_years = 8\`: $\\phi_3 = -0.35$
**Exact Additivity Check:** $\\phi_0 + \\phi_1 + \\phi_2 + \\phi_3 = -1.50 + 1.10 + 0.65 - 0.35 = \\mathbf{-0.10} = f(x)$ identically! Every single prediction is decomposed with zero unexplained residual.`,
      },
    ],
    exam: [
      {
        question: "What does the 'Local Accuracy' (additivity) property of SHAP guarantee?",
        answer: "For any individual prediction $x$, the base expected value $\\mathbb{E}[f(X)]$ plus the sum of all feature SHAP values $\\sum_i \\phi_i$ equals the exact model output $f(x)$.",
      },
      {
        question: "Why can SHAP or permutation importance never prove real-world causality?",
        answer: "Explainability methods only quantify how much a **trained model** relies on each feature to make predictions—they faithfully reflect correlations and shortcuts learned by the model, not true causal mechanisms in the world.",
      },
      {
        question: 'Why can default TreeSHAP/permutation importance still mislead you when two input features (`annual_income` and `monthly_income`) are 99% collinear?',
        answer: 'Collinear features split importance credit between them (each looks half as important as it really is), and interventional permutation creates impossible out-of-distribution combinations (e.g., high annual income paired with $0 monthly income). Group correlated features or use conditional/causal attribution before drawing policy conclusions.',
      },
    ],
    cheat: [
      "Prefer intrinsically interpretable models (linear/GAM/shallow trees) when accuracy is within ~1% of black boxes.",
      "Use TreeSHAP for fast exact attributions on GBDTs; watch out for correlated features.",
      "Verify every deep-learning heatmap with a faithfulness perturbation test (mask top regions -> confidence must drop).",
      "Give end users actionable counterfactuals, and remember: XAI explains the **model**, not real-world causality.",

      'Trap to avoid — Showing raw SHAP log-odds directly to non-technical end users!',

      'For any individual prediction $x$, the base expected value $\\mathbb{E}[f(X)]$ plus the sum of all feature SHAP values $\\sum_i \\phi_i$ equals the exact model.',
    ],
    recap: `Explainability is both a debugging scalpel (catching spurious shortcuts before deployment) and a trust contract—use TreeSHAP, faithfulness-checked attributions, and actionable counterfactuals while never confusing model reliance with causality.`,
    code: {
      title: "Faithfulness occlusion check for any black-box classifier",
      language: "python",
      code: `def occlusion_importance(predict_prob, x: list[float], baseline: list[float]) -> list[float]:
    base_p = predict_prob(x)
    drops = []
    for i in range(len(x)):
        x_masked = x.copy()
        x_masked[i] = baseline[i]
        drops.append(round(base_p - predict_prob(x_masked), 4))
    return drops

# Toy model: relies heavily on feature 1, ignores feature 2
model = lambda v: 1.0 / (1.0 + 2.71828 ** -(0.2 * v[0] + 2.5 * v[1] + 0.0 * v[2]))
print("Confidence drop per feature:", occlusion_importance(model, [1.0, 1.0, 5.0], [0.0, 0.0, 0.0]))`,
      explanation: "Directly measures how much prediction confidence drops when each feature is replaced by its baseline—a ground-truth faithfulness check.",
    },
    diagram: {
      title: "Production Interpretability And Explainability — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Pred["Model Prediction f(x)"] --> Type{"Model Family?"}
  Type -->|GBDT / Tabular| SHAP["Exact TreeSHAP + Counterfactuals"]
  Type -->|CNN / ViT| Occ["Grad-CAM + Faithfulness Mask Check"]
  Type -->|LLM| SAE["Probing / Sparse Autoencoders"]`,
    },
  },

  "ai-ml-mlops-and-production-ai-inference-optimization": {
    intro: `Raw PyTorch eager mode leaves **60–80% of your GPU's performance on the table** because of Python dispatch overhead, redundant memory round-trips, and unquantized weights. **Inference optimization** systematically attacks the hardware roofline—using **operator fusion (\`torch.compile\` / TensorRT)**, **quantization (FP8 / INT4)**, **KV caching & FlashAttention**, and **speculative decoding** to cut latency and GPU bills by 3–10x.

| Optimization | Bottleneck attacked | Typical speedup | Quality impact |
|---|---|---|---|
| \`torch.compile\` / TensorRT | Python & HBM kernel-launch overhead | 1.5x–3x | Zero (exact) |
| FlashAttention + PagedAttention | $O(T^2)$ HBM attention + KV fragmentation | 2x–5x throughput | Zero (exact) |
| FP8 / AWQ INT4 Quantization | HBM memory bandwidth & VRAM | 2x–3.5x decode | Negligible (<1% if calibrated) |
| Speculative Decoding | Sequential 1-token-per-step decode | 2x–3x latency | **Zero** (mathematically lossless!) |`,
    prereq: `GPU memory hierarchy (SRAM vs HBM), Transformer prefill vs decode, and quantization.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Arithmetic intensity | Compute $\\text{FLOPs} / \\text{Bytes moved}$ | Low intensity = memory-bound; high intensity = compute-bound |
| Kernel fusion | Combine \`MatMul -> Bias -> GELU\` into 1 SRAM pass | Avoids writing intermediate tensors back to slow HBM |`,
    foundations: `### The Roofline Model: Profile Before Optimizing!

Every GPU has two physical ceilings: **Peak Compute** (e.g., H100 = 989 TFLOP/s BF16) and **HBM Memory Bandwidth** (H100 = 3.35 TB/s). Their ratio—the **ridge point** ($989 / 3.35 \\approx 295$ FLOPs/byte)—tells you everything:
- **LLM Prefill (long prompt) / Large-Batch Vision**: High arithmetic intensity $\\implies$ **Compute-bound** (optimize with FP8 Tensor Cores, FlashAttention, prefix caching).
- **LLM Decode (small batch)**: Reads 140 GB of weights just to do $\\!2N$ FLOPs per token ($\\sim 1$ FLOP/byte $\\ll 295$!) $\\implies$ **Memory-bandwidth-bound** (optimize with INT4/FP8 weight quantization, GQA, continuous batching, and speculative decoding).

### Disaggregated Prefill & Decode Serving

In high-QPS LLM clusters, mixing heavy compute-bound **prefill** requests with memory-bound **decode** tokens on the same GPU causes decode stutter (every time a 10K-token prompt arrives, streaming pauses for 400 ms!). Modern engines (**DistServe / vLLM Disaggregated**) separate prefill GPUs from decode GPUs—hitting both ultra-low TTFT and silky-smooth TPOT simultaneously.`,
    concepts: [
      {
        title: "Attacking the decode memory wall: quantization + batching + speculative decoding",
        body: `Think of a GPU during batch-1 LLM decoding like a Ferrari stuck in single-lane traffic: 99% of compute units sit idle waiting for weights to stream from HBM! Quantizing weights shrinks traffic 4x, batching serves 32 users per weight-read, and speculative decoding verifies 5 drafted tokens per weight-read.

\`\`\`widget
{"kind":"mlopsserve","preset":"quant"}
\`\`\`

**Predict → Test → Explain.** Compare FP16 vs FP8 vs INT4 at batch 1 vs batch 32 in the serving lab. Notice how INT4 gives massive speedup at small batches (bandwidth-bound), while FP8 Tensor Cores shine at larger batches (compute-bound).

> **Common traps.** Benchmarking GPU latency in PyTorch without calling \`torch.cuda.synchronize()\`! CUDA launches kernels asynchronously—timing without \`synchronize()\` measures only the 0.05 ms Python dispatch time instead of the actual 45 ms GPU execution!`,
      },
      {
        title: "Graph compilation: ONNX Runtime, TensorRT, and torch.compile",
        body: `In eager PyTorch, \`y = F.gelu(x + bias)\` launches two separate GPU kernels and writes \`x + bias\` to slow HBM memory just to read it back immediately. \`torch.compile(model, mode="reduce-overhead")\` fuses elementwise ops via Triton kernels and captures **CUDA Graphs** to eliminate CPU launch overhead completely.`,
      },
      {
        title: "Prefix caching & chunked prefill",
        body: `**Chunked Prefill** slices giant incoming prompts into 512-token pieces interleaved with ongoing decode batches so long prompts never stall streaming users. Combined with **Automatic Prefix Caching (RadixAttention)**, shared system prompts and few-shot blocks skip prefill entirely.`,
      },
    ],
    worked: [
      {
        title: "Roofline sanity-check: theoretical max tok/s of Llama-3-8B on an A100 (2 TB/s)",
        body: `**Model size:** 8B params.
- **FP16 (16 GB weights):** Max theoretical batch-1 decode speed = $\\frac{2{,}000\\text{ GB/s}}{16\\text{ GB}} = \\mathbf{125\\text{ tok/s}}$ (real-world ~75–85% efficiency $\\approx \\mathbf{95\\text{ tok/s}}$).
- **AWQ INT4 (4.5 GB weights):** Max theoretical speed = $\\frac{2{,}000\\text{ GB/s}}{4.5\\text{ GB}} = \\mathbf{444\\text{ tok/s}}$ (real-world $\\approx \\mathbf{280\\text{ tok/s}}$).
If your INT4 8B server is only delivering 40 tok/s on an A100, you instantly know you have a Python/kernel bottleneck—not a hardware limit!`,
      },
      {
        title: 'Computing exact speedup of Speculative Decoding (draft 1B + target 70B)',
        body: `**Setup.** Target 70B takes \`40 ms/token\`; tiny 1B draft model takes \`2 ms/token\` and proposes $K = 5$ draft tokens (\`10 ms\`). Target 70B verifies all 5 tokens in **one parallel forward pass** (\`42 ms\`, nearly identical to 1 token because decoding is memory-bandwidth bound!).
- If average acceptance is 4 tokens per cycle (+1 bonus token = 5 tokens in \`52 ms\`): effective latency drops from \`40 ms/tok\` to **10.4 ms/tok (3.8× speedup)** with **100% mathematically identical output distribution** to the 70B model!`,
      },
    ],
    exam: [
      {
        question: "Why is autoregressive LLM decoding memory-bandwidth bound at small batch sizes?",
        answer: "Generating one token requires streaming every single model weight from HBM into SRAM while performing only ~2 FLOPs per parameter—an arithmetic intensity (~1 FLOP/byte) hundreds of times below modern GPU ridge points.",
      },
      {
        question: "Why must you call torch.cuda.synchronize() before stopping a timer when benchmarking GPU inference?",
        answer: "PyTorch executes CUDA kernels asynchronously on the GPU while returning control to Python immediately; without synchronize(), the timer only measures CPU launch overhead rather than actual GPU completion time.",
      },
      {
        question: 'Why does **PagedAttention** (vLLM) increase LLM serving concurrency by 2–4× compared to naive contiguous KV-cache allocation?',
        answer: 'Naive serving pre-allocates a contiguous VRAM buffer for `max_seq_len` (e.g., 32K tokens) per request even if the user only generates 200 tokens — wasting 60–80% of GPU memory on internal fragmentation! PagedAttention divides KV caches into small non-contiguous 16-token blocks (just like OS virtual memory pages), slashing waste to <4% and enabling copy-on-write prefix sharing across requests.',
      },
    ],
    cheat: [
      "Always check the roofline first: prefill = compute-bound; small-batch decode = memory-bandwidth-bound.",
      "Theoretical batch-1 decode ceiling = HBM Bandwidth (GB/s) / Model Weight Size (GB).",
      "Use `torch.compile`/TensorRT for kernel fusion + CUDA Graphs, and always `torch.cuda.synchronize()` in benchmarks.",
      "Combine FP8/AWQ + continuous batching + prefix caching + speculative decoding for 5–10x faster serving.",

      'Trap to avoid — Benchmarking GPU latency in PyTorch without calling `torch.cuda.synchronize()`!',

      'Generating one token requires streaming every single model weight from HBM into SRAM while performing only ~2 FLOPs per parameter—an arithmetic intensity (~1.',
    ],
    recap: `Inference optimization isn't guesswork—compute the hardware roofline to see whether you're compute-bound or memory-bound, then apply fusion, quantization, KV/prefix caching, and speculative decoding to approach physical hardware limits.`,
    code: {
      title: "Roofline theoretical decode tok/s calculator across GPUs and dtypes",
      language: "python",
      code: `def max_decode_tps(params_b: float, bytes_per_param: float, hbm_gb_s: float, eff: float = 0.75) -> float:
    weight_gb = params_b * bytes_per_param
    return (hbm_gb_s / weight_gb) * eff

for name, bw in [("L4 (300 GB/s)", 300), ("A100 (2000 GB/s)", 2000), ("H100 (3350 GB/s)", 3350)]:
    print(f"{name:17s} | 8B FP16: {max_decode_tps(8, 2.0, bw):5.0f} tok/s | 8B INT4: {max_decode_tps(8, 0.55, bw):5.0f} tok/s")`,
      explanation: "Calculates realistic single-stream decode speed ceilings from GPU HBM bandwidth and quantized weight footprint.",
    },
    diagram: {
      title: "And Production Inference Optimization — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Prof["Profile Roofline"] --> Bound{"Compute or Memory Bound?"}
  Bound -->|Compute (Prefill/Vision)| Comp["FP8 Tensor Cores + FlashAttn + Prefix Cache"]
  Bound -->|Memory (LLM Decode)| Mem["INT4/FP8 + Cont. Batch + Speculative Decode"]`,
    },
  },

  "ai-ml-mlops-and-production-ai-feature-stores-in-production": {
    intro: `One of the nastiest bugs in production ML is **training-serving skew**: your data scientist writes a Pandas rolling-average script for training, a backend engineer rewrites it in Go/SQL for serving, and subtle edge-case differences quietly tank live accuracy by 8%! A **Feature Store** provides a **single source of truth** for feature definitions, serving both **point-in-time historical joins** for training and **sub-10 ms online lookups** for inference.

| Store tier | Storage engine | Latency | Used by |
|---|---|---|---|
| Offline Store | Parquet / Iceberg / BigQuery / Snowflake | Seconds–minutes (bulk) | Point-in-time training dataset generation & batch scoring |
| Online Store | Redis / DynamoDB / ScyllaDB | **1–10 ms** (key-value) | Real-time fraud, recs, pricing APIs |
| Feature Registry | Git-versioned definitions (Feast / Tecton) | Metadata | Shared discovery, lineage & zero-skew reuse |`,
    prereq: `SQL joins, timestamps, and data leakage concepts.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Point-in-time (ASOF) join | Join each label row at $t$ strictly to features known at $\\le t$ | Joining latest values leaks future data into past training rows! |
| Feature freshness | Match batch (daily), streaming (10s), or on-demand (0ms) | Don't build Kafka streaming for a feature that only changes daily |`,
    foundations: `### Point-in-Time Correctness (Preventing Time-Travel Leakage)

Suppose you train a fraud model on transactions from January using \`user_chargeback_count\`. If you run a naive \`JOIN users ON user_id\`, you attach the user's **March** chargeback count to a **January** transaction—leaking the future! An **ASOF / Point-in-Time join** fetches the exact feature value as it existed at \`transaction.timestamp\` (never a millisecond later).

### When You Actually Need a Feature Store (And When You Don't!)

Don't blindly adopt heavy infrastructure for 1 model and 5 simple SQL columns! A Feature Store pays off massively when: (1) **multiple models share features** (e.g., user 7-day activity used by fraud, recs, and churn), (2) you need **low-latency online serving** of windowed aggregations (like \`txns_in_last_10_min\`), or (3) **training-serving skew** keeps burning your team.`,
    concepts: [
      {
        title: "Eliminating training-serving skew and temporal leakage",
        body: `By authoring each feature transformation **once** in the Feature Store registry and materializing it identically into both the Offline Store (for historical ASOF joins) and the Online Store (for real-time lookup), offline training and online serving see bit-for-bit identical logic.

\`\`\`widget
{"kind":"datapipeline","preset":"stream"}
\`\`\`

**Predict → Test → Explain.** Switch between **Batch**, **Streaming**, and **Leakage** views in the data pipeline lab to see how event-time windows prevent future leakage while keeping real-time fraud features fresh within seconds.

> **Common traps.** Using **processing time** instead of **event time** when materializing streaming features! If a Kafka consumer lags by 5 minutes during a traffic spike, processing-time windows corrupt historical replay and cause severe skew.`,
      },
      {
        title: "Three freshness tiers: Batch, Streaming, and Request-Time",
        body: `- **Batch** (hourly/daily Spark/SQL): \`user_90d_avg_spend\`—cheap and simple.
- **Streaming** (Flink/Kafka sliding windows): \`failed_logins_last_5m\`—critical for fraud/abuse.
- **On-Demand / Request-Time**: \`distance(user_gps, merchant_gps)\`—computed live from request payload + online store features.`,
      },
      {
        title: "Online-store SLAs, TTLs, and missing-entity defaults",
        body: `Redis caches restart and brand-new users have no history! Define explicit **TTLs** (so stale user counters expire instead of staying frozen forever) and deterministic **cold-start defaults** that match the exact missing-value encoding used during training.`,
      },
    ],
    worked: [
      {
        title: "Tracing a point-in-time ASOF join on user risk scores",
        body: `**Feature log for User 7:**
- \`10:00\` $\\to$ \`failed_txns_1h = 0\`
- \`10:15\` $\\to$ \`failed_txns_1h = 3\`
- \`10:45\` $\\to$ \`failed_txns_1h = 5\`

**Training label event:** Transaction at \`10:20\`.
- **Naive latest join** attaches \`5\` (**LEAKAGE!** \`10:45\` hadn't happened yet!).
- **Point-in-Time ASOF join** (\`feature_ts <= 10:20\`) attaches **\`3\`** (from \`10:15\`)—matching exact real-world serving reality!`,
      },
      {
        title: 'Eliminating training-serving skew between Pandas batch code and Go serving code',
        body: `**Incident.** Data scientists wrote \`tx_count_24h\` in Python (inclusive of current row, UTC-5), while backend engineers reimplemented it in Go (exclusive of current row, UTC). Online AUC dropped 9 points below offline validation!
**Feature Store fix:** Define the feature transformation **once** declaratively, materialize it to both the **Offline Store** (Iceberg/Parquet for point-in-time training joins) and the **Online Store** (Redis/DynamoDB for <5 ms serving lookups), and run automated **offline-vs-online parity checks** on logged serving snapshots.`,
      },
    ],
    exam: [
      {
        question: "What problem does a point-in-time (ASOF) join solve when building ML training sets?",
        answer: "It joins each labeled event strictly with feature values recorded at or before the event's timestamp, preventing future information from leaking backward into historical training rows.",
      },
      {
        question: "Why does a Feature Store maintain two separate storage engines (Offline + Online)?",
        answer: "Training requires scanning billions of historical rows with high throughput (columnar Parquet/Iceberg), while real-time serving requires single-entity lookups in under 10 ms (low-latency key-value Redis/DynamoDB).",
      },
      {
        question: 'Why does a Feature Store maintain TWO physical storage engines (an Offline columnar store and an Online key-value store) instead of querying Snowflake/BigQuery directly at serving time?',
        answer: 'Analytical warehouses (Snowflake/BigQuery/Parquet) optimize for scanning terabytes in seconds (throughput), with 300 ms–5 s query latency — far too slow for a 30 ms real-time fraud or ranking SLA. An Online key-value store (Redis/DynamoDB) serves single-entity lookups `user_id -> feature_vector` in **1–3 ms** at 50,000+ QPS.',
      },
    ],
    cheat: [
      "Feature Stores eliminate training-serving skew by defining each feature once for both offline and online use.",
      "Always use Point-in-Time (ASOF) joins on event timestamps—never join latest mutable tables for training.",
      "Use the simplest freshness tier that works: Batch -> Streaming -> On-Demand.",
      "Don't over-engineer a Feature Store for 1 model; adopt it when shared features or low-latency windows hurt.",

      'Trap to avoid — Using **processing time** instead of **event time** when materializing streaming features!',

      'It joins each labeled event strictly with feature values recorded at or before the event',
    ],
    recap: `Feature stores bridge the gap between offline data warehouses and sub-10 ms production inference—enforcing point-in-time correctness, shared reusable definitions, and consistent cold-start defaults.`,
    code: {
      title: "Exact Point-in-Time (ASOF) feature join in pure Python",
      language: "python",
      code: `from bisect import bisect_right

def asof_join(feature_log: list[tuple[int, float]], query_ts: int, default: float = -1.0) -> float:
    # feature_log must be sorted by timestamp: [(ts, val), ...]
    timestamps = [ts for ts, _ in feature_log]
    idx = bisect_right(timestamps, query_ts) - 1
    return feature_log[idx][1] if idx >= 0 else default

log = [(1000, 0.0), (1015, 3.0), (1045, 5.0)]
print("At 10:20 (correct ASOF):", asof_join(log, 1020))  # 3.0
print("At 09:50 (cold start):  ", asof_join(log, 950))   # -1.0`,
      explanation: "Binary-searches sorted event-time logs to return the latest feature value known at or before query_ts, with zero future leakage.",
    },
    diagram: {
      title: "Feature Stores In Production — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Def["Single Feature Definition"] --> Off["Offline Store (Parquet/Iceberg)"]
  Def --> On["Online Store (Redis <10ms)"]
  Off -->|ASOF Point-in-Time Join| Train["Leak-Free Training Set"]
  On -->|Key Lookup| Serve["Real-Time Inference API"]`,
    },
  },

  "ai-ml-mlops-and-production-ai-end-to-end-ml-projects": {
    intro: `Most ML projects never reach production—not because the model's AUC was 0.01 too low, but because the team spent 6 weeks tuning a deep neural network before verifying **whether the business actually needed ML**, **whether data was clean**, or **how predictions would connect to a real action**. Shipping end-to-end ML follows a disciplined vertical-slice loop: **Problem $\\to$ Metric $\\to$ Dumb Baseline $\\to$ Thin Working Pipeline $\\to$ Iterate**.

| Phase | Common beginner mistake | High-leverage engineering habit |
|---|---|---|
| 1. Framing | "Let's train a model on our data!" | Define exact decision, action, and business KPI first |
| 2. Baseline | Jump straight to fine-tuning a 70B LLM | Ship a heuristic / logistic / LightGBM baseline on Day 2 |
| 3. Pipeline | Notebook-only prototype with leaked splits | Build thin end-to-end serving + eval loop early |
| 4. Iteration | Tune hyperparams blindly | Do error analysis on top failure buckets; fix data first! |`,
    prereq: `ML metrics, data pipelines, and basic serving concepts.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Offline vs Online metric | Connect AUC/F1 to real business revenue/cost | A +2% AUC bump that adds 800 ms latency can **lose** revenue! |
| Vertical slice | Ship a minimal end-to-end pipeline before optimizing the model | Surfaces schema, latency, and permission blockers on Week 1 |`,
    foundations: `### The "Dumb Baseline First" Law

Before training **any** complex model, measure two baselines on your exact test split:
1. **Zero-ML Heuristic**: e.g., predict most popular items, flag transactions >\$500 from new accounts, or use BM25 keyword search.
2. **Simple Fast Model**: Logistic Regression / LightGBM (tabular) or zero-shot prompt (NLP).

Often the heuristic captures **70% of the business value in 2 hours**—and gives you an ironclad benchmark so you know whether a complex neural architecture is genuinely earning its maintenance cost!

### Data-Centric Iteration Loop

Once the thin end-to-end pipeline is running, spend 70% of iteration time on **data quality, label consistency, and error analysis** rather than swapping model architectures: inspect the 30 highest-confidence errors, fix mislabeled examples, add missing signals, and watch metrics jump.`,
    concepts: [
      {
        title: "Translating business goals into asymmetric ML decision thresholds",
        body: `A model outputs a probability $p \\in [0, 1]$, NOT a business decision! Converting $p$ into an action requires setting an explicit **cost-weighted threshold** (e.g., blocking a legitimate \$200 checkout costs \$30 in lost margin/trust, while missing a fraudulent order costs \$200$\\implies$ optimal threshold is far below 0.50).

\`\`\`widget
{"kind":"mlmetrics","preset":"cost"}
\`\`\`

**Predict → Test → Explain.** Adjust the False-Negative vs False-Positive dollar costs in the metrics lab and watch the optimal decision threshold shift away from \`0.50\`—often saving more money than 3 weeks of model architecture tuning!

> **Common traps.** Optimizing an offline proxy metric that doesn't match online product value (e.g., maximizing click-through rate rewards clickbait and hurts 30-day user retention). Always pair your primary metric with **guardrail metrics** (latency, bounce rate, false-positive rate).`,
      },
      {
        title: "Designing the feedback flywheel before launch",
        body: `Great ML products get smarter every week automatically. Design **natural user feedback hooks** into the UI at launch (accept/reject, flag wrong category, manual override) and log \`(prediction_id, input_features, model_version, user_action)\` so every week of production usage generates clean labeled training data.`,
      },
      {
        title: "Operational readiness checklist before flipping to 100%",
        body: `Before full rollout, verify: (1) shadow test passed latency/error SLOs, (2) fallback heuristic tested when model times out, (3) drift & slice dashboards live, (4) one-click rollback verified, and (5) ownership runbook written.`,
      },
    ],
    worked: [
      {
        title: "Scoping a 4-week support-ticket auto-routing project",
        body: `**Week 1 (Frame + Thin Slice):** Audit 200 tickets $\\to$ discover 18% of historical labels are inconsistent! Fix label guidelines for top 8 queues; deploy regex + TF-IDF + Logistic Regression baseline in shadow mode (76% accuracy, 4 ms).

**Week 2–3 (Upgrade + Thresholding):** Upgrade to fine-tuned DeBERTa/embedding classifier (89% accuracy). Set **confidence threshold = 0.85**: auto-route the confident 78% of tickets (at **96% precision!**) and send the ambiguous 22% to human triage.

**Week 4 (Canary + Flywheel):** Canary 10% $\\to$ 100%; every human reassignment logs a high-value hard example for monthly retraining.`,
      },
      {
        title: 'Running a 3-stage launch gate: Shadow Mode → 5% Canary → Full Rollout',
        body: `**Protocol for shipping a new pricing/ranking model safely:**
1. **Shadow Mode (48h):** Mirror live production requests to the new model asynchronously; log latency, error rate, and score distribution without affecting users.
2. **Canary A/B (5% traffic, 7 days):** Measure both primary KPI (conversion) and **guardrail metrics** (p99 latency, crash rate, refund rate) with a pre-registered sample size.
3. **Ramp & Auto-Rollback:** Promote 5% $\\to$ 25% $\\to$ 100% with automated rollback if any guardrail breaches threshold.`,
      },
    ],
    exam: [
      {
        question: "Why should you ship a simple heuristic or linear baseline end-to-end in Week 1 instead of perfecting a deep model in notebooks first?",
        answer: "A thin vertical slice immediately exposes real-world blockers (missing online features, latency limits, label noise, schema bugs) and establishes a concrete baseline so every complex model upgrade must prove real ROI.",
      },
      {
        question: "How does confidence-thresholded abstention ('human fallback') make an 88%-accurate model safe for production?",
        answer: "By only automating high-confidence predictions (e.g., p >= 0.85) where precision exceeds 96% and routing low-confidence edge cases to humans—which simultaneously protects UX and generates labeled hard examples.",
      },
      {
        question: 'Why should your first end-to-end ML milestone be a \'walking skeleton\' (dumb heuristic model deployed through the full real serving + monitoring + evaluation pipeline) in Week 1?',
        answer: 'Most ML project delays come from data plumbing, schema mismatches, auth, latency budgets, and metric definitions — NOT model architecture. Shipping a thin end-to-end skeleton first de-risks all infrastructure immediately and gives a real live baseline against which every subsequent model iteration is measured cleanly.',
      },
    ],
    cheat: [
      "Start with the decision & business metric, never 'let's use a Transformer'.",
      "Ship a dumb heuristic + thin end-to-end vertical slice on Week 1 before optimizing models.",
      "Use confidence thresholding + human fallback to achieve >95% precision on automated traffic.",
      "Instrument a feedback flywheel and guardrail metrics before launch.",

      'Trap to avoid — Optimizing an offline proxy metric that doesn\'t match online product value (e.g., maximizing click-through rate rewards clickbait and hurts 30-day user retention).',

      'A thin vertical slice immediately exposes real-world blockers (missing online features, latency limits, label noise, schema bugs) and establishes a concrete.',
    ],
    recap: `Successful end-to-end ML projects are won by crisp problem framing, fast vertical-slice baselines, data-centric error analysis, cost-aware decision thresholds, and built-in human feedback flywheels.`,
    code: {
      title: "Selective automation: precision vs coverage curve by confidence threshold",
      language: "python",
      code: `preds = [(0.96, 1), (0.91, 1), (0.88, 1), (0.72, 0), (0.64, 1), (0.55, 0)]

for tau in (0.50, 0.70, 0.85):
    auto = [ok for conf, ok in preds if conf >= tau]
    cov = len(auto) / len(preds)
    prec = sum(auto) / max(1, len(auto))
    print(f"threshold={tau:.2f} | coverage={cov:5.1%} | precision={prec:5.1%}")`,
      explanation: "Quantifies the exact trade-off between automation coverage and precision when routing uncertain cases to human review.",
    },
    diagram: {
      title: "End To End Projects — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Prob["1. Business Decision + KPI"] --> Base["2. Heuristic Baseline + Thin Slice"]
  Base --> Err["3. Error Analysis + Data Fixes"]
  Err --> Thr["4. Cost Threshold + Human Fallback"]
  Thr --> Fly["5. Live Flywheel -> Next Iteration"]`,
    },
  },

  "ai-ml-mlops-and-production-ai-ci-and-cd-pipelines-for-ml-systems": {
    intro: `In standard software, CI/CD tests **code** (\`git push -> unit tests -> deploy\`). In ML systems, behavior changes along **three independent axes**: **Code**, **Data**, and **Model Weights**! **CT/CI/CD for ML** adds automated **data-contract tests**, **behavioral & slice model gates**, and **continuous training (CT)** checks so a bad commit or a poisoned nightly dataset can never silently ship to users.

| Pipeline stage | What it tests | Fast failure example |
|---|---|---|
| CI (On PR) | Unit tests, lint, schema checks, 1-batch overfit smoke test | Shape bug or broken tokenizer caught in 45s |
| CT (Training Gate) | Data contract, slice metrics, calibration, latency benchmark | New model drops 8% on iOS slice $\\to$ **BLOCKED** |
| CD (Progressive Rollout) | Shadow $\\to$ Canary 5% $\\to$ 25% $\\to$ 100% + auto-rollback | P99 spikes or null-rate jumps $\\to$ instant revert |`,
    prereq: `GitHub Actions / CI concepts, experiment tracking, and shadow/canary rollouts.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Behavioral ML tests | Write invariance, directional, and minimum-functionality tests | E.g., changing a name shouldn't flip sentiment! |
| Champion vs Challenger | Promote new model only if it beats current prod on **all** gates | Never promote on average accuracy alone |`,
    foundations: `### The Three Categories of Automated ML Tests

Beyond normal unit tests, mature ML CI/CD runs three specialized test suites:
1. **Pre-train smoke tests (in PR CI, <2 min on CPU)**: Assert preprocessing is deterministic, output shapes match, no NaN gradients appear, and the model can overfit 16 toy examples.
2. **Behavioral & directional tests (post-train)**:
   - **Minimum Functionality**: Must pass 100% of obvious golden cases.
   - **Invariance**: Adding whitespace or changing irrelevant metadata must not flip predictions.
   - **Directional**: Doubling loan debt should never **lower** predicted default risk!
3. **Performance & Resource Gates**: Assert new model beats Champion on primary metric, has **zero regression >1% on critical slices**, fits VRAM budget, and meets P99 latency SLO.`,
    concepts: [
      {
        title: "Champion-Challenger automated promotion gates",
        body: `Treat model promotion like a strict merge gate: the Challenger model must beat the live Champion on the held-out golden set, pass all critical slice checks, pass safety/behavioral tests, and meet latency/memory budgets before the CD pipeline even builds a canary rollout.

\`\`\`widget
{"kind":"datapipeline","preset":"schema"}
\`\`\`

**Predict → Test → Explain.** Trigger a schema drift failure in the lab: notice why **data-validation gates** must run **before** expensive GPU training jobs start—catching a corrupted column in 5 seconds saves \$500 of wasted GPU training!

> **Common traps.** Running full 6-hour GPU training on every Pull Request! Keep PR CI fast (<3 minutes on CPU using synthetic/tiny fixture data) and trigger full GPU training + eval pipelines only on merge to \`main\`, tag release, or scheduled CT triggers.`,
      },
      {
        title: "CI/CD for LLM prompts and RAG pipelines",
        body: `Prompts, retrieval chunkers, and tool schemas are code—put them in Git! Every PR that edits a prompt or retriever automatically runs your **eval suite (deterministic checks + calibrated LLM judge)** in CI and posts a diff table (\`Pass Rate: 86% -> 91%, Cost: +$0.001, Latency: -120ms\`) right on the PR!`,
      },
      {
        title: "Automated rollback triggers in CD",
        body: `Define concrete, unarguable rollback SLOs before deploying: e.g., if Canary 5xx $> 0.5\\%$, P99 latency $> 250\\text{ ms}$, or prediction null/refusal rate shifts $> 3\\sigma$ for 5 minutes, the CD controller automatically reverts traffic to Champion and pages on-call.`,
      },
    ],
    worked: [
      {
        title: "Writing a 3-gate PR check for an LLM JSON extractor",
        body: `**On every prompt PR, CI runs 60 real test docs:**
1. **Gate 1 (Hard):** JSON schema validity == 100% (fail PR if any parse error).
2. **Gate 2 (Hard):** Exact match on critical fields (amount, date) $\\ge$ Champion baseline (92.0%).
3. **Gate 3 (Budget):** Average tokens per doc $\\le$ 1,200 (blocks accidental prompt bloat!).
Developers ship prompt improvements 5x faster with zero midnight regressions.`,
      },
      {
        title: 'Designing a 4-gate ML CI/CD pipeline that blocks bad models before production',
        body: `**On every Pull Request / Scheduled Retrain:**
1. **Unit & Data Contract Gate:** Schema validation, null ceilings, leakage assertions, and 1-batch training smoke test (<2 min).
2. **Directional & Invariance Tests:** Verify monotonic/slice invariants (e.g., higher debt never lowers default risk; adding whitespace never flips sentiment).
3. **Champion vs. Challenger Gate:** New model must beat current \`@production\` model on **both** overall PR-AUC AND worst-performing critical slice.
4. **Latency & Memory Gate:** Benchmark quantized/ONNX p99 latency under realistic concurrency before promoting.`,
      },
    ],
    exam: [
      {
        question: "Why should full GPU model training NOT run synchronously on every Pull Request?",
        answer: "Full training is slow and expensive, blocking developer velocity. PR CI should run fast (<3 min) unit, schema, and tiny-batch smoke tests, while full training and Champion-Challenger gates run asynchronously on merge or scheduled CT pipelines.",
      },
      {
        question: "Give an example of a 'directional' behavioral test for an ML model.",
        answer: "For a credit risk model, holding all other features constant and increasing a borrower's debt-to-income ratio must monotonically increase (or never decrease) predicted default probability.",
      },
      {
        question: 'What is the difference between **Continuous Integration (CI)**, **Continuous Delivery (CD)**, and **Continuous Training (CT)** in MLOps?',
        answer: '**CI** tests code, schemas, and feature transformations on every commit. **CD** safely deploys packaged model artifacts/services (canary/shadow/rollback). **CT** is unique to ML: automatically triggering re-training, re-evaluation, and gated promotion when fresh labeled data accumulates or drift monitors fire — even when zero lines of code changed.',
      },
    ],
    cheat: [
      "ML CI/CD tests three axes: Code, Data Contracts, and Model/Prompt Behavior.",
      "Keep PR CI fast (<3 min CPU smoke + schema tests); run full CT + Champion-Challenger gates on merge/schedule.",
      "Block promotion on critical slice regressions, behavioral failures, or latency/VRAM budget breaches.",
      "Version prompts and RAG configs in Git and post automated eval diff tables on every PR.",

      'Trap to avoid — Running full 6-hour GPU training on every Pull Request!',

      'Full training is slow and expensive, blocking developer velocity.',
    ],
    recap: `ML CI/CD turns risky manual deployments into boring, repeatable releases: fast PR smoke checks, strict pre-train data contracts, behavioral and slice Champion-Challenger gates, and automated canary rollbacks.`,
    code: {
      title: "Champion-Challenger CI promotion gate script",
      language: "python",
      code: `def evaluate_promotion(champ: dict, chall: dict) -> tuple[bool, list[str]]:
    reasons = []
    if chall["overall_f1"] < champ["overall_f1"] + 0.005:
        reasons.append("Did not beat champion F1 by >= +0.005")
    if chall["min_slice_f1"] < champ["min_slice_f1"] - 0.01:
        reasons.append("Critical slice regression > 1%")
    if chall["p99_ms"] > 120:
        reasons.append(f"Latency SLO breached ({chall['p99_ms']}ms > 120ms)")
    return (len(reasons) == 0, reasons)

ok, msgs = evaluate_promotion(
    {"overall_f1": 0.90, "min_slice_f1": 0.84, "p99_ms": 85},
    {"overall_f1": 0.92, "min_slice_f1": 0.79, "p99_ms": 90},
)
print("Promote?", ok, "| Blockers:", msgs)`,
      explanation: "Blocks a model that improved overall F1 (+2%) because it caused a severe 5% regression on a critical subgroup slice.",
    },
    diagram: {
      title: "CD Pipelines For Systems — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  PR["Git PR (Code/Prompt)"] --> FastCI["Fast CI: Unit + Schema + Smoke"]
  FastCI --> CT["CT: Data Contract + Train"]
  CT --> Gate{"Champion-Challenger + Slice Gate"}
  Gate -->|Pass| CD["CD: Shadow -> Canary -> Prod"]
  Gate -->|Fail| Block["Block & Report Diff"]`,
    },
  },

  "ai-ml-mlops-and-production-ai-ai-cost-engineering-unit-economics-of-inference": {
    intro: `Traditional SaaS enjoys **80–85% gross margins** because serving one extra user costs fractions of a cent. AI features can silently produce **negative margins** if a \$20/month power user triggers \$45/month of uncached frontier LLM tokens! **AI Cost Engineering** treats tokens, KV cache hits, and GPU utilization as first-class unit economics—routinely cutting inference spend by **70–90%** without hurting quality.

| Cost lever | Typical savings | Engineering effort |
|---|---|---|
| KV Prefix Caching (static prefix) | 50–80% on input tokens | Low (reorder prompt!) |
| Model Routing (80% mini / 20% frontier) | 60–85% total spend | Medium (lightweight classifier) |
| Batch API (async offline jobs) | **50%** instant discount | Low (queue non-urgent jobs) |
| Distillation / Quantized Self-Hosting | 5x–15x at sustained high QPS | High (worth it above ~$15K/mo API spend) |`,
    prereq: `Token pricing (input vs output), KV prefix caching, and GPU utilization.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Output token multiplier | Notice output tokens cost **3x–5x more** than input tokens | Concise output schemas & \`max_tokens\` save huge money |
| API vs Self-Host breakeven | Compare pay-per-token vs 24/7 GPU utilization | Idle GPUs burn cash at 3 AM; APIs cost \$0 at idle! |`,
    foundations: `### The Exact Unit-Economics Formula for an AI Feature

Always calculate **cost per successful user task** before launching:
$$\\text{Cost/Task} = \\text{Avg Turns} \\times \\Big(T_{\\text{in,uncached}} \\cdot c_{\\text{in}} + T_{\\text{in,cached}} \\cdot c_{\\text{cache}} + T_{\\text{out}} \\cdot c_{\\text{out}}\\Big)$$
Notice the hidden multipliers: **retries**, **agent loops** (where input history grows quadratically: $1 + 2 + 3 + \\dots + K = O(K^2)$!), and **reasoning tokens** billed at output rates!

### Build vs Buy: When Self-Hosting Actually Saves Money

A dedicated 8x H100 node costs ~$20,000/month whether you use 5% or 95% of it.
- **Use Serverless APIs** when traffic is spiky, early-stage, or below ~$10K–$15K/month (zero idle waste, instant frontier upgrades).
- **Self-Host (vLLM / SGLang + FP8/INT4)** when you have **high, steady sustained utilization (>50%)**, strict data residency, or custom fine-tuned models.`,
    concepts: [
      {
        title: "Model cascading & routing: stop using a sledgehammer for thumbtacks",
        body: `In almost every production app, **70–85% of requests are straightforward** (routing, formatting, simple FAQ, extraction). A small fast model costs **10x–30x less** than a frontier model—route simple traffic to the small model and escalate only high-uncertainty or complex queries!

\`\`\`widget
{"kind":"mlopsserve","preset":"quant"}
\`\`\`

**Predict → Test → Explain.** Compare throughput and VRAM across quantization tiers in the serving calculator: cutting an 8B/70B model from FP16 to INT4/FP8 halves the GPUs needed, slashing self-hosted cost-per-1M-tokens immediately.

> **Common traps.** Forgetting the quadratic token growth of multi-turn agent loops! A 10-turn agent where each turn appends 2,000 tokens of raw tool output sends $\\!2+4+6+\\dots+20 = \\mathbf{110{,}000}$ input tokens for a **single** user request unless you cap tool outputs and compact history!`,
      },
      {
        title: "Controlling the output-token multiplier",
        body: `Because output tokens cost 3–5x more than input tokens (and dominate latency), trim verbose boilerplate: ask for concise JSON keys, cap \`max_tokens\`, use compact enums instead of prose explanations, and reserve heavy reasoning budgets strictly for hard queries.`,
      },
      {
        title: "Per-tenant cost attribution, budgets, and abuse protection",
        body: `Tag every LLM trace with \`tenant_id\` and \`feature_name\`. Enforce **per-user rate limits, daily token quotas, and soft degradation** (stepping a heavy abuser down from frontier to mini model rather than eating an uncapped \$5,000 bill overnight).`,
      },
    ],
    worked: [
      {
        title: "Calculating gross margin for a \$20/month AI SaaS plan",
        body: `**Before optimization (100% frontier model @ $3/1M in, $15/1M out):**
- Avg user runs 400 tasks/month; each task uses 4,000 input + 600 output tokens.
- Input cost: **400 × 0.004 × $3 = $4.80**; Output cost: **400 × 0.0006 × $15 = $3.60** ($\\implies$ **$8.40/user** (58% margin—and top 5% power users cost **\$42/month**, losing money!).

**After 3 optimizations (Prefix Cache 75% hit + 75% routed to mini model @ $0.15/$0.60):**
- Avg blended cost drops from **\$8.40$\\to$ \$1.45/user**—boosting gross margin from **58% $\\to$ 92.7%**!`,
      },
      {
        title: 'Computing breakeven traffic volume: Managed LLM API vs. Self-Hosted H100 Cluster',
        body: `**API pricing:** $0.40 per 1M tokens (blended). **Self-hosted 1× H100 (80 GB) on-demand:** ~$3.00/hr = **$2,160/month** (running 24/7 with vLLM at ~3,000 tok/s average sustained = ~7.7B tokens/month max capacity).
- **At 200M tokens/month (startup):** API costs **$80/month** vs. Self-hosted **$2,160/month** (+ DevOps on-call) $\\implies$ **API wins by 27×!**
- **At 15B tokens/month (scale, 2× H100s):** API costs **$6,000/month** vs. Self-hosted **$4,320/month** (and drops to ~$2,500 on reserved GPUs) $\\implies$ **Self-hosting wins**, especially with high utilization and predictable load!`,
      },
    ],
    exam: [
      {
        question: "Why does multi-turn agent token spend grow quadratically O(K^2) with the number of steps K?",
        answer: "Because transformers are stateless: each turn re-sends the entire prior conversation and tool outputs as input tokens, so appending $m$ tokens per step sums to $m(1 + 2 + \\dots + K) = O(K^2 m)$ total input tokens.",
      },
      {
        question: "Why can self-hosting an open-weights model on dedicated GPUs be MORE expensive than using a commercial API?",
        answer: "Dedicated GPUs bill 24/7 regardless of traffic. If average utilization is low (e.g., 10% due to spiky daytime traffic and quiet nights), amortized cost per actual token exceeds serverless pay-per-token API pricing.",
      },
      {
        question: 'Why does **cascaded model routing** (cheap 8B/Flash model handles 80% of queries; frontier model handles only the 20% hard queries) cut inference spend by 65–80% with nearly zero quality loss?',
        answer: 'Production traffic follows a heavy-tailed difficulty curve: 70–80% of requests are straightforward classification, formatting, or simple QA where a fast small model matches frontier accuracy at **15–30× lower cost**. Routing only uncertain or complex queries to the frontier model preserves top-line quality while slashing blended token cost.',
      },
    ],
    cheat: [
      "Measure cost per **successful task** (including retries, tool loops, and reasoning tokens).",
      "Stack the big 4 levers: Prefix Caching -> Model Routing -> Batch API -> Concise Output Schemas.",
      "Self-host only when sustained GPU utilization exceeds ~50% or compliance mandates it.",
      "Always enforce per-tenant cost attribution, `max_tokens` caps, and abuse quotas.",

      'Trap to avoid — Forgetting the quadratic token growth of multi-turn agent loops!',

      'Because transformers are stateless: each turn re-sends the entire prior conversation and tool outputs as input tokens, so appending $m$ tokens per step sums to.',
    ],
    recap: `AI cost engineering protects product margins without sacrificing UX: reorder prompts for prefix caching, route 80% of traffic to small fast models, tame quadratic agent histories, and only self-host when sustained utilization beats serverless economics.`,
    code: {
      title: "Unit-economics simulator comparing unoptimized vs routed+cached LLM spend",
      language: "python",
      code: `def monthly_user_cost(tasks: int, in_tok: int, out_tok: int,
                      p_in: float, p_out: float, cache_hit: float = 0.0) -> float:
    eff_in = in_tok * ((1 - cache_hit) + cache_hit * 0.25)  # 75% discount on cached tokens
    return tasks * ((eff_in / 1e6) * p_in + (out_tok / 1e6) * p_out)

raw = monthly_user_cost(400, 4000, 600, p_in=3.0, p_out=15.0, cache_hit=0.0)
routed = (0.25 * monthly_user_cost(400, 4000, 600, 3.0, 15.0, cache_hit=0.75) +
          0.75 * monthly_user_cost(400, 4000, 600, 0.15, 0.60, cache_hit=0.75))
print(f"Unoptimized: \${raw:.2f}/user | Routed + Cached: \${routed:.2f}/user ({1 - routed/raw:.0%} savings)")`,
      explanation: "Models real SaaS per-user LLM margins before and after adding prefix caching and 75/25 complexity routing.",
    },
    diagram: {
      title: "Unit Economics Of Inference — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Req["Incoming Task"] --> Quota["Per-Tenant Quota + Cache"]
  Quota --> Route{"Complexity Router"}
  Route -->|75% Easy| Mini["Mini Model ($0.15/1M)"]
  Route -->|25% Hard| Front["Frontier + Prefix Cache"]
  Mini --> Cost["Per-Tenant Unit Economics Dashboard"]
  Front --> Cost`,
    },
  },
};
