import type { TopicLesson } from "../../topicLessons.js";

/**
 * Computer Organization — Memory Hierarchy, Cache Mapping and Virtual Memory.
 * The chapter is organised around the latency gap, locality, and the exact
 * address arithmetic GATE tests.
 */
export const memoryHierarchyRewrite: Record<string, TopicLesson> = {
  "gate-cs-computer-organization-and-architecture-memory-hierarchy-cache-mapping-memory-interfacing-amat": {
    intro: `A processor can add two registers in a fraction of a nanosecond, but fetching a value from main memory can take around a hundred nanoseconds. That gap, often called the **memory wall**, is the central fact of computer organisation. If every load and store waited for main memory, a fast processor would spend most of its life idle. The memory hierarchy exists to hide that wait.

The hierarchy is a staircase of capacities and speeds. Small, fast registers sit inside the CPU, then one or more levels of cache built from SRAM, then much larger DRAM for main memory, and finally storage devices. Each level keeps a copy of data that is likely to be used soon. The design works because real programs show **locality**: they reuse the same data and nearby data in a short window of time. A **cache** is the hardware that turns locality into speed.

GATE CSE asks concrete questions here: split an address into tag, index and offset; count hits and misses for a trace; compute average memory access time; compare write policies; count bits in a page table; and explain how a TLB combines virtual memory with cache lookup. These are arithmetic questions built on three models. Once you can run the models by hand, the formulas become checks rather than things to memorise.`,

    prereq: `You need binary arithmetic, powers of two, and basic algebra. Everything else is introduced as it appears. Use the rows below as a quick self-test.

| Skill | You must be able to | Quick repair |
|---|---|---|
| Powers of 2 | Know $2^{10} = 1024$, $2^6 = 64$, $2^{16} = 65536$ | Halve or double from these anchors |
| Binary and hex | Convert 64 to binary and add hex digits | $64 = 2^6 = 01000000_2$; each hex digit is 4 bits |
| Units | Convert KiB to bytes and MB to MiB carefully | 1 KiB = $2^{10}$ B = 1024 B; 1 byte = 8 bits |
| Division with powers of two | Compute $x / 64$ as a shift | $x / 2^k$ removes the last $k$ bits |
| Percentages | Find 5% of 200 and weighted averages | $0.05 \\times 200 = 10$; weight each value by its probability |
| Addresses | Read a byte address and add 4 to move to the next int | On a 32-bit machine an int is typically 4 bytes |
| Arrays | Understand row-major storage of a 2D array | Row 0 is stored first, then row 1, and so on |

**Terms used throughout.** A **block** or **cache line** is the fixed-size chunk moved between levels, for example 64 bytes. A **hit** means the requested block is already in the cache. A **miss** means it is not, so the cache fetches the block from the next level. **Hit rate** is hits divided by total accesses; **miss rate** is $1 - \\text{hit rate}$. **Miss penalty** is the extra time to bring a missed block from the next level. **AMAT** means average memory access time.`,

    foundations: `### 1. The hierarchy and its order of magnitude

| Level | Typical technology | Typical size | Typical latency | Who controls it |
|---|---|---|---|---|
| Registers | Flip-flops | A few hundred bytes | Under 1 ns | Compiler |
| L1 cache | SRAM | 32–128 KiB per core | About 1–2 ns | Hardware |
| L2 cache | SRAM | 256 KiB–2 MiB per core | About 4–15 ns | Hardware |
| L3 cache | SRAM | Several MiB to tens of MiB | About 20–50 ns | Hardware |
| Main memory | DRAM | Several GiB to TiB | About 60–120 ns | OS plus hardware |
| SSD | Flash | Hundreds of GiB to TiB | Microseconds | OS |
| Disk | Magnetic | TiB | Milliseconds | OS |

Treat the numbers as orders of magnitude, not exam constants. The pattern matters: each level down is larger and slower by roughly an order of magnitude. The hierarchy works because most accesses are served near the top.

### 2. Locality and the cache line

- **Temporal locality:** recently used data is likely to be used again soon. Keeping it in a cache turns a second access into a hit.
- **Spatial locality:** nearby addresses are likely to be used soon. Fetching a whole 64-byte block brings the next few array elements along with the requested one, so the following accesses hit for free.

A cache moves whole **blocks**, never single bytes, between levels. The block size trades off two effects: larger blocks exploit spatial locality and reduce tag storage, but each miss costs more transfer time and can waste bandwidth if the program uses only one word of the block.

### 3. Address split

For a cache with capacity $C$ bytes, block size $B$ bytes, and associativity $E$ (number of ways):

- number of blocks $= C / B$;
- number of sets $S = C / (B \\cdot E)$;
- offset bits $= \\log_2 B$;
- index bits $= \\log_2 S$;
- tag bits $= m - \\text{index bits} - \\text{offset bits}$, for an $m$-bit address.

A byte address is read right to left: the offset selects a byte inside the block, the index selects a set, and the tag must match the tag stored alongside a valid line in that set.

| Mapping | Sets | Index bits | Where a block can go | Conflict misses | Tag storage |
|---|---|---|---|---|---|
| Direct mapped | $C/B$ | $\\log_2(C/B)$ | Exactly one place | Highest | Lowest |
| $E$-way set associative | $C/(BE)$ | $\\log_2(C/(BE))$ | Any of $E$ ways in one set | Moderate | Moderate |
| Fully associative | 1 | 0 | Anywhere | None (capacity only) | Highest |

Tags take extra bits in every line, so associativity costs storage and a little hit-time delay (more comparators). That is the fundamental trade-off.

### 4. Performance

$$
\\text{AMAT} = t_{\\text{hit}} + \\text{miss rate} \\times \\text{miss penalty}.
$$

For two cache levels, the lower-level miss penalty can be folded in recursively:
$$
\\text{AMAT} = t_{L1} + m_{L1}\\bigl(t_{L2} + m_{L2} \\times P_{\\text{mem}}\\bigr).
$$
Miss rates multiply when a miss in L1 is also a miss in L2.

For a program that spends fraction $f$ of instructions on memory and stalls $M$ cycles per miss, CPI is:
$$
\\text{CPI} = \\text{CPI}_{\\text{base}} + f \\times \\text{miss rate} \\times M.
$$

### 5. Write policies

On a write hit, the cache must decide whether to update the lower level now:

| Policy | On write hit | Extra bit | Traffic | Strength |
|---|---|---|---|---|
| Write-through | Write cache and next level immediately | No | Every write goes down | Simple, lower level always fresh |
| Write-back | Write cache only | Dirty bit per line | Only on eviction | Less traffic, better for repeated writes |

On a write miss, the cache either fetches the block first (**write-allocate**, also called write-back typically) or writes straight to memory without loading it (**no-write-allocate**, common with write-through).

### 6. Virtual memory

Programs use **virtual addresses**; main memory and caches use **physical addresses**. The memory management unit (MMU) translates one to the other in fixed-size **pages** (for example 4 KiB). A virtual address splits into a virtual page number and a page offset; the offset passes through unchanged. The page table maps each virtual page number to a physical frame number, and a **TLB** (translation lookaside buffer) caches recent translations so most accesses avoid a memory lookup for the page table.

The cache normally sits behind translation, so it is indexed and tagged with physical addresses. The TLB and the cache are separate hash tables used in series: translate first (or look up L1 in parallel with the TLB if the design allows), then check for the data.`,

    concepts: [
      {
        title: "The latency gap, locality, and why the loop order matters",
        body: `Imagine a processor that computes one addition per nanosecond and a memory that answers in 100 nanoseconds. One memory access is worth a hundred additions. A program that walks a large array will therefore be limited almost entirely by memory unless the data it needs next is already nearby. The cache exists to make the common case fast.

Real programs are friendly to caches for two reasons:

- **Temporal locality:** a loop variable, the top of the stack, or a hot configuration value is read again and again. Keeping it in cache makes every later access a hit.
- **Spatial locality:** when you read \`a[i]\`, you usually read \`a[i+1]\` soon. The hardware fetches a whole block around \`a[i]\`, so \`a[i+1]\` arrives for free.

Whether those neighbours are useful depends on how the program walks memory. A C 2D array is stored row by row: \`a[0][0], a[0][1], ..., a[0][7], a[1][0], ...\`. A row-major loop reads exactly in address order. A column-major loop jumps 32 bytes (one row of 8 ints) every step, touching a new block each time and returning to old blocks after they have been evicted.

\`\`\`widget
{"kind":"locality","order":"row","blockBytes":16}
\`\`\`

**Try it.** Press **Run all** with the default **Row-major** order and **16 B** blocks. The 64 ints need only 16 misses: each block of 4 ints is fetched once and all 4 elements hit. Now switch to **Column-major** and run all. The miss count jumps to 64, because the 8 blocks a column needs do not fit in the 4-line cache, so every column refetches what the previous column evicted. Change the block size to **64 B** and compare. Row-major drops to 8 misses (one per row); column-major still misses on every access because an entire row is loaded for one int.

**The engineering lesson.** Performance is often a property of the access pattern, not the hardware alone. A cache simulator is a tool for reasoning about layouts: blocking a loop into tiles that fit in cache can turn a column traversal into a sequence of row traversals. This is called **loop tiling**, and the same idea powers high-performance matrix multiplication. In an exam, the question "how many misses for this loop?" is answered by mapping each array index to a block, then simulating a tiny LRU stack by hand.`,
      },
      {
        title: "A cache is a small hash table with tags",
        body: `The fastest way to understand cache mapping is to think of an array of buckets. Each bucket is a **set**. On each memory access, some bits of the block address select a bucket. If the requested block is in that bucket, it is a hit; otherwise we choose a victim in that bucket (an empty slot, or one we evict) and put the new block there. The bits that identify the block inside a bucket are the **tag**.

**Direct-mapped cache.** Each set has one slot. The index bits pick exactly one line, and the tag either matches or does not. This is cheap, but two hot blocks that map to the same index will keep evicting each other even when the rest of the cache is empty. That is a **conflict miss**.

**Set-associative cache.** Each set has $E$ slots. A block mapping to a set may occupy any of its $E$ ways, so $E$ blocks with the same index can coexist. Hardware compares the tag against all $E$ tags in parallel. Higher $E$ reduces conflicts, but costs more tag bits and comparators, and may lengthen hit time.

**Fully associative cache.** One set with all lines. Any block can go anywhere, so conflicts vanish. The price is comparing every tag in parallel, which scales poorly beyond small TLB-like structures.

\`\`\`widget
{"kind":"cache","cacheSize":64,"blockSize":16,"assoc":1,"policy":"LRU"}
\`\`\`

**Try it.** Start with the **Conflict demo** trace \`0x00 0x40 0x00 0x40 0x00 0x40\` on a 64 B direct-mapped cache with 16 B blocks. Addresses differ by 64, which is the whole cache size, so they map to the same index and thrash forever: every access is a miss. Now switch to **2-way** or **4-way** associativity. The two blocks can sit in different ways and nearly every access becomes a hit. The address bar shows the tag, index, and offset fields; notice that widening the index or block shrinks the other fields, because the bits must add up to the address width.

**The arithmetic drill.** A 32 KiB cache with 64 B blocks and 4-way associativity:

- blocks $= 32768 / 64 = 512$;
- sets $= 512 / 4 = 128$;
- offset $= \\log_2 64 = 6$ bits;
- index $= \\log_2 128 = 7$ bits;
- tag for a 32-bit address $= 32 - 7 - 6 = 19$ bits.

Physical capacity is **data** bytes only. The storage overhead is one tag (19 bits) plus valid and dirty bits per line, and any replacement bookkeeping. If a question asks for "total bits", add tag bits to data bits for every line.

**Write addresses carefully.** To split an address, write it in binary and read groups from the right. Offset bits are the lowest bits, index is next, tag is whatever remains on the left. The offset does not affect which block is chosen; it is added inside the block after the block is found.`,
      },
      {
        title: "Reading and writing: allocation and write policies",
        body: `Reads are the simple case: hit means read the data; miss means fetch the block, place it in the cache, then read the requested word. Writes introduce a consistency question, because the cache and the next level should not disagree about the value.

**Write-through.** Every write updates both the cache line and main memory. The lower level is always current, which simplifies coherence between devices and other cores. The cost is bandwidth: a loop that writes an array sends every store down the memory bus. A small **write buffer** holds pending writes so the processor can continue without waiting for each one to reach DRAM.

**Write-back.** Every write updates only the cache line and sets a **dirty** bit for that line. Main memory is updated only when the dirty line is evicted. The gain is large when a program writes the same location repeatedly or writes a full block that is soon replaced: many writes collapse into one memory transaction. The cost is one extra bit per line and the need to write back dirty victims.

\`\`\`widget
{"kind":"cache","cacheSize":64,"blockSize":16,"assoc":2,"policy":"LRU"}
\`\`\`

**Try it.** Run the **Looping set** trace \`0x00 0x10 0x20 0x30 0x00 0x10 0x20 0x30\`. The working set is four blocks and the cache has four lines, so every access hits after the first pass. Now reduce the capacity or shrink associativity and watch the same trace start missing. On GATE, a write question may ask for the number of memory writes under write-through versus write-back. Under write-through, count every store. Under write-back, count only the evictions of dirty blocks (plus the forced write-back when an evicted line was modified). Read-only blocks never generate a write-back.

**Write allocate and no-write allocate.** On a write miss, **write-allocate** loads the block into cache and then performs the write in cache. It expects the program to write more of the block soon (spatial locality for stores). **No-write-allocate** sends the write directly to memory without loading the block. If the cache is write-through, no-write-allocate is common because the write already has to go down. Most write-back caches use write-allocate.

**What a store changes in the cache state.** A store hit does not change the tag or the index; it marks the line dirty (write-back) or writes through (write-through). A store miss may evict a victim. If the victim is dirty under write-back, the victim must be written to memory before the new block is loaded. That eviction write is often the hidden detail in numerical questions.

**Coherence in one line.** Each core has its own L1 cache, so a value written by one core may sit dirty in its private cache while another core reads an old copy. Protocols such as MESI keep the caches consistent. They are why write-back needs a dirty bit and why hardware-level shared memory is more complex than a single cache.`,
      },
      {
        title: "Miss types and replacement policies",
        body: `Not all misses are equal. Calling a miss by its type tells you which design change can remove it.

| Type | Also called | Why it happens | How to reduce it |
|---|---|---|---|
| Compulsory | Cold | First access to a block, it cannot be in the cache yet | Prefetching, larger blocks (may bring neighbours early) |
| Capacity | — | The program's active working set exceeds the cache | Larger cache, or a better access order such as tiling |
| Conflict | Collision | Several hot blocks map to the same set and evict each other | Higher associativity or better placement |
| Coherence | (in multiprocessors) | Another core's write invalidates the line | Coherence protocol tuning |

The simulator classifies misses for you: it reruns the trace on a fully associative cache of the same capacity to tell capacity misses from conflict misses. If a miss is a hit in the fully associative run, the cache had room but misplaced the block, so it is a conflict miss.

**Replacement policies.** Fully associative and set-associative caches need a rule to choose a victim when a set is full.

- **LRU (least recently used):** evict the block whose last use is oldest. It captures temporal locality and normally performs well, but needs a timestamp or an ordering per set.
- **FIFO (first in, first out):** evict the oldest loaded block regardless of use. Simple, but can evict hot data if the oldest block is still the most used.
- **LFU (least frequently used):** evict the block with the fewest accesses. Needs counters and reacts slowly to changes in workload.
- **Random or pseudo-random:** cheap in hardware and robust against adversarial patterns; common in higher-level caches.
- **Belady's optimal (MIN):** evict the block that will be used farthest in the future. It is the theoretical minimum miss count but needs knowledge of the future, so it is a benchmark only.

**Belady's anomaly.** With FIFO, increasing the cache size can occasionally increase the number of misses for a particular reference string. LRU does not have this anomaly; it has the **stack property**: the contents of an $n$-line LRU cache are always a subset of the contents of an $(n+1)$-line LRU cache for the same trace. This is why an exam question can say "the hit rate cannot decrease when LRU capacity increases".

**Worked trace.** With 3 frames, LRU, and block references \`A B C A D B E A B C D E\`:

| Reference | Frames after | Result |
|---|---|---|
| A | A | miss |
| B | A B | miss |
| C | A B C | miss |
| A | B C A | hit |
| D | C A D | miss, evict B |
| B | A D B | miss, evict C |
| E | D B E | miss, evict A |
| A | B E A | miss, evict D |
| B | E A B | hit (B already present? verify stack) |

Check that last row carefully: after E the frames are D, B, E with recent order B? Let us list recency from oldest to newest: after A B C: [A,B,C]. Access A → [B,C,A]. Access D → evict B → [C,A,D]. Access B → evict C → [A,D,B]. Access E → evict A → [D,B,E]. Access A → evict D → [B,E,A]. Access B → hit, move B to newest → [E,A,B]. Access C → evict E → [A,B,C]. Access D → evict A → [B,C,D]. Access E → evict B → [C,D,E]. Misses: A,B,C,D,B,E,A,C,D,E = 10 of 12; hits on the first A and second B only. Seeing the stack order, not just the set, prevents losing track.`,
      },
      {
        title: "AMAT: turning hit rates into time",
        body: `Average memory access time combines hit time, miss rate and miss penalty:
$$
\\text{AMAT} = t_{\\text{hit}} + \\text{miss rate} \\times \\text{miss penalty}.
$$

A single cache with 1 ns hit time, 95% hit rate, and 100 ns miss penalty gives:
$$
\\text{AMAT} = 1 + 0.05 \\times 100 = 6 \\text{ ns}.
$$
Even with a 95% hit rate, misses dominate the average. That is why cache designers obsess over the last few percent of miss rate, and why a small change in miss rate can move performance more than a small change in hit time.

**Two levels.** When L1 misses, L2 is checked before main memory. The miss penalty seen by L1 includes the L2 hit time, and a fraction $m_2$ of L1 misses also miss in L2:
$$
\\text{AMAT} = t_{L1} + m_1\\bigl(t_{L2} + m_2 \\times P_{\\text{mem}}\\bigr).
$$
If $t_{L1} = 1$, $m_1 = 0.05$, $t_{L2} = 10$, $m_2 = 0.2$, and $P_{\\text{mem}} = 100$ ns, then AMAT $= 1 + 0.05 \\times (10 + 0.2 \\times 100) = 1 + 0.05 \\times 30 = 2.5$ ns. Notice that only $m_1 \\times m_2 = 1\\%$ of accesses reach main memory. That is the hierarchy in action.

\`\`\`widget
{"kind":"cache","cacheSize":64,"blockSize":16,"assoc":1,"policy":"LRU"}
\`\`\`

**Try it.** Run the **Capacity thrash** preset and watch the hit rate and AMAT in the stats strip. Then switch between LRU and FIFO on the same trace. The two policies differ only when the oldest block is still hot; the simulator makes that case visible in the hit/miss counts. Use the address chips to step back to an earlier access and see which replacement decision changed the rest of the run.

**CPI with stalls.** If a processor executes 1000 instructions, 30% of instructions are loads/stores, and the cache has a 4% miss rate with a 50-cycle miss penalty, the stall cycles per instruction are $0.3 \\times 0.04 \\times 50 = 0.6$. With a base CPI of 1, the actual CPI becomes 1.6: the cache is the difference between 1 and 1.6 cycles per instruction. Questions that give instructions per program, miss rate, and penalty are asking you to add the memory stall term to the base CPI.

**Why hit time itself is a design target.** Associativity lowers miss rate but adds comparators to the critical path of the hit. Larger blocks lower compulsory misses but increase transfer time on a miss and can pollute the cache. A cache is tuned for a workload, not for a single formula.`,
      },
      {
        title: "Virtual memory, page tables, and the TLB",
        body: `Virtual memory gives every process the illusion of a large private address space starting at zero. The hardware MMU translates each virtual address to a physical address using a **page table** held in memory. Pages are typically 4 KiB, so a 32-bit virtual address splits into a 20-bit virtual page number (VPN) and a 12-bit page offset. The offset is not translated: byte 37 inside a page stays byte 37 inside the frame.

**Translation in three cases:**

1. **TLB hit.** The TLB, a small fully associative cache of page table entries, holds the VPN-to-frame mapping. Translation costs about one cycle.
2. **TLB miss, valid page.** The hardware walks the page table in memory (or the OS loads it in software). The entry is placed in the TLB; the access retries.
3. **Page fault.** The valid bit is 0, so the page is not in memory. The OS takes a trap, loads the page from disk, updates the page table, and restarts the instruction. This is far slower than a cache miss.

\`\`\`widget
{"kind":"tlb"}
\`\`\`

**Try it.** Step through the scenarios. The virtual address is split into VPN and offset. A TLB hit leads directly to the physical frame; a TLB miss forces a page table lookup; an invalid entry produces a page fault. Then change the page size from 4 KiB to 16 KiB and watch the split move: the offset grows by 2 bits and the VPN shrinks by 2, so more addresses share a translation. The total number of bytes per page changes, and the cache index and tag are computed from the resulting **physical** address.

**Page table size.** A single-level page table for a 32-bit address space with 4 KiB pages has $2^{20}$ entries. If each entry is 4 bytes, the table is 4 MiB per process, which is why systems use multi-level page tables: the top level is small and lower levels exist only for used regions. A GATE question that asks "how many bits for the page offset, VPN, and each page table level?" is solved by splitting the VPN bits into equal groups and checking divisibility.

**TLB reach.** A TLB with 64 entries covering 4 KiB pages covers $64 \\times 4$ KiB $= 256$ KiB of memory. If the active working set exceeds that, TLB misses rise even if the cache does well. That is a separate capacity limit from cache size, and exam questions sometimes test whether you can tell the two apart.

**Effective access time with a TLB.** If a TLB hit takes $t_{TLB}$, a TLB miss costs an extra page-table walk of $w$ memory accesses, and the page fault rate is $p$ with fault service time $F$:
$$
\\text{EAT} = (1-p)\\bigl[t_{TLB} + (1-h_{TLB})\\,w\\,t_{\\text{mem}}\\bigr] + p \\cdot F.
$$
Most exam questions ignore page faults ($p = 0$) and ask for the first bracket. Read the wording carefully: a "TLB miss" is not a page fault, and a cache miss is not a page fault either. Keeping the three events separate prevents most arithmetic errors.

**Physical versus virtual caches.** Most L1 caches are physically addressed, because physical addresses are unique across processes and avoid synonym problems. The TLB lookup and the cache lookup can be overlapped when the cache index bits sit inside the untranslated page offset, which is why the page size is often at least as large as the cache index range. The TLB and cache are independent tables; both must be right for a memory access to be fast.`,
      },
      {
        title: "Memory interfacing: chips, banks, and address lines",
        body: `Memory interfacing is the arithmetic of connecting memory chips to a processor bus. A chip has a capacity in words and a word width in bits, plus address, data, and control pins. The question is usually: how many chips, how many address lines, and which lines go where?

**Capacity and addressing.** A chip labelled $1024 \\times 8$ holds 1024 words of 8 bits. It needs $\\log_2 1024 = 10$ address lines and has 8 data lines. To build a memory of $4096 \\times 16$:

- word count grows from 1024 to 4096: four times, so four chip banks are needed along the address dimension;
- word width grows from 8 to 16: two times, so two chips work in parallel along the data dimension;
- total chips $= 4 \\times 2 = 8$.

The two low address bits select which of the four banks (via a 2-to-4 decoder), and the remaining 10 address lines go to every chip. Each pair of chips supplies 16 data bits. The decoder is enabled only when the high-order address bits match the board's address range.

**Byte addressing versus word addressing.** If memory is byte-addressable and a word is 4 bytes, consecutive word addresses differ by 4. A memory of $2^{20}$ bytes needs 20 address lines; a 16-bit word address needs 18 lines to cover the same capacity. Read whether the system is byte-addressed or word-addressed before converting.

**Interleaving.** Memory is often built from multiple banks to hide access latency. In **low-order (cache-line) interleaving**, consecutive words live in different banks, so a block fetch can stream one word per bank in parallel after the first latency. In **high-order interleaving**, each bank holds a contiguous large region, so only one bank serves a given range; this simplifies expansion but gives no parallelism on a single stream. GATE numerical questions sometimes ask for the number of banks needed to supply a cache block in $k$ cycles, which is simply the block size in words divided by the words a bank can deliver per cycle.

**Alignment.** A 4-byte int at address 0 is aligned; at address 1 it crosses a word boundary. Many processors either forbid unaligned access or split it into two bus transactions. Struct padding is the compiler's way of keeping every field aligned. This is why \`sizeof(struct { char c; int x; })\` is typically 8, not 5: three padding bytes sit between the char and the int so that \`x\` starts at a multiple of 4.

**Endianness.** Little-endian stores the least significant byte at the lowest address; big-endian does the reverse. A 32-bit value \`0x11223344\` at address 100 appears as bytes \`44 33 22 11\` in little-endian memory. A question that gives a byte address and asks for the loaded word depends on endianness and alignment, so state both assumptions.`,
      },
      {
        title: "A reliable method for cache and memory exam questions",
        body: `Most lost marks in this topic are arithmetic slips, not conceptual gaps. Use the same order every time.

1. **Write the address width and units.** Is the address 32 bits? Is the cache size in KiB or KB? Convert everything to bytes and powers of two first. A 64 KiB cache is $2^{16}$ bytes; a 64 KB cache in decimal is $64000$ bytes. GATE almost always means powers of two, but the wording tells you.
2. **Compute blocks, then sets.** Blocks $= C/B$. Sets $= C/(B \\cdot E)$. Check that sets is a power of two; if not, re-read the associativity.
3. **Compute offset, index, tag bits.** For an $m$-bit address, offset $= \\log_2 B$, index $= \\log_2 S$, tag $= m - \\text{index} - \\text{offset}$. Add them back to confirm they equal $m$.
4. **Convert addresses to block numbers or binary.** For a trace, divide each byte address by $B$ to get the block address. Two addresses in the same block differ only in the low offset bits.
5. **Simulate LRU as a stack.** Keep the most recently used at the top. On a hit, move the block to the top. On a miss, put it on top and drop the bottom if the set is full. For direct-mapped caches, the set holds only one block, so keep only the current block per index.
6. **Count hits, misses, and the three miss types.** Compulsory: the block has never been seen. Conflict: it would fit in a fully associative cache of the same capacity but was evicted. Capacity: it would miss even with full associativity.
7. **Plug into AMAT or CPI.** Keep hit time, miss rate and penalty in consistent units (nanoseconds or cycles). If the cache has two levels, do the inner bracket first.
8. **For virtual memory, separate the four events.** TLB hit, TLB miss, cache hit, cache miss. Draw the address split before calculating.

**Trap checklist with the reason behind each:**

- **"Higher associativity always helps."** It reduces conflict misses but can increase hit time and tag storage. If hit time enters AMAT, a higher-associativity cache can be slower on hits.
- **"Bigger block always helps."** It lowers compulsory misses for streaming code but increases miss penalty and can waste bandwidth on random access.
- **"Miss rate halves when cache doubles."** Not a law; it depends on the working set. Only use numbers the question states.
- **"Write-through writes on a miss only."** It writes on every store, hit or miss. Write-back writes to memory only when a dirty block is evicted (or explicitly flushed).
- **"TLB miss means page fault."** No. A TLB miss is a translation-table lookup; a page fault is an invalid page that needs the disk. A TLB can miss on a valid page.
- **"Cache tag includes the offset."** No; the offset is not part of the tag. If the offset bits leak into the tag, every block looks different and the cache never hits.
- **"Capacity includes tags."** Usually capacity means data bytes. Read the question; if it asks for total SRAM bits, add tags and status bits per line.

**A quick self-test you can run anywhere.** Take an 8-bit address, a 16-byte cache with 4-byte blocks, and direct mapping. Blocks = 4, sets = 4, offset = 2 bits, index = 2 bits, tag = 4 bits. Addresses \`0x00\` and \`0x10\` map to the same set, and \`0x04\` is the next block in set 1. If you can produce this in under a minute, you can handle the arithmetic part of every GATE cache question.`,
      },
    ],

    worked: [
      {
        title: "Worked 1: address split and total bits for a set-associative cache",
        body: `A 32-bit byte-addressable machine has a 32 KiB 4-way set-associative cache with 64 B blocks. Find the offset, index, and tag bits, the number of sets, and the total data bits and tag bits if each line also has one valid bit.

**Blocks:** $32 \\text{ KiB} = 32768$ B; $32768 / 64 = 512$ blocks.
**Sets:** $512 / 4 = 128$ sets.
**Offset:** $\\log_2 64 = 6$ bits.
**Index:** $\\log_2 128 = 7$ bits.
**Tag:** $32 - 7 - 6 = 19$ bits.
**Data per line:** 64 B $= 512$ bits. Tag per line: 19 bits. Status: 1 valid bit (ignore dirty unless stated).
**Totals:** data $= 512 \\times 512 = 262144$ bits; tags $= 512 \\times 19 = 9728$ bits; valid $= 512$ bits. Total SRAM $= 262144 + 9728 + 512 = 272384$ bits (plus replacement state if any).

**Check.** Offset + index + tag $= 6 + 7 + 19 = 32$. Sets is a power of two, as it must be for index bits to be whole numbers. And $128 \\times 4 = 512$ lines, each 64 B, gives 32 KiB back. This unit-and-check habit catches almost every arithmetic slip.`,
      },
      {
        title: "Worked 2: AMAT for a two-level cache",
        body: `L1 has hit time 1 ns, miss rate 5%, and access time 1 ns when it hits. L2 has hit time 10 ns, local miss rate 20%, and main memory penalty 100 ns. Compute the overall AMAT and the percentage of accesses that go to main memory.

**Step 1 — L2's contribution to an L1 miss.** When L1 misses, the access spends 10 ns checking L2. With probability 0.2 it also misses L2 and pays 100 ns for main memory. So the average L1 miss penalty is
$$
10 + 0.2 \\times 100 = 30 \\text{ ns}.
$$

**Step 2 — plug into AMAT.**
$$
\\text{AMAT} = 1 + 0.05 \\times 30 = 1 + 1.5 = 2.5 \\text{ ns}.
$$

**Step 3 — global miss rates.** The fraction of all accesses that miss L1 is 5%. The fraction that miss both is $0.05 \\times 0.2 = 0.01 = 1\\%$. So only 1% of accesses reach main memory.

**Step 4 — sanity check.** Without any cache, every access would cost 100 ns (assuming memory access time); AMAT 2.5 ns is a 40× improvement. If L2's local miss rate were 0 (all L1 misses hit in L2), AMAT would be $1 + 0.05 \\times 10 = 1.5$ ns, showing how much the remaining 1% memory traffic costs.

**Answer:** AMAT $= 2.5$ ns; 1% of accesses reach main memory.`,
      },
      {
        title: "Worked 3: LRU misses on a trace and the stack property",
        body: `A fully associative cache has 3 frames and uses LRU. The block reference string is \`A B C A D B E A B C D E\`. Find the number of hits and misses. Then repeat with 4 frames and compare.

**3 frames, keeping the stack oldest → newest:**

| Step | Ref | Stack after | Result |
|---|---|---|---|
| 1 | A | A | miss |
| 2 | B | A B | miss |
| 3 | C | A B C | miss |
| 4 | A | B C A | hit |
| 5 | D | C A D | miss (evict B) |
| 6 | B | A D B | miss (evict C) |
| 7 | E | D B E | miss (evict A) |
| 8 | A | B E A | miss (evict D) |
| 9 | B | E A B | hit |
| 10 | C | A B C | miss (evict E) |
| 11 | D | B C D | miss (evict A) |
| 12 | E | C D E | miss (evict B) |

Hits: 2 (steps 4 and 9). Misses: 10. Hit rate $= 2/12 \\approx 16.7\\%$.

**4 frames, stack oldest → newest:**

| Step | Ref | Stack after | Result |
|---|---|---|---|
| 1 | A | A | miss |
| 2 | B | A B | miss |
| 3 | C | A B C | miss |
| 4 | A | B C A | hit |
| 5 | D | B C A D | miss |
| 6 | B | C A D B | hit |
| 7 | E | A D B E | miss (evict C) |
| 8 | A | D B E A | hit |
| 9 | B | D E A B | hit |
| 10 | C | E A B C | miss (evict D) |
| 11 | D | A B C D | miss (evict E) |
| 12 | E | B C D E | miss (evict A) |

Hits: steps 4, 6, 8 and 9 = 4 hits; misses = 8. The 3-frame run had 2 hits and 10 misses. Hits rose when capacity grew, and no previous hit turned into a miss. Under LRU the contents for every capacity are nested, which is the stack property; a FIFO cache can violate it.`,
      },
      {
        title: "Worked 4: write-back traffic for a store loop",
        body: `A cache has 64 B blocks, 4 KiB capacity, and write-back with write-allocate. A program writes each int of a 1 KiB array once, in order, using 4-byte ints. The array starts at a block boundary. Count the memory reads and writes caused by the stores, assuming the cache starts empty and only this array is accessed.

**Step 1 — blocks touched.** $1 \\text{ KiB} = 1024$ B; $1024 / 64 = 16$ blocks. Each int store is 4 bytes, and 16 stores fit in one 64 B block.

**Step 2 — read allocation.** The cache starts empty, so the first store to each block is a write miss. With write-allocate, each miss fetches the whole 64 B block from memory: 16 block reads.

**Step 3 — writes to memory.** All 16 stores into a block hit in cache after the first store and mark the block dirty. No block is evicted during the loop because 16 blocks exactly fill the 4 KiB cache. So during the loop, no write-back occurs. The dirty blocks are written to memory later when evicted by subsequent code: 16 block writes.

**Answer:** 16 block reads (1024 B) and 16 block writes (1024 B) eventually. If the cache were write-through, every one of the 256 int stores would go to memory as a write (1024 B of writes) plus the 16 block reads, and no dirty bits would be needed. The total bytes happen to match here because each block is written once; write-back wins when a block is written many times before eviction.`,
      },
      {
        title: "Worked 5: page table bits and TLB reach",
        body: `A 32-bit virtual address space uses 4 KiB pages and a two-level page table with 4-byte entries. Each page table fits in exactly one page. Find the number of bits in the page offset, the two VPN fields, and the total number of page table entries required at each level for a full address space.

**Offset:** $4 \\text{ KiB} = 2^{12}$ bytes, so 12 offset bits.

**VPN bits:** $32 - 12 = 20$ bits.

**Entries per table page:** one page is $2^{12}$ bytes and each entry is $2^2$ bytes, so a table page holds $2^{12} / 2^2 = 2^{10} = 1024$ entries. That requires 10 bits to index.

**Split the VPN:** 20 VPN bits divide into two fields of 10 bits each, one per level.

**Full-tree entry count:** the top level has $2^{10}$ entries. Each top-level entry can point to a second-level table with $2^{10}$ entries, so a completely populated two-level tree has $2^{10} + 2^{20}$ entries. Real systems do not populate it fully; only the top-level table and the second-level tables for used regions exist.

**TLB reach with 64 entries:** $64 \\times 4 \\text{ KiB} = 256$ KiB.

**Answer:** offset 12 bits; VPN 20 bits split as 10 + 10; 1024 entries at each level (up to $2^{20}$ leaf entries total); TLB reach 256 KiB. If the page size changed to 16 KiB, the offset would become 14 bits, the VPN 18 bits, and a page would hold $2^{12} = 4096$ entries, so each VPN half would be 9 bits.`,
      },
    ],

    exam: [
      {
        question: `Practice (1 mark). A 64 KiB direct-mapped cache has 32 B blocks. How many index bits does a 32-bit address need?`,
        answer: `Blocks $= 65536 / 32 = 2048$. In a direct-mapped cache, sets equal blocks, so there are 2048 sets. Index bits $= \\log_2 2048 = 11$. Offset bits $= \\log_2 32 = 5$. Tag bits $= 32 - 11 - 5 = 16$.

A common wrong answer is 16 (using tag bits) or $\\log_2 64 = 6$ (confusing KiB with blocks). Always divide capacity by block size first.`,
      },
      {
        question: `Practice (2 marks). A cache has hit time 2 cycles and miss penalty 40 cycles. The miss rate changes from 8% to 3% when the cache doubles in size, but hit time rises to 3 cycles because of extra multiplexing. Which cache is faster in AMAT?`,
        answer: `Original: $2 + 0.08 \\times 40 = 2 + 3.2 = 5.2$ cycles.
Larger cache: $3 + 0.03 \\times 40 = 3 + 1.2 = 4.2$ cycles.

The larger cache is faster (4.2 vs 5.2 cycles). The lesson: compare AMAT, not miss rate alone or hit time alone. Both terms matter, and the miss-rate reduction here outweighs the 1-cycle hit-time increase. If the miss penalty were smaller, the slower hit time could win the other way.`,
      },
      {
        question: `Practice (2 marks). For the reference string \`1 2 3 4 1 2 5 1 2 3 4 5\`, a 3-frame cache uses FIFO. Count the misses. Does the answer change if the cache uses LRU?`,
        answer: `FIFO with 3 frames, track frames oldest → newest:
- 1 miss: [1]
- 2 miss: [1,2]
- 3 miss: [1,2,3]
- 4 miss, evict 1: [2,3,4]
- 1 miss, evict 2: [3,4,1]
- 2 miss, evict 3: [4,1,2]
- 5 miss, evict 4: [1,2,5]
- 1 hit: [1,2,5] (FIFO order unchanged)
- 2 hit
- 3 miss, evict 1: [2,5,3]
- 4 miss, evict 2: [5,3,4]
- 5 hit

FIFO misses: 9 of 12.

LRU with 3 frames: 1,2,3 misses; 4 evicts 1; 1 evicts 2; 2 evicts 3; 5 evicts 4 → stack [1,2,5]; 1 hit; 2 hit; 3 miss evicts 5? Track recency: after 1,2,5 → [1,2,5]; access 1 → [2,5,1]; access 2 → [5,1,2]; access 3 miss evicts 5 → [1,2,3]; access 4 miss evicts 1 → [2,3,4]; access 5 miss evicts 2 → [3,4,5]. LRU misses = 10 (first 7 plus 3,4,5).

Different policies give different results (9 vs 10) on the same trace. Never mix up FIFO's insertion order with LRU's use order.`,
      },
      {
        question: `Practice (2 marks). Explain why a write-back cache needs a dirty bit, and calculate the memory traffic under write-back versus write-through for a program that performs 1000 stores to the same 64 B block, starting with the block not in cache. Assume 4-byte stores and a 64 B block.`,
        answer: `The dirty bit records that the cached copy is newer than main memory, so the block must be written back when evicted. Without it, the cache would not know whether a lower-level write is needed.

Write-through: the first store misses and brings the block in (one 64 B read); all 1000 stores write 4 bytes each to memory (4000 B of writes), because every store goes through to the lower level.

Write-back with write-allocate: the first store fetches the block (64 B read) and sets dirty. The remaining 999 stores hit and only mark the block dirty. When the block is eventually evicted, one 64 B write goes to memory. Total writes: 64 B instead of 4000 B.

Write-back massively reduces traffic for repeated writes to the same block, which is why most modern caches are write-back.`,
      },
      {
        question: `Practice (2 marks). A system uses a TLB with 90% hit rate, TLB access time 2 ns, memory access time 100 ns, and a page table walk of 2 memory accesses on a TLB miss. Ignore page faults. Find the effective memory access time for a memory reference.`,
        answer: `On a TLB hit: $2$ ns for the TLB + 100 ns to read the data = 102 ns.
On a TLB miss: $2$ ns for the TLB + $2 \\times 100$ ns for the two-level page table walk + 100 ns for the data = 302 ns.

Effective access time:
$$
0.9 \\times 102 + 0.1 \\times 302 = 91.8 + 30.2 = 122 \\text{ ns}.
$$

Note: some textbooks count only translation time separately and then add data access. Keep the definition consistent with the question: here each access includes translation plus data. State the formula you use when the wording is ambiguous.`,
      },
      {
        question: `Practice (1 mark). A cache has 256 blocks, 32 B per block, and is 8-way set associative. How many sets does it have?`,
        answer: `Sets $= 256 / 8 = 32$. Index bits would be $\\log_2 32 = 5$; offset bits $= 5$; tag bits for a 32-bit address $= 32 - 5 - 5 = 22$. A frequent error is dividing sets by block size again, which confuses blocks with bytes.`,
      },
      {
        question: `Practice (2 marks). A memory is built from $1024 \\times 8$ chips to provide $4096 \\times 16$ capacity. Find the number of chips and the number of address lines needed for the completed memory, assuming byte addressing is not relevant (each address selects one 16-bit word).`,
        answer: `Word count grows by $4096 / 1024 = 4$, so four banks are needed. Word width grows from 8 to 16 bits, so two chips operate in parallel per bank. Total chips $= 4 \\times 2 = 8$.

Each chip has 10 address lines (1024 words). The lowest 2 address bits of the complete memory select the bank through a 2-to-4 decoder, and the upper 10 bits go to all chips. Total address lines $= 12$, since $2^{12} = 4096$.`,
      },
    ],

    cheat: [
      "AMAT = hit time + miss rate × miss penalty; two levels: t₁ + m₁(t₂ + m₂·P).",
      "Blocks = C/B; sets = C/(B·E); offset = log₂B; index = log₂(sets); tag = m − index − offset.",
      "Direct mapped: conflicts highest, tag storage lowest. Fully associative: no conflict misses, tag storage highest.",
      "Miss types: compulsory (first touch), capacity (working set too big), conflict (mapping collision).",
      "LRU has the stack property; FIFO can show Belady's anomaly. Belady's optimal evicts the farthest future use.",
      "Write-through writes lower level every store; write-back writes only when a dirty line is evicted.",
      "Write-allocate fetches the block on a write miss; no-write-allocate sends the write down without loading.",
      "Write-back eviction traffic = 64 B per dirty line, not per store.",
      "TLB hit/miss and cache hit/miss are independent; a TLB miss is not a page fault.",
      "Virtual address = VPN + offset; offset passes unchanged; page table maps VPN → frame; EAT adds walk cost on TLB miss.",
      "Increasing block size helps spatial locality but raises miss penalty; higher associativity cuts conflicts but can raise hit time.",
      "Byte-addressable memory: word address × bytes per word = byte address; alignment pads structs.",
    ],

    recap: `The memory hierarchy exists because processor speed grew much faster than DRAM latency. Caches work because programs show temporal and spatial locality, and the hardware moves whole blocks to exploit them. An address is split into tag, index, and offset; the index chooses a set, the tag must match a stored tag, and the offset locates the byte inside the block. Direct-mapped caches are simple but suffer conflicts; set-associative caches reduce conflicts at the cost of tag storage and hit time.

Misses fall into compulsory, capacity, and conflict types, each with a different fix. Replacement policies decide which block loses when a set is full; LRU keeps the most recently used blocks and has the stack property, while FIFO is simpler but can show Belady's anomaly. Performance combines hit time, miss rate, and miss penalty into AMAT, and multi-level caches multiply miss rates so only a small fraction of accesses reach memory.

Writes force a policy choice: write-through keeps lower levels fresh at high bandwidth cost, while write-back keeps dirty bits and writes only on eviction. Virtual memory adds a second translation layer: pages map virtual to physical addresses, the TLB caches translations, and a page fault is a separate, much heavier event than a cache or TLB miss. Memory interfacing turns chip capacities into banks, decoders, and address lines, and alignment and endianness decide how words are laid out in bytes.`,

    diagram: {
      title: "Which arithmetic does the question need?",
      caption: "Match the question to the model before touching numbers.",
      mermaid: `flowchart TD
Q[Memory hierarchy question] --> A{What is given?}
A -->|Address and cache geometry| B[Split address]
B --> B1[Blocks = C/B]
B1 --> B2[Sets = C/(B·E)]
B2 --> B3[offset, index, tag bits]
A -->|Reference trace and policy| C[Simulate sets]
C --> C1[Count hits, misses, evictions]
C1 --> C2[Classify compulsory, capacity, conflict]
A -->|Hit rates and delays| D[Compute AMAT or CPI]
D --> D1{Two levels?}
D1 -->|Yes| D2[t1 + m1(t2 + m2·P)]
D1 -->|No| D3[t_hit + m·P]
A -->|Writes or dirty data| E[Pick policy]
E --> E1[Write-through vs write-back]
E --> E2[Write-allocate vs no-write-allocate]
A -->|Virtual address| F[Split VPN and offset]
F --> F1[TLB hit?]
F1 -->|No| F2[Table walk or page fault]
F1 -->|Yes| F3[Physical address → cache lookup]`,
    },
  },
};
