/**
 * The Noösphere Journal — first-party reading, authored with the app.
 *
 * Why this exists: the Reading Room aggregates the open web, and aggregation
 * is fragile by nature. Publishers go down, move behind paywalls, block
 * crawlers, or rate-limit a shared IP. When that happens the learner clicked
 * "read" and got an apology, which is the worst possible outcome for a study
 * tool — the one moment they had decided to read.
 *
 * So the journal is not a fallback UI. It is a real, complete publication
 * written for this curriculum, served from the same process as everything
 * else. It opens instantly, it never 404s, and it is the thing we can
 * guarantee at 2am on a bad connection.
 *
 * Every entry is a self-contained markdown essay that stands on its own —
 * no "read the rest on our site", no teaser, no placeholder paragraphs.
 */

export type JournalEntry = {
  /** URL-safe id, used in the canonical URL and the reader route. */
  slug: string;
  title: string;
  /** One-sentence standfirst shown under the title. */
  dek: string;
  author: string;
  publisher: string;
  publishedAt: string;
  /** Curriculum topic ids this feeds, so the reader can cross-link. */
  topics: string[];
  modules: string[];
  tags: string[];
  /** Rough read time in minutes, computed at build. */
  minutes: number;
  /** Full article body, markdown. */
  markdown: string;
};

/** The fake-but-stable origin. Kept out of the SSRF allowlist by interception. */
export const JOURNAL_ORIGIN = 'https://journal.noosphere.dev';

const wordCount = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
const minutesOf = (text: string) => Math.max(1, Math.round(wordCount(text) / 220));

function entry(input: Omit<JournalEntry, 'publisher' | 'minutes' | 'slug'> & { slug: string }): JournalEntry {
  return { ...input, publisher: 'Noösphere Journal', minutes: minutesOf(input.markdown) };
}

