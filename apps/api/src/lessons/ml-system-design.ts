import type { TopicLesson } from "../topicLessons.js";

/**
 * ML System Design — 9 authored chapters.
 * Designing ML Systems, Training Pipelines at Scale, Candidate Generation & Ranking,
 * Common ML System Design Cases, Inference at Scale, Monitoring & Feedback Loops,
 * Ranking in Depth (LTR & Re-Ranking), Designing a Fraud Detection System,
 * and ML System Design Interview Drills.
 */
export const mlSystemDesign: Record<string, TopicLesson> = {
  "ai-ml-ml-system-design-designing-ml-systems": {
    intro: `In a Kaggle competition, the data is clean, the metric is fixed, and latency doesn't exist. In **real ML System Design**, the model is barely 10% of the architecture—the hard decisions are **framing the business objective into a learnable target**, **designing the feedback loop**, **hitting P99 latency SLAs**, and **surviving shifting data** at millions of requests per second.

| Design axis | Amateur jump-in | Systems-level design |
|---|---|---|
| Problem framing | "Use XGBoost or an LLM!" | Clarify decision, latency budget, QPS, and online KPI first |
| Data & Labels | Assume clean labels exist | Design implicit/explicit feedback signals + delayed label joins |
| Serving | Serve heavy model directly | Multi-stage funnel + caching + graceful fallback |
| Iteration | Train once | Shadow -> Canary -> A/B test + drift monitoring |`,
    prereq: `ML metrics, feature stores, and distributed systems basics.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Back-of-envelope sizing | Convert DAU -> QPS -> Storage/GPU count | 10M DAU $\\times$ 20 req/day $\\div 86{,}400 \\approx 2{,}300$ avg QPS ($\\sim 7{,}000$ peak) |
| Offline-Online alignment | Tie AUC/NDCG to revenue/retention | Offline metric predicts direction; online A/B test confirms business impact |`,
    foundations: `### The 6-Step ML System Design Blueprint

1. **Clarify & Frame**: Exact user action, latency budget (e.g., $<100$ ms P99), scale (QPS, catalog size), and **business KPI vs guardrail metrics**.
2. **ML Objective & Labels**: Classification vs regression vs ranking; positive/negative label definition; **handling selection/position bias**.
3. **Data & Features**: Offline point-in-time joins, online feature store freshness (batch vs streaming vs request-time), cold-start strategy.
4. **Architecture & Training**: Baseline first $\\to$ multi-stage funnel (Retrieval $\\to$ Ranking $\\to$ Re-ranking), loss function, class imbalance.
5. **Serving & Scaling**: Caching, quantization, batching, fallback when model times out.
6. **Evaluation & Iteration**: Offline slices $\\to$ shadow $\\to$ interleaved/A/B test $\\to$ drift monitoring & retraining cadence.`,
    concepts: [
      {
        title: "Aligning offline losses with online business KPIs",
        body: `Optimizing raw click-through rate (CTR) turns your news feed into clickbait! Real systems optimize **multi-task heads** (predicting $P(\\text{click})$, $P(\\text{watch} > 30\\text{s})$, $P(\\text{share})$, and $P(\\text{hide/report})$) combined via a tunable business value formula:
$$\\text{Score} = w_1 P(\\text{click}) + w_2 \\mathbb{E}[\\text{dwell}] + w_3 P(\\text{share}) - w_4 P(\\text{hide})$$

\`\`\`widget
{"kind":"mlmetrics","preset":"cost"}
\`\`\`

**Predict → Test → Explain.** Adjust the asymmetric cost sliders in the metrics lab: every ML system design hinges on how much a False Positive hurts user trust vs how much a False Negative costs revenue!

> **Common traps.** Designing an ML system with **no cold-start plan**! Every day, brand-new users sign up and brand-new items get uploaded with zero interaction history. Always specify content features, popularity priors, or exploration bandits for cold-start entities.`,
      },
      {
        title: "Back-of-the-envelope capacity & latency budgeting",
        body: `Before drawing a single neural net box, budget your P99 latency across stages: e.g., Network (15 ms) + Feature Store lookup (10 ms) + Retrieval (15 ms) + Ranking (35 ms) + Re-ranking/Business rules (10 ms) = **85 ms** (safely under a 100 ms SLA).`,
      },
      {
        title: "Degenerate feedback loops and popularity bias",
        body: `Users can only click items your model chose to show them! Training strictly on clicked vs shown items creates an echo chamber where popular items dominate forever. Inject **controlled exploration** (5% epsilon/Thompson Sampling) and log propensities to keep discovering fresh items.`,
      },
    ],
    worked: [
      {
        title: "Sizing QPS and GPU replicas for a 20M-DAU video feed",
        body: `**Traffic:** 20M DAU $\\times$ 15 feed loads/day = 300M req/day $\\approx 3{,}472$ avg QPS $\\implies \\mathbf{10{,}500\\text{ peak QPS}}$ ($\\!3\\times$ peak factor).
**Ranking stage:** Scores 200 candidates per request = $\\!2.1\\text{M}$ candidate-scores/sec!
- One TensorRT FP16 GPU scores ~150K candidates/sec at P99 < 25 ms.
- Replicas needed: $\\!2.1\\text{M} / 150\\text{K} = 14$ GPUs $\\implies$ provision **20 GPUs** across 2 regions (~70% peak utilization + failover headroom).`,
      },
      {
        title: 'Estimating QPS, peak bandwidth, and GPU fleet size for a real-time scoring service',
        body: `**Traffic:** 20M Daily Active Users, 15 requests/user/day = 300M req/day $\\approx 3{,}472$ avg QPS.
- **Peak factor ($\\!3\\times$):** ~10,500 peak QPS.
- **Single GPU replica capacity:** 700 QPS at p99 < 25 ms with dynamic batching.
- **Replicas needed:** $\\lceil 10{,}500 / 700 \\rceil = 15$ replicas + 30% headroom/N+2 redundancy = **20 GPUs** across 2 availability zones.`,
      },
    ],
    exam: [
      {
        question: "Why do large-scale feed systems predict multiple separate heads (click, dwell time, share, hide) instead of one combined label?",
        answer: "Separate calibrated heads let product teams tune business trade-offs (e.g., penalizing clickbait/hides harder) at serving time without retraining, and each head has much cleaner supervision signal than a single muddled composite label.",
      },
      {
        question: "What causes a degenerate feedback loop in recommendation or fraud systems, and how do you break it?",
        answer: "A model only observes outcomes for items it shows (or transactions it allows), creating selection bias that reinforces its own blind spots. Break it with controlled exploration traffic (bandits/randomization) and propensity logging.",
      },
      {
        question: 'In an ML system design interview, why should you always align offline metrics, online A/B metrics, and **counter-metrics (guardrails)** before drawing a single neural network?',
        answer: 'Optimizing one metric blindly creates perverse side effects (e.g., maximizing click-through rate promotes clickbait and hurts 30-day retention). Pairing a primary north-star metric with explicit guardrails (hide/report rate, latency, diversity, revenue) defines the real optimization problem and dictates every downstream modeling and architecture decision.',
      },
    ],
    cheat: [
      "Follow the 6-step blueprint: Frame & KPI -> Labels -> Features -> Multi-stage Model -> Serving SLA -> A/B & Monitoring.",
      "Always budget P99 latency across stages and size Peak QPS = 3x Avg QPS.",
      "Never forget cold-start handling (content features + exploration) and fallback paths on timeout.",
      "Use multi-task heads + explicit guardrail metrics to prevent clickbait/proxy gaming.",

      'Trap to avoid — Designing an ML system with **no cold-start plan**!',

      'Separate calibrated heads let product teams tune business trade-offs (e.g., penalizing clickbait/hides harder) at serving time without retraining, and each.',
    ],
    recap: `Great ML system design treats the model as one component inside a latency-budgeted, feedback-driven software system—starting from business KPIs, conquering cold-start and selection bias, and scaling cleanly under peak QPS.`,
    code: {
      title: "Back-of-the-envelope QPS & GPU replica sizing calculator",
      language: "python",
      code: `import math

def size_ranking_fleet(dau: int, reqs_per_user: int, cands_per_req: int,
                       gpu_cands_per_sec: int, peak_mult: float = 3.0, headroom: float = 1.4) -> dict:
    avg_qps = (dau * reqs_per_user) / 86400.0
    peak_qps = avg_qps * peak_mult
    peak_cands_s = peak_qps * cands_per_req
    gpus = math.ceil((peak_cands_s / gpu_cands_per_sec) * headroom)
    return {"avg_qps": round(avg_qps), "peak_qps": round(peak_qps), "gpus_needed": gpus}

print(size_ranking_fleet(20_000_000, reqs_per_user=15, cands_per_req=200, gpu_cands_per_sec=150_000))`,
      explanation: "Translates product DAU and candidate fan-out directly into peak QPS and fault-tolerant GPU fleet size.",
    },
    diagram: {
      title: "System Design Designing Systems — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  User["User Request (<100ms SLA)"] --> FS["Online Feature Store (10ms)"]
  FS --> Ret["Candidate Gen: 10M -> 500 (15ms)"]
  Ret --> Rank["Multi-Task Ranker: 500 -> 50 (35ms)"]
  Rank --> Re["Re-Ranker + Diversity + Rules (10ms)"]
  Re --> Feed["Response + Async Feedback Log"]`,
    },
  },

  "ai-ml-ml-system-design-training-pipelines-at-scale": {
    intro: `Training a 10M-row model on a single GPU takes 5 minutes; training a 100B-parameter LLM or a 10-billion-event recommendation model across **256 GPUs** is a distributed-systems gauntlet where **data I/O stalls, straggler nodes, network congestion, and silent hardware bit-flips** dominate engineering time!

| Parallelism type | What is sharded | Communication primitive | Best fit |
|---|---|---|---|
| **DDP** (Data Parallel) | Mini-batches (full model replicated) | AllReduce gradients | Model fits in 1 GPU VRAM |
| **FSDP / ZeRO-3** | Params + Grads + Optimizer states | AllGather + ReduceScatter | 7B–70B models across nodes |
| **Tensor Parallel (TP)** | Individual matrix multiplies | AllReduce every layer (NVLink!) | Intra-node (8 GPUs) for giant layers |
| **Pipeline Parallel (PP)** | Layer groups across nodes | Point-to-point activations | Multi-node 100B+ models (watch bubbles!) |`,
    prereq: `PyTorch training loops, GPU VRAM math, and gradient accumulation.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Effective batch size | Compute \`micro_batch * grad_accum * num_dp_gpus\` | Scaling global batch size requires scaling LR (and warmup!) |
| Activation checkpointing | Recompute activations during backward pass | Cuts activation VRAM 5x for only ~25% extra compute |`,
    foundations: `### Memory Math: Why a 7B Model Needs 112 GB in Naive AdamW

In mixed-precision training (BF16 weights + FP32 AdamW master copy):
- BF16 weights (2B) + BF16 grads (2B) + FP32 master weights (4B) + FP32 Adam $m, v$ (8B) = **16 bytes per parameter**!
- For $\\!7\\text{B}$ params: $7\\text{B} \\times 16 = \\mathbf{112\\text{ GB}}$ **before** a single activation tensor!
- **FSDP / ZeRO-3** across 8 GPUs divides that 112 GB by 8 $\\to$ **14 GB/GPU**!

### Eliminating GPU Starvation & Silent Hardware Failures

At 256+ GPUs, one node fails roughly every few days (**MTBF shrinks inversely with node count!**). Production clusters run:
1. **Sequential sharded data loaders** (WebDataset / Mosaic Streaming) prefetched asynchronously in C++/Rust workers.
2. **Asynchronous checkpointing** (copy tensors to CPU RAM in 2 seconds, flush to S3 in background without pausing GPU training!).
3. **Automated health checks & elastic restart** (PyTorch Elastic / TorchX) replacing dead nodes automatically.`,
    concepts: [
      {
        title: "Choosing DDP vs FSDP vs 3D Parallelism by model size",
        body: `Don't jump to complex 3D parallelism if FSDP suffices! Rule of thumb:
- **$<1\\text{B}$ params**: Pure **DDP** (zero weight-gather overhead).
- **$\\!1\\text{B}\\text{--}30\\text{B}$ params**: **FSDP / ZeRO-2 or ZeRO-3** + Activation Checkpointing.
- **$\\!70\\text{B}+$ params**: **TP (within 8-GPU NVLink node) + FSDP/PP (across InfiniBand nodes)**.

\`\`\`widget
{"kind":"finetune","preset":"qlora"}
\`\`\`

**Predict → Test → Explain.** Look at the memory breakdown between weights, gradients, and optimizer states in the fine-tuning lab: optimizer states are the **single largest memory hog (12 of 16 bytes/param)**—which is exactly why sharding optimizer states first (ZeRO-1/2/FSDP) unlocks massive scale!

> **Common traps.** Running Tensor Parallelism (TP) across slow Ethernet between separate machines! TP synchronizes **twice per Transformer layer**, so slow cross-node links crush MFU below 10%. Keep TP strictly inside fast intra-node NVLink!`,
      },
      {
        title: "Continuous & incremental training for live rec/ads systems",
        body: `In ads and feeds, user trends shift every hour! Instead of retraining from scratch weekly, production rec systems run **streaming / hourly incremental updates** on fresh event logs paired with periodic full-snapshot retrains to prevent long-term weight drift.`,
      },
      {
        title: "Exact deterministic resumption & straggler profiling",
        body: `Use PyTorch Profiler (\`torch.profiler\`) to inspect timeline traces: gaps between green GPU kernels mean CPU dataloader stalls; long purple NCCL bars mean one slow straggler GPU or network congestion holding back the entire ring!`,
      },
    ],
    worked: [
      {
        title: "Computing global batch size and VRAM savings with FSDP across 8x H100s",
        body: `**Model:** 13B params, BF16 + FP32 AdamW (16 bytes/param = **208 GB** total model+optimizer state).
- **DDP:** 208 GB per GPU $\\implies$ **OOM** on 80 GB H100!
- **FSDP (ZeRO-3 across 8 GPUs):** **208 / 8 = 26 GB/GPU**, leaving 54 GB/GPU for activations and sequence length 8K!
- With \`micro_batch = 2\`, \`grad_accum = 4\`, \`8 GPUs\` $\\implies$ **Global Batch = 64 sequences** (524K tokens/step).`,
      },
      {
        title: 'Diagnosing a 22% GPU Utilization (MFU) bottleneck in a 64-GPU training job',
        body: `**Profiler trace (PyTorch Profiler / Nsight):** GPUs sit idle 65% of every step waiting on \`DataLoader\` and \`AllReduce\`.
**3 targeted fixes:**
1. **I/O starvation:** Replaced 200K tiny JPEGs on network NFS with 256 MB sequential WebDataset \`.tar\` shards + \`num_workers=8, pin_memory=True, prefetch_factor=4\`.
2. **Communication overlap:** Enabled \`bucket_cap_mb\` gradient bucketing so \`AllReduce\` overlaps with backward compute.
3. **Kernel fusion:** Enabled \`torch.compile(model)\` + FlashAttention-2. Effective MFU jumps from **22% to 51%** — cutting a 14-day run to 6 days!`,
      },
    ],
    exam: [
      {
        question: "Why should Tensor Parallelism (TP) stay inside a single NVLink-connected node while FSDP/Pipeline Parallelism span across nodes?",
        answer: "Tensor Parallelism requires blocking AllReduce synchronization on every single Transformer layer's attention and MLP blocks; cross-node network latency destroys GPU utilization, whereas NVLink provides 900 GB/s intra-node bandwidth.",
      },
      {
        question: "How does Activation Checkpointing trade compute for memory?",
        answer: "Instead of storing all intermediate layer activations during the forward pass, it saves only checkpoints (e.g., layer boundaries) and recomputes intermediate activations on the fly during backprop—cutting activation memory ~5x for ~25% extra FLOPs.",
      },
      {
        question: 'Why does **straggler mitigation** matter exponentially more on a 512-GPU synchronous DDP/FSDP cluster than on a 4-GPU node?',
        answer: 'Synchronous `AllReduce` acts as a global barrier: all 512 GPUs wait for the single slowest GPU on every step. Even a 1% chance of a thermal throttle or NIC packet drop on any single GPU causes a slowdown on nearly **every step** ($\\!1 - 0.99^{512} = 99.4\\%$), requiring continuous hardware health checks, automatic hot-spare node replacement, and fast checkpoint recovery.',
      },
    ],
    cheat: [
      "Mixed-precision AdamW costs ~16 bytes/param before activations (optimizer states = 75% of that!).",
      "Use DDP (<1B), FSDP (1B–30B), and Intra-Node TP + Cross-Node FSDP/PP (70B+).",
      "Overlap communication with compute, shard data into sequential tar/Parquet, and flush checkpoints asynchronously.",
      "Always profile GPU timelines with `torch.profiler` before throwing more GPUs at a slow run.",

      'Trap to avoid — Running Tensor Parallelism (TP) across slow Ethernet between separate machines!',

      'Tensor Parallelism requires blocking AllReduce synchronization on every single Transformer layer',
    ],
    recap: `Large-scale training is systems engineering: compute exact per-GPU memory budgets, match parallelism topology to NVLink vs InfiniBand boundaries, keep GPUs fed with sequential sharded I/O, and build elastic checkpointing for inevitable hardware failures.`,
    code: {
      title: "Per-GPU memory estimator for DDP vs FSDP (ZeRO-3)",
      language: "python",
      code: `def training_vram_gb(params_b: float, num_gpus: int, fsdp: bool = True) -> float:
    # 16 bytes/param: BF16 weights(2) + grads(2) + FP32 master(4) + Adam m,v(8)
    total_state_gb = params_b * 16.0
    return total_state_gb / num_gpus if fsdp else total_state_gb

print(f"13B DDP on 8 GPUs:  {training_vram_gb(13, 8, fsdp=False):5.1f} GB/GPU (OOM on 80GB!)")
print(f"13B FSDP on 8 GPUs: {training_vram_gb(13, 8, fsdp=True):5.1f} GB/GPU (Fits cleanly!)")`,
      explanation: "Quantifies why sharding weights, gradients, and optimizer states via FSDP makes 13B–70B training fit on 80 GB GPUs.",
    },
    diagram: {
      title: "Training Pipelines At Scale — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Shards["Sequential Sharded Data (NVMe/S3)"] --> GPUs["Multi-Node GPUs (TP Intra-Node + FSDP)"]
  GPUs -->|Overlap Comm| Sync["ReduceScatter / AllGather"]
  GPUs -->|Async CPU Copy| Ckpt["Elastic Checkpoints -> Object Store"]`,
    },
  },

  "ai-ml-ml-system-design-candidate-generation-and-ranking": {
    intro: `YouTube has billions of videos; Amazon has hundreds of millions of products. You **cannot** run a deep neural network over 100 million items in 80 milliseconds! Every planet-scale search, feed, and recommendation engine solves this with the **Multi-Stage Funnel**: fast **Candidate Generation** narrows $\\!10^8 \\to 500$ in 15 ms, a rich **Ranking Model** scores $500 \\to 50$, and a **Re-Ranker** enforces diversity, freshness, and business rules.

| Funnel stage | Input $\\to$ Output | Model complexity | Primary metric |
|---|---|---|---|
| 1. Retrieval (Candidate Gen) | $\\!10^8 \\to 500$ | Two-Tower ANN + Graph + Popularity | **Recall@500** |
| 2. Pre-Ranking / Filtering | $500 \\to 150$ | Lightweight GBDT / small MLP + blocklists | Fast recall preservation |
| 3. Heavy Ranking | $150 \\to 30$ | Deep multi-task net (DCN-v2 / DIN) | **NDCG / Calibrated AUC** |
| 4. Re-Ranking | $30 \\to 10$ | Listwise / MMR diversity + freshness + ads | **Online retention & revenue** |`,
    prereq: `Embeddings, ANN search (HNSW/IVF), and multi-task classification.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Two-Tower architecture | Encode user $u(x)$ and item $v(y)$ **separately** $\\to$ dot product | Lets you precompute all 100M item vectors offline! |
| Why funnel stages differ | Retrieval has *no* cross-features; Ranker computes rich user$\\times$item interactions | You can't run cross-attention over 100M items, but you **can** over 200! |`,
    foundations: `### Two-Tower Retrieval & The Sampling-Bias Fix (LogQ Correction)

In a Two-Tower model trained with **in-batch negatives**, popular items appear in almost every batch as negatives—over-penalizing popular items unless you apply **LogQ sampling bias correction** (subtracting $\\log Q(i)$, the item's sampling probability, from the logit during training!).

Even better: **never rely on a single retrieval source!** Production systems blend **multiple complementary generators** in parallel—Two-Tower personalized ANN (250 items) + Item-to-Item collaborative filtering (100 items) + Trending/Fresh items (100 items) + Followed creators (50 items)—so cold-start and fresh content always enter the funnel!`,
    concepts: [
      {
        title: "Two-Tower Retrieval vs Deep Cross-Feature Ranking",
        body: `Because Two-Tower compresses user and item into single dot-product vectors independently, it cannot model fine interactions like "this user buys cheap electronics on mobile at night, but premium gear on desktop." That's why Stage 3 (Heavy Ranker: **DCN-v2**, **DeepFM**, or **DIN** attending over the user's last 50 clicks) takes all rich user $\\times$ item cross-features on the 200 surviving candidates!

\`\`\`widget
{"kind":"ragpipeline","preset":"hybrid"}
\`\`\`

**Predict → Test → Explain.** Notice how the exact same **two-stage recall-then-rerank geometry** in the Hybrid Retrieval lab powers both RAG and planet-scale recommenders: fast multi-source recall fetches the top candidates, and an expensive interaction-heavy scorer ranks the final shortlist!

> **Common traps.** Training the Stage-3 Ranker **only** on items that were actually shown to users without accounting for **Selection Bias** (Sample Selection Bias): at serving time, the ranker scores 500 diverse candidates from retrieval, many of which look totally different from previously shown items! Mix easy negatives or evaluate end-to-end funnel recall regularly.`,
      },
      {
        title: "Re-Ranking: diversity (MMR), freshness, and creator fairness",
        body: `If a user just watched 1 cooking video, a greedy pointwise ranker might fill all 10 homepage slots with 10 near-identical cooking videos—boring the user instantly! Stage-4 **Re-Ranking** applies **Maximal Marginal Relevance (MMR)** or Determinantal Point Processes (DPP) to balance relevance against pairwise similarity:
$$\\text{MMR}(i) = \\lambda \\cdot \\text{Rel}(i) - (1 - \\lambda) \\max_{j \\in S} \\text{Sim}(i, j)$$`,
      },
      {
        title: "Hard negatives & real-time user-sequence features",
        body: `A user's last 5 clicks in the past 60 seconds are 10x more predictive than their 6-month average! Streaming recent interaction IDs into Redis lets the ranker attend over live session intent (**DIN / SASRec**) in <15 ms.`,
      },
    ],
    worked: [
      {
        title: "Fixing a homepage that recommends 8 identical sneakers in a row",
        body: `**Symptom.** Pointwise ranker gives 8 colorways of the same Nike sneaker scores \`0.94..0.89\`, crowding out jackets and socks; session conversion drops!

**Fix (Stage-4 Re-Ranker):** Apply MMR diversity penalty ($\\lambda = 0.7$) + hard business rule \`max 2 items per brand/category in top 10\`. Session click-through stays flat while **multi-item cart conversion jumps +6.2%**!`,
      },
      {
        title: 'Sizing the 4-stage recommendation funnel from 50M items down to 20 slots in 80 ms',
        body: `**Latency & cardinality budget (total $\\le 80$ ms):**
1. **Candidate Retrieval (50M $\\to$ 1,000 items, ~15 ms):** Multi-source union (Two-Tower ANN + Graph/Co-visitation + Trending/Fresh items).
2. **Pre-Ranking / Lightweight Scoring (1,000 $\\to$ 150 items, ~12 ms):** Fast dot-product / small MLP filtering.
3. **Heavy Multi-Task Ranking (150 $\\to$ 40 items, ~35 ms):** Deep Cross Network (DCN-v2) predicting $P(\\text{click}), P(\\text{watch\\_complete}), P(\\text{share}), P(\\text{hide})$.
4. **Re-Ranking & Policy Layer (40 $\\to$ 20 items, ~10 ms):** Diversity (MMR/DPP), creator deduplication, freshness boost, and business/safety rules.`,
      },
    ],
    exam: [
      {
        question: "Why can a Two-Tower retrieval model scale to 100 million items in 15 ms while a Deep Cross Network (DCN) cannot?",
        answer: "Two-Tower decouples user and item encoders so all 100M item embeddings are precomputed offline and indexed in an ANN index (HNSW/ScaNN). DCN requires joint user-item cross-feature forward passes at query time, which is only feasible on a few hundred retrieved candidates.",
      },
      {
        question: "What does LogQ correction fix when training a Two-Tower model with in-batch negatives?",
        answer: "In-batch sampling picks popular items as negatives far more frequently than rare items, unfairly suppressing popular items' scores; subtracting $\\log Q(i)$ from training logits corrects this sampling bias.",
      },
      {
        question: 'Why do production retrieval systems combine MULTIPLE independent candidate generators (Two-Tower semantic, Collaborative Graph, Popular/Fresh) instead of relying solely on one Two-Tower embedding index?',
        answer: 'Each generator has blind spots: Two-Tower struggles with brand-new cold-start items and exact lexical matches; Collaborative Filtering misses tail items with few clicks. Merging multiple specialized generators maximizes **Stage-1 Recall** — because any relevant item missed at Stage 1 can NEVER be recovered by Stage 3 ranking!',
      },
    ],
    cheat: [
      "Multi-stage funnel: Multi-source Retrieval (Recall@500) -> Heavy Cross-Feature Ranker (NDCG) -> Diversity Re-Ranker.",
      "Always blend multiple candidate generators (Two-Tower + Collaborative + Fresh/Trending) to cure cold-start.",
      "Apply LogQ bias correction when using in-batch negatives in Two-Tower training.",
      "Use real-time last-N session clicks + MMR diversity rules in Stage 4 to stop monotonous feeds.",

      'Trap to avoid — Training the Stage-3 Ranker **only** on items that were actually shown to users without accounting for **Selection Bias** (Sample Selection Bias): at serving time.',

      'Two-Tower decouples user and item encoders so all 100M item embeddings are precomputed offline and indexed in an ANN index (HNSW/ScaNN).',
    ],
    recap: `Candidate generation and ranking turn an impossible $\\!10^8$-item scoring problem into an 80 ms funnel: multi-source recall with LogQ-corrected Two-Towers, interaction-rich multi-task ranking, and diversity-aware listwise re-ranking.`,
    code: {
      title: "Maximal Marginal Relevance (MMR) diversity re-ranker",
      language: "python",
      code: `def mmr_rerank(rel: dict[str, float], sim: dict[tuple[str, str], float], k: int = 3, lam: float = 0.7):
    selected, pool = [], list(rel.keys())
    while len(selected) < k and pool:
        def score(item):
            max_sim = max((sim.get((item, s), sim.get((s, item), 0.0)) for s in selected), default=0.0)
            return lam * rel[item] - (1 - lam) * max_sim
        best = max(pool, key=score)
        selected.append(best)
        pool.remove(best)
    return selected

rel = {"shoe_red": 0.95, "shoe_blue": 0.93, "jacket": 0.85, "socks": 0.78}
sim = {("shoe_red", "shoe_blue"): 0.92, ("shoe_red", "jacket"): 0.15, ("shoe_red", "socks"): 0.30}
print("Diverse top-3:", mmr_rerank(rel, sim, k=3))  # ['shoe_red', 'jacket', 'socks']`,
      explanation: "Demotes near-duplicate sneaker colorways so the top-3 slate maximizes both relevance and variety.",
    },
    diagram: {
      title: "Candidate Generation And Ranking — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Pool["100M Items"] --> CG["Two-Tower + Collab + Fresh (Top 500)"]
  CG --> Rank["Heavy Multi-Task Ranker (Top 30)"]
  Rank --> MMR["MMR Diversity + Business Rules (Top 10)"]`,
    },
  },

  "ai-ml-ml-system-design-common-ml-system-design-cases": {
    intro: `Almost every ML system in industry—from YouTube Shorts to Uber ETA to Stripe Radar to Spotify Search—maps onto **five reusable architectural archetypes**. Mastering these five blueprints lets you design **any** new ML product from first principles without memorizing 50 separate case studies!

| Archetype | Example products | Core ML formulation | Toughest systems hurdle |
|---|---|---|---|
| **1. Personalized Feed** | TikTok, Instagram, YouTube | Multi-stage Funnel + Multi-task Dwell/Engage | Position bias, creator cold-start, fresh loops |
| **2. Two-Sided Marketplace / Search** | Airbnb, Amazon, DoorDash | Query-Item Hybrid Retrieval + LTR | Mutual preference (buyer AND host), inventory |
| **3. Real-Time Risk & Moderation** | Stripe Fraud, Trust & Safety | Cost-weighted GBDT + Graph + VLM | Adversarial adaptation, extreme 0.1% imbalance |
| **4. Spatiotemporal Forecasting** | Uber ETA, Demand Surge | GNN / GBDT + Real-time streaming traffic | Spatial-temporal non-stationarity, P90 tail error |
| **5. Generative Copilot / RAG** | Cursor, Support AI, Search AI | Hybrid RAG + Agent Loop + Verifier | Hallucination grounding, TTFT & token margins |`,
    prereq: `ML system design blueprint, candidate generation, and monitoring.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Asymmetric loss (Pinball / Quantile) | Know predicting an ETA 10 min **too early** angers riders 3x more than 10 min **too late** | Use asymmetric quantile loss instead of symmetric MSE! |
| Two-sided optimization | Balance buyer conversion AND seller/driver fairness | Optimizing only 1 side starves the marketplace |`,
    foundations: `### Case Study Pattern Recognition: Spotting the Hidden Twist

Every real ML system has a **non-obvious domain twist** that separates surface answers from deep engineering:
- **Uber ETA**: You don't just predict mean travel time—underestimating arrival time makes riders miss flights! Predict **quantiles (P50 & P90)** on road-graph segments fused with live GPS speed streams.
- **Airbnb Search**: Unlike Amazon (infinite digital inventory), each home can only be booked **once per night**, AND the **host must accept**! Score $P(\\text{guest books}) \\times P(\\text{host accepts})$.
- **Content Moderation**: Pure automation causes PR disasters (wrongly banning journalists) while missing subtle harms; combine **fast hash matching** (known bad media, 1 ms) $\\to$ **high-precision auto-remove** $\\to$ **uncertainty-prioritized human review queue**.`,
    concepts: [
      {
        title: "Matching loss functions and serving topologies to real domain physics",
        body: `Notice how MSE is wrong for ETA (asymmetric rider pain), accuracy is wrong for Moderation (0.05% prevalence), and raw CTR is wrong for Feeds (clickbait!). Always ask: "What happens in the physical world when my model over-predicts vs under-predicts?"

\`\`\`widget
{"kind":"mlmetrics","preset":"cost"}
\`\`\`

**Predict → Test → Explain.** Test extreme imbalance and asymmetric error penalties in the metrics lab: see how a Trust & Safety or Fraud system operates at a completely different precision-recall point than an ad click predictor!

> **Common traps.** Treating a **search** problem like a pure **feed** problem! In search, explicit query intent dominates over user history ("if a user searches 'baby stroller' today, show strollers even if they bought power tools all year"). Never let user-history embeddings drown out explicit query relevance!`,
      },
      {
        title: "Marketplace equilibrium & network-effect A/B testing",
        body: `In ridesharing or marketplaces, **standard user-level A/B tests violate SUTVA (interference)**! If Treatment drivers get matched faster, they steal rides from Control drivers, exaggerating the apparent lift by 2x! Use **Switchback experiments** (flip entire city between Control/Treatment every hour) or **geo-cluster experiments**.`,
      },
      {
        title: "Cascaded triage for expensive multimodal models",
        body: `Running a giant VLM on 50M daily uploaded videos would bankrupt any company. Build a **3-tier triage cascade**: (1) perceptual hash / metadata rules (filters 60% in 1 ms), (2) tiny fast CNN/audio model (filters 35% in 10 ms), (3) heavy VLM + human review **only** on the ambiguous 5%!`,
      },
    ],
    worked: [
      {
        title: "Designing a 3-tier Trust & Safety cascade for 10M daily image uploads",
        body: `**Constraint:** Max budget \$3K/day; harmful rate = 0.2%.
- **Tier 1 (Perceptual Hash PDQ, CPU, 1 ms):** Catches 45% of known abusive repeats at 100% precision. Cost: ~\$50/day.
- **Tier 2 (Distilled SigLIP + MLP, L4 GPUs, 6 ms):** Auto-approves 94% clearly safe images ($p < 0.05$), auto-blocks 0.1% ultra-high-confidence ($p > 0.98$). Cost: ~\$400/day.
- **Tier 3 (Heavy VLM + Human Queue):** Inspects only the ambiguous **5.9%** (~590K images/day). Total cost stays well under budget while hitting >99.5% recall!`,
      },
      {
        title: 'Designing cold-start handling for a brand-new YouTube/TikTok video with 0 views',
        body: `**Problem.** Collaborative ID embeddings are random noise for a video uploaded 30 seconds ago.
**Multi-tier cold-start solution:**
1. **Content-based features:** Multimodal embeddings (video frames + audio transcript + title) + creator historical priors immediately place the video in the right semantic neighborhood.
2. **Dedicated exploration traffic bucket (2–5% of impressions):** Guaranteed initial exposure to 200–500 matched test viewers via contextual bandits (Thompson Sampling) to gather unbiased early completion/skip signals within minutes!`,
      },
    ],
    exam: [
      {
        question: "Why do standard user-level A/B tests fail in two-sided marketplaces like Uber or Airbnb?",
        answer: "Shared finite supply (drivers or listings) causes network interference (SUTVA violation): boosting bookings for Treatment users depletes supply for Control users, artificially inflating the measured lift. Use switchback or geo-cluster experiments instead.",
      },
      {
        question: "Why should a ride-hailing ETA system use asymmetric quantile loss instead of standard MSE?",
        answer: "MSE penalizes arriving 5 minutes early and 5 minutes late identically, whereas riders suffer far more pain from late arrivals than early ones; asymmetric/pinball loss aligns predictions with real user utility.",
      },
      {
        question: 'In an ads CTR prediction system, why is **probability calibration** strictly more critical than in an organic social-feed ranker?',
        answer: 'Organic feeds only care about relative **rank order** (which post goes #1 vs #2). Ads auctions multiply predicted probability by advertiser bid ($\\text{eCPM} = p(\\text{click}) \\times \\text{bid}$) to determine both winner AND actual price charged! Even a 10% systematic over-prediction causes advertisers to overpay and churn, or causes the platform to leave millions in revenue on the table.',
      },
    ],
    cheat: [
      "5 core archetypes cover 90% of industry ML: Feed, Marketplace/Search, Risk/Moderation, Forecasting, GenAI/RAG.",
      "Always hunt for the hidden domain twist (asymmetric ETA pain, two-sided host acceptance, query > history in search).",
      "Use Switchback or geo-cluster A/B tests whenever users compete for shared marketplace supply.",
      "Use 3-tier cascades (rules/hash -> tiny model -> heavy VLM/human) to make planet-scale moderation affordable.",

      'Trap to avoid — Treating a **search** problem like a pure **feed** problem!',

      'Shared finite supply (drivers or listings) causes network interference (SUTVA violation): boosting bookings for Treatment users depletes supply for Control.',
    ],
    recap: `Rather than memorizing dozens of isolated case studies, map every ML system onto its core archetype, spot the domain-specific twist (asymmetric loss, two-sided supply, triage cascade), and design valid interference-free experiments.`,
    code: {
      title: "Asymmetric Pinball (Quantile) Loss for ETA forecasting",
      language: "python",
      code: `def pinball_loss(y_true: list[float], y_pred: list[float], q: float = 0.8) -> float:
    # q=0.8 penalizes under-predicting ETA (late arrival) 4x harder than over-predicting!
    losses = [max(q * (t - p), (q - 1) * (t - p)) for t, p in zip(y_true, y_pred)]
    return sum(losses) / len(losses)

print("Under-predict by 5m (late!):", round(pinball_loss([20.0], [15.0], q=0.8), 2))
print("Over-predict by 5m (early): ", round(pinball_loss([20.0], [25.0], q=0.8), 2))`,
      explanation: "Demonstrates how q=0.8 quantile loss penalizes painful late ETA underestimates 4x more heavily than early buffer estimates.",
    },
    diagram: {
      title: "Common System Design Cases — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  In["10M Daily Uploads"] --> T1["Tier 1: Hash / Rules (1ms)"]
  T1 --> T2["Tier 2: Fast Small Model (6ms)"]
  T2 -->|94% Safe| Allow["Publish"]
  T2 -->|5.9% Ambiguous| T3["Tier 3: Heavy VLM + Human Review"]`,
    },
  },

  "ai-ml-ml-system-design-inference-at-scale": {
    intro: `Serving a model to 10 beta testers is easy; serving **100,000 QPS globally at <50 ms P99 with 99.99% uptime** is an architecture discipline! At scale, naive single-region GPU pods collapse under **tail-latency amplification**, **traffic spikes**, **KV-cache exhaustion**, and **multi-region failover** unless you engineer multi-tier caching, autoscaling on real queue depth, and graceful degradation.

| Scale bottleneck | Why naive serving breaks | Planet-scale solution |
|---|---|---|
| Fan-out tail latency | P99 of 10 parallel RPCs = $1 - 0.99^{10} = \\mathbf{9.6\\%}$ slow! | Hedged requests + tight per-stage deadlines |
| GPU autoscale lag | Spinning up a new GPU pod takes 2–5 minutes | Predictive scaling + warm standby pool + load shedding |
| Hot-key / viral spike | 1M users request the exact same viral post | Edge / Redis embedding & score cache |
| LLM prefill jitter | 1 long prompt stalls 30 streaming users | Chunked prefill + disaggregated prefill/decode pools |`,
    prereq: `Model serving (vLLM/Triton), quantization, and P99 latency math.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Little's Law | Compute $L = \\lambda W$ (Queue length = Arrival rate $\\times$ Latency) | Explains why small latency increases cause explosive queue backlogs! |
| Scale on queue/KV%, not CPU | Know GPU CPU usage can be 5% while VRAM KV cache is 99% full! | Autoscale LLM fleets on **KV-cache utilization & pending queue depth** |`,
    foundations: `### The Tail-Latency Amplification Law

If a recommendation page fans out to 20 microservices/shards in parallel and each shard has a 1% chance of taking $>100$ ms, the probability that **at least one shard stalls the user** is $\\!1 - 0.99^{20} = \\mathbf{18.2\\%}$! Production systems fight tail amplification with:
1. **Partial results / Soft timeouts**: If 19 of 20 retrieval shards reply in 20 ms, return those 19 immediately instead of waiting 500 ms for shard #20!
2. **Hedged requests**: If a request hasn't answered by P95, fire a duplicate to a backup replica and take whichever finishes first (canceling the other).
3. **Graceful degradation ladder**: Under extreme overload, automatically drop expensive Stage-3 neural ranking $\\to$ lightweight GBDT $\\to$ cached popular items—never return HTTP 500!`,
    concepts: [
      {
        title: "Autoscaling GPUs properly: KV-cache & queue depth vs CPU%",
        body: `Standard Kubernetes HPA scales on CPU utilization—totally useless for GPU inference! For vision/tabular Triton servers, autoscale on **GPU utilization + request queue wait time**. For LLM servers (vLLM/SGLang), autoscale on **KV-cache memory %** and **TTFT / waiting-queue length**, using **prefix-aware routing** so requests sharing a system prompt or document land on the **same** GPU replica that already cached its KV prefix!

\`\`\`widget
{"kind":"mlopsserve","preset":"quant"}
\`\`\`

**Predict → Test → Explain.** Watch how KV-cache memory scales linearly with concurrent batch size and sequence length in the serving lab—hitting 100% KV capacity forces vLLM to preempt and evict active requests, spiking P99 latency 5x unless autoscaling triggers around 70%!

> **Common traps.** Using round-robin load balancing across LLM replicas! Round-robin scatters identical conversation turns and shared prefixes across 10 different GPUs—destroying your **KV prefix cache hit rate** (10% instead of 90%). Always use **prefix-aware / session-affinity routing**!`,
      },
      {
        title: "Multi-tier caching: Edge -> Exact -> Feature -> Embedding",
        body: `The fastest inference is **zero inference**. Cache immutable item embeddings in memory, cache hot-user/anonymous feed slates in Redis with short TTLs (30–120 s), and cache deterministic LLM extractions by normalized content hash.`,
      },
      {
        title: "Multi-region deployment & capacity circuit breakers",
        body: `Deploy across $\\ge 2$ regions for disaster recovery, route users to nearest edge PoP, and place **adaptive concurrency limiters** (shedding low-priority batch traffic first) so a 3x flash sale never triggers cascading OOM crashes across the entire fleet.`,
      },
    ],
    worked: [
      {
        title: "Why prefix-aware routing doubled LLM cluster capacity with zero extra GPUs",
        body: `**Setup.** 8 vLLM replicas serving a coding assistant with a 6,000-token repo context prefix.
- **Round-Robin LB:** Each turn lands on a random replica $\\to$ 12.5% prefix cache hit $\\to$ 87.5% full prefill recomputation $\\to$ cluster saturates at **32 QPS** (TTFT = 1,100 ms).
- **Prefix-Hash Sticky LB:** Routes by hash of the first 512 tokens $\\to$ **91% prefix cache hit** $\\to$ cluster handles **74 QPS** at TTFT = **210 ms** on the exact same 8 GPUs!`,
      },
      {
        title: 'Separating Prefill and Decode GPU pools (Disaggregated Serving) for long-context LLMs',
        body: `**Interference problem.** On a shared GPU, a single 16K-token prompt prefill takes \`900 ms\` of heavy compute — stalling token generation (**TPOT**) for 30 other streaming chat users on the exact same GPU!
**Disaggregated Architecture:** Route compute-bound **Prefill** to dedicated high-FLOP nodes (H100s), transfer the resulting KV-cache blocks over RDMA/NVLink to memory-bandwidth-optimized **Decode** nodes — keeping both **TTFT** and **TPOT** rock-steady under heavy mixed traffic!`,
      },
    ],
    exam: [
      {
        question: "Why does round-robin load balancing hurt latency and throughput on multi-replica LLM serving clusters?",
        answer: "Round-robin spreads repeated multi-turn conversations and shared prompt prefixes across different GPUs, missing each replica's local KV prefix cache and forcing expensive full prefill recomputation.",
      },
      {
        question: "What metrics should trigger Kubernetes autoscaling for a vLLM inference deployment instead of CPU utilization?",
        answer: "KV-cache memory utilization (e.g., >70%), pending request queue depth, and P95 TTFT/TPOT latency—because CPU can sit nearly idle while GPU KV memory is completely saturated.",
      },
      {
        question: 'Why does **Continuous (Iteration-Level) Batching** outperform static request-level batching by 5–10× for LLM serving?',
        answer: 'In static batching, if 1 request in a batch of 16 generates 1,000 tokens while the other 15 finish at 50 tokens, 15 GPU slots sit completely idle for 950 steps! Continuous batching schedules at the **single-token iteration level**: the instant any sequence emits `<eos>`, a waiting request from the queue slots into its memory immediately.',
      },
    ],
    cheat: [
      "Tail latency amplifies across parallel fan-out: use soft timeouts (partial results) and degradation ladders.",
      "Autoscale GPU fleets on KV-cache % and queue wait time—never CPU%.",
      "Use prefix-aware load balancing on LLM clusters to preserve 80–90% KV cache hit rates.",
      "Combine chunked prefill + disaggregated prefill/decode pools to keep streaming TPOT silky smooth.",

      'Trap to avoid — Using round-robin load balancing across LLM replicas!',

      'Round-robin spreads repeated multi-turn conversations and shared prompt prefixes across different GPUs, missing each replica',
    ],
    recap: `Inference at scale is won through systems discipline: prefix-aware routing, KV-driven autoscaling, multi-tier caching, soft fan-out deadlines, and graceful degradation ladders that trade tiny quality dips for 99.99% uptime.`,
    code: {
      title: "Calculate fan-out tail latency amplification across N parallel shards",
      language: "python",
      code: `def p_any_slow(num_shards: int, single_shard_p99_fail: float = 0.01) -> float:
    return 1.0 - (1.0 - single_shard_p99_fail) ** num_shards

for n in (1, 5, 20, 50):
    print(f"{n:2d} parallel shards -> {p_any_slow(n):5.1%} of requests hit a slow tail shard!")`,
      explanation: "Shows why 50 parallel RPCs with 99% per-shard reliability make nearly 40% of user requests slow unless hedged or soft-timed-out.",
    },
    diagram: {
      title: "Design Inference At Scale — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Users["Global Traffic"] --> LB["Prefix-Aware Load Balancer + Load Shedder"]
  LB --> Cache{"Redis / Exact Cache?"}
  Cache -->|Hit| Fast["Return <5ms"]
  Cache -->|Miss| Pool["Autoscaled GPU Pool (KV% / Queue)"]
  Pool -->|Overload| Deg["Graceful Fallback (Lite Model)"]`,
    },
  },

  "ai-ml-ml-system-design-monitoring-and-feedback-loops": {
    intro: `Deploying a model is Day 1, not the finish line! The moment a model touches live users, it enters a **closed-loop dynamical system**: predictions change user behavior, user behavior generates tomorrow's training data, and hidden biases or upstream breakages quietly compound until performance rots. Mastering **online feedback loops, delayed labels, and automated drift triage** keeps systems healthy for years.

| Loop challenge | What goes wrong silently | Architectural fix |
|---|---|---|
| Selection / Position Bias | Top-1 slot gets 5x clicks regardless of quality | Log display position + propensity; debias in training |
| Delayed Conversions | Treating a 1-hour-old ad click with no purchase as "negative" | Label maturity window + survival/delay weighting |
| Feedback Echo Chamber | Retraining only on model-approved traffic misses false negatives | Reserve 1–5% exploration / random audit traffic |`,
    prereq: `Monitoring (PSI), A/B testing, and bandits/propensity logging.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Position bias | Separate **examining** slot #1 from **liking** item $i$ | Include \`position\` feature during training, set to constant at serving |
| False-negative blindness | Know blocked transactions never produce chargebacks! | Randomly let tiny low-value audit slice pass (or human-review) to measure true FN |`,
    foundations: `### Position Bias & How to Debias Ranking Logs

On any search or feed page, users click Position #1 **4–6x more often** than Position #5 even for the exact same item! If you retrain naively on clicks, the model simply learns to mimic whatever the **old** model put in Position #1.
**Clean fix (Position-Aware Tower / PAL):** Feed \`display_position\` into a small auxiliary bias tower during training ($\\hat{y} = \\sigma(f_{\\text{rel}}(u, i) + f_{\\text{pos}}(k))$), then **drop the position tower at serving time** so items are ranked strictly by true intrinsic relevance $f_{\\text{rel}}(u, i)$!

### Handling Delayed Ground-Truth Labels

In e-commerce or fraud, a user might click Monday and buy Friday (or file a chargeback 45 days later). If your nightly training job marks Monday's click as \`label = 0\` on Tuesday, **30% of your positives are mislabeled as negatives!** Always enforce a **label maturity window** (or weight recent negatives by the empirical conversion-delay curve).`,
    concepts: [
      {
        title: "Designing a self-healing monitoring & triage loop",
        body: `Don't just draw 40 Grafana charts nobody reads! Wire alerts directly to **actionable runbooks** across four layers: (1) **Data/Pipeline health** (row volume, null spikes, schema diff), (2) **Feature & Output Drift** (PSI, mean predicted score, calibration ratio $\\sum \\hat{p} / \\sum y$), (3) **Business KPIs & Guardrails**, and (4) **Subgroup slices**.

\`\`\`widget
{"kind":"datapipeline","preset":"stream"}
\`\`\`

**Predict → Test → Explain.** Inspect the streaming pipeline lab: notice how late-arriving labels and event-time watermarks must be joined strictly on \`prediction_id\`—joining by approximate timestamp scrambles ground truth and destroys calibration!

> **Common traps.** Measuring **Calibration (Predicted vs Actual)** only globally! A model predicting 0.10 on Group A (actual 0.20) and 0.30 on Group B (actual 0.20) averages to a "perfect" 0.20 globally while being wildly miscalibrated on **both** groups! Check **slice-level calibration (ECE)**.`,
      },
      {
        title: "Holdout / Counterfactual audit traffic for blocked decisions",
        body: `In fraud or spam blocking, once you block a transaction you **never** learn whether it was truly fraudulent (false positive!). Route a small controlled **audit slice** (e.g., 1% of borderline blocks to fast human verification) so you continuously measure true false-positive rate and feed hard negatives back into training.`,
      },
      {
        title: "Logging immutable prediction snapshots for zero-skew retraining",
        body: `Store \`(prediction_id, timestamp, model_version, exact_serving_features, score, position, propensity)\` in an append-only log. Joining delayed outcomes back to \`prediction_id\` guarantees **zero training-serving skew** on every future retrain!`,
      },
    ],
    worked: [
      {
        title: "Diagnosing a sudden +15% jump in predicted fraud scores with flat actual fraud",
        body: `**Calibration check:** Ratio $\\frac{\\text{Mean Predicted } \\hat{p}}{\\text{Actual Fraud Rate}}$ jumped from \`1.02\` $\\to$ \`1.18\`.
**Triage:**
1. Check schema/nulls on top-5 SHAP features $\\to$ \`ip_geo_mismatch\` null rate spiked from 0.2% $\\to$ 14% after an upstream GeoIP vendor API key expired!
2. Model treated missing geo as suspicious!
3. Renewing the GeoIP key restored calibration to \`1.01\` within 20 minutes—zero unnecessary model retraining!`,
      },
      {
        title: 'Breaking a degenerate selection-bias feedback loop in fraud or credit models',
        body: `**Trap.** Your fraud model auto-declines every transaction with $p > 0.30$. You NEVER observe whether those declined transactions were actually legitimate — so your next training set contains only **approved** transactions, systematically blinding the model to false declines!
**Fix (Randomized Exploration Slice):** Safely allow a tiny, low-dollar controlled exploration slice (e.g., 1% of borderline $\\!0.30–0.45$ transactions capped under $25) or route a random sample to human verification, then weight those samples via **Inverse Propensity Scoring (IPS)** during retraining.`,
      },
    ],
    exam: [
      {
        question: "How does a Position-Aware Bias Tower remove position bias during ranker retraining?",
        answer: "During training it adds an auxiliary bias term based on the logged display rank $k$ to absorb position-driven click inflation; at serving time the bias tower is dropped so items are scored purely on true relevance.",
      },
      {
        question: "Why should production ML services log the exact feature vector seen at inference time alongside a unique prediction_id?",
        answer: "Joining delayed ground-truth outcomes directly onto logged serving feature vectors eliminates training-serving skew and guarantees point-in-time accuracy without complex historical recomputation.",
      },
      {
        question: 'What is **Sample Ratio Mismatch (SRM)** in an online A/B test, and why must you invalidate the entire experiment if a 50/50 split shows 50.8% vs. 49.2% across 1M users?',
        answer: 'With $N = 10^6$, a 0.8% deviation is $> 16\\sigma$ ($p < 10^{-50}$) — practically impossible by chance! SRM signals a **systematic randomization or logging bug** (e.g., treatment crashes more often on Safari, dropping telemetry events, or bot traffic hits one bucket disproportionately), making any lift measurement completely invalid until fixed.',
      },
    ],
    cheat: [
      "Log `(prediction_id, serving_features, score, position, propensity)` on every prediction.",
      "Debias clicks with a Position Bias Tower (drop at serving) and respect label maturity windows.",
      "Maintain a small 1–5% exploration/audit slice so you never go blind on blocked or unshown items.",
      "Track Calibration Ratio (Predicted/Actual) per slice—it's the fastest smoke detector for upstream bugs.",

      'Trap to avoid — Measuring **Calibration (Predicted vs Actual)** only globally!',

      'During training it adds an auxiliary bias term based on the logged display rank $k$ to absorb position-driven click inflation; at serving time the bias tower.',
    ],
    recap: `Long-lived ML systems stay accurate by respecting closed-loop feedback dynamics: log exact serving snapshots, debias position and delayed labels, keep a small exploration/audit slice alive, and triage drift via slice calibration.`,
    code: {
      title: "Slice-level Calibration Ratio & Expected Calibration Error (ECE) check",
      language: "python",
      code: `def calibration_ratio(preds: list[float], labels: list[int]) -> float:
    return sum(preds) / max(1e-9, sum(labels))

# Healthy ratio is ~1.0; >1.15 signals over-prediction / upstream drift
print("Slice A (Web):   ", round(calibration_ratio([0.10, 0.20, 0.30, 0.40], [0, 0, 0, 1]), 2))
print("Slice B (Mobile):", round(calibration_ratio([0.35, 0.40, 0.45, 0.50], [0, 0, 0, 1]), 2))`,
      explanation: "Flags miscalibrated slices immediately when predicted probabilities diverge from realized ground-truth rates.",
    },
    diagram: {
      title: "Monitoring And Feedback Loops — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Serve["Live Serving + Log (pred_id, features, pos, prop)"] --> Obs["Delayed Labels (Maturity Window)"]
  Obs --> Mon["Calibration + PSI + Slice Alerts"]
  Obs --> Debias["Debiased Dataset (Position Tower + Audit Slice)"]
  Debias --> Retrain["Gated Retrain -> Canary"]`,
    },
  },

  "ai-ml-ml-system-design-ranking-in-depth-learning-to-rank-and-online-re-ranking": {
    intro: `Getting the right 50 items into the candidate pool is only half the battle—if the best answer sits at **position #12**, 95% of users will never scroll far enough to see it! **Learning to Rank (LTR)** optimizes the **order** of items directly—moving from naive **Pointwise** classification to **Pairwise** and **Listwise (LambdaMART / ListNet)** losses aligned tightly with **NDCG**.

| LTR paradigm | What the loss compares | Example models | Strength |
|---|---|---|---|
| **Pointwise** | Single item $(q, d) \\to$ click/score | Logistic, GBDT, DeepFM | Simple, produces calibrated probabilities (needed for Ads!) |
| **Pairwise** | Relative order of pair $(d_i, d_j)$ | RankNet, BPR | Directly optimizes swaps; ignores calibration |
| **Listwise** | Full ranked slate directly weighted by **NDCG** | **LambdaMART (LightGBM)**, ListNet | Directly optimizes top-of-page NDCG! |`,
    prereq: `GBDTs (LightGBM/XGBoost), candidate funnels, and position bias.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| DCG & NDCG@$k$ | Compute $\\text{DCG}@k = \\sum_{i=1}^k \\frac{2^{\\text{rel}_i} - 1}{\\log_2(i + 1)}$ | Logarithmically discounts lower slots—swapping #1 and #2 matters way more than #9 and #10! |
| Calibration requirement | Know Ads bidding needs exact $P(\\text{click}) \\times \\text{Bid}$ | Pairwise/Listwise scores aren't probabilities—recalibrate or use pointwise! |`,
    foundations: `### Why LambdaMART Dominates Tabular Search & Ranking

NDCG is non-differentiable (sorting has zero/undefined gradients everywhere!). **LambdaMART** pulls off a genius trick: for every pair of items $(i, j)$ in a query list where $i$ is more relevant than $j$, it multiplies the smooth pairwise logistic gradient by **$|\\Delta \\text{NDCG}_{ij}|$**—the exact change in NDCG that would happen if you swapped $i$ and $j$! Swapping #1 with #10 gets a huge gradient; swapping #18 with #19 gets almost zero!

### Online Re-Ranking: Modeling Cross-Item Context

A pointwise or pairwise ranker scores Item A completely blind to what sits next to it! **Listwise Online Re-Rankers** (using a tiny 2-layer **Set Transformer** over the top 30 items in <8 ms!) see the **entire slate together**—jointly optimizing relevance, visual/topic diversity, price spread, and ad-slot spacing.`,
    concepts: [
      {
        title: "Choosing Pointwise vs LambdaMART vs Listwise Transformer",
        body: `Don't blindly use Pairwise/Listwise everywhere!
- **Ads / Auctions / Pricing**: Must use calibrated **Pointwise** (or post-calibrated) scores so $\\text{eCPM} = P(\\text{click}) \\times \\text{CPC}$ is exact!
- **Organic Search / E-Commerce**: **LambdaMART (LightGBM \`lambdarank\`)** is an insanely strong tabular baseline, often upgraded with a tiny **Listwise Transformer Re-Ranker** over top-30.

\`\`\`widget
{"kind":"treesensemble","preset":"boost"}
\`\`\`

**Predict → Test → Explain.** Explore gradient boosting depth and learning rate in the Trees/Ensemble lab: LambdaMART uses this exact boosted-tree engine, simply replacing squared-error residuals with NDCG-weighted $\\lambda$-gradients!

> **Common traps.** Training a ranker on **random negative pairs** from across the entire catalog instead of **hard negatives** (items actually shown near the top that users skipped)! Easy negatives make offline AUC look like 0.99 while failing miserably to separate slot #1 from slot #3!`,
      },
      {
        title: "Offline Interleaving: 100x faster ranking experiments than A/B tests",
        body: `Standard A/B tests need millions of queries to detect a 0.5% ranking gain. **Team-Draft Interleaving** weaves Ranker A's top items and Ranker B's top items into a **single** result page for every user and measures which ranker's items win more clicks—achieving statistical significance with **50–100x less traffic**!`,
      },
      {
        title: "Multi-objective Pareto balancing in re-ranking",
        body: `Real slates juggle conflicting goals (clicks vs revenue vs diversity vs freshness). Keep the Stage-3 ranker predicting clean individual probabilities, and tune the business blend weights cleanly in the Stage-4 Re-Ranker via online multi-objective Bayesian optimization.`,
      },
    ],
    worked: [
      {
        title: "Computing NDCG@3 by hand for two competing rankers",
        body: `**True relevance grades:** Item A = 3 (perfect), Item B = 2 (good), Item C = 0 (irrelevant).
- **Ideal order \`[A, B, C]\`:** $\\text{IDCG}@3 = \\frac{2^3-1}{\\log_2 2} + \\frac{2^2-1}{\\log_2 3} + 0 = 7.0 + \\frac{3}{1.585} = \\mathbf{8.893}$.
- **Ranker X \`[B, A, C]\`:** $\\text{DCG}@3 = \\frac{3}{1} + \\frac{7}{1.585} = 3.0 + 4.416 = 7.416 \\implies \\text{NDCG}@3 = 7.416 / 8.893 = \\mathbf{0.834}$.
- **Ranker Y \`[A, C, B]\`:** $\\text{DCG}@3 = \\frac{7}{1} + 0 + \\frac{3}{2.0} = 8.500 \\implies \\text{NDCG}@3 = 8.500 / 8.893 = \\mathbf{0.956}$!
Notice how nailing **Slot #1** matters far more than Slot #2 vs Slot #3!`,
      },
      {
        title: 'Combining multi-task predictions into a single unified ranking score',
        body: `**Multi-task outputs (MMoE / PLE):** $p_{\\text{click}}, p_{\\text{complete}}, p_{\\text{like}}, p_{\\text{hide}}$.
**Scalar value formula:**
$$\\text{Score}(u, i) = w_1 p_{\\text{click}} + w_2 \\mathbb{E}[\\text{watch\\_time}] + w_3 p_{\\text{like}} - w_4 p_{\\text{hide}}$$
**Why tune weights $(w_1, w_2, w_3, w_4)$ online via Bayesian Optimization:** Offline AUC on individual heads cannot predict how trading +5% watch time against +0.2% hide rate affects 28-day retention. Online multi-objective tuning finds the exact Pareto frontier.`,
      },
    ],
    exam: [
      {
        question: "Why can't you plug raw LambdaMART pairwise/listwise scores directly into an ads auction formula (P(click) * Bid)?",
        answer: "Pairwise and listwise LTR losses optimize relative ordering only; their output scores are uncalibrated arbitrary margins rather than true probabilities. Ads auctions require calibrated probabilities (pointwise log-loss or post-hoc calibration).",
      },
      {
        question: "How does Team-Draft Interleaving detect ranking improvements with 50–100x less traffic than standard A/B testing?",
        answer: "By showing both Ranker A's and Ranker B's results interleaved on the exact same query to the exact same user, it eliminates massive user-to-user variance and turns each query into a paired comparison.",
      },
      {
        question: 'How do you remove **position bias** (users click position #1 5× more often than position #5 regardless of relevance) when training a Learning-to-Rank model from click logs?',
        answer: 'Include `position` as an explicit **bias tower / feature during training** ($s(x, k) = f_{\\text{rel}}(x) + g_{\\text{pos}}(k)$) so the model factors out click lift due solely to slot rank, and then **drop or fix `position = 0` at serving time** so items are ranked strictly by unbiased relevance $f_{\\text{rel}}(x)$.',
      },
    ],
    cheat: [
      "NDCG weights top positions heavily via $\\!1/\\log_2(i+1)$; LambdaMART scales pairwise gradients by $|\\Delta \\text{NDCG}|$.",
      "Use calibrated Pointwise for Ads/Auctions; use LambdaMART + Set-Transformer Re-Ranker for organic search/feeds.",
      "Train with hard negatives (shown-but-skipped items), not just easy random catalog items.",
      "Use Team-Draft Interleaving to test ranker iterations 50–100x faster before full A/B rollouts.",

      'Trap to avoid — Training a ranker on **random negative pairs** from across the entire catalog instead of **hard negatives** (items actually shown near the top that users skipped)!',

      'Pairwise and listwise LTR losses optimize relative ordering only; their output scores are uncalibrated arbitrary margins rather than true probabilities.',
    ],
    recap: `Learning to Rank aligns model gradients directly with top-of-slate user value—combine LambdaMART or calibrated multi-task rankers with cross-item listwise re-ranking and fast Team-Draft Interleaving experiments.`,
    code: {
      title: "Exact NDCG@k metric implementation in 8 lines of Python",
      language: "python",
      code: `import math

def ndcg_at_k(rels: list[int], k: int) -> float:
    dcg = sum((2 ** r - 1) / math.log2(i + 2) for i, r in enumerate(rels[:k]))
    ideal = sorted(rels, reverse=True)[:k]
    idcg = sum((2 ** r - 1) / math.log2(i + 2) for i, r in enumerate(ideal))
    return dcg / idcg if idcg > 0 else 0.0

print("Ranker X [2,3,0] NDCG@3:", round(ndcg_at_k([2, 3, 0], 3), 3))  # 0.834
print("Ranker Y [3,0,2] NDCG@3:", round(ndcg_at_k([3, 0, 2], 3), 3))  # 0.956`,
      explanation: "Computes exact exponential-gain NDCG@k matching industry search and LightGBM evaluation.",
    },
    diagram: {
      title: "And Online Re Ranking — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Cands["Top 150 Candidates"] --> LTR["Stage 3: LambdaMART / Deep Multi-Task"]
  LTR --> Top30["Top 30 Items"]
  Top30 --> SetT["Stage 4: Listwise Set-Transformer Re-Ranker"]
  SetT --> Test["Interleaving -> Full A/B Test"]`,
    },
  },

  "ai-ml-ml-system-design-designing-a-fraud-detection-system": {
    intro: `Fraud detection is the **ultimate adversarial ML problem**: fraudsters represent only **0.05%–0.5%** of transactions, actively reverse-engineer your defenses overnight, hide inside coordinated rings of fake accounts, and force you to decide **approve vs block in <50 milliseconds**—where blocking a good VIP customer can hurt more than missing a \$15 fraudulent charge!

| Layer | Latency | What it catches | Why it's essential |
|---|---|---|---|
| 1. Deterministic Rules / Blocklists | **<2 ms** | Known stolen cards, velocity bursts, sanctions | Instant 0-day patch while ML retrains! |
| 2. Streaming Velocity Features | **<10 ms** | \`txns_per_card_5m\`, \`distinct_cards_per_device_1h\` | Single strongest fraud signal in existence! |
| 3. Tabular GBDT + Graph Risk | **<25 ms** | Subtle non-linear interactions + fraud rings | Highest tabular precision-recall |
| 4. Action Tiers (Step-Up 3DS / Review) | Async | Borderline gray zone ($p \\in [0.2, 0.8]$) | Avoids alienating real customers! |`,
    prereq: `Feature stores (streaming windows), imbalanced metrics (PR-AUC), and cost-sensitive thresholds.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| PR-AUC vs ROC-AUC | Know ROC-AUC looks falsely high (0.98) at 0.1% prevalence! | Always evaluate fraud with **PR-AUC** and **Recall @ 0.5% FPR** |
| Dollar-weighted loss | Missing a \$2,000 fraud hurts 100x more than missing a \$20 fraud | Weight training & thresholds by transaction dollar value! |`,
    foundations: `### Why Streaming Velocity + Entity Graphs Beat Deep Architectures

A raw transaction row (\`amount=$45, merchant=Coffee\`) tells you almost nothing alone. What catches 80% of fraud is **real-time relational & velocity context**:
- **Velocity windows (Flink/Redis)**: "This device fingerprint just tried 7 different credit cards in 4 minutes!"
- **Entity Graph features**: Linking \`user -> device -> IP -> shipping_address -> card_hash\` exposes **organized fraud rings** sharing 1 device across 40 "brand-new" accounts!

### Three-Zone Decisioning (Approve / Friction / Block)

Never use a binary \`Allow / Hard Block\` switch! Split calibrated risk score $p$ into three operational zones:
- **Green ($p < \\tau_1$)**: Instant frictionless approve.
- **Yellow ($\\tau_1 \\le p < \\tau_2$)**: **Step-up challenge** (OTP / 3D-Secure / biometric)—cheaply verifies legitimate users while stopping bots cold!
- **Red ($p \\ge \\tau_2$)**: Hard block + feed into risk ops review.`,
    concepts: [
      {
        title: "Cost-sensitive thresholding and PR-AUC under 0.1% imbalance",
        body: `Suppose 0.2% of transactions are fraud. A model with 99.8% accuracy misses **100% of fraud**! Optimize **Expected Dollar Loss** per transaction:
$$\\text{Block if } \\; p \\cdot (\\text{Amount} + C_{\\text{chargeback}}) > (1 - p) \\cdot C_{\\text{false\\_decline}}$$

\`\`\`widget
{"kind":"mlmetrics","preset":"cost"}
\`\`\`

**Predict → Test → Explain.** Set the positive rate low and raise False Negative cost in the metrics lab: watch how optimal threshold drops sharply for high-dollar transactions (\$1,000 wire) while staying stricter for tiny \$5 coffee orders!

> **Common traps.** Randomly splitting fraud data into train/test! Fraud attacks come in **time-clustered waves** (e.g., one stolen card batch used 500 times on Tuesday). Random splitting puts half of Tuesday's wave in train and half in test—giving fake 0.99 PR-AUC! Always use **strict chronological (time-based) splits** with a gap matching chargeback delay.`,
      },
      {
        title: "Surviving adversarial concept drift & delayed chargeback labels",
        body: `Credit card chargebacks arrive **30–60 days** later! Don't wait 60 days to stop a brand-new attack: pair fast **manual analyst labels** and **real-time rule hotfixes** (deployable in 5 minutes) with weekly/daily GBDT retrains once labels mature.`,
      },
      {
        title: "Explainable decline codes & auditability",
        body: `When a legitimate customer calls support furious their card was declined, support needs an instant reason! Return top-3 **TreeSHAP reason codes** (e.g., \`high_velocity_10m\`, \`new_device_high_amount\`) alongside every block decision.`,
      },
    ],
    worked: [
      {
        title: "Computing dynamic dollar-aware block thresholds",
        body: `**Costs:** Chargeback fee = $25; False-decline customer-churn cost = $40.
- **$10 order:** Block only if $p(10+25) > (1-p)(40) \\implies p > 40 / 75 = \\mathbf{0.533}$.
- **$500 order:** Block if $p(500+25) > (1-p)(40) \\implies p > 40 / 565 = \\mathbf{0.071}$!
A single static threshold of \`0.50\` would approve a \$500 order with a 35% fraud risk—losing \$175 in expected value on every single transaction!`,
      },
      {
        title: 'Combining velocity rules, GBDT scoring, and Graph Neural Networks for fraud rings',
        body: `**Why 3 complementary layers beat any single model:**
1. **Deterministic Rules (<2 ms):** Instant block on known stolen BINs, sanctioned IPs, or impossible travel (Mumbai $\\to$ London in 12 minutes).
2. **Real-Time GBDT (<15 ms):** Scores 80 streaming velocity features (\`card_tx_5m\`, \`device_unique_cards_1h\`, \`amount_zscore\`).
3. **Graph / Entity Resolution (Near-real-time):** Links 40 seemingly clean accounts that secretly share the same device fingerprint, shipping address, or payout bank account — exposing organized fraud rings invisible to single-transaction tabular features!`,
      },
    ],
    exam: [
      {
        question: "Why must fraud models ALWAYS be evaluated using strict chronological splits instead of random train/test splits?",
        answer: "Fraud occurs in bursts and coordinated campaigns sharing cards, devices, or tactics. Random splitting leaks examples from the same attack wave into both train and test, massively overstating real-world generalization to future attacks.",
      },
      {
        question: "Why do production fraud systems keep a deterministic rule engine alongside their ML model?",
        answer: "When fraudsters launch a novel 0-day attack pattern, retraining and safely deploying an ML model takes hours or days; a rule engine lets risk analysts patch and block the attack vector in minutes.",
      },
      {
        question: 'Why must a fraud model be evaluated with **delayed-label maturity windows** (e.g., 60–90 days for credit-card chargebacks) rather than labeling yesterday\'s un-disputed transactions as \'legitimate\'?',
        answer: 'Cardholders often don\'t notice fraudulent charges until their monthly statement arrives 30–60 days later! Treating yesterday\'s un-reported frauds as `label = 0` injects massive false-negative label noise into recent training data, actively teaching the model to approve emerging attack patterns.',
      },
    ],
    cheat: [
      "Streaming velocity windows + Entity Graph features (device/IP/card links) are the highest-signal fraud features.",
      "Always use chronological splits, PR-AUC / Recall@FPR, and dollar-weighted dynamic thresholds.",
      "Use 3-zone actions (Approve / Step-Up 3DS / Block) + a fast 0-day rule engine + TreeSHAP reason codes.",
      "Sample a tiny audit slice of borderline declines so you stay calibrated on false positives.",

      'Trap to avoid — Randomly splitting fraud data into train/test!',

      'Fraud occurs in bursts and coordinated campaigns sharing cards, devices, or tactics.',
    ],
    recap: `Production fraud detection fuses sub-10 ms streaming velocity features, entity graphs, dollar-weighted GBDTs, 3-zone step-up friction, and fast deterministic rules—always evaluated chronologically under PR-AUC.`,
    code: {
      title: "Dollar-aware dynamic fraud decision threshold (Approve / 3DS / Block)",
      language: "python",
      code: `def fraud_action(p_fraud: float, amount: float, cb_fee: float = 25.0, fp_cost: float = 40.0) -> str:
    ev_fraud_loss = p_fraud * (amount + cb_fee)
    ev_false_block = (1.0 - p_fraud) * fp_cost
    if ev_fraud_loss > ev_false_block:
        return "HARD_BLOCK"
    if ev_fraud_loss > 0.25 * ev_false_block:
        return "STEP_UP_3DS"
    return "APPROVE"

for amt in (15.0, 500.0):
    print(f"p=0.18, amount=\${amt:5.1f} -> {fraud_action(0.18, amt)}")`,
      explanation: "Automatically adjusts fraud strictness by transaction dollar exposure instead of using one flat probability cutoff.",
    },
    diagram: {
      title: "A Fraud Detection System — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Txn["Live Txn (<50ms)"] --> Rules["Fast 0-Day Rules (<2ms)"]
  Rules --> Vel["Streaming Velocity + Entity Graph (<10ms)"]
  Vel --> GBDT["Calibrated GBDT + TreeSHAP (<25ms)"]
  GBDT --> Zone{"Dollar-Aware Zone?"}
  Zone -->|Low| App["Approve"]
  Zone -->|Mid| Step["Step-Up 3DS / OTP"]
  Zone -->|High| Blk["Block + Audit Slice"]`,
    },
  },

  "ai-ml-ml-system-design-ml-system-design-interview-drills-frameworks-and-practice-cases": {
    intro: `Most candidates fail ML System Design interviews not because they don't know deep learning, but because they **monologue about Transformer equations for 25 minutes without clarifying the business goal, latency SLA, data pipeline, or failure modes**! A sharp 45-minute drill follows a calm, time-boxed engineering conversation that hits every high-signal trade-off cleanly.

| Time block | Focus | Signal interviewers score |
|---|---|---|
| **0–5 min** | Clarify scope, KPIs, latency SLA, scale | Asks sharp questions; translates product $\\to$ ML objective |
| **5–15 min** | Data, labels, bias & feature engineering | Catches leakage, position bias, cold-start, point-in-time joins |
| **15–30 min** | Baseline $\\to$ Multi-stage model + losses | Justifies trade-offs (not buzzword-dropping!) |
| **30–40 min** | Serving, caching, scaling & fallbacks | Back-of-envelope QPS/VRAM, latency budget |
| **40–45 min** | Online A/B eval, guardrails & drift | Catches interference, delayed labels, monitoring |`,
    prereq: `All ML System Design fundamentals: funnels, serving, metrics, and monitoring.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Trade-off framing | Always say "Option A gives X at cost Y; given our 80ms SLA, I choose B" | Senior interviews grade **trade-off judgment**, never one "magic" answer |
| Driving the board | Proactively narrate transitions between the 5 stages | Don't wait passively for the interviewer to pull every detail out |`,
    foundations: `### Five High-Signal Moves That Instantly Elevate Your Design

1. **Start with a Dumb Baseline**: "Before building a Two-Tower neural net, we'd ship a popularity + BM25 baseline to validate the pipeline and set a concrete benchmark."
2. **Call Out the Hidden Data Trap Early**: Spot selection bias, delayed labels, temporal leakage, or extreme class imbalance **before** picking a model!
3. **Budget Latency Numerically**: Write concrete millisecond allocations on the whiteboard (\`10ms features + 15ms ANN + 30ms ranker = 55ms < 100ms SLA\`).
4. **Name Your Guardrail Metrics**: Never optimize 1 metric blindly—pair CTR with bounce/hide rate; pair fraud recall with false-decline rate!
5. **Plan for Failure & Day-2 Drift**: State exact timeout fallback, cold-start path, and shadow $\\to$ canary rollout.`,
    concepts: [
      {
        title: "Four classic practice drills and their decisive pivots",
        body: `- **Drill 1 — YouTube Home Feed**: Multi-stage funnel + multi-task (watch time, likes, not-interested) + position-bias tower + freshness exploration.
- **Drill 2 — Visual Search (Pinterest Lens)**: SigLIP/DINOv2 crop detector $\\to$ HNSW/ScaNN ANN $\\to$ cross-feature ranker + business filters.
- **Drill 3 — Real-Time Payment Fraud**: Velocity Flink windows + Entity Graph + chronological split + dollar-weighted 3-zone GBDT + 0-day rules.
- **Drill 4 — Enterprise Docs RAG Assistant**: Layout-aware chunking + ACL-enforced Hybrid RRF + Cross-Encoder + grounded citations + RAG Triad evals.

\`\`\`widget
{"kind":"mlopsserve","preset":"quant"}
\`\`\`

**Predict → Test → Explain.** Practice back-of-envelope serving estimates in the lab: being able to say "An 8B INT4 model takes ~5 GB weights, fits on a single L4, and streams ~60 tok/s" in 10 seconds signals genuine production mastery!

> **Common traps.** Listing 12 trendy model names ("We could use GraphSAGE, Diffusion, MoE, or RLHF...") without committing to ONE concrete architecture and explaining **why**! Interviewers reward **decisive, simple, justified choices** over vague buzzword menus.`,
      },
      {
        title: "Handling curveball follow-ups calmly",
        body: `Expect curveballs at minute 35: "What if traffic jumps 10x tomorrow?" (Cache + degrade Stage 3 + autoscale), "What if a VIP complains about a wrong prediction?" (TreeSHAP/trace inspection + override rule + add to regression slice), "What if we expand to a new country with zero data?" (Transfer embeddings + content features + exploration bandit).`,
      },
      {
        title: "Structuring your own 15-minute solo mock drills",
        body: `Pick one real product you used today (Spotify Discover, Swiggy ETA, LinkedIn Jobs), set a 15-minute timer, and sketch all 5 boxes on paper—forcing yourself to write concrete numbers for QPS, latency budget, loss function, bias trap, and guardrail metric.`,
      },
    ],
    worked: [
      {
        title: "60-second opening script for 'Design TikTok's For You Feed'",
        body: `*"Before jumping into models, let me clarify 3 things: (1) Are we optimizing long-term 7-day user retention via watch-time and completions while guarding against spam/clickbait? (2) What's our end-to-end latency SLA—say <150 ms P99? (3) Are we designing for ~100M+ videos with heavy new-creator cold-start? Great—I'll frame this as a 4-stage funnel (Multi-Source Retrieval $\\to$ Multi-Task Ranker $\\to$ Diversity Re-Ranker), address video cold-start with multimodal embeddings + exploration traffic, and budget our 150 ms across stages."*`,
      },
      {
        title: 'Executing a crisp 45-minute ML System Design walkthrough timeline',
        body: `**Pacing blueprint that never runs out of time:**
- **0–5 min (Clarify & Scope):** Exact product goal, scale (DAU/QPS), latency SLA, offline vs. online metrics + guardrails.
- **5–12 min (Data & Labels):** Positive/negative label definition, leakage traps, cold-start, and point-in-time feature pipeline.
- **12–25 min (Architecture & Modeling):** Multi-stage funnel (Retrieval $\\to$ Ranking $\\to$ Re-ranking), loss function, and why simpler baselines come first.
- **25–38 min (Serving & Scale):** Caching, quantization/batching, p99 tail-latency budget, and graceful degradation.
- **38–45 min (Eval, Drift & Iteration):** Offline-to-online A/B testing, feedback loops, and next-quarter roadmap.`,
      },
    ],
    exam: [
      {
        question: "What is the #1 mistake strong ML engineers make in ML System Design interviews?",
        answer: "Jumping straight into complex deep-learning architectures without clarifying business KPIs, latency/QPS constraints, label biases, cold-start handling, or online evaluation.",
      },
      {
        question: "How should you respond when an interviewer asks a curveball like 'How do you handle a brand-new country with zero user history?'",
        answer: "Fall back cleanly to content-based / multilingual embeddings + regional popularity priors, inject controlled exploration (Thompson Sampling) to gather fast local feedback, and transfer-learn from similar markets.",
      },
      {
        question: 'What is the #1 mistake candidates make in senior ML System Design interviews that immediately caps their level?',
        answer: 'Jumping straight into complex model architectures (\'Let\'s use a 70B multimodal Transformer!\') without first clarifying **latency/cost budgets, label sources, data leakage risks, or how the model output actually drives a business decision**. Strong designs start from constraints, metrics, and data, and justify every layer of complexity quantitatively.',
      },
    ],
    cheat: [
      "Time-box cleanly: 5m Scope -> 10m Data/Bias -> 15m Funnel/Model -> 10m Serving/Scale -> 5m A/B & Drift.",
      "Always name: Dumb Baseline, Hidden Bias Trap, Exact ms Latency Budget, Guardrail Metric, and Cold-Start Plan.",
      "Commit decisively to ONE simple architecture with clear trade-offs—never recite a buzzword laundry list.",
      "Practice 15-minute whiteboard drills on real apps you use daily.",

      'Trap to avoid — Listing 12 trendy model names ("We could use GraphSAGE, Diffusion, MoE, or RLHF...") without committing to ONE concrete architecture and explaining **why**!',

      'Jumping straight into complex deep-learning architectures without clarifying business KPIs, latency/QPS constraints, label biases, cold-start handling, or.',
    ],
    recap: `Acing ML System Design is a structured engineering conversation: clarify KPIs and SLAs first, spot data/bias traps early, commit to a clean latency-budgeted architecture, and close with rigorous A/B testing and Day-2 monitoring.`,
    code: {
      title: "Interactive 5-stage ML System Design readiness checklist scorer",
      language: "python",
      code: `checklist = {
    "Clarified KPI + Guardrail + Latency SLA": True,
    "Identified Data Leakage / Bias / Cold-Start": True,
    "Proposed Dumb Baseline + Multi-Stage Funnel": True,
    "Sized Peak QPS, VRAM & Timeout Fallback": True,
    "Designed A/B (or Switchback) + Drift Alerts": False,
}
score = sum(checklist.values())
missing = [k for k, v in checklist.items() if not v]
print(f"Design Readiness: {score}/{len(checklist)} | Still to cover: {missing}")`,
      explanation: "Quick self-audit verifying that every critical systems dimension is addressed before ending a design review or interview.",
    },
    diagram: {
      title: "Frameworks And Practice Cases — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  S1["0-5m: Scope, KPI & SLA"] --> S2["5-15m: Data, Labels & Bias"]
  S2 --> S3["15-30m: Baseline -> Funnel & Loss"]
  S3 --> S4["30-40m: QPS, Latency & Fallback"]
  S4 --> S5["40-45m: A/B Test & Drift Loop"]`,
    },
  },
};
