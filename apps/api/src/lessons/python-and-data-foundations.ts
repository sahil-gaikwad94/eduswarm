import type { TopicLesson } from "../topicLessons.js";

/**
 * Python and Data Foundations — 8 authored chapters.
 * First-principles data engineering & scientific Python for AI systems.
 */
export const pythonAndDataFoundations: Record<string, TopicLesson> = {
  "ai-ml-python-and-data-foundations-python-for-ai": {
    intro: `Python is the glue language of AI not because Python itself is fast, but because it cleanly orchestrates C, C++, Rust, and CUDA kernels underneath. The fastest way to write slow or buggy ML code is to treat Python like C (writing nested loops over millions of floats) or to ignore mutability, generators, and deterministic seeds.

| Python pattern | Why AI pipelines rely on it | Classic bug it prevents |
|---|---|---|
| Generators (\`yield\`) | Stream 100 GB datasets in constant RAM | OOM crashes loading full JSONL corpora |
| Type hints + \`dataclasses\` | Self-documenting experiment configs | Silent config typos & wrong shapes |
| Explicit RNG seeds | Reproducible splits & weight init | "It worked yesterday" non-reproducible runs |`,
    prereq: `Basic programming familiarity (variables, functions, loops) is enough.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Lists vs dicts | Know dict lookup is $O(1)$ vs list scan $O(n)$ | Use \`set\` for membership checks (\`x in seen\`) |
| References & mutability | Know \`b = a\` aliases the same list | Use \`a.copy()\` or \`copy.deepcopy(a)\` when mutating |`,
    foundations: `### Memory & Execution Model

Python integers and floats are heap-allocated objects (~28 bytes each) behind pointers. Iterating over $\\!10^6$ Python floats chases $\\!10^6$ pointers and checks types dynamically at every step — **50–100× slower** than contiguous C/NumPy arrays.

### Three habits that carry the chapter

1. **Stream large corpora with generators**, never \`list(open(file))\`.
2. **Pin randomness explicitly** (\`random.Random(seed)\`, \`np.random.default_rng(seed)\`, \`torch.manual_seed(seed)\`) and pass RNG objects instead of mutating global state.
3. **Never use mutable default arguments** (\`def add_item(x, items=[])\` leaks state across calls — always use \`items=None\`).

### CPython Object Overhead & Why Vectorization Wins by 50–100×

Every Python \`float\` is not an 8-byte IEEE-754 double — it is a **24-byte heap-allocated \`PyObject\`** storing a reference count (\`ob_refcnt\`), a type pointer (\`ob_type\`), and the value. A Python \`list\` of $\\!10^6$ floats stores $\\!10^6$ separate 8-byte pointers chasing scattered heap addresses — causing constant CPU cache misses and per-iteration bytecode dispatch.

A contiguous NumPy/PyTorch \`float64\` buffer stores $\\!10^6$ raw 8-byte doubles back-to-back in **8 MB** (3.5× smaller), letting the CPU execute **AVX-512 SIMD** instructions across 8 doubles per clock cycle with zero interpreter overhead.

| Operation ($N = 10^6$ floats) | Pure Python \`for\` loop | NumPy C/SIMD vector op | Speedup |
|---|---|---|---|
| Dot product \`sum(a*b)\` | ~85 ms | ~0.6 ms | **~140×** |
| Membership check (\`list\` vs \`set\`) | $O(N)$ linear scan | $O(1)$ hash lookup | **>10,000×** |`,
    concepts: [
      {
        title: "Why Python loops stall AI pipelines — and when to hand off to native kernels",
        body: `Every iteration of a pure-Python \`for\` loop performs bytecode dispatch, reference counting, and dynamic type checks. Pushing arithmetic into NumPy, PyTorch, or Polars executes tight compiled SIMD loops over contiguous buffers with zero interpreter overhead.

\`\`\`widget
{"kind":"tensorops","preset":"vector"}
\`\`\`

**Predict → Test → Explain.** Drag the element count up to 5M floats and compare the Python loop against NumPy C/SIMD and multi-core Polars.

> **Common traps.** Using \`df.iterrows()\` in Pandas on 1M rows converts every row into a new Python \`Series\` object — often 100× slower than vectorized column ops.`,
      },
      {
        title: "Streaming data with generators and lazy iterators",
        body: `A generator function using \`yield\` pauses execution and produces one record at a time. Reading a 50 GB pretraining corpus line-by-line via a generator uses kilobytes of RAM, enabling composable \`map -> filter -> batch\` pipelines that start training in milliseconds instead of waiting 10 minutes to load into memory.`,
      },
      {
        title: "Clean experiment configs with frozen dataclasses & context managers",
        body: `Wrapping hyperparameters in \`@dataclass(frozen=True)\` makes configs hashable, serializable to JSON, and immune to accidental mid-run mutation. Pair with context managers (\`with open(...)\`, \`with torch.no_grad():\`) so file handles and autograd state always clean up even when exceptions fire.`,
      },
    ],
    worked: [
      {
        title: "Fixing an OOM crash while deduplicating a 20M-line JSONL corpus",
        body: `**Bug.** \`rows = [json.loads(line) for line in open("corpus.jsonl")]\` allocates >30 GB of Python dicts and crashes.

**Fix.** Stream line-by-line with a generator and store only 8-byte \`xxhash\`/\`blake2b\` digests in a \`set\`, cutting peak RAM from 30 GB to ~1.2 GB.`,
      },
      {
        title: 'Streaming a 40 GB JSONL corpus in constant 20 MB RAM using generators',
        body: `**Problem.** \`docs = [json.loads(line) for line in open("corpus.jsonl")]\` crashes with \`MemoryError\` on a 16 GB laptop because list comprehensions materialize all 40 GB in RAM at once.

**Fix.** Chain lazy generator pipelines:
\`\`\`python
def stream_tokens(path: str):
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            doc = json.loads(line)
            if len(doc["text"]) >= 200:
                yield doc["text"]
\`\`\`
**Memory invariant.** Only **one** document exists in RAM at any instant ($O(1)$ peak memory regardless of whether the file is 10 MB or 10 TB).`,
      },
    ],
    exam: [
      {
        question: "Why does `def log_metric(val, history=[])` cause silent corruption across experiment runs?",
        answer: "Python evaluates default argument expressions once at function definition time, not per call. Every call without an explicit `history` mutates the same shared list. Always default to `history=None` and initialize inside the body.",
      },
      {
        question: "Why is a Python generator preferred over a list comprehension for tokenizing a 50 GB dataset?",
        answer: "A list comprehension materializes all 50 GB of tokens in RAM before returning, causing OOM. A generator yields one tokenized sample or batch at a time in $O(1)$ memory.",
      },
      {
        question: 'Why does `def add_item(x, bucket=[]): bucket.append(x); return bucket` cause subtle cross-request bugs in Python ML services?',
        answer: 'Default argument expressions in Python are evaluated **once** when the `def` statement executes at module import time — NOT on every function call. Every call without an explicit `bucket` argument mutates the exact same shared list object. Always use `bucket: list | None = None` and initialize `if bucket is None: bucket = []` inside the function body.',
      },
    ],
    cheat: [
      "Push numerical loops to NumPy/PyTorch/Polars; use Python for orchestration.",
      "Use generators (`yield`) for multi-GB datasets to stay in constant RAM.",
      "Use `set` ($O(1)$) instead of `list` ($O(n)$) for deduplication and membership tests.",
      "Never use mutable default args (`[]`, `{}`); default to `None`.",
      "Use `@dataclass(frozen=True)` for immutable, hashable experiment configs.",

      'Trap to avoid — Using `df.iterrows()` in Pandas on 1M rows converts every row into a new Python `Series` object — often 100× slower than vectorized column ops.`,',
    ],
    recap: `Great AI Python code keeps memory bounded with generators, keeps runs reproducible with explicit seeds and frozen configs, and delegates heavy math to contiguous native kernels.`,
    code: {
      title: "Constant-memory streaming JSONL batcher",
      language: "python",
      code: `import json
from typing import Iterator

def stream_batches(path: str, batch_size: int = 32) -> Iterator[list[dict]]:
    batch: list[dict] = []
    with open(path, "r", encoding="utf-8") as fh:
        for line in fh:
            batch.append(json.loads(line))
            if len(batch) == batch_size:
                yield batch
                batch = []
    if batch:
        yield batch`,
      explanation: "Streams arbitrary-size JSONL files in fixed-size batches with O(batch_size) RAM and clean file closing.",
    },
    diagram: {
      title: "Data Foundations Python For — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Disk["50GB JSONL on Disk"] --> Gen["Python Generator (O(1) RAM)"]
  Gen --> Batch["Fixed Micro-Batch"]
  Batch --> Kernel["NumPy / PyTorch Native Kernel"]`,
    },
  },

  "ai-ml-python-and-data-foundations-numpy-and-vectorized-computing": {
    intro: `NumPy is the mental model for **every** tensor library in AI — PyTorch, JAX, and TensorFlow all inherit its exact concepts of contiguous memory, strides, views, and broadcasting. Master NumPy shapes and views, and GPU tensor programming clicks immediately.

| NumPy mechanism | What happens in memory | Performance impact |
|---|---|---|
| Contiguous \`ndarray\` | Single flat C buffer + \`(shape, strides)\` | 50–100× faster than Python lists |
| View vs Copy | Slicing shares buffer; fancy indexing copies | Prevents surprise 10 GB RAM spikes |
| Broadcasting | Virtual stride-0 dimension expansion | Zero-copy math across mismatched ranks |`,
    prereq: `Basic Python indexing and matrix shapes.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Axes \`(0, 1, 2)\` | Know \`axis=0\` collapses rows, \`axis=1\` collapses columns | Think: the specified axis is the one that **disappears** |
| Dtypes | Know \`float32\` = 4 bytes, \`float64\` = 8 bytes | Multiply \`numel * itemsize\` to predict RAM |`,
    foundations: `### The Two Broadcasting Rules

Align two shapes **from the right** (trailing dimensions):
1. Two dimensions are compatible if they are **equal**, or **one of them is 1**.
2. Missing leading dimensions are treated as **1**.

Any dimension of size 1 is stretched virtually using \`stride = 0\` — allocating **zero extra bytes**.

### Three habits that carry the chapter

1. **Always use \`keepdims=True\`** when subtracting row means or dividing by row norms (\`x - x.mean(axis=-1, keepdims=True)\`) so broadcasting never silently aligns on the wrong axis!
2. **Use \`np.einsum\`** for multi-axis contractions (like batched attention \`np.einsum('bhid,bhjd->bhij', Q, K)\`) — it reads like math and prevents transpose bugs.
3. **Inspect \`.base is None\`** when debugging whether an array slice is a zero-copy view or an independent copy.

### Memory Layout, Strides & Broadcasting Mechanics

Every NumPy \`ndarray\` is completely described by four fields: a raw memory pointer \`data\`, a \`dtype\` (e.g., \`float32\` = 4 bytes), a \`shape\` tuple, and a \`strides\` tuple (number of bytes to step in memory to advance by 1 along each axis).
- For a C-contiguous \`(3, 4)\` \`float32\` array, \`strides = (16, 4)\` — moving down 1 row jumps 4 floats (16 bytes); moving right 1 column jumps 1 float (4 bytes).
- Transposing (\`A.T\`) is **$O(1)$ zero-copy**: it simply reverses \`strides\` to \`(4, 16)\`.
- **Broadcasting** stretches any axis of length 1 by setting its stride to \`0\` — reading the same memory repeatedly with **zero RAM allocation**!`,
    concepts: [
      {
        title: "Broadcasting rules and silent shape bugs",
        body: `Broadcasting lets you add a \`(4,)\` bias vector to a \`(32, 4)\` batch without tiling memory. But it can also silently produce a \`(32, 32)\` outer matrix if you accidentally subtract a \`(32,)\` 1D vector from a \`(32, 1)\` column vector!

\`\`\`widget
{"kind":"tensorops","preset":"broadcast"}
\`\`\`

**Predict → Test → Explain.** Test \`(3, 4)\` with \`(1, 4)\`, \`(4,)\`, \`(3, 1)\`, and \`(2, 4)\`. Predict the output shape before clicking each pair, and explain why \`(3, 4)\` + \`(2, 4)\` raises \`ValueError\`.

> **Common traps.** Subtracting \`x.mean(axis=1)\` (shape \`(N,)\`) from \`x\` (shape \`(N, N)\`) broadcasts across **rows** instead of **columns** without raising any error! Always pass \`keepdims=True\`.`,
      },
      {
        title: "Strides, views vs copies, and memory layout (C vs Fortran)",
        body: `An \`ndarray\` is just a pointer plus \`shape\` and \`strides\` (bytes to step along each axis). Transposing a 4 GB matrix (\`A.T\`) is $O(1)$ — it only swaps two integers in \`strides\`! Basic slicing (\`A[:, ::2]\`) also returns a zero-copy **view**, whereas boolean masks (\`A[A > 0]\`) and integer fancy indexing (\`A[[0, 3]]\`) allocate a fresh **copy**.`,
      },
      {
        title: "Pairwise distances and batched contractions without loops",
        body: `To compute all pairwise squared Euclidean distances between $N$ queries and $M$ keys without a nested Python loop, expand $\\|a - b\\|^2 = \\|a\\|^2 + \\|b\\|^2 - 2 a^\\top b$ via matrix multiplication — turning a 12-second loop into a 4-millisecond BLAS call.`,
      },
    ],
    worked: [
      {
        title: "Fixing a silent (N, N) broadcasting bug in row normalization",
        body: `**Bug.** \`X = np.ones((4, 4)); X_centered = X - X.mean(axis=1)\` subtracts column-wise because \`(4,)\` right-aligns to \`(1, 4)\`!

**Fix.** \`X_centered = X - X.mean(axis=1, keepdims=True)\` produces shape \`(4, 1)\`, guaranteeing row-wise centering even on square matrices.`,
      },
      {
        title: 'Deriving vectorized pairwise Euclidean distance without a 3D broadcast explosion',
        body: `**Naive broadcast trap.** Computing \`np.linalg.norm(A[:, None, :] - B[None, :, :], axis=-1)\` for $A \\in \\mathbb{R}^{10000 \\times 128}$ and $B \\in \\mathbb{R}^{10000 \\times 128}$ allocates an intermediate \`(10000, 10000, 128)\` float32 tensor = **51.2 GB RAM (instant OOM!)**.

**Algebraic identity.** Expand $\\|a_i - b_j\\|_2^2 = \\|a_i\\|_2^2 + \\|b_j\\|_2^2 - 2 a_i^\\top b_j$:
\`\`\`python
sq_dists = (
    np.sum(A**2, axis=1, keepdims=True)
    + np.sum(B**2, axis=1, keepdims=True).T
    - 2.0 * (A @ B.T)
)
dists = np.sqrt(np.maximum(sq_dists, 0.0))  # clamp -1e-12 floating-point noise
\`\`\`
**Result.** Peak memory drops from **51.2 GB to 400 MB** (128× smaller) and runs in ~15 ms via BLAS \`SGEMM\`!`,
      },
    ],
    exam: [
      {
        question: "What is the output shape when adding arrays of shapes `(8, 1, 6, 1)` and `(7, 1, 5)`?",
        answer: "Right-aligning gives `(8, 1, 6, 1)` and `(1, 7, 1, 5)`. Every axis matches or has a 1, yielding output shape `(8, 7, 6, 5)`.",
      },
      {
        question: "Why is `A.T` instantaneous in NumPy even for a 10 GB matrix?",
        answer: "Transposing creates a view pointing to the same underlying data buffer with reversed `shape` and `strides` metadata — zero bytes are copied.",
      },
      {
        question: 'Why does `np.sqrt(np.maximum(sq_dists, 0.0))` need the `np.maximum(..., 0.0)` clamp when computing Euclidean distances via `||a||^2 + ||b||^2 - 2 a.T b`?',
        answer: 'In IEEE-754 floating point, when $a = b$, `||a||^2 + ||a||^2 - 2(a.T @ a)` can suffer catastrophic cancellation and evaluate to `-1e-7` instead of `0.0`. Passing a negative number to `np.sqrt` silently produces `NaN`, which then poisons downstream losses and gradients.',
      },
    ],
    cheat: [
      "Broadcasting aligns shapes from the **right**; dims match if equal or either is 1.",
      "Always pass `keepdims=True` in reductions before subtracting/dividing.",
      "Basic slices & `.T` are zero-copy views; boolean & fancy indexing make copies.",
      "`np.einsum` makes multi-head / batched tensor contractions readable and bug-free.",
      "Use `float32` (half the RAM & bandwidth of `float64`) for deep learning tensors.",

      'Trap to avoid — Subtracting `x.mean(axis=1)` (shape `(N,)`) from `x` (shape `(N, N)`) broadcasts across **rows** instead of **columns** without raising any error!',
    ],
    recap: `NumPy's power comes from contiguous C buffers, stride-based zero-copy views, and right-aligned broadcasting — the exact same mental model used on GPUs in PyTorch and JAX.`,
    code: {
      title: "Vectorized pairwise L2 distance via broadcasting & matmul",
      language: "python",
      code: `import numpy as np

def pairwise_sq_dist(A: np.ndarray, B: np.ndarray) -> np.ndarray:
    # A: (N, D), B: (M, D) -> out: (N, M)
    a2 = np.sum(A * A, axis=1, keepdims=True)       # (N, 1)
    b2 = np.sum(B * B, axis=1, keepdims=True).T     # (1, M)
    return np.maximum(0.0, a2 + b2 - 2.0 * (A @ B.T))

A = np.array([[0.0, 0.0], [3.0, 4.0]])
B = np.array([[0.0, 0.0], [1.0, 0.0]])
print(pairwise_sq_dist(A, B))`,
      explanation: "Computes exact pairwise squared distances using BLAS matrix multiply + broadcasting, clamping tiny negative rounding noise at 0.0.",
    },
    diagram: {
      title: "Numpy And Vectorized Computing — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Buf["Contiguous C Buffer"] --> Meta["Header: shape + strides + dtype"]
  Meta --> View["Slice / Transpose (Zero-Copy View)"]
  Meta --> Broad["Stride-0 Broadcast (Zero-Copy Math)"]`,
    },
  },

  "ai-ml-python-and-data-foundations-pandas-and-data-preparation": {
    intro: `Real datasets arrive messy: duplicate IDs, timezone-mixed timestamps, silent \`NaN\` codes like \`-999\`, and join fan-outs that quietly triple your row count. Clean Pandas preparation is less about memorizing 50 methods and more about enforcing **invariants** (row counts, key uniqueness, no leakage) at every step.

| Transformation | What can silently go wrong | Defensive invariant |
|---|---|---|
| \`merge\` / join | Many-to-many key explosion | Pass \`validate="many_to_one"\` |
| \`fillna\` / scaling | Fitting stats across train + test | Fit strictly on train split |
| Grouping & rolling | Including current/future target in window | \`.shift(1)\` before rolling stats |`,
    prereq: `NumPy arrays and basic table concepts.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Primary keys | Know each entity row has a unique ID | Check \`df['id'].is_unique\` before merging |
| Missingness (\`NaN\`) | Know \`NaN == NaN\` is \`False\` | Use \`.isna()\` and distinguish missing-at-random vs informative missingness |`,
    foundations: `### Three habits that carry the chapter

1. **Always pass \`validate=\` to \`pd.merge\`** (\`"one_to_one"\`, \`"many_to_one"\`) so accidental duplicate keys crash loudly instead of inflating your dataset.
2. **Preserve missingness as a signal.** Before imputing a feature with median/mean, add a binary \`col_is_missing\` indicator — missing income or missing credit history is often highly predictive!
3. **Chain pure transformations with \`.assign()\` and \`.pipe()\`** rather than mutating slices in place (avoiding \`SettingWithCopyWarning\` forever).

### Relational Join Cardinality & Point-in-Time Safety

Data preparation bugs silently corrupt ML models far more often than model architecture choices. Enforce three invariants on every DataFrame pipeline:
1. **Explicit join cardinality (\`validate=\`):** Always pass \`validate="many_to_one"\` or \`validate="one_to_one"\` to \`df.merge(...)\`. Without it, a duplicate key in a dimension table silently explodes a 1M-row training table into 1.4M rows and duplicates labels across train/val splits!
2. **Exact temporal joins (\`merge_asof\`):** Joining user features onto transaction events by \`user_id\` alone leaks future feature updates into past rows. Use \`pd.merge_asof(..., on="timestamp", by="user_id", direction="backward")\` to guarantee strictly causal features ($t_{\\text{feature}} \\le t_{\\text{event}}$).
3. **Explicit missingness indicators:** Before imputing nulls (median/mode), add \`col_was_missing = df[col].isna().astype("int8")\` whenever missingness itself is informative (e.g., missing credit history predicts higher default risk).`,
    concepts: [
      {
        title: "Preventing train/test leakage during data preparation",
        body: `Computing a column mean, quantile bucket, or target encoding on the entire DataFrame before splitting leaks future test distribution into training — inflating offline validation while degrading production.

\`\`\`widget
{"kind":"datapipeline","preset":"leakage"}
\`\`\`

**Predict → Test → Explain.** Toggle between the buggy full-dataset \`fit_transform\` and the clean train-only \`fit\` pipeline to see why leakage hides as an artificially high validation score.

> **Common traps.** Computing rolling 7-day user averages **without** \`.shift(1)\` includes the current row's label/spend inside its own feature!`,
      },
      {
        title: "Safe joins, method chaining, and memory dtypes",
        body: `Downcasting \`object\` string columns with low cardinality to \`category\` and \`float64\` to \`float32\` routinely cuts Pandas RAM by **60–80%**. Always assert expected row counts (\`assert len(merged) == len(left)\`) immediately after every left join.`,
      },
      {
        title: "Point-in-time joins (`merge_asof`) for temporal features",
        body: `When joining transactions to user profiles that change over time, a standard \`merge\` on \`user_id\` leaks the user's **future** profile into past transactions. \`pd.merge_asof(..., direction="backward")\` matches each event strictly to the latest profile snapshot **at or before** the event timestamp.`,
      },
    ],
    worked: [
      {
        title: "Catching a 3× row explosion on a left join",
        body: `**Symptom.** Training rows jumped from 100,000 to 294,000 after joining user demographics, making metrics look mysteriously high (duplicated test rows!).

**Fix.** Re-run with \`pd.merge(events, users, on="user_id", how="left", validate="many_to_one")\`. Pandas immediately raises \`MergeError\`, exposing duplicate \`user_id\` rows in \`users\` that must be deduplicated by latest \`updated_at\` first.`,
      },
      {
        title: 'Catching a silent many-to-many join explosion in a customer feature pipeline',
        body: `**Symptom.** After joining \`orders\` (100,000 rows) with \`user_profiles\` (25,000 users), \`len(train_df)\` jumped to 108,420 rows and revenue totals inflated by 8.4%.

**Diagnosis.** \`user_profiles\` had 412 users with two historical address rows sharing the same \`user_id\`. A plain \`orders.merge(user_profiles, on="user_id", how="left")\` silently duplicated every order for those 412 users!

**Fix.** Deduplicate \`user_profiles\` to latest record per user (or use \`merge_asof\` on \`updated_at\`), then assert \`orders.merge(profiles, on="user_id", how="left", validate="many_to_one")\` so any future duplicate key fails loudly in CI.`,
      },
    ],
    exam: [
      {
        question: "Why should you add an `is_missing` flag before median-imputing a numeric feature?",
        answer: "Missingness is often informative (MNAR — e.g., users declining to report income). Replacing NaN with the median erases that distinction unless a binary indicator preserves it.",
      },
      {
        question: "Why is `pd.merge_asof(..., direction='backward')` essential for temporal ML datasets?",
        answer: "It guarantees point-in-time correctness by joining each event only to feature snapshots timestamped at or before the event, preventing future data leakage.",
      },
      {
        question: 'Why does `df[df[\'price\'] > 0][\'discount\'] = 0.1` trigger `SettingWithCopyWarning` and often fail to modify `df`?',
        answer: 'Chained indexing `df[mask][col]` may return a temporary **copy** rather than a view of `df`, so assigning to it mutates the discarded copy and leaves `df` untouched. Always use single-step `.loc[row_indexer, col_indexer]`: `df.loc[df[\'price\'] > 0, \'discount\'] = 0.1`.',
      },
    ],
    cheat: [
      "Always pass `validate='many_to_one'` (or `'one_to_one'`) to `pd.merge`.",
      "Split train/val/test BEFORE fitting imputers, scalers, or encoders.",
      "Use `.shift(1)` before rolling aggregations to avoid target leakage.",
      "Use `pd.merge_asof(..., direction='backward')` for point-in-time joins.",
      "Convert low-cardinality strings to `category` and floats to `float32` to slash RAM.",

      'Trap to avoid — Computing rolling 7-day user averages **without** `.shift(1)` includes the current row\'s label/spend inside its own feature!`,',
    ],
    recap: `Great data preparation enforces structural invariants: validated joins, point-in-time alignment, missingness indicators, and strict split-before-fit hygiene.`,
    code: {
      title: "Leakage-free point-in-time join & validated Pandas pipeline",
      language: "python",
      code: `import pandas as pd

events = pd.DataFrame({
    "user_id": [1, 1],
    "ts": pd.to_datetime(["2026-01-10", "2026-01-20"]),
    "amount": [50.0, 120.0],
}).sort_values("ts")

profiles = pd.DataFrame({
    "user_id": [1, 1],
    "ts": pd.to_datetime(["2026-01-01", "2026-01-15"]),
    "tier": ["free", "pro"],
}).sort_values("ts")

# Point-in-time backward join: Jan 10 sees 'free', Jan 20 sees 'pro'
joined = pd.merge_asof(events, profiles, on="ts", by="user_id", direction="backward")
print(joined[["user_id", "ts", "amount", "tier"]])`,
      explanation: "Guarantees each historical event sees only the user profile active at that exact timestamp, eliminating future leakage.",
    },
    diagram: {
      title: "Pandas And Data Preparation — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Raw["Raw Tables"] --> AsOf["merge_asof (Point-in-Time)"]
  AsOf --> Split["Time / Group Split"]
  Split --> Fit["Fit Imputer + Scaler on Train Only"]
  Fit --> Clean["Leakage-Free Feature Matrix"]`,
    },
  },

  "ai-ml-python-and-data-foundations-sql-for-data-science": {
    intro: `Most production AI features start in a data warehouse — BigQuery, Snowflake, Postgres, or DuckDB — not a local CSV. Writing clean analytical SQL with **CTEs, window functions, and point-in-time filters** lets you aggregate billions of rows right where the data lives before pulling a clean training table into Python.

| SQL construct | What it builds for ML | Why do it in SQL |
|---|---|---|
| Window functions (\`OVER\`) | Rolling 7d counts, lag features, rank | Computes per-user history without collapsing rows |
| \`CASE WHEN\` + \`FILTER\` | Pivot behavioral counts in one scan | Avoids expensive self-joins |
| \`QUALIFY\` / \`ROW_NUMBER()\` | Deduplicate to latest snapshot cleanly | Deterministic primary-key enforcement |`,
    prereq: `Basic \`SELECT\`, \`WHERE\`, \`GROUP BY\`, and \`JOIN\` syntax.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| \`WHERE\` vs \`HAVING\` | Filter raw rows in \`WHERE\`, grouped aggregates in \`HAVING\` | SQL evaluates \`FROM -> WHERE -> GROUP BY -> HAVING -> SELECT\` |
| \`LEFT JOIN\` filtering | Know \`WHERE right.col = 'x'\` turns a \`LEFT JOIN\` into an \`INNER JOIN\` | Put right-table predicates inside \`ON ... AND ...\` |`,
    foundations: `### Window Functions Without Leakage

To compute a user's trailing 30-day spend **strictly before** the current transaction:
\`SUM(amount) OVER (PARTITION BY user_id ORDER BY event_ts RANGE BETWEEN INTERVAL '30 days' PRECEDING AND INTERVAL '1 second' PRECEDING)\`

Excluding the current row (\`1 second PRECEDING\` or \`ROWS BETWEEN 7 PRECEDING AND 1 PRECEDING\`) is the SQL equivalent of \`.shift(1)\` — preventing instant target leakage!

### Logical Execution Order & Window Function Semantics

SQL queries do **not** execute top-to-bottom as written. Understanding the logical pipeline prevents 90% of aggregation and filtering bugs:
$$\\texttt{FROM / JOIN} \\;\\to\\; \\texttt{WHERE} \\;\\to\\; \\texttt{GROUP BY} \\;\\to\\; \\texttt{HAVING} \\;\\to\\; \\texttt{WINDOW} \\;\\to\\; \\texttt{SELECT} \\;\\to\\; \\texttt{QUALIFY / ORDER BY} \\;\\to\\; \\texttt{LIMIT}$$

**Window functions (\`OVER (PARTITION BY ... ORDER BY ... ROWS/RANGE BETWEEN ...)\`)** compute rolling aggregations, ranks, and lags **without collapsing rows**:
- \`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW\` counts exactly 7 **physical rows** (even if timestamps skip days!).
- \`RANGE BETWEEN INTERVAL '7 days' PRECEDING AND CURRENT ROW\` spans a true **7-calendar-day window** (handling irregular event cadence accurately for ML rolling features!).`,
    concepts: [
      {
        title: "Window frames (`ROWS` vs `RANGE`) for temporal feature engineering",
        body: `\`ROWS BETWEEN 6 PRECEDING AND 1 PRECEDING\` looks at the previous 6 **events** regardless of how many days elapsed. \`RANGE BETWEEN INTERVAL '7 days' PRECEDING AND INTERVAL '1 second' PRECEDING\` looks at the previous 7 **calendar days** regardless of event count. Choosing the wrong one changes feature semantics completely on bursty vs dormant users.

\`\`\`widget
{"kind":"sqlexplain","preset":"explain"}
\`\`\`

**Predict → Test → Explain.** Inspect how an index on \`(tenant_id, created_at DESC)\` turns a full table scan into a sub-millisecond ordered lookup — the exact index design needed for fast feature backfills.

> **Common traps.** Putting a filter on the right table of a \`LEFT JOIN\` inside \`WHERE\` silently drops all unmatched rows (e.g., new users with zero prior purchases).`,
      },
      {
        title: "Deduplicating event logs deterministically with `ROW_NUMBER()`",
        body: `Distributed event streams deliver duplicates. Wrap raw tables in a CTE using \`ROW_NUMBER() OVER (PARTITION BY event_id ORDER BY ingested_at DESC) = 1\` before computing any training labels or aggregates.`,
      },
      {
        title: "DuckDB for local SQL over Parquet files",
        body: `Modern data scientists run analytical SQL directly on local or S3 Parquet files using **DuckDB** (\`SELECT * FROM 'events/*.parquet'\`) with vectorized execution and zero server setup.`,
      },
    ],
    worked: [
      {
        title: "Fixing a leaky `LEFT JOIN` that dropped cold-start users",
        body: `**Bug.** \`FROM users u LEFT JOIN orders o ON u.id = o.user_id WHERE o.status = 'paid'\` drops every user with 0 orders, biasing the churn model!

**Fix.** Move \`o.status = 'paid'\` into the \`ON\` clause and wrap \`COALESCE(COUNT(o.id), 0)\` so cold-start users remain with \`0\` orders.`,
      },
      {
        title: 'Computing leak-free 7-day rolling spend per user with `RANGE` window frames',
        body: `**Problem.** A naive \`ROWS BETWEEN 6 PRECEDING AND CURRENT ROW\` breaks when a user makes 6 purchases in 10 minutes (it sums only 10 minutes) or 1 purchase per month (it sums 7 months!).

**Exact SQL fix (Postgres / DuckDB / BigQuery):**
\`\`\`sql
SELECT
  user_id, event_ts, amount,
  COALESCE(SUM(amount) OVER (
    PARTITION BY user_id
    ORDER BY event_ts
    RANGE BETWEEN INTERVAL '7 days' PRECEDING AND INTERVAL '1 second' PRECEDING
  ), 0) AS prior_7d_spend
FROM transactions;
\`\`\`
Notice \`AND INTERVAL '1 second' PRECEDING\` — it strictly excludes the current transaction's own \`amount\` so the feature never leaks the current event!`,
      },
    ],
    exam: [
      {
        question: "What is the difference between `ROWS BETWEEN 7 PRECEDING AND 1 PRECEDING` and `RANGE BETWEEN INTERVAL '7 days' PRECEDING AND INTERVAL '1 second' PRECEDING`?",
        answer: "`ROWS` counts a fixed number of preceding records (7 events), whereas `RANGE` spans a calendar-time interval (all events in the prior 7 days, whether 0 or 500).",
      },
      {
        question: "Why must a `LEFT JOIN` filter on the right table go in `ON` rather than `WHERE`?",
        answer: "Unmatched left rows have `NULL` for all right-table columns. Evaluating `right.col = 'x'` in `WHERE` filters out `NULL`, silently converting the `LEFT JOIN` into an `INNER JOIN`.",
      },
      {
        question: 'What is the exact difference between putting a filter on the right-hand table inside a `LEFT JOIN ... ON` clause versus putting it in the `WHERE` clause?',
        answer: 'Putting `right_table.status = \'paid\'` in the `WHERE` clause filters out rows where `right_table.status IS NULL` — silently converting your `LEFT JOIN` into an `INNER JOIN` and dropping all unmatched left rows! Putting it inside `LEFT JOIN right_table ON left.id = right.id AND right.status = \'paid\'` filters right-hand matches while preserving all left rows with `NULL`s where no paid match exists.',
      },
    ],
    cheat: [
      "SQL logical order: `FROM -> JOIN -> WHERE -> GROUP BY -> HAVING -> WINDOW -> SELECT -> ORDER BY`.",
      "Exclude current row (`1 PRECEDING`) in window frames to prevent feature leakage.",
      "Right-table filters on a `LEFT JOIN` belong in `ON`, not `WHERE`.",
      "Deduplicate with `ROW_NUMBER() OVER (PARTITION BY id ORDER BY ts DESC) = 1`.",
      "Use `COALESCE(..., 0)` so missing aggregates don't propagate `NULL`.",

      'Trap to avoid — Putting a filter on the right table of a `LEFT JOIN` inside `WHERE` silently drops all unmatched rows (e.g., new users with zero prior purchases).`,',
    ],
    recap: `Analytical SQL builds reproducible, warehouse-scale ML features directly over billions of rows using leakage-free window frames, deterministic deduplication, and safe joins.`,
    code: {
      title: "Leakage-free trailing 7-day spend feature in SQL",
      language: "sql",
      code: `WITH deduped AS (
  SELECT *,
         ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY updated_at DESC) AS rn
  FROM raw_orders
)
SELECT
  order_id,
  user_id,
  event_ts,
  COALESCE(
    SUM(amount) OVER (
      PARTITION BY user_id
      ORDER BY event_ts
      RANGE BETWEEN INTERVAL '7 days' PRECEDING AND INTERVAL '1 second' PRECEDING
    ), 0
  ) AS prior_7d_spend
FROM deduped
WHERE rn = 1;`,
      explanation: "Deduplicates orders first, then computes each user's strictly prior 7-day spend without leaking the current transaction.",
    },
    diagram: {
      title: "SQL For Data Science — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Raw["Raw Event Table"] --> Dedup["CTE: ROW_NUMBER() = 1"]
  Dedup --> Win["Window Frame (Strictly Preceding)"]
  Win --> Feat["Clean Warehouse Feature Table"]`,
    },
  },

  "ai-ml-python-and-data-foundations-data-visualization": {
    intro: `Summary statistics lie. Anscombe's Quartet proves four completely different datasets can share the exact same mean, variance, and correlation ($r = 0.816$). Visualization is not decoration for slides — it is your fastest **debugging instrument** for catching skewed targets, multimodal clusters, label leakage, and calibration drift before you waste GPU hours.

| Diagnostic question | Best chart | What bug it exposes |
|---|---|---|
| Are classes separable or overlapping? | Density / violin / ECDF plot | Hidden multimodality & outliers |
| Is the classifier well calibrated? | Reliability diagram (pred vs observed) | Overconfident probabilities |
| Where do errors concentrate? | Residual plot vs predicted / slice bar | Systematic subgroup failure |`,
    prereq: `Basic distributions (mean, median, quantiles) and Pandas DataFrames.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Log scales | Read power-law data spanning $\\!10^0$ to $\\!10^6$ | Plot \`log1p(x)\` when right-skewed tail hides 99% of points |
| Overplotting | Know 100K scatter dots turn into an unreadable blob | Use hexbin, 2D KDE, or low alpha (\`alpha=0.05\`) |`,
    foundations: `### Three Diagnostic Visuals Before Every Training Run

1. **Target distribution & missingness heatmap:** spots zero-inflation, sentinel values (\`-1\`, \`9999\`), and temporal gaps in 10 seconds.
2. **Feature-vs-target slice plots (by time!):** reveals concept drift and sudden upstream logging changes.
3. **Model error & calibration plots:** plots residuals against key features so you fix data/feature gaps instead of blindly swapping architectures.

### Visual Encoding Hierarchy & Diagnostic ML Plots

Human visual perception decodes quantitative channels at dramatically different accuracy levels (**Cleveland & McGill perceptual hierarchy**):
1. **Highest precision:** Position along a common aligned scale (scatter plots, dot plots, line charts, grouped bar charts).
2. **Medium precision:** Length, slope, angle.
3. **Lowest precision:** Area, volume, color saturation/hue (why pie charts and 3D bars distort comparisons).

**Four mandatory diagnostic plots before shipping any ML model:**
1. **Distribution / Log-scale histogram:** Exposes heavy tails, zero-inflation, and sentinel values (\`-999\`).
2. **Residuals vs. Predicted ($\\hat{y}$ vs. $y - \\hat{y}$):** Reveals heteroscedasticity, nonlinear bias, and outliers.
3. **Reliability (Calibration) Diagram:** Plots predicted probability bins vs. empirical event frequency against the $y = x$ diagonal.
4. **Slice-level error bar plot:** Compares metric + 95% bootstrap confidence intervals across user segments or time periods.`,
    concepts: [
      {
        title: "Choosing encodings that expose truth instead of hiding it",
        body: `Human perception reads **position along a common scale** (scatter, line, dot plots) far more accurately than angles (pie charts) or area. Always prefer ECDFs or overlaid histograms over single bar charts with error bars — bars hide bimodality and heavy tails.

\`\`\`widget
{"kind":"mlmetrics","preset":"cost"}
\`\`\`

**Predict → Test → Explain.** Slide the decision threshold $\\tau$ and notice why plotting a **Precision–Recall curve** reveals rare-class trade-offs far more clearly than a single accuracy bar.

> **Common traps.** Truncating a bar chart's y-axis at 95% exaggerates a 1% noise fluctuation into a dramatic visual cliff; always start bar charts at zero (line charts may zoom with clear axis labels).`,
      },
      {
        title: "Diagnosing skew, heteroscedasticity, and calibration visually",
        body: `In regression, plotting residuals $(y - \\hat{y})$ against $\\hat{y}$ should look like a flat horizontal cloud around zero. A funnel shape signals **heteroscedasticity** (variance grows with target scale — fix by modeling $\\log(1+y)$); a curved U-shape signals a missing nonlinear feature.`,
      },
      {
        title: "Colorblind-safe palettes and direct labeling",
        body: `Use perceptually uniform colormaps (\`viridis\`, \`cividis\`) instead of rainbow \`jet\` (which creates fake visual boundaries), and label lines directly instead of forcing readers to ping-pong back to a tiny legend.`,
      },
    ],
    worked: [
      {
        title: "Catching a broken sensor via a time-series residual plot",
        body: `**Symptom.** Demand forecast RMSE jumped 22% in November. Overall histogram looked normal.

**Visual check.** Plotting daily residuals over time immediately revealed a 6-day flatline of exact \`0\` demand — an upstream ingestion outage that was imputed as \`0\` instead of \`NaN\`.`,
      },
      {
        title: 'Why Anscombe\'s Quartet proves summary statistics alone cannot validate a dataset',
        body: `**Observation.** Four completely different datasets share the **exact same** summary statistics to two decimal places: mean $x = 9.0$, mean $y = 7.50$, variance $x = 11.0$, correlation $r = 0.816$, and OLS line $\\hat{y} = 3.00 + 0.50 x$.

**Visual inspection reveals:**
- Dataset I: Clean linear relationship with Gaussian noise.
- Dataset II: Perfect smooth parabola (nonlinear — needs quadratic term!).
- Dataset III: Exact straight line with a single extreme outlier pulling the slope up.
- Dataset IV: All $x$ piled at $x = 8$ except one high-leverage point at $x = 19$.

**Rule.** Always plot raw scatter/distribution slices before trusting $R^2$, correlation, or mean/std tables.`,
      },
    ],
    exam: [
      {
        question: "Why is a Precision–Recall curve more informative than a ROC curve on a 0.5% fraud dataset?",
        answer: "ROC plots FPR = FP / (FP + TN), which stays tiny when TN is huge even if FP is 10× larger than TP. PR curves plot Precision = TP / (TP + FP), immediately exposing false-alarm explosions.",
      },
      {
        question: "What does a U-shaped pattern in a regression residual plot ($y - \\hat{y}$ vs $\\hat{y}$) tell you?",
        answer: "The model is missing a systematic nonlinear relationship (e.g., quadratic or interaction term) or using the wrong link function.",
      },
      {
        question: 'When is it statistically misleading to truncate a bar chart\'s y-axis so it starts at 80% instead of 0%, and when is truncating acceptable?',
        answer: 'Bar charts encode magnitude via **bar length from a zero baseline**; truncating a bar chart\'s y-axis at 80% makes an 84% bar look twice as tall as an 82% bar (2.4% real difference misrepresented as 100%). Line charts and scatter plots encode magnitude via **position**, so zooming their y-axis to show subtle drift (with clear axis labels) is valid.',
      },
    ],
    cheat: [
      "Plot raw distributions & time-ordered slices before training any model.",
      "Use `log1p` scales for heavy-tailed revenue, latency, or count features.",
      "Use hexbin/alpha blending for >10K scatter points to avoid overplotting.",
      "Prefer `viridis/cividis` over `jet`; start bar-chart axes at 0.",
      "Inspect residual plots and reliability diagrams to diagnose model errors.",

      'Trap to avoid — Truncating a bar chart\'s y-axis at 95% exaggerates a 1% noise fluctuation into a dramatic visual cliff; always start bar charts at zero (line charts may zoom with.',
    ],
    recap: `Diagnostic visualization turns silent data and model defects into obvious visual patterns in seconds — always plot distributions, temporal slices, residuals, and calibration.`,
    code: {
      title: "Fast diagnostic residual & calibration check",
      language: "python",
      code: `import numpy as np

def calibration_bins(y_true, y_prob, n_bins=5):
    edges = np.linspace(0.0, 1.0, n_bins + 1)
    for lo, hi in zip(edges[:-1], edges[1:]):
        mask = (y_prob >= lo) & (y_prob < hi)
        if mask.any():
            print(f"[{lo:.1f},{hi:.1f}): pred={y_prob[mask].mean():.3f} | obs={y_true[mask].mean():.3f} (n={mask.sum()})")`,
      explanation: "Computes exact reliability-diagram bins so you can spot overconfident probabilities numerically or plot them directly.",
    },
    diagram: {
      title: "Data Foundations Data Visualization — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Data["Raw & Predicted Data"] --> Dist["Distributions & Missingness"]
  Data --> Time["Temporal Drift Slices"]
  Data --> Resid["Residuals & Calibration Bins"]`,
    },
  },

  "ai-ml-python-and-data-foundations-web-apis-and-scraping-for-data": {
    intro: `Many high-value AI datasets are not sitting in Kaggle zips — they live behind REST/GraphQL APIs, public documentation sites, and structured web pages. Building a reliable collection pipeline means handling **pagination, rate limits, exponential backoff, HTML parsing, and ethical/legal boundaries** cleanly.

| Collection concern | Production-grade pattern | Failure it avoids |
|---|---|---|
| Rate limits (\`429\`) | Honor \`Retry-After\` + jittered exponential backoff | IP bans & retry storms |
| Partial failures | Checkpoint cursor + idempotent JSONL append | Re-fetching 50K pages from scratch |
| Compliance | Respect \`robots.txt\`, ToS, and PII redaction | Legal & privacy incidents |`,
    prereq: `Basic HTTP status codes (\`200\`, \`404\`, \`429\`, \`503\`) and JSON parsing.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| HTTP headers | Set \`User-Agent\`, \`Authorization\`, \`Accept\` | Identify your crawler honestly and pass tokens via env vars |
| Cursor pagination | Follow \`next_cursor\` instead of \`offset\` | Offset pagination skips/duplicates rows when new items arrive |`,
    foundations: `### Three habits that carry the chapter

1. **Save raw responses first, parse second.** Separating raw fetch (immutable bronze cache) from HTML/JSON extraction lets you fix parser bugs in seconds without hammering the API again.
2. **Always set explicit timeouts** (\`timeout=(5, 20)\` connect/read) — a single hung socket without a timeout freezes a scraper forever.
3. **Add random jitter to exponential backoff** (\`base * 2**attempt + random.uniform(0, 1)\`) so parallel workers never slam an API in synchronized waves.

### Polite, Resilient Data Ingestion & Deduplication

Production web-data collection for ML corpora (RAG knowledge bases, price trackers, pretraining datasets) is governed by reliability, legality, and data hygiene:
1. **HTTP semantics & exponential backoff:** Retry only transient failures (\`429 Too Many Requests\`, \`502/503/504\`), honoring \`Retry-After\` headers and using **exponential backoff with full jitter**: $t_{\\text{sleep}} = \\text{Uniform}(0, \\min(t_{\\max}, t_0 \\cdot 2^k))$ to prevent thundering herds. Never retry \`400/401/403/404\`.
2. **Cursor pagination over offset pagination:** On live datasets, \`OFFSET 10000\` skips or duplicates rows whenever new items are inserted mid-crawl, and degrades to $O(N)$ DB scans. Always use stable **cursor/keyset pagination** (\`?after_id=...\`).
3. **Exact + Near Deduplication:** Compute SHA-256 content hashes for exact dedup and **MinHash + LSH** over 5-gram shingles to strip near-duplicate boilerplate pages before they distort embeddings or LLM fine-tuning.`,
    concepts: [
      {
        title: "Resilient API ingestion: backoff, concurrency bounds, and checkpointing",
        body: `Use bounded concurrency (e.g., \`asyncio.Semaphore(5)\`) instead of unbounded threads. Retry only transient errors (\`429\`, \`500\`, \`502\`, \`503\`, \`504\`); fail fast on \`400\`, \`401\`, \`403\`, and \`404\`.

\`\`\`widget
{"kind":"httplifecycle","preset":"waterfall"}
\`\`\`

**Predict → Test → Explain.** Watch how connection reuse (Keep-Alive / \`httpx.Client\`) eliminates DNS + TCP + TLS handshakes on every subsequent API page, cutting scraping wall time by 3–5×.

> **Common traps.** Hardcoding API keys in notebooks or committing raw scraped payloads containing user emails/phone numbers without PII scrubbing.`,
      },
      {
        title: "Clean HTML extraction for LLM & RAG corpora",
        body: `Raw HTML is 70% boilerplate (navbars, footers, cookie banners) that poisons embeddings and wastes tokens. Extract the semantic main container (\`<main>\`, \`<article>\`), preserve heading hierarchy and tables in Markdown, and normalize Unicode (\`NFC\`) + whitespace.`,
      },
      {
        title: "Deduplication and provenance metadata",
        body: `Every scraped document should carry \`{url, canonical_url, fetched_at, content_sha256, license_or_source}\` so downstream training runs can audit provenance and deduplicate identical pages cleanly.`,
      },
    ],
    worked: [
      {
        title: "Speeding up a 10,000-page API harvest without triggering 429 bans",
        body: `**Naive.** Sequential \`requests.get()\` with new connections takes ~50 minutes; unbounded 200-thread scraping gets banned in 3 seconds.

**Principled.** Reuse one \`httpx.AsyncClient\` connection pool, cap concurrency with a token-bucket rate limiter (e.g., 10 req/s), honor \`Retry-After\`, and append each page with its cursor to a resumable JSONL file (~17 minutes, zero bans).`,
      },
      {
        title: 'Computing MinHash Jaccard similarity to strip near-duplicate scraped articles',
        body: `**Problem.** A news crawler fetches the same Reuters wire story syndicated across 45 different domains with minor header/footer differences — exact SHA-256 hashing misses all 44 duplicates!

**Solution.** Represent each document as its set of character/word 5-grams (shingles) $S_A, S_B$. Jaccard similarity $J(A, B) = \\frac{|S_A \\cap S_B|}{|S_A \\cup S_B|}$.
- Computing exact $J(A, B)$ across $\\!10^6$ documents takes $\\!5 \\times 10^{11}$ comparisons (infeasible).
- **MinHash** hashes each shingle with $k = 128$ independent hash functions and keeps the minimum hash per function; **LSH** bands those 128 hashes into 16 bands of 8 rows, matching any pair with $J \\ge 0.80$ in near-$O(N)$ time!`,
      },
    ],
    exam: [
      {
        question: "Why should you persist raw fetched HTML/JSON separately from parsed text?",
        answer: "Parsers inevitably evolve as edge cases appear. Keeping an immutable raw cache lets you re-run extraction locally in seconds without re-fetching from the network or risking rate limits.",
      },
      {
        question: "Why is cursor-based pagination safer than offset pagination when scraping live feeds?",
        answer: "When new items are inserted at the top of a feed, `OFFSET` shifts every item downward, causing duplicates across pages. Cursor pagination anchors to a stable item ID or timestamp.",
      },
      {
        question: 'Why should you always store the raw HTTP response (HTML/JSON + timestamp + URL + HTTP status) in an immutable bronze layer before parsing it into clean ML tables?',
        answer: 'Parsers evolve constantly as you discover edge cases (broken HTML tags, timezone bugs, missing fields). Persisting raw snapshots lets you **re-parse deterministically offline** without re-hitting external APIs, risking rate-limit bans, or losing historical page versions that have since changed or gone offline.',
      },
    ],
    cheat: [
      "Always reuse HTTP sessions (`httpx.Client` / `requests.Session`) and set explicit timeouts.",
      "Retry only 429/5xx with jittered exponential backoff; never retry 400/401/403/404.",
      "Separate raw fetch (bronze archive) from parsing/cleaning.",
      "Record provenance (`url`, `fetched_at`, `sha256`) on every collected document.",
      "Strip boilerplate HTML and respect `robots.txt` + PII hygiene.",

      'Trap to avoid — Hardcoding API keys in notebooks or committing raw scraped payloads containing user emails/phone numbers without PII scrubbing.`,',
    ],
    recap: `Reliable data collection treats the web as an unreliable distributed system: bounded concurrency, connection pooling, jittered retries, immutable raw archives, and strict provenance.`,
    code: {
      title: "Resilient JSON fetcher with jittered exponential backoff",
      language: "python",
      code: `import random, time, urllib.request, json

def fetch_json_with_backoff(url: str, max_retries: int = 4, timeout: int = 10):
    for attempt in range(max_retries):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "EduSwarmBot/1.0"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))
        except Exception:
            if attempt == max_retries - 1:
                raise
            time.sleep((2 ** attempt) + random.uniform(0.0, 0.5))`,
      explanation: "Sets explicit User-Agent and timeout, and backs off exponentially with random jitter on transient failures.",
    },
    diagram: {
      title: "And Scraping For Data — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  API["Web / REST API"] --> Pool["Rate-Limited Session + Backoff"]
  Pool --> Raw["Immutable Raw Archive"]
  Raw --> Parse["Boilerplate Strip + Unicode NFC + SHA256"]`,
    },
  },

  "ai-ml-python-and-data-foundations-polars-and-modern-dataframes": {
    intro: `Pandas was designed in 2008 for single-core, in-memory financial tables under 1 GB. **Polars** is built in Rust on Apache Arrow columnar memory, running multi-threaded SIMD queries with a **lazy query optimizer** that pushes filters and column projections straight down to Parquet files — routinely running **10–50× faster** at a fraction of the RAM.

| Engine trait | Classic Pandas | Polars (\`LazyFrame\`) |
|---|---|---|
| Execution | Single-core eager | Multi-core Rust SIMD + lazy DAG |
| Memory layout | NumPy + Python object strings | Zero-copy Apache Arrow buffers |
| Optimization | Runs each line blindly | Predicate & projection pushdown |`,
    prereq: `Pandas DataFrames and SQL filtering/grouping.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Columnar layout | Know values of one column sit contiguously in RAM | Enables SIMD vectorization and skipping unused columns |
| Lazy evaluation | Build a query plan first, execute only on \`.collect()\` | Lets the engine reorder filters before joins |`,
    foundations: `### The Expression API

In Polars, everything is a composable expression (\`pl.col("price").mean().over("category")\`) executed in parallel across CPU cores with **no Python GIL contention** and **no row index quirks** (Polars intentionally has no hidden row index!).

### Apache Arrow Columnar Memory & Lazy Query Optimization

Polars achieves 10–50× speedups over Pandas through three architectural foundations:
1. **Apache Arrow columnar memory:** Values of a single column live in contiguous typed buffers with a compact 1-bit null validity bitmap — zero Python object boxing and zero-copy interop across Polars, DuckDB, PyArrow, and PyTorch.
2. **Lazy execution (\`scan_parquet\` + \`.collect()\`):** Instead of executing each \`.filter()\` and \`.select()\` eagerly, Polars builds a logical query plan and runs two key optimizations before touching disk:
   - **Predicate pushdown:** Pushes \`.filter(pl.col("date") >= ...)\` down into Parquet row-group min/max statistics, skipping 95% of file blocks unread.
   - **Projection pushdown:** Reads **only** the 3 columns referenced in the final expression instead of all 120 columns in the file.
3. **Parallel Rust execution (SIMD + work-stealing):** Automatically utilizes every CPU core without hitting Python's GIL.`,
    concepts: [
      {
        title: "Lazy query optimization: predicate & projection pushdown",
        body: `If you scan a 20 GB Parquet file, filter \`country == "IN"\`, and select 3 of 50 columns, eager execution loads all 20 GB first. Polars \`scan_parquet(...).filter(...).select(...).collect()\` inspects the plan and reads **only those 3 columns and matching row groups** from disk!

\`\`\`widget
{"kind":"tensorops","preset":"parquet"}
\`\`\`

**Predict → Test → Explain.** Drag the queried column slider from 40 down to 2 columns and see how projection pushdown eliminates >95% of disk I/O before a single byte enters RAM.

> **Common traps.** Calling \`.map_elements(py_func)\` inside Polars drops back into the slow single-threaded Python interpreter — always express logic using built-in \`pl.col\` / \`pl.when\` expressions instead.`,
      },
      {
        title: "Window expressions (`.over()`) and streaming out-of-core execution",
        body: `Polars brings SQL window functions straight to DataFrames: \`pl.col("amount").mean().over("user_id")\` computes group aggregates in parallel without losing row granularity. For datasets larger than RAM, \`.collect(engine="streaming")\` processes chunks out-of-core.`,
      },
      {
        title: "Zero-copy handoff to PyTorch / NumPy via Apache Arrow",
        body: `Because Polars stores columns in standard Arrow format, converting numeric features to NumPy or PyTorch tensors (\`df.to_numpy()\`) avoids expensive Python object serialization.`,
      },
    ],
    worked: [
      {
        title: "Rewriting a slow 45-second Pandas aggregation into 1.2-second lazy Polars",
        body: `**Before.** Pandas reads a 4 GB CSV into 12 GB RAM, filters on date, and groups by \`user_id\` on 1 CPU core (45s).

**After.** Convert once to Parquet and run \`pl.scan_parquet("events.parquet").filter(pl.col("ts") >= dt).group_by("user_id").agg(pl.col("spend").sum()).collect()\` — multi-threaded, 1.2s, <800 MB RAM.`,
      },
      {
        title: 'Rewriting a 90-second Pandas groupby into a 1.8-second Polars lazy streaming query',
        body: `**Eager Pandas bottleneck.** \`pd.read_parquet("events.parquet")\` loads all 80 columns (18 GB RAM) before filtering to 2026 rows and aggregating 3 columns.

**Polars lazy pipeline:**
\`\`\`python
q = (
    pl.scan_parquet("events/*.parquet")
    .filter(pl.col("event_date") >= pl.date(2026, 1, 1))
    .group_by("user_id")
    .agg(
        pl.col("spend").sum().alias("total_spend"),
        pl.col("spend").len().alias("tx_count"),
    )
)
result = q.collect(engine="streaming")
\`\`\`
**Why it is 50× faster.** Projection pushdown reads only 3 of 80 columns (\`event_date\`, \`user_id\`, \`spend\`); predicate pushdown skips pre-2026 row groups; streaming processes batches in <400 MB RAM.`,
      },
    ],
    exam: [
      {
        question: "What are predicate pushdown and projection pushdown in Polars `LazyFrame`?",
        answer: "Predicate pushdown moves row filters as early as possible (even into Parquet row-group metadata pruning); projection pushdown reads only the columns actually referenced by the final query.",
      },
      {
        question: "Why does calling `.map_elements()` hurt Polars performance so sharply?",
        answer: "It forces execution out of multi-threaded Rust SIMD kernels back into the single-threaded Python interpreter under the GIL for every row.",
      },
      {
        question: 'Why does calling `.apply(python_fn)` or `.map_elements(python_fn)` inside Polars immediately destroy most of its speed advantage?',
        answer: 'Polars expressions execute natively in compiled multi-threaded Rust with SIMD vectorization. Calling a Python UDF forces Polars to serialize each value back into Python objects, acquire the GIL, and run single-threaded Python bytecode — erasing the 50× Rust speedup. Always compose native `pl.col(...)` expressions (like `pl.when(...).then(...).otherwise(...)`) instead.',
      },
    ],
    cheat: [
      "Use `pl.scan_parquet()` (lazy) instead of `pl.read_parquet()` (eager) for large files.",
      "Compose native `pl.col` / `pl.when` expressions; avoid Python UDFs (`map_elements`).",
      "Use `.over('group')` for parallel SQL-style window features.",
      "Polars has no hidden row index — joins and slices stay predictable.",
      "Use `.collect(engine='streaming')` when data exceeds RAM.",

      'Trap to avoid — Calling `.map_elements(py_func)` inside Polars drops back into the slow single-threaded Python interpreter — always express logic using built-in `pl.col` /.',
    ],
    recap: `Polars pairs Arrow columnar memory with a Rust multi-core lazy optimizer, letting you prepare multi-gigabyte ML datasets locally at warehouse speed.`,
    code: {
      title: "Lazy Polars feature pipeline with projection & predicate pushdown",
      language: "python",
      code: `import polars as pl

plan = (
    pl.scan_parquet("transactions.parquet")
    .filter(pl.col("status") == "paid")
    .with_columns(
        user_avg=pl.col("amount").mean().over("user_id"),
        log_amt=pl.col("amount").log1p(),
    )
    .select(["user_id", "amount", "log_amt", "user_avg"])
)
# Inspect optimized plan before executing:
# print(plan.explain())
# df = plan.collect()`,
      explanation: "Builds an optimized lazy DAG that prunes unused columns and filters rows before allocating memory.",
    },
    diagram: {
      title: "Polars And Modern Dataframes — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  PQ["Parquet Files"] --> Push["Predicate + Projection Pushdown"]
  Push --> Rust["Multi-Core Rust SIMD Expressions"]
  Rust --> Arrow["Zero-Copy Arrow -> NumPy / PyTorch"]`,
    },
  },

  "ai-ml-python-and-data-foundations-large-files-and-memory-mapped-data-parquet-arrow-and-chunked-processing": {
    intro: `The moment your dataset grows from 500 MB to 500 GB, \`pd.read_csv()\` dies with \`MemoryError\`. Large-scale AI runs on three storage primitives: **Parquet** (compressed columnar files on disk), **Apache Arrow** (standardized in-memory columnar buffers), and **memory-mapped arrays (\`mmap\`)** that let the OS page terabytes of pre-tokenized data directly into training workers with near-zero RAM overhead.

| Storage layer | Format | Role in AI stack |
|---|---|---|
| Disk / Object Store | Parquet / WebDataset / \`.bin\` shards | Compressed, splittable, cloud-friendly storage |
| In-Memory Interchange | Apache Arrow | Zero-copy sharing across Polars, DuckDB, PyArrow |
| Training DataLoader | \`np.memmap\` / safetensors | Instant random-access slicing across 100GB+ shards |`,
    prereq: `Basic OS virtual memory intuition and columnar tables.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Virtual memory paging | Know OS loads 4 KB pages on demand from disk | \`mmap\` maps a 100 GB file into address space without reading it all upfront |
| Row groups in Parquet | Know Parquet stores min/max stats per ~128 MB chunk | Lets readers skip entire chunks that don't match \`WHERE\` |`,
    foundations: `### Choosing the Right Format

- **Tabular / Analytics:** **Parquet** (Zstd compression, 64–256 MB shards).
- **LLM Pretraining Tokens:** flat **\`uint16\`/\`uint32\` \`np.memmap\`** shards (instant $O(1)$ random window slicing \`tokens[i : i + seq_len]\`).
- **Multimodal (Images/Audio):** **WebDataset (\`.tar\` shards)** for sequential high-throughput streaming from S3/GCS without millions of tiny-file seeks.
- **Model Weights:** **\`safetensors\`** (memory-mappable, zero arbitrary-code-execution risk unlike Python \`pickle\`).

### Parquet File Anatomy & OS Memory-Mapping (\`mmap\`)

**Why Parquet beats CSV by 10–30× for ML datasets:**
- **Row groups (e.g., 128 MB each):** Horizontal partitions with footer min/max/null-count statistics enabling block-level skipping.
- **Column chunks + Dictionary / RLE / ZSTD encoding:** Storing identical-type values together yields 5–10× better compression than row-wise CSV text, and numeric columns need zero ASCII string parsing!

**Memory-mapping (\`np.memmap\` / HuggingFace Arrow \`mmap\`):** Maps a 200 GB binary token file (\`tokens.bin\`) directly into virtual address space via OS \`mmap()\`. The OS kernel lazily pages in only the 4 KB disk blocks actually touched by your DataLoader and evicts cold pages automatically — letting 8 DDP training workers share a single read-only 200 GB corpus on a 64 GB RAM machine with near-zero RAM duplication.`,
    concepts: [
      {
        title: "Columnar Parquet vs row-based CSV/JSONL",
        body: `CSV stores row-by-row as uncompressed text — reading 2 columns forces parsing every byte of all 40 columns. Parquet stores column-by-column with dictionary/RLE encoding + Zstd compression, shrinking storage **5–10×** and letting readers jump straight to needed columns.

\`\`\`widget
{"kind":"tensorops","preset":"parquet"}
\`\`\`

**Predict → Test → Explain.** Compare CSV full scan vs Parquet column projection above. Notice why converting raw CSVs to Parquet is always Step 0 in any serious ML project.

> **Common traps.** Writing 100,000 tiny 50 KB Parquet files ("small-file problem") destroys S3/filesystem metadata throughput. Compact shards to 64–256 MB each.`,
      },
      {
        title: "Memory-mapped token shards (`np.memmap`) for LLM training",
        body: `Pre-tokenizing a 100B-token corpus into \`uint16\` binary shards takes ~200 GB on disk. Opening a shard with \`np.memmap(..., mode='r')\` uses virtually **zero RAM** at startup; the OS kernel caches hot pages in page cache and serves random \`[i : i + 4096]\` windows across multiple PyTorch DataLoader workers with zero inter-process copying.`,
      },
      {
        title: "Why `safetensors` replaced `pickle` (`.pt`) for weights",
        body: `Python's \`pickle\` executes arbitrary code on load (a severe supply-chain vulnerability) and copies weights into RAM before transferring to GPU. \`safetensors\` stores a tiny JSON header + raw aligned tensor bytes, enabling instant \`mmap\` zero-copy loading and cryptographic safety.`,
      },
    ],
    worked: [
      {
        title: "Eliminating a 90% GPU-idle bottleneck in image training",
        body: `**Symptom.** Training on 2M individual JPEGs on network storage keeps an A100 at 12% utilization due to random disk seeks (\`stat\`/\`open\` overhead).

**Fix.** Pack images into 1,000 sequential \`.tar\` WebDataset shards (~200 MB each) and prefetch with \`num_workers=8, pin_memory=True\`. GPU utilization jumps from 12% to 94%.`,
      },
      {
        title: 'Calculating exact disk size and I/O savings: CSV vs. ZSTD Parquet vs. uint16 `memmap`',
        body: `**Dataset.** 100 million pretraining tokens (vocab size 50,257 fits in \`uint16\` = 2 bytes/token).
- **Raw text / JSONL:** ~450 MB uncompressed; requires CPU tokenization on every epoch.
- **Pre-tokenized \`uint16\` flat binary (\`np.memmap\`):** $\\!10^8 \\times 2\\text{ bytes} = \\mathbf{200\\text{ MB}}$ exact! Random slicing \`tokens[idx : idx + 2048]\` is an **$O(1)$ pointer offset** with zero deserialization.
- **Tabular 50M rows × 20 float32 + 5 low-cardinality strings:** CSV = ~11 GB (slow text parse); ZSTD Parquet = ~1.4 GB (**8× smaller**, reads 2 needed columns in ~0.3 s).`,
      },
    ],
    exam: [
      {
        question: "Why does `np.memmap` allow an 8-worker PyTorch DataLoader to slice a 200 GB token file on a 32 GB RAM machine?",
        answer: "`mmap` maps the file into virtual address space without loading it into RAM; the OS kernel loads only the actively accessed 4 KB pages on demand and shares the same physical page cache across all 8 worker processes.",
      },
      {
        question: "Why is storing 500,000 tiny 20 KB Parquet files an anti-pattern?",
        answer: "Object stores and filesystems spend more time on per-file metadata/HTTP overhead than actual data transfer, and Parquet's dictionary/column compression works poorly on tiny row groups. Target 64–256 MB shards.",
      },
      {
        question: 'Why does shuffling a 500 GB dataset across 10,000 tiny 50 KB Parquet files destroy GPU utilization, and what is the optimal shard size?',
        answer: 'Opening 10,000 tiny files incurs massive metadata/RPC overhead (especially on S3/GCS, ~30–50 ms per `GET`), starving GPUs on I/O latency, and tiny files cannot amortize dictionary encoding. Pack training data into **100 MB–512 MB shards** (e.g., WebDataset `.tar` or Parquet row groups), shuffle shard order per epoch, and use a streaming shuffle buffer inside each worker.',
      },
    ],
    cheat: [
      "Convert CSV/JSONL to 64–256 MB Zstd Parquet shards as Step 0.",
      "Use `np.memmap` `uint16/uint32` shards for instant $O(1)$ LLM token window slicing.",
      "Use WebDataset (`.tar` shards) for sequential image/audio streaming.",
      "Store model checkpoints in `safetensors`, not unsafe `pickle`.",
      "Avoid the small-file problem — compact shards to maximize sequential I/O.",

      'Trap to avoid — Writing 100,000 tiny 50 KB Parquet files ("small-file problem") destroys S3/filesystem metadata throughput.',
    ],
    recap: `Scaling data past RAM is about matching storage layout to access pattern: Parquet for columnar analytics, \`mmap\` binary shards for random-access LLM tokens, WebDataset for sequential multimodal I/O, and \`safetensors\` for safe zero-copy weights.`,
    code: {
      title: "Zero-RAM-overhead memory-mapped token shard reader",
      language: "python",
      code: `import numpy as np

# Write a mock uint16 token shard and slice windows via memmap
tokens = np.arange(10_000, dtype=np.uint16)
tokens.tofile("/tmp/demo_tokens.bin")

mm = np.memmap("/tmp/demo_tokens.bin", dtype=np.uint16, mode="r")
seq_len = 128
idx = 512
x = mm[idx : idx + seq_len].astype(np.int64)
y = mm[idx + 1 : idx + 1 + seq_len].astype(np.int64)
print("Window shape:", x.shape, "first->target:", x[0], "->", y[0])`,
      explanation: "Demonstrates how pretraining pipelines slice `(input, next_token)` windows directly from disk-backed `memmap` shards in O(1) time.",
    },
    diagram: {
      title: "Arrow And Chunked Processing — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Raw["Raw Corpus"] --> Shard["Compact 128MB Shards (Parquet / .bin)"]
  Shard --> MMap["OS Page Cache (mmap / Arrow)"]
  MMap --> GPU["Prefetched Pinned GPU Batches"]`,
    },
  },
};