const ENTRIES: JournalEntry[] = [
  entry({
    slug: 'why-your-brain-forgets-on-schedule',
    title: 'Your brain forgets on a schedule. You can read the schedule.',
    dek: 'Forgetting is not a failure of attention. It is a decay curve you can measure, predict, and — if you time the review correctly — flatten.',
    author: 'The Noösphere desk',
    publishedAt: '2026-11-24T09:00:00.000Z',
    topics: ['general-aptitude-and-gate-strategy'],
    modules: ['learning-science'],
    tags: ['memory', 'spaced repetition', 'FSRS'],
    markdown: `## The shape of losing something

Hermann Ebbinghaus, in 1885, taught himself lists of nonsense syllables and then tried to recall them at intervals. He plotted what he remembered and got a curve that has survived every replication attempt since: memory decays **steeply at first, then flattens**.

The steep part is the useful part. In the first twenty-four hours you lose somewhere between half and two-thirds of what you had, depending on how well it was encoded. After that the loss rate falls off a cliff. A memory that survives a week tends to survive a month.

This is not a quirk of nonsense syllables. It holds for vocabulary, for proofs, for the definition of a foreign key. It holds because forgetting is not passive rot — it is *interference*. Every new thing you learn competes with the old thing for retrieval, and retrieval is what makes a memory feel present.

So the naive model — "learn it once, own it forever" — is wrong in a specific, measurable way.

## Why rereading feels like it works

Here is the trap. When you reread a chapter you just finished, it feels fluent. The words are familiar, the structure is recognisable, and your brain reads that fluency as *knowing*.

It is not knowing. It is **recognition**, and recognition is a much cheaper operation than recall. You can recognise a proof instantly and be unable to reconstruct its first line. The exam asks for reconstruction.

The empirical version of this: students who reread a passage four times perform worse a week later than students who read it once and then tried to recall it three times — and the rereaders *predicted they would do better*. The illusion is robust and it is directional. Fluency during study is actively misleading about retention after study.

> The test is not "does this look familiar?" The test is "can I produce it with the page closed?"

## What spacing actually does

The mechanism is that **retrieval at the edge of forgetting strengthens more than retrieval while it is easy**. When you recall something that is still comfortably present, you do very little work. When you recall something that has become effortful, the act of pulling it back recruits more of the surrounding structure and leaves a deeper trace.

This is why cramming produces a sharp peak and a fast fall, while spacing produces a lower peak and a long tail. Both curves cross the "can I answer under exam conditions" line — just at different times. Cramming crosses it once, on the day. Spacing crosses it and stays above.

The practical consequence is that **the right moment to review is when recall is hard but not impossible**. Too early and you waste a session. Too late and you have to relearn from scratch rather than refresh.

## The three variables that matter

Every spaced-repetition scheduler is an attempt to predict one thing: *when will this specific item become hard for this specific person?* Modern systems — SuperMemo's SM-17, and the open-source FSRS that this app uses — model that with three things.

**Difficulty.** Some items are simply harder than others. Not because of length, but because of interference: a definition with four near-synonyms is harder than a formula, because the formula has only one shape. Difficulty is per-item and roughly stable.

**Stability.** How long until the retrievability of this item drops to 90%. This is the number the whole system is trying to grow. A fresh card might have a stability of a day; after six good reviews it might be measured in months. Each successful review multiplies stability by a factor that depends on how hard the recall was.

**Retrievability.** The probability you can recall it *right now*. This decays over time as a function of stability. When retrievability falls to around 0.9, the item is due.

The elegance is that stability growth is *gated by* retrievability at review time. Review something at retrievability 0.99 and stability barely moves, because you did almost no work. Review at 0.85 and stability jumps. This formalises the intuition above: the effort is the medicine.

## What to do differently tomorrow

Three changes, in order of how much they buy you.

**One: recall before you reread.** Before opening the chapter on a topic you covered last week, spend ninety seconds writing down everything you can reconstruct. Then open it. The gap between what you wrote and what is on the page is your actual study list. Everything else you were about to reread was already yours.

**Two: let it get hard.** The discomfort of not-quite-remembering is the signal that the review is doing something. If a card always comes back instantly, the interval is too short and you are spending time on maintenance you do not need. If it never comes back at all, the interval is too long and you are relearning. The productive band is narrow and it is *supposed* to feel narrow.

**Three: mix, do not block.** Ten problems of the same type in a row teaches you to pattern-match the type. Ten problems of shuffled types teaches you to *identify* the type, which is what the exam does. Interleaving lowers your performance during practice and raises it on the test. This is uncomfortable enough that most people abandon it.

## The uncomfortable summary

Spacing does not feel like progress while you are doing it. You will finish a session having "only" reviewed twelve cards and feel like you did less than if you had reread forty pages. The forty pages will be gone in a week. The twelve cards will still be there in three months.

Trust the schedule, not the feeling. The schedule has data behind it and the feeling has fluency behind it, and fluency is the thing that lies.`,
  }),

  entry({
    slug: 'the-cache-that-lies',
    title: 'The cache that lies: coherence, false sharing, and why your program is slow',
    dek: 'Two cores, one array, and a one-line loop that runs forty times slower than it should. The bug is invisible in your source and written into the hardware.',
    author: 'The Noösphere desk',
    publishedAt: '2026-11-18T09:00:00.000Z',
    topics: ['gate-cs-computer-organization'],
    modules: ['memory-hierarchy'],
    tags: ['cache', 'concurrency', 'performance'],
    markdown: `## The benchmark that does not make sense

Consider two loops over the same million-element array of counters, four threads each.

The first loop has each thread increments **counts[threadId]** a million times. The second has each thread walk **counts[threadId + i]** for a million strides. Same number of stores, same number of loads, same array. The second one is typically **ten to forty times faster**.

Nothing in the source differs in complexity. Both are O(n). The difference is entirely in what the cache hierarchy does with the *addresses*, and the reason is the most important fact about modern CPUs:

> **Memory is not moved in bytes. It is moved in cache lines, and a cache line is 64 bytes.**

Every load of a single **int** pulls in 64 bytes and, more importantly, every *store* claims exclusive ownership of all 64 bytes.

## Why that matters

In the first loop, threads 0 and 1 sit one **int** apart — four bytes. Their counters share a cache line. When thread 0 writes, it must invalidate thread 1's copy of the line; when thread 1 writes, it must invalidate thread 0's. The cache line ping-pongs between cores at roughly the speed of the interconnect, and each bounce is a coherence transaction that costs tens of nanoseconds.

This has a name: **false sharing**. Nothing is logically shared. The threads are writing to entirely distinct variables. But they are physically neighbours, and the hardware cannot tell the difference between "these two cores use the same bytes" and "these two cores use the same line."

The fix is embarrassingly simple: pad each counter out to 64 bytes so no two live on the same line. Then the ping-pong stops and the loop is fast.

******c
// false sharing: all four counters in one line
typedef struct { long count[4]; } counters_t;

// no false sharing: each counter owns a line
typedef struct { long count; char pad[56]; } padded_t;
padded_t counts[4];
******

## The hierarchy is the point

To see why 64 bytes is the unit, you have to look at the actual latency table, because the numbers are not incremental — they are **multiplicative**, and that changes how you optimise.

| level | typical latency | scaled to human time |
| --- | --- | --- |
| register | ~0.3 ns | 1 second |
| L1 hit | ~1 ns | 3 seconds |
| L2 hit | ~4 ns | 15 seconds |
| L3 hit | ~20 ns | 1 minute |
| DRAM | ~80–100 ns | 5 minutes |
| NVMe SSD | ~100 µs | 4 days |
| disk seek | ~10 ms | 11 months |
| network round trip | ~50 ms | 5 years |

The column on the right is the same ratios with a register access stretched to one second. Read it again: a cache miss to DRAM is the difference between a second and five minutes. A page fault is four days.

This is why the constant factor in your complexity analysis is not a footnote. If your inner loop misses cache on every iteration, you have an effective slowdown of ~100×, and no amount of nicer asymptotics will recover it. Big-O tells you how the work *scales*. The hierarchy tells you what the work *costs*.

## The three C's

Cache misses are conventionally split by cause, and the split is useful because each one has a different remedy.

**Compulsory.** The first time you touch a line, it must come from somewhere. Unavoidable — except by not touching it. Remedy: reduce your working set so you touch fewer lines.

**Capacity.** Your working set is larger than the cache. Remedy: **blocking / tiling**. Process the matrix in tiles that fit in L2 rather than sweeping whole rows. This is why every serious matrix multiply is written in blocks, and why the naive triple loop loses to the blocked version by 5–10× on the same hardware.

**Conflict.** Two hot addresses map to the same cache set and evict each other, even though the cache is not full. This is the "has a smaller cache than it says" case. Remedy: **padding / skewing**. If your array stride is exactly a power of two, indexing by row lands every access in the same set; adding a small pad to the stride fixes it. The classic symptom is a matrix transpose that degrades sharply when the dimension is 1024 and is fine at 1023.

## The transpose, concretely

A square matrix transpose written the obvious way — read row-major, write column-major — misses cache on *every write* for large n, because consecutive writes are a full row apart in memory. Each write drags a line in, and only 4 of its 64 bytes are used before it is evicted.

The blocked version processes 32×32 tiles. Both the reads and the writes now stay inside a tile small enough to live in L1. The asymptotics are identical. The performance is not: measured on a 4096² matrix of doubles, the naive version runs at roughly 0.6 GB/s and the blocked version at roughly 6 GB/s on the same machine.

That is a 10× speedup for roughly fifteen lines of restructuring, and it comes entirely from respecting 64 rather than from doing less arithmetic. Same multiplications. Fewer trips.

## What to take to the exam — and to the job

**Know the numbers, not just the ordering.** The ratio of L1 to DRAM is two orders of magnitude. Questions that ask "is this optimising well?" are really asking whether you know that.

**Multi-level caches compose multiplicatively.** A 95% L1 hit rate sounds excellent until you notice that 5% of accesses go to L2, and 20% of those go to DRAM. The average access time is a weighted sum, and the small tail dominates. Compute AMAT, do not eyeball hit rates.

**Write-aware designs pay for coherence.** Shared counters are the single most common false-sharing source in real code. Atomics on a shared variable do not remove the traffic; they serialise it. Push counting to the end, or pad per-thread and reduce.

**The hardware is honest about its layout.** Sequential access is fast because of prefetching and line reuse. Random access is slow because every touch is a new line. If you can choose your data structure, choose the one with better locality — then measure, because the abstraction layer (allocator, GC, library) may already have undone your cleverness.`,
  }),

  entry({
    slug: 'big-o-is-a-lie',
    title: 'Big-O is a lie you tell interviewers (and that is fine)',
    dek: 'O(n log n) losing to O(n²) is not a paradox. It is what happens when you take the constant out of the equation.',
    author: 'The Noösphere desk',
    publishedAt: '2026-11-11T09:00:00.000Z',
    topics: ['gate-cs-algorithms'],
    modules: ['complexity'],
    tags: ['algorithms', 'complexity', 'engineering'],
    markdown: `## Two sorts, one surprising result

Sort ten thousand integers two ways. Insertion sort — O(n²), two nested loops, no allocation. Then quicksort — O(n log n) expected, recursion, partitioning.

Quicksort wins, as it should. Now shrink the input to twenty elements. **Insertion sort wins**, often by a factor of two.

This is not a technicality or a bad implementation. It is the reason every production sort — Python's Timsort, Java's dual-pivot quicksort, C++'s **std::sort** — switches to insertion sort for small runs. The crossover is usually somewhere between 16 and 64 elements.

Big-O threw away exactly the information needed to answer the only question that mattered here: *how fast is this for my actual n?*

## What Big-O is actually for

Asymptotic notation answers one question precisely: **as n grows without bound, how does the cost grow?** It deliberately discards constants, lower-order terms, and the meaning of "cost."

That is the right trade for what it is designed for. If your algorithm is O(n²) and your input can be a million elements, you have a problem that no amount of micro-optimisation fixes. Big-O is the tool for "will this approach survive scale at all," and it is genuinely excellent at that.

It is a bad tool for "which of these two implementations should I ship," and catastrophically bad for "which is faster right now."

> Big-O is a statement about a *family* of inputs. Your production input is one *instance*, with a size, a distribution, and a memory layout.

## The three things it hides

**Constants, including the huge ones.** Hash tables have O(1) lookup. Except: hashing the key is O(|key|), the bucket may have a collision chain, and the whole structure is a pointer chase into memory that is *not* where your data is. A linear scan through a contiguous array of 64 ints, all in one cache line, will beat a hash lookup — and it is not close. This is why "small vector" implementations exist everywhere: **SmallVec** in Rust, **llvm::SmallVector**, the inline storage in many B-tree nodes.

**Lower-order terms that are not small.** A B-tree with branching factor 100 and depth 3 is O(log n) but the log has a *tiny* base. In practice depth 3 means three pointer dereferences — three cache misses, so ~300 ns, and a binary search over a billion keys needs 30. The B-tree is not "slightly better." It is a different physical process.

**The cost model itself.** Big-O counts *operations*. Real machines count *cache misses, branch mispredictions, and memory allocations*. An algorithm with fewer comparisons but random access can lose badly to one with more comparisons and sequential access. Mergesort does fewer comparisons than quicksort in some regimes; quicksort wins because it partitions in place with better locality.

## The case that breaks intuition hardest

Matrix multiplication. Naive triple loop: O(n³) with beautifully sequential access on one operand. Strassen's algorithm: O(n^2.807), fewer arithmetic operations, and *nobody uses it* in practice below enormous sizes.

Why? Strassen allocates and recurses, producing seven submatrices per level and far worse cache behaviour. The operation count drops by 12% per level while the memory traffic explodes. On real hardware, tuned blocked O(n³) generally beats Strassen until you are past valid matrix sizes for most workloads, and even then the constants are so large that the gain is a few percent.

There is an entire field — **cache-oblivious algorithms** — built on the observation that the real cost function has a memory-hierarchy term that Big-O does not model at all. The asymptotically optimal algorithm by operation count is frequently not the fastest one.

## So what do you actually do

**Use Big-O to eliminate, not to choose.** If one candidate is O(n²) and another is O(n log n) and n can be 10⁶, the O(n²) one is gone. That is the elimination round. It is essential and it is cheap.

**Measure for the final.** Between surviving candidates, benchmark on realistic data. Not synthetic data — realistic. Distribution matters enormously: quicksort's O(n log n) is an *expected* bound, and its worst case is O(n²) on already-sorted input with a naive pivot. Real data is often already sorted.

**Know your constants by domain.** Sorting 20 items: insertion sort. Looking up one of 8 keys: linear scan. Looking up one of 8 million: B-tree or hash. These are not deep insights, they are the accumulated constants of the last forty years of hardware, and they are stable enough to memorise.

**Watch the complexity of the *whole path*, not the function.** A O(log n) lookup inside a loop that allocates is O(n log n) with an allocation per step, and the allocator will dominate. The asymptotics of your hot function are irrelevant if the cold parts are worse.

## The honest framing

Big-O is a filter, not an answer. It tells you which solutions are in the conversation and which have already lost. Choosing between the survivors is an engineering judgement that requires knowing how big n gets, what the data looks like, and where the memory is.

The interviewer asking "what's the complexity" is checking that you can do the filter. The senior engineer asking "why is this slow" wants the constants, the cache behaviour, and the allocation pattern. Both are asking real questions. Only one of them can be answered without measuring.`,
  }),

  entry({
    slug: 'the-machine-that-proves-you-cannot',
    title: 'The machine that proves you cannot',
    dek: 'Turing did not build a computer to show what computers can do. He built one to prove a limit — and the proof is four pages long.',
    author: 'The Noösphere desk',
    publishedAt: '2026-11-04T09:00:00.000Z',
    topics: ['gate-cs-theory-of-computation'],
    modules: ['computability'],
    tags: ['automata', 'Turing', 'undecidability'],
    markdown: `## Start with the impossible thing

In 1936, Alan Turing set out to answer Hilbert's *Entscheidungsproblem*: is there a mechanical procedure that, given any mathematical statement, decides whether it is provable?

His answer was no — and to prove it he had to invent, as a side effect, the computer.

That framing matters because it inverts how computability is usually taught. The Turing machine is not introduced as "a simple model of a computer, which we then study." It is introduced as **the formal object needed to prove a negative result**. Every definition in the topic exists to make one specific proof work.

## The machine, precisely

A Turing machine is a 7-tuple:
**(Q, Σ, Γ, δ, q₀, q_accept, q_reject)**

- **Q** — a finite set of states.
- **Σ** — the input alphabet, not containing the blank symbol ⊔.
- **Γ** — the tape alphabet, with Σ ⊆ Γ and ⊔ ∈ Γ.
- **δ** — the transition function, **Q × Γ → Q × Γ × {L, R}**.
- **q₀** — the start state. **q_accept**, **q_reject** — halting states.

Two facts about this definition are doing enormous work.

**The tape is infinite.** This is not a practical assumption, it is the idealisation that makes the model unbounded in memory. A machine with a finite tape is a DFA with extra steps.

**δ is a function, not a relation.** Deterministic by construction. Non-determinism must be added deliberately, and it does not change what is *decidable* — only how fast.

A configuration is **(state, tape contents, head position)**. The machine *halts* when it enters q_accept or q_reject. Note what is missing: there is no "error" state, and a machine that never enters either halting state simply **runs forever**. Looping is not a third outcome you handle; it is the absence of an outcome, and that absence is the entire subject.

## The diagonal argument, which is the whole trick

Cantor proved the reals are uncountable by assuming a list of them exists, then constructing a number that differs from the nth number at the nth digit. Turing took that construction and applied it to machines.

**Step 1 — machines are enumerable.** Every Turing machine has a finite description, so you can write them all in a list: M₁, M₂, M₃, … Number the list. This is not a technicality; it is what makes the next step possible.

**Step 2 — build the liar.** Define a machine D that takes a machine's description ⟨M⟩ as input and asks: *does M halt on input ⟨M⟩?* This is self-reference, and it is the crux — a machine can be given its own description because descriptions are just strings.

**Step 3 — negate.** Construct D̄(⟨M⟩) that halts and rejects if M halts on ⟨M⟩, and halts and accepts if M loops on ⟨M⟩. Now ask: what does D̄ do on ⟨D̄⟩?

- If D̄ halts on ⟨D̄⟩, then by its definition it does not halt. Contradiction.
- If D̄ loops on ⟨D̄⟩, then by its definition it halts. Contradiction.

D̄ cannot exist. Therefore the decision procedure it depends on — the one that answers "does M halt on input w" — cannot exist either.

That is the halting problem, and the proof took fewer lines than this paragraph.

## What this actually buys you

The halting problem is not a curiosity. It is the source of an entire family of impossibility results, all proved by **reduction**: to show problem P is undecidable, show that deciding P would let you decide halting.

A few that matter:

**Rice's theorem.** Any non-trivial semantic property of programs is undecidable. "Does this program ever output 7?" "Do these two programs compute the same function?" "Is this loop guaranteed to terminate?" All undecidable. Only *syntactic* properties are decidable, which is why linters check style and compilers cannot check correctness.

**Equivalence of context-free grammars.** Decidable to *test membership* (CYK, O(n³)). Undecidable to test whether two grammars generate the same language. This asymmetry surprises people constantly.

**The Post correspondence problem.** Given pairs of strings, is there a sequence of choices that makes the top and bottom concatenate to the same thing? Undecidable — and it is the standard tool for proving undecidability in grammars and rewriting systems.

**Program verification in general.** You cannot build a tool that proves arbitrary programs correct. Every practical verification system (Coq, Dafny, TLA+) works by restricting the language or by requiring human-written invariants. The undecidability is not a limitation of tooling; it is a proof that the tooling can never be complete.

## Why the practical world ignores it

This is worth saying explicitly, because students reasonably ask: if halting is undecidable, how do debuggers work?

Because undecidability is a statement about **all programs, all inputs**, and practice deals with **specific programs on specific inputs**. The theorem says there is no algorithm that handles every case. It does not say most cases are hard.

This is also why termination checkers work in practice: they restrict the language enough that a decision procedure exists for that subset. Rust's borrow checker, Coq's totality checker, Dafny's verifier — all decidable, all by giving up the ability to express something. The undecidability theorem tells you that the giving-up is *mandatory*, and the engineering is choosing what to give up.

## The closing thought

The most striking thing about the halting problem is that it is proved with no hardware, no performance model, no resource bounds. It needs only: a finite description, an infinite tape, and the ability to feed a machine its own description.

That means the limit is not about speed or memory or cleverness. It holds for any computing device that could ever exist, for any amount of time, for any amount of money. There is no future machine that solves it.

Turing proved that in 1936, before the first electronic computer was built, using a model with no registers, no cache, and no notion of a clock. It is still true. That is what a *proof* is for.`,
  }),

  entry({
    slug: 'the-cost-of-a-stray-select',
    title: 'The cost of a stray SELECT',
    dek: 'An index is not a speed switch. It is a bet about which questions you will ask — and a B+ tree is the receipt.',
    author: 'The Noösphere desk',
    publishedAt: '2026-10-28T09:00:00.000Z',
    topics: ['gate-cs-database-management-systems'],
    modules: ['indexing'],
    tags: ['databases', 'B+ tree', 'query planning'],
    markdown: `## The query that looked harmless

A table with forty million rows. A query filtering on **status** — a column with three distinct values. Someone adds an index on it "to make it faster." The query gets slower.

This is not a database bug. It is the index doing arithmetic that was never in the plan.

## Where the time actually goes

A table is stored in **pages**, typically 8 KB, holding maybe 50–100 rows. Reading a row means reading its page. If the pages are cached, a lookup is nanoseconds. If not, it is a seek.

For a heap scan, the pages are contiguous on disk. The OS prefetches, the drive streams, and you read 40 million rows at whatever bulk bandwidth you have. On a modern SSD that is on the order of a thousand megabytes a second: the whole table in seconds.

Now add the index. The index gives you the row ids for the matching rows — say, 2% of the table, 800,000 rows. But those rows are **scattered across pages** in insertion order, not in status order. So each lookup is a random page fetch. If the buffer pool cannot hold the result set, you get maybe 800,000 random reads.

The index was supposed to save you reads. Instead it **converted a sequential scan into a random-access scan**, and random access is 10–100× more expensive per page than sequential.

This is the single most common index mistake, and it has a name: **low selectivity**. An index pays for itself when the filter returns a small fraction of the table. When it returns a tenth of the table, the heap scan wins and the index is pure overhead.

> The planner knows this. When it ignores your new index, it is not broken — it applied a cost model and chose correctly.

## What a B+ tree is buying you

The index itself is a B+ tree, and the reason is not theoretical elegance. It is that the tree's shape is chosen to make the height small.

A B+ tree of order *m* has up to *m* children per internal node and stores all keys in the leaves, which are linked in a list. For a page size of 8 KB and a key of 8 bytes plus a 6-byte pointer, an internal node holds roughly 580 entries. A tree three levels deep therefore indexes 580³ ≈ 195 million keys.

Three levels. **Three page reads in the worst case**, and the top two are almost always cached, so typically one.

Compare a binary search tree over the same keys: about 27 levels, 27 random reads. The B+ tree is not a clever algorithm — it is the observation that disk reads are quantised, so you should spend a whole page of comparisons per read.

Two consequences follow directly and both get examined:

**All leaves are at the same depth.** B+ trees are height-balanced by construction, because insertion splits and propagation happen upward. So every lookup costs the same. Predictability is the feature.

**Range queries are free.** Because leaves are linked, **WHERE id BETWEEN 100 AND 200** finds the first leaf once and then walks the chain sequentially. A plain B-tree stores records in internal nodes and would need a traversal for each — which is exactly why databases use B+ and not B.

## The three index shapes that matter in practice

**Clustered** — the index *is* the table. Rows are stored in key order, and the leaves contain the rows themselves. There is exactly one per table (in SQL Server and InnoDB). Range scans are spectacularly fast because the rows are physically adjacent. The cost: every insert must land in the right place, and a random insertion pattern causes **page splits**, which is why primary keys are usually monotonic (auto-increment, ULID) rather than random (UUIDv4).

**Non-clustered / secondary** — a separate structure whose leaves hold the key plus a row pointer. Lots can exist. Range scans over the index are fast, but fetching actual rows means chasing pointers back to the heap — the random-access problem above.

**Covering** — a secondary index that includes every column the query needs, so the row fetch never happens. **CREATE INDEX ON orders (customer_id) INCLUDE (total, created_at)** turns a two-step lookup into one index-only scan. This is often a 10× win and is the most underused feature in relational databases.

## Reading a plan instead of guessing

The only way to know which of these is happening is **EXPLAIN**. Two things to look for.

**The access method.** **Seq Scan** versus **Index Scan** versus **Index Only Scan**. If you added an index and see a seq scan, the planner has costed it and rejected it. That is information, not a failure.

**Estimated versus actual rows.** A large gap between them almost always means stale statistics. The planner chooses algorithms by estimated cardinality; when it thinks a filter returns 100 rows and it returns 900,000, it may have chosen a nested loop join for the small case and now runs 900,000 inner scans. **ANALYZE** is frequently the whole fix, and "the query got slow after a bulk load" is this almost every time.

## The rules that survive

**Index for the query, not the column.** The right index is on the *shape of the predicate you actually run*, in the order the predicate uses. **(status, created_at)** and **(created_at, status)** are different indexes and only one may help a given query.

**High selectivity, or cover the query.** If the filter is not selective, make the index carry the answer so no heap fetch is needed.

**Every index is a tax on writes.** Each insert updates every index. A table with twelve indexes writes thirteen structures per row. The read optimisation and the write cost are the same decision, and reviews that only look at read latency will silently make the system worse.

**Measure with the cache cold, and with it warm.** Development machines have the whole table in RAM, so everything looks fast and the index choice appears irrelevant. Production has 500 GB of table and 8 GB of cache, and that is where the plan you designed goes wrong.`,
  }),
];

