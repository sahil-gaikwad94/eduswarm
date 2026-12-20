import type { TopicLesson } from "../topicLessons.js";

/**
 * Data Engineering Essentials — 6 authored chapters.
 * Production pipelines, validation, human feedback loops, lakehouses, streaming, and contracts.
 */
export const dataEngineeringEssentials: Record<string, TopicLesson> = {
  "ai-ml-data-engineering-essentials-data-pipelines-and-orchestration": {
    intro: `A Jupyter notebook that ran once on Tuesday is not a data pipeline. Production AI depends on scheduled, reproducible **Directed Acyclic Graphs (DAGs)** that can fail at 3 AM, retry cleanly without duplicating rows, and backfill six months of history deterministically.

| Pipeline property | What it guarantees | Failure it prevents |
|---|---|---|
| Idempotency | Re-running day $T$ yields identical output | Doubled revenue / duplicated training rows |
| Atomic partition swap | Write to staging, swap on success | Half-written corrupt tables read by trainers |
| Explicit lineage | Every model points to exact input snapshot | "We can't reproduce last month's model" |`,
    prereq: `SQL transformations and Parquet storage basics.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| DAG | Know tasks have dependencies and no cycles | Downstream task runs only after all upstreams succeed |
| Partitioning | Organize files by \`dt=YYYY-MM-DD/\` | Lets you overwrite one day atomically without touching history |`,
    foundations: `### Three habits that carry the chapter

1. **Make every task idempotent.** Never \`INSERT\` blindly on retry — overwrite the target date partition (\`INSERT OVERWRITE\` / atomic directory swap) or \`MERGE\` on a deterministic key.
2. **Parameterize by logical date (\`ds\`), never \`datetime.now()\`.** Calling \`now()\` makes backfills impossible because re-running January in March reads March's clock!
3. **Separate Bronze (raw), Silver (cleaned/deduped), and Gold (model features)** layers so downstream bugs can always be replayed from immutable raw data.

### Idempotency, Atomic Writes & Backfill Determinism

A production ML data pipeline is a **Directed Acyclic Graph (DAG)** of pure, **idempotent** transformations: running task $T(\\text{date}=d)$ once or five times MUST produce bit-for-bit identical output with zero duplicate rows.

**Three non-negotiable engineering patterns:**
1. **Partition-scoped overwrite (never blind \`APPEND\`):** Write output to a staging path (\`s3://.../date=2026-12-20/_tmp_run42/\`), run quality gates, then atomically swap/overwrite the target partition (\`date=2026-12-20/\`). If a worker crashes mid-write, downstream ML training never sees half-written files!
2. **Explicit logical date (\`ds\`) vs. wall-clock \`now()\`:** Never filter by \`CURRENT_TIMESTAMP\` inside a batch job — otherwise re-running last Tuesday's failed job today reads today's data instead of Tuesday's! Always parameterize by the logical partition window \`[start_ts, end_ts)\`.
3. **Asset-centric lineage:** Track upstream dataset hashes so a schema change or late backfill automatically flags stale downstream feature tables and models.`,
    concepts: [
      {
        title: "Idempotent backfills and atomic partition writes",
        body: `Imagine a nightly feature job fails halfway after writing 400K of 1M rows. If your pipeline appends naively, retrying produces 1.4M rows and corrupts every downstream aggregate. Writing to a temporary path and atomically replacing partition \`dt=2026-12-20/\` guarantees consumers see either the complete old partition or the complete new one — never a torn half-state.

\`\`\`widget
{"kind":"datapipeline","preset":"leakage"}
\`\`\`

**Predict → Test → Explain.** Notice how pipeline hygiene extends directly into ML splitting: just as date-partitioned DAGs isolate days cleanly, train/val pipelines must isolate folds before fitting any stateful transform.

> **Common traps.** Using \`CURRENT_TIMESTAMP()\` inside a backfill SQL query — every historical day accidentally gets stamped with today's date!`,
      },
      {
        title: "Orchestrators (Airflow, Dagster, Prefect) and asset-centric thinking",
        body: `Modern orchestrators like Dagster model **data assets** (tables, feature sets, trained checkpoints) rather than opaque cron scripts, tracking freshness, upstream dependencies, and schema metadata automatically.`,
      },
      {
        title: "Backpressure, retries, and dead-letter queues",
        body: `Distinguish transient failures (network hiccup $\\to$ retry with backoff) from poison records (malformed JSON $\\to$ route to a dead-letter queue with alert) so one bad row doesn't stall a 10M-row pipeline.`,
      },
    ],
    worked: [
      {
        title: "Fixing a nightly DAG that double-counted features after a retry",
        body: `**Bug.** Worker crashed after appending 50% of \`2026-11-04\` features; Airflow retried and appended 100% more, inflating user event counts by 1.5×.

**Fix.** Write output to \`staging/dt=2026-11-04/run_id=...\`, validate row count & null invariants, then atomically overwrite \`gold/dt=2026-11-04/\`. Retries are now 100% idempotent.`,
      },
      {
        title: 'Fixing a non-idempotent daily feature job that doubled revenue on retry',
        body: `**Incident.** An Airflow task timed out at 95% completion after writing 950K rows via \`INSERT INTO daily_features\`. Airflow's automatic retry ran the task again, inserting another 1M rows — inflating daily revenue features by 1.95× for that day!

**Fix (Write-Audit-Publish pattern):**
1. **Write** the entire partition \`ds = '2026-12-19'\` into a staging table/branch.
2. **Audit** row count, null rate, and primary-key uniqueness (\`COUNT(*) == COUNT(DISTINCT user_id)\`).
3. **Publish** atomically via \`DELETE WHERE ds = '2026-12-19'; INSERT ...\` inside one transaction (or Iceberg/Delta partition overwrite). Retries are now 100% safe.`,
      },
    ],
    exam: [
      {
        question: "Why must batch pipelines parameterize by logical execution date (`ds`) instead of calling `datetime.now()`?",
        answer: "If a pipeline fails and is backfilled three days later, `datetime.now()` queries the wrong time window and breaks determinism. Passing `ds` explicitly guarantees that running the job for 2026-11-04 always processes the exact same data.",
      },
      {
        question: "What does the Medallion (Bronze / Silver / Gold) architecture buy an ML team?",
        answer: "Immutable Bronze raw data lets teams fix cleaning bugs (Silver) or engineer new model features (Gold) and replay history cleanly without re-ingesting from upstream APIs.",
      },
      {
        question: 'Why is an unpartitioned `SELECT * FROM events WHERE created_at >= NOW() - INTERVAL \'1 day\'` an anti-pattern in orchestrated ML pipelines?',
        answer: 'It breaks **determinism and backfillability**. Because `NOW()` shifts every second, re-running a failed job 3 hours later or backfilling 30 days of historical training features produces different rows every time. Pass the immutable logical interval `[{{ data_interval_start }}, {{ data_interval_end }})` explicitly.',
      },
    ],
    cheat: [
      "Idempotency: re-running a date partition must produce byte-identical results.",
      "Pass logical date `ds` explicitly; ban `datetime.now()` in transforms.",
      "Write to staging -> validate -> atomic partition swap.",
      "Bronze (raw immutable) -> Silver (cleaned/deduped) -> Gold (ML features).",
      "Route poison rows to a dead-letter queue instead of silently dropping or crashing forever.",

      'Trap to avoid — Using `CURRENT_TIMESTAMP()` inside a backfill SQL query — every historical day accidentally gets stamped with today\'s date!`,',
    ],
    recap: `Reliable ML pipelines are deterministic, idempotent DAGs partitioned by logical time with immutable raw archives and atomic writes.`,
    code: {
      title: "Idempotent atomic partition writer",
      language: "python",
      code: `import os, shutil, tempfile

def write_partition_atomic(target_dir: str, write_fn):
    parent = os.path.dirname(target_dir)
    os.makedirs(parent, exist_ok=True)
    tmp_dir = tempfile.mkdtemp(dir=parent, prefix=".staging_")
    try:
        write_fn(tmp_dir)
        if os.path.exists(target_dir):
            shutil.rmtree(target_dir)
        os.replace(tmp_dir, target_dir)
    except Exception:
        shutil.rmtree(tmp_dir, ignore_errors=True)
        raise`,
      explanation: "Stages outputs in a temporary directory on the same filesystem and swaps atomically only after full completion.",
    },
    diagram: {
      title: "Data Pipelines And Orchestration — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Raw["Bronze (Immutable Raw)"] --> Clean["Silver (Dedup + Validate)"]
  Clean --> Feat["Gold (Partitioned ML Features)"]
  Feat --> Train["Reproducible Training Snapshot"]`,
    },
  },

  "ai-ml-data-engineering-essentials-data-quality-and-validation": {
    intro: `Models never throw a syntax error when an upstream team silently changes \`price\` from dollars to cents or starts logging \`null\` for 40% of mobile users — they quietly learn garbage and bleed revenue for weeks. **Automated data validation** puts unit tests directly on your data before it ever touches training or serving.

| Validation tier | What it checks | Example assertion |
|---|---|---|
| Schema & types | Columns exist with expected dtypes | \`user_id: int64, not null\` |
| Domain & range | Physical/business bounds | \`0 <= age <= 120\`, \`prob in [0, 1]\` |
| Distributional | Drift vs historical baseline | PSI < 0.2, null-rate jump < 2× |`,
    prereq: `Basic statistics (quantiles, null rates) and pipeline stages.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Population Stability Index (PSI) | Know PSI measures distribution shift across bins | PSI < 0.1 stable; > 0.25 major shift |`,
    foundations: `### Circuit Breakers vs Warnings

- **Hard failures (halt pipeline):** broken schema, primary key duplicates, >10% null spike in a core feature, label leakage detected.
- **Soft warnings (alert & investigate):** subtle quantile drift, new rare categorical value, minor volume dip on a holiday.

### Quantifying Distribution Drift: Population Stability Index (PSI) & KS Test

Schema checks catch broken types (\`NaN\`, wrong dtype), but silent **semantic drift** (e.g., an upstream app switches price from dollars to cents, or a sensor clips at 0) passes type checks while destroying model accuracy.

**Population Stability Index (PSI)** measures shift between baseline distribution $P$ (training) and live distribution $Q$ (serving) across $B$ quantile bins:
$$\\text{PSI} = \\sum_{b=1}^B (Q_b - P_b) \\ln\\!\\left(\\frac{Q_b}{P_b}\\right)$$
- $\\text{PSI} < 0.10$: Stable (no action).
- $\\!0.10 \\le \\text{PSI} < 0.25$: Moderate shift — investigate upstream features.
- $\\text{PSI} \\ge 0.25$: Significant shift — alert on-call & trigger retrain/fallback!

For continuous features, the **Kolmogorov–Smirnov (KS) statistic** $D = \\sup_x |F_P(x) - F_Q(x)|$ measures the maximum vertical gap between empirical CDFs (note: on $\\!10^6$ rows, $p$-values trigger on tiny meaningless shifts — always alert on **effect size** $D$ or PSI, never $p$-value alone!).`,
    concepts: [
      {
        title: "Catching silent feature corruption and training-serving skew",
        body: `The deadliest ML bug is **training-serving skew**: training computes \`age_days\` using UTC midnight while serving computes it in local time, or training drops nulls while serving fills \`0\`.

\`\`\`widget
{"kind":"datapipeline","preset":"schema"}
\`\`\`

**Predict → Test → Explain.** Test all three schema mutations above and identify which changes require an expand-and-contract migration versus a safe additive deploy.

> **Common traps.** Validating only row counts! A table can have the exact expected 1,000,000 rows while a key column silently flipped to 100% \`0.0\`.`,
      },
      {
        title: "Validating at the boundary (Pandera / Great Expectations)",
        body: `Declare executable schemas right beside your feature code: check uniqueness, null ceilings, allowed enum sets, and cross-column invariants (\`checkout_ts >= signup_ts\`).`,
      },
      {
        title: "Statistical drift checks (KS test & PSI)",
        body: `Compare today's feature quantiles against the training reference snapshot. Track **null rate**, **p50/p99**, and **unseen category rate** every day — they catch 90% of real incidents before complex drift detectors do.`,
      },
    ],
    worked: [
      {
        title: "Stopping a $100× currency unit bug before retraining",
        body: `**Incident.** Payments migrated from dollars (\`19.99\`) to integer cents (\`1999\`) without notifying ML.

**Catch.** A Pandera range & median-ratio gate (\`assert 0.5 <= curr_median / ref_median <= 2.0\`) immediately halted the nightly training DAG and paged the owning team before the broken model could overwrite production.`,
      },
      {
        title: 'Hand-computing PSI to detect a silent upstream unit change',
        body: `**Setup.** Training \`order_amount\` fell into 3 quantile bins with proportions $P = [0.33, 0.34, 0.33]$. After a backend deploy, today's serving proportions shift to $Q = [0.10, 0.30, 0.60]$.

**Calculation:**
- Bin 1: $(0.10 - 0.33)\\ln(0.10 / 0.33) = (-0.23)(-1.194) = 0.275$.
- Bin 2: $(0.30 - 0.34)\\ln(0.30 / 0.34) = (-0.04)(-0.125) = 0.005$.
- Bin 3: $(0.60 - 0.33)\\ln(0.60 / 0.33) = (+0.27)(+0.598) = 0.161$.
- **Total $\\text{PSI} = 0.275 + 0.005 + 0.161 = \\mathbf{0.441} \\ge 0.25$!**

**Action.** Automated circuit breaker blocks the corrupted partition before it enters tonight's retraining run.`,
      },
    ],
    exam: [
      {
        question: "Why is checking row count alone insufficient as a data quality gate?",
        answer: "Upstream bugs frequently preserve row counts while corrupting column semantics — such as unit shifts (dollars to cents), 100% default-zero fills, or stale duplicate snapshots.",
      },
      {
        question: "What is training-serving skew and how do you prevent it?",
        answer: "Training-serving skew occurs when feature transformations differ between offline training and online inference. Prevent it by sharing one transformation library/feature store and logging served features to compare against offline backfills.",
      },
      {
        question: 'Why should you alert on drift effect size (like PSI $\\ge 0.25$ or Wasserstein distance) instead of statistical significance ($p < 0.05$) on a 5-million-row feature table?',
        answer: 'At $N = 5 \\times 10^6$, standard errors scale as $\\!1/\\sqrt{N} \\approx 0.0004$, so even a practically meaningless 0.1% shift in a feature mean yields $p < 10^{-10}$, causing constant alert fatigue. Effect-size metrics (PSI, JS divergence, KS $D$) measure **how much** the distribution moved regardless of sample size.',
      },
    ],
    cheat: [
      "Test 4 pillars: schema/types, uniqueness, domain ranges, and distributional drift.",
      "Always assert cross-column invariants (`end_ts >= start_ts`).",
      "Use hard circuit breakers for schema/null spikes and soft alerts for mild drift.",
      "Track null-rate, p50/p99, and unseen-category rate daily.",
      "Compare logged served features against offline training features to detect skew.",

      'Upstream bugs frequently preserve row counts while corrupting column semantics — such as unit shifts (dollars to cents), 100% default-zero fills, or stale.',
    ],
    recap: `Treat data with the same testing rigor as code: executable schema assertions, cross-column invariants, and distributional circuit breakers stop silent model rot at the gate.`,
    code: {
      title: "Lightweight executable data-quality gate in Python",
      language: "python",
      code: `import numpy as np

def validate_batch(amounts: np.ndarray, ref_median: float):
    assert len(amounts) > 0, "Empty batch"
    null_rate = np.isnan(amounts).mean()
    assert null_rate < 0.02, f"Null spike: {null_rate:.1%}"
    clean = amounts[~np.isnan(amounts)]
    assert (clean >= 0).all(), "Negative amounts detected"
    med = float(np.median(clean))
    assert 0.5 * ref_median <= med <= 2.0 * ref_median, f"Unit shift? median={med}"`,
      explanation: "Fails fast on empty batches, null spikes, negative values, or sudden unit shifts (e.g., dollars to cents).",
    },
    diagram: {
      title: "Data Quality And Validation — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  In["Incoming Partition"] --> Gate["Schema + Range + Drift Gate"]
  Gate -->|Pass| Gold["Publish to Gold / Train"]
  Gate -->|Fail| Halt["Halt Pipeline + Quarantine + Alert"]`,
    },
  },

  "ai-ml-data-engineering-essentials-labeling-and-human-feedback-loops": {
    intro: `Your model's accuracy is strictly upper-bounded by the quality and consistency of its labels. Spending two weeks tuning a Transformer on data where human annotators disagree 30% of the time is a waste of compute — **fixing the annotation rubric often yields +10% accuracy faster than any architecture swap**.

| Concept | What it measures | Actionable threshold |
|---|---|---|
| Inter-Annotator Agreement (Cohen's $\\kappa$) | Agreement beyond chance | $\\kappa < 0.70 \\implies$ rubric is ambiguous! |
| Gold / Honeypot items | Known-answer QA checks | Detects rushed/noisy labelers automatically |
| Active learning | Label highest-uncertainty / impact items | 3–5× higher accuracy per labeling dollar |`,
    prereq: `Basic classification metrics and confusion matrices.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Observed vs chance agreement | Know 90% raw agreement can still be poor on 95/5 imbalanced data | Cohen's $\\kappa = \\frac{p_o - p_e}{1 - p_e}$ adjusts for chance |`,
    foundations: `### The Data-Centric Labeling Loop

1. **Label 100 examples yourself first.** Every edge case you uncover while personally labeling reveals ambiguities no abstract spec catches.
2. **Write a living annotation rubric with concrete boundary examples** ("is X positive or negative, and why?").
3. **Measure Cohen's $\\kappa$ (or Krippendorff's $\\alpha$) on double-labeled overlap** before scaling to 50,000 rows.

### Inter-Annotator Agreement (Cohen's $\\kappa$) & Active Learning Loops

Raw percent agreement $p_o$ is dangerously misleading on imbalanced datasets: if 95% of messages are safe, two lazy annotators who always click "Safe" achieve 95% agreement by chance! **Cohen's Kappa** corrects for chance agreement $p_e$:
$$\\kappa = \\frac{p_o - p_e}{1 - p_e}$$
- $\\kappa < 0.60$: Your labeling rubric is ambiguous — **stop labeling and rewrite the guidelines** before paying for more labels!
- $\\kappa > 0.80$: Strong agreement — safe to scale annotation and use as a gold evaluation benchmark.

**Active Learning loop:** Instead of labeling 10,000 random examples (90% easy cases the model already gets right), rank unlabeled data by **prediction entropy** $H(p) = -\\sum_k p_k \\log p_k$ or **committee disagreement**, and send only the highest-uncertainty + high-business-impact slices to human experts — often reaching the same F1 with **5× fewer labels**.`,
    concepts: [
      {
        title: "Measuring label reliability with Cohen's κ and adjudicating disagreements",
        body: `Raw percent agreement misleads on imbalanced tasks: if 95% of items are "safe", two lazy labelers who click "safe" on everything achieve 90%+ agreement while missing every unsafe example. **Cohen's $\\kappa = \\frac{p_o - p_e}{1 - p_e}$** strips out chance agreement so $\\kappa = 0$ means random guessing and $\\kappa > 0.8$ signals a crisp, learnable task.

\`\`\`widget
{"kind":"mlmetrics","preset":"cost"}
\`\`\`

**Predict → Test → Explain.** Think of noisy labels as injecting false positives and false negatives directly into your ground truth — watch how even a small error rate on the rare positive class destroys precision and expected cost.

> **Common traps.** Using majority vote on an ambiguous rubric instead of fixing the rubric itself — voting averages confusion instead of creating clear boundaries.`,
      },
      {
        title: "Active learning & hard-negative mining",
        body: `Randomly labeling 10,000 more easy examples barely moves decision boundaries. **Active learning** prioritizes samples where the model is most uncertain (highest entropy), where an ensemble disagrees, or where production users corrected the output — multiplying data efficiency.`,
      },
      {
        title: "LLM-as-a-Judge & RLHF preference data hygiene",
        body: `When collecting pairwise human preferences ($A \\succ B$) for RLHF/DPO or calibrating an LLM judge, randomize left/right presentation order (to kill **position bias**), track length bias, and continuously audit judge agreement against an expert human gold set.`,
      },
    ],
    worked: [
      {
        title: "Rescuing a stalled support-intent classifier via rubric adjudication",
        body: `**Problem.** Fine-tuned DeBERTa plateaued at 76% F1 despite 40K labeled tickets.

**Diagnosis.** Inspecting 50 errors showed 32% of "model errors" were actually inconsistent human labels between \`billing_question\` and \`refund_request\`. Rewriting the rubric with a strict decision tree raised $\\kappa$ from $0.58 \\to 0.87$, and re-labeling just 3,000 boundary tickets pushed F1 to 91%.`,
      },
      {
        title: 'Hand-computing Cohen\'s $\\kappa$ to expose a broken toxicity rubric',
        body: `**Confusion matrix** between Annotator A and Annotator B on 100 comments:
- Both Safe: 80; Both Toxic: 5; A=Safe/B=Toxic: 10; A=Toxic/B=Safe: 5.

**Step 1 (Observed agreement).** $p_o = (80 + 5) / 100 = \\mathbf{0.85}$ (looks good on paper!).

**Step 2 (Chance agreement).**
- A marks Safe 90%, Toxic 10%. B marks Safe 85%, Toxic 15%.
- $p_e = (0.90)(0.85) + (0.10)(0.15) = 0.765 + 0.015 = \\mathbf{0.780}$.

**Step 3 (Cohen's $\\kappa$).**
$$\\kappa = \\frac{0.85 - 0.78}{1 - 0.78} = \\frac{0.07}{0.22} = \\mathbf{0.318}$$
Despite "85% agreement", $\\kappa = 0.32$ proves the annotators barely agree above random chance on toxic examples!`,
      },
    ],
    exam: [
      {
        question: "Why is Cohen's $\\kappa$ preferred over raw percent agreement for auditing annotators on a 2% toxicity dataset?",
        answer: "On 98/2 imbalanced data, two annotators who blindly mark everything benign agree 96%+ of the time by chance. Cohen's $\\kappa$ subtracts chance agreement $p_e$, exposing useless labeling immediately.",
      },
      {
        question: "Why must pairwise preference labeling (for RLHF/DPO) randomize A/B display order?",
        answer: "Both human raters and LLM judges exhibit strong position bias (preferring the first or second option). Randomizing order prevents the reward model from learning positional artifacts.",
      },
      {
        question: 'What is the Bayes error ceiling caused by label noise, and why can training a bigger model never beat it on noisy test labels?',
        answer: 'If 12% of labels in a binary dataset are randomly flipped or inconsistently defined, even an infinitely smart oracle model cannot exceed 88% accuracy on that noisy test set — and training a huge model causes it to memorize labeling inconsistencies. Auditing and cleaning the rubric (especially on the validation/test gold set) yields far higher real-world gains than scaling parameters.',
      },
    ],
    cheat: [
      "Personally label 100 examples before scaling an annotation team.",
      "Measure Cohen's $\\kappa$ on double-labeled overlap; fix the rubric if $\\kappa < 0.7$.",
      "Embed gold honeypot items to monitor annotator quality continuously.",
      "Use active learning (uncertainty / disagreement sampling) to label high-leverage boundaries.",
      "Randomize A/B order and watch for verbosity bias in RLHF/LLM-judge loops.",

      'Trap to avoid — Using majority vote on an ambiguous rubric instead of fixing the rubric itself — voting averages confusion instead of creating clear boundaries.`,',
    ],
    recap: `High-leverage AI teams treat labeling as a disciplined measurement system: crisp rubrics, chance-corrected agreement, active sampling, and continuous error adjudication.`,
    code: {
      title: "Computing Cohen's Kappa inter-annotator agreement",
      language: "python",
      code: `import numpy as np

def cohens_kappa(a, b):
    a, b = np.asarray(a), np.asarray(b)
    p_o = np.mean(a == b)
    classes = np.union1d(a, b)
    p_e = sum(np.mean(a == c) * np.mean(b == c) for c in classes)
    return float((p_o - p_e) / max(1e-12, 1.0 - p_e))

r1 = [0, 0, 1, 0, 1, 0, 0, 1, 0, 0]
r2 = [0, 0, 1, 0, 0, 0, 0, 1, 0, 0]
print(f"Cohen's kappa = {cohens_kappa(r1, r2):.3f}")`,
      explanation: "Computes exact chance-corrected agreement between two raters across arbitrary discrete classes.",
    },
    diagram: {
      title: "And Human Feedback Loops — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Sample["Active Sample / Prod Errors"] --> Rubric["Clear Rubric + Gold Checks"]
  Rubric --> IAA["Check Cohen's Kappa >= 0.8"]
  IAA --> Train["Retrain & Re-Evaluate"]`,
    },
  },

  "ai-ml-data-engineering-essentials-data-lakes-warehouses-and-lakehouses": {
    intro: `AI teams touch both unstructured blobs (images, audio, raw PDFs) and structured analytical tables (clicks, orders, embeddings). Historically you had to duplicate data across a cheap **Data Lake** (S3/GCS) and an expensive **Data Warehouse** (Snowflake/BigQuery). Modern **Lakehouses** (Apache Iceberg, Delta Lake) bring ACID transactions, schema enforcement, and **time-travel snapshots** straight onto cheap Parquet files in object storage.

| Architecture | Storage & Compute | Killer feature for AI |
|---|---|---|
| Data Lake (Raw S3/GCS) | Cheap blobs, no ACID | Stores raw multimodal & pretraining dumps |
| Data Warehouse | Managed SQL tables | Fast BI & structured SQL feature joins |
| Lakehouse (Iceberg / Delta) | Open Parquet + transaction log | Zero-copy time-travel snapshots for ML reproducibility |`,
    prereq: `Parquet storage and basic SQL tables.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| ACID transactions | Know concurrent writes won't leave half-written tables | Iceberg/Delta commit a single atomic metadata JSON pointer |`,
    foundations: `### How Iceberg / Delta Time Travel Works

Instead of mutating Parquet files in place, every write creates **new immutable Parquet files** and appends a lightweight commit manifest pointing to the active file list. Querying \`AS OF VERSION 42\` reads the exact manifest from commit 42 — letting you reproduce a 6-month-old training dataset with **one line of SQL** and zero data duplication.

### Lakehouse Architecture (Apache Iceberg / Delta Lake) & Time Travel

Modern ML teams run on **Lakehouses** — open columnar Parquet files on cheap object storage (S3/GCS) wrapped in a transactional metadata log (**Iceberg / Delta Lake**):
- **ACID Snapshot Isolation:** Every write commits a new immutable metadata manifest JSON/Avro snapshot. Training jobs reading snapshot \`v142\` never see partial writes from an in-flight ETL job building \`v143\`.
- **Time-Travel Reproducibility:** Every training run logs \`table_snapshot_id = 8492019442\`. Six months later, \`SELECT * FROM features VERSION AS OF 8492019442\` reproduces the **exact training dataset** bit-for-bit!
- **Medallion Architecture:** **Bronze** (immutable raw events) $\\to$ **Silver** (deduplicated, typed, validated entities) $\\to$ **Gold** (point-in-time ML feature tables & business metrics).`,
    concepts: [
      {
        title: "Open table formats (Iceberg / Delta) and zero-copy ML snapshots",
        body: `In a raw S3 bucket, overwriting files while a PyTorch job reads them causes crashes or silent row corruption. An Iceberg/Delta transaction log provides **snapshot isolation**: trainers read a frozen immutable snapshot while ingestion commits new data concurrently.

\`\`\`widget
{"kind":"tensorops","preset":"parquet"}
\`\`\`

**Predict → Test → Explain.** Because lakehouses store data as open Parquet underneath, any engine (Spark, DuckDB, Polars, Ray Data) gets full columnar projection pushdown with zero vendor lock-in.

> **Common traps.** Never running periodic compaction (\`OPTIMIZE\`) and snapshot expiration (\`VACUUM\`) — tiny streaming writes accumulate millions of metadata entries and bloat cloud storage bills.`,
      },
      {
        title: "Partitioning & Z-ordering for fast feature backfills",
        body: `Partitioning by \`event_date\` lets queries prune 99% of history; clustering/Z-ordering within partitions by \`user_id\` co-locates user history in the same row groups, slashing feature-join I/O.`,
      },
      {
        title: "ACID transactions, time travel, and compaction on Iceberg/Delta tables",
        body: `Raw object-store lakes suffer from half-written files and thousands of tiny 50 KB Parquet shards that destroy query speed. Lakehouse table formats (Apache Iceberg, Delta Lake) add an atomic metadata log enabling ACID commits, time-travel snapshots (\`VERSION AS OF\`) for reproducible ML training, and background file compaction into optimal 128–512 MB Parquet chunks.`,
      },
    ],
    worked: [
      {
        title: "Reproducing a production model from 4 months ago with Iceberg time travel",
        body: `**Problem.** An auditor asks why model \`v14\` approved a loan 4 months ago, but the live \`features\` table has been updated daily since then.

**Solution.** Because the training run logged \`snapshot_id = 84920194\`, querying \`SELECT * FROM features VERSION AS OF 84920194\` reconstructs the exact training dataset bit-for-bit.`,
      },
      {
        title: 'Why Z-ordering on `(user_id, event_date)` slashes feature backfill cost by 15×',
        body: `**Scenario.** A 4 TB Iceberg event table is partitioned only by \`event_date\`. Backfilling features for 50,000 target users scans every single Parquet file across 180 days (4 TB read).

**Optimization.** Compact files to 256 MB and apply **Z-order (space-filling curve) clustering** on \`(user_id, event_type)\`. Because Parquet stores per-file \`[min(user_id), max(user_id)]\`, Iceberg's manifest pruning skips 93% of files that don't overlap the target user IDs — cutting scan volume from 4 TB to **260 GB** and wall-clock time from 45 minutes to 3 minutes.`,
      },
    ],
    exam: [
      {
        question: "How do Iceberg and Delta Lake provide ACID transactions over immutable object storage like S3?",
        answer: "They write new immutable Parquet data files first, then atomically commit a new versioned metadata manifest pointing to the valid set of files. Readers see a consistent snapshot without ever reading partial writes.",
      },
      {
        question: "Why is snapshot time-travel uniquely valuable for ML engineering?",
        answer: "It guarantees exact dataset reproducibility by pinning each training run to an immutable table snapshot ID without copying terabytes of data.",
      },
      {
        question: 'Why must you run periodic table maintenance (`OPTIMIZE` compaction + `VACUUM` snapshot expiration) on a Delta/Iceberg lakehouse?',
        answer: 'Frequent streaming micro-batches create thousands of tiny Parquet files (the \'small files problem\'), slowing metadata planning and object-store reads; `OPTIMIZE` compacts them into ~256 MB files. Meanwhile, old snapshots retain deleted/overwritten Parquet files for time travel; `VACUUM` reclaims orphaned files past your retention window (e.g., 30 days) to control storage bills.',
      },
    ],
    cheat: [
      "Lakehouse = cheap object-store Parquet + ACID transaction log (Iceberg / Delta).",
      "Log the exact table `snapshot_id` inside every ML experiment run for reproducibility.",
      "Compact small files (`OPTIMIZE`) and expire obsolete snapshots (`VACUUM`) regularly.",
      "Partition by coarse time (`dt`), cluster/sort by high-cardinality join key (`user_id`).",

      'Trap to avoid — Never running periodic compaction (`OPTIMIZE`) and snapshot expiration (`VACUUM`) — tiny streaming writes accumulate millions of metadata entries and bloat.',

      'They write new immutable Parquet data files first, then atomically commit a new versioned metadata manifest pointing to the valid set of files.',
    ],
    recap: `Lakehouses unify cheap multimodal object storage with warehouse ACID guarantees, giving AI teams snapshot-reproducible datasets readable by any engine.`,
    code: {
      title: "Querying an immutable Lakehouse snapshot for reproducible training",
      language: "sql",
      code: `-- Pin training data to an exact Iceberg/Delta snapshot ID
SELECT user_id, prior_7d_spend, label
FROM lakehouse.gold.fraud_features
VERSION AS OF 84920194
WHERE event_date BETWEEN DATE '2026-09-01' AND DATE '2026-10-31';`,
      explanation: "Reads the exact immutable table state from snapshot 84920194 even while live pipelines continue appending new rows.",
    },
    diagram: {
      title: "Lakes Warehouses And Lakehouses — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  S3["Immutable Parquet Files on S3/GCS"] --> Log["ACID Metadata Manifest (v41, v42, v43)"]
  Log --> Polars["Polars / DuckDB / Ray Data"]
  Log --> Train["Pinned Snapshot v42 -> Reproducible Model"]`,
    },
  },

  "ai-ml-data-engineering-essentials-streaming-data-engineering-events-kafka-and-exactly-once-thinking": {
    intro: `Fraud detection, dynamic pricing, and live recommendations cannot wait for a 2 AM nightly batch job — a stolen credit card is drained in 90 seconds. **Streaming pipelines** (Kafka, Flink, Redpanda) compute real-time features in milliseconds, forcing you to master **event time vs processing time, watermarks, and idempotent delivery**.

| Delivery guarantee | What happens on crash/retry | Production reality |
|---|---|---|
| At-most-once | Drops messages on failure | Acceptable only for lossy telemetry |
| At-least-once | Retries may deliver duplicates | Standard default — pair with idempotent consumers! |
| Effectively-once | At-least-once + transactional/idempotent sink | What real systems actually build |`,
    prereq: `Basic distributed queues and timestamps.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Event time vs Processing time | Know a phone offline in a tunnel generates an event at 10:00 that arrives at 10:08 | Always window by **event time**, never server arrival time |`,
    foundations: `### Partitioning & Ordering in Kafka

Kafka guarantees strict ordering **only within a single partition**, never across partitions. Partitioning by \`user_id\` ensures all events for one user land on the same partition in exact sequence — enabling stateful per-user rolling counts without cross-node locks.

### Event Time vs. Processing Time, Watermarks & Delivery Semantics

Distributed streams arrive **out of order** (e.g., a mobile phone enters a subway tunnel for 4 minutes, then flushes queued events).
- **Event time ($t_e$):** When the user actually clicked (recorded on device/edge).
- **Processing time ($t_p$):** When the stream processor (Flink/Kafka Streams) received the message.
- **Watermark $W(t)$:** A monotonically advancing clock asserting "we expect all events with $t_e \\le W$ to have arrived" — trading **latency** (wait longer for late events) against **completeness** (drop or route events arriving after $W$ to a late-event side output).

**Delivery semantics truth table:**
- **At-most-once:** Commit offset before processing (fast, drops events on crash).
- **At-least-once:** Commit offset **after** processing (never drops, may process duplicates on retry).
- **Effectively-once (what production ML actually builds):** At-least-once delivery + **idempotent sink** (deduplicating by deterministic \`event_id\` primary key or transactional upsert).`,
    concepts: [
      {
        title: "Event-time watermarks: trading completeness against latency",
        body: `Because mobile devices go offline and networks jitter, events arrive out of order. A **watermark** tells a stream processor (like Flink): "We believe all events up to timestamp $W$ have arrived — close windows ending before $W$." Raising allowed lateness catches more delayed events but delays feature emission.

\`\`\`widget
{"kind":"datapipeline","preset":"stream"}
\`\`\`

**Predict → Test → Explain.** Slide both the watermark and mobile delay sliders to see the exact point where late events get dropped or routed to a side output.

> **Common traps.** Windowing by server processing time (\`now()\`): if a consumer lags by 20 minutes during a deploy and then catches up, 20 minutes of events cram into one 1-minute window — triggering fake fraud velocity spikes!`,
      },
      {
        title: "Why 'exactly-once' means at-least-once + idempotent sinks",
        body: `Networks can always drop an ACK after a consumer writes a record, causing a redelivery. True reliability comes from making every state update idempotent (deduplicating by \`event_id\` or writing upserts keyed by \`(user_id, window_start)\`).`,
      },
      {
        title: "Event time vs processing time, watermarks, and late-arriving data",
        body: `Mobile apps go offline in tunnels and upload events 15 minutes late. Aggregating by server processing time corrupts historical feature replay and creates training-serving skew. Always window strictly on **event time** with explicit watermarks and an allowed-lateness policy, routing stragglers to a side output rather than silently dropping them.`,
      },
    ],
    worked: [
      {
        title: "Eliminating false velocity spikes during Kafka consumer restarts",
        body: `**Symptom.** Whenever the fraud feature service restarted, 5-minute transaction counts spiked 8× and blocked legitimate shoppers.

**Root cause.** The service used processing-time windows, so replaying 15 minutes of Kafka backlog counted 15 minutes of clicks inside a 1-minute wall-clock bucket.

**Fix.** Switch to **event-time** tumbling/sliding windows with a 15-second watermark.`,
      },
      {
        title: 'Tracing a 5-minute tumbling window with a 2-minute bounded-out-of-orderness watermark',
        body: `**Window:** \`[10:00, 10:05)\`. Watermark rule: $W = \\max(t_e\\text{ seen}) - 2\\text{ min}$.
1. Event A ($t_e = 10:04$) arrives $\\implies W = 10:02$ (window stays open).
2. Event B ($t_e = 10:06$) arrives $\\implies W = 10:04$ (window stays open).
3. Late Event C ($t_e = 10:03$, delayed 3 min in subway) arrives $\\implies t_e = 10:03 < 10:05$, window is still open, so C is **included accurately**!
4. Event D ($t_e = 10:07$) arrives $\\implies W = 10:05 \\ge 10:05$ $\\implies$ window \`[10:00, 10:05)\` **fires and emits** its aggregated feature to the online Redis store.
5. Very late Event E ($t_e = 10:01$, delayed 8 min) arrives after $W = 10:05$ $\\implies$ routed to late-data side output (or allowed-lateness retraction).`,
      },
    ],
    exam: [
      {
        question: "Why does Kafka only guarantee ordering within a partition, and how should you choose the partition key for user features?",
        answer: "Ordering across partitions would require global coordination that kills throughput. Partitioning by `user_id` routes all events for a given user to one partition in order, enabling lock-free per-user stateful aggregations.",
      },
      {
        question: "Why do processing-time windows corrupt real-time ML features during backlogs or restarts?",
        answer: "During backlog replay, many minutes of historical events arrive within seconds of wall-clock time, artificially inflating rolling counts and triggering false anomalies.",
      },
      {
        question: 'Why does Kafka\'s partitioning key (`key = user_id`) guarantee strict per-user event ordering while still scaling horizontally across 64 consumer instances?',
        answer: 'Kafka hashes `key` (`murmur2(user_id) % num_partitions`) so every event for the same user always lands in the exact same partition, and each partition is read sequentially by at most one consumer in a consumer group. Different users hash to different partitions and process in parallel across up to 64 consumers without breaking per-user sequence order.',
      },
    ],
    cheat: [
      "Always compute streaming ML features on **event time**, never processing time.",
      "Watermarks trade end-to-end latency against completeness for late mobile events.",
      "Kafka orders strictly per-partition — partition by entity key (`user_id`).",
      "Build effectively-once systems via at-least-once delivery + idempotent deduplicating sinks.",

      'Trap to avoid — Windowing by server processing time (`now()`): if a consumer lags by 20 minutes during a deploy and then catches up, 20 minutes of events cram into one 1-minute.',

      'Ordering across partitions would require global coordination that kills throughput.',
    ],
    recap: `Real-time ML features stay accurate under network jitter and restarts only when anchored to event-time watermarks, entity-keyed partitions, and idempotent sinks.`,
    code: {
      title: "Idempotent event-time window aggregator with watermark check",
      language: "python",
      code: `from collections import defaultdict

class EventTimeCounter:
    def __init__(self, allowed_lateness_s: int = 10):
        self.allowed_lateness = allowed_lateness_s
        self.max_event_ts = 0
        self.seen_ids: set[str] = set()
        self.counts: dict[tuple[str, int], int] = defaultdict(int)

    def process(self, event_id: str, user_id: str, event_ts: int) -> str:
        if event_id in self.seen_ids:
            return "duplicate_ignored"
        self.max_event_ts = max(self.max_event_ts, event_ts)
        watermark = self.max_event_ts - self.allowed_lateness
        if event_ts < watermark:
            return "late_side_output"
        self.seen_ids.add(event_id)
        bucket = event_ts // 60
        self.counts[(user_id, bucket)] += 1
        return "accepted"`,
      explanation: "Deduplicates redelivered event IDs and enforces an event-time watermark so late events never silently corrupt closed windows.",
    },
    diagram: {
      title: "And Exactly Once Thinking — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Prod["App Events"] --> Kafka["Kafka (Partitioned by user_id)"]
  Kafka --> Flink["Event-Time Window + Watermark"]
  Flink --> Online["Low-Latency Online Feature Store"]`,
    },
  },

  "ai-ml-data-engineering-essentials-data-contracts-and-schema-evolution": {
    intro: `In real companies, the team producing an event stream (Checkout Backend) and the team consuming it (Fraud ML) are different groups. Without a **Data Contract** — a versioned, CI-enforced schema + SLA agreement — a harmless backend refactor silently breaks production models overnight.

| Schema change | Backward compatible? | Safe rollout strategy |
|---|---|---|
| Add optional/nullable field | Yes | Deploy directly |
| Rename or delete column | **No (Breaking)** | Expand-and-contract (dual-write, migrate, drop) |
| Narrow type (\`float64\` $\\to$ \`int32\`) | **No (Breaking)** | Version bump (\`v2\` topic/table) |`,
    prereq: `Data validation and pipeline stages.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Schema Registry | Know producers validate payloads against versioned Avro/Protobuf/JSON schemas in CI | Blocks breaking changes at PR review, not in production |`,
    foundations: `### The Expand-and-Contract Pattern

Never rename a column in place. Instead:
1. **Expand:** add the new column \`total_amount_cents\` alongside legacy \`amount_usd\` and dual-write both.
2. **Migrate:** update all ML training and serving consumers to read the new column.
3. **Contract:** once consumer metrics confirm zero reads on \`amount_usd\`, deprecate and remove it.

### Schema Compatibility Modes (Backward, Forward, Full)

A **Data Contract** is a versioned, CI-enforced SLA between an upstream service producer and downstream ML consumers covering schema (Protobuf/Avro/JSON Schema), semantics (units, enum meanings), and freshness.

| Evolution change | Backward-compatible? (New reader reads old data) | Forward-compatible? (Old reader reads new data) |
|---|---|---|
| Add optional field with default | **Yes** (new reader fills default) | **Yes** (old reader ignores unknown field) |
| Delete optional field | **Yes** (new reader ignores old field) | **No** (unless old reader has default) |
| Rename field or change type (\`int\` $\\to$ \`string\`) | **NO (Breaking!)** | **NO (Breaking!)** |

**Safe breaking-change protocol (Expand & Contract):** Never rename \`price_usd\` $\\to$ \`price_cents\` in place! Instead: (1) **Expand** by adding \`price_cents\` alongside \`price_usd\`, (2) **Migrate** all ML training & serving consumers to \`price_cents\`, (3) **Contract** by deprecating and removing \`price_usd\` only after consumer telemetry confirms zero reads.`,
    concepts: [
      {
        title: "CI-enforced schema evolution and breaking-change detection",
        body: `A data contract specifies not just column types, but **semantic meaning** (units, timezone, nullability), **freshness SLAs**, and **ownership**. Enforcing compatibility checks in CI prevents breaking PRs from ever merging.

\`\`\`widget
{"kind":"datapipeline","preset":"schema"}
\`\`\`

**Predict → Test → Explain.** Click each schema evolution option above and verify why additive nullable fields are safe while renames and type narrowings break consumers.

> **Common traps.** Treating a wiki page as a "data contract" — a contract that isn't enforced automatically in CI/schema registry is just stale documentation.`,
      },
      {
        title: "Semantic versioning for datasets & feature views",
        body: `When a feature's **definition** changes (e.g., excluding refunded orders from \`prior_7d_spend\`), keep the same column name only if you backfill all historical partitions atomically — otherwise publish \`prior_7d_net_spend_v2\` so models never mix two definitions across time.`,
      },
      {
        title: "Backward vs forward schema compatibility and dead-letter queues",
        body: `Adding a new optional column with a default value is **backward-compatible**; renaming a column or changing \`int\` to \`string\` breaks downstream ML pipelines instantly. Enforce Avro/Protobuf compatibility checks in CI and route malformed records into a monitored Dead-Letter Queue (DLQ) so one corrupt row never halts ingestion or silently poisons training.`,
      },
    ],
    worked: [
      {
        title: "Migrating `user_country` from free-text to ISO-3166 codes safely",
        body: `**Plan.** Add nullable \`country_iso2\` (Phase 1: expand + backfill), switch feature pipelines and retrain models on \`country_iso2\` (Phase 2: migrate), verify zero readers on legacy \`user_country\` for 14 days, then drop it (Phase 3: contract). Zero model downtime.`,
      },
      {
        title: 'Preventing a silent semantic break when an enum meaning changes',
        body: `**Incident.** Checkout engineering repurposes \`payment_status = 3\` from \`"DECLINED"\` to \`"PENDING_3DS_CHALLENGE"\`. Schema type (\`int32\`) didn't change, so Avro compatibility passed — yet the fraud model's recall plunged 40% overnight!

**Contract fix.** Encode semantic invariants in the data contract + CI check:
1. Use explicit string enums (\`"DECLINED"\`, \`"PENDING_3DS"\`) rather than opaque integers.
2. Enforce **never reuse a retired enum value** — add a new value instead.
3. Add a distribution-gate assertion on enum frequencies (alert if any enum class jumps $> 3\\times$ day-over-day).`,
      },
    ],
    exam: [
      {
        question: "Why is changing a feature's business definition without renaming or backfilling dangerous even when the data type stays `float64`?",
        answer: "It introduces silent semantic drift: historical training rows reflect the old definition while new serving rows reflect the new definition, degrading model accuracy without tripping any type validator.",
      },
      {
        question: "Walk through the three steps of expand-and-contract for renaming a feature column.",
        answer: "1) Expand: add the new column and dual-write both old and new; 2) Migrate: update all downstream pipelines and models to read the new column; 3) Contract: confirm zero readers on the old column before deleting it.",
      },
      {
        question: 'In a Schema Registry with `BACKWARD` compatibility enforced, why must you upgrade consumers BEFORE producers when adding a new field?',
        answer: '`BACKWARD` compatibility guarantees that **new consumers can read old data**, NOT that old consumers can read new data. Upgrading consumers first ensures every reader understands both the old schema (still in flight in Kafka/Bronze) and the new schema before producers start emitting the new field.',
      },
    ],
    cheat: [
      "Enforce data contracts in CI / Schema Registry — never rely on wiki pages.",
      "Safe evolution: add optional fields with defaults; never rename or narrow types in place.",
      "Use expand-and-contract (dual-write -> migrate -> drop) for breaking changes.",
      "Version semantic definition changes (`_v2`) or backfill history atomically.",

      'Trap to avoid — Treating a wiki page as a "data contract" — a contract that isn\'t enforced automatically in CI/schema registry is just stale documentation.`,',

      'It introduces silent semantic drift: historical training rows reflect the old definition while new serving rows reflect the new definition, degrading model.',
    ],
    recap: `Data contracts turn fragile cross-team assumptions into CI-checked engineering interfaces, protecting ML pipelines from silent upstream drift.`,
    code: {
      title: "CI schema compatibility checker for breaking changes",
      language: "python",
      code: `def check_backward_compatible(old_schema: dict[str, str], new_schema: dict[str, str]) -> list[str]:
    errors = []
    for col, old_type in old_schema.items():
        if col not in new_schema:
            errors.append(f"BREAKING: removed or renamed column '{col}'")
        elif new_schema[col] != old_type:
            errors.append(f"BREAKING: type changed for '{col}': {old_type} -> {new_schema[col]}")
    return errors

print(check_backward_compatible({"user_id": "int64", "spend": "float64"}, {"user_id": "int64", "total_spend": "float64"}))`,
      explanation: "Flags column removals, renames, and type mutations automatically in CI before a breaking producer PR can merge.",
    },
    diagram: {
      title: "Contracts And Schema Evolution — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  PR["Producer PR"] --> CI["Schema Compatibility Gate"]
  CI -->|Additive OK| Merge["Deploy Safely"]
  CI -->|Breaking| Block["Block PR -> Require Expand & Contract"]`,
    },
  },
};
