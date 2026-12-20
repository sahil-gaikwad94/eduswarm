import type { TopicLesson } from "../topicLessons.js";

/**
 * AI Career Accelerator — 6 authored chapters.
 * ML Interview Playbook, Kaggle Grandmaster Workflows, Reading Papers Effectively,
 * Building an AI Portfolio, Open-Source Contributions & Building in Public,
 * and Reproducing Research Papers From Equations to Code.
 */
export const aiCareerAccelerator: Record<string, TopicLesson> = {
  "ai-ml-ai-career-accelerator-ml-interview-playbook": {
    intro: `AI/ML interviews don't test whether you memorized 40 obscure activation functions—they test **four concrete muscles**: (1) clean **ML Coding from scratch** (implementing attention, k-means, LoRA, or a training loop bug-free), (2) **ML Theory & Debugging** ("Your val loss spiked—list 5 causes"), (3) **ML System Design**, and (4) **Deep Project Ownership** where every number on your resume holds up under 5 layers of "Why?"

| Interview round | What actually gets graded | Classic fatal mistake |
|---|---|---|
| ML Coding (NumPy / PyTorch) | Clean shapes, broadcasting, numerical stability | Freezing on \`log-sum-exp\` or forgetting \`zero_grad()\` |
| ML Breadth & Debugging | First-principles intuition + diagnostic order | Reciting textbook definitions without debugging instincts |
| ML System Design | Scope, data/bias, latency SLA, trade-offs | Monologuing architecture with zero KPIs or numbers |
| Project Deep-Dive | Ownership, ablations, failures, real metrics | Saying "we trained a model" with no baselines or ablations |`,
    prereq: `Core ML/DL fundamentals, PyTorch tensors, and ML System Design basics.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| 5-Whys project defense | Explain **why** you chose every loss, split, and metric | Practice defending your #1 project against a skeptical reviewer |
| Numerical stability | Subtract \`max(x)\` before \`exp(x)\` in softmax | Instantly distinguishes real engineers from theory-only candidates |`,
    foundations: `### The 10 Highest-Yield From-Scratch ML Coding Implementations

If you can code these 10 cleanly in NumPy/PyTorch in under 15 minutes each without looking up docs, you are ready for 90% of ML coding rounds:
1. Numerically stable Softmax & Cross-Entropy Loss
2. Scaled Dot-Product + Causal Multi-Head Self-Attention
3. LoRA Linear Layer (with proper $A$ Kaiming / $B$ zero init)
4. K-Means Clustering (vectorized distance matrix)
5. Logistic Regression + L2 Gradient Descent
6. Exact IoU & Non-Max Suppression (NMS)
7. Top-$p$ / Temperature Sampling
8. BPE Tokenizer Merge Loop
9. Precision-Recall / ROC-AUC / NDCG@k
10. Clean PyTorch Training + Validation Loop (with \`eval()\`, \`inference_mode()\`, grad clip).`,
    concepts: [
      {
        title: "Structuring project deep-dives with the Problem -> Baseline -> Ablation -> Impact arc",
        body: `Never summarize a project as "I built a RAG chatbot using LangChain and OpenAI." Frame it like an engineering case study: **Problem & baseline** ("Naive chunking hit 58% Recall@5"), **key engineering insight** ("Switched to header-aware chunks + Hybrid RRF + reranker"), **quantified ablation** ("Recall jumped 58% $\\to$ 91%, latency stayed 680 ms"), and **what you'd fix next**!

\`\`\`widget
{"kind":"mlmetrics","preset":"cost"}
\`\`\`

**Predict → Test → Explain.** Practice explaining metric trade-offs interactively: interviewers **love** asking "Your classifier has 95% accuracy—is it ready to ship?" Walking cleanly through class imbalance, PR-AUC, and asymmetric FP/FN cost immediately signals senior judgment!

> **Common traps.** Listing a paper or library on your resume that you only copied from a tutorial! Interviewers pick the most impressive buzzword on your resume and drill 4 levels deep—if you wrote "FlashAttention" or "DPO", be ready to explain how it actually works under the hood.`,
      },
      {
        title: "Debugging rounds: systematic triage beats wild guessing",
        body: `When asked "Loss is NaN on step 200—what do you check?", answer in **priority order**: (1) Inspect raw batch for NaN/Inf/empty targets, (2) Check learning rate + warmup + gradient norm clipping, (3) Check numerical stability (log(0), FP16 overflow vs BF16), (4) Verify loss masking (\`-100\` ignore index when an entire batch is masked!).`,
      },
      {
        title: "Speaking tensor shapes out loud while coding",
        body: `In live PyTorch coding rounds, write shape comments beside every line (\`# (B, H, T, d_h)\`) and run a 2-line dummy-tensor assertion at the end. It prevents 90% of transpose/broadcasting bugs and makes your thought process effortless to follow!`,
      },
    ],
    worked: [
      {
        title: "Spotting 4 bugs in a 10-line interview PyTorch training loop",
        body: `**Buggy snippet:** Missing \`optimizer.zero_grad()\`, calling \`loss.backward()\` inside \`torch.no_grad()\`, forgetting \`model.eval()\` during validation (leaving Dropout active!), and accumulating \`total_loss += loss\` (keeping the entire autograd graph in VRAM instead of \`loss.item()\`!).

Catching all 4 in 30 seconds instantly passes most practical PyTorch debugging screens.`,
      },
      {
        title: 'Structuring a crisp 90-second STAR+Metrics engineering impact story',
        body: `**Weak answer:** "I built a RAG chatbot with LangChain and OpenAI and it worked well."
**Strong answer:**
- **Situation/Task:** Support agents spent 6 minutes per ticket searching 40,000 scattered Confluence docs; naive vector RAG hit only 58% Recall@5.
- **Action:** Built a hybrid BM25 + BGE-large retriever with Reciprocal Rank Fusion, cross-encoder reranking, and a 200-query golden eval suite in CI.
- **Result:** Raised Recall@5 from 58% $\\to$ **91%**, cut hallucination rate from 19% $\\to$ **3.2%**, and reduced median ticket handling time by **34%** at $0.004/query.`,
      },
    ],
    exam: [
      {
        question: "Why does writing `total_loss += loss` instead of `total_loss += loss.item()` inside a PyTorch loop cause an Out-Of-Memory (OOM) crash?",
        answer: "Accumulating the raw tensor `loss` retains references to the entire computation graph for every single batch in memory so autograd cannot free activations; `.item()` detaches a plain Python float.",
      },
      {
        question: "What happens if every single label in a PyTorch CrossEntropyLoss batch is masked with ignore_index=-100?",
        answer: "The denominator (count of valid tokens) is zero, producing `0/0 = NaN` loss—which immediately turns all model weights to NaN on the next optimizer step!",
      },
      {
        question: 'In an ML coding interview (e.g., implementing multi-head attention or k-means in pure NumPy/PyTorch), what 3 habits immediately separate top candidates?',
        answer: '1) **Annotate exact tensor shapes on every line** (`# (B, H, T, d_h)`), 2) **Handle numerical stability proactively** (subtract row max before `exp` in softmax, clamp `eps=1e-8` before `log`/`sqrt`), and 3) **Write a quick numerical/shape sanity test** (check probabilities sum to 1, check causal mask zeros future positions) before declaring done.',
      },
    ],
    cheat: [
      "Master the 10 core from-scratch NumPy/PyTorch implementations with explicit tensor shape comments.",
      "Frame every resume project as: Problem -> Baseline -> Ablation -> Quantified Impact -> Failure/Next Step.",
      "Triage debugging questions in priority order: Data -> LR/Grad Clip -> Numerical Stability -> Masking/Eval mode.",
      "Never list a technique on your resume unless you can defend it 4 'Whys' deep.",

      'Trap to avoid — Listing a paper or library on your resume that you only copied from a tutorial!',

      'The denominator (count of valid tokens) is zero, producing',
    ],
    recap: `ML interviews reward calm, first-principles craftsmanship: bug-free shape-annotated code, crisp debugging order, ablation-backed project stories, and grounded system trade-offs.`,
    code: {
      title: "Numerically stable Softmax + Cross-Entropy from scratch in NumPy",
      language: "python",
      code: `import numpy as np

def cross_entropy_stable(logits: np.ndarray, targets: np.ndarray) -> float:
    # logits: (B, C), targets: (B,) integer class indices
    shifted = logits - logits.max(axis=-1, keepdims=True)
    log_sum_exp = np.log(np.exp(shifted).sum(axis=-1))
    correct_logits = shifted[np.arange(len(targets)), targets]
    return float((log_sum_exp - correct_logits).mean())

logits = np.array([[1000.0, 1001.0, 999.0], [-50.0, -49.0, -51.0]])
print("Stable CE loss:", round(cross_entropy_stable(logits, np.array([1, 1])), 4))`,
      explanation: "Uses the log-sum-exp shift trick so even logits of magnitude 1000 never overflow float64.",
    },
    diagram: {
      title: "Career Accelerator Interview Playbook — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Prep["4-Pillar Prep"] --> Code["10 From-Scratch PyTorch/NumPy Drills"]
  Prep --> Debug["Systematic Triage (Data/LR/NaN)"]
  Prep --> Sys["5-Stage ML System Design"]
  Prep --> Story["Project Ablations (Baseline -> Lift)"]`,
    },
  },

  "ai-ml-ai-career-accelerator-kaggle-grandmaster-workflows": {
    intro: `What separates a **Kaggle Grandmaster** from someone who runs 50 random notebooks and drops 400 places on the private leaderboard? **One sacred rule: Trust Your CV (Cross-Validation).** Grandmasters win through **leak-free validation design**, **ruthless EDA & error analysis**, **domain feature engineering**, and **diverse model ensembling**—the exact same habits that win in real-world applied ML!

| Habit | Amateur workflow | Grandmaster workflow |
|---|---|---|
| Validation | Random 80/20 split; chase public LB | Mirror exact test split (Group/Time/Stratified K-Fold) |
| Iteration | Try 15 exotic architectures blindly | Fast baseline Day 1 $\\to$ log every single CV delta |
| Features | Dump raw columns into XGBoost | Target-encoded interactions, group aggregations, out-of-fold features |
| Ensembling | Average 5 identical LightGBMs | Blend **diverse families** (GBDT + Neural + Linear) via OOF |`,
    prereq: `Cross-validation, GBDTs (LightGBM/XGBoost/CatBoost), and data leakage.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Out-of-Fold (OOF) predictions | Collect val predictions from all $K$ folds into 1 full-dataset array | Gives exact leak-free CV score AND clean inputs for stacking! |
| GroupKFold / TimeSeriesSplit | Keep same user/patient/future dates strictly out of train folds | Prevents massive train-val leakage that causes leaderboard shake-ups |`,
    foundations: `### The Grandmaster 5-Step Loop

1. **Deep EDA (Before Modeling!)**: Check target distribution, missingness patterns, exact duplicates, train vs test covariate shift (**Adversarial Validation**!), and exact competition metric.
2. **Rock-Solid CV Scheme**: Build a 5-fold CV matching the **exact** test-set generation process (same users? use \`GroupKFold\`; future dates? use \`TimeSeriesSplit\`). If CV and Public LB move in the same direction, **never overfit the Public LB!**
3. **Fast Working Baseline**: End-to-end pipeline + submission in the first 2 hours.
4. **High-Leverage Feature Engineering & Error Analysis**: Inspect the 20 worst OOF errors—what signal is missing? Compute group aggregations (\`price / category_mean_price\`), lags, and leak-free **inside-fold Target Encoding**.
5. **Diverse Ensembling & Metric-Specific Post-Processing**: Blend genuinely different model families (LightGBM + CatBoost + Neural TabNet/MLP/DeBERTa) using Nelder-Mead / Ridge on OOF predictions, then optimize thresholds directly for the exact metric!`,
    concepts: [
      {
        title: "Adversarial Validation: catching train-test shift in 60 seconds",
        body: `Concatenate Train (label=0) and Test (label=1), drop the target, and train a quick LightGBM classifier! If AUC is **0.50**, train and test come from the same distribution. If AUC is **0.95**, look at the top feature importance—you just discovered a massive distribution shift (like a timestamp or ID drift) before wasting a week!

\`\`\`widget
{"kind":"treesensemble","preset":"boost"}
\`\`\`

**Predict → Test → Explain.** Tune tree depth, regularization, and learning rate in the Boosting lab: notice why Grandmasters use **low learning rate + early stopping on CV** alongside genuinely diverse model families rather than cranking one tree depth to 15!

> **Common traps.** Computing Target Encoding, TF-IDF, or StandardScaler on the **entire training set before K-Fold splitting**! That leaks validation targets into training features—inflating CV by +3% while hurting private test score! Always fit preprocessors strictly **inside** each training fold.`,
      },
      {
        title: "Why diversity beats raw individual score in ensembling",
        body: `Averaging a 0.901 LightGBM + 0.900 LightGBM (different seed) barely reaches 0.9015 because their errors are 98% correlated. Blending a **0.901 LightGBM + 0.893 Neural Network + 0.888 Ridge** routinely jumps to **0.909** because their errors cancel out! Always check the **OOF prediction correlation matrix**.`,
      },
      {
        title: "Metric-specific post-processing (free +1–3% lift)",
        body: `Never submit raw probabilities when the metric is F1, Cohen's Kappa, or Top-$k$ accuracy! Optimizing decision thresholds, clipping extreme log-loss probabilities (\`[1e-6, 1-1e-6]\`), or rank-averaging uncalibrated models on OOF folds regularly wins gold medals.`,
      },
    ],
    worked: [
      {
        title: "Why a 0.892 Neural Net improved a 0.905 GBDT ensemble",
        body: `**OOF scores:**
- LightGBM: \`0.9050\`
- CatBoost: \`0.9042\` (correlation with LGBM = \`0.97\`)
- PyTorch MLP with entity embeddings: \`0.8920\` (correlation with LGBM = \`0.81\`!)

**Blend results (on OOF):**
- 50% LGBM + 50% CatBoost = \`0.9061\` (+0.0011)
- 50% LGBM + 30% CatBoost + **20% MLP** = **\`0.9108\` (+0.0058)**!
Low error correlation beats slightly higher single-model score every single time.`,
      },
      {
        title: 'Combining diverse model families (GBDT + Neural Tabular + Linear) via out-of-fold stacking',
        body: `**Why ensembling 3 nearly identical XGBoost seeds barely moves the needle (+0.0004), while ensembling 3 diverse families jumps +0.0085:**
- **LightGBM (leaf-wise splits)** + **CatBoost (oblivious trees + ordered target stats)** + **MLP with entity embeddings** make **weakly correlated errors**!
- Generate strictly leak-free **Out-of-Fold (OOF)** predictions for every model on the exact same 5-fold split, then fit a simple Ridge/Logistic meta-learner (or rank average) on the OOF matrix — never tune blend weights on the public leaderboard!`,
      },
    ],
    exam: [
      {
        question: "What does an Adversarial Validation AUC of 0.96 between train and test sets tell you?",
        answer: "Train and test distributions differ sharply (e.g., different time periods, new regions, or shifted IDs). Inspect the top separating features to design a realistic CV split or drop non-generalizing leaky features.",
      },
      {
        question: "Why must Target Encoding be computed strictly inside each cross-validation fold?",
        answer: "Computing target means across the full training set uses validation labels to encode training rows, causing severe target leakage that inflates CV scores while degrading real test generalization.",
      },
      {
        question: 'Why does \'Trust your local CV, not the Public Leaderboard\' prevent catastrophic private-leaderboard shake-ups?',
        answer: 'Public leaderboards are scored on a small, fixed test slice (often 15–30% of test data). Hill-climbing hyperparameters against public LB scores silently overfits that exact slice! A properly designed local CV (grouped/time-split matching the true test distribution) has far lower variance and predicts private LB rank reliably.',
      },
    ],
    cheat: [
      "Golden Rule: Build leak-free CV matching the true test split and trust CV over noisy public leaderboards.",
      "Run Adversarial Validation early to catch train-test distribution shift.",
      "Keep all preprocessing & Target Encoding strictly inside each training fold.",
      "Ensemble genuinely **diverse** model families (GBDT + Neural + Linear) using OOF weights + metric post-processing.",

      'Trap to avoid — Computing Target Encoding, TF-IDF, or StandardScaler on the **entire training set before K-Fold splitting**!',

      'Train and test distributions differ sharply (e.g., different time periods, new regions, or shifted IDs).',
    ],
    recap: `Grandmaster workflows aren't magic tricks—they are relentless scientific discipline: leak-free CV, adversarial shift checks, error-driven feature engineering, and diverse OOF ensembling.`,
    code: {
      title: "Leak-free Out-of-Fold (OOF) blend weight optimizer",
      language: "python",
      code: `import numpy as np

# Simulated OOF predictions from 2 diverse models (GBDT + Neural)
y_true = np.array([0, 1, 1, 0, 1, 0, 1, 0])
oof_gbdt = np.array([0.12, 0.85, 0.60, 0.30, 0.90, 0.25, 0.72, 0.15])
oof_nn   = np.array([0.20, 0.78, 0.88, 0.10, 0.82, 0.18, 0.85, 0.22])

def bce(y, p): return float(-np.mean(y * np.log(p) + (1 - y) * np.log(1 - p)))

best_w, best_loss = 0.0, 1e9
for w in np.linspace(0, 1, 21):
    loss = bce(y_true, w * oof_gbdt + (1 - w) * oof_nn)
    if loss < best_loss:
        best_w, best_loss = w, loss
print(f"GBDT: {bce(y_true, oof_gbdt):.4f} | NN: {bce(y_true, oof_nn):.4f} | Optimal blend (w={best_w:.2f}): {best_loss:.4f}")`,
      explanation: "Finds the exact convex blend weight across diverse out-of-fold predictions minimizing validation log-loss.",
    },
    diagram: {
      title: "Accelerator Kaggle Grandmaster Workflows — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  EDA["1. EDA + Adversarial Val"] --> CV["2. Leak-Free K-Fold CV"]
  CV --> FE["3. Inside-Fold FE + Error Analysis"]
  FE --> Div["4. Diverse Families (GBDT + NN + Linear)"]
  Div --> Ens["5. OOF Blend + Metric Post-Proc"]`,
    },
  },

  "ai-ml-ai-career-accelerator-reading-papers-effectively": {
    intro: `Hundreds of AI papers drop on arXiv every single day—and reading every paper linearly from Abstract to Appendix takes 3 hours and still leaves you forgetting the core idea a week later! Strong researchers read with **Keshav's 3-Pass Method** plus a **skeptical experimental lens**: extract the core mechanism, check the ablations, spot weak baselines, and connect equations directly to code.

| Pass | Time budget | What you read | Output |
|---|---|---|---|
| **Pass 1 (Triage)** | **5–10 min** | Title, Abstract, Fig 1, Intro claims, Conclusion | Keep or skip? 1-sentence core delta |
| **Pass 2 (Mechanism)** | **30–45 min** | Method equations, architecture diagrams, main tables & **Ablations** | Can explain the idea on a whiteboard! |
| **Pass 3 (Reconstruct)** | **2–4 hours** | Proofs, hyperparameters, appendix, failure cases | Ready to implement or extend from scratch |`,
    prereq: `Core ML/DL notation and experimental evaluation basics.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Ablation table | Verify **each** proposed component actually contributed to the gain | A paper with 5 new tricks and no ablation hides which 1 actually mattered! |
| Compute-matched comparison | Check whether Model B only beat Model A because it trained 3x longer! | Always check FLOPs, params, and dataset size in Table 1 |`,
    foundations: `### The 4 Questions That Expose Weak Papers Immediately

When you open any ML paper's Results section, ask four sharp questions:
1. **Are the baselines strong and fairly tuned?** (Beating an untuned 2019 baseline doesn't prove much!)
2. **Is the comparison compute- and data-matched?** (Did their "novel architecture" also sneak in 2x more training tokens or better data filtering?)
3. **Do the ablations isolate each claim?** (Does removing Trick #2 drop accuracy by 4% or by 0.05% noise?)
4. **What are the error bars & failure modes?** (Are gains larger than multi-seed variance? Look in the Limitations/Appendix—that's where the real truth lives!)`,
    concepts: [
      {
        title: "Pass 1 -> Pass 2 -> Pass 3: matching depth to value",
        body: `Read **80% of papers in Pass 1 only** (building your mental map of the field in 5 minutes each), **15% in Pass 2** (deeply understanding methods you'll apply), and **5% in Pass 3** (foundational papers you will actually re-implement—like Attention, LoRA, FlashAttention, DPO, GRPO).

\`\`\`widget
{"kind":"attention","preset":"decoder"}
\`\`\`

**Predict → Test → Explain.** Next time you read a paper equation (like Scaled Dot-Product Attention), never just nod at the symbols—**plug in concrete tensor shapes and tiny 2x2 numbers** just like the interactive lab does! Turning symbols into shapes instantly reveals whether you truly understand the math.

> **Common traps.** Getting stuck for 2 hours on a dense notation-heavy Section 2 ("Preliminaries") of a paper before checking Figure 1 and Table 1! Always read **Figure 1 + Main Algorithm Box + Ablation Table** first to anchor your intuition, then decode equations with purpose.`,
      },
      {
        title: "Mapping equations directly to tensor shapes",
        body: `Every intimidating deep-learning equation is usually 3–5 lines of PyTorch! Write the exact shape above every symbol ($Q: [B, H, T, d_h]$) in the margin—90% of paper "mystery" evaporates the instant dimensions line up.`,
      },
      {
        title: "Building a searchable 5-line paper note bank",
        body: `If you don't write 5 lines right after reading, you'll forget the paper in 10 days. Capture strictly: (1) **Problem**, (2) **Key Idea (1 sentence)**, (3) **Core Equation / Trick**, (4) **Strongest Evidence & Caveat**, and (5) **Where I can use this**.`,
      },
    ],
    worked: [
      {
        title: "Red-flagging an overhyped benchmark claim in 90 seconds",
        body: `**Paper headline:** "Our NanoAttn beats Standard Transformer by +4.2% on Reasoning!"
**Quick Table 1 + Appendix audit:**
- Baseline Transformer trained for 50B tokens with LR \`1e-4\`.
- NanoAttn trained for **80B tokens** using a newer curated math mix and **no error bars**!
- **Verdict:** Confounded experiment—cannot attribute the +4.2% gain to the attention tweak until tested compute- and data-matched!`,
      },
      {
        title: 'Executing the Keshav 3-Pass method on a 15-page frontier AI paper in 30 minutes',
        body: `- **Pass 1 (5 min — Bird's-Eye):** Read Title, Abstract, Intro, Section headings, and Main Figure/Table 1. Decide: **What is the exact core delta over prior work?**
- **Pass 2 (15 min — Mechanism & Ablations):** Study the main equation and **Ablation Table** (often the most honest table in the paper — it reveals which 1 component drove 80% of the gain and which 3 tricks barely mattered!).
- **Pass 3 (10 min — Critical Audit):** Check compute budget, baseline fairness, dataset contamination risks, and whether you can re-implement the core equation in 30 lines of PyTorch.`,
      },
    ],
    exam: [
      {
        question: "Why is the Ablation Table often the single most informative table in an ML research paper?",
        answer: "Papers often bundle multiple changes together; the ablation table removes one component at a time under identical conditions, revealing which single idea actually drives the improvement versus cosmetic complexity.",
      },
      {
        question: "What is the fastest way to decode an unfamiliar deep-learning equation in a paper?",
        answer: "Annotate every symbol with its exact tensor shape (batch, sequence, channels) and trace a tiny concrete numerical example—converting abstract math directly into executable matrix operations.",
      },
      {
        question: 'Why is the **Ablation Study table** often more informative than the headline Table 1 benchmark comparison in an ML paper?',
        answer: 'Headline Table 1 often mixes a new architecture with more training data, better augmentation, or a longer schedule than prior baselines. The Ablation Table holds everything else constant and removes one proposed component at a time — proving which exact idea genuinely caused the improvement.',
      },
    ],
    cheat: [
      "Use Keshav's 3-Pass filter: 80% Pass 1 (5m), 15% Pass 2 (30m), 5% Pass 3 (implement).",
      "Always inspect Figure 1, Algorithm Box, and Ablation Table before grinding through dense preliminaries.",
      "Check 4 validity pillars: strong baselines, compute/data match, clean ablations, and multi-seed variance.",
      "Write exact tensor shapes over every equation and save a crisp 5-line takeaway note.",

      'Trap to avoid — Getting stuck for 2 hours on a dense notation-heavy Section 2 ("Preliminaries") of a paper before checking Figure 1 and Table 1!',

      'Papers often bundle multiple changes together; the ablation table removes one component at a time under identical conditions, revealing which single idea.',
    ],
    recap: `Effective paper reading is active triage and skeptical verification: filter fast in Pass 1, audit ablations and compute parity in Pass 2, and anchor every key equation to concrete tensor shapes.`,
    code: {
      title: "Structured 5-line Paper Card template generator",
      language: "python",
      code: `def paper_card(title: str, idea: str, trick: str, caveat: str, reuse: str) -> str:
    return (
        f"## {title}\\n"
        f"- **Core Idea:** {idea}\\n"
        f"- **Key Trick:** {trick}\\n"
        f"- **Caveat / Limit:** {caveat}\\n"
        f"- **Where to Apply:** {reuse}"
    )

print(paper_card(
    "LoRA (Hu et al., 2021)",
    "Freeze base weights W0 and learn low-rank delta B*A.",
    "Init B=0, A=Kaiming so Step 0 is exact identity; merge for 0ms latency.",
    "Needs ~10x higher LR than full FT; target ALL linear layers, not just Q/V.",
    "Domain adaptation & multi-tenant LLM serving on single GPUs."
))`,
      explanation: "Enforces a crisp 5-line synthesis format so every paper you read becomes permanent, actionable engineering memory.",
    },
    diagram: {
      title: "Accelerator Reading Papers Effectively — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Arxiv["New Paper"] --> P1["Pass 1 (5m): Abstract + Fig 1 + Claims"]
  P1 -->|Skip 80%| Drop["Archive 1-Liner"]
  P1 -->|Keep 20%| P2["Pass 2 (30m): Shapes + Ablations + Baselines"]
  P2 -->|Core 5%| P3["Pass 3: Reproduce From Equations to Code"]`,
    },
  },

  "ai-ml-ai-career-accelerator-building-an-ai-portfolio": {
    intro: `Hiring managers see **hundreds of identical portfolios** every week: Titanic survival notebooks, MNIST classifiers, and generic ChatGPT wrappers with zero evals! A **top-1% AI portfolio** needs only **2–3 flagship end-to-end projects**—each featuring a **live demo**, **real messy data**, **rigorous baselines + ablations**, **latency/cost benchmarks**, and an **honest failure-mode writeup**.

| Weak portfolio project | Standout flagship project |
|---|---|
| "RAG Chatbot over PDFs (LangChain)" | Hybrid RAG + Cross-Encoder over 10K filings, **eval table (+31% Recall@5)**, latency/cost breakdown |
| "Fine-tuned Llama on dataset X" | QLoRA distillation: 70B teacher $\\to$ 8B student, **ablation table, VRAM/tok/s chart, live demo** |
| Jupyter notebook with no README | Clean repo + tests + Docker + 60-sec GIF + architecture diagram + engineering blog post |`,
    prereq: `End-to-end ML project framing, evaluation suites, and Git/Docker hygiene.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Show, don't tell | Put a 30-sec demo GIF + benchmark table in the **top 10 lines** of README | Recruiters spend 20 seconds scanning a repo—hook them immediately! |
| Baseline comparison | Always compare your system against a dumb baseline | "88% accuracy" means nothing without knowing the baseline was 65% vs 87%! |`,
    foundations: `### Anatomy of a High-Signal GitHub README

Structure every flagship project README in this exact top-to-bottom order:
1. **1-Line Hook + 30-Second Demo GIF / Live URL** (visual proof it actually runs!).
2. **Architecture Diagram** (clean Mermaid or crisp system diagram).
3. **Evaluation & Ablation Table** (Baseline $\\to$ v1 $\\to$ Final with exact accuracy, P95 latency, and \$/1K queries).
4. **Key Engineering Decisions & Failure Analysis** (the 2–3 hardest bugs you hit and **why** your fix worked—this is what hiring managers actually read!).
5. **One-Command Quickstart** (\`docker compose up\` or \`pytest\`).`,
    concepts: [
      {
        title: "Picking 3 portfolio pillars that cover the full AI engineering spectrum",
        body: `Instead of 10 tiny half-finished repos, build **3 deep complementary projects**:
1. **From-Scratch Systems / Research Implementation** (e.g., miniature Transformer / BPE / Flash-style kernel or paper reproduction showing deep math+PyTorch mastery).
2. **Production Applied AI System** (e.g., Hybrid RAG, Vision+Tracking, or Bounded Agent with automated evals, CI checks, and latency/cost numbers).
3. **Real-World Data / Optimization Project** (e.g., fine-tuned/quantized domain model or streaming tabular system proving data hygiene & unit economics).

\`\`\`widget
{"kind":"mlopsserve","preset":"quant"}
\`\`\`

**Predict → Test → Explain.** Look at how concrete numbers (VRAM, tok/s, latency, cost) make technical engineering tangible: putting a clean benchmark table like this in your project README immediately separates you from 95% of tutorial-clone portfolios!

> **Common traps.** Hiding all your work in private repos or dumping 4,000 lines of unformatted code in one \`app.py\` with broken dependencies! Clean modular code, pinned \`requirements.txt\`, unit tests, and a working 3-command setup show you can ship on a real team.`,
      },
      {
        title: "Documenting failures & negative results (the secret signal)",
        body: `Tutorials pretend everything worked on the first try. Including a short **"What Didn't Work"** section ("We tried HyDE query expansion—it raised Recall@5 by 1% while adding 650 ms latency, so we cut it") proves genuine scientific judgment!`,
      },
      {
        title: "Writing a 1,000-word technical deep-dive post per flagship project",
        body: `Pair each flagship repo with one crisp technical blog post walking through the problem, bottleneck, benchmarks, and lessons learned—giving interviewers an unforgettable artifact to read before your interview.`,
      },
    ],
    worked: [
      {
        title: "Transforming a generic 'PDF Chatbot' into a standout flagship project",
        body: `**Before:** "PDF QA Bot using LangChain + GPT-4." (Zero differentiation.)
**Upgrade in 1 weekend:**
1. Curate a 50-question golden eval set including tricky tables and unanswerable questions.
2. Benchmark 3 configs in a README table: Fixed Chunk Dense (Recall 61%, Faithfulness 74%) $\\to$ Header-Aware Hybrid RRF (Recall 84%, Faithfulness 88%) $\\to$ + Cross-Encoder + Abstention (Recall **92%**, Faithfulness **96%**, P95 **780 ms**, **\$0.002/query**).
3. Add a 20-second demo GIF + 1-click \`pytest\` eval suite. Instantly top-1% portfolio signal!`,
      },
      {
        title: 'Upgrading a generic \'PDF Chat Wrapper\' into a hire-worthy systems portfolio project',
        body: `**Weak project:** Streamlit + LangChain PDF wrapper with zero evaluation or benchmarks.
**Hire-worthy transformation:**
1. **Measurable Benchmark:** Curate a 100-question eval set with ground-truth citations; publish a clean README table comparing Naive Chunking vs. Hybrid RRF + Reranker (Recall@5, Faithfulness, p95 latency, cost/1K queries).
2. **Failure Analysis:** Document 3 real failure modes you found and how you fixed them.
3. **One-Command Reproducibility:** Live demo URL + \`docker compose up\` + unit/eval tests passing in GitHub Actions.`,
      },
    ],
    exam: [
      {
        question: "Why does including a 'What Didn't Work' ablation section make an AI portfolio project dramatically stronger?",
        answer: "It proves you actually measured baselines, tested hypotheses rigorously, and made disciplined latency/quality trade-offs rather than blindly copying a tutorial.",
      },
      {
        question: "What are the two most important things to put in the top 15 lines of a flagship AI GitHub README?",
        answer: "A crisp 1-sentence problem statement with a visual demo (GIF/live link) and a concise benchmark/ablation table showing quantified improvements over a baseline.",
      },
      {
        question: 'Why does a compact, deeply evaluated project with a clear ablation table and latency/cost benchmarks beat 10 un-evaluated weekend tutorial clones on a resume?',
        answer: 'Hiring managers see hundreds of identical tutorial wrappers every week — they prove only copy-paste ability. One well-scoped system showing **real problem framing, quantitative baselines vs. iterations, failure analysis, and clean reproducible code** directly demonstrates production engineering judgment.',
      },
    ],
    cheat: [
      "2–3 deep flagship projects crush 15 shallow tutorial clones.",
      "Every flagship README needs: Demo GIF, Architecture Diagram, Baseline->Final Ablation Table, Latency/Cost, and Failure Analysis.",
      "Include clean tests, pinned dependencies, and a 'What Didn't Work' section.",
      "Publish 1 concise technical deep-dive post per flagship project.",

      'Trap to avoid — Hiding all your work in private repos or dumping 4,000 lines of unformatted code in one `app.py` with broken dependencies!',

      'It proves you actually measured baselines, tested hypotheses rigorously, and made disciplined latency/quality trade-offs rather than blindly copying a tutorial.',
    ],
    recap: `An unforgettable AI portfolio replaces tutorial clones with 2–3 deeply engineered, benchmarked systems—proving with real ablations, latency/cost numbers, and honest failure analysis that you can ship production AI.`,
    code: {
      title: "Generate a Markdown README ablation table from experiment JSON logs",
      language: "python",
      code: `runs = [
    {"name": "Baseline (Fixed Chunk + Dense)", "recall5": 0.61, "faith": 0.74, "p95_ms": 420, "cost_1k": 1.80},
    {"name": "+ Header Chunk + Hybrid RRF",    "recall5": 0.84, "faith": 0.88, "p95_ms": 510, "cost_1k": 1.90},
    {"name": "+ Cross-Encoder + Abstention",   "recall5": 0.92, "faith": 0.96, "p95_ms": 780, "cost_1k": 2.10},
]
print("| Variant | Recall@5 | Faithfulness | P95 Latency | $/1K Queries |")
print("|---|---|---|---|---|")
for r in runs:
    print(f"| {r['name']} | {r['recall5']:.0%} | {r['faith']:.0%} | {r['p95_ms']} ms | \${r['cost_1k']:.2f} |")`,
      explanation: "Auto-generates clean Markdown benchmark tables straight from logged eval runs so README numbers never go stale.",
    },
    diagram: {
      title: "Accelerator Building An Portfolio — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Proj["Flagship Project"] --> Demo["30s Demo GIF + Live App"]
  Proj --> Eval["Baseline -> Ablation + Cost Table"]
  Proj --> Code["Clean Modular Repo + CI Tests"]
  Proj --> Post["1000-Word Deep-Dive Writeup"]`,
    },
  },

  "ai-ml-ai-career-accelerator-open-source-contributions-and-building-in-public": {
    intro: `Cold-applying to 300 job portals puts you in a pile of 10,000 PDFs. **High-signal Open Source contributions and Building in Public** flip the funnel: maintainers, founders, and hiring engineers see your actual code, benchmarks, and engineering taste **before** you ever apply—turning cold outreach into warm inbound conversations!

| Contribution type | Difficulty to land | Career signal |
|---|---|---|
| Drive-by typo PR | Trivial | Low (often seen as spam) |
| **Reproducible Bug Fix + Regression Test** | Medium | **Very high** (maintainers love these!) |
| **Benchmark / Eval / Docs Example** | Low–Medium | High (helps hundreds of users immediately) |
| **Focused Feature / Kernel / Integration** | High | Top-tier (direct maintainer relationships) |`,
    prereq: `Git branching/rebasing, pytest, and reading unfamiliar codebases.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Minimal Reproducible Example (MRE) | Shrink a bug to a 10-line standalone script | Cuts maintainer triage time from 2 hours to 2 minutes! |
| Small atomic PRs | Keep each PR focused on ONE bug or feature | 2,000-line "refactor everything" PRs get closed unread |`,
    foundations: `### How to Land Real PRs in Major AI Repos (PyTorch, vLLM, Hugging Face, llama.cpp)

1. **Use the library on a real project** until you hit a genuine rough edge, edge-case crash, or missing eval script—those are the best PRs!
2. **Search Issues with \`good first issue\`, \`bug\`, or \`help wanted\`** that have **no linked open PR**.
3. **Before coding a big change, comment briefly on the issue** with your proposed 3-bullet fix to verify maintainers want it.
4. **Ship a Surgical PR**: small diff, **new unit test that fails before your fix and passes after**, exact before/after benchmark numbers, and zero unrelated formatting noise!

### Building in Public Without Sounding Like Hype Spam

Nobody engages with "Day 14 of learning AI! Today I read about Transformers! 🚀" People **bookmark and share** **concrete artifacts**:
- "I benchmarked Qwen-7B INT4 vs FP8 on an L4 GPU—here's the exact TTFT/VRAM chart and why batch 16 hit a cliff."
- "My RAG pipeline had 35% silent failures—here's the 4-line query-rewrite fix that bumped Recall@5 from 61% to 88%."`,
    concepts: [
      {
        title: "Anatomy of a PR maintainers merge in 24 hours",
        body: `Maintainers are chronically overloaded. Make reviewing your PR effortless: (1) link the issue, (2) state root cause in 2 sentences, (3) show exact test output / before-after benchmark, and (4) keep the diff tight and clean!

\`\`\`widget
{"kind":"datapipeline","preset":"schema"}
\`\`\`

**Predict → Test → Explain.** Just like automated schema contracts protect data pipelines, **minimal failing-then-passing regression tests** protect open-source repos—never submit a bug-fix PR without a test that would have caught the bug!

> **Common traps.** Opening unsolicited AI-generated mega-PRs that reformat 40 files or add speculative abstractions nobody asked for! Maintainers immediately close "AI slop PRs"—always write lean, human-verified, tested code you understand line by line.`,
      },
      {
        title: "High-leverage public artifacts: micro-benchmarks, visualizers & eval harnesses",
        body: `Small, focused open-source tools—an interactive attention visualizer, a 50-line quantization benchmark script, or a clean reproduction of a fresh arXiv paper—routinely earn hundreds of GitHub stars and recruiter DMs in a single weekend.`,
      },
      {
        title: "Compounding reputation through consistency",
        body: `One high-substance technical breakdown every 2 weeks (26 artifacts/year) builds an undeniable public track record of taste, rigor, and execution speed.`,
      },
    ],
    worked: [
      {
        title: "Turning a real bug you hit into a merged open-source PR",
        body: `**Scenario.** While evaluating a local tokenizer/loader, empty strings trigger an unhandled \`ZeroDivisionError\`.
1. Write a 6-line MRE reproducing the crash.
2. Add a 2-line guard + a \`pytest\` unit test covering \`""\` and whitespace-only inputs.
3. Open a crisp PR titled \`fix: handle empty input cleanly without ZeroDivisionError\` with the exact test command output. Merged cleanly in 18 hours!`,
      },
      {
        title: 'Landing your first merged PR in a major AI library (PyTorch / HuggingFace / vLLM)',
        body: `**High-hit-rate strategy:**
1. Skip massive unrequested feature PRs (maintainers rarely have bandwidth to review 1,500 lines from a stranger).
2. Target a well-scoped bug, missing edge-case test, or numerical stability fix labeled \`good first issue\` or confirmed in an issue thread.
3. Open a minimal, focused PR (<150 lines) with a **failing-before / passing-after unit test**, clean type hints, and a 3-bullet summary of root cause + verification.`,
      },
    ],
    exam: [
      {
        question: "What single addition makes an open-source bug-fix PR dramatically more likely to be merged quickly?",
        answer: "A minimal, deterministic unit test that fails on the old code (reproducing the bug) and passes with your fix, paired with a tight, focused diff.",
      },
      {
        question: "What separates high-signal 'building in public' posts from low-signal noise?",
        answer: "Sharing concrete, falsifiable engineering artifacts—benchmarks, before/after ablations, debugging stories, and working code/visuals—rather than vague study announcements.",
      },
      {
        question: 'Why does writing technical \'build logs\' showing exact experiments, dead ends, and quantitative benchmarks build far more credibility than generic AI news summaries?',
        answer: 'Anyone can summarize a press release; very few engineers publish reproducible measurements, profiler screenshots, ablation tables, and honest post-mortems of what failed. Concrete empirical artifacts signal real hands-on competence to founders, researchers, and hiring managers.',
      },
    ],
    cheat: [
      "Target real bugs, missing tests, or clean benchmarks in AI repos you actually use.",
      "Keep PRs tiny, atomic, and backed by a failing-then-passing regression test.",
      "Never submit bloated unverified AI-slop PRs; align on the issue first for larger changes.",
      "Build in public with concrete numbers, charts, and debugging lessons—never empty hype.",

      'Trap to avoid — Opening unsolicited AI-generated mega-PRs that reformat 40 files or add speculative abstractions nobody asked for!',

      'A minimal, deterministic unit test that fails on the old code (reproducing the bug) and passes with your fix, paired with a tight, focused diff.',
    ],
    recap: `Open source and building in public turn invisible skill into public proof—ship small, test-backed PRs maintainers love and share concrete benchmarks, ablations, and debugging insights regularly.`,
    code: {
      title: "Clean PR description & regression-test checklist verifier",
      language: "python",
      code: `def check_pr_ready(diff_lines: int, has_regression_test: bool, links_issue: bool, has_before_after: bool):
    issues = []
    if diff_lines > 250: issues.append("Diff too large — split into smaller atomic PRs.")
    if not has_regression_test: issues.append("Add a unit test that fails without your fix.")
    if not links_issue: issues.append("Reference the issue or confirm maintainer alignment.")
    if not has_before_after: issues.append("Include exact before/after output or benchmark.")
    return "READY TO OPEN!" if not issues else issues

print(check_pr_ready(diff_lines=42, has_regression_test=True, links_issue=True, has_before_after=True))`,
      explanation: "Audits your pull request against the four habits that earn fast merges from open-source maintainers.",
    },
    diagram: {
      title: "And Building In Public — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Use["Use AI Repo on Real Project"] --> Bug["Find Edge Case / Benchmark Gap"]
  Bug --> MRE["Minimal Repro + Failing Test"]
  MRE --> PR["Tiny Atomic PR -> Merged"]
  PR --> Share["Share Concrete Benchmark / Lesson Publicly"]`,
    },
  },

  "ai-ml-ai-career-accelerator-reproducing-research-papers-from-equations-to-code": {
    intro: `Reading a paper gives you the **illusion** of understanding; **reproducing it from scratch in PyTorch** forces you to confront every hidden initialization, normalization epsilon, gradient scaling, and learning-rate detail the paper tucked into Appendix C! Even better, a clean, verified reproduction on a small scale is one of the strongest research-engineering superpowers you can build.

| Stage | Goal | Verification gate |
|---|---|---|
| 1. Math $\\to$ Shapes | Translate every equation to exact tensor dimensions | Dummy forward pass matches all shapes |
| 2. Unit & Gradient Invariants | Check Step-0 loss, numerical grad check, symmetries | Exact match to analytical expectation |
| 3. Tiny-Batch Overfit | Overfit 16 examples to loss $\\approx 0$ in 100 steps | Proves gradients & loss wiring have zero silent bugs! |
| 4. Scale-Down Benchmark | Match reference curve on small dataset (e.g., TinyStories / CIFAR) | Loss curve tracks baseline + ablation matches paper's **direction** |`,
    prereq: `PyTorch autograd, tensor broadcasting, and paper reading (3-Pass).

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Step-0 loss check | Verify initial loss matches random entropy (e.g., $\\ln V$) | Catches wrong init scale or missing softmax/log-softmax instantly! |
| Gradient flow check | Verify \`p.grad\` is non-None and non-zero for every trainable param | Catches accidental \`.detach()\` or dead branches |`,
    foundations: `### The 5 Hidden Details Papers Frequently Omit (Check Appendix & Official Code!)

When your reproduction trails the paper by 3%, it is almost always one of these five culprits:
1. **Weight initialization & residual scaling**: e.g., GPT-2 scales residual output projections by $\\!1/\\sqrt{2L}$!
2. **Weight decay exclusions**: Never apply AdamW weight decay to 1D LayerNorm/RMSNorm gains or biases!
3. **LR schedule & warmup**: Cosine decay to \`0.1 * max_lr\` (not \`0\`), plus exact warmup steps.
4. **Epsilon & precision**: \`RMSNorm\` / \`LayerNorm\` computed in **FP32** even under BF16 autocast; exact \`eps = 1e-5\` vs \`1e-6\`.
5. **Data preprocessing & augmentation**: Exact image normalization stats, RandAugment strength, or tokenizer BOS/EOS placement.`,
    concepts: [
      {
        title: "The 4-gate verification ladder before launching any long GPU run",
        body: `Never write 500 lines of a new architecture and immediately launch a 12-hour training run! Climb the 4-gate ladder on CPU/1-GPU in 10 minutes:
1. **Shape + NaN Test**: Random input $\\to$ exact output shape, zero NaNs.
2. **Step-0 Loss Test**: Matches theoretical random guess ($\\ln C$).
3. **Batch-Independence Test**: Perturb example #0 in a batch and assert gradients for example #1 change by **exactly \`0.0\`** (catches silent cross-batch transpose/view bugs!).
4. **1-Batch Overfit Test**: Loss plunges to $<0.01$ in 50–100 steps.

\`\`\`widget
{"kind":"backprop","preset":"chain"}
\`\`\`

**Predict → Test → Explain.** Trace gradient flow in the Backprop lab: when implementing a paper from equations, checking every parameter's gradient magnitude on Step 1 immediately reveals dead branches, saturated activations, or missing residual scaling!

> **Common traps.** Trying to reproduce a 70B-parameter paper at full scale on 1 GPU! Instead, **scale down cleanly** (e.g., 25M–125M params on TinyStories/FineWeb-Edu) and verify that the paper's **relative improvement** over a matched baseline reproduces faithfully.`,
      },
      {
        title: "Bit-for-bit parity checks against reference checkpoints",
        body: `If the paper released weights, load their exact weights into **your** from-scratch PyTorch class and assert \`(my_out - ref_out).abs().max() < 1e-5\`! That single test catches subtle RoPE interleaving bugs (adjacent pairs vs split-half pairs!) in 3 seconds!`,
      },
      {
        title: "Deterministic seeds & logging every divergence",
        body: `Fix \`torch.manual_seed\`, compare train loss step-by-step for the first 50 steps against the baseline, and document every sneaky detail you uncovered—that writeup becomes instant gold for your portfolio and team.`,
      },
    ],
    worked: [
      {
        title: "Catching a silent cross-batch bug with the Batch-Independence test",
        body: `**Bug.** Engineer accidentally wrote \`x.view(-1, T, D)\` after a wrong transpose, mixing Batch and Head dimensions! Forward pass ran with zero shape errors and loss even went down slowly—yet validation was garbage!

**Batch-Independence test:** Compute loss ONLY on \`out[0]\`, call \`backward()\`, and check \`x.grad[1].abs().sum()\`.
- Expected: **\`0.0\`** (sample 1 must have zero influence on sample 0!).
- Actual: \`4.82\` $\\implies$ **Instant catch in 0.2 seconds!**`,
      },
      {
        title: 'Debugging a paper reproduction that trains cleanly yet scores 6 points below the paper',
        body: `**Systematic diff checklist:**
1. **Tokenizer & preprocessing:** Check exact prompt template, BOS/EOS tokens, and image normalization mean/std.
2. **Optimizer & schedule nuances:** Weight decay applied to LayerNorm/biases? Cosine min-LR ratio (\`0.1\` vs \`0.0\`)? Effective global batch size (\`micro_batch × grad_accum × GPUs\`)?
3. **Initialization & precision:** Check BF16 vs. FP16 loss scaling and residual-branch init scaling. Over 80% of reproduction gaps hide in data preprocessing or learning-rate schedule, not the model equations!`,
      },
    ],
    exam: [
      {
        question: "What sneaky class of bugs does the 'Batch-Independence gradient test' catch that standard shape assertions miss?",
        answer: "Accidental mixing of the batch dimension with sequence/head dimensions during `.view()`, `.reshape()`, or wrong-axis `.mean()/LayerNorm` calls—where output shapes still look valid but samples corrupt each other.",
      },
      {
        question: "Why should you exclude LayerNorm/RMSNorm weights and bias vectors from AdamW weight decay?",
        answer: "Norm gains and biases control activation scale and centering rather than capacity; shrinking them toward zero distorts normalization stability and degrades convergence.",
      },
      {
        question: 'Why should you ALWAYS build a tiny synthetic \'toy-scale\' test (overfitting 1 batch + verifying gradient flow and loss at step 0) before running a full paper reproduction?',
        answer: 'A subtle bug (wrong mask sign, transposed softmax axis, detached tensor) can burn 48 hours of GPU budget before you notice. Toy-scale verification catches 90% of implementation bugs in **under 60 seconds on a CPU**.',
      },
    ],
    cheat: [
      "Climb the 4-gate ladder before long runs: Shape/NaN -> Step-0 Loss -> Batch-Independence -> 1-Batch Overfit.",
      "Always check the 5 hidden details: residual init scaling, 1D weight-decay exclusion, FP32 norms, LR warmup, and BOS/EOS tokens.",
      "When reference weights exist, verify bit-for-bit forward parity (`max_diff < 1e-5`) first.",
      "Scale down big papers cleanly and reproduce the **relative ablation gain** over a matched baseline.",

      'Trap to avoid — Trying to reproduce a 70B-parameter paper at full scale on 1 GPU!',

      'Accidental mixing of the batch dimension with sequence/head dimensions during',
    ],
    recap: `Reproducing papers from equations to code builds deep intuition fast: climb the 4-gate sanity ladder, audit the 5 commonly omitted hyperparameters, and verify bit-for-bit forward parity or scaled-down relative ablations.`,
    code: {
      title: "Automated Batch-Independence & Gradient-Flow sanity test in PyTorch",
      language: "python",
      code: `import torch, torch.nn as nn

def test_batch_independence(model: nn.Module, x: torch.Tensor):
    model.eval()
    x = x.clone().detach().requires_grad_(True)
    out = model(x)
    out[0].sum().backward()  # loss depends ONLY on sample 0
    leak = x.grad[1:].abs().max().item()
    assert leak == 0.0, f"Cross-batch leakage detected! max grad on other samples = {leak}"
    print("PASS: Zero cross-batch leakage!")

test_batch_independence(nn.Sequential(nn.Linear(16, 32), nn.GELU(), nn.Linear(32, 8)), torch.randn(4, 16))`,
      explanation: "Instantly catches subtle reshape/transpose bugs that mix information across independent examples in a batch.",
    },
    diagram: {
      title: "From Equations To Code — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Eq["Paper Equations + Shapes"] --> G1["Gate 1: Shape + Step-0 Loss"]
  G1 --> G2["Gate 2: Batch-Independence Grad Test"]
  G2 --> G3["Gate 3: Overfit 1 Tiny Batch"]
  G3 --> G4["Gate 4: Scaled-Down Matched Ablation"]`,
    },
  },
};