const bySlug = new Map(ENTRIES.map((item) => [item.slug, item]));

/** All entries, newest first. */
export function journalEntries(): JournalEntry[] {
  return [...ENTRIES].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt));
}

export function journalEntry(slug: string): JournalEntry | null {
  return bySlug.get(slug) || null;
}

/** Canonical URL for an entry, in the shape the reader expects. */
export function journalUrl(slug: string): string {
  return JOURNAL_ORIGIN + '/' + slug;
}

/**
 * Map an inbound reader URL to an entry if it is ours. Accepts the canonical
 * origin, a bare slug, and the app's own host so a shared link still resolves.
 */
export function journalSlugFromUrl(raw: string): string | null {
  const value = String(raw || '').trim();
  if (!value) return null;
  let path = value;
  try {
    const parsed = new URL(value);
    if (parsed.hostname !== 'journal.noosphere.dev') return null;
    path = parsed.pathname;
  } catch {
    // not a URL — treat it as a bare slug
  }
  const slug = path.replace(/^\/+/, '').replace(/\/+$/, '').toLowerCase();
  return bySlug.has(slug) ? slug : null;
}

/** The reader's article shape, filled from an entry. */
export function journalAsArticle(entry: JournalEntry) {
  const url = journalUrl(entry.slug);
  return {
    url,
    finalUrl: url,
    canonicalUrl: url,
    sourceTier: 'journal',
    title: entry.title,
    byline: entry.author,
    publisher: entry.publisher,
    publishedAt: entry.publishedAt,
    excerpt: entry.dek,
    markdown: '# ' + entry.title + '\n\n*' + entry.dek + '*\n\n' + entry.markdown,
    wordCount: wordCount(entry.markdown),
    readingMinutes: entry.minutes,
    extracted: true,
    fetchedAt: new Date().toISOString(),
  };
}

