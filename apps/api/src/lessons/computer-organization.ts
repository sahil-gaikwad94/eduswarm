import type { TopicLesson } from "../topicLessons.js";

/**
 * Computer Organization and Architecture — 5 authored topic lessons.
 *
 * Rebuilt from the Notion COA tutorials 01 to 05. Each entry stands alone:
 * subject content first, then worked calculation, then exam-style practice.
 * Practice items are original questions from those tutorials, not past-year
 * questions, and are labelled accordingly in the exam section.
 */
export const computerOrganization: Record<string, TopicLesson> = {
  "gate-cs-computer-organization-and-architecture-instruction-set-architecture-instruction-formats-addressing-modes": {
    intro: `An instruction set architecture (ISA) is the contract between software and hardware: the instructions, registers, data types, addressing modes, memory model, and the way exceptions and I/O are exposed. It says *what* a machine computes, not *how* the chip implements it. Two very different microarchitectures can implement the same ISA, and one processor family can span years of implementations, which is why the ISA is the stable interface that compilers target.

For GATE CSE this chapter is the vocabulary for everything that follows in computer organisation. Instruction formats decide how many bits go to opcodes, registers and immediates; addressing modes decide where an operand comes from and how many memory accesses an instruction costs; byte addressing, word size, endianness and alignment decide how data is laid out and how fast it can be fetched. These are also the details that make real programs non-portable at the binary level: the same integer can appear reversed on a different-endian machine.

The chapter is organised as: the ISA contract and the RISC/CISC trade-off, machine state (registers, PC, stack pointer, flags), instruction formats from zero- to three-address, operand sources and the effective address, the full menu of addressing modes (with an interactive memory-path lab), instruction encoding and bit budgets, byte addressing and endianness, stack machines, the instruction cycle, and the exam patterns that combine them.`,
    prereq: `This chapter assumes binary arithmetic, basic digital logic and a first look at computer organisation. Use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Binary and hex | Convert between 0x2A, 42 and 101010₂ | Hex groups 4 bits: 0x2A = 0010 1010 |
| Two's complement | Interpret an 8-bit pattern as signed | 0xDB = −37 at 8 bits |
| Memory as an array | Read M[address] as a byte | Addresses are indexes; values are contents |
| Registers | Treat them as named, fast storage | R0, R1, …, PC, SP |
| Stack | Push and pop with last-in first-out | Postfix: 3 4 + means 3 + 4 |
| Basic arithmetic | Evaluate simple expressions | Keep operand order for − and ÷ |
| Units | Convert between bits, bytes, KB, MB | 1 byte = 8 bits; 2¹⁰ bytes = 1 KiB |
| Frequency and time | Relate clock rate and cycle time | 2 GHz means 0.5 ns per cycle |

One warm-up in the chapter's own language: a single instruction has an opcode, some operand fields, and a meaning that depends on the addressing mode. Read everything else as an extension of that sentence.`,
    foundations: `Throughout, a machine has registers $R_0, \\dots, R_{n-1}$, a program counter $PC$, an instruction register $IR$, a stack pointer $SP$ and a memory $M$ indexed by byte address.

- **ISA:** the architectural contract (instructions, registers, data types, addressing modes, memory model, exceptions). The **microarchitecture** is one implementation of it.
- **Instruction:** an opcode plus operand fields, written \`OP dst, src\` (or in other orders depending on the ISA). Example: \`LOAD R1, 100(R2)\`.
- **Operand sources:** immediate (in the instruction), register, or memory. The **effective address** $EA$ is the memory address an instruction actually uses, computed from the mode.
- **Mode syntax used here:** \`#25\` immediate, \`100\` direct, \`@100\` indirect, \`R2\` register, \`(R2)\` register indirect, \`100(R2)\` indexed/base-displacement, \`20(PC)\` PC-relative, \`(R2)+\` autoincrement.
- **Instruction formats:** $k$-address styles: 3-address \`ADD R1,R2,R3\`, 2-address \`ADD R1,R2\`, 1-address \`ADD 100\`, 0-address (stack) \`ADD\`.
- **Byte addressing:** $M$ is byte-indexed; a word of $w$ bytes at address $a$ occupies $a, \\dots, a+w-1$, and word-aligned means $a \\bmod w = 0$.
- **Endianness:** big-endian stores the most significant byte at the lowest address; little-endian stores the least significant byte there.
- **Load–store ISA:** only LOAD/STORE access memory; other instructions use registers. A register–memory ISA allows operands in memory directly.
- **Clock and CPI:** instructions per program $= \\sum$ dynamic counts; cycles $= \\sum (\\text{CPI}_i \\cdot \\text{count}_i)$; time $=$ cycles $\\times$ cycle time. The ISA affects instruction count and encoding size, the microarchitecture affects CPI and clock.`,
    concepts: [
      {
        title: "The ISA contract",
        body: `An ISA is the interface a compiler targets and a processor implements. The layers: high-level program → compiler → assembly/ISA → microarchitecture (pipeline, caches, execution units) → gates. The ISA is the stable middle layer: x86, ARM, RISC-V and MIPS are ISAs, while "5-stage RISC pipeline with an L1 cache" is an implementation.

An ISA specifies:
- the instruction set (operations, formats, encodings);
- the programmer-visible registers and their widths;
- data types and their representation (integers, floats, widths);
- addressing modes and the memory model (byte vs word addressable, endianness);
- exception/interrupt behaviour and the privileged/interface model;
- I/O conventions.

The **programmer's model** is what code can see; branch predictors, caches, pipeline registers and reorder buffers are microarchitectural and invisible (except through performance). This separation is why the same binary runs on processors of different generations and speeds.

> **Common trap.** Confusing ISA with implementation. Clock frequency, number of pipeline stages and cache size are not part of the ISA.

**Quick self-check.** Two processors at 1 GHz and 3 GHz can implement the same ISA; the faster one is a better microarchitecture, not a different architecture.`,
      },
      {
        title: "RISC versus CISC",
        body: `RISC and CISC are design philosophies, not a binary classification.

**RISC (reduced instruction set).** Fixed-length instructions, load–store memory model (only LOAD/STORE access memory), many general registers, simple addressing modes, few instruction formats. The goal is a fast, regular pipeline: decode once, one instruction per cycle. Examples: MIPS, ARM, RISC-V, SPARC.

**CISC (complex instruction set).** Variable-length instructions, memory operands allowed in arithmetic, rich addressing modes, many specialised instructions. The goal is fewer, denser instructions and less code. Examples: x86, VAX.

**The trade-off.** A CISC program usually executes fewer instructions, but each may take more cycles and be harder to pipeline; a RISC program uses more instructions, each simpler. Performance is cycles per program, and it factors as
time = instruction count × CPI × cycle time.
No side wins in principle. Modern x86 decodes complex instructions into RISC-like micro-ops, and ARM has added complex instructions, so the labels describe history more than hardware.

**Code size matters** for embedded caches and memory bandwidth (CISC's variable length wins), while decode complexity and scheduling favour fixed length (RISC).

> **Common traps.** "RISC always executes faster" is false without the full product; and "RISC has fewer instructions" confuses the *size of the instruction set* with the *number executed by a program*.

**Quick self-check.** If a CISC program has 100 instructions at CPI 3 and a RISC program 160 instructions at CPI 1.2, the cycle counts are 300 versus 192: here RISC wins, but different CPI values could reverse it.`,
      },
      {
        title: "Machine state: registers, PC, stack and flags",
        body: `The machine state is the set of values a program can observe and change.

**Registers.** General-purpose registers hold operands and addresses; special ones include:
- **PC (program counter):** the address of the next instruction to fetch. During execution of an instruction it already points ahead.
- **IR (instruction register):** the current instruction, latched after fetch.
- **MAR/MDR:** memory address and data registers inside the interface to memory.
- **SP (stack pointer):** the top of the runtime stack.
- **Status/flags register:** condition codes from the ALU, typically Z (zero), N (negative), C (carry), V (signed overflow).
- Floating-point/vector registers and control registers (mode bits, interrupt masks).

**The stack.** Stacks grow downward on most machines: to push a 4-byte word, \`SP ← SP − 4; M[SP] ← value\`; to pop, \`value ← M[SP]; SP ← SP + 4\`. The order matters: address decrement precedes the store on push and follows the load on pop.

**Flags are set by the ALU.** A comparison is often just a subtraction whose result is discarded while the flags are kept (e.g., \`CMP A, B\` sets Z when A = B).

**Visible versus internal.** Registers and memory are part of the programmer's model; pipeline latches and TLB entries are not.

> **Common traps.** Thinking the PC points at the executing instruction (it usually points at the next one by the time operands are fetched), and reversing the SP update order for push.

**Quick self-check.** With SP = 1000 and 4-byte words, after pushing 7 the value is at M[996] and SP = 996; popping returns 7 and SP = 1000.`,
      },
      {
        title: "Instruction formats and k-address styles",
        body: `An instruction format is the layout of fields in the instruction word: an opcode plus the operands. The number of explicitly named operands gives the "address count".

**k-address styles** for computing \`X = A*B + C*D\`:

- **3-address** (\`MUL R1,A,B\`; \`MUL R2,C,D\`; \`ADD X,R1,R2\`): 3 instructions. Each result goes to a new register, no operand is destroyed.
- **2-address** (\`MOV R1,A\`; \`MUL R1,B\`; \`MOV R2,C\`; \`MUL R2,D\`; \`ADD R1,R2\`; \`MOV X,R1\`): 6 instructions. \`R1 = R1 op src\` overwrites one source, so MOVs are needed.
- **1-address** (accumulator, \`LOAD A\`; \`MUL B\`; \`STORE T\`; \`LOAD C\`; \`MUL D\`; \`ADD T\`; \`STORE X\`): 7 instructions. One operand is implicit (the accumulator).
- **0-address** (stack, postfix \`A B * C D * +\`): \`PUSH A\`; \`PUSH B\`; \`MUL\`; \`PUSH C\`; \`PUSH D\`; \`MUL\`; \`ADD\`; \`POP X\`: 8 instructions.

So fewer addresses per instruction means more instructions per program, but each instruction is shorter and simpler. This is the RISC/CISC trade again at the level of operand fields.

**Encoding.** A fixed-length format wastes bits on small opcodes and immediates; a variable-length format saves space but makes decoding harder (you may not know the length until the opcode is decoded). Fields must be wide enough for the registers and immediates they name: a machine with 32 registers needs 5-bit register fields, and an opcode for $2^{6}$ operations needs 6 bits.

> **Common traps.** Counting MOVs as free (they are instructions), and forgetting that 2-address form destroys a source.

**Quick self-check.** For \`X = A + B + C\`, 3-address needs 2 ADDs; 2-address needs \`MOV R1,A; ADD R1,B; ADD R1,C; MOV X,R1\` (4, or 3 if the result may stay in R1); 1-address needs \`LOAD A; ADD B; ADD C; STORE X\` (4); and a stack needs \`PUSH A; PUSH B; ADD; PUSH C; ADD; POP X\` (6).`,
      },
      {
        title: "Operands, effective addresses and the instruction cycle",
        body: `An operand can live in three places, and the instruction must say which.

- **In the instruction (immediate):** the value is a field, \`#25\`. No address, no memory access, but the value is fixed at assembly time.
- **In a register:** the field names a register, \`R2\`. Fast, no memory access.
- **In memory:** the field is (part of) an address, or a pointer to one.

The **effective address** $EA$ is the memory address the instruction actually uses. It is computed from the mode and any fields:

| mode | EA formula | operand |
|---|---|---|
| direct | $EA = A$ | $M[A]$ |
| indirect | $EA = M[A]$ | $M[M[A]]$ |
| register indirect | $EA = R$ | $M[R]$ |
| indexed | $EA = A + R$ | $M[A+R]$ |
| base + displacement | $EA = R + A$ | $M[R+A]$ |
| PC-relative | $EA = PC + A$ | $M[PC+A]$ |

The distinction EA versus operand is the most-tested idea: $EA$ is an address, the operand is the data found there. Indirect addressing has an address that is itself read from memory, which is why it costs two memory accesses.

In a load–store machine the operand fetch stage may access memory only for LOAD/STORE; in a register–memory machine any instruction might. Either way, the instruction cycle is fetch → decode → EA computation → operand fetch → execute → write back.

> **Common traps.** Saying "the operand is 100" when 100 is the EA; treating PC-relative as absolute (the PC has already advanced); and counting memory accesses for the instruction fetch itself when the question asks about operand accesses (read the wording).

**Quick self-check.** \`LOAD R1, 100(R2)\` with R2 = 40: EA = 140, operand = M[140], one operand memory access.`,
      },
      {
        title: "Addressing modes",
        body: `The addressing mode is the menu of ways an instruction names its operand.

\`\`\`widget
{"kind":"addressing"}
\`\`\`

**Try it.** Start on Indexed and move R2: the effective address slides with the register. Switch to Indirect and watch the extra hop (A holds a pointer, not the operand). Then try PC-relative and change nothing: the address depends on where the instruction sits, which is exactly why it makes code position-independent.

**The standard modes and their uses.**

| mode | syntax | memory accesses | typical use |
|---|---|---|---|
| immediate | \`#25\` | 0 | constants |
| register | \`R2\` | 0 | local variables, fastest |
| direct | \`100\` | 1 | globals, fixed addresses |
| indirect | \`@100\` | 2 | pointers, dynamic addresses |
| register indirect | \`(R2)\` | 1 | pointer in a register |
| indexed | \`100(R2)\` | 1 | array element: base + index |
| base + displacement | \`100(R3)\` | 1 | struct field, stack frame |
| PC-relative | \`20(PC)\` | 1 | branches, position independence |
| autoincrement | \`(R2)+\` | 1 | stack, string copy, list traversal |

**Why so many?** Each balances instruction bits, memory traffic and flexibility. Immediate and register are cheapest; direct needs a full address field; indirect adds a second memory read but allows a pointer to change without rewriting the instruction; indexed and base-displacement let one instruction serve a whole array or record by varying a register.

> **Common traps.** Indexed and base+displacement are the same arithmetic with different intent (index is scaled element number, base is a frame pointer). PC-relative is relative to the *updated* PC, not to the branch's own address. Autoincrement changes the register as a side effect.

**Quick self-check.** \`LOAD R1, (R2)+\` with R2 = 100 loads M[100] and leaves R2 = 101 (for byte addressing with a 1-byte element).`,
      },
      {
        title: "Comparing modes: cost and use cases",
        body: `Choosing a mode is a cost decision, and GATE loves the counting.

**Memory accesses per operand.**

| group | modes | accesses |
|---|---|---|
| no memory | immediate, register | 0 |
| one memory | direct, register indirect, indexed, base+disp, PC-relative, autoincrement | 1 |
| two memory | indirect (memory indirect) | 2 |

For an instruction like \`ADD R1, <operand>\`, add one access for the operand fetch plus (usually) one for the instruction fetch, which is why exam questions say "excluding instruction fetch" or not. Read the wording.

**Instruction length.** Immediate operands cost bits in the instruction (a 16-bit immediate is 16 bits every time it appears); register operands cost $\\lceil\\log_2(\\#\\text{registers})\\rceil$ bits; memory operands cost as many address bits as the ISA uses (unless base-relative with a smaller displacement). There is a three-way trade between instruction size, number of instructions and memory accesses.

**Matching mode to job.**
- constant → immediate;
- loop counter → register;
- global variable → direct;
- array element → indexed;
- record field → base + displacement;
- pointer variable → indirect or register indirect;
- linked-list node → register indirect with autoincrement;
- branch target → PC-relative;
- local variable → SP-relative.

> **Common traps.** Double indirection counted as one access, forgetting the register update of autoincrement, and treating a displacement as a full address.

**Quick self-check.** \`ADD R1, @100\` costs 2 operand memory accesses (read M[100] to get the EA, then read the operand). \`ADD R1, 100(R2)\` costs 1.`,
      },
      {
        title: "Instruction encoding and bit budgets",
        body: `Instruction encoding is a bit-budget problem: every field competes for the same word.

**A 32-bit RISC-style layout.**
- R-type: opcode 6 | rs 5 | rt 5 | rd 5 | shamt 5 | funct 6 = 32.
- I-type: opcode 6 | rs 5 | rt 5 | immediate 16 = 32.
- J-type: opcode 6 | address 26 = 32.

The register fields are 5 bits because the ISA has 32 registers; the immediate is 16 bits, interpreted as signed (range $-2^{15}$ to $2^{15}-1$) or unsigned ($0$ to $65535$) depending on the opcode, and sign-extended when used in a 32-bit adder.

**Opcode expansion.** Suppose a 12-bit instruction has a 4-bit opcode and two 3-bit register fields. If 8 opcodes are used for two-register instructions, the other 8 remain. For one-register instructions, the unused register field can extend the opcode: $8 \\times 2^{3} = 64$ additional one-register opcodes. This layered (escape) encoding is how variable-length opcode spaces work.

**Immediate range.** A $k$-bit signed immediate spans $[-2^{k-1}, 2^{k-1}-1]$; unsigned spans $[0, 2^{k}-1]$. The same bits mean different numbers depending on signedness, exactly as in the earlier chapter.

**Size trade-offs.** Fixed-length instructions simplify fetch and decode (the PC advances by a constant); variable-length instructions save code size but need more decode logic and can straddle word boundaries.

> **Common traps.** Fields that overlap beyond the word size, forgetting padding/alignment bits, and assuming an immediate is unsigned when the instruction sign-extends it.

**Quick self-check.** 32 registers need 5-bit fields; 6-bit opcode plus two 5-bit registers plus a 16-bit immediate is $6+10+16 = 32$ bits exactly.`,
      },
      {
        title: "Byte addressing, endianness and alignment",
        body: `Memory is a byte-indexed array in most machines, and how multi-byte values sit in it matters.

**Byte addressing.** Address $a$ names one byte. A $w$-byte word occupies $a, a+1, \\dots, a+w-1$. With 32-bit addresses there are $2^{32}$ bytes $= 4$ GiB addressable. A machine whose addresses name words instead has $2^{32}$ words, four times the bytes for 4-byte words.

**Endianness.** The 32-bit value \`0x12345678\` at address 100:

| byte | big-endian | little-endian |
|---|---|---|
| 100 | 12 | 78 |
| 101 | 34 | 56 |
| 102 | 56 | 34 |
| 103 | 78 | 12 |

Big-endian puts the most significant byte first (network order, many embedded CPUs); little-endian puts the least significant byte first (x86, ARM in its usual mode). The integer value is unchanged; only the byte order differs. It matters when code reads bytes individually, casts pointers between types, or exchanges data over a network.

**Alignment.** A $w$-byte access is aligned when the address is a multiple of $w$. Unaligned access may take two memory cycles, be handled by the OS, or be illegal. Compilers insert padding in structs to keep fields aligned, which is why \`sizeof\` can exceed the sum of the field sizes.

**Arrays.** Element $i$ of an array of 4-byte integers starting at $B$ lives at $B + 4i$: this is exactly the indexed addressing mode with a scale factor.

> **Common traps.** Assuming endianness changes numeric arithmetic (it does not, only the byte layout), and forgetting struct padding when computing offsets.

**Quick self-check.** On a little-endian machine, the low byte of \`0x12345678\`, \`0x78\`, is at the lowest address 100.`,
      },
      {
        title: "Stack machines and postfix evaluation",
        body: `A stack machine has no named operands: instructions take their inputs from the top of the stack and push the result back. That makes them 0-address machines, and the natural language is postfix (reverse Polish) notation.

**Evaluation.** Infix \`(3 + 4) * 5\` becomes postfix \`3 4 + 5 *\`. Execute: push 3, push 4, \`+\` pops 4 and 3 and pushes 7, push 5, \`*\` pops 5 and 7 and pushes 35.

**Infix to postfix** (shunting-yard rules): output operands as they come; for an operator, pop and output while the stack top has higher or equal precedence; push. Swap to prefix by reading right to left.

**Trees.** A binary expression tree gives postfix = post-order, prefix = pre-order, infix = in-order (with parentheses needed to restore the shape). Stack evaluation is a post-order traversal.

**Pros and cons.** Stack code is compact and the machine simple (no register allocation), which is why the JVM and Forth use it. The cost is stack traffic: every operation pushes and pops memory, and the stack is a sequential bottleneck.

**Useful stack operations.** \`DUP\` (duplicate top), \`SWAP\`, \`OVER\`, \`ROT\`, and \`PUSH/POP\` for transferring to registers.

> **Common traps.** Operand order for non-commutative operations: postfix \`a b −\` means $a - b$, because $b$ was pushed last and is popped first. And \`a b c + *\` is $a \\cdot (b + c)$, not $(a+b)\\cdot c$, so evaluate step by step.

**Quick self-check.** \`5 2 3 * −\` = $5 - (2\\cdot3) = -1$; \`2 3 * 5 −\` = $6 - 5 = 1$.`,
      },
      {
        title: "Instruction counts, CPI and timing",
        body: `Every instruction goes through the same cycle, and the cycle is where the memory-access counts come from.

**The cycle.**
1. **Fetch:** $MAR \\leftarrow PC$; read memory; $IR \\leftarrow M[MAR]$; $PC \\leftarrow PC + \\text{instruction size}$.
2. **Decode:** identify opcode and operand fields.
3. **Effective address:** compute $EA$ if any operand is in memory.
4. **Operand fetch:** read the operand(s) from registers or memory.
5. **Execute:** ALU operation.
6. **Write back:** store the result in a register or memory.

An instruction that touches memory for its operand therefore costs at least 2 memory accesses including the fetch, and indirect addressing costs 3. A register-only instruction costs 1 (the fetch). This is why "how many memory accesses" questions always ask you to state whether the instruction fetch is included.

**Counting and timing.** For a program with instruction mix $\\{(op_i, count_i, CPI_i)\\}$:
cycles $= \\sum count_i \\cdot CPI_i$,
time $= cycles \\times$ cycle time $= \\frac{cycles}{f}$.
Example: $10^{6}$ instructions, average CPI $1.5$, clock $2$ GHz ⇒ $1.5\\times10^{6}$ cycles ⇒ $0.75$ ms.

**ISA versus microarchitecture in the formula.** The ISA fixes the instruction count for a given compiler (roughly), the microarchitecture fixes CPI and frequency. RISC/CISC arguments are really about which product is smaller.

> **Common traps.** Forgetting that variable-length instructions advance the PC by their size, not by 1; counting memory accesses without the fetch when the question asks with it; and mixing nanoseconds with gigahertz (1 GHz = 1 ns per cycle).

**Quick self-check.** A \`LOAD\` with an indirect operand has 3 memory accesses total (fetch, pointer, data), while \`ADD R1, R2\` has 1.`,
      },
      {
        title: "An ISA exam checklist",
        body: `Pull the chapter together and list the traps that exam questions exploit.

**One question, six readings.** For any instruction, identify: (1) the ISA (what it means), (2) the format (where the fields are), (3) the mode (how EA is computed), (4) the memory accesses, (5) the register/memory changes, and (6) the timing. Most ISA questions are one of these six.

**The trap list.**
- EA is not the operand: \`100\` names an address, \`M[100]\` is the data.
- Indirect addressing costs two operand accesses, not one.
- PC-relative uses the updated PC, and it is what makes code position-independent.
- Indexed and base-displacement are the same arithmetic with different intent.
- Autoincrement changes the register as a side effect.
- Endianness changes byte order, not the integer.
- Unaligned accesses may cost extra cycles or fault.
- A byte-addressable machine with 32-bit addresses has $2^{32}$ bytes, not words.
- Opcode expansion uses the unused register field as an extended opcode.
- Immediate fields are signed or unsigned by opcode, and sign-extended.
- 2-address instructions destroy a source; MOVs count as instructions.
- Stack postfix order matters for subtraction and division.
- Carry out is not signed overflow (from the earlier chapter).
- The instruction fetch is a memory access; whether it counts depends on the wording.

**Exam strategy.** Write the fields, compute the EA, count the accesses, then evaluate the operand. For encoding questions, add the field widths and compare to the word size. For endianness, write the bytes in address order. For stack questions, evaluate step by step on paper.

**Quick self-check.** \`LOAD R1, @100\` with M[100] = 120 and M[120] = 7: EA = 120, operand = 7, 2 operand accesses.`,
      },
    ],
    worked: [
      {
        title: "Tracing a short program",
        body: `Trace a short program. Initial state: R1 = 0, R2 = 40, R3 = 60; memory M[40] = 12, M[100] = 206, M[140] = 89, M[206] = 17.

1. \`LOAD R1, 100(R2)\`: indexed. EA $= 100 + 40 = 140$, so R1 ← M[140] = **89**. (1 operand access)
2. \`ADD R1, #25\`: immediate. R1 ← 89 + 25 = **114**. (0 accesses)
3. \`STORE R1, @100\`: indirect. EA $= M[100] = 206$, so M[206] ← **114**. (2 accesses: read the pointer, then write the data)
4. \`LOAD R3, (R2)+\`: register indirect with autoincrement. EA $= 40$, R3 ← M[40] = **12**, then R2 ← **41**. (1 access)
5. \`ADD R1, R3\`: register. R1 ← 114 + 12 = **126**. (0 accesses)

Final: R1 = 126, R2 = 41, R3 = 12, M[206] = 114.

Total operand memory accesses: $1 + 0 + 2 + 1 + 0 = 4$ (add 5 instruction fetches if the question includes them).

**Lesson.** Each mode contributes its own access count, and autoincrement changes a register even though the instruction is a LOAD. Always track both memory and registers.`,
      },
      {
        title: "Effective addresses for every mode",
        body: `Compute the effective address for each mode with R2 = 40, R3 = 60, PC = 150 (the address of the next instruction), M[100] = 206.

| operand | mode | EA computation | EA |
|---|---|---|---|
| \`#25\` | immediate | none | – |
| \`R2\` | register | none | – |
| \`100\` | direct | $A$ | 100 |
| \`@100\` | indirect | $M[100]$ | 206 |
| \`(R2)\` | register indirect | $R2$ | 40 |
| \`100(R2)\` | indexed | $100 + R2$ | 140 |
| \`100(R3)\` | base + displacement | $100 + R3$ | 160 |
| \`20(PC)\` | PC-relative | $PC + 20$ | 170 |
| \`(R2)+\` | autoincrement | $R2$ (then $R2{+}{+}$) | 40 |

**Key distinctions.** The EA is the same arithmetic for indexed and base+displacement; only the intent differs. Indirect is the only mode whose EA requires reading memory, so it is the only one with two operand accesses. Immediate and register modes have no EA at all. PC-relative uses the updated PC, which is why the same instruction relocated to another address still reaches the same target.

**Quick check.** \`100(R2)\` with R2 = 40 gives 140, and if M[140] = 89 then the operand is 89, not 140.`,
      },
      {
        title: "Fitting fields into 16 bits",
        body: `Fit fields into a 16-bit instruction.

**Design 1: 4-bit opcode and three registers.** Remaining bits: $16 - 4 = 12$, split into three fields: $12/3 = 4$ bits each. So 16 registers and 16 opcodes. If one opcode value is reserved as an escape for a longer opcode, 15 ordinary operations remain.

**Design 2: 6-bit opcode and two registers.** Remaining: $16 - 6 = 10$, so 5 bits each: 32 registers and 64 opcodes.

**Design 3: 4-bit opcode, two 3-bit registers, and an immediate.** Remaining for the immediate: $16 - 4 - 3 - 3 = 6$ bits, so an immediate in $[-32, 31]$ (signed) or $[0, 63]$ (unsigned), with 8 registers.

**Observations.** Every extra register bit doubles the register file and takes one bit from somewhere else. The opcode width sets the base instruction count, the register width sets the machine's state, and the immediate width sets the constant range. There is no free bit: the total must equal the instruction length exactly.

**Quick check.** Design 2: $6 + 5 + 5 = 16$ ✓, with $2^5 = 32$ registers and $2^6 = 64$ opcodes.`,
      },
      {
        title: "Counting instructions through opcode escapes",
        body: `Count instructions in an opcode-escape chain.

Setup: a 12-bit instruction, a 4-bit primary opcode, and two 3-bit register fields (so $4 + 3 + 3 = 10$ bits used, 2 spare? Let us fix the total: $4 + 3 + 3 = 10$, so the instruction has 2 more bits used as a sub-opcode, or simplify to 10-bit instructions). Use the standard layered question:

- 8 primary opcodes are assigned to two-register instructions.
- The remaining $16 - 8 = 8$ opcode values are escapes for one-register instructions, each using the freed 3-bit register field as an extension: $8 \\times 2^{3} = 64$ one-register instructions.
- If one of those 64 is again an escape, using the other 3-bit field as a further extension: $64 \\times 2^{3} = 512$ zero-register instructions.

So the instruction space is layered: fewer operands, more possible operations. This is exactly how real variable-length opcode spaces work (x86 is the extreme example).

**Check.** Total distinct instructions if all layers are used: $8 + 63 + 511$ (keeping one escape at each level) or $8 + 64 + 512$ if the escape layers are counted fully. The exam convention matters: usually "how many can be added" means keeping one escape.

**Lesson.** An opcode field is not a fixed-size resource once escapes are allowed; the encoding tree trades operand fields for opcode depth.`,
      },
      {
        title: "Bytes, alignment and address-space size",
        body: `Place the 32-bit value \`0x12345678\` at byte address 100 and read it back.

**Byte layout.**

| address | big-endian | little-endian |
|---|---|---|
| 100 | 12 | 78 |
| 101 | 34 | 56 |
| 102 | 56 | 34 |
| 103 | 78 | 12 |

**Halfword at 100.** Big-endian reads bytes 100–101 as \`0x1234\`; little-endian treats the pair as least-significant-byte-first, so \`0x5678\`.

**Alignment.** The 4-byte word at 100 is aligned (100 mod 4 = 0); at 102 it is unaligned and may cost two bus cycles or trap.

**Address space.** With a 24-bit address bus and byte addressing: $2^{24}$ bytes = 16 MiB. If the machine were word-addressable with 4-byte words: $2^{24}$ words = 64 MiB.

**Array arithmetic.** An \`int\` array at 100 (4 bytes each): element 3 is at $100 + 4\\cdot3 = 112$, which is the indexed addressing mode with a scale of 4.

**Lesson.** Endianness is a byte-order convention, not a different integer; alignment and addressability decide the size of the space and the cost of access.`,
      },
      {
        title: "One expression in four instruction styles",
        body: `Compute $X = (A + B) \\cdot (C - D)$ in four instruction styles.

**3-address:** \`ADD R1,A,B\`; \`SUB R2,C,D\`; \`MUL X,R1,R2\` → 3 instructions.

**2-address:** \`MOV R1,A\`; \`ADD R1,B\`; \`MOV R2,C\`; \`SUB R2,D\`; \`MUL R1,R2\`; \`MOV X,R1\` → 6.

**1-address (accumulator):** \`LOAD A\`; \`ADD B\`; \`STORE T\`; \`LOAD C\`; \`SUB D\`; \`MUL T\`; \`STORE X\` → 7.

**0-address (stack):** \`PUSH A\`; \`PUSH B\`; \`ADD\`; \`PUSH C\`; \`PUSH D\`; \`SUB\`; \`MUL\`; \`POP X\` → 8.

**Checks.** The stack version is the postfix form \`A B + C D − *\`: evaluate left to right: (A+B), then (C−D), then multiply. The 2-address MUL overwrites R1, which is why the final MOV is needed. The 1-address accumulator needs a temporary T because the second subexpression overwrites the accumulator.

**Lesson.** More operands per instruction means fewer instructions, but also wider instructions and more register fields. The stack is the extreme: shortest instructions, most of them, and the simplest hardware.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). Which addressing mode requires two operand memory accesses?

(A) Direct
(B) Register indirect
(C) Indirect
(D) Indexed`,
        answer: `The correct choice is **(C): indirect**.

Indirect reads the pointer from memory to get the effective address, then reads the operand at that address: 2 accesses. Direct, register indirect and indexed each compute the EA without a memory read (from the instruction field, a register, or a sum), so they need 1.

Trap: register indirect looks like indirect but the pointer lives in a register, so it costs one access.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). An instruction \`LOAD R1, 100(R2)\` executes with R2 = 40 and M[140] = 89. The value loaded into R1 is

(A) 100
(B) 40
(C) 140
(D) 89`,
        answer: `The correct choice is **(D): 89**.

EA = 100 + 40 = 140, and the operand is M[140] = 89.

(A) is the displacement, (B) the register value, (C) the effective address itself. Trap: EA and operand are different objects; the instruction loads the content at the EA.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). In a machine where instructions may reference memory directly, how many instructions does X = A + B take in 3-address form versus 1-address (accumulator) form?

(A) 1 versus 3
(B) 2 versus 4
(C) 2 versus 2
(D) 3 versus 2`,
        answer: `The correct choice is **(A): 1 versus 3**.

3-address: \`ADD X, A, B\` names both sources and the destination in one instruction.
1-address: \`LOAD A\`; \`ADD B\`; \`STORE X\` (the accumulator is implicit), so three.

(B) would be true if the 3-address result had to be moved and the accumulator needed a temporary, but for this simple expression it does not. (C) and (D) reverse the relationship.

Trap: count the LOAD/STORE that the accumulator form forces, and remember that a register-only 3-address form would also need loads.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A byte-addressable machine has 32-bit addresses. Its address space is

(A) 4 GiB
(B) 4 MiB
(C) 32 GiB
(D) 4 G words of 32 bits`,
        answer: `The correct choice is **(A): 4 GiB**.

$2^{32}$ byte addresses = 4 GiB = 4 × 2³⁰ bytes. (D) confuses bytes with words: as 4-byte words it would be $2^{30}$ words = 1 G words. (B) is $2^{32}$ bits. Trap: address width counts addresses, and byte addressing makes each address one byte.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). On a little-endian machine, the 32-bit value 0x12345678 stored at address 100 puts

(A) 0x12 at address 100
(B) 0x78 at address 100
(C) 0x34 at address 100
(D) 0x78 at address 103`,
        answer: `The correct choice is **(B): 0x78 at address 100**.

Little-endian stores the least significant byte first: 100:78, 101:56, 102:34, 103:12. (A) is big-endian, (C) is the second byte, (D) is the big-endian placement of the low byte.

Trap: endianness changes byte order only; the numeric value is the same when loaded as a 32-bit word.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). The main advantage of PC-relative addressing for branch instructions is

(A) it needs no address field
(B) the target is computed relative to the instruction, so code is position-independent
(C) it is the fastest mode
(D) it allows two memory accesses`,
        answer: `The correct choice is **(B)**.

A relative displacement reaches the target from wherever the code is loaded, so a program works at any address without relocation (and the displacement field can be small). (A) is false: it still stores a displacement. (C) is false: it costs the same access as direct. (D) is false and undesirable.

Trap: the PC value used is the updated one (next instruction), not the branch's own address.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). An instruction format has 6-bit opcode, 5-bit Rd, 5-bit Rs and a 16-bit immediate. Its length is

(A) 16 bits
(B) 26 bits
(C) 32 bits
(D) 30 bits`,
        answer: `The correct choice is **(C): 32 bits**.

$6 + 5 + 5 + 16 = 32$. Field widths add; there is no overlap. (B) forgets one register field, (D) forgets the opcode. Trap: in a real format some fields are shared or absent per instruction type, but the maximum length must hold all of them.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A load–store ISA means

(A) every instruction can read memory operands
(B) only LOAD and STORE access memory; arithmetic uses registers
(C) memory is loaded into the cache only by stores
(D) the stack is the only memory`,
        answer: `The correct choice is **(B)**.

Load–store (register–register) ISAs keep memory access confined to explicit LOAD/STORE instructions, which makes instruction lengths regular and pipelines simpler. (A) describes a register–memory ISA (like x86's memory operands). (C) and (D) are nonsense.

Trap: an instruction that mentions memory in its addressing mode is not necessarily allowed in every ISA.
`,
      },
      {
        question: `GATE-style written question (2 marks). Trace: R1 = 0, R2 = 40, R3 = 60; M[40] = 12, M[100] = 206, M[140] = 89, M[206] = 17.
\`LOAD R1, 100(R2)\`; \`ADD R1, #25\`; \`STORE R1, @100\`.
Give the final registers and memory, and the total operand memory accesses.`,
        answer: `1. \`LOAD R1, 100(R2)\`: EA = 140, R1 = M[140] = 89. (1 access)

2. \`ADD R1, #25\`: R1 = 114. (0 accesses)

3. \`STORE R1, @100\`: pointer M[100] = 206, so EA = 206 and M[206] ← 114. (2 accesses: read pointer, write data)

Final: R1 = 114, R2 = 40, R3 = 60, M[206] = 114, M[140] = 89, M[40] = 12.

Total operand accesses: 1 + 0 + 2 = 3 (plus 3 instruction fetches if counted).

Trap: indirect STORE still needs the pointer read; do not count it as one access.
`,
      },
      {
        question: `GATE-style written question (2 marks). A 12-bit instruction has a 4-bit primary opcode and two 3-bit register fields.
(a) How many two-register operations can be encoded if every opcode is used directly?
(b) If 8 opcodes are reserved for two-register operations, how many one-register operations can be encoded by reusing the freed register field as an extension?
(c) If one of those is again an escape, how many zero-register operations?`,
        answer: `(a) 16 opcodes (one register field is unused? Actually with two register fields and a 4-bit opcode, $2^4 = 16$ distinct opcodes, each with $2^3 \\times 2^3$ operand combinations: 16 operation codes.)

(b) Remaining opcode values: $16 - 8 = 8$. Each frees one 3-bit register field, so $8 \\times 2^3 = 64$ one-register operations.

(c) Reserve one of the 64 as an escape: $63 \\times 2^3 = 504$ zero-register operations (or $64 \\times 8 = 512$ if the escape itself is counted at the next level).

Trap: bits freed at one level become opcode bits at the next; the total instruction length stays 12.
`,
      },
      {
        question: `GATE-style written question (2 marks). (a) Store 0x12345678 at address 100 on big- and little-endian machines. (b) Is a 4-byte access at 102 aligned? (c) A byte-addressable machine has a 20-bit address bus: how large is its address space, in bytes and in 4-byte words?`,
        answer: `(a) Big-endian: 100:12, 101:34, 102:56, 103:78. Little-endian: 100:78, 101:56, 102:34, 103:12.

(b) No: 102 mod 4 = 2, so it straddles two aligned words (it crosses the boundary at 104).

(c) $2^{20}$ bytes = 1 MiB; in 4-byte words, $2^{20}/4 = 2^{18} = 262144$ words.

Trap: alignment is about the address modulo the access size, and the address space size depends on addressability (bytes vs words).
`,
      },
      {
        question: `GATE-style written question (2 marks). Evaluate the postfix expression \`6 2 3 * − 4 +\` and convert \`(A − B) * (C + D)\` to postfix.`,
        answer: `**Evaluation:** push 6, 2, 3; \`*\` pops 3 and 2 → 6; push 6; \`−\` pops 6 and 2? The stack is [6, 6]; \`−\` pops top 6 and next 6 → 6 − 6 = 0; push 4; \`+\` → 0 + 4 = 4.
Careful with order: \`6 2 3 * −\` = 6 − (2·3) = 0. Then \`4 +\` = 4.

**Infix to postfix:** \`(A − B) * (C + D)\` → \`A B − C D + *\`.

Trap: for \`−\` the second pushed operand is the subtrahend: \`a b −\` is a − b. Evaluate on paper with a stack column.
`,
      },
      {
        question: `GATE-style written question (2 marks). A CISC machine averages 2.0 bytes per instruction and runs a program in 100 instructions with CPI 3 at 1 GHz. A RISC machine averages 4.0 bytes and needs 160 instructions at CPI 1.25 at 1.2 GHz. Compare code size and execution time.`,
        answer: `**Code size:** CISC $100 \\times 2 = 200$ bytes; RISC $160 \\times 4 = 640$ bytes. CISC is 3.2× smaller.

**Cycles:** CISC $100 \\times 3 = 300$; RISC $160 \\times 1.25 = 200$.

**Time:** CISC $300/10^{9}$ = 300 ns; RISC $200/1.2\\times10^{9}$ ≈ 166.7 ns. RISC is about 1.8× faster despite 1.6× more instructions, because its CPI and frequency are better.

Trap: comparing instruction counts alone (CISC has fewer) or bytes alone (CISC is smaller). Performance is cycles × cycle time, and the ISA affects both instructions and CPI.
`,
      },
    ],
    cheat: [
      `ISA = the contract: instructions, registers, data types, addressing modes, memory model, exceptions. The microarchitecture implements it; clock speed and cache size are not part of the ISA.`,
      `RISC: fixed length, load-store, many registers, simple modes. CISC: variable length, memory operands, rich modes. Neither wins by definition: time = IC × CPI × cycle time.`,
      `Machine state: GPRs, PC (next instruction), IR, MAR/MDR, SP, flags Z N C V. Push: SP ← SP − w, then M[SP] ← v. Pop: v ← M[SP], then SP ← SP + w.`,
      `Instruction = opcode + operand fields. 3-address OP d,s1,s2; 2-address OP d,s destroys d; 1-address uses the accumulator; 0-address uses the stack.`,
      `EA = the address the instruction actually uses; the operand is M[EA]. Immediate and register have no EA.`,
      `Direct EA = A. Indirect EA = M[A] (2 accesses). Register indirect EA = R. Indexed or base+disp EA = A + R. PC-relative EA = PC(next) + disp. Autoincrement EA = R, then R ← R + 1.`,
      `Operand access counts: immediate and register 0; direct, register indirect, indexed, base+disp, PC-relative, autoincrement 1; indirect 2. Add the instruction fetch if the question asks for total accesses.`,
      `Mode by job: constant → immediate; loop counter → register; global → direct; array element → indexed; struct field or stack frame → base + displacement; pointer → indirect or register indirect; list traversal → register indirect with autoincrement; branch → PC-relative; local → SP-relative.`,
      `Encoding: register field width = ⌈log₂(#registers)⌉; k-bit opcode → 2ᵏ operations; all field widths must sum to the instruction length.`,
      `Opcode expansion: reserve one opcode value as an escape and use freed register-field bits to extend the opcode; the space is layered (fewer operands, more operations).`,
      `Immediates: k bits means signed [−2ᵏ⁻¹, 2ᵏ⁻¹ − 1] or unsigned [0, 2ᵏ − 1]; sign-extend when mixed with a wider value.`,
      `Byte addressing: a w-byte word at a occupies a…a+w−1; aligned iff a mod w = 0; n address bits → 2ⁿ bytes. 2³² bytes = 4 GiB; as 4-byte words, 2³⁰ words.`,
      `Endianness: big = most significant byte at the lowest address; little = least significant first. The integer is unchanged; only byte order matters for casts, I/O and network data.`,
      `Array element i of a w-byte type at base B lives at B + i·w: indexed addressing with scale w. Struct fields add padding to preserve alignment.`,
      `Stack machine: postfix, 0-address. a b − means a − b (b is popped first). Expression tree: postfix = postorder, prefix = preorder, infix = inorder.`,
      `Instruction cycle: fetch (MAR ← PC, IR ← M[MAR], PC += size), decode, EA, operand fetch, execute, write back.`,
      `Memory accesses per instruction = instruction fetch + operand reads/writes; indirect adds one read.`,
      `Cycles = Σ CPIᵢ × countᵢ; time = cycles / clock. The ISA shapes instruction count and encoding size; the microarchitecture shapes CPI and clock rate.`,
      `Load-store ISA: only LOAD/STORE touch memory. Register-memory ISA: arithmetic can name memory operands.`,
      `Trap list: EA ≠ operand; indirect costs two accesses; PC-relative uses the updated PC; endianness does not change the value; unaligned accesses may fault; 2-address destroys a source; MOV/LOAD/STORE are real instructions.`,
      `Exam strategy: write the fields, compute the EA, count the accesses, evaluate the operand; for encoding add the widths; for endianness write bytes in address order; for stacks evaluate step by step.`,
    ],
    recap: `An ISA is the stable contract between software and hardware, and this chapter is its vocabulary. The machine state (registers, PC, stack pointer, flags) plus memory is what a program can see and change; everything else is implementation. Instruction formats decide how many operands are named explicitly: three-address is compact in instructions but wide in bits, while stack machines are the other extreme, with short instructions and a lot of them.

The effective address is the central idea. An operand may live in the instruction, a register, or memory, and the mode determines how the address is formed: direct, indirect, register indirect, indexed, base-displacement, PC-relative or autoincrement. Each mode trades instruction bits, memory accesses and flexibility, and each has a natural use, from array indexing to stack frames to branch targets. Keeping the EA distinct from the operand, and counting indirection correctly, prevents most mistakes.

Encoding ties the ISA to bits: opcode width, register field width and immediate range must sum to the instruction length, and escape opcodes let the space grow in layers. Byte addressing, endianness and alignment explain how data sits in memory and why the same integer looks different on different machines. Finally, the instruction cycle turns all of it into memory-access counts and timing, and the RISC/CISC comparison reminds us that performance is the product of instruction count, CPI and cycle time, not any one of them.`,
    code: {
      title: "Addressing, encoding and stack code as executable checks",
      language: "python",
      code: `"""ISA, instruction formats and addressing, run as executable checks.

Pure standard library: effective-address computation, bit-field budgets,
endianness via struct, a stack-machine evaluator, and instruction counting.
"""
import struct


def effective_address(mode, *, a=100, r2=40, r3=60, pc=150, disp=20, mem=None):
    """EA for the modes of the chapter (None when there is no memory address)."""
    mem = mem or {}
    if mode in ('immediate', 'register'):
        return None
    if mode == 'direct':
        return a
    if mode == 'indirect':
        return mem[a]
    if mode == 'regindirect' or mode == 'autoincrement':
        return r2
    if mode == 'indexed':
        return a + r2
    if mode == 'pcrelative':
        return pc + disp
    if mode == 'base':
        return r3 + a
    raise ValueError(mode)


def operand_accesses(mode):
    if mode in ('immediate', 'register'):
        return 0
    if mode == 'indirect':
        return 2
    return 1


def field_total(*widths):
    return sum(widths)


def stack_eval(expr):
    """Evaluate a postfix expression of integers."""
    stack = []
    for token in expr.split():
        if token.lstrip('-').isdigit():
            stack.append(int(token))
        else:
            b = stack.pop()
            a = stack.pop()
            if token == '+': stack.append(a + b)
            elif token == '-': stack.append(a - b)
            elif token == '*': stack.append(a * b)
            elif token == '/': stack.append(int(a / b))
            else: raise ValueError(token)
    assert len(stack) == 1, 'malformed expression'
    return stack[0]


def count_address_styles():
    """Instructions to compute X = A + B (memory operands allowed)."""
    return {'3-address': 1, '1-address': 3, '0-address': 4}


def endian(value, order):
    return struct.pack('>I' if order == 'big' else '<I', value)


def hex_bytes(raw):
    return ' '.join(f'{b:02X}' for b in raw)


# ---------------------------------------------------------------- checks

MEM = {100: 206, 206: 17, 40: 12, 140: 89}

# Effective addresses.
assert effective_address('direct', a=100) == 100
assert effective_address('indirect', a=100, mem=MEM) == 206
assert effective_address('regindirect', r2=40) == 40
assert effective_address('indexed', a=100, r2=40) == 140
assert effective_address('pcrelative', pc=150, disp=20) == 170
assert effective_address('base', a=100, r3=60) == 160
assert effective_address('immediate') is None and effective_address('register') is None

# Access counts.
assert [operand_accesses(m) for m in ('immediate', 'register', 'direct', 'indirect', 'indexed')] == [0, 0, 1, 2, 1]

# Field budget: a 32-bit R-format adds up exactly.
assert field_total(6, 5, 5, 5, 5, 6) == 32
assert field_total(6, 5, 5, 16) == 32

# Endianness.
assert hex_bytes(endian(0x12345678, 'big')) == '12 34 56 78'
assert hex_bytes(endian(0x12345678, 'little')) == '78 56 34 12'

# Stack evaluation.
assert stack_eval('3 4 + 5 *') == 35
assert stack_eval('6 2 3 * - 4 +') == 4
assert stack_eval('5 2 3 * -') == -1

# Instruction counts.
counts = count_address_styles()
assert counts['3-address'] < counts['1-address'] < counts['0-address']

print('EA table: indexed', effective_address('indexed', a=100, r2=40), '| indirect', effective_address('indirect', a=100, mem=MEM), '| PC-relative', effective_address('pcrelative', pc=150, disp=20))
print('accesses:', {m: operand_accesses(m) for m in ('immediate', 'direct', 'indirect', 'indexed')})
print('0x12345678 big-endian  :', hex_bytes(endian(0x12345678, 'big')))
print('0x12345678 little-endian:', hex_bytes(endian(0x12345678, 'little')))
print('postfix 6 2 3 * - 4 + =', stack_eval('6 2 3 * - 4 +'))
print('instructions for X = A + B:', counts)
print('all ISA checks passed')
`,
      explanation: `This script computes the chapter's effective addresses, counts operand accesses per mode, checks a 32-bit field budget, writes 0x12345678 in both byte orders with struct, evaluates postfix expressions, and counts instructions for X = A + B in the three address styles. Each block asserts its identity, so a mixed-up EA, an endianness slip or a wrong postfix order fails immediately.`,
    },
    diagram: {
      title: "Choosing an addressing mode",
      caption: "Ask what the operand names, then where its address comes from.",
      mermaid: `flowchart TD
S[What does the operand name?] --> V{Value fixed at assembly time?}
V -->|Yes| I[Immediate]
V -->|No| R{Already in a register?}
R -->|Yes| G[Register]
R -->|No| M{Where does the address come from?}
M -->|Instruction field| D[Direct]
M -->|Pointer in memory| N[Indirect: two accesses]
M -->|Register| P{What is the register for?}
P -->|Array index| X[Indexed]
P -->|Frame or struct base| B[Base plus displacement]
P -->|Pointer variable| Q[Register indirect]
P -->|Stack or list cursor| U[Autoincrement]
M -->|PC| C[PC-relative: branches]`,
    },
  },
  "gate-cs-computer-organization-and-architecture-alu-datapath-control-unit-how-a-cpu-carries-out-an-instruction": {
    intro: `A processor is two cooperating halves. The **datapath** contains everything that stores or transforms data: the register file, the ALU, the memories, the adders, and the multiplexers that route values between them. The **control unit** contains no data at all; it reads the instruction's opcode and fields and asserts the signals that tell the datapath what to do this cycle: which register to write, whether to read memory, which ALU operation to perform, which MUX input to select.

That split is the organising idea of this chapter. Once you can name the blocks and the control lines, any instruction becomes a trace: a path through the datapath with certain switches set. ADD, ADDI, LOAD, STORE and BEQ differ only in which path is taken and which signals are on, and the control table is just those traces written as a table. The same datapath serves them all; that is the economy of a stored-program machine.

The chapter then turns to time. A single-cycle design gives every instruction one clock period, so the clock must accommodate the slowest instruction, usually a load. Multi-cycle designs reuse the same hardware across phases, shortening the clock at the cost of more cycles per instruction. Pipelining overlaps instructions across stages. The hardware/control distinction survives all three, and the exam questions (control signals for an instruction, critical path, clock period, microprogrammed versus hardwired) all reduce to it. One interactive datapath is included: pick an instruction, step through the five stages, and watch the active blocks and control signals change.`,
    prereq: `This chapter assumes the digital-logic blocks and the ISA vocabulary from earlier chapters. Use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Gates and MUX | Read $Y = S'I_0 + SI_1$ | A MUX is an if statement in hardware |
| Adders | Add two $n$-bit numbers | Ripple carry: full adder chain |
| Flip-flops | Know edge-triggered storage | Registers update only on the clock edge |
| Two's complement | Negate and detect overflow | Carry into sign XOR carry out |
| Boolean algebra | Simplify ALU control expressions | Use K-maps for control truth tables |
| Registers | Read two registers, write one | The register file has two read ports and one write port |
| Memory | Distinguish address from data | MAR names the cell, MDR holds its contents |
| Clocking | Relate period, frequency, CPI | Time = cycles × period |

One warm-up in the chapter's language: an ALU with a control input is just a big MUX over several operations. Hold that picture: the datapath is mostly wires, MUXes and storage, and the control unit is the decision logic that sets their select lines.`,
    foundations: `Throughout, an instruction is \`IR\`, the program counter \`PC\`, the register file \`RF\` (two read ports, one write port), the arithmetic/logic unit \`ALU\`, instruction memory \`IM\` and data memory \`DM\`.

- **Datapath:** registers, ALU, memories, adders and MUXes that move and transform data.
- **Control unit:** combinational logic that maps the opcode (and funct) to control signals. Main control decodes the opcode; ALU control decodes \`ALUOp\` plus the funct field.
- **Control signals (single-cycle subset):** \`RegWrite\`, \`RegDst\` (rd vs rt), \`ALUSrc\` (register vs immediate), \`MemRead\`, \`MemWrite\`, \`MemToReg\` (ALU vs memory into the register file), \`Branch\`, \`PCSrc\`, \`ALUOp\`.
- **Stages:** IF fetch, ID decode/read registers, EX execute (ALU/address), MEM memory access, WB write back.
- **ALU flags:** zero ($Z$), sign/negative ($N$), carry ($C$), overflow ($V$).
- **Instruction classes:** R-type (register–register), I-type (immediate, load/store, branch), J-type (jump).
- **Timing:** clock period $T$; critical path is the longest register-to-register path through combinational logic. Single-cycle $T \\ge$ longest instruction path. CPI is cycles per instruction; in a single-cycle design CPI $= 1$ (every instruction takes one clock), yet the clock is slow.
- **Performance:** time $=$ instruction count $\\times$ CPI $\\times T$. Multi-cycle reduces $T$ and raises CPI; pipelining keeps $T$ short and approaches CPI $= 1$.
- **Notation:** \`R[d] ← value\` denotes a register write; \`M[a]\` a memory word; \`PC + 4\` the sequential next instruction for 32-bit fixed-length instructions.`,
    concepts: [
      {
        title: "From gates to a processor: datapath and control",
        body: `A processor is a datapath plus a control unit, and the cleanest way to understand any instruction is to separate the two questions: *what data moves* (datapath) and *which switches are set* (control).

**The datapath** holds the state and the operators: the program counter, the instruction memory, the register file, the ALU, the data memory, the adders and the multiplexers. It can compute many things depending on how its MUXes are configured. It never decides.

**The control unit** is combinational logic fed by the instruction's opcode and fields. It outputs the control signals: \`RegWrite\`, \`RegDst\`, \`ALUSrc\`, \`MemRead\`, \`MemWrite\`, \`MemToReg\`, \`Branch\`, \`PCSrc\`, \`ALUOp\`. It carries no data; it sets switches.

The design flow is therefore:
1. Design the datapath to support a class of instructions (one ALU, shared adders, shared memory ports).
2. For each instruction, trace which path the data should take.
3. From the traces, build the control truth table and minimise to get the control equations.

**Example.** \`ADD R1,R2,R3\` needs: read R2, R3; ALU add; write R1. So \`RegWrite = 1\`, \`RegDst = 1\` (destination is rd), \`ALUSrc = 0\` (second ALU operand from the register file), \`MemRead = MemWrite = Branch = 0\`, \`MemToReg = 0\` (write the ALU result), \`ALUOp = ADD\`. Every bit of that list is a statement about the path, not about the data.

> **Common trap.** Thinking the control unit computes the sum or knows the register values: it only asserts signals; the ALU does the arithmetic.

**Quick self-check.** Which control signals does \`STORE\` assert? \`MemWrite = 1\`, \`ALUSrc = 1\` (address = rs + imm), \`RegWrite = 0\`, \`Branch = 0\`, \`ALUOp = ADD\`.`,
      },
      {
        title: "The single-cycle datapath",
        body: `The single-cycle datapath executes a whole instruction between two clock edges.

\`\`\`widget
{"kind":"datapath"}
\`\`\`

**Try it.** Choose LOAD and step through the stages: fetch, decode, execute (address arithmetic), memory (read), writeback. Then choose BEQ and notice the memory stage does no data-memory access at all: the branch only uses the ALU's zero flag to choose the next PC.

**The five stages.**

1. **Fetch (IF):** $PC \\to$ instruction memory $\\to IR$; $PC \\leftarrow PC + 4$.
2. **Decode (ID):** read the register file at $rs$ and $rt$; sign-extend the immediate.
3. **Execute (EX):** the ALU computes arithmetic, logic or an address; the branch adder computes the target; \`ALUSrc\` chooses between the register value and the immediate.
4. **Memory (MEM):** data memory read (LOAD) or write (STORE); the branch decision selects the next PC.
5. **Writeback (WB):** the register file is written, with \`MemToReg\` choosing between the ALU result and the memory value.

**One clock, one instruction.** There are no registers between the stages, so the whole path must settle within one clock period. That is generous for an ADD and expensive for a LOAD, and the clock must accommodate the worst case. This is exactly why multi-cycle and pipelined designs exist.

> **Common traps.** Thinking every instruction uses every block (BEQ skips data memory and writeback); forgetting that the register write happens at the edge while reads are combinational; and mixing up which MUX selects what (\`RegDst\` picks the destination register, \`MemToReg\` picks the write data).

**Quick self-check.** For \`ADDI R1,R2,8\`, \`ALUSrc = 1\` and \`RegDst = 0\`; for \`ADD R1,R2,R3\`, both are 1/0 the other way (\`RegDst = 1\`, \`ALUSrc = 0\`).`,
      },
      {
        title: "Register file and timing",
        body: `The register file is the datapath's small, fast storage: typically 32 registers, **two combinational read ports** and **one edge-triggered write port**.

- Reads are asynchronous: put an address on \`RD1\`/\`RD2\` and the value appears after a propagation delay, with no clock involved.
- Writes are synchronous: when \`RegWrite = 1\`, at the clock edge the value on \`WD\` is stored into the register named by \`WR\`.

This asymmetry is what makes the single-cycle datapath work: within one cycle, the instruction reads its sources, computes, and presents the destination and result; the edge at the end commits the write. Reading and writing the same register in the same cycle is defined: the read returns the **old** value, because the write happens at the edge (this is why software must not rely on \`ADD R1,R1,R1\` seeing the new value in the same instruction).

The register file is built from an array of flip-flops or latches plus two large read MUXes (one per port) and a write decoder. Its cost scales as (number of registers) × (word width) flip-flops, plus the MUX trees, which is why more registers means slower reads and wider instruction fields.

\`RegWrite\` is the single write-enable; \`RegDst\` chooses whether the destination index comes from \`rt\` or \`rd\`. A write with \`RegWrite = 0\` does nothing, which is why instructions like STORE and BEQ leave the register file unchanged.

> **Common traps.** Treating a read as a clocked operation; expecting a same-cycle write to be visible to that cycle's read; and forgetting that R0 is often hard-wired to zero in some ISAs (MIPS), which the datapath must enforce.

**Quick self-check.** If R2 = 7 and \`ADD R2,R1,R3\` is in the execute stage, the register file still returns 7 for R2 until the next edge; only then does the write become visible.`,
      },
      {
        title: "The ALU: operations and flags",
        body: `The ALU is the datapath's calculator: a combinational block that performs several operations and selects one under a control input.

**Operations.** Typical: AND, OR, XOR, NOT/NOR, ADD, SUB, SLT (set less than), and shifts. A one-bit ALU is a MUX of gate-level results; a $w$-bit ALU chains carry between bit slices for addition and subtraction and shares the same adder for both (subtraction is $A + \\overline{B} + 1$).

**SLT.** Compute $A - B$, then take the sign bit (for signed) or the borrow (for unsigned): the result is 1 when $A < B$, packed into the least significant bit with zeros elsewhere.

**Flags.**
- zero $Z$: all result bits are 0 (used by branches);
- negative/sign $N$: the result's MSB;
- carry $C$: carry out of the adder (unsigned overflow);
- overflow $V$: signed overflow, carry into sign XOR carry out.

**ALU control.** The main control produces a coarse \`ALUOp\` (e.g., "add for loads/stores", "subtract for branches", "look at funct for R-type"), and ALU control combines it with the funct field to pick the exact operation. For example: \`ALUOp = 00\` → ADD (address arithmetic), \`01\` → SUB (branch), \`10\` → use funct (ADD/SUB/AND/OR/SLT).

**Example.** $A = 0110$ (6), $B = 0011$ (3): ADD gives 1001 (9), SUB gives 0011 (3) with $Z = 0$, AND gives 0010, SLT (signed) gives 0 because $6 > 3$; with $A = 0011, B = 0110$, SLT gives 1.

> **Common traps.** Confusing carry with overflow (unsigned versus signed), and forgetting that the zero flag is the result of the ALU operation, not of the operand comparison unless the ALU is subtracting.

**Quick self-check.** To implement \`BEQ R1,R2\`, the ALU must subtract and test $Z$; \`Branch = 1\`, and \`PCSrc = Branch AND Z\`.`,
      },
      {
        title: "ALU control: two-level decoding",
        body: `Main control decodes the opcode into a coarse \`ALUOp\`, and ALU control turns that plus the funct field into the exact ALU operation.

**Two-level scheme.** Main control cannot see enough of the instruction to choose ADD versus SUB for R-type (the opcode is the same); the funct field disambiguates. So:

| ALUOp | meaning | ALU operation |
|---|---|---|
| 00 | address arithmetic (lw/sw) | ADD |
| 01 | branch compare | SUB |
| 10 | R-type: look at funct | ADD / SUB / AND / OR / SLT |

For R-type, funct \`100000\` → ADD, \`100010\` → SUB, \`100100\` → AND, \`100101\` → OR, \`101010\` → SLT (the standard MIPS codes).

**Implementation.** ALU control is a small combinational function, e.g. a 4-bit output \`(op2, op1, op0)\` from \`(ALUOp1, ALUOp0, funct1, funct2)\` after choosing the informative funct bits. A K-map per output bit gives the equations, exactly like any other control logic.

**Why two levels?** It separates "what class of instruction" (decode once, shared) from "which variant" (only for R-type), and it keeps the main control table small.

> **Common traps.** Giving \`lw\`/\`sw\` a SUB (the address needs ADD), and giving \`beq\` an ADD (the comparison needs SUB to set the zero flag). Also, SLT must be signed for \`slt\` and unsigned for \`sltu\`, using different bits of the subtraction result.

**Quick self-check.** For \`BEQ\`, \`ALUOp = 01\`, so the ALU subtracts and \`Z\` reports whether the registers were equal.`,
      },
      {
        title: "Main control and the control-signal table",
        body: `Main control is the instruction decoder's output table: one row per instruction class, one column per control signal.

| instruction | RegWrite | RegDst | ALUSrc | MemRead | MemWrite | MemToReg | Branch | ALUOp |
|---|---|---|---|---|---|---|---|---|
| R-type (ADD, SUB, AND, OR, SLT) | 1 | 1 | 0 | 0 | 0 | 0 | 0 | 10 |
| LW | 1 | 0 | 1 | 1 | 0 | 1 | 0 | 00 |
| SW | 0 | x | 1 | 0 | 1 | x | 0 | 00 |
| BEQ | 0 | x | 0 | 0 | 0 | x | 1 | 01 |
| ADDI | 1 | 0 | 1 | 0 | 0 | 0 | 0 | 00 |

**Reading the rows.**
- Only instructions that write a register set \`RegWrite\` (R-type, LW, ADDI).
- \`RegDst = 1\` only for R-type, where the destination is \`rd\`; loads and immediates write \`rt\`.
- \`ALUSrc = 1\` whenever the second ALU operand is the immediate (LW, SW, ADDI), and 0 when it is a register (R-type, BEQ).
- \`MemRead\`/\`MemWrite\` identify the data-memory operation.
- \`MemToReg = 1\` only for LW (the loaded value goes to the register file).
- \`Branch = 1\` only for BEQ.
- \`ALUOp\` distinguishes address arithmetic (00), comparison (01) and R-type (10).

**Don't-cares.** For SW, \`RegDst\` and \`MemToReg\` do not matter because \`RegWrite = 0\`. Writing x lets the minimiser choose either value, which can simplify the equations; a careless x can also create a wrong signal if another instruction shares the term.

> **Common traps.** Setting \`MemRead\` and \`MemWrite\` together (a real conflict in a single-ported memory), and forgetting \`RegWrite = 0\` for STORE.

**Quick self-check.** Which row has \`MemToReg = 1\`? Only LW, because only it writes memory data into a register.`,
      },
      {
        title: "Multiplexers as routing",
        body: `Multiplexers are the datapath's switches, and the control signals are their select lines. Four matter most in the single-cycle design:

- **\`RegDst\`** selects the write-register index: 0 → \`rt\` (used by LW and ADDI), 1 → \`rd\` (R-type).
- **\`ALUSrc\`** selects the ALU's second operand: 0 → register file read data 2, 1 → sign-extended immediate (LW/SW address, ADDI).
- **\`MemToReg\`** selects what is written back: 0 → ALU result, 1 → data-memory output (LW only).
- **\`PCSrc\`** selects the next PC: 0 → PC + 4, 1 → branch target. Usually \`PCSrc = Branch AND Z\`, so the branch MUX only switches when a BEQ is taken.

Each MUX adds a small delay to its path, and each select line is one more bit of the control word. The control word for an instruction is exactly the tuple of all select lines plus the enables (\`RegWrite\`, \`MemRead\`, \`MemWrite\`).

**A routing mistake in words:** if \`RegDst\` were 0 for an R-type ADD, the sum would be written into the register named by \`rt\` instead of \`rd\`, silently corrupting a different register. The arithmetic would be right and the destination wrong: the classic datapath bug.

> **Common traps.** Reversing a select convention (0 = first input, always); forgetting \`PCSrc\` is a *function* of \`Branch\` and \`Z\`, not an independent control bit; and ignoring MUX delay in the critical path.

**Quick self-check.** For \`LW R1, 8(R2)\`: \`RegDst = 0\` (write R1 = rt), \`ALUSrc = 1\` (address), \`MemToReg = 1\` (write the loaded word).`,
      },
      {
        title: "Instruction traces: ADD, ADDI, LOAD, STORE, BEQ",
        body: `The same datapath serves every instruction; only the path and the switches change. With R1 = 5, R2 = 7, R3 = 9 and M[15] = 42:

| instruction | EX (ALU) | MEM | WB |
|---|---|---|---|
| \`ADD R1,R2,R3\` | $7 + 9 = 16$ | idle | \`R1 ← 16\` |
| \`ADDI R1,R2,8\` | $7 + 8 = 15$ | idle | \`R1 ← 15\` |
| \`LW R1,8(R2)\` | $7 + 8 = 15$ | read \`M[15] = 42\` | \`R1 ← 42\` |
| \`SW R1,8(R2)\` | $7 + 8 = 15$ | write \`M[15] ← 5\` | none |
| \`BEQ R1,R2,2\` | $5 - 7 = -2$ | $Z = 0$: not taken | none |

**What changes between rows.**
- \`ADD\` uses \`RegDst = 1\` and \`MemToReg = 0\`; \`ADDI\` and \`LW\` use \`RegDst = 0\` and \`ALUSrc = 1\`.
- \`SW\` computes the same address as \`LW\` but writes memory and skips writeback.
- \`BEQ\` performs no memory access at all: the "MEM" stage is only the PC decision.

**What stays the same.** Fetch and decode are identical for all five: PC → instruction memory, read two registers, sign-extend. That regularity is what makes a pipeline possible later.

> **Common traps.** Assuming the memory stage always accesses memory (it does not for R-type or BEQ), and assuming the writeback register is always \`rt\` (it is \`rd\` for R-type).

**Quick self-check.** After \`SW R1,8(R2)\`, M[15] = 5 and no register changed. After \`LW R1,8(R2)\` on a fresh state, R1 = 42 and M is unchanged.`,
      },
      {
        title: "Branches and PC update",
        body: `Control flow is the only place where the datapath writes the PC conditionally.

**The machinery.** A separate adder computes the branch target as \`PC + 4 + (offset << 2)\` (the offset is in words, the PC is in bytes, hence the shift). A MUX chooses between \`PC + 4\` and the target, controlled by \`PCSrc = Branch AND Z\`.

**Taken versus not taken.** For \`BEQ R1,R2,offset\`: the ALU subtracts, \`Z = 1\` iff R1 = R2. If taken, the next PC is the target; if not, \`PC + 4\`. Jumps use a separate path (concatenating PC high bits with the instruction's jump field) and set \`PCSrc\` unconditionally.

**Delay.** The branch decision is on the critical path for BEQ: PC → instruction memory → register file → ALU → zero → MUX → PC. That long chain is why later designs compute the condition earlier or predict it.

**Study the numbers.** PC = 100, offset = 2 words: target = $100 + 4 + 8 = 112$. With $Z = 0$ the next PC is 104; with $Z = 1$ it is 112.

> **Common traps.** Forgetting the \`<< 2\` (word offset to byte address); adding the offset to PC instead of PC + 4 (the offset is relative to the next instruction); and treating \`PCSrc\` as a direct control bit when it is a function of \`Branch\` and \`Z\`.

**Quick self-check.** \`BNE\` is the same datapath with \`PCSrc = Branch AND NOT Z\`; the only change is inverting the condition in the control.`,
      },
      {
        title: "Single-cycle timing and the critical path",
        body: `In a single-cycle design the clock must fit the slowest instruction.

**The paths.** List each instruction's register-to-register path and sum the block delays.
- ADD: PC → IM → RF → ALU → MUX → RF setup.
- LW: PC → IM → RF → ALU → DM → MUX → RF setup (the longest, because it crosses data memory).
- BEQ: PC → IM → RF → ALU → gate → MUX → PC setup.

**Numbers.** Take IM = 200 ps, RF read = 100 ps, ALU = 150 ps, DM = 250 ps, MUX/adder = 30/100 ps, register setup = 20 ps, clock-to-Q = 30 ps.
- ADD: $30 + 200 + 100 + 150 + 30 + 20 = 530$ ps.
- LW: $30 + 200 + 100 + 150 + 250 + 30 + 20 = 780$ ps.
- Clock period $T = 780$ ps (the worst), $f \\approx 1.28$ GHz.

**The critique.** Every instruction pays for the load's memory path, even ADD (which waits 250 ps for nothing). CPI is 1, but the period is set by the worst case. This is the single-cycle trade-off: simple control, wasteful time.

> **Common traps.** Using the average instruction path instead of the maximum, and forgetting the register setup and clock-to-Q overhead around the combinational path.

**Quick self-check.** If the data memory were removed (a register-only machine), the period would drop to the ADD path, 530 ps, and the frequency would rise to about 1.89 GHz.`,
      },
      {
        title: "Multi-cycle: reuse and shorter clocks",
        body: `Multi-cycle design splits one instruction across several shorter clocks.

**Structure.** Add registers between the stages: \`IR\` after fetch, \`A/B\` after decode, \`ALUOut\` after execute, \`MDR\` after memory. Each cycle does one stage and the clock is the maximum *stage* delay, not the sum of all stages. One memory can be reused for fetch and data access in different cycles.

**Numbers.** With the delays from the previous section the longest stage is data memory at 250 ps, so $T \\approx 250 + 20 = 270$ ps ($\\approx 3.7$ GHz) versus 780 ps single-cycle.

**Cycles per instruction (CPI).**
- ADD: fetch, decode, execute, writeback = 4.
- LW: 5 (memory instead of/in addition to writeback).
- SW: 4.
- BEQ: 3 (no writeback).

So CPI > 1, and the average depends on the instruction mix: e.g., 50% ADD, 25% LW, 15% SW, 10% BEQ gives $0.5\\cdot4 + 0.25\\cdot5 + 0.15\\cdot4 + 0.1\\cdot3 = 4.6$.

**Is it faster?** Time per instruction $\\approx$ CPI $\\times T$. Multi-cycle: $4.6 \\times 270 \\approx 1242$ ps. Single-cycle: $1 \\times 780 = 780$ ps. **Single-cycle wins here**, because the overhead of extra cycles outweighs the shorter clock when the stages are unbalanced and the average CPI is high. Multi-cycle helps when instruction paths vary a lot and the clock is much shorter; pipelining is what actually delivers both short clock and CPI near 1.

> **Common traps.** Assuming "more cycles but shorter clock" is automatically faster, and forgetting that the control unit is now a state machine that decides which stage runs next.

**Quick self-check.** With $T = 270$ ps and average CPI 4.6, the multi-cycle machine executes about $1/1242\\text{ ps} \\approx 0.81$ billion instructions per second; the single-cycle machine about $1/780 \\approx 1.28$ billion.`,
      },
      {
        title: "Hardwired versus microprogrammed control",
        body: `The control unit can be built two ways.

**Hardwired control.** Combinational logic (gates or a PLA) maps the opcode, funct and flag bits to control signals. It is fast (a few gate delays) and standard in RISC designs, but every change in the instruction set means redesigning the logic, and complex instruction sets produce large, irregular equations.

**Microprogrammed control.** The control signals for each step are stored as *microinstructions* in a control store (ROM). A micro-PC sequences through them, with fields that set control lines, choose the next microinstruction, and test conditions. Changing the instruction set means rewriting the microcode, not the gates: flexible, regular, and the classic approach for CISC (and the exam's favourite size-counting question).

**Horizontal versus vertical microcode.**
- *Horizontal*: each control signal gets its own bit. Word width = number of signals (e.g., 8 signals), store = 8 bits × (number of microinstructions). Fast, no decoding, wide.
- *Vertical*: signals are encoded into a smaller field (e.g., 3 bits for 8 signals). Word = 3 bits + sequencing bits, but more microinstructions are needed because only one signal group is set per word.

Example: 8 signals and 5 microinstructions. Horizontal: $8 \\times 5 = 40$ bits. Vertical with a 3-bit micro-op plus a 2-bit next-state: $5 \\times 5 = 25$ bits, but if each micro-op sets only one signal you need up to 8 words per original step, so total bits depend on the encoding scheme.

> **Common traps.** Counting only the control field and forgetting the sequencing/condition fields, and assuming microprogrammed always means slower (it adds a control-store access, but hardwired logic can also be deep).

**Quick self-check.** With 10 signals and 6 states, a horizontal control store is 60 bits; a vertical encoding with a 4-bit micro-op field and 3-bit sequencing is $6 \\times 7 = 42$ bits.`,
      },
      {
        title: "Pipelining preview and exam traps",
        body: `The datapath can be split into stages with registers between them, so several instructions are in flight at once: **pipelining**.

**Ideal speedup.** With $k$ balanced stages, one instruction finishes every cycle once the pipeline is full. For $n$ instructions the time is $(k + n - 1)T/k$ versus $nT$ single-cycle, so the speedup approaches $k$ for large $n$. The clock is set by the slowest stage ($T/k$ when balanced), not the sum.

**Hazards** stop the ideal from being reached:
- **Structural:** two stages want the same resource (e.g., one memory for fetch and data). Fix: separate instruction/data memories or stalls.
- **Data (RAW):** an instruction reads a register before an earlier one writes it. Fix: forwarding (bypass), or stalls when forwarding is impossible (load-use).
- **Control:** the next instruction depends on a branch. Fix: stall, flush, or predict.

**CPI with hazards:** CPI $= 1 +$ average stalls per instruction. Speedup $= \\frac{k}{1 + \\text{stalls}}$ roughly.

**This chapter's part.** The single-cycle datapath is the base that pipelining slices; the control signals stay the same, but they now travel with each instruction through pipeline registers.

> **Common traps.** Thinking pipelining reduces instruction latency (it increases it: $k$ cycles each, though throughput improves), and thinking more stages always help (diminishing returns plus more hazard overhead).

**Quick self-check.** A 5-stage pipeline with 20% branch instructions that cost 2 cycles each when mispredicted and no data stalls has CPI $= 1 + 0.2\\cdot2 = 1.4$, speedup $\\approx 5/1.4 \\approx 3.6$ over single-cycle at the same total path delay.`,
      },
    ],
    worked: [
      {
        title: "Tracing ADD through the control choices",
        body: `Trace \`ADD R3, R1, R2\` with R1 = 5, R2 = 7.

**Fields.** rs = R1, rt = R2, rd = R3, funct = ADD.

**Control choices.**
- \`RegWrite = 1\` (a register is written).
- \`RegDst = 1\` (destination is rd = R3, not rt).
- \`ALUSrc = 0\` (the second ALU operand is the register value 7, not an immediate).
- \`MemRead = MemWrite = Branch = 0\`.
- \`MemToReg = 0\` (write the ALU result, not memory).
- \`ALUOp = 10\`, and funct = ADD → ALU control selects ADD.

**Stage trace.**
1. Fetch: IR ← \`ADD R3,R1,R2\`; PC ← 104.
2. Decode: read R1 = 5, R2 = 7.
3. Execute: ALU computes $5 + 7 = 12$.
4. Memory: idle.
5. Writeback: R3 ← 12.

**What would break it.** Setting \`RegDst = 0\` writes 12 into R2 instead of R3; setting \`MemToReg = 1\` writes memory data instead of 12. The arithmetic is right in both cases; the routing is wrong.

**Lesson.** For R-type instructions the control is uniform except for the ALU operation, which comes from the funct field.`,
      },
      {
        title: "LOAD and STORE: shared address, different data",
        body: `Trace \`LW R1, 8(R2)\` and \`SW R1, 8(R2)\` with R2 = 7, R1 = 5, M[15] = 42.

**Shared part.** Both compute the address in the ALU: \`ALUSrc = 1\` selects the immediate 8, and \`ALUOp = ADD\` gives $7 + 8 = 15$. Both use \`RegDst = 0\` and the same address path. The execute stage is identical.

**Where they diverge.**
- \`LW\`: \`MemRead = 1\` (read M[15] = 42), \`MemToReg = 1\`, \`RegWrite = 1\` → R1 ← 42. \`MemWrite = 0\`.
- \`SW\`: \`MemWrite = 1\`, \`MemRead = 0\`, \`RegWrite = 0\` → M[15] ← 5. The data written comes from the register file's second read port, not from the ALU.

**After each.**
- LW: R1 = 42, M[15] = 42 unchanged.
- SW: M[15] = 5, R1 = 5 unchanged.

**Lesson.** Address arithmetic is shared, but the *direction* of the data flow and the write enables differ: \`MemToReg\` chooses the writeback source for loads, while stores write the register value to memory. \`RegWrite\` is the switch that decides whether the register file is touched at all.`,
      },
      {
        title: "Bounding the single-cycle clock",
        body: `Bound the single-cycle clock from the block delays IM = 200, RF read = 100, ALU = 150, DM = 250, MUX = 30, adder = 100, register setup = 20, clock-to-Q = 30 (all ps).

**ADD:** PC → IM → RF → ALU → MUX → RF.
$30 + 200 + 100 + 150 + 30 + 20 = 530$ ps.

**LW:** PC → IM → RF → ALU → DM → MUX → RF.
$30 + 200 + 100 + 150 + 250 + 30 + 20 = 780$ ps.

**BEQ:** PC → IM → RF → ALU → zero gate → MUX → PC.
$30 + 200 + 100 + 150 + 15 + 30 + 20 = 545$ ps.

**Clock:** $T = \\max(530, 780, 545) = 780$ ps for the slowest instruction, so $f \\approx 1.28$ GHz even though ADD would run at 1.89 GHz.

**Cost:** the load's data-memory path is paid by every instruction. If the memory were pipelined into its own cycle (multi-cycle), the clock could shrink, at the price of more cycles per instruction.

**Lesson.** The single-cycle period is set by the worst instruction, not the average, and the memory path dominates.`,
      },
      {
        title: "A load through five cycles",
        body: `Walk \`LW\` through five cycles and price the multi-cycle clock (same delays as before: IM 200, RF 100, ALU 150, DM 250, MUX 30, setup 20, c2q 30).

**Cycles.**
1. Fetch: IM read, PC + 4.
2. Decode: RF read, sign-extend.
3. Execute: ALU address.
4. Memory: DM read.
5. Writeback: RF write.

**Multi-cycle clock:** the longest single stage is DM at 250 ps, plus register overhead 20 → $T \\approx 270$ ps. A LOAD takes 5 cycles $\\approx 1350$ ps, slower than the 780 ps single-cycle LOAD! The advantage is that a short instruction (ADD, 4 cycles = 1080 ps) also pays more than its single-cycle 530 ps.

**So why multi-cycle?** It uses one memory and one ALU instead of separate ones, it handles variable-latency instructions naturally, and it is the conceptual stepping stone to pipelining. Speed is not guaranteed: with CPI > 1 and unbalanced stages, multi-cycle can lose.

**Pipelining** is what recovers speed: keep the 270 ps clock but overlap instructions so the throughput approaches one instruction per cycle.

**Lesson.** Shorter clock is not the same as faster program: compare CPI × T.`,
      },
      {
        title: "Sizing horizontal and vertical control stores",
        body: `Size a control store for 10 control signals and 6 states (microinstructions).

**Horizontal encoding:** one bit per signal. Width = 10 bits, depth = 6 → **60 bits** total. Fast (no decoding) but wide.

**Vertical encoding:** encode the signals into a 4-bit micro-op field (16 codes) plus a 3-bit next-state field. Width = 7 bits, depth = 6 → **42 bits** total. Narrower, but each word can express only one of the 16 micro-operations, so some states must be split across several microinstructions.

**If each original state needs 2 vertical words on average:** depth 12 × 7 = 84 bits, now worse than horizontal. The comparison depends on how much parallelism each state needs.

**Trade-offs.** Horizontal: wide store, few words, maximum parallelism per word. Vertical: narrow store, more words, needs decoding logic. Real designs use a hybrid (fields for groups of signals that are set together).

> **Common traps.** Forgetting the sequencing bits, and comparing widths without comparing depths.

**Quick self-check.** 8 signals, 5 states: horizontal 40 bits; vertical with 3-bit micro-op + 2-bit next-state = 25 bits, but if each state needs 3 words, 15 × 5 = 75 bits.`,
      },
      {
        title: "ALU cases: logic, shifts and overflow",
        body: `Evaluate the ALU on three pairs at 4 bits.

**A = 0110 (6), B = 0011 (3):**
- ADD: 1001 = 9, C = 0, V = 0.
- SUB: 0011 = 3, Z = 0.
- AND: 0010, OR: 0111, XOR: 0101.
- SLT signed: 0 (6 > 3); SLT unsigned: 0.

**A = 1111 (−1), B = 0001 (1):**
- ADD: 0000, Z = 1, C = 1, V = 0. The unsigned reading 15 + 1 wraps to 0; the signed reading −1 + 1 = 0 is correct.
- SUB: 1110 = −2, V = 0.
- SLT signed: 1 (−1 < 1); SLT unsigned: 0 (15 > 1). The same subtraction, different interpretation of the sign bit.

**A = 0111 (7), B = 0001 (1):**
- ADD: 1000 = −8 signed, V = 1 (positive + positive = negative), C = 0. The signed result is wrong; unsigned 8 is fine.

**Shifts:** logical left of 1011 is 0110 (the top bit is lost); arithmetic right of 1010 gives 1101 (−6 → −3) while a logical right gives 0101 (10 → 5).

**Lesson.** Every ALU operation produces one bit vector plus flags, and the *interpretation* (signed vs unsigned) decides which flags are meaningful.`,
      },
      {
        title: "Taken and not-taken branches",
        body: `Trace a taken and a not-taken branch with PC = 100 and a 2-word offset.

**Target:** $PC + 4 + 2\\cdot4 = 100 + 4 + 8 = 112$.

**Taken (R1 = R2):** the ALU subtracts, $Z = 1$, so \`PCSrc = Branch AND Z = 1\` and the next PC is the target, **112**. The instruction at 104 is skipped.

**Not taken (R1 ≠ R2):** $Z = 0$, \`PCSrc = 0\`, and the next PC is **104** (the sequential instruction).

**Negative offset:** offset = −3 words gives $100 + 4 - 12 = 92$, a backward branch (loops).

**Note the PC arithmetic.** The offset is relative to $PC + 4$ (the next instruction), because the PC has already advanced during the fetch. This is the same convention as PC-relative addressing in the previous chapter.

**Lesson.** The branch datapath is small: one adder for the target, one gate combining \`Branch\` and \`Z\`, one MUX for the PC. The expensive part is the delay of computing \`Z\` before the PC can be updated.`,
      },
      {
        title: "ADDI versus LW control words",
        body: `Compare the control words of \`ADDI R1, R2, 8\` and \`LW R1, 8(R2)\`.

| signal | ADDI | LW |
|---|---|---|
| RegWrite | 1 | 1 |
| RegDst | 0 | 0 |
| ALUSrc | 1 | 1 |
| MemRead | 0 | 1 |
| MemWrite | 0 | 0 |
| MemToReg | 0 | 1 |
| Branch | 0 | 0 |
| ALUOp | 00 | 00 |

**Shared:** both write \`rt\` (\`RegDst = 0\`), both use the immediate (\`ALUSrc = 1\`), and both do address-like arithmetic (\`ALUOp = 00\`).

**Different:** LW reads data memory and writes the loaded value back (\`MemRead = 1\`, \`MemToReg = 1\`), while ADDI writes the ALU result (\`MemToReg = 0\`).

**Implication.** The two instructions differ in exactly two control bits; a control unit bug in either silently turns one into the other (or into a corrupt hybrid). This is why the control table deserves a careful K-map.

**Quick check.** If \`MemToReg\` were stuck at 1, ADDI would write memory data at address 15 into R1 instead of 15 itself.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). The control unit of a processor

(A) stores the operands of instructions
(B) asserts control signals that configure the datapath
(C) performs the arithmetic operations
(D) holds the program counter`,
        answer: `The correct choice is **(B)**.

Control decodes the instruction and sets enables and MUX selects (\`RegWrite\`, \`ALUSrc\`, \`MemRead\`, …). (A) is the register file/memory, (C) the ALU, (D) the PC, all datapath state. Trap: control carries no data; it only decides routes and operations.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). For \`ADD R1, R2, R3\`, the value of \`RegDst\` is

(A) 0
(B) 1
(C) don't care
(D) undefined`,
        answer: `The correct choice is **(B): 1**.

R-type instructions write \`rd\` (R1), so \`RegDst = 1\` selects rd over rt. (A) would write rt (R3), the classic silent destination bug. Trap: \`RegDst\` matters only when \`RegWrite = 1\`; for STORE it is a don't-care.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which instruction requires \`MemToReg = 1\`?

(A) ADD
(B) LW
(C) SW
(D) BEQ`,
        answer: `The correct choice is **(B): LW**.

Only a load writes memory data into the register file. ADD writes the ALU result (0), SW writes no register at all (don't care), BEQ writes nothing (don't care).

Trap: \`MemToReg\` selects the writeback source; it is irrelevant when \`RegWrite = 0\`.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). In a single-cycle implementation the clock period is determined by

(A) the average instruction path
(B) the longest instruction path
(C) the shortest instruction path
(D) the register file delay alone`,
        answer: `The correct choice is **(B)**.

All instructions take one cycle, so the period must accommodate the slowest (typically LW). (A) would be optimistic and fail the load; (C) is the contamination delay, the opposite concern; (D) is one component, not the whole path.

Trap: single-cycle has CPI = 1 but a large period; multi-cycle has a smaller period and CPI > 1.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). In a single-cycle datapath the register file

(A) performs clocked reads and combinational writes
(B) performs combinational reads and a clocked write
(C) is entirely combinational
(D) is entirely clocked`,
        answer: `The correct choice is **(B)**.

Read ports are asynchronous (address in → data out), while the write happens at the clock edge gated by \`RegWrite\`. That is what lets one cycle read old values, compute, and commit the new value at the edge.

(A) is the reverse; (C) ignores the storage; (D) would waste the whole cycle waiting for reads. Trap: a same-cycle read of a written register returns the old value.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A multi-cycle implementation compared with a single-cycle one usually has

(A) a shorter clock period and a higher CPI
(B) a longer clock period and a lower CPI
(C) the same clock and the same CPI
(D) a shorter clock and a lower CPI`,
        answer: `The correct choice is **(A)**.

Splitting execution into stages makes the clock fit the longest stage (shorter) but each instruction uses several cycles (CPI > 1). Whether it is faster overall depends on CPI × T.

(C) describes a re-implementation; (D) would be pipelining, where both improve through overlap (CPI near 1 with a short clock). Trap: shorter clock is not automatically faster.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A horizontal microprogrammed control store for 10 control signals and 6 microinstructions needs

(A) 16 bits
(B) 60 bits
(C) 42 bits
(D) 6 bits`,
        answer: `The correct choice is **(B): 60 bits**.

Horizontal encoding gives one bit per signal: $10 \\times 6 = 60$. (C) 42 would be a vertical encoding with a 4-bit micro-op and 3-bit sequencing. (A) and (D) ignore the dimensions. Trap: horizontal is width-heavy, vertical is depth-heavy.
`,
      },
      {
        question: `GATE-style written question (2 marks). Give every control signal (\`RegWrite\`, \`RegDst\`, \`ALUSrc\`, \`MemRead\`, \`MemWrite\`, \`MemToReg\`, \`Branch\`, \`ALUOp\`) for \`SW R1, 8(R2)\`, and explain each value.`,
        answer: `\`STORE R1, 8(R2)\`:

| signal | value | why |
|---|---|---|
| RegWrite | 0 | no register is written |
| RegDst | x | irrelevant: RegWrite = 0 |
| ALUSrc | 1 | address = R2 + immediate 8 |
| MemRead | 0 | memory is written, not read |
| MemWrite | 1 | store the register value |
| MemToReg | x | irrelevant: no writeback |
| Branch | 0 | not a branch |
| ALUOp | 00 | address arithmetic: ADD |

Trap: STORE computes an address with the ALU but never writes the register file, and the data written to memory is the register value, not the ALU output.
`,
      },
      {
        question: `GATE-style written question (2 marks). With R1 = 5, R2 = 7 and a 32-bit datapath, trace \`ADD R3, R1, R2\`: give the read values, ALU result, write register and final register state.`,
        answer: `Decode: rs = R1 = 5, rt = R2 = 7, rd = R3.
- Register file reads: 5 and 7 (combinational).
- \`ALUSrc = 0\`, so the ALU operands are 5 and 7; \`ALUOp = 10\` with funct ADD → $5 + 7 = 12$.
- \`RegDst = 1\` selects rd = R3; \`MemToReg = 0\` selects the ALU result; \`RegWrite = 1\`.
- At the clock edge: R3 ← 12.

Final: R3 = 12 (R1, R2 unchanged). Trap: the write is edge-triggered, so within the cycle R3 still holds its old value.
`,
      },
      {
        question: `GATE-style written question (2 marks). Block delays: IM 200 ps, RF read 100 ps, ALU 150 ps, DM 250 ps, MUX 30 ps, register setup 20 ps, clock-to-Q 30 ps. Compute the clock bound for LW and ADD, and the resulting maximum frequency.`,
        answer: `LW path: PC → IM → RF → ALU → DM → MUX → RF
= 30 + 200 + 100 + 150 + 250 + 30 + 20 = 780 ps.

ADD path: PC → IM → RF → ALU → MUX → RF
= 30 + 200 + 100 + 150 + 30 + 20 = 530 ps.

The clock must accommodate the worst instruction: T = 780 ps, f = 1/T ≈ 1.28 GHz.

Trap: using the ADD path would give 1.89 GHz and a circuit that fails on loads. If the design must hit a higher frequency, the load path (data memory) has to be pipelined or split.
`,
      },
      {
        question: `GATE-style written question (2 marks). A \`BEQ R1, R2, offset\` executes with PC = 200, offset = −4 (in words), R1 = 9, R2 = 9. Compute the target, the zero flag, and the next PC. What if R2 = 10?`,
        answer: `Target = PC + 4 + offset·4 = 200 + 4 − 16 = 188.
The ALU subtracts: 9 − 9 = 0, so Z = 1.
\`PCSrc = Branch AND Z = 1\`, so the next PC is the target, 188.

If R2 = 10: the ALU gives −1, Z = 0, \`PCSrc = 0\`, and the next PC is 204.

Trap: the offset is relative to PC + 4, and it is in words while addresses are in bytes (hence ×4). A negative offset gives a backward branch, typical of loops.
`,
      },
    ],
    cheat: [
      `Processor = datapath (registers, ALU, memories, MUXes, adders) + control (combinational logic that asserts enables and selects). Control carries no data.`,
      `Single-cycle stages: IF fetch and PC + 4; ID read registers and sign-extend; EX ALU/address/branch; MEM data memory or PC decision; WB register write.`,
      `Register file: two combinational read ports, one edge-triggered write port gated by RegWrite. A same-cycle read returns the old value.`,
      `ALU operations: AND, OR, XOR, NOR, ADD, SUB (A + ~B + 1), SLT (sign or borrow of A − B), shifts. One MUX selects the operation under ALU control.`,
      `ALU flags: Z (all result bits 0, used by branches), N (sign bit), C (carry out, unsigned), V (signed overflow = carry into sign XOR carry out).`,
      `ALU control: main control gives ALUOp (00 add for addresses, 01 sub for branches, 10 look at funct); ALU control combines ALUOp and funct to pick the operation.`,
      `Main control table: RegWrite = 1 for R-type, LW, ADDI; RegDst = 1 only for R-type; ALUSrc = 1 for LW, SW, ADDI; MemRead for LW; MemWrite for SW; MemToReg for LW; Branch for BEQ.`,
      `MUX routing: RegDst (rd vs rt), ALUSrc (register vs immediate), MemToReg (ALU vs memory), PCSrc = Branch AND Z (PC + 4 vs branch target).`,
      `Branch target = PC + 4 + (offset × 4): relative to the next instruction, with a word-to-byte shift.`,
      `Instruction traces differ only in path and switches: ADD writes rd from the ALU; ADDI writes rt from the ALU; LW writes rt from memory; SW writes memory; BEQ writes nothing.`,
      `Single-cycle clock: T = longest instruction path (usually LW: PC → IM → RF → ALU → DM → MUX → RF setup). CPI = 1 but T is large.`,
      `Multi-cycle: registers between stages (IR, A, B, ALUOut, MDR), T = longest stage, CPI > 1 (ADD 4, LW 5, BEQ 3). Compare CPI × T, not T alone.`,
      `Pipelining: overlap stages, ideal speedup = number of stages, CPI ≈ 1 + stalls. Hazards: structural, data (RAW; forward or stall), control (branch; predict/flush).`,
      `Hardwired control: gates or PLA, fast, RISC-friendly, rigid. Microprogrammed: control store plus micro-PC, flexible, CISC-friendly, adds a store access.`,
      `Horizontal microcode: one bit per signal (wide, parallel). Vertical: encoded fields (narrow, more microinstructions, needs decoding). Total bits = width × depth.`,
      `Performance: time = instruction count × CPI × T. Single-cycle: CPI 1, T large. Multi: CPI > 1, T small. Pipelined: CPI ≈ 1, T small.`,
      `Critical path: list the blocks between two registers, sum their delays, add clock-to-Q and setup. The maximum over all instruction types is the clock bound.`,
      `Don't-cares in the control table are legal only when the signal cannot affect the result (e.g. RegDst when RegWrite = 0); careless x's can simplify into wrong logic.`,
      `Active-low signals and select polarities flip the meaning of 0 and 1; always read the MUX select convention before deciding which input is chosen.`,
      `Trap list: control computes nothing; carry ≠ overflow; read old / write new; PCSrc is a function of Branch and Z; a load path fixes the clock; multi-cycle is not automatically faster.`,
      `Exam approach: write the instruction's fields, derive each control signal from the path, trace the values stage by stage, and if timing is asked, sum the worst path.`,
    ],
    recap: `A processor separates what moves data from what decides: the datapath holds the register file, ALU, memories, adders and multiplexers, and the control unit asserts the signals that configure them. Reading any instruction becomes a path question, and the control table is just all the paths written down at once. The R-type, load, store, immediate and branch rows differ in a handful of bits, which is why a single datapath serves the whole instruction set and why a wrong bit silently breaks one instruction while leaving the arithmetic correct.

The register file's asymmetry (combinational reads, edge-triggered write) is what makes one-cycle operation coherent, and the ALU plus its flags turn the data path into a decision maker: zero for branches, carry and overflow for arithmetic interpretation.

Time is the second half. A single-cycle design is simple but pays for the slowest instruction, usually a load, in every cycle. Multi-cycle splits the work into stages, shrinking the clock but raising CPI, and it is not automatically faster: the product CPI × T decides. Pipelining overlaps instructions to keep the short clock and push CPI toward 1, at the cost of hazards.

The control unit can be hardwired (fast, rigid) or microprogrammed (flexible, stored), with horizontal and vertical encodings trading width for depth. The exam habit tying it together: name the instruction, derive the control signals from its path, trace values stage by stage, and bound the clock by the longest path rather than the average one.`,
    code: {
      title: "Datapath control and timing as executable checks",
      language: "python",
      code: `"""Single-cycle datapath and control, run as executable checks.

Pure standard library: the control-signal table, ALU operations and flags,
instruction traces (ADD, ADDI, LOAD, STORE, BEQ) and the clock-period bound.
"""

REG = [0, 5, 7, 9]
MEM = {15: 42, 16: 99, 100: 1}

CONTROL = {
    'ADD':  dict(RegWrite=1, RegDst=1, ALUSrc=0, MemRead=0, MemWrite=0, MemToReg=0, Branch=0, ALUOp='ADD'),
    'ADDI': dict(RegWrite=1, RegDst=0, ALUSrc=1, MemRead=0, MemWrite=0, MemToReg=0, Branch=0, ALUOp='ADD'),
    'LW':   dict(RegWrite=1, RegDst=0, ALUSrc=1, MemRead=1, MemWrite=0, MemToReg=1, Branch=0, ALUOp='ADD'),
    'SW':   dict(RegWrite=0, RegDst=0, ALUSrc=1, MemRead=0, MemWrite=1, MemToReg=0, Branch=0, ALUOp='ADD'),
    'BEQ':  dict(RegWrite=0, RegDst=0, ALUSrc=0, MemRead=0, MemWrite=0, MemToReg=0, Branch=1, ALUOp='SUB'),
}


def execute(name, rs, rt, rd=None, imm=0):
    """Return the cycle's effects for one instruction."""
    c = CONTROL[name]
    rs_v, rt_v = REG[rs], REG[rt]
    b = imm if c['ALUSrc'] else rt_v
    alu = rs_v - rt_v if c['ALUOp'] == 'SUB' else rs_v + b
    zero = alu == 0
    address = alu
    write_reg = rd if c['RegDst'] else rt
    mem_value = MEM.get(address, 0)
    write_data = mem_value if c['MemToReg'] else alu
    return {
        'alu': alu,
        'zero': zero,
        'address': address,
        'mem_read': c['MemRead'],
        'mem_write': c['MemWrite'],
        'reg_write': (write_reg, write_data) if c['RegWrite'] else None,
        'next_pc': 112 if (c['Branch'] and zero) else 104,
    }


def path_delay(*delays):
    return sum(delays)


# ---------------------------------------------------------------- checks

# R-type: writes rd with the ALU result.
add = execute('ADD', 2, 3, rd=1)
assert add['alu'] == 16 and add['reg_write'] == (1, 16) and not add['mem_read']

# Immediate: same ALU source switch, destination rt.
addi = execute('ADDI', 2, 1, imm=8)
assert addi['alu'] == 15 and addi['reg_write'] == (1, 15)

# Load: address arithmetic then memory data to the register.
load = execute('LW', 2, 1, imm=8)
assert load['address'] == 15 and load['mem_read'] and load['reg_write'] == (1, 42)

# Store: memory write, no register write.
store = execute('SW', 2, 1, imm=8)
assert store['mem_write'] and store['reg_write'] is None and store['address'] == 15

# Branch: subtraction sets zero; taken only when equal.
not_taken = execute('BEQ', 1, 2)
taken = execute('BEQ', 2, 2)
assert not_taken['zero'] is False and not_taken['next_pc'] == 104
assert taken['zero'] is True and taken['next_pc'] == 112

# Control-table invariants.
assert all(CONTROL[i]['RegWrite'] == 0 for i in ('SW', 'BEQ'))
assert CONTROL['LW']['MemToReg'] == 1 and CONTROL['LW']['MemRead'] == 1
assert CONTROL['ADD']['RegDst'] == 1 and CONTROL['ADDI']['RegDst'] == 0
assert not (CONTROL['LW']['MemRead'] and CONTROL['LW']['MemWrite'])

# Clock bound: the load path is the longest.
lw_path = path_delay(30, 200, 100, 150, 250, 30, 20)
add_path = path_delay(30, 200, 100, 150, 30, 20)
beq_path = path_delay(30, 200, 100, 150, 15, 30, 20)
assert lw_path == 780 and add_path == 530 and beq_path == 545
assert max(lw_path, add_path, beq_path) == 780

print('ADD R1,R2,R3 ->', add)
print('LW  R1,8(R2) ->', load)
print('SW  R1,8(R2) ->', store)
print('BEQ R1,R2 ->', not_taken['next_pc'], '| BEQ R2,R2 ->', taken['next_pc'])
print('clock paths: LW', lw_path, 'ADD', add_path, 'BEQ', beq_path, '-> T =', max(lw_path, add_path, beq_path), 'ps')
print('all datapath/control checks passed')
`,
      explanation: `This script encodes the control table for ADD, ADDI, LW, SW and BEQ, executes each instruction against a small register/memory state, and checks the effects: which register is written with what, when memory is read or written, and when a branch is taken. It also sums the block delays for the load, add and branch paths to confirm that the load sets the clock. Every claim is an assertion, so a swapped control bit or a wrong path fails loudly.`,
    },
    diagram: {
      title: "How an instruction becomes control signals",
      caption: "Decode once, route with MUXes, and let timing close the loop.",
      mermaid: `flowchart TD
S[Instruction bits] --> O[Opcode]
S --> F[Fields: rs, rt, rd, funct, immediate]
O --> M[Main control]
M --> E[RegWrite, RegDst, ALUSrc, MemRead, MemWrite, MemToReg, Branch, ALUOp]
F --> A[ALU control]
E --> A
A --> ALU[ALU operation]
E --> DP[Datapath MUXes and enables]
F --> RF[Register file ports]
F --> SE[Sign extend]
F --> PC[Branch target adder]
DP --> T[Trace the data]
RF --> T
SE --> T
PC --> T
ALU --> T
T --> C[Clock bound: longest path]
C --> P[If too slow: multi-cycle or pipeline]`,
    },
  },
  "gate-cs-computer-organization-and-architecture-memory-hierarchy-cache-mapping-memory-interfacing-amat": {
    intro: `Think of memory like a small bookcase next to a big library: keep the pages you will use again within arm reach, and fetch whole neighbouring sections when you go. A tiny walkthrough is looking for one line, finding its section already on the shelf, and copying that line without the trip to the library. A memory hierarchy places small, fast storage near the CPU and larger, slower storage farther away, with caches holding copies of memory blocks likely to be needed soon. Registers are fastest and smallest, followed by L1, L2 and last-level caches in SRAM, then DRAM main memory, then SSD or other persistent storage. The hierarchy exists because no single technology is best at capacity, speed and cost at once: SRAM is fast but expensive per bit, while DRAM is dense and economical but needs refresh and has a more involved access process. Caches work when programs show locality, reusing recent data and touching nearby data soon. The price of every miss is paid in extra latency, so cache design is a quantitative subject: address fields, placement, replacement, write policy and average memory access time (AMAT) together decide whether a hierarchy feels fast.`,
    foundations: `Capacity is how much a memory holds, latency is how long until requested data is available, and bandwidth is how much data transfers per unit time once a transfer is underway; the three are not interchangeable. A cache stores a memory block of B bytes in a line, which also carries a tag, a valid bit and, for write-back designs, a dirty bit and replacement state. With capacity C bytes, associativity A ways and total lines L, the relations are L = C / B and sets S = L / A = C / (B x A). For power-of-two sizes, offset bits = log base 2 of B, index bits = log base 2 of S, and tag bits = address bits - index bits - offset bits. Equivalently, block number = floor(address / B), offset = address mod B, set index = block number mod S and tag = floor(block number / S). AMAT in the one-level model is HitTime + MissRate x MissPenalty, because every access pays the hit time and only misses pay the penalty. A local miss rate is conditional on reaching that level; a global miss rate is a fraction of all CPU accesses.`,
    concepts: [
      {
        title: "A desk, a nearby shelf and a warehouse for data",
        body: `Picture the processor as a worker sitting at a desk, with memory as storage arranged at increasing distances from that desk. Registers are sticky notes held in the worker hand, L1 cache is a shallow desk drawer with a few folders, L2 cache is a shelf beside the desk, main memory is a warehouse across the hall, and disk storage is a warehouse in another building. Each folder in the drawer holds a whole tray of neighbouring papers, and that tray is a block: when the worker needs one sheet, bringing the tray copies its neighbours along for free. Every folder carries a label saying which warehouse tray it came from, and that label system is the tag, while the drawer position is the index and the position of the sheet within the tray is the offset. Now follow one request. The worker looks at the drawer label for the needed tray. On a hit, the label matches, the sheet is copied out at once and the warehouse is never visited. On a miss, the worker sends for the whole tray, installs it in the drawer, perhaps throwing an older tray out to make room, and only then copies out the sheet. Programs run fast on this arrangement because workers constantly reuse the folder on top of the pile and soon turn to the next sheet in the same tray, which are the two habits called temporal and spatial locality.`,
      },
      {
        title: "Why a hierarchy: capacity, latency, bandwidth and SRAM versus DRAM",
        body: `A program may touch millions of array elements, large structures and instruction streams far bigger than the register file, so the fastest storage cannot hold everything. SRAM stores each bit in a bistable transistor circuit that holds state while powered, needs no periodic refresh, and is fast, large per bit and costly per bit, which suits CPU caches. DRAM stores each bit as charge on a capacitor with an access transistor; charge leaks, so refresh is required, but density is high and cost per bit is low, which suits main memory. A DRAM access involves activating a row, sensing charge, selecting a column and preparing the bank again. Both technologies are volatile and both lose contents without power. A high-bandwidth memory can still have high latency: once flow starts it may move data quickly, but a pointer-chasing program waits for the first dependent load. Edge case: adding capacity never by itself reduces latency, and a sequential stream benefits from bandwidth in a way a dependent pointer chain cannot.`,
      },
      {
        title: "Locality: temporal reuse, spatial neighbours and the working set",
        body: `Temporal locality means a location accessed now is likely to be accessed again soon, as when a loop variable total is read and updated on every iteration. Spatial locality means nearby locations are likely to be used soon, as when a loop scans contiguous array elements in order. Caches exploit both at once by transferring a whole block of neighbouring bytes on a miss, so values[0] can bring values[1] through values[15] into the line with it when the block is 16 bytes. Sequential instruction fetch has spatial locality too. The working set is the blocks actively used in a period; if it fits comfortably in cache, hits dominate, and if it greatly exceeds cache capacity, needed blocks are evicted before reuse. Edge case: identical addresses in a long-lag pattern, such as a large array swept repeatedly, can lose temporal benefit through capacity evictions even though the pattern is regular. Locality describes probability, not a guarantee for any single access.`,
      },
      {
        title: "Slicing one address into tag, set and offset",
        body: `Main memory is divided into aligned B-byte blocks; a cache line is the slot holding one copied block plus metadata. The offset field selects the byte inside the block, the index selects the set, and the tag distinguishes which memory block occupies a line in that set. Derive the fields before using them: take C = 32 KiB = 32768 bytes, B = 64 bytes and A = 4 ways. Lines L = 32768 / 64 = 512. Sets S = 512 / 4 = 128. Offset bits = log base 2 of 64 = 6. Index bits = log base 2 of 128 = 7. Tag bits for a 32-bit address = 32 - 7 - 6 = 19. The check 19 + 7 + 6 = 32 closes the account. The same mapping by arithmetic: address 0x1234 with B = 16 and S = 8 has block number floor(0x1234 / 0x10) = 0x123, offset 0x4, set 0x123 mod 8 = 3, and tag floor(0x123 / 8) = 0x24. Edge case: a valid bit of 0 means the line is empty, so its tag bits must never be counted as a match.`,
      },
      {
        title: "How much freedom a block has to choose a resting place",
        body: `Placement limits where a block may go. Direct mapping gives exactly one line per block: index selects the line, one tag comparison decides hit or miss, and the block replaces whatever was there. It is simple and cheap but suffers conflict misses when two hot blocks share an index. Fully associative placement has one set, S = 1, so any block may occupy any line and placement conflicts vanish, but every tag must be compared and replacement becomes a whole-cache choice. N-way set-associative placement sends a block to one set and permits any of its N ways, comparing N tags in parallel. Edge example: in a 4-line direct-mapped cache with 1-word blocks, accesses 0, 4, 0, 4 all map to line 0 and all miss, even though the working set is only two blocks and lines 1 to 3 sit empty. In a 2-way cache of the same total lines those two blocks can coexist in one set. Associativity changes placement freedom and hit-miss behaviour, not total capacity when C is held fixed.`,
      },
      {
        title: "Tracing accesses, replacement policies and the 3C miss types",
        body: `A correct trace updates valid bits, tags, dirty bits and replacement state after every access; an address seen before is not automatically a hit because its block may have been evicted. Consider a 4-line, 2-way cache with 2 sets and 1-word blocks, set = block mod 2, LRU replacement, stream 0, 2, 4, 0. All blocks map to set 0: 0 misses into an empty way, 2 misses into the second way, 4 misses and evicts 0 as least recently used, then 0 misses again and evicts 2. LRU evicts the block unused longest; FIFO evicts the block that entered earliest regardless of later hits; random replacement chooses a way without recency; pseudo-LRU approximates LRU with fewer bits. Direct-mapped caches have no replacement choice. Misses classify as compulsory on first access, capacity when the working set exceeds storage, or conflict when mapping forces competition. Edge case: calling the first-ever access a conflict miss, or a thrashing large sweep purely a conflict miss, misdiagnoses which design change would help.`,
      },
      {
        title: "Put numbers on the 3Cs: compulsory, capacity and conflict",
        body: `Qualitative labels become quantitative with two simulation counts on the same stream, capacity and block size. Compulsory misses are the first-touch misses for each distinct block, so their count is simply the number of distinct blocks accessed, and no demand-fetch cache of any size or associativity can avoid that first trip for a block. Next, run a fully associative reference cache with the same capacity and block size under a stated replacement policy: it has no conflict misses by construction, so its extra misses beyond the compulsory count are capacity misses, caused by eviction because the live working set exceeds the storage. Finally, extra misses in the design under study beyond the fully associative reference are conflict misses, caused by mapping restrictions that force blocks to fight over a set while other ways sit idle. The diagnosis follows the count: capacity misses argue for more capacity or a smaller footprint, conflict misses argue for more associativity or a better mapping, and compulsory misses argue only for prefetching or larger blocks. The boundary between capacity and conflict depends on the reference policy a problem states, so the reference must be named before the buckets are trusted.`,
      },
      {
        title: "Write policies: write-through, write-back and allocation on write miss",
        body: `Two independent choices govern stores. The first is when lower memory is updated. Write-through updates the cache line and also propagates the write to the next level on every store hit, so eviction carries no newer dirty data but every write creates lower-level traffic, sometimes through a write buffer. Write-back updates only the cache line, sets its dirty bit, and writes the final block to the lower level only when the dirty line is evicted or flushed, combining repeated stores to one block into one write-back. The second choice is allocate behaviour on a write miss: write-allocate fetches the block into cache and then writes there, commonly paired with write-back; no-write-allocate sends the write to lower memory without fetching, commonly paired with write-through. Edge example: a cached block holding 10, written twice to 15 in a write-back cache, still shows 10 in lower memory until eviction, when one write-back installs 15. Treating write-back as immediate update describes write-through, and a dirty bit meaning modified must not be confused with a valid bit meaning present. Why write-back so often wins, and where it hurts: a block that is stored to many times before eviction needs only one final write-back, so repeated updates coalesce into a single trip to the lower level instead of a trip per store. That saving is largest for blocks rewritten in place and smallest, or even negative, when a whole block is overwritten once and never read from cache, where fetching it first under write-allocate only adds traffic. The costs are the dirty tracking itself, a burst of write work concentrated at eviction time, stale data in the lower level that a device or a crash may observe, and extra care before another master reads the block. Write-through pays its traffic early and continuously, which keeps lower levels current but can saturate the path to memory on write-heavy work. Neither policy changes what a correct program sees through the CPU; they change when lower levels learn the truth, how much bandwidth that truth costs, and how much machinery must be trusted to deliver it eventually.`,
      },
      {
        title: "Counting trips downstairs: write-through versus write-back traffic",
        body: `Write policy decides how much traffic travels from the cache toward lower levels, and traffic must be counted in the granularity the problem states, per word or per block. Under write-through, every store hit propagates promptly to the next level, so repeated stores to one cached block create one downward trip per store in the stated granularity, using a write buffer if the core must not stall. Under write-back, stores update only the cache line and set its dirty bit, repeated stores to the same block coalesce in place, and one whole block travels down only when the dirty line is evicted or flushed. Fill traffic moves the other way and is counted separately: a read miss or a write-allocate miss fetches a block upward under either policy. So a fair comparison holds the access stream and allocation choice fixed, counts downward bytes for each policy, and reports upward fetch bytes apart from them. The CPU-visible values are identical under both policies; only the timing and volume of downward trips differ, which is what bandwidth and energy prices feel.`,
      },
      {
        title: "Pricing a miss: why the average access time formula adds up",
        body: `Hit time is paid by every access, hit rate plus miss rate equals 1, and the miss penalty is the extra time a miss spends below. Hence AMAT = HitTime + MissRate x MissPenalty. With hit time 1 ns, miss rate 5 percent and penalty 40 ns, AMAT = 1 + 0.05 x 40 = 1 + 2 = 3 ns. A slower-hit cache can still win: hit time 1 ns with 10 percent misses at 50 ns penalty gives 6 ns, while hit time 2 ns with 2 percent misses gives 2 + 0.02 x 50 = 3 ns. For two levels with local L2 miss rate, AMAT = T_L1 + MR_L1 x (T_L2 + MR_L2 x T_Memory). With T_L1 = 1 ns, MR_L1 = 0.05, T_L2 = 5 ns, MR_L2 = 0.20 and memory penalty 80 ns, an L1 miss costs 5 + 0.20 x 80 = 21 ns and AMAT = 1 + 0.05 x 21 = 2.05 ns. Edge case: the L2 global miss rate is 0.05 x 0.20 = 0.01, only 1 percent of all CPU accesses; if a problem already gives a global rate, multiplying by the L1 rate again double-counts the trip to L2. Why the formula adds up, and when the simple addition stops describing elapsed time: the hit time is a screening cost paid by every single access, whether the access hits or misses, while the miss penalty is paid only by the missing fraction, so the average is the certain cost plus the conditional cost weighted by its probability. That is an expectation, and expectations add cleanly only when the events are experienced one after another. Real processors break the one-at-a-time assumption in both directions. Several misses can be outstanding at once and overlap in flight, a prefetcher can fetch a block before it is demanded, and independent work can proceed while a miss is pending, all of which make elapsed time less than the naive sum. In the other direction, evicting a dirty block, queueing behind other transfers or contending for bandwidth can make a miss cost more than its nominal penalty. The formula is therefore best read as the exact price of the stated sequential model, and as a first estimate elsewhere, with the overlap or contention terms added by the problem whenever the machine description supplies them.`,
      },
      {
        title: "Memory interfacing, chip expansion, interleaving and TLB context",
        body: `A chip written as depth x width holds that many words of that many bits: a 4K x 8 chip has 4096 words, needs 12 address lines because 4096 = 2 to the power 12, returns 8 bits per word, and stores 32768 bits = 4 KiB in total. To build deeper memory use banks selected by high address bits; to build wider memory place chips in parallel on the same low address bits and combine their data outputs. Building 16K x 32 from 4K x 8 chips needs depth factor 16K / 4K = 4 banks, width factor 32 / 8 = 4 chips per bank, and 4 x 4 = 16 chips, with A0 to A11 inside a chip and A12 to A13 selecting the bank. Only the selected bank may drive the data bus. Low-order interleaving uses low address bits to spread consecutive addresses across banks for overlapping service; high-order interleaving uses high bits. The TLB is separate context: it caches virtual-to-physical translations, a 4 KiB page needs 12 offset bits, and a TLB miss, a cache miss and a page fault are three different events. Edge case: a 4K x 8 chip does not hold 4K bits.`,
      },
      {
        title: "Bridge across chapters: virtual address, TLB lookup, then cache",
        body: `This bridge only hands off between chapters, because Operating Systems Chapter 5 owns the full paging treatment, page walks and replacement. Step 1: the CPU emits a virtual address, split by the 4 KiB page size into a virtual page number in the high bits and a 12-bit page offset in the low bits. Step 2: the TLB, indexed by that page number, either returns a physical page number or misses. Step 3: on a TLB hit the physical address is the returned page number followed by the unchanged offset, because bytes at the same offset inside a page stay at the same offset in its frame. Step 4: the cache is then accessed with physical-address fields in the model used here, tag, index and offset derived from that physical address, and a tag match decides hit or miss. Step 5: the three miss events stay distinct, since a TLB miss on a resident page leads to a page-table walk that refills the TLB, a cache miss leads to a block fetch from the level below, and only a non-resident page causes a page fault handled by the operating system before any physical address exists. Confusing these events makes every latency sum wrong, so name which structure missed before adding any penalty.`,
      },
      {
        title: "P2 coda: MESI coherence in two cores, as a concept trace",
        body: `MESI names one cache line state per core: Modified means this core holds the only copy and it is dirty against lower levels, Exclusive means the only copy and it is still clean, Shared means several cores hold clean copies, and Invalid means any copy here is stale and must not be used. Trace line L in two cores step by step. First, core 0 reads L and installs it Exclusive. Next, core 1 reads L, so core 0 downgrades to Shared and both may read the same clean value. Next, core 0 writes L, which requires ownership, so core 1 is invalidated and core 0 becomes Modified. Next, core 1 reads L, so core 0 supplies or writes back its dirty data and downgrades to Shared, and core 1 installs a Shared copy. Finally, core 1 writes L, core 0 is invalidated, and core 1 becomes Modified. The invariant throughout is that at most one core is Modified or Exclusive, writers invalidate every other copy, and readers never trust an Invalid line. Coherence here orders writes to one line; the separate question of ordering across different addresses belongs to memory consistency, not to this state trace.`,
      },
    ],
    worked: [
      {
        title: "Derive tag, index and offset for a 4-way 32 KiB cache",
        body: `Given a 32-bit byte address, C = 32 KiB, B = 64 bytes and associativity A = 4. Step 1, capacity in bytes: 32 x 1024 = 32768 bytes. Step 2, lines: L = 32768 / 64 = 512 lines. Step 3, sets: S = 512 / 4 = 128 sets. Step 4, offset bits: log base 2 of 64 = 6 bits, selecting one of 64 bytes in a block. Step 5, index bits: log base 2 of 128 = 7 bits, selecting one of 128 sets. Step 6, tag bits: 32 - 7 - 6 = 19 bits. Step 7, verification by addition: 19 + 7 + 6 = 32 address bits, and verification by capacity: 128 sets x 4 ways x 64 bytes = 32768 bytes. Any proposed split failing either check is wrong before hit or miss behaviour is even considered. Direct mapping is the A = 1 special case: a 4 KiB cache with 16-byte blocks has 4096 / 16 = 256 lines, offset log base 2 of 16 = 4 bits, index 8 bits, and tag 32 - 8 - 4 = 20 bits.`,
      },
      {
        title: "Trace a direct-mapped stream and explain every miss",
        body: `A cache has 4 lines, 1-word blocks and line = block number mod 4, starting empty. Stream: 0, 1, 4, 0, 5, 1. Access 0 selects line 0, finds it invalid, misses and installs block 0; line 0 holds 0 and line 1 is empty. Access 1 selects line 1, misses and installs block 1; lines hold 0 and 1. Access 4 selects line 0 because 4 mod 4 = 0, misses against tag for block 0 and replaces it; line 0 now holds 4. Access 0 selects line 0 again, misses against block 4 and replaces it; line 0 holds 0. Access 5 selects line 1 because 5 mod 4 = 1, misses against block 1 and replaces it; line 1 holds 5. Access 1 selects line 1, misses against block 5 and replaces it. Result: 0 hits and 6 misses. Lines 2 and 3 were never usable by these blocks, so the loss is conflict, not insufficient total lines for a two-block working set per line pair.`,
      },
      {
        title: "Attribute direct-mapped misses into compulsory, capacity and conflict counts",
        body: `Given one-word blocks 0, 4, 0, 1, 5, 1, 2, 3, 0, 4, 0, 2, 3, 6, 6, and 4-line caches of the same capacity. Step 1, compulsory: the distinct blocks are 0, 1, 2, 3, 4, 5 and 6, so 7 first-touch misses are unavoidable for any demand cache. Step 2, fully associative 4-line LRU reference: hits occur at accesses 3, 6, 11, 12, 13 and 15, giving 6 hits and 9 misses, at accesses 1, 2, 4, 5, 7, 8, 9, 10 and 14. Step 3, capacity: 9 reference misses minus 7 compulsory leaves 2 capacity misses, namely access 9 for block 0, evicted when block 3 arrived at access 8 into a full cache, and access 10 for block 4, evicted when block 2 arrived at access 7. Step 4, direct-mapped design with line = block mod 4: blocks 0 and 4 share line 0 and blocks 1 and 5 share line 1, hits occur only at accesses 9, 12, 13 and 15, giving 4 hits and 11 misses. Step 5, conflict: 11 direct misses minus the 9 fully associative reference misses leaves 2 conflict misses under this stated reference comparison. Step 6, accounting check: 7 compulsory + 2 capacity + 2 conflict = 11, matching the direct-mapped total. Step 7, remedy reading: more associativity attacks only the 2 conflict misses, more capacity attacks the 2 capacity misses, and neither removes the 7 compulsory first-touch misses.`,
      },
      {
        title: "Compute two-level AMAT and convert local to global miss rate",
        body: `Given L1 hit time 1 ns, L1 miss rate 0.10, L2 hit time 6 ns, L2 local miss rate 0.25 and main-memory penalty after an L2 miss of 60 ns. Step 1, cost of one L1 miss: an L1 miss always pays the L2 hit time, and pays the memory penalty only on the local-miss fraction, so cost = 6 + 0.25 x 60 = 6 + 15 = 21 ns. Step 2, whole-system AMAT: AMAT = 1 + 0.10 x 21 = 1 + 2.1 = 3.1 ns. Step 3, global L2 miss rate: 0.10 x 0.25 = 0.025, meaning 2.5 percent of all CPU accesses miss both levels and reach memory. Step 4, sanity check: AMAT exceeds the L1 hit time of 1 ns, most accesses at 90 percent hit L1, and the memory penalty is weighted by the small 2.5 percent global rate rather than by the full miss population. A second check with L1 miss rate 0.08 and L2 local rate 0.25 gives global rate 0.08 x 0.25 = 0.02.`,
      },
      {
        title: "Count lower-level write traffic for ten stores and one eviction",
        body: `Given a 4-line cache with 16-byte blocks. Block A starts valid and clean in cache, then receives 10 store hits to its words, then blocks B, C, D and E are read once each, filling the other lines and finally evicting A as least recently used. Step 1, write-through model at word granularity: each of the 10 stores propagates a 4-byte word downward at once, so downward write traffic is 10 x 4 = 40 bytes, and at eviction A is already clean below, so no write-back follows. Step 2, write-back model: the 10 stores update only the cached block and keep its dirty bit set, so downward traffic stays 0 bytes until eviction. Step 3, write-back at eviction: the dirty 16-byte block A travels down once, so downward write traffic is 16 bytes. Step 4, difference: write-back sends 40 - 16 = 24 fewer bytes downward on this stream, because nine repeated stores coalesced into the single block trip. Step 5, fill traffic counted apart: B, C, D and E are read misses fetching 4 blocks upward, 4 x 16 = 64 bytes, identical under the stated read-fill assumption for both policies. Step 6, granularity warning: if an exam defines write-through at block granularity, each store sends 16 bytes and the write-through count becomes 10 x 16 = 160 bytes instead, so the stated granularity must be read before any traffic number is produced. The CPU finally reads the same block A values under both policies.`,
      },
      {
        title: "Build 16K x 32 memory from 4K x 8 chips",
        body: `Given one chip type, 4K x 8, and a target of 16K x 32. Step 1, depth factor: target words / chip words = 16K / 4K = 4, so four banks are needed. Step 2, width factor: target bits per word / chip bits per word = 32 / 8 = 4, so four chips operate in parallel inside each bank. Step 3, total chips: 4 banks x 4 chips per bank = 16 chips. Step 4, total address lines: log base 2 of 16K = log base 2 of 16384 = 14 lines. Step 5, address split: each 4K chip needs 12 lines, so A0 to A11 go to every chip for the within-bank word, and A12 to A13 decode to one chip-select among four banks. Step 6, data path: the selected bank's four chips each drive 8 disjoint data bits, combining to one 32-bit word; unselected banks must not drive the bus. Capacity check: 16 chips x 4K words x 8 bits divided by 8 = 65536 bytes = 64 KiB, matching 16K x 32 bits.`,
      },
      {
        title: "Change only the associativity, from 4-way to direct-mapped, at the same capacity",
        body: `Given a 32-bit byte address, capacity C = 8 KiB = 8192 bytes and block size B = 16 bytes, first build the cache as 4-way set-associative and then rebuild the same capacity as direct-mapped. Step 1, shared line count: Lines = 8192 / 16 = 512 lines in both designs, so capacity and block size alone do not decide the layout. Step 2, 4-way layout: Sets = 512 / 4 = 128, offset bits = log base 2 of 16 = 4, index bits = log base 2 of 128 = 7, and tag bits = 32 - 7 - 4 = 21. Step 3, direct-mapped layout: Sets = 512 / 1 = 512, offset bits stay 4, index bits become log base 2 of 512 = 9, and tag bits become 32 - 9 - 4 = 19. Step 4, place address 8192: block number = floor(8192 / 16) = 512 and offset = 0. In the 4-way cache its set is 512 mod 128 = 0 with tag floor(512 / 128) = 4, while in the direct-mapped cache its set is 512 mod 512 = 0 with tag floor(512 / 512) = 1. Step 5, place address 0 beside it: block 0 also lands in set 0 in both designs, so the direct-mapped cache must evict address 0 to admit address 8192, whereas the 4-way cache keeps both blocks side by side in two different ways of set 0. Step 6, add address 16384, whose block number is 1024 and whose set is again 0: it becomes a third competitor for that set, still harmless to the first two in the 4-way cache. Same 8 KiB, same blocks, one changed choice of where a block may sit, and a stream that thrashes in one design runs comfortably in the other.`,
      },
      {
        title: "Translate one address through the TLB into a cache set",
        body: `Given 4 KiB pages, virtual address 0x04F2A, a TLB entry mapping virtual page 4 to physical page 0x1A3, and a 16 KiB direct-mapped cache with 64-byte blocks. Step 1, split the virtual address: the page offset is the low 12 bits, 0x04F2A mod 4096 = 0xF2A = 3882, and the virtual page number is 0x04F2A div 4096 = 4. Step 2, TLB lookup: virtual page 4 hits, returning physical page 0x1A3. Step 3, build the physical address by keeping the offset: physical address = 0x1A3 x 4096 + 3882 = 0x1A3F2A, decimal 1720106. Step 4, cache geometry: lines = 16384 / 64 = 256, offset bits = log base 2 of 64 = 6, index bits = log base 2 of 256 = 8, and tag bits in a 32-bit address = 32 - 8 - 6 = 18. Step 5, cache fields from the physical address: byte offset inside the block = 1720106 mod 64 = 42, block number = 1720106 div 64 = 26876, set index = 26876 mod 256 = 252, and tag = 26876 div 256 = 104. Step 6, outcome: the cache compares tag 104 in set 252, so a match returns the byte with no lower-level fetch and a mismatch fetches that physical block. Step 7, boundary case: had the TLB missed on a resident page, a walk would refill the TLB and produce this same physical address, while a non-resident page would fault to the operating system with no physical address yet, which is Operating Systems Chapter 5 territory rather than a cache miss.`,
      },
    ],
    exam: [
      {
        question: `Practice: Hit time = 2 ns, miss rate = 4 percent and miss penalty = 50 ns. What is AMAT? (A) 2 ns (B) 4 ns (C) 4.08 ns (D) 50 ns`,
        answer: `Correct answer is (B) 4 ns. Every access pays the hit time, and 4 percent of accesses additionally pay the penalty: AMAT = 2 + 0.04 x 50 = 2 + 2 = 4 ns. Option (A) reports only the hit time and ignores misses. Option (C) multiplies hit time by miss rate, but the hit time is not conditional on missing; the cache is checked on every access. Option (D) is the penalty alone, paid only by the missing fraction. The formula is HitTime + MissRate x MissPenalty, with rates as fractions.`,
      },
      {
        question: `Practice: A 32-bit address uses a direct-mapped 4 KiB cache with 16-byte blocks. What are tag, index and offset bits? (A) 20, 8, 4 (B) 8, 20, 4 (C) 20, 4, 8 (D) 4, 8, 20`,
        answer: `Correct answer is (A) 20, 8, 4. Lines = 4096 / 16 = 256, so index bits = log base 2 of 256 = 8. Offset bits = log base 2 of 16 = 4. Tag bits = 32 - 8 - 4 = 20. Option (B) swaps tag and index widths. Option (C) swaps index and offset. Option (D) reverses the field order entirely. The layout is tag on the high bits, then index, then offset on the low bits, because offset selects inside a block and index selects among sets.`,
      },
      {
        question: `Practice: A 2-way set receives accesses A, B, A, C under LRU. Which block is evicted when C arrives? (A) A, because it entered first (B) B, because A was accessed more recently (C) C, because it is new (D) Neither, because the set has two ways`,
        answer: `Correct answer is (B). After A then B the set holds both. The repeat access to A makes A the most recently used, so B is least recently used and is the LRU victim when C needs a way; the set then holds A and C. Option (A) describes FIFO insertion order, not LRU recency. Option (C) refuses the incoming block, which is not the stated policy. Option (D) ignores that a full 2-way set must evict to accept a third block mapping to it.`,
      },
      {
        question: `Practice: On one stream a 4-line fully associative LRU reference cache misses 9 times, the direct-mapped cache of the same capacity misses 13 times, and the stream touches 6 distinct blocks. Attribute the 13 direct misses. (A) Compulsory 6, capacity 3, conflict 4 (B) Compulsory 6, capacity 4, conflict 3 (C) Compulsory 9, capacity 4, conflict 0 (D) Compulsory 6, capacity 13, conflict 0`,
        answer: `Correct answer is (A). Compulsory misses equal the distinct blocks touched, 6. The fully associative reference has no conflict misses, so its misses beyond compulsory are capacity misses: 9 - 6 = 3. The direct-mapped excess over that reference is conflict: 13 - 9 = 4. The accounting check is 6 + 3 + 4 = 13, the direct total. Option (B) swaps the capacity and conflict counts. Option (C) labels every reference miss compulsory, which would claim a larger fully associative cache could never help. Option (D) calls all 13 misses capacity misses and denies the mapping effect that the reference comparison just measured. The reference policy and capacity must stay fixed for this subtraction to mean anything.`,
      },
      {
        question: `Practice: L1 miss rate is 8 percent and the L2 local miss rate is 25 percent. What fraction of all CPU accesses miss both L1 and L2? (A) 33 percent (B) 2 percent (C) 25 percent (D) 17 percent`,
        answer: `Correct answer is (B) 2 percent. Reaching L2 requires an L1 miss, probability 0.08, and then missing there has local probability 0.25, so the global rate is 0.08 x 0.25 = 0.02. Option (A) adds rates that belong to different conditioning events. Option (C) reports the local rate as if it were global, overstating memory traffic by more than ten times. Option (D) subtracts the rates for no valid probabilistic reason. Local rates multiply along a path; global rates are already the product.`,
      },
      {
        question: `Practice: Pages are 4 KiB. A TLB hit maps virtual page 2 to physical page 0x05, and the virtual address is 0x02A3F. What physical address results? (A) 0x05A3F (B) 0x02A3F (C) 0x00A3F (D) A page fault, always, on a TLB hit`,
        answer: `Correct answer is (A). The low 12 bits are the page offset, 0xA3F, and they pass through unchanged. The TLB replaces only the page-number part, virtual page 2 becoming physical page 0x05, so the physical address is 0x05 followed by offset 0xA3F, namely 0x05A3F. Option (B) keeps the virtual page number as if translation changed nothing. Option (C) keeps only the offset and drops the physical page. Option (D) reverses the event meanings: a TLB hit means translation succeeded, while a fault needs a non-resident page and operating-system handling. The unchanged offset is the whole reason the split is drawn at the page-size boundary.`,
      },
      {
        question: `Practice: A write-back cache holds a block whose lower-level copy is 10. Two store hits change the cached value to 15, and no eviction or flush has happened yet. What are the cache contents, the lower-level contents and the dirty-bit state? (A) Cache 15, lower level 15, dirty bit 0 (B) Cache 15, lower level 10, dirty bit 1 until a write-back (C) Cache 10, lower level 15, dirty bit 1 (D) Cache 15, lower level 10, dirty bit 0 because the line is invalid`,
        answer: `Correct answer is (B). A store hit updates the cache line immediately and sets its dirty bit to record that the line has diverged from the lower level, and under write-back nothing travels downward until the line is evicted or flushed, so the lower level still shows the old value 10. Option (A) describes write-through, where every store is propagated at once. Option (C) reverses the direction of travel, as if the store had updated lower memory and left the cache stale. Option (D) confuses the dirty bit with the valid bit: the line is present and valid, merely modified, which is exactly what dirty means.`,
      },
      {
        question: `Practice: A cached 16-byte block receives 8 store hits at word granularity and is then evicted dirty. How many bytes travel downward under write-through at word granularity, and under write-back? (A) 32 bytes, then 16 bytes (B) 16 bytes, then 32 bytes (C) 32 bytes, then 32 bytes (D) 128 bytes, then 16 bytes`,
        answer: `Correct answer is (A). Write-through propagates each store as it happens, so 8 stores x 4 bytes per word = 32 bytes downward, and the later eviction adds nothing because lower levels are already current. Write-back defers everything, so the 8 stores add 0 bytes downward and the single dirty eviction writes the whole 16-byte block once. Option (B) reverses the two policies. Option (C) charges write-back once per store, which is the write-through behaviour. Option (D) prices write-through at block granularity, 8 x 16 = 128 bytes, contradicting the word granularity stated in the question. Name the granularity first, then count trips.`,
      },
    ],
    cheat: [
      "Lines = Capacity / BlockSize; Sets = Lines / Associativity = Capacity / (BlockSize x Associativity).",
      "Offset bits = log2(BlockSize); Index bits = log2(Sets); Tag bits = AddressBits - Index - Offset.",
      "Direct: one line per block. Set-associative: one set, any way. Fully associative: one set of all lines.",
      "Compulsory = first access. Capacity = working set too large. Conflict = mapping forces competition.",
      "LRU evicts least recently used; FIFO evicts earliest inserted; pseudo-LRU approximates LRU.",
      "Write-through updates lower level every write; write-back defers to eviction via the dirty bit.",
      "AMAT = HitTime + MissRate x MissPenalty; multilevel: nest local miss costs, convert global by multiplying.",
      "Chip depth x width: depth factor makes banks, width factor makes parallel chips; address lines = log2(words).",
      "Write-through traffic: count bytes at the stated granularity per store; write-back sends one dirty block at eviction or flush, repeated stores coalesce.",
      "VA to PA: split VPN and offset, TLB hit gives PPN, PA keeps the offset unchanged; TLB miss, cache miss and page fault are distinct events.",
      "3C accounting with a fully-associative same-capacity reference: compulsory = distinct blocks, capacity = reference minus compulsory, conflict = design minus reference.",
      "MESI: at most one Modified or Exclusive copy; a write needs ownership and invalidates other copies; Shared copies are clean.",
    ],
    recap: `A memory hierarchy layers registers, SRAM caches, DRAM and persistent storage so frequently used blocks sit near the CPU. Temporal and spatial locality make block transfer profitable, while capacity, latency and bandwidth remain distinct measures. Cache address fields split into tag, index and offset from capacity, block size and associativity, and placement from direct-mapped to fully associative trades conflict misses against comparison hardware. Replacement policies choose victims by recency or insertion order, write policies decide when lower memory changes, and AMAT with careful local-versus-global miss rates prices every design. Chip expansion by depth and width, interleaving and the separate TLB complete the memory system picture.`,
    code: {
      title: "Cache fields, AMAT and chip-count calculator",
      language: "Python",
      code: `def cache_fields(address_bits, capacity_bytes, block_bytes, ways):
    lines = capacity_bytes // block_bytes
    sets = lines // ways
    offset_bits = block_bytes.bit_length() - 1
    index_bits = sets.bit_length() - 1
    tag_bits = address_bits - offset_bits - index_bits
    return lines, sets, tag_bits, index_bits, offset_bits

def amat(hit_ns, miss_rate, penalty_ns):
    return hit_ns + miss_rate * penalty_ns

def two_level_amat(t_l1, mr_l1, t_l2, mr_l2, mem_ns):
    l1_miss_cost = t_l2 + mr_l2 * mem_ns
    return t_l1 + mr_l1 * l1_miss_cost

def chip_count(chip_words, chip_bits, target_words, target_bits):
    banks = target_words // chip_words
    parallel = target_bits // chip_bits
    return banks * parallel

print(cache_fields(32, 32768, 64, 4))
print(amat(2.0, 0.04, 50.0))
print(two_level_amat(1.0, 0.10, 6.0, 0.25, 60.0))
print(chip_count(4096, 8, 16384, 32))`,
      explanation: "The field function derives lines and sets before taking logarithms, so tag bits are a remainder that must make the three fields sum to the address width. The two-level AMAT function first prices one L1 miss, including the conditional L2 miss inside it, and only then weights that cost by the L1 miss rate, which is the local-rate discipline that prevents double counting.",
    },
    diagram: {
      title: "Hierarchy and the miss path",
      caption: "Each level is checked in order; a miss at one level becomes an access to the next, which is why local miss rates multiply along the path.",
      mermaid: `flowchart TD
    CPU[CPU registers] --> L1[L1 cache SRAM]
    L1 -->|Miss| L2[L2 cache SRAM]
    L2 -->|Miss| LLC[Last-level cache]
    LLC -->|Miss| DRAM[Main memory DRAM]
    DRAM -->|Miss| SSD[SSD persistent storage]
    L1 -.->|Hit done| DONE[Data returned]
    L2 -.->|Hit done| DONE
    DRAM -.->|Block fetched up| L1`,
    },
  },
  "gate-cs-computer-organization-and-architecture-i-o-organisation-interrupts-dma-memory-mapped-i-o": {
    intro: `Think of a busy workshop waiting for parts from a side entrance. Checking the entrance every minute wastes the workday, a bell summons help only when a part arrives, and a trolley booked once can carry a whole batch without tying up the worker. I/O organisation is how a CPU communicates with devices that operate at their own speeds and times through controllers exposing registers such as DATA, STATUS and CONTROL. A keyboard, disk, network interface and sensor differ in transfer size, timing, format and error behaviour, so the CPU does not touch raw device signals directly. Three classic transfer methods divide the work differently. In programmed I/O the CPU polls status and moves every word itself. In interrupt-driven I/O the device signals when service is needed, the CPU runs a handler, and the CPU still moves the data. In Direct Memory Access (DMA) the CPU configures the transfer and a DMA controller moves a whole block between device and memory, usually interrupting only at completion. Who waits, who moves each byte and how much CPU time is consumed are the questions that separate the three methods.`,
    foundations: `An I/O controller is hardware that manages the device-side interface; a device driver is operating-system software that programs that controller. Typical controller registers are DATA for the transferred value, STATUS for ready, busy and error bits, CONTROL or COMMAND for starting and configuring operations, and address and count registers for DMA. A status bit reports readiness; it is not the data. Memory-mapped I/O (MMIO) places controller registers at addresses in the memory address space, accessed by loads and stores at illustrative addresses such as 0x40001000 for DATA, 0x40001004 for STATUS and 0x40001008 for CONTROL. Isolated or port-mapped I/O uses a separate port space and special instructions. An interrupt request (IRQ) asks for CPU attention, an acknowledge accepts or identifies it, a vector selects the handler entry, and end-of-interrupt (EOI) or source clearing completes the protocol. Maskable interrupts can be disabled by a mask, non-maskable interrupts cannot be disabled by the ordinary mask, and priority decides among simultaneous requests. Interrupt latency ends at handler start and excludes ISR execution time. A DMA controller is a bus master configured with source, destination, count, direction and control, and bus arbitration decides which master uses a shared bus.`,
    concepts: [
      {
        title: "Three ways to fetch a parcel: watch the door, hear a doorbell, or send a forklift",
        body: `Imagine data arriving as parcels at a loading door, and imagine the processor as a cook who would rather keep cooking than stand at that door. A device controller is the parcel office at the door, with three slots the cook can inspect: the DATA slot where the parcel itself rests, the STATUS slot whose ready flag announces that a parcel is waiting, and the CONTROL slot where the cook writes instructions such as start or interrupt me when ready. In polling, the cook walks to the door again and again asking whether the flag is set, and walks back empty-handed every time it is not. In interrupt-driven I/O, the parcel office rings a bell the moment a parcel lands, the cook stops, follows the bell number to the right handler, collects the parcel in person, resets the office flag and returns to cooking. In Direct Memory Access, or DMA, the cook fills in a delivery form once, describing where the trolley load should go and how much it contains, and a forklift driver moves the whole load to the shelves alone, ringing once when the job is finished. One keypress illustrates the bell method: the flag rises, the bell rings, the handler reads STATUS, then DATA, then clears the source, and the cook resumes. The forklift appears only when the load is a trolley rather than a single parcel.`,
      },
      {
        title: "Controllers, drivers and registers with side effects",
        body: `The controller translates device electrical and protocol behaviour into bus-visible registers; the driver is software that writes those registers, handles interrupts and reports completion to the operating system. Calling the driver a circuit or the controller a routine mixes hardware with software. A simple input controller exposes DATA holding the newest byte, STATUS.READY set to 1 when a valid byte waits, and CONTROL.IE enabling interrupts. Software must check readiness before trusting DATA, by polling or by interrupt. Device registers need not behave like RAM: a register may be read-only, write-only, write-one-to-clear or read-to-clear, and reading STATUS or DATA can clear a flag or start an action. Access order, width, count and repetition therefore matter, and systems use volatile accesses, memory attributes and barriers to preserve them. Edge case: compiling MMIO accesses like ordinary memory could delete a repeated status read, merge accesses or reorder a command after data, changing device behaviour even when addresses are correct.`,
      },
      {
        title: "Memory-mapped I/O versus isolated port-mapped I/O",
        body: `In memory-mapped I/O the CPU accesses a controller register with an ordinary load or store to its assigned memory address, using the same address-generation path as RAM. The advantage is a uniform programming model with no special I/O instructions. The costs are that device registers consume part of the physical address map, accesses may have side effects, caches must generally not treat device registers as cacheable memory, and ordering rules apply. In isolated I/O the processor keeps a separate I/O port space and uses special instructions, conceptually IN R1, PORT_STATUS and OUT PORT_CONTROL, R2. The advantage is that memory space is not consumed and I/O accesses are explicitly distinguished, decoded by a port decoder rather than the memory-map decoder. The cost is a second access mechanism with separate semantics. Some architectures support both. Edge case: an MMIO STATUS address such as 0x40002004 is in the memory map but is not a RAM location; loading it reads controller state, and a read may itself be the event that clears a ready flag.`,
      },
      {
        title: "Standing at the door asking if it is ready yet: polling",
        body: `Programmed I/O makes the CPU responsible for asking whether the controller is ready and for moving every data item. The tight loop reads STATUS, tests READY, repeats while it is 0, reads DATA when it becomes 1, processes the byte and repeats. Continuous checking is busy waiting. For a block transfer the CPU sends a command, waits for each ready indication, reads one word from DATA, stores it into a memory buffer and repeats N times for an N-word block, besides status checks and loop control. Polling is simple, has no interrupt entry cost and can suit very short or immediate operations, but a slow device turns readiness checks into wasted cycles, bus traffic and power. The arithmetic is unforgiving: a 1 GHz CPU polling every 20 cycles for 2 ms executes 1,000,000,000 x 0.002 = 2,000,000 cycles, which is 2,000,000 / 20 = 100,000 iterations before the device is ready. Edge case: polling is not automatically wrong; when the result is expected almost immediately, the check cost can be lower than interrupt entry and exit. Why the waste grows in a straight line, and when the line bends: every status check performed before the device is ready moves no data at all, so the wasted work is simply the number of checks that fit inside the waiting time, and doubling the wait doubles the checks. The straight line assumes the processor does nothing but check, which is exactly what busy polling means. It bends as soon as the design changes its habits: a processor that halts or sleeps between checks spends energy rather than cycles, a check that itself contends for a busy bus can slow the very device it is watching, and a scheduler that interleaves useful instructions converts pure waste into context-switch overhead. The comparison against interrupts is therefore a comparison between an expected waiting cost that grows with device latency and a fixed entry and exit cost paid per event. Rare, slow events favour the bell, events predicted to arrive almost at once can favour a brief check first, and events arriving as a rapid stream favour collecting them in batches so that neither repeated checking nor repeated bell-ringing dominates.`,
      },
      {
        title: "Ringing the doorbell: interrupts, handlers and priorities",
        body: `Interrupt-driven I/O reverses the question: the CPU issues a request and does other work, the controller raises an IRQ when service is needed, and the CPU saves enough state, finds the handler through a vector, runs the ISR, services the device, acknowledges or clears the source, restores state and returns from interrupt. A vector such as illustrative 0x20 for a timer, 0x21 for a keyboard or 0x22 for storage selects a table entry holding the ISR address; without vectoring, a common handler polls status registers to identify the source. Separate steps must not be merged: request asks, acknowledge accepts or identifies, and EOI or clearing releases the controller, because returning from an ISR does not automatically clear every device condition. Maskable interrupts can be temporarily disabled and nested by priority where policy permits; a non-maskable interrupt bypasses the ordinary mask for urgent faults. Latency is the time from request to handler start and excludes the ISR run. Edge case: the interrupt itself transfers no block; in interrupt-driven programmed transfer the ISR still reads and stores each word, so CPU data-path work remains.`,
      },
      {
        title: "Pricing the doorbell: interrupt latency ends when the handler starts",
        body: `Interrupt latency is the time from the device request to the first handler instruction, and it deliberately excludes the handler run itself. The bill has named parts in order. First, recognition waits for an instruction boundary, so the remainder of the instruction in flight must finish before state can be saved cleanly. Second, enough context is saved, typically the program counter, status and the registers the handler will clobber, one push per saved item in a simple model. Third, the vector is fetched or decoded to find the handler entry. Fourth, control jumps and the pipeline settles, after which the latency clock stops and handler execution begins. Enabling interrupts inside a handler and respecting priority allows nesting: a higher-priority request then pays only the finish, save and vector parts again, not the rest of the lower handler. Masking or a handler critical section with interrupts disabled stretches step one until the rules permit recognition, while a non-maskable request bypasses the ordinary mask. Return-from-interrupt and context restore are real costs of the whole episode, but they are not latency by this definition, which is why latency sums must stop at handler start.`,
      },
      {
        title: "Sending a forklift: DMA moves the block while the CPU sets it up",
        body: `DMA removes the CPU from moving each word of a large transfer. The CPU prepares a buffer, writes DMA registers or descriptors such as destination address 0x8000, transfer count 2048 bytes, direction device-to-memory, device or channel selection and interrupt-on-completion, then starts the engine. The DMA controller requests the bus, transfers data directly between device and main memory, updates address and count state, and on completion sets status or raises an interrupt, after which the CPU validates errors and releases the buffer. For a 4096-byte block in 4-byte words, word-at-a-time CPU copying needs 4096 / 4 = 1024 data reads and 1024 memory stores; DMA performs those transfers as bus master activity instead. Completion is known only from a status bit, interrupt or defined notification. Edge case: DMA does not mean the CPU never participates and does not bypass memory; it bypasses CPU register-by-register copying while the CPU still sets up, supervises and consumes the result. Why the setup cost fades, and when it does not: programming the address, count, direction and control registers is a fixed price paid once per transfer, so spreading that price over many words makes the cost per word fall toward the small per-word cost of the engine itself. For a large disk block the fixed price becomes a rounding error beside the thousands of word copies the processor avoids. For a tiny transfer the arithmetic reverses, because descriptor preparation, cache maintenance for coherent visibility, bus arbitration and a completion interrupt can each cost more than copying a handful of words directly. DMA also does not repeal the memory system: the block still crosses the same bus and the same memory bandwidth, a burst can starve the processor of bus cycles, and the result is usable only after completion is signalled and the processor view of the buffer is made correct. The honest claim is therefore narrow and strong at once, namely that DMA removes per-word processor copying and its place is taken by a fixed setup, shared bandwidth and a synchronisation obligation, and the balance among those three decides each concrete case.`,
      },
      {
        title: "DMA modes and bus sharing: burst, cycle stealing and transparent",
        body: `The mode decides how DMA bus cycles are scheduled, not how many data words exist. In burst mode the controller holds the bus for a sequence of transfers, giving high throughput and low repeated arbitration cost while blocking the CPU and other masters during the burst. In cycle-stealing mode the controller takes one transfer opportunity, releases the bus, and repeats, sharing bandwidth with the CPU at the cost of slowing CPU memory traffic whenever a cycle is taken. In transparent mode the controller uses only bus cycles the CPU is not using, minimising interference but progressing slowly or unpredictably when the bus stays busy. A 1024-byte transfer with 4-byte words needs 1024 / 4 = 256 word transfers in every mode; burst concentrates them in 256 consecutive cycles, cycle stealing spreads 256 separate taken cycles among CPU cycles, and transparent mode stretches them over however long idle cycles take to accumulate. Edge case: cycle stealing takes bus cycles, not architectural CPU registers or program execution itself.`,
      },
      {
        title: "Bus arbitration and synchronous versus asynchronous transfer",
        body: `A shared bus cannot be driven by two masters at once, so arbitration grants ownership. The abstract sequence is request, grant, address and data transfer, then release. Centralised arbitration lets one arbiter apply fixed priority, which is simple but can starve lower requesters under continuous high-priority demand, or rotating priority, which is fairer. Daisy-chain arbitration passes a grant down a fixed physical chain: the first requester captures it, wiring is simple, priority is position, and later devices can starve while propagation delay grows with chain length. Distributed arbitration lets requesters participate in a protocol using arbitration lines, identifiers or token-like rules instead of one central decider. Transfer timing is a separate axis. Synchronous transfer aligns activity to a shared clock, possibly with wait states for slow devices. Asynchronous transfer coordinates by handshake, for example a four-phase request and acknowledge sequence in which the receiver acknowledges sampled data, the sender drops request and the receiver drops acknowledge. Edge case: asynchronous bus transfer is not the same concept as an asynchronous interrupt, and a device can use either transfer timing while still raising interrupts.`,
      },
      {
        title: "Bus bandwidth, arbitration turns and interleaved banks",
        body: `Peak bus bandwidth is bytes per transfer multiplied by transfers per second, so a bus of width W bytes running at F cycles per second with one transfer per cycle peaks at W x F bytes per second, and multiple beats per cycle multiply the transfer count accordingly. Effective bandwidth is lower, because every burst may pay arbitration cycles to win the bus, wait states for a slow device, and turnaround gaps before the next master drives. Request, grant, transfer and release is the arbitration rhythm, and its policy matters: fixed priority is simple but can starve a low requester under sustained high-priority demand, while rotating priority spreads grants more fairly at the cost of more arbiter state. Memory interleaving attacks a different limit. Low-order interleaving deals consecutive blocks round-robin across banks named by low block-address bits, so a streaming reader overlaps one bank reset cycle with transfers from other banks instead of waiting on a single busy bank. The bus width still caps how fast finished blocks can move, so interleaving only pays when bank service, not the bus, was the bottleneck. A strided pattern that revisits the same bank every time defeats the dealing and stalls at single-bank speed.`,
      },
      {
        title: "Correctness at the edges: cache coherence, buffers, scatter-gather and method choice",
        body: `A DMA transfer is complete for the CPU only when the CPU view of memory is correct, not merely when bytes reached DRAM. If the CPU holds a dirty cached line for a buffer, a device reading main memory directly can see stale data until a clean or flush makes the newest value visible. If the device writes new data to memory while the CPU holds an old cached line, the CPU can read stale data until invalidation. Coherent DMA hardware prevents this; non-coherent systems require defined cache maintenance, barriers around descriptor writes and completion checks, and buffer lifetime until transfer end. A CPU virtual pointer also may not be a device DMA address: drivers map DMA-capable buffers under IOMMU rules that translate and restrict device accesses. Scatter-gather DMA generalises one contiguous range into descriptors, for example regions of 512, 256 and 1024 bytes, so fragmented buffers need no CPU copying into one region. Choice follows shape: tiny immediate checks suit polling, irregular keyboard events suit interrupts, large storage blocks suit DMA, and high-rate streams often combine DMA with batched completion interrupts.`,
      },
    ],
    worked: [
      {
        title: "Calculate wasted polling work for a 2 ms wait",
        body: `Given a 1 GHz CPU, 20 cycles per polling iteration and a device ready after 2 ms, with continuous polling. Step 1, convert the wait to seconds: 2 ms = 0.002 s. Step 2, cycles elapsed during the wait: 1 x 10 to the power 9 cycles per second x 0.002 s = 2,000,000 cycles. Step 3, iterations performed: the CPU completes one status check every 20 cycles, so iterations = 2,000,000 / 20 = 100,000 checks. Step 4, interpretation: one final check finds READY = 1 and leads to the productive DATA read; the preceding checks found READY = 0 and moved no device data. Step 5, comparison basis: an interrupt-driven design still pays handler entry, service and return when the event arrives, but it does not spend the 2,000,000-cycle interval inside the readiness loop, freeing those cycles for other instructions. Polling cost grows linearly with wait time and shrinks only when the device responds sooner or the check becomes cheaper.`,
      },
      {
        title: "Compare CPU cycles for moving a 4096-byte block by programmed I/O and by DMA setup",
        body: `Given a 4096-byte block, 4-byte words, and a simplified cost of 8 CPU cycles for one CPU data read plus 8 cycles for one CPU memory store per word, at 1 GHz and excluding polling, loop and interrupt overhead. Step 1, word count: 4096 / 4 = 1024 words. Step 2, programmed data movement: each word costs 8 + 8 = 16 cycles, so total = 1024 x 16 = 16,384 cycles. Step 3, time for that CPU work: 16,384 / 1,000,000,000 s = 16.384 microseconds. Step 4, interrupt-driven programmed transfer: between events the CPU can do other work, but when each word is serviced it still executes the same load-and-store movement, so the 16,384-cycle data-path component remains, with entry and return costs added. Step 5, DMA: the 1024 transfers are performed by the DMA controller after register or descriptor setup, so the per-word CPU load and store cycles are removed; bus occupancy, arbitration and completion handling remain as system costs rather than CPU copy cycles.`,
      },
      {
        title: "Configure a DMA transfer and count its words",
        body: `A DMA controller must copy 2048 bytes from a device into a memory buffer beginning at address 0x8000. Step 1, destination address field: write 0x8000, the first buffer address in the addressing space the DMA engine uses. Step 2, count field: write 2048 bytes or the equivalent count in device words; with 4-byte words the engine performs 2048 / 4 = 512 word transfers and decrements its progress state to zero. Step 3, direction field: select device-to-memory so device data lands in the buffer rather than buffer data being sent out. Step 4, channel or device selection: choose the peripheral whose request signals feed this engine. Step 5, control and start: set transfer size, mode such as burst or cycle stealing, enable completion interrupt if wanted, then issue start. Step 6, completion: the CPU waits for the status or interrupt notification, checks error bits, and only then treats the 2048 buffer bytes as valid input. A 4096-byte example at the same word size needs 4096 / 4 = 1024 transfers, showing why setup cost is amortised over the block.`,
      },
      {
        title: "Price one interrupt, then price priority nesting",
        body: `Given a 2 GHz clock, period 0.5 ns, and a simple cost model stated per part. Part A, base latency: the request arrives mid-instruction with 14 cycles remaining to the boundary, saving PC, status and 8 registers costs 10 pushes = 10 cycles, vector fetch and decode costs 4 cycles, and the jump with pipeline flush costs 2 cycles. Step total: 14 + 10 + 4 + 2 = 30 cycles, times 0.5 ns = 15 ns from request to handler start. If the handler then runs 400 cycles, that is 200 ns of service, but it is excluded from latency by definition, however large it feels to the device. Part B, nesting with a wait: a high-priority request arrives 10 cycles into a lower handler section that runs 50 cycles with interrupts disabled. Step 1: it waits the remaining 50 - 10 = 40 cycles until interrupts are re-enabled. Step 2: in the stated model it then waits for one 5-cycle instruction to reach its boundary. Step 3: save 10 cycles, vector 4 cycles and jump 2 cycles follow. Step 4: total latency = 40 + 5 + 10 + 4 + 2 = 61 cycles = 30.5 ns. Step 5: had interrupts been enabled on arrival, the same finish, save and vector parts would total 5 + 10 + 4 + 2 = 21 cycles = 10.5 ns, and the lower handler would resume afterward from its saved stack context. A lower-priority request in the same window would not nest at all and would wait for the full lower handler plus return.`,
      },
      {
        title: "Schedule the same 256 word transfers under three DMA modes",
        body: `Given a 1024-byte transfer, 4-byte words and one bus cycle per word transfer, ignoring setup and arbitration overhead. Step 1, word count: 1024 / 4 = 256 words, hence 256 data-transfer bus cycles in every mode. Step 2, burst mode: DMA is granted once and uses 256 consecutive cycles; elapsed bus time for data is 256 cycles and the CPU obtains no bus cycle during that burst. Step 3, cycle-stealing mode: DMA takes 256 individual cycles with releases between them; the CPU can use intervening cycles, but 256 cycles in the elapsed window are unavailable to CPU memory accesses, so a CPU load needing the bus waits for the current stolen opportunity to pass. Step 4, transparent mode: DMA takes only cycles the CPU leaves idle; if idle cycles are 10 percent of elapsed cycles, accumulating 256 idle transfer cycles needs about 256 / 0.10 = 2560 elapsed bus cycles in this simplified proportional model. Step 5, conclusion: mode changes blocking, latency and fairness, while the count of data cycles stays 256.`,
      },
      {
        title: "Compute bus bandwidth with arbitration, then check interleaving overlap",
        body: `Part A, bus with arbitration cost: a 32-bit bus moves 4 bytes per transfer at 50 MHz, period 20 ns, one transfer per cycle. Step 1, peak bandwidth = 4 bytes x 50,000,000 = 200,000,000 bytes per second, 200 MB per second. Step 2, bursts of 4 words pay 1 arbitration cycle before 4 transfer cycles, so each burst moves 16 bytes in 5 cycles = 100 ns. Step 3, effective bandwidth = 16 bytes / 100 ns = 160 MB per second, which is 80 percent of peak, the missing fifth being arbitration turns. Part B, interleaving in a separate stated configuration: a wider memory path delivers one 16-byte block every 20 ns, a bus cap of 16 / 20 ns = 800 MB per second, while one bank needs a 70 ns cycle before reuse. Step 4, sequential streaming over 4 banks dealt by low block bits: the same bank is revisited only every 4 blocks, after 4 x 20 = 80 ns, which exceeds the 70 ns bank cycle, so no bank stall occurs and the stream sustains the 800 MB per second bus cap. Step 5, a single bank in the same setup finishes one block per 70 ns: 16 / 70 ns = about 228.6 MB per second, with the bus idle waiting. Step 6, stride warning: blocks 0, 4, 8, 12 all deal to bank 0, revisited every 20 ns against a 70 ns cycle, so throughput collapses back toward 228.6 MB per second despite four banks existing. Bandwidth is the minimum of bus rate and bank supply for the actual address pattern.`,
      },
      {
        title: "Find the block size where DMA setup stops being worth it",
        body: `This worked variant uses the same 4096-byte block shape as an earlier count, but asks the sharper question of when DMA pays at all. Given a simplified model in which CPU copying costs 20 cycles per 4-byte word, counting the load, the store and the loop work, and DMA setup, excluding any completion interrupt, costs a fixed 500 CPU cycles with no per-word CPU cost counted. Step 1, saving per word: DMA removes the whole 20-cycle copy, so each word moved saves 20 CPU cycles. Step 2, break-even point: setup must be repaid at 20 cycles per word, so the threshold is 500 / 20 = 25 words. Step 3, threshold in bytes: 25 words x 4 bytes = 100 bytes, so blocks comfortably above about 100 bytes repay the setup in this model and blocks below it do not. Step 4, a small case: a 16-byte transfer is 4 words, CPU copying costs 4 x 20 = 80 cycles, while DMA setup alone costs 500 cycles, so the direct method is cheaper by 420 CPU cycles before any polling or interrupt cost is considered. Step 5, the large case: a 4096-byte block is 1024 words, CPU copying costs 1024 x 20 = 20,480 cycles, DMA setup costs 500 cycles, and the saving is 20,480 - 500 = 19,980 CPU cycles. Step 6, caveats that move the threshold: a completion interrupt, cache clean or invalidate work, and descriptor fetching all belong in the fixed setup cost and raise the break-even size, while bus contention during the transfer reduces the elapsed-time gain even when the CPU-cycle saving stands. The threshold is a CPU-cycle break-even for the stated costs, not a law of nature for every controller.`,
      },
    ],
    exam: [
      {
        question: `Practice: A controller exposes DATA, STATUS and CONTROL. Which register normally indicates that new input data is ready to read? (A) DATA (B) CONTROL (C) STATUS (D) The count register`,
        answer: `Correct answer is (C) STATUS. A READY or DATA_AVAILABLE bit in STATUS says a valid value is waiting, DATA holds that value, and CONTROL configures or starts the operation. Option (A) confuses the payload with its validity indication; reading DATA before readiness is exactly the error polling and interrupts exist to prevent. Option (B) is written by software to command the device, not read as the readiness result. Option (D) describes how much DMA or block data remains to move. Check STATUS first, then consume DATA.`,
      },
      {
        question: `Practice: A disk controller interrupts the CPU when a block is ready, and the ISR reads each word and stores it to RAM. Is this DMA? (A) Yes, because an interrupt occurred (B) No, because the CPU still moves each word (C) Yes, because the work is done in a handler (D) No, because interrupts never relate to disks`,
        answer: `Correct answer is (B). This is interrupt-driven programmed transfer: the interrupt changes control flow to the ISR, but CPU instructions still read every word from the controller and store it to memory. DMA instead makes a DMA controller or bus-mastering device transfer the block directly between device and memory after CPU setup. Option (A) treats any interrupt as DMA, which erases the central distinction of who moves data. Option (C) likewise confuses handler execution with bus mastering. Option (D) is false because disks commonly interrupt both for programmed transfers and for DMA completion.`,
      },
      {
        question: `Practice: What does cycle-stealing DMA do with the bus? (A) Holds it for a whole block without release (B) Takes individual transfer cycles and releases the bus between them (C) Uses only cycles when the CPU is idle (D) Steals architectural registers from the CPU`,
        answer: `Correct answer is (B). Cycle stealing acquires the bus for one transfer unit, releases it, lets the CPU use intervening cycles and repeats until the count finishes, sharing bandwidth in small units. Option (A) describes burst DMA. Option (C) describes transparent DMA in the simplified model. Option (D) misreads the name: what is temporarily borrowed is a bus cycle the CPU might otherwise have used, slowing its memory traffic, not a register or its execution state.`,
      },
      {
        question: `Practice: The CPU has a dirty cache line for a buffer, and a DMA device is about to read that buffer directly from main memory on a non-coherent system. What can go wrong? (A) Nothing, because dirty means invalid (B) The device can read stale main-memory data because the newest CPU writes may still be only in cache (C) The device must be given a CPU virtual pointer (D) DMA stops the CPU permanently`,
        answer: `Correct answer is (B). A dirty line is valid but modified relative to lower memory, so the newest data may not yet have reached DRAM where the device reads. The platform contract requires coherent DMA or explicit cache clean or flush care before the device reads, plus ordering care for descriptors. Option (A) confuses dirty, meaning modified, with invalid, meaning absent. Option (C) names a separate addressing problem; DMA addresses and IOMMU mappings are not automatically CPU virtual addresses. Option (D) overstates the effect: DMA consumes bus opportunities and needs correct views, but it does not permanently stop the CPU.`,
      },
      {
        question: `Practice: A sensor produces one byte at unpredictable times, often minutes apart, and a busy polling loop is proposed. Which method is usually the sensible default, and why? (A) DMA for every byte, because DMA always removes the processor (B) Interrupt-driven I/O, because the bell is paid for only when a byte actually arrives (C) Polling, because interrupts themselves copy the byte into memory (D) Polling and DMA, since both cost the same for one byte`,
        answer: `Correct answer is (B). An unpredictable event minutes away makes the polling line of waste grow without bound, since the processor would check STATUS continuously and move no data for almost every check. An interrupt converts that open-ended wait into a fixed entry, service and return cost paid once per byte, and one byte is cheap for the handler to read and store. Option (A) ignores that a DMA setup for a single byte, with its registers, completion handling and visibility care, costs far more than the copy it replaces. Option (C) states a falsehood that reverses the lesson: an interrupt changes control flow, and the handler still performs the copy, trivial here only because the payload is one byte. Option (D) equates two methods whose costs differ in both setup and waiting behaviour.`,
      },
      {
        question: `Practice: At 1 GHz, one cycle is 1 ns. A request arrives with 6 cycles left on the current instruction, saving context takes 12 cycles, and vector plus jump takes 4 cycles. The handler then runs 200 cycles. What is the interrupt latency to handler start? (A) 22 ns (B) 222 ns (C) 6 ns (D) 16 ns`,
        answer: `Correct answer is (A) 22 ns. Latency stops at handler start, so add finish-the-instruction 6 cycles plus save-context 12 cycles plus vector-and-jump 4 cycles, totalling 22 cycles at 1 ns each. Option (B) 222 ns has wrongly added the full 200-cycle handler run, which is service time paid after latency ends. Option (C) 6 ns prices only the wait for the instruction boundary. Option (D) 16 ns drops the vector-and-jump step on the path to the first handler instruction. Add exactly the named parts before handler start and nothing after it.`,
      },
      {
        question: `Practice: A 64-bit bus runs at 100 MHz with one 8-byte transfer per cycle. Bursts of 8 transfers each pay 2 arbitration cycles. What are the peak and effective bandwidths? (A) 800 MB per second peak, 640 MB per second effective (B) 800 MB per second for both (C) 80 MB per second peak, 64 MB per second effective (D) 640 MB per second peak, 800 MB per second effective`,
        answer: `Correct answer is (A). Peak is 8 bytes x 100,000,000 transfers per second = 800 MB per second. A burst moves 8 transfers x 8 bytes = 64 bytes in 8 transfer cycles plus 2 arbitration cycles = 10 cycles. At 100 MHz, 10 cycles take 100 ns, so effective bandwidth is 64 bytes / 100 ns = 640 MB per second. Option (B) forgets that arbitration cycles move no data. Option (C) misplaces the megabyte scale by a factor of ten. Option (D) swaps peak and effective, but arbitration can only subtract from peak, never add to it. Count bytes per burst first, then divide by the whole burst time including arbitration.`,
      },
    ],
    cheat: [
      "Controller = hardware registers; driver = software that programs them. STATUS READY says data is valid.",
      "MMIO: device registers at memory addresses, load/store access, side effects and cache rules. Isolated: separate port space, IN/OUT.",
      "Polling: CPU loops on STATUS and copies data; wasted cycles = wait cycles / cycles per check.",
      "Interrupt: device notifies, vector selects ISR, CPU returns after EOI or source clear; latency excludes ISR time.",
      "Interrupt-driven transfer still copies per word in the ISR; interrupt alone is notification, not data movement.",
      "DMA: CPU writes address, count, direction and control; controller bus-masters the block; completion by status or IRQ.",
      "Burst holds bus for a sequence; cycle stealing takes single cycles; transparent uses idle cycles only.",
      "DMA correctness: clean dirty CPU lines before device reads, invalidate stale lines after device writes, honour IOMMU mappings.",
      "Interrupt latency = finish current instruction + save context + vector/jump; ISR execution and return are service cost, not latency.",
      "DMA break-even: fixed setup cycles divided by CPU-copy cycles saved per word gives the word count where DMA starts to pay.",
      "Effective bus bandwidth = bytes per burst / (transfer + arbitration + wait/turnaround time); peak counts transfers alone.",
      "Interleaving pays only if bank cycle, not bus width, is the limit and consecutive blocks deal to different banks; same-bank strides stall.",
    ],
    recap: `I/O controllers expose DATA, STATUS and CONTROL registers with device-specific side effects, addressed either by memory-mapped load and store access or by isolated port instructions. Programmed I/O keeps the CPU in a polling loop and on the data path, interrupt-driven I/O lets the CPU work until a vectored, prioritised interrupt calls a handler that still moves the data, and DMA lets a bus-mastering controller move blocks after CPU setup with completion notification. Burst, cycle-stealing and transparent modes schedule the same transfer cycles differently under bus arbitration, while synchronous timing contrasts with request-acknowledge handshaking. Cache coherence, buffer mapping and ordered descriptors determine whether completed DMA data is actually visible and safe for the CPU to consume.`,
    code: {
      title: "Polling waste and CPU-copy versus DMA word counts",
      language: "Python",
      code: `def polling_checks(clock_hz, wait_s, cycles_per_check):
    wait_cycles = clock_hz * wait_s
    checks = wait_cycles / cycles_per_check
    return wait_cycles, checks

def cpu_copy_cycles(block_bytes, word_bytes, read_cycles, store_cycles):
    words = block_bytes // word_bytes
    per_word = read_cycles + store_cycles
    return words, words * per_word

def dma_words(block_bytes, word_bytes):
    return block_bytes // word_bytes

wait_cycles, checks = polling_checks(1_000_000_000, 0.002, 20)
print(wait_cycles, checks)

words, cycles = cpu_copy_cycles(4096, 4, 8, 8)
print(words, cycles)
print("dma_word_transfers", dma_words(4096, 4))`,
      explanation: "The polling function converts wait time to CPU cycles first and divides by the check cost second, which is the order that exposes busy-wait waste. The copy function counts words before multiplying by read-plus-store cost, and the DMA counter shows that the transfer count itself is unchanged by DMA; what changes is that a bus-mastering controller, not CPU load and store instructions, performs those word transfers.",
    },
    diagram: {
      title: "Three ways to move device data",
      caption: "Polling and interrupt-driven transfer keep the CPU copying each word; DMA moves the block by bus mastering after setup.",
      mermaid: `flowchart TD
    DEV[Device and controller] --> POLL[Programmed I/O CPU polls STATUS CPU copies each word]
    DEV --> IRQ[Interrupt-driven I/O IRQ and vector ISR copies each word]
    DEV --> DMA[DMA controller bus master]
    CPU[CPU setup address count direction] --> DMA
    DMA --> MEM[Main memory buffer]
    POLL --> MEM
    IRQ --> MEM
    DMA --> DONE[Completion IRQ CPU checks status]`,
    },
  },
  "gate-cs-computer-organization-and-architecture-instruction-pipelining-performance-hazards": {
    intro: `Picture a car wash with rinse, soap, scrub, dry and polish bays in a row. One car takes all five bays in turn, yet once the line is moving a finished car can emerge at every step because different cars occupy different bays. Instruction pipelining overlaps the work of different instructions by dividing execution into stages, classically fetch, decode and register read, execute, memory access and write back, so several instructions are in flight at once. A non-pipelined instruction that needs five 1 ns stage delays takes 5 ns and four instructions take 20 ns, because each stage idles while another works. Pipelined, the first instruction still needs all five stages, but after fill one instruction can complete per cycle, giving ideally 1 instruction per ns at a 1 ns period. The gain is throughput, not a fivefold shorter latency for one instruction, and overlap creates hazards where a resource, a needed value or the next instruction address is unavailable in time. Real performance is therefore ideal pipeline timing plus measured stalls, priced through CPI and execution time.`,
    foundations: `Use k for the number of pipeline stages and n for the dynamic instruction count, with clock period T. The five classic stages are IF instruction fetch, ID decode and register read, EX execute and address calculation, MEM memory access, and WB write back. Pipeline registers IF/ID, ID/EX, EX/MEM and MEM/WB store intermediate values, register identifiers and control bits between stages; they are internal implementation state, not architectural registers such as R1. With no hazards and equal stage times, cycles = n + k - 1 and ideal speedup over doing the same k stages sequentially per instruction is n x k / (n + k - 1), approaching k for large n. With unequal stage delays, the clock period must cover the slowest stage plus launch, setup and skew overhead. CPU time = InstructionCount x CPI x ClockPeriod. Ideal scalar CPI is about 1 after fill, and actual CPI = 1 + total stall cycles / instruction count when stall sources do not overlap. A bubble is an empty pipeline slot carrying no architectural effect; forwarding delivers an available value early, whereas stalling holds an instruction until its value or resource exists.`,
    concepts: [
      {
        title: "Laundry stations: overlap the baskets, do not shorten one basket",
        body: `Picture a laundry with five stations in a row, where each basket of washing must be fetched, sorted, washed, dried and put away, and picture each machine instruction as one basket making the same five-stop journey. A single basket still needs all five stations in turn, so its latency, the time from start to finish for that one basket, is the sum of the five station times no matter how clever the queue is. The gain from pipelining is throughput, the number of finished baskets per hour once every station has work. With five stations taking one unit each, one basket alone finishes at time 5. Five baskets processed one at a time finish at time 25, because only one station works while the other four idle. Arranged as a pipeline, the baskets finish at times 5, 6, 7, 8 and 9, so the same five baskets are done at time 9 and a steady stream completes one basket per unit time. The early moments, when the first stations are busy and the later ones still wait for the first basket to arrive, are called fill, and the emptying tail at the end is drain. Now add a wrinkle: if a basket needs the sorted result of the basket directly ahead of it before it can be washed, the folding station must finish before the wash can start, and the line may have to leave a gap. That gap, and its cousins, are called hazards, and pricing them honestly is the rest of this lesson.`,
      },
      {
        title: "Five stations every instruction passes through, from fetch to write-back",
        body: `IF uses the PC to fetch instruction bits and prepares the sequential next PC. ID decodes opcode and function fields, extracts immediates, prepares control and reads source registers. EX runs the ALU for arithmetic, comparison or base-plus-displacement address calculation. MEM reads or writes data memory for loads and stores and simply carries results for ALU-only instructions. WB writes the ALU result, loaded data or link value to the register file; stores and ordinary conditional branches normally write no general-purpose register. Pipeline registers stand between stages, holding instruction bits, PC information, decoded control, register values, immediates, ALU results, store data, destination identifiers and write controls so different instructions occupy different stages in the same cycle. Latency is start-to-finish time for one instruction; throughput is completions per unit time. In a five-stage pipeline with 0.8 ns stages, ideal latency is 5 x 0.8 = 4 ns while steady-state throughput is 1 / 0.8 ns = 1.25 billion instructions per second. Edge case: pipeline registers are not architectural registers a program can name.`,
      },
      {
        title: "Ideal cycles, fill and drain, speedup and the stage-limited clock",
        body: `Derive ideal timing from the first instruction: it needs k cycles to traverse all stages, and each later instruction in a hazard-free stream completes one cycle after its predecessor, giving cycles = k + (n - 1) = n + k - 1. For k = 5 and n = 20, cycles = 20 + 5 - 1 = 24; at 2 ns per cycle elapsed time is 48 ns, against a non-pipelined 20 x 5 x 2 = 200 ns, for speedup 200 / 48 = about 4.17. The formula speedup = n x k / (n + k - 1) shows the limit k approached only as n grows, because fill and drain overhead dominates short streams. Unequal stages change the clock, not the stage count idea: delays IF 1.2 ns, ID 0.8 ns, EX 1.7 ns, MEM 2.3 ns and WB 0.7 ns force T_clk at least max = 2.3 ns before register overhead, because MEM must finish before the next edge. Register overhead adds clock-to-Q, combinational delay, setup and skew. Edge case: a deeper pipeline with long register overhead, unbalanced stages or bigger branch penalties can lose to a shallower balanced design. Why the speedup approaches the stage count and never reaches it: the fill cost of the first journey and the drain of the last are fixed costs set by the number of stages, so doubling the stream length halves their weight per instruction, which is exactly what the denominator spread over n expresses. The derivation also quietly assumes that every stage takes the same time, that pipeline registers cost nothing, and that no instruction ever waits for another. Each assumption has a visible failure mode. Unequal stages force the clock to the slowest station, leaving faster stations idle for part of every cycle, register launch and setup delays add a tax to every cycle, and a short loop or frequent branch repeatedly pays fill and drain before the stream amortises them. Hazards convert some cycles into empty slots, so the ideal cycle count becomes a lower bound rather than a schedule. The practical reading is to compute ideal cycles from the stage count, compute the real clock period from the slowest stage plus overhead, and multiply the two separate quantities without confusing either one for the other.`,
      },
      {
        title: "Two instructions reach for the same single tool at once",
        body: `A structural hazard is a simultaneous demand for the same hardware that exists in insufficient copies or ports, independent of any data value. The classic case is one single-ported unified memory: in cycle 3 a five-stage pipeline may fetch instruction I3 in IF while earlier load I1 needs data memory in MEM, and one port cannot serve both accesses. Solutions are separate instruction and data memories or caches, a multi-ported memory with enough bandwidth, or stalling one operation. Other examples are one ALU shared for PC increment and execution, register-file ports too few for simultaneous reads and writes, and a single multi-cycle divider needed by two divide instructions. A long-latency memory alone is not automatically a structural hazard; it becomes one only when its occupancy denies the resource to another simultaneous operation, otherwise it is a latency stall. Edge case: stalls resolve correctness but surrender the throughput the duplicate resource would have preserved.`,
      },
      {
        title: "Dependencies RAW, WAR and WAW versus hazards that actually stall",
        body: `A dependency is an ordering relationship in the instruction stream; a hazard is the timing failure that results under a particular pipeline schedule. RAW, read after write, is a true dependency: I1 ADD R1, R2, R3 followed by I2 SUB R4, R1, R5 needs I2 to read the new R1 from I1. WAR, write after read, is I1 reading R1 before younger I2 overwrites it. WAW, write after write, is two instructions writing one destination, where the younger architectural write must end last. In a classic in-order five-stage pipeline with reads in ID, writes in WB and fixed stage order, WAR normally cannot occur because the older instruction reads before the younger reaches WB, and WAW normally cannot occur because WB order follows program order; RAW can occur because a younger instruction reaches ID while the older producer has not yet written back. Edge case: register renaming removes WAR and WAW name dependencies in out-of-order designs, but true RAW value needs remain. Stating the stage and ordering assumptions is part of classifying any dependency.`,
      },
      {
        title: "Ready-list scheduling: rename the names, issue what is ready",
        body: `A superscalar out-of-order core separates three orders that an in-order pipeline fuses. Dispatch reads the architectural register names through a rename map and gives each destination a fresh physical register from a free list, while the reorder buffer remembers program order. Renaming versions destinations, so a younger writer no longer overwrites the physical register an older reader is using, which removes WAR name dependencies, and two writers to one architectural register receive different physical registers, which removes WAW name dependencies. Sources are then tracked in reservation stations or issue queues, each with ready bits per physical source. An instruction issues out of program order as soon as its physical sources are ready, meaning every RAW producer has finished, and a functional unit of the right kind is free, provided the issue width per cycle allows it. Completion may happen in any order, but commit to architectural state and exceptions still follow program order through the reorder buffer. Structural limits remain: a full reorder buffer, an empty free list, too few ports or a busy few functional units stall dispatch or issue even when names are distinct. Renaming removes false name dependence, never the true data dependence of a consumer on its producer value.`,
      },
      {
        title: "Forwarding ALU results and newest-producer priority",
        body: `Forwarding, or bypassing, sends a result from a later pipeline register directly to a consumer ALU input before WB updates the register file. An ALU result computed in EX during cycle 3 rests in EX/MEM at the cycle end; a dependent consumer reaching EX in cycle 4 selects that EX/MEM value instead of the stale register-file read, using the path EX/MEM to EX. A producer farther ahead supplies its write-back value through MEM/WB to EX. The forwarding unit matches consumer source identifiers against ahead destination identifiers, checks that the producer actually writes a register, and gives priority to the newest producer. Example: ADDI R1, R0, 3, then ADDI R1, R0, 4, then ADD R2, R1, R1 must use 4 from the younger producer in EX/MEM, not 3 from the older producer in MEM/WB. Without forwarding, the consumer reading R1 in ID during cycle 3 would read the old value because the producer writes in WB during cycle 5, requiring stalls under the stated register timing. Edge case: forwarding delivers only values already produced; it cannot accelerate data that does not yet exist.`,
      },
      {
        title: "The load result arrives one station too late for its consumer",
        body: `A load differs from an ALU instruction because its value appears only after MEM, while an immediately dependent consumer needs the value at the start of its EX stage. In LOAD R1, 0(R2) followed by ADD R3, R1, R4, the load reaches MEM in cycle 4 and produces data at the cycle end, exactly when the following ADD would need it in EX, so forwarding that cycle is too late. Under the classic five-stage assumptions with forwarding to EX and write-first register timing, one bubble is inserted: the ADD is held in ID during cycle 4, a bubble occupies EX, PC and IF/ID freeze so the ADD is not fetched twice, and in cycle 5 MEM/WB forwards the loaded value into the ADD EX stage. A hazard-detection unit stalls when the ID/EX stage is a load with destination rd nonzero and the IF/ID instruction truly reads rd as a source, while control flows a bubble into ID/EX and lets the load continue. Moving an independent OR R5, R6, R7 between load and ADD fills the gap without changing semantics when no hidden dependency forbids the reorder. Edge case: the one-bubble count belongs to this five-stage timing model, not to every pipeline.`,
      },
      {
        title: "Control hazards, branch resolution, prediction and flush cost",
        body: `A control hazard exists when the next fetch address depends on a branch decision not yet known. If a branch resolves in EX and fetch optimistically continues sequentially, younger instructions may already occupy IF and ID when the branch proves taken. In the stated five-stage predict-not-taken model, those two wrong-path instructions are flushed to bubbles, no register or memory side effect from them may commit, the PC redirects to the target, and the penalty is two lost slots. Resolving in ID leaves fewer younger instructions to discard, resolving later leaves more, and a branch target buffer can supply the target earlier, so penalty must be derived from the resolution stage and policy rather than memorised. Static prediction uses a fixed rule such as not taken, taken or backward-taken forward-not-taken. A one-bit dynamic predictor repeats the last outcome and can mispredict twice around a loop exit and re-entry. A two-bit saturating counter has strongly and weakly taken and not-taken states and needs two contrary outcomes to reverse a strong prediction, adding hysteresis. BTB caches targets and a return-address stack predicts returns. Edge case: a misprediction can be wrong in direction, target, or both for an indirect branch.`,
      },
      {
        title: "Hysteresis in action: tracing 1-bit and 2-bit predictors on TTTTN",
        body: `Read this trace with its starting state stated, because the count depends on it. Outcomes are T, T, T, T, N for taken, taken, taken, taken, not taken, a loop taken four times then exiting once. A 1-bit predictor simply predicts the last outcome and flips its state to whatever just happened, so it earns one misprediction when the loop first turns taken and another when it exits. A 2-bit saturating counter instead holds four states, strongly not taken, weakly not taken, weakly taken and strongly taken, predicts taken only in the two taken states, steps one state toward the outcome on every branch, and saturates at the ends. That hysteresis means one contrary outcome cannot reverse a strong prediction, so a loop that is usually taken survives its single exit with one weak-taken state left over. The worked trace counts both predictors step by step and converts misses per branch into a CPI contribution using branch frequency times penalty. A predictor also does not finish the control problem, since a taken branch still needs a target from a target buffer or a recomputation, and indirect branches can mispredict target apart from direction.`,
      },
      {
        title: "P2 coda: delayed branches and gshare predictors",
        body: `A delayed branch lets the instruction in the slot after a branch execute before control transfers, which can hide the branch latency in a simple in-order pipeline when that slot holds useful independent work, otherwise it holds a NOP, and the arrangement complicates exceptions and later out-of-order designs that rarely use it. A gshare predictor instead correlates branches: a global history register records recent taken and not-taken outcomes across all branches, that history is hashed with the current branch address, and the hash selects a 2-bit counter in a pattern history table, so the same branch can be predicted differently depending on the recent path that reached it. Neither idea removes misprediction when a pattern is new or changes, and gshare still needs a target mechanism for taken branches.`,
      },
      {
        title: "Turning stalls into CPI and then into execution time",
        body: `Ideal scalar CPI near 1 describes a filled hazard-free pipeline, not a promise. Use CPI_actual = 1 + total stall cycles / instruction count when stalls do not overlap, or add frequency-weighted contributions: load-use stalls from 20 percent loads of which 25 percent are immediately dependent at one cycle give 0.20 x 0.25 x 1 = 0.05, and branch stalls from 15 percent branches of which 40 percent mispredict at two cycles give 0.15 x 0.40 x 2 = 0.12, for CPI = 1 + 0.05 + 0.12 = 1.17 if the simplified events are counted independently. Execution time then follows CPUTime = IC x CPI x T_clk: 2 million instructions at CPI 1.17 and 2 GHz, period 0.5 ns, give 2,000,000 x 1.17 x 0.5 ns = 1.17 ms. Processor comparison must use CPI x T_clk for equal instruction count: A at 0.5 ns and CPI 1.4 costs 0.70 ns per instruction, beating B at 0.7 ns and CPI 1.05 costing 0.735 ns. Beyond the teaching model, renaming removes false WAR and WAW dependencies, out-of-order execution runs ready instructions while committing in program order, and precise exceptions require older work committed, the faulting instruction uncommitted and younger work squashed. Edge case: deeper pipelines shorten nominal stages but can enlarge branch penalties, register overhead and hazard complexity. Why stall contributions may be added, and when addition misleads: average CPI is total cycles divided by total instructions, and each stall source contributes its frequency per instruction multiplied by its penalty in slots, so independent, non-overlapping stalls add exactly as expectations do. The addition fails when two stall reasons claim the same slot, as when one empty cycle is simultaneously a load-use bubble and part of a branch flush, because the real schedule loses that slot once while the sum charges it twice. It also fails in the optimistic direction on modern designs, where out-of-order execution runs ready independent instructions during another instruction's wait and hides part of the nominal penalty, and a cache or memory queue under contention can make a penalty grow beyond its textbook value. Finally, CPI belongs to a program and a compiler schedule as much as to a pipeline, since moving one independent instruction between a load and its consumer can erase a bubble the raw frequency model counted as inevitable. Treat the additive formula as a transparent model whose terms can be audited, not as a constant stamped on the machine.`,
      },
      {
        title: "Amdahl ceiling: a fast slice cannot shrink the rest",
        body: `Amdahl law prices an optimisation by the fraction of the original execution time it touches, not by its local speedup alone. If fraction f of the original time is sped up by factor s, and the remaining fraction 1 - f is untouched, the new time is the old time multiplied by (1 - f) plus f divided by s, so overall speedup is 1 divided by that sum. Two limits discipline intuition. As s grows without bound the sped slice vanishes but the untouched rest remains, giving the ceiling speedup 1 divided by (1 - f), which a barely-scoped optimisation can never cross however heroic the local design. And f must be a time fraction of the original run: a hot loop holding 20 percent of instructions may hold a quite different percent of cycles once stalls and memory waits are priced, and using the wrong f silently inflates every conclusion. The worked example with f = 0.20 and s = 5 turns an impressive local fivefold gain into a modest whole-program gain and then reads off its ceiling.`,
      },
      {
        title: "Throughput, response time, utilisation, and an honest benchmark average",
        body: `Three words price three different things and must not be swapped. Throughput is completions per unit time for a whole system or stream, the jobs or instructions finished per second once running. Response time, also called turnaround or latency at system scale, is the time one chosen job spends from submission to completion, queue waiting included. Utilisation is the fraction of time one resource is busy, a pure ratio with no time unit. A resource can sit at 90 percent utilisation while individual jobs still wait a long time in queues, and a pipeline can finish one instruction per cycle in throughput while that instruction still spends five cycles in flight as latency. Little law ties the first two together in steady state: the average number of jobs in the system equals throughput multiplied by average response time, with matching units. For benchmark summaries across separate programs, speedups are ratios and multiply, so their fair centre is the geometric mean, the nth root of the product of the ratios, which also survives inverting the baseline to its reciprocal. The arithmetic mean of speedups overweights the largest ratio and breaks that reciprocal symmetry. Equal weighting per benchmark is still an assumption, and merging phases of one workload into one total time is a separate calculation from averaging ratios.`,
      },
      {
        title: "Power follows voltage squared and frequency, energy follows voltage squared",
        body: `Dynamic power for switching capacitance is P = alpha x C x V squared x f, where C is the capacitance being switched, V is supply voltage, f is clock frequency and alpha is the activity factor, the fraction of that capacitance actually toggling per cycle. Read the formula as two statements. Power rises linearly with frequency at fixed voltage, and quadratically with voltage, and energy per cycle is power divided by frequency, so the frequency cancels and energy per cycle follows alpha x C x V squared alone. Slowing the clock at fixed voltage therefore lowers power and stretches elapsed time in the same proportion, leaving dynamic energy for a fixed cycle count unchanged. Raising frequency usually forces a voltage lift to keep the longer logic paths inside the shorter period, and then power climbs faster than frequency while energy per cycle climbs with the voltage square. Leakage power, memory, interconnect and I/O sit outside this dynamic term, and leakage energy even grows when a job is slowed down, because the leak runs for longer. Performance claims that ignore the voltage needed for a new frequency are pricing only half of the trade.`,
      },
    ],
    worked: [
      {
        title: "Compute ideal cycles and speedup for 50 instructions on five stages",
        body: `Given k = 5 stages, n = 50 independent instructions, equal stage times and no hazards. Step 1, ideal pipeline cycles: cycles = n + k - 1 = 50 + 5 - 1 = 54 cycles. Step 2, non-pipelined cycles for the same stage work: each instruction takes k = 5 sequential stage-times, so cycles = n x k = 50 x 5 = 250 stage-times. Step 3, ideal speedup: 250 / 54 = about 4.63. Step 4, interpret the gap from 5: the first instruction completes at cycle 5 rather than cycle 1, and the last stages drain after the final fetch, so 54 rather than 50 cycles are required. Step 5, limit check: as n grows, n x k / (n + k - 1) approaches k = 5 from below. A companion count with k = 6 and n = 15 gives cycles = 15 + 6 - 1 = 20. If a single stall cycle is added to the 50-instruction case, total cycles become 55 and realised speedup falls to 250 / 55 = about 4.55 under the same equal-time comparison.`,
      },
      {
        title: "Schedule a load-use pair with one bubble and remove it by scheduling",
        body: `Use IF, ID, EX, MEM, WB with load data ready at the end of MEM and forwarding into EX. Sequence: I1 LOAD R1, 0(R2); I2 ADD R3, R1, R4; I3 OR R5, R6, R7. Without a stall, I1 occupies IF cycle 1, ID 2, EX 3, MEM 4, WB 5, while I2 would occupy IF 2, ID 3, EX 4, MEM 5, WB 6. In cycle 4 the load is in MEM producing R1 at the end of the cycle, but the ADD needs R1 at the start of EX in that same cycle, so the value is too late. Insert one bubble: hold I2 in ID during cycle 4 with a bubble in EX and freeze PC and IF/ID; in cycle 5 I2 enters EX and forwards the load value from MEM/WB; I2 then takes MEM in cycle 6 and WB in cycle 7, so the pair costs exactly one added slot. Reordering independent I3 between load and ADD gives LOAD, OR, ADD with no bubble, provided memory, exception and control semantics are preserved, because OR does useful work while the load reaches MEM.`,
      },
      {
        title: "Apply forwarding and newest-producer priority to a register chain",
        body: `Sequence: I1 ADDI R1, R0, 3; I2 ADDI R1, R0, 4; I3 ADD R2, R1, R1, in a five-stage pipeline with forwarding to EX inputs. Step 1, I1 computes 3 in EX and carries it in EX/MEM, then MEM/WB, then writes R1 in WB. Step 2, I2 computes 4 one cycle later and overwrites the architectural intention for R1. Step 3, when I3 reaches EX, two ahead instructions have destination R1: I2 is the newest producer in EX/MEM holding 4, and I1 is older in MEM/WB holding 3. Step 4, priority rule: the forwarding unit selects the EX/MEM path because the most recent producer in program order must supply the value I3 reads. Step 5, result: I3 computes R2 = 4 + 4 = 8, not 6. Step 6, architectural completion: I1 writes 3, I2 later writes 4, and I3 writes 8, preserving sequential semantics. A simpler ALU pair, ADD R1, R2, R3 then SUB R4, R1, R5, also needs no stall because the SUB EX stage follows the ADD EX stage and receives the result through EX/MEM forwarding.`,
      },
      {
        title: "Schedule six instructions on a two-wide ready, renaming issue list",
        body: `Assume issue width 2 per cycle, an ALU instruction issued in one cycle supplies its result to a dependent issued in the next cycle, a LOAD issued in cycle 1 supplies its data to a dependent issued in cycle 5, and commit will follow program order through the reorder buffer. Program: I1 LOAD R1, 0(R2); I2 ADD R3, R1, R4; I3 ADD R5, R6, R7; I4 ADD R6, R8, R9; I5 ADD R10, R6, R11; I6 ADD R6, R12, R13. Step 1, renaming at dispatch: I3 reads the old physical register currently mapped for R6, I4 writes R6 into a fresh physical register, I5 is mapped to read I4's fresh register, and I6 writes R6 into yet another fresh register. Step 2, cycle 1: issue I1 on the memory unit and I3 on an ALU, even though I2 sits between them in program order, because I2 waits on RAW data from I1 while I3 is independent. Step 3, cycle 2: issue I4, whose operands R8 and R9 are ready; its WAR relation to I3 reading old R6 is gone by renaming, since I3 already captured the old physical source and I4 writes a different one. Step 4, cycle 3: issue I5, now supplied by I4's completed result, and issue I6 in the second slot; I6 has a WAW relation to I4 on architectural R6, removed because it owns a different physical destination. Step 5, cycle 4: I2 still cannot issue, its LOAD data arrives only at the end of this cycle, so ready slots idle on a true RAW dependence. Step 6, cycle 5: issue I2. Step 7, completion order is I3, I4, then I5 and I6, then I1, then I2, but commit order stays I1 through I6, so the final architectural R6 is I6's value, while I5 correctly consumed I4's value through the physical mapping fixed at its dispatch. Finite physical registers, reorder-buffer entries and ports would stall dispatch earlier if exhausted.`,
      },
      {
        title: "Build CPI from stall frequencies and convert to execution time",
        body: `Given base CPI 1, 20 percent loads, 25 percent of loads immediately followed by a dependent use costing one bubble, 15 percent branches, 40 percent of branches mispredicted at two cycles each, 2 million instructions and a 2 GHz clock, with stall events counted independently in this simplified average. Step 1, load-use contribution: 0.20 x 0.25 x 1 = 0.05 cycles per instruction. Step 2, branch contribution: 0.15 x 0.40 x 2 = 0.12 cycles per instruction. Step 3, actual CPI: 1 + 0.05 + 0.12 = 1.17. Step 4, total cycles: 2,000,000 x 1.17 = 2,340,000 cycles. Step 5, clock period: 1 / (2 x 10 to the power 9) = 0.5 ns. Step 6, execution time: 2,340,000 x 0.5 ns = 1,170,000 ns = 1.17 ms. Step 7, cross-check by stalls per instruction: in 1000 instructions the model predicts 50 load-use bubbles and 120 branch-penalty cycles, totalling 170 extra cycles on 1000 ideal cycles. A separate count of 2000 instructions with 300 extra stall cycles gives CPI = (2000 + 300) / 2000 = 1.15.`,
      },
      {
        title: "Combine a load-use bubble with a taken-branch flush and count every lost slot",
        body: `Use the classic five stages IF, ID, EX, MEM and WB, with full forwarding into EX, load data ready at the end of MEM, branches resolved in EX, and a predict-not-taken policy. The dynamic sequence is I1 LOAD R1, 0(R2), then I2 ADD R3, R1, R4, then I3 BEQ R3, R0, target, where the branch is taken, followed in sequential fetch by wrong-path instructions I4 and I5, with the target instruction fetched from the target address afterwards. Step 1, place the first three without hazards: I1 would run IF1 ID2 EX3 MEM4 WB5, I2 would run IF2 ID3 EX4 MEM5 WB6, and I3 would run IF3 ID4 EX5 MEM6 WB7. Step 2, apply the load-use rule: I1 produces R1 only at the end of cycle 4 in MEM, but I2 needs R1 at the start of EX in cycle 4, so I2 is held in ID during cycle 4, a bubble occupies EX, and PC and IF/ID freeze so I3 also waits in IF. I2 then runs EX5 MEM6 WB7, receiving R1 forwarded from MEM/WB to EX in cycle 5, exactly one slot later than the ideal. Step 3, follow the branch: I3 runs ID5 and EX6, and in EX6 it needs R3, which I2 produced in EX5 and now forwards from EX/MEM, so the ALU-to-branch dependency costs no extra bubble since the load bubble already shifted the pair apart. Step 4, count the flush: at cycle 6, I4 occupies ID and I5 occupies IF, both fetched along the predicted sequential path, and when the branch resolves taken at the end of EX6 they are flushed, losing two slots with no architectural effect allowed from either. Step 5, fetch the target instruction in IF7, then ID8 EX9 MEM10 WB11, so it completes in cycle 11. Step 6, total the damage: the four useful instructions I1, I2, I3 and the target would ideally take 4 + 5 - 1 = 8 cycles, the actual completion is cycle 11, and the difference is exactly 3 lost slots, namely 1 load-use bubble plus 2 flushed wrong-path slots. Resolving the branch one stage earlier would leave only the instruction then in IF to flush, which shows why the penalty belongs to the resolution stage and policy, not to the branch opcode alone.`,
      },
      {
        title: "Trace TTTTN on 1-bit and 2-bit predictors and convert misses to CPI",
        body: `Outcomes are T, T, T, T, N, repeated each loop execution. Assume the 1-bit predictor starts having last seen N, the 2-bit counter starts weakly not taken, the penalty is 2 cycles per misprediction, branches are 20 percent of instructions, and other stalls are ignored for this isolated branch price. Step 1, 1-bit trace: predict N for outcome T, miss, state becomes T; predict T for T, hit; predict T for T, hit; predict T for T, hit; predict T for outcome N, miss, state becomes N. That is 2 misses per 5 branches. Step 2, 1-bit repeat: the state ends at N, exactly the start state, so every repeated group also misses 2 per 5, a rate of 2 / 5 = 0.40 misses per branch. Step 3, 2-bit trace from weakly not taken: outcome T is predicted N, miss, counter moves to weakly taken; outcome T is predicted T, hit, counter moves to strongly taken; the next two T outcomes are predicted T, hits, counter stays strongly taken; outcome N is predicted T, miss, counter drops only to weakly taken. That is 1 miss per 5 branches. Step 4, 2-bit repeat: starting weakly taken, the four T outcomes hit and restore strongly taken, then the N misses once and returns to weakly taken, so the steady rate is 1 / 5 = 0.20 misses per branch. Step 5, CPI price: contribution = branch fraction x misses per branch x penalty, giving 0.20 x 0.40 x 2 = 0.16 for 1-bit and 0.20 x 0.20 x 2 = 0.08 for 2-bit. Step 6, isolated CPI totals are 1 + 0.16 = 1.16 and 1 + 0.08 = 1.08, or per 1000 instructions, 200 branches with 80 misses costing 160 cycles against 40 misses costing 80 cycles. Step 7, starting-state warning: a 2-bit counter reset to strongly not taken misses the first two T outcomes as well, 3 misses in the first group, before settling to the same steady behaviour, so an exam that hides the initial state has hidden part of the answer.`,
      },
      {
        title: "Speed a 20 percent slice by five and find the ceiling",
        body: `Given fraction f = 0.20 of the original execution time sped up by s = 5, with the remaining 0.80 untouched. Step 1, split a 100-unit original run: the hot slice is 20 units and the rest is 80 units. Step 2, new time for the slice: 20 / 5 = 4 units. Step 3, new total time: 80 + 4 = 84 units. Step 4, overall speedup: 100 / 84 = 1.1905, reported as about 1.19. Step 5, formula check: speedup = 1 / ((1 - f) + f / s) = 1 / (0.80 + 0.20 / 5) = 1 / (0.80 + 0.04) = 1 / 0.84 = about 1.19, matching. Step 6, ceiling: even an infinitely fast slice leaves the 80 untouched units, so the maximum possible speedup is 100 / 80 = 1.25, also given by 1 / (1 - f) = 1 / 0.80. Step 7, percent reading: elapsed time fell by 16 units, a 16 percent time reduction, while speedup as a ratio rose by about 19 percent, and neither number is the local fivefold figure. Step 8, sensitivity: reaching an overall speedup of 1.20 at s = 5 would need (1 - f) + f / 5 = 1 / 1.20 = 0.8333, so 1 - 0.8f = 0.8333 and f = 0.1667 / 0.8 = about 0.2083, just over 20 percent of original time. The untouched remainder, not the brilliance of the accelerator, sets the ceiling.`,
      },
      {
        title: "Separate throughput, response time and utilisation in one snapshot",
        body: `Given a 600-second measurement window in which 3600 jobs complete, the average number of jobs present in the system is 48, and the CPU is busy for 540 of the 600 seconds. Step 1, throughput: 3600 completions / 600 seconds = 6 jobs per second. Step 2, response time by Little law: average number in system = throughput x average response, so 48 = 6 x R and R = 48 / 6 = 8 seconds per job on average, queue waiting included. Step 3, utilisation: 540 / 600 = 0.90, so the CPU is busy 90 percent of the window. Step 4, reading the three together: a 90 percent busy CPU coexists with an 8-second average response, because utilisation says nothing about how long a job waits behind others or in I/O, and response time says nothing about how many jobs finish per second. Step 5, levers kept separate: adding capacity or removing the bottleneck resource raises throughput, shortening a job queue or prioritising short jobs can cut response for chosen jobs while possibly lowering total throughput, and driving utilisation to 100 percent by admitting more work usually lengthens queues and response. Step 6, pipeline scale check with the same words: five stages at 1 ns give one instruction completion per nanosecond in steady throughput, while one instruction still spends 5 ns as latency, so even inside one core throughput and response time diverge as soon as fill and queueing enter.`,
      },
      {
        title: "Average four benchmark speedups geometrically, not arithmetically",
        body: `Given speedups over a baseline of 2, 4, 8 and 16 on four separate benchmarks, each a ratio of baseline time to new time. Step 1, product: 2 x 4 x 8 x 16 = 1024. Step 2, geometric mean: the fourth root of 1024, taken as square root of square root, sqrt(1024) = 32 and sqrt(32) = about 5.657, so the geometric mean speedup is about 5.66. Step 3, arithmetic mean for contrast: (2 + 4 + 8 + 16) / 4 = 30 / 4 = 7.5, which overstates the centre because the largest ratio dominates a sum. Step 4, reciprocal check: the normalised new times are 1/2, 1/4, 1/8 and 1/16, namely 0.5, 0.25, 0.125 and 0.0625, whose product is 1 / 1024 and whose geometric mean is about 0.1768, exactly 1 / 5.657. Reversing the baseline therefore reciprocates the geometric mean correctly. Step 5, the arithmetic mean fails that symmetry, since reversing gives (0.5 + 0.25 + 0.125 + 0.0625) / 4 = 0.234375, whose reciprocal is about 4.27, not 7.5. Step 6, scope warning: this mean weights each benchmark ratio equally and suits separate benchmark suites; if the four were phases of one job, the honest total speedup would come from summing the actual old and new times, not from averaging ratios. State what is being averaged before averaging it.`,
      },
      {
        title: "Double the frequency with a voltage lift and price power and energy",
        body: `Given effective switched capacitance alpha x C = 20 nF, baseline voltage 1.0 V and baseline frequency 2 GHz, with dynamic power only in this model. Step 1, baseline power: P = 20 x 10 to the power -9 x 1.0 squared x 2 x 10 to the power 9 = 40 watts. Step 2, target: frequency doubles to 4 GHz and the stated voltage needed to sustain it is 1.2 V. Step 3, new power: P = 20 x 10 to the power -9 x 1.44 x 4 x 10 to the power 9 = 115.2 watts. Step 4, factor check: power scales by voltage squared times frequency ratio, 1.44 x 2 = 2.88, and 40 x 2.88 = 115.2 watts. Step 5, energy per cycle: baseline alpha x C x V squared = 20 nJ per cycle, and the target gives 20 x 1.44 = 28.8 nJ per cycle, a factor of 1.44. Step 6, energy for a fixed job: the cycle count is unchanged, so dynamic energy rises by 1.44 even though elapsed time halves, which also follows from power factor 2.88 multiplied by time factor 0.5. Step 7, contrast at fixed voltage: halving frequency halves dynamic power and doubles time, leaving dynamic energy per fixed cycle count unchanged, while leakage, excluded here, would add energy over the longer run. A frequency claim without its voltage is only half a power claim.`,
      },
    ],
    exam: [
      {
        question: `Practice: A 6-stage pipeline executes 15 independent instructions with no hazards. How many cycles are required? (A) 15 (B) 20 (C) 21 (D) 90`,
        answer: `Correct answer is (B) 20. The first instruction needs k = 6 cycles to traverse the pipeline, and each of the remaining 14 instructions completes one cycle later, so cycles = n + k - 1 = 15 + 6 - 1 = 20. Option (A) omits fill time. Option (C) is n + k, the common off-by-one error from forgetting that the first completion already counts the first instruction in a filled stream. Option (D) multiplies stages by instructions, which is the non-pipelined count, not the overlapped count.`,
      },
      {
        question: `Practice: In the classic five-stage model with full forwarding, a LOAD is immediately followed by an ADD using the loaded register. How many bubbles are required? (A) Zero, because forwarding solves all hazards (B) One (C) Two (D) Five`,
        answer: `Correct answer is (B) one. ALU results are ready at the end of EX and can be forwarded to the next EX, but load data is ready only at the end of MEM. The immediately following ADD would need the value at the start of its EX in the same cycle the load is in MEM, which is too late, so the consumer is held one cycle in ID with a bubble in EX and then forwarded from MEM/WB. Option (A) overgeneralises forwarding to data not yet produced. Option (C) would fit a different timing model, not the stated classic one. Option (D) confuses stage count with stall count.`,
      },
      {
        question: `Practice: In a renamed out-of-order core, I1 ADD R5, R6, R7 is followed by I2 ADD R6, R8, R9 and then I3 ADD R10, R6, R11, all operands ready except through these registers. Which dependence still forces waiting? (A) I2 must wait for I1 because of WAR on R6 (B) I2 can dispatch with a fresh physical destination, but I3 must wait for I2 result on R6 because of RAW (C) I3 reads the old R6 because renaming delays every read by one instruction (D) No instruction ever waits, because renaming removes all dependences`,
        answer: `Correct answer is (B). I2 writes R6 while I1 reads the old R6, a WAR name relation, and renaming gives I2 a fresh physical destination, so I2 need not wait for I1 result, only for its own ready operands and issue slot. I3 reads R6 after I2 in program order, so rename maps its source to I2 physical register, a true RAW dependence on I2 computed value, which no renaming can remove. Option (A) keeps the WAR stall that renaming exists to delete. Option (C) misreads the map update: reads after a renamed writer see the new physical register. Option (D) overclaims: renaming removes false name dependences, never true data need. Commit still follows program order even though issue did not.`,
      },
      {
        question: `Practice: A program executes 2000 instructions, ideal CPI is 1, and 300 extra stall cycles occur. What is average CPI? (A) 1.00 (B) 1.15 (C) 1.30 (D) 0.15`,
        answer: `Correct answer is (B) 1.15. Ideal execution takes 2000 cycles at CPI 1, stalls add 300, so total cycles = 2300 and CPI = 2300 / 2000 = 1.15. Option (A) ignores the stalls. Option (C) adds 300 stalls per 1000 instructions rather than per 2000. Option (D) reports only the stall contribution 300 / 2000 = 0.15 and forgets the base cycle every instruction still needs. The decomposition is CPI = 1 + stalls / instructions = 1 + 0.15.`,
      },
      {
        question: `Practice: A fraction 0.20 of a program execution time is sped up by a factor of 5, and the rest is unchanged. What is the overall speedup, and what is the ceiling as the local speedup grows without bound? (A) About 1.19 overall, with a 1.25 ceiling (B) 1.25 overall, with no ceiling below 5 (C) About 2.00 overall, the average of 1 and 5 weighted by nothing in particular (D) 5 overall, because the hot slice dominates by definition`,
        answer: `Correct answer is (A). New time fraction is (1 - 0.20) + 0.20 / 5 = 0.80 + 0.04 = 0.84, so speedup is 1 / 0.84 = about 1.19. The ceiling sets the slice time to zero, leaving 0.80, for 1 / 0.80 = 1.25. Option (B) reports the ceiling as the achieved value at s = 5. Option (C) averages speedups arithmetically, but times add and speedup is a reciprocal of total time, so ratios do not average that way. Option (D) confuses the local speedup of the slice with the whole-program speedup, ignoring that 80 percent of the original time was never touched. The untouched fraction is the ceiling.`,
      },
      {
        question: `Practice: Machine A advertises 600 MIPS and 200 MFLOPS peak, machine B advertises 300 MIPS and 100 MFLOPS peak, yet the same job takes 12 seconds on A and 6 seconds on B. Which conclusion is sound? (A) A is exactly twice as fast because its ratings are double (B) A sustains double the floating-point rate on this job because its peak is double (C) The ratings alone cannot rank job times, and the measured job time says B was faster on this job (D) MIPS and MFLOPS are measured times, so the 12 and 6 second clocks must be faulty`,
        answer: `Correct answer is (C). MIPS counts instructions per second, which depends on how many instructions the ISA and compiler use for the same work and on CPI, so more MIPS can even mean more, smaller instructions doing the same job slower. MFLOPS counts floating operations per second under a counting rule that must be stated: what counts as one operation, whether a fused multiply-add or a vector lane counts once or many times, at what precision, and peak against sustained are different claims, and a memory-bound job sustains far below any peak. Option (A) treats a rating ratio as a job-time ratio with no same-job evidence. Option (B) assumes the job is floating-point-rate bound at peak, contradicted by the measured times. Option (D) reverses evidence and advertisement: execution time on the same job is the ground truth both ratings must be judged against. Rank machines for a job by time on that job, with counts read only as explanations.`,
      },
      {
        question: `Practice: Stage delays are IF = 1 ns, ID = 1.5 ns, EX = 2.2 ns, MEM = 3 ns and WB = 0.8 ns, ignoring register overhead. What is the minimum pipeline clock period? (A) 1.5 ns (B) 2.2 ns (C) 3 ns (D) 8.5 ns`,
        answer: `Correct answer is (C) 3 ns. Every stage must complete within one period, so the period is at least the maximum stage delay: max(1, 1.5, 2.2, 3, 0.8) = 3 ns, set by MEM. Option (A) chooses a middle stage that would let MEM overrun the edge. Option (B) chooses EX for the same error. Option (D) sums all stages, which prices a non-pipelined instruction rather than a pipeline clock. Register overhead would raise the 3 ns bound further.`,
      },
      {
        question: `Practice: I1 ADDI R1, R0, 3 and I2 ADDI R1, R0, 4 both write R1, and I3 ADD R2, R1, R1 follows in a fully forwarding five-stage pipeline. What operands does I3 actually receive for R1? (A) 3 and 3, read from the register file during decode (B) 4 and 4, forwarded from the newest producer I2 (C) 3 and 4, one from each producer (D) 0 and 0, because forwarding cannot help here`,
        answer: `Correct answer is (B). When I3 reaches EX, I2 is the newest preceding writer of R1 and its result 4 is held in EX/MEM ready to forward, while I1 is the older writer holding 3 in MEM/WB. Program order demands that I3 read the value 4, and the forwarding unit gives the newest producer priority, so I3 computes R2 = 4 + 4 = 8. Option (A) uses the old register-file contents seen at decode time, before either producer had written back. Option (C) mixes two generations of the same register inside one instruction, which would correspond to no sequential execution at all. Option (D) denies a working path: an ALU result in EX/MEM is exactly the value forwarding exists to deliver, unlike load data that does not yet exist.`,
      },
      {
        question: `Practice: Branches are 20 percent of instructions and a misprediction costs 2 cycles. In steady repetition a 1-bit predictor misses 2 per 5 branches and a 2-bit predictor misses 1 per 5. What CPI contribution does each add? (A) 1-bit 0.16 and 2-bit 0.08 (B) 1-bit 0.08 and 2-bit 0.16 (C) 0.40 and 0.20, because penalty is already inside the miss rate (D) 2.00 and 1.00, because every miss costs the penalty per instruction`,
        answer: `Correct answer is (A). Misses per branch are 2 / 5 = 0.40 for the 1-bit predictor and 1 / 5 = 0.20 for the 2-bit predictor. Contribution per instruction is branch frequency times misses per branch times penalty: 0.20 x 0.40 x 2 = 0.16, and 0.20 x 0.20 x 2 = 0.08. Option (B) swaps the predictors, although the 2-bit hysteresis is the one that spends the loop exit in a weak state. Option (C) reports the miss rates and forgets both the 20 percent branch frequency and the 2-cycle penalty. Option (D) charges every instruction a penalty, as if branches were the whole program. A predictor count becomes a CPI term only after frequency and penalty are multiplied in.`,
      },
    ],
    cheat: [
      "Ideal cycles = n + k - 1; ideal speedup = n x k / (n + k - 1), approaching k only for large n.",
      "Latency = time for one instruction through all stages; throughput = completions per unit time after fill.",
      "Clock period is at least the slowest stage plus register launch, setup and skew overhead.",
      "Structural hazard: same resource demanded twice in one cycle; duplicate the resource or stall.",
      "RAW needs the producer value; WAR and WAW are name dependencies normally safe in-order, removed by renaming.",
      "Forwarding EX/MEM to EX and MEM/WB to EX delivers ready values; newest producer wins priority.",
      "Classic load-use costs one bubble: load data arrives after MEM, consumer EX would need it too early.",
      "CPU time = IC x CPI x ClockPeriod; CPI_actual = 1 + total stall cycles / instruction count if non-overlapping.",
      "2-bit predictor: strongly/weakly taken/not-taken saturating states; one contrary outcome cannot flip a strong prediction (hysteresis).",
      "Amdahl: speedup = 1 / ((1-f) + f/s); infinite local speedup still caps at 1/(1-f), with f as original time fraction.",
      "Dynamic power = alpha x C x V squared x f; energy per cycle follows V squared, so a frequency lift needing higher V costs quadratically.",
      "Renaming removes WAR/WAW name stalls only; true RAW waits remain, and ROB/free-list/port limits can stall dispatch or issue while commit stays in order.",
    ],
    recap: `Pipelining divides fetch, decode, execute, memory and write-back work across pipeline registers so many instructions progress at once, improving throughput while one instruction still traverses every stage. Ideal timing n + k - 1 cycles and speedup n x k / (n + k - 1) assume equal stages and no hazards; the slowest stage and register overhead set the real clock. Structural hazards are resource conflicts, RAW dependencies may be forwarded with newest-producer priority, load-use remains a classic one-bubble case, and control hazards are resolved by prediction, earlier resolution or flushing wrong-path work without committing it. Actual CPI adds stall contributions to the ideal, and execution time prices instruction count, CPI and clock period together.`,
    code: {
      title: "Pipeline cycles, speedup, CPI and execution-time calculator",
      language: "Python",
      code: `def ideal_cycles(instructions, stages):
    return instructions + stages - 1

def ideal_speedup(instructions, stages):
    return instructions * stages / (instructions + stages - 1)

def cpi_with_stalls(instructions, stall_cycles):
    return 1.0 + stall_cycles / instructions

def execution_ms(instructions, cpi, freq_hz):
    period_s = 1.0 / freq_hz
    return instructions * cpi * period_s * 1000.0

def time_per_instruction_ns(cpi, period_ns):
    return cpi * period_ns

print(ideal_cycles(50, 5))
print(round(ideal_speedup(50, 5), 2))
print(cpi_with_stalls(2000, 300))
print(execution_ms(2000000, 1.17, 2000000000))
print(time_per_instruction_ns(1.4, 0.5))
print(time_per_instruction_ns(1.05, 0.7))`,
      explanation: "Each function mirrors one derivation in the lesson: cycles add stages minus one instead of multiplying, speedup divides sequential stage-times by overlapped cycles, CPI adds stall cycles per instruction to the ideal base, and execution time converts the full product to milliseconds. The final comparisons price CPI together with clock period, which is the only fair same-instruction-count comparison between processors.",
    },
    diagram: {
      title: "Five-stage pipeline with registers between stages",
      caption: "Instructions advance one stage per cycle; pipeline registers carry values and control so stages can work on different instructions simultaneously.",
      mermaid: `flowchart LR
    IF[IF Fetch] --> R1[IF/ID register]
    R1 --> ID[ID Decode and read]
    ID --> R2[ID/EX register]
    R2 --> EX[EX Execute and address]
    EX --> R3[EX/MEM register]
    R3 --> MEM[MEM Memory access]
    MEM --> R4[MEM/WB register]
    R4 --> WB[WB Write back]
    EX -.->|Forwarding| EX
    MEM -.->|Forwarding| EX`,
    },
  },
};
