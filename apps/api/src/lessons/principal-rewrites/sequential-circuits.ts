import type { TopicLesson } from "../../topicLessons.js";

/**
 * Digital Logic — Sequential Circuits.
 * Built around one idea: memory plus a clock turns a circuit into a machine
 * with state. Timing, counters and FSMs are consequences of that idea.
 */
export const sequentialCircuitsRewrite: Record<string, TopicLesson> = {
  "gate-cs-digital-logic-sequential-circuits-flip-flops-registers-counters-fsms": {
    intro: `Every circuit so far has been a pure function: the output depends only on the inputs in front of it. A sequential circuit breaks that rule on purpose. Its output depends on the inputs **and on the past**, because it contains memory. That single change makes computers possible. A register holds a number across clock cycles, a counter remembers how many events have happened, and a finite state machine remembers which step of a protocol we are on.

Memory needs a feedback loop. Feed a gate's output back to its input and the circuit can hold a value after the input disappears. The basic storage element is the latch; the practical one is the edge-triggered flip-flop. From those come registers, shift registers, counters and state machines.

Two questions drive this whole chapter. **How does a circuit remember?** The answer is a bistable loop held stable by timing rules. **How fast can it run?** The answer comes from the setup and hold times around the clock edge, not from the number of gates alone. GATE CSE asks both: which state comes next, how many flip-flops are needed, what the maximum clock frequency is, and how a Moore machine differs from a Mealy one.`,

    prereq: `This chapter builds on combinational logic. If any row below feels slow, repair it first; every later formula depends on it.

| Skill | You must be able to | Quick repair |
|---|---|---|
| Boolean identities | Simplify $X + X'Y = X + Y$ and apply De Morgan | Write a two-row truth table when unsure |
| K-maps | Derive a next-state equation from a 2 or 3 variable table | Group 1s in powers of two; include don't-cares |
| Gates | Read a NAND-only or NOR-only circuit as an expression | A NAND is AND followed by NOT; a NOR is OR followed by NOT |
| Binary counting | Increment a 4-bit value and wrap around | $0111 + 1 = 1000$; $1111 + 1 = 0000$ with carry 1 |
| Two's complement | Read $1010$ as a signed 4-bit value | Weight the top bit $-8$: $-8 + 2 = -6$ |
| Timing units | Convert nanoseconds and megahertz | $T = 10$ ns gives $f = 1/T = 100$ MHz |
| State tables | Read a row as "current state + input → next state + output" | Trace one row at a time |
| Directed graphs | Follow arrows in a state diagram | A state is a circle; an arrow is a transition |

**Terms used throughout.** A **latch** is level-sensitive: while its enable is active, the output follows the input. A **flip-flop** is edge-triggered: it copies its input only at a clock edge. **Setup time** $t_{su}$ is how long data must be stable before the edge; **hold time** $t_h$ is how long it must stay stable after the edge. **Clock-to-Q delay** $t_{cq}$ is how long a flip-flop takes to present new data after the edge. **Propagation delay** $t_{pd}$ is the worst-case delay through combinational logic.`,

    foundations: `The chapter has three layers: storage, timing, and machines. Keep them separate in your head and the exam questions become predictable.

### 1. Storage elements

| Element | Trigger | Behaviour | Typical use |
|---|---|---|---|
| SR latch | Level of $S$ or $R$ | Set and reset; $S=R=1$ is forbidden for NOR latches | Basic bistable cell |
| D latch | Level of enable $EN$ | Transparent while $EN=1$; holds while $EN=0$ | Low-area temporary storage, time borrowing |
| D flip-flop | Rising or falling clock edge | Samples $D$ at the edge; output $Q$ updates after $t_{cq}$ | Registers, pipelines, state machines |
| JK flip-flop | Clock edge | $00$ hold, $01$ reset, $10$ set, $11$ toggle | Flexible next-state logic, counters |
| T flip-flop | Clock edge | Toggle when $T=1$, hold when $T=0$ | Counters, frequency division |

A latch is open for half a cycle; a flip-flop is open for an instant. That difference decides whether a design can borrow time through a clock phase or must fit every path inside one full period.

### 2. The timing contract

For two flip-flops connected through combinational logic, with clock period $T$ and no skew:

$$
T \\ge t_{cq} + t_{pd} + t_{su}.
$$

This is the **setup constraint**: the signal launched at one edge must travel through the slowest path and settle before the next edge's setup window begins. The smallest valid period is therefore $t_{cq} + t_{pd} + t_{su}$, and the maximum clock frequency is its reciprocal.

The **hold constraint** uses the **shortest** path. Data launched by the same clock edge must not reach the next flip-flop so quickly that it destroys the value being captured by that same edge:

$$
t_{ccq} + t_{cd} \\ge t_h.
$$

Here $t_{ccq}$ is the contamination (minimum) clock-to-Q delay and $t_{cd}$ is the contamination delay of the logic. With clock skew $s$ (destination clock later than source clock), the two constraints become:

- setup: $T + s \\ge t_{cq} + t_{pd} + t_{su}$;
- hold: $t_{ccq} + t_{cd} \\ge t_h + s$.

Positive skew helps setup and hurts hold. That asymmetry explains why hold violations cannot be fixed by lowering the clock frequency. This chapter uses the simple GATE convention of a single $t_{cq}$ and $t_{comb}$ unless minimum delays are stated, and states the skew sign explicitly.

### 3. Machines

A **finite state machine** (FSM) is a circuit with a finite set of states, a transition rule, and outputs. Two flavours matter:

| Feature | Moore machine | Mealy machine |
|---|---|---|
| Output depends on | Current state only | Current state and current input |
| Output timing | Changes only on clock edges, aligned with state | Can change immediately when input changes |
| State count for the same job | Usually one more | Often fewer |
| Output glitches | Rare, since outputs are registered functions of state | Possible if inputs glitch between edges |

**Design procedure:**

1. Identify inputs and outputs.
2. Draw the state diagram, starting from reset.
3. Write the state transition table (and output table for Moore).
4. Choose a binary encoding and rewrite the table in bits.
5. Choose flip-flops and derive their input equations.
6. Simplify with K-maps.
7. Draw the circuit and check unused states.

The first two steps are thinking; the next five are mechanical. Most exam errors happen in step 2: missing an overlap transition or inventing a state that adds no memory.

### 4. The formulas GATE expects you to know instantly

| Question | Answer |
|---|---|
| States needed to count modulo $N$ | $N$ states, so $\\lceil \\log_2 N \\rceil$ flip-flops |
| Outputs of an $n$-bit counter | $n$ bits in binary; frequency divided by $2^n$ at the last bit |
| Ripple counter delay | $n \\cdot t_{ff}$ for $n$ bits, where $t_{ff}$ is one flip-flop delay |
| Synchronous counter delay | $t_{cq} + t_{pd}(\\text{carry chain}) + t_{su}$ |
| Number of states in a sequence detector | One state per distinct matched prefix, plus the reset state |
| Johnson (twisted ring) counter | $2n$ states for $n$ flip-flops |
| Ring counter | $n$ states for $n$ flip-flops |`,

    concepts: [
      {
        title: "Memory starts with feedback: latches",
        body: `A plain wire forgets instantly. To remember, feed a gate's output back to its input. Cross-couple two NOR gates: the output of the first drives an input of the second, and the output of the second drives an input of the first. The loop has two stable resting points: $Q = 1$ (set) and $Q = 0$ (reset). Set and reset inputs tip the loop from one resting point to the other, and when both inputs return to 0 the loop stays where it is. That is a 1-bit memory.

The **D latch** is simpler. Put a data input $D$ and an enable $EN$ into a gated latch: while $EN = 1$, $Q$ follows $D$; while $EN = 0$, $Q$ holds the last value. Think of a transparent window that opens while $EN$ is high and closes when $EN$ falls. The value captured is the value of $D$ at the moment the window closes.

\`\`\`widget
{"kind":"fftiming","mode":"latch"}
\`\`\`

**Try it.** With the device set to **D latch**, move $D$'s transition around while the clock is high. While the clock is 1, $Q$ tracks $D$ and changes as soon as $D$ changes. Then drag $D$'s transition into the narrow band around the falling clock edge. The latch closes while $D$ is moving, inside its setup/hold aperture, so $Q$ becomes uncertain. When the window closes cleanly with a stable $D$, $Q$ holds that value until the next high phase.

**Why latches are not the default in synchronous design.** A latch is transparent for a whole clock phase. Any signal that changes during that phase passes straight through, so combinational paths can chain across several latches in one cycle. That makes timing analysis harder and creates race conditions when the clock is slow or skewed. A design with two-phase latches can still work (it is called time borrowing), but correct design requires careful non-overlapping clocks. Modern CPUs mostly use edge-triggered flip-flops, with latches reserved for special cases such as high-speed pipeline stages and register files.

**The SR race condition.** With a NOR latch, $S = R = 1$ forces both outputs to 0. If both inputs fall together, the loop breaks symmetry in an unpredictable way and the final state depends on tiny delay differences. A JK flip-flop is an SR cell whose toggling behaviour is disciplined by the clock; with a level-triggered clock and $J = K = 1$, the output can race around the loop repeatedly while the clock is high. That is why edge triggering exists.`,
      },
      {
        title: "Flip-flops and the capture aperture",
        body: `An **edge-triggered D flip-flop** ignores its input between edges and takes a snapshot only at the active clock edge. On a rising-edge flip-flop, the value of $D$ just before the rising edge is captured and appears at $Q$ after the clock-to-Q delay $t_{cq}$. This makes the behaviour predictable: the whole system works in discrete steps, one step per active edge.

\`\`\`widget
{"kind":"fftiming","mode":"ff","edge":"rise","period":4}
\`\`\`

**Try it.** The shaded bands around the rising edge mark the setup window before the edge and the hold window after it. Move $D$ outside the bands and $Q$ updates cleanly at each rising edge. Move $D$ inside a band and the output shows a hatched uncertainty region. That region is **metastability**: the internal latch of the flip-flop is neither a clean 0 nor a clean 1, and it resolves to one of them after an unpredictable delay.

**The two timing requirements:**

- **Setup time $t_{su}$:** $D$ must be stable for at least $t_{su}$ before the active edge. If $D$ changes too close to the edge, the flip-flop may capture the old value, the new value, or linger in between.
- **Hold time $t_h$:** $D$ must stay stable for at least $t_h$ after the active edge. Changing $D$ too soon after the edge can corrupt the value that is just being captured.

Notice that the aperture sits around *this* edge. Changing the clock period moves the *next* edge, not this window. That is why setup violations improve when you slow the clock, while hold violations do not.

**Master-slave intuition.** Internally, an edge-triggered flip-flop is often two latches in series with opposite clock phases. The master latch samples while the clock is low; the slave copies the master while the clock is high, and the master stops sampling. The edge is the moment when the transfer between them is cut off, so only one value crosses. You rarely need the schematic on the exam, but the model explains edge triggering: the input is isolated from the output between edges.

**Flip-flop types and their characteristic equations** (next state $Q^+$):

| Type | Excitation or behaviour | Next state |
|---|---|---|
| D | $Q^+ = D$ | Trivial: sample the input |
| T | Toggle when $T = 1$ | $Q^+ = T \\oplus Q$ |
| JK | Hold, reset, set, toggle | $Q^+ = JQ' + K'Q$ |
| SR | Set, reset; $S = R = 1$ forbidden | $Q^+ = S + R'Q$ |

D flip-flops are standard in FPGAs and ASICs because their next-state logic is just the next-state function. JK and T flip-flops show up in GATE questions because they turn state tables into compact excitation equations. For a JK flip-flop, the excitation table is the inverse question: given the required transition $Q \\to Q^+$, what $J$ and $K$ achieve it?

| $Q \\to Q^+$ | $J$ | $K$ |
|---|---|---|
| $0 \\to 0$ | 0 | X |
| $0 \\to 1$ | 1 | X |
| $1 \\to 0$ | X | 1 |
| $1 \\to 1$ | X | 0 |

The X marks "don't care", which is why JK designs often simplify to fewer gates than D designs.`,
      },
      {
        title: "The timing budget sets the clock rate",
        body: `A synchronous system is a chain of registers separated by combinational logic blocks. In one clock period, data must leave the launching register, cross the logic, and arrive early enough to be captured by the next register. The whole art of clock-speed analysis is accounting for that budget.

Let the **launch path** take $t_{cq}$ to produce data and $t_{pd}$ through the combinational logic. The **capture register** needs the data stable for $t_{su}$ before the next active edge. If the clock period is $T$, the data arrives $t_{cq} + t_{pd}$ after launch and must settle by $T - t_{su}$:

$$
t_{cq} + t_{pd} \\le T - t_{su} \\quad\\Longrightarrow\\quad T \\ge t_{cq} + t_{pd} + t_{su}.
$$

\`\`\`widget
{"kind":"clockbudget","preset":"balanced"}
\`\`\`

**Try it.** Start with **Balanced**: setup slack is positive and the circuit can run at about 192 MHz. Then choose **Combinational too slow** and watch setup slack go negative. Increasing the clock period T fixes it; shortening $t_{comb}$ fixes it at the same frequency. Now choose **Hold fails**: setup is still comfortable, but the hold bar is short. No value of T fixes hold, because hold compares two delays in the same cycle. Only adding delay to the short path or reducing skew helps.

**Worked numbers.** Suppose $t_{cq} = 0.8$ ns, $t_{comb} = 4.0$ ns, $t_{su} = 0.6$ ns, $t_h = 0.3$ ns and the destination clock arrives $s = 0.2$ ns late. Then:

- Setup need: $0.8 + 4.0 + 0.6 = 5.4$ ns. Setup available: $T + 0.2$. With $T = 6$ ns, available is 6.2 ns, so setup slack is $+0.8$ ns.
- Minimum safe period: $5.4 - 0.2 = 5.2$ ns, so the maximum frequency is $1/5.2 \\approx 192$ MHz.
- Hold margin, using the same nominal delays as a simple exam model: $t_{cq} + t_{comb} - t_h - s = 0.8 + 4.0 - 0.3 - 0.2 = 4.3$ ns. Comfortable. In a real design the minimum combinational delay $t_{cd}$ may be much smaller than $t_{pd}$, and that is where hold failures appear: a fast path between two nearby registers.

**The three levers for a faster clock:**

1. **Shorten the critical path.** Restructure logic, balance trees, or retime registers. Pipelining adds registers to split a long path into shorter stages; throughput rises even though latency stays similar.
2. **Reduce $t_{cq}$ and $t_{su}$.** Choose faster flip-flops. This is a cell-library decision, not a logic decision.
3. **Control skew or use useful skew.** Making the capture clock slightly later adds setup margin but eats hold margin. Static timing analysis checks both corners: slow corner for setup, fast corner for hold.

**Why hold is checked at the fastest corner.** Setup fails when transistors are slow and delay is large; hold fails when transistors are fast and delay is small. A chip must work across voltage and temperature, so both extremes matter. A GATE question that mentions "minimum delay" is signalling a hold check; one that mentions "maximum delay" is signalling a setup check.

**Metastability as a reliability issue.** When a signal crosses from an unrelated clock domain, it can arrive inside the aperture. Two flip-flops in series give the first one a full extra cycle to resolve, which reduces the failure probability exponentially. That is a **synchronizer**. It is why asynchronous inputs are never fed directly into combinational logic that drives a state machine.`,
      },
      {
        title: "Registers and shift registers",
        body: `An $n$-bit **register** is simply $n$ flip-flops that share a clock. On each active edge, all bits capture their inputs together, so the register stores an $n$-bit word. Adding a **load enable** gives a choice: when enable is 1, the register takes the new word; when enable is 0, it recirculates its current output back into the flip-flops.

Registers are the pieces that make a datapath step. A pipeline register holds intermediate results between stages. A program counter is a register with an incrementer. A register file is an array of registers with read and write ports.

A **shift register** moves bits one position per clock. A serial-in, serial-out (SISO) shift register delays a bit stream by $n$ cycles. A serial-in, parallel-out (SIPO) register collects a stream and presents it as a word, which is how a UART receives bytes. A parallel-in, serial-out (PISO) register sends a word bit by bit, which is how a UART transmits bytes. The universal shift register combines all four modes with two control bits and a 1-bit shift left/right.

**Reading a shift register question.** Write the register as a row of boxes and cross off time steps. If the question gives an initial value and a left/right shift with a serial input, the new value is the old value shifted by one position with the new bit entering at one end and the outgoing bit falling off the other. For a **rotate** or circular shift, nothing falls off; the outgoing bit returns at the other end.

**Worked mini-trace.** An 8-bit register holds \`10010110\`. Apply a left shift with serial input 1: the old bits move left, the leftmost 1 falls out, and the new 1 enters on the right, giving \`00101101\`. A rotate-left would instead wrap the fallen 1 to the right, giving \`00101101\` as well, because the shifted-out bit happens to be 1; with \`01000000\`, rotate-left gives \`10000000\` while shift-left with input 0 gives \`10000000\` too. Choose the example so the difference shows: \`01000000\` rotated left is \`10000000\`; shifted left with serial input 1 is \`10000001\`. State clearly which one the question asks.

**Why designers care.** Shift registers turn time into space: one wire can carry a whole word over time, and a chain of flip-flops remembers the recent history of a signal. A **linear feedback shift register** (LFSR) feeds an XOR of selected taps back into the input and produces pseudo-random bit sequences with a period of $2^n - 1$ for a good tap choice. LFSRs are used in CRC generation, built-in self-test, and scrambling. **Scan chains** chain every flip-flop in a chip into one huge shift register so testers can load and read any internal state.`,
      },
      {
        title: "Counters: ripple, synchronous, and never locked up",
        body: `A **counter** is a register plus next-state logic that visits a repeating sequence of states. The binary up-counter is the base case: $Q^+ = Q + 1 \\bmod 2^n$. With T flip-flops, each bit toggles when all lower bits are 1.

**Ripple (asynchronous) counters** chain flip-flops: the output of each stage clocks the next. The first flip-flop toggles on every clock; the next toggles when the first falls from 1 to 0; and so on. For an $n$-bit ripple counter, the last stage changes after approximately $n$ flip-flop delays, so it is slow but uses almost no logic. It is also prone to **glitches** during the transition: intermediate values appear while carries ripple through the chain. A 3-bit counter going from \`011\` to \`100\` can briefly show \`010\`, \`000\`, or \`110\` depending on the path delays.

**Synchronous counters** clock every flip-flop from the same clock and compute the carry in combinational logic, so all bits change together after one $t_{cq}$ plus logic delay. They are faster and glitch-free at the output, at the cost of carry logic. The critical path grows with the carry chain; lookahead or parallel-prefix carry logic shortens it.

**Modulo-$N$ counters.** To count modulo $N$ (states $0, 1, \\dots, N-1$), use $k = \\lceil \\log_2 N \\rceil$ flip-flops. If $N$ is not a power of two, there are unused states. Two ways to build the wrap:

1. **Truncate with a decode.** Detect state $N - 1$ and reset on the next clock, or decode state $N$ and use it as a synchronous clear condition. For example, a mod-10 decade counter with 4 flip-flops clears when the count reaches 10 (\`1010\`).
2. **Design the state machine explicitly.** Map the unused states to a safe next state, usually 0, so the counter recovers if a power glitch lands it there.

**Unused states can lock up a design.** A mod-6 counter using 3 flip-flops has states 0..5 and unused states 6 (\`110\`) and 7 (\`111\`). If the next-state logic sends \`110\` to \`111\` and \`111\` back to \`110\`, the counter never returns to the counting cycle. Good design makes every unused state transition into the valid cycle, either on the next clock or with an asynchronous reset. Exam questions often show a state diagram and ask whether the counter is self-starting; check where the unused states go.

\`\`\`widget
{"kind":"fsm","machine":"mod3"}
\`\`\`

**Try it.** The **Mod-3 counter** widget shows a 2-bit counter that stores only 3 states. The unused code \`11\` must be steered back to 0; otherwise a disturbance can trap the machine. Step the tick button and watch the state cycle 0 → 1 → 2 → 0.

**Ring and Johnson counters.** A **ring counter** circulates a single 1 through $n$ flip-flops, giving $n$ states. It needs no decoding logic because each state is one-hot, but it wastes flip-flops. A **Johnson counter** (twisted ring) feeds the inverted output of the last stage back to the first, giving $2n$ states with $n$ flip-flops. It is a nice way to get more states than a ring with simple logic, at the cost of a non-binary state encoding.

**Frequency division.** Each bit of a binary counter divides the input clock frequency by 2 relative to the previous bit. The $k$-th bit has frequency $f/2^k$. A counter is also a simple timer: count clock ticks until a target value, then raise a flag.`,
      },
      {
        title: "Finite state machines: memory of history",
        body: `A **finite state machine** separates what the circuit remembers from what it computes. The state encodes the relevant part of the past; the inputs update it; the outputs depend on the state (Moore) or on the state and the input (Mealy).

Think of a sequence detector for the pattern \`1011\`. At any moment the machine only needs to remember the longest suffix of the input so far that is a prefix of the pattern:

- nothing matched: state \`S0\`;
- suffix \`1\`: state \`S1\`;
- suffix \`10\`: state \`S2\`;
- suffix \`101\`: state \`S3\`;
- full match \`1011\`: state \`S4\`, where the output is 1.

\`\`\`widget
{"kind":"fsm","machine":"detector"}
\`\`\`

**Try it.** Feed the sequence \`1 0 1 1\`. The state moves S0 → S1 → S2 → S3 → S4 and the output lights. Now feed an extra \`1\`: the machine goes to S1, not back to S0, because the trailing 1 is already the start of a new match. Then switch to the **Even-parity checker** and feed bits: the state simply toggles on every 1. For a final check, press **Mod-3 counter** and tick it.

**Why the overlap transitions matter.** After seeing \`1011\`, a new \`0\` must go to S2 (\`10\`), because the last two bits are \`10\` and that is a prefix. A new \`1\` goes to S1 (\`1\`), because the last bit is \`1\`. Getting these transitions wrong is the most common sequence-detector error. The safe way to draw any sequence detector is to write, for every state and symbol, the resulting string and then keep its longest suffix that is a prefix of the pattern.

**Moore versus Mealy in the detector.** In the Moore design above, the output is 1 only while the machine sits in S4, so the output appears after the clock edge that enters S4. A Mealy design can give output 1 on the transition S3 → S4 in the same cycle the final bit arrives. Mealy uses one fewer state (no S4 needed) but the output can glitch if the input changes between edges. On the exam, check whether the output is written inside the state circle (Moore) or on the transition arrow (Mealy) before answering timing questions.

**State tables.** The state table is the machine in tabular form. For each current state and input symbol, it gives the next state and the output. To build a circuit:

1. Assign binary codes to the states. With $s$ states you need $\\lceil \\log_2 s \\rceil$ flip-flops.
2. Replace state names by codes in the table.
3. For each flip-flop, derive its next-state equation from the columns.
4. Choose a flip-flop type and convert next-state values into excitation inputs.
5. Simplify each input equation with a K-map, using unused state codes as don't-cares.
6. Check that unused states return to the reset state.

**State equivalence and reduction.** Two states are equivalent when, for every possible input sequence, they produce the same output sequence and end in equivalent states. They can be merged without changing the external behaviour. This may reduce the number of flip-flops if it drops the state count below a power of two. A classic example is a machine with two states that both output 0 and both go to the same next state for every input; those states are twins and can be merged. Beware: states with the same output are not necessarily equivalent; their next states must also match recursively.`,
      },
      {
        title: "Designing an FSM from a sentence: overlapping 101 detector",
        body: `Design a Moore machine that outputs 1 whenever the pattern \`101\` has just occurred in the input stream, allowing overlaps.

**Step 1 — choose the memory.** The machine must remember the longest suffix of the input that is a prefix of \`101\`. The prefixes are empty, \`1\`, \`10\`, and the full pattern \`101\`. So four states suffice:

| State | Meaning | Output |
|---|---|---|
| S0 (\`00\`) | no useful suffix | 0 |
| S1 (\`01\`) | suffix \`1\` | 0 |
| S2 (\`10\`) | suffix \`10\` | 0 |
| S3 (\`11\`) | suffix \`101\` detected | 1 |

**Step 2 — transitions.** For each state and input, write the resulting string and keep its longest suffix that is a prefix.

| Current | Input 0 | Input 1 |
|---|---|---|
| S0 | S0 (\`0\` ends in nothing) | S1 (\`1\`) |
| S1 | S2 (\`10\`) | S1 (\`11\` ends in \`1\`) |
| S2 | S0 (\`100\` ends in nothing) | S3 (\`101\`) |
| S3 | S2 (\`1010\` ends in \`10\`) | S1 (\`1011\` ends in \`1\`) |

**Step 3 — encode and derive equations.** With state bits $(a, b)$ and flip-flop inputs $D_a, D_b$:

- $D_b = x$: check every row. Input 1 always goes to a state whose low bit is 1 (S1 or S3); input 0 always goes to a state whose low bit is 0 (S0 or S2).
- $D_a = a x + b x'$: check the rows. S2 (\`10\`) on 1 → S3 (11) uses $a x$; S3 (\`11\`) on 0 → S2 (10) uses $a x'$; S1 (\`01\`) on 0 → S2 (10) uses $b x'$. All four S0 rows give 0.
- Output $y = a b$: only S3 has both bits 1.

**Step 4 — check the circuit.** Two D flip-flops, one AND gate, one XOR-ish term. No unused states exist because four states fill two bits completely.

\`\`\`widget
{"kind":"fsm","machine":"detector"}
\`\`\`

**Try it.** The widget's detector is the four-bit \`1011\` pattern, a close cousin with five states. Feed \`10111011\` and watch how the machine reuses suffixes. The design reasoning is identical; only the prefix table is longer.

**How to handle "no overlap" instead.** For a non-overlapping detector of \`101\`, the accepting state returns to S0 on every next input, because the matched pattern is consumed. On the input \`10101\`, the overlapping machine detects the pattern twice (bits 1–3 and bits 3–5), while the non-overlapping machine detects it once. Check the wording of the question before choosing transitions.

**Step 5 — if the question says Mealy.** For \`101\`, the Mealy machine needs only states S0, S1, S2. From S2, an input 1 produces output 1 and goes to S1 (the final \`1\` can start the next match). That saves one flip-flop and produces the output one cycle earlier, with the usual Mealy caution about input glitches.`,
      },
      {
        title: "Exam method: solve any sequential question in five minutes",
        body: `Sequential questions look varied but reuse the same small set of steps. Run this routine.

**1. Find what is stored.** Count the flip-flops. A circuit with $k$ flip-flops has at most $2^k$ states. If the question gives a state diagram, count the circles; if it gives a counter, compute $\\lceil \\log_2 N \\rceil$ for modulo $N$.

**2. Separate timing from logic.** If the question gives delays, write the two inequalities before anything else:
- setup: $T \\ge t_{cq} + t_{comb} + t_{su}$ (adjust skew sign as stated);
- hold: $t_{ccq} + t_{cd} \\ge t_h$ (adjust skew).
Then decide whether the question asks for maximum frequency, minimum period, or whether a violation occurs. A hold violation cannot be fixed by changing $T$.

**3. Trace one clock at a time.** For waveform questions, mark the active edges first. Then for each edge, read the value of $D$ (or $J, K, T$) just before the edge and write the new $Q$ after the edge. Do not let changes between edges confuse you: an edge-triggered flip-flop ignores them.

**4. For FSMs, write the prefix table.** Never guess transitions. Write the state's meaning (the suffix it remembers), append the input bit, and trim to the longest prefix of the target.

**5. For counters, check the wrap and the unused states.** Identify the terminal count, the reset condition, and where the unused states go. Answer "self-starting" only if every unused state reaches the main cycle.

**Common traps and their fixes:**

- **Latch versus flip-flop:** a latch is transparent for a level; a flip-flop samples at an edge. A waveform output that follows $D$ while the clock is high belongs to a latch.
- **Active edge:** read the clock symbol in the diagram; a bubble means falling edge. For a falling-edge flip-flop, a $D$ change just before the falling edge is a setup event, just after it is a hold event.
- **Ripple counter delay:** ripple counters add one flip-flop delay per bit; synchronous counters do not. A question asking for the maximum frequency of an $n$-bit ripple counter usually expects division by the accumulated delay $n \\cdot t_{ff}$.
- **Moore output timing:** a Moore output changes after the state changes, so it responds to the input one clock later than a Mealy output would.
- **State reduction:** merging two states requires identical outputs and identical next states for every input, not just identical outputs.
- **Modulo counting:** a mod-$N$ counter has $N$ states, not $2^k$. For mod-5, three flip-flops with three unused codes must be handled.

**A sanity test for every answer.** Ask: does the result respect $2^k$ states, does the frequency respect the reciprocal of the critical path, and does the state sequence make sense for the input string? If one fails, re-check that step first.`,
      },
    ],

    worked: [
      {
        title: "Worked 1: trace a D latch and a D flip-flop on the same input",
        body: `The clock has period 8 ns with rising edges at 4, 12, 20 ns and falling edges at 0, 8, 16, 24 ns. $D$ changes from 0 to 1 at $t = 2$ ns and back to 0 at $t = 10$ ns.

**D latch (transparent high).** While the clock is high (4–8 ns and 12–16 ns), $Q$ follows $D$.
- At $t=2$, clock is low: the latch is closed, so $Q$ keeps its old value 0.
- At $t=4$, clock rises: the window opens and $Q$ becomes 1.
- At $t=8$, clock falls: the window closes and the latch holds 1.
- At $t=10$, $D$ returns to 0 while the clock is low: $Q$ stays 1.
- At $t=12$, the clock rises again: $Q$ follows $D$ and drops to 0.

**D flip-flop (rising edge).** $Q$ samples $D$ only at $t = 4, 12, 20$.
- At $t=4$, $D = 1$, so $Q$ becomes 1 shortly after 4 ns.
- At $t=10$, $D$ changes to 0 between edges: ignored.
- At $t=12$, $D = 0$, so $Q$ becomes 0.

**Comparison.** Both end at 0, but for different reasons: the latch reacts whenever the window is open; the flip-flop ignores $D$ for the whole cycle and only cares at the instant of the edge. The timing lab shows exactly this difference.`,
      },
      {
        title: "Worked 2: maximum frequency and a hold check",
        body: `A synchronous path has $t_{cq} = 1.0$ ns, $t_{comb} = 6.5$ ns, $t_{su} = 1.0$ ns, $t_h = 0.4$ ns, minimum contamination delays $t_{ccq} = 0.6$ ns and $t_{cd} = 0.5$ ns. Destination clock skew is $s = 0.5$ ns late.

**Setup.** Need $1.0 + 6.5 + 1.0 = 8.5$ ns. Available is $T + 0.5$. The condition is $T + 0.5 \\ge 8.5$, so $T \\ge 8.0$ ns. Maximum clock frequency $= 1/8.0$ ns $= 125$ MHz. If the clock actually runs at 100 MHz ($T = 10$ ns), setup slack is $10.5 - 8.5 = 2.0$ ns.

**Hold.** Shortest launch path: $t_{ccq} + t_{cd} = 0.6 + 0.5 = 1.1$ ns. Required hold window at the destination: $t_h + s = 0.4 + 0.5 = 0.9$ ns. Margin $= 1.1 - 0.9 = 0.2$ ns, so hold is met.

**What if skew increases to 0.8 ns?** Setup gets easier ($T \\ge 7.7$ ns, 130 MHz), but hold margin becomes $1.1 - 1.2 = -0.1$ ns: a hold violation. No clock frequency fixes it; the short path must be slowed (add buffers) or the skew reduced.

**Exam tip.** State the sign convention whenever skew appears: "skew 0.5 ns, destination later" means setup available is $T + 0.5$ and hold requirement is $t_h + 0.5$. If the question defines skew the other way, flip both signs.`,
      },
      {
        title: "Worked 3: design a modulo-6 synchronous counter with a self-starting check",
        body: `Design a counter that cycles 0, 1, 2, 3, 4, 5 and returns to 0. Use T flip-flops.

**States and flip-flops.** Six states need $\\lceil \\log_2 6 \\rceil = 3$ flip-flops. States 0..5 are used; 6 (\`110\`) and 7 (\`111\`) are unused.

**Next-state table with don't-cares.** Let the unused states be don't-cares for now:

| Current | Next |
|---|---|
| 000 | 001 |
| 001 | 010 |
| 010 | 011 |
| 011 | 100 |
| 100 | 101 |
| 101 | 000 |
| 110, 111 | X |

**T flip-flop excitation.** $T = Q \\oplus Q^+$: toggle exactly when the bit changes.

| State | $T_2$ | $T_1$ | $T_0$ |
|---|---|---|---|
| 000 | 0 | 0 | 1 |
| 001 | 0 | 1 | 1 |
| 010 | 0 | 0 | 1 |
| 011 | 1 | 1 | 1 |
| 100 | 0 | 0 | 1 |
| 101 | 1 | 0 | 1 |

**Read the columns.** $T_0 = 1$ in every row, so the lowest bit toggles on every clock. $T_2 = 1$ in states \`011\` and \`101\`; placing the don't-care \`111\` with them gives $T_2 = Q_0(Q_1 + Q_2)$. $T_1 = 1$ in states \`001\` and \`011\`, and $0$ in state \`101\`; no unused state is needed, so $T_1 = Q_0 Q_2'$.

**Unused states.** Substitute states 6 and 7 into those equations:
- For \`110\`: $T_2 = 0$, $T_1 = 0$, $T_0 = 1$, so next $= 110 \\oplus 001 = 111$.
- For \`111\`: $T_2 = 1$, $T_1 = 0$, $T_0 = 1$, so next $= 111 \\oplus 101 = 010$, which is state 2 in the main cycle.

**Answer.** $T_2 = Q_0(Q_1 + Q_2)$, $T_1 = Q_0 Q_2'$, $T_0 = 1$. State \`110\` moves to \`111\` and then to state 2, so every unused state reaches the main cycle and the counter is self-starting.`,
      },
      {
        title: "Worked 4: overlapping 101 Moore machine",
        body: `Build the Moore machine for overlapping \`101\` from the concept section and verify its output on the input \`1 0 1 0 1\`.

**Encoding and equations.**
- States: S0=\`00\`, S1=\`01\`, S2=\`10\`, S3=\`11\`.
- $D_a = a x + b x'$, $D_b = x$, output $y = a b$.

**Trace one bit at a time, starting at \`00\`:**

| Clock | Input $x$ | Current $(a,b)$ | Next $(D_a, D_b)$ | Output $y = ab$ |
|---|---|---|---|---|
| 0 | – | 00 | 00 (reset) | 0 |
| 1 | 1 | 00 | 01 (S1) | 0 |
| 2 | 0 | 01 | 10 (S2) | 0 |
| 3 | 1 | 10 | 11 (S3) | 0 → 1 after clock |
| 4 | 0 | 11 | 10 (S2) | 1 → 0 after clock |
| 5 | 1 | 10 | 11 (S3) | 0 → 1 after clock |

**Checks.** $D_a = a x + b x'$: at step 4, $a=1, b=1, x=0$ gives $D_a = 0 + 1 = 1$, $D_b = 0$, so next state is \`10\` (S2). Correct: \`1010\` ends in \`10\`. At step 5, $a=1, b=0, x=1$ gives $D_a = 1$, $D_b = 1$, so S3. Correct.

**Result.** Output is 1 in the cycle after the third input and again after the fifth input. The machine detects overlapping \`101\` patterns at positions 1–3 and 3–5. Total: two flip-flops and two small gates.`,
      },
      {
        title: "Worked 5: state reduction with a pair that looks equivalent but is not",
        body: `A Mealy machine has states A, B, C with transitions:

| State | Input 0 | Input 1 |
|---|---|---|
| A | B / 0 | C / 0 |
| B | A / 0 | C / 1 |
| C | C / 0 | B / 1 |

Decide whether A and B are equivalent.

**Step 1 — same outputs?** For input 0, both A and B output 0 and go to B and A respectively. For input 1, A outputs 0 and goes to C, while B outputs 1 and goes to C. Outputs differ on input 1, so A and B are **not** equivalent. Stop there.

**Step 2 — what would make a pair equivalent?** Two states are equivalent if for every input:
1. they produce the same output, and
2. their next states are equivalent (or identical).

This is a recursive condition, solved by partition refinement. Start with all states in one group; split groups whenever two states in the same group differ in output for some input. Repeat, also splitting when their next states land in different groups, until no group splits. States left in the same group are equivalent.

**For this machine.** On input 1, A gives output 0 and B gives output 1, so they split immediately. State reduction cannot merge them. A common exam trap is to look only at the transitions ("both go to C on input 1") and miss the output difference written beside the arrow.`,
      },
    ],

    exam: [
      {
        question: `Practice (1 mark). How many flip-flops are required to build a synchronous counter that counts modulo 60 using binary encoding?`,
        answer: `Six flip-flops. A counter with $k$ flip-flops can represent at most $2^k$ states. Three bits allow 8 states, four allow 16, five allow 32, and six allow 64, which is the smallest power of two at least 60. States 60 through 63 are unused and must be steered back into the counting cycle by the reset logic.`,
      },
      {
        question: `Practice (2 marks). A synchronous circuit has $t_{cq} = 0.5$ ns, $t_{comb} = 3.0$ ns, $t_{su} = 0.5$ ns, $t_h = 0.2$ ns, and zero skew. Find the minimum clock period and the maximum clock frequency. A designer proposes lowering the frequency to fix a hold violation measured on a short path. Is that a valid fix?`,
        answer: `Minimum period from the setup constraint: $T \\ge 0.5 + 3.0 + 0.5 = 4.0$ ns. Maximum frequency: $1/4.0 \\text{ ns} = 250$ MHz.

Lowering the frequency is not a valid fix for a hold violation. Hold compares the shortest launch path against the hold window at the same clock edge: the data must not arrive before $t_h$ has elapsed after the edge. Changing the period moves the next edge but does not change the timing at the current edge. The fix is to add delay to the short path (buffers, slower cells) or reduce skew.`,
      },
      {
        question: `Practice (1 mark). A 4-bit ripple counter uses flip-flops each with propagation delay 6 ns. What is the maximum clock frequency at which the count remains reliable, approximately?`,
        answer: `The last stage settles after about $4 \\times 6 = 24$ ns. The clock period must exceed that settling time for the final value to be ready before the next edge, so $f_{max} \\approx 1/24 \\text{ ns} \\approx 41.7$ MHz. In practice a small margin is added for decoding. A synchronous design with the same flip-flops would only need one flip-flop delay plus carry logic, so it could run much faster.`,
      },
      {
        question: `Practice (2 marks). A Moore machine has 4 states and a Mealy machine performs the same task with 3 states. Both are implemented with D flip-flops. Compare the minimum number of flip-flops and state how the output timing differs when the input changes between clock edges.`,
        answer: `Both need two flip-flops, because $\\lceil \\log_2 4 \\rceil = 2$ and $\\lceil \\log_2 3 \\rceil = 2$. The state reduction does not save a flip-flop here.

Timing differs. A Moore output depends only on the state, so it changes after the clock edge that changes the state and is stable for the whole cycle. A Mealy output depends on the state and the input, so a change in the input between clock edges immediately changes the output through combinational logic. That is faster in latency but exposes the output to input glitches.`,
      },
      {
        question: `Practice (2 marks). A JK flip-flop has $J = 1$ and $K = 1$. The clock is a square wave with period 10 ns. Describe what happens if the flip-flop is level-triggered rather than edge-triggered, and give the frequency at which the output completes one full cycle.`,
        answer: `With $J = K = 1$, a JK flip-flop toggles on every active clock event. With an ideal edge-triggered flip-flop, $Q$ toggles once per active edge, so the output period is 20 ns and its frequency is $1/20 \\text{ ns} = 50$ MHz, half the clock frequency.

With a level-triggered device, the output can toggle repeatedly while the clock is high if the propagation delay is shorter than the high time: that is the race-around condition. The final value after the high phase becomes unpredictable. Edge-triggered or master-slave construction is required so that a toggle happens exactly once per clock event.`,
      },
      {
        question: `Practice (2 marks). A synchronous counter has three T flip-flops with $T_2 = Q_0(Q_1 + Q_2)$, $T_1 = Q_0 Q_2'$, $T_0 = 1$. Starting from \`000\`, list the state sequence until it repeats. Which states are unused, and where do they go?`,
        answer: `Compute $Q^+ = Q \\oplus T$ for each state:
- 000 → 001
- 001 → 010
- 010 → 011
- 011 → 100
- 100 → 101
- 101 → 000

So the cycle is $0,1,2,3,4,5,0$: a mod-6 counter. Unused states: \`110\` and \`111\`.
- \`110\`: $T = (0, 0, 1)$, so $110 \\oplus 001 = 111$.
- \`111\`: $T = (1, 0, 1)$, so $111 \\oplus 101 = 010$, state 2.

State 7 goes straight to state 2; state 6 goes to 7 and then to state 2. The counter is self-starting because both unused states reach the main cycle within two clocks.`,
      },
      {
        question: `Practice (1 mark). In a D flip-flop, the clock-to-Q delay is 1 ns and the setup time is 0.5 ns. If the clock frequency is 200 MHz, what is the maximum combinational delay the path between two flip-flops can tolerate?`,
        answer: `At 200 MHz the period is $T = 5$ ns. Setup requires $t_{cq} + t_{comb} + t_{su} \\le T$, so $t_{comb} \\le 5 - 1 - 0.5 = 3.5$ ns. Any path slower than 3.5 ns fails setup and the clock must be slowed or the path shortened.`,
      },
    ],

    cheat: [
      "Feedback creates memory: a latch is transparent while enabled; a flip-flop samples at the active edge.",
      "Setup: T ≥ t_cq + t_comb + t_su (with skew s: T + s ≥ …). Hold: t_ccq + t_cd ≥ t_h + s.",
      "Setup failures improve with a longer period; hold failures never do.",
      "Metastability arises when data changes inside the setup/hold aperture; synchronizers add resolution time.",
      "A register is n flip-flops sharing a clock. Shift registers delay by one bit per clock; ring = n states, Johnson = 2n states.",
      "Modulo-N counter needs ⌈log₂N⌉ flip-flops; unused states must return to the main cycle for a self-starting design.",
      "Ripple counter delay ≈ n · t_ff and can glitch; synchronous counters clock all bits together with carry logic.",
      "FSM: states = memory of the relevant suffix; Moore output depends on state only, Mealy on state and input.",
      "Sequence detector: for each state+input, keep the longest suffix that is a prefix of the target.",
      "State equivalence requires equal outputs and equivalent next states for every input; refine partitions until stable.",
      "D: Q⁺ = D; T: Q⁺ = T ⊕ Q; JK: Q⁺ = JQ′ + K′Q; SR: Q⁺ = S + R′Q.",
      "Mealy responds earlier but can glitch; Moore response is registered and aligned to the clock edge.",
    ],

    recap: `A sequential circuit differs from a combinational one because feedback lets it remember. Latches hold a value while their enable is open; edge-triggered flip-flops sample only at the clock edge. The timing contract around that edge limits the clock: the slowest path must fit between setup windows, and the fastest path must not violate hold. Those two inequalities decide maximum frequency, and only hold failures are independent of the clock period.

Registers group flip-flops into words, and shift registers turn a stream of bits into a word or back. Counters generate sequences; synchronous counters avoid ripple glitches and use carry logic, while modulo counters need planned handling of unused states. Finite state machines capture the relevant history of their inputs: Moore outputs depend only on state, Mealy outputs also on the current input. Designing an FSM means naming states by the prefix they remember, writing the transition table for every input, encoding the states, and deriving next-state and output equations.`,

    diagram: {
      title: "How to read a sequential circuit question",
      caption: "Identify what is stored, then apply the matching rule.",
      mermaid: `flowchart TD
Q[Sequential circuit question] --> A{What is asked?}
A --> B[Waveform or device behaviour]
B --> B1{Latch or flip-flop?}
B1 -->|Latch| B2[Transparent while enabled, captures at closing edge]
B1 -->|Flip-flop| B3[Sample only at active edge]
A --> C[Timing and maximum frequency]
C --> C1[Write setup and hold inequalities]
C1 --> C2{Setup fails?}
C2 -->|Yes| C3[Shorten path or lengthen period]
C1 --> C4{Hold fails?}
C4 -->|Yes| C5[Add delay to short path or reduce skew]
A --> D[Registers and counters]
D --> D1[Count flip-flops from states]
D1 --> D2[Check wrap, unused states, ripple versus synchronous]
A --> E[State machine]
E --> E1{Moore or Mealy?}
E1 --> E2[Write state table with outputs]
E2 --> E3[Encode, derive flip-flop inputs, simplify]
E3 --> E4[Check unused states return to reset]`,
    },
  },
};