/**
 * The journal as feed cards.
 *
 * These are always present in the Reading Room — a learner should never open
 * Reads and find an empty shelf because an aggregator is down. Ranked above
 * aggregated items because they are complete, first-party, and open instantly.
 */
export function journalCards(nowIso = new Date().toISOString()) {
  return journalEntries().map((entry, index) => {
    const url = journalUrl(entry.slug);
    return {
      cardId: 'journal:' + entry.slug,
      candidateId: 'journal:' + entry.slug,
      provider: 'swarm' as const,
      origin: 'swarm' as const,
      contentType: 'article' as const,
      lane: 'swarm-original' as const,
      title: entry.title,
      publisher: entry.publisher,
      author: entry.author,
      description: entry.dek,
      canonicalUrl: url,
      publishedAt: entry.publishedAt,
      firstSeenAt: entry.publishedAt,
      trustTier: 'first-party' as const,
      availability: 'open' as const,
      topics: entry.topics,
      modules: entry.modules,
      goals: ['gate-cs', 'fullstack', 'ai-ml'],
      permittedActions: ['read', 'save'],
      whyHere: 'Written for this curriculum · ' + entry.minutes + ' min',
      score: 100 - index,
      readingMinutes: entry.minutes,
      journal: true,
      fetchedAt: nowIso,
    };
  });
}
