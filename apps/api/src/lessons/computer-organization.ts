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
    intro: `No single memory technology is both fast and large: registers are fastest but number in the dozens, DRAM is gigabytes but hundreds of times slower than the ALU, and disks are terabytes but thousands of times slower again. The memory hierarchy resolves the conflict by stacking technologies and exploiting locality: small, fast levels close to the processor hold what is being used now, and larger, slower levels hold everything else. The hardware moves data between levels automatically, in blocks, and the program usually never notices.

That illusion is the subject of this chapter. Locality (temporal and spatial) is why it works; address decomposition into tag, index and offset is how a cache decides where to look; associativity and replacement policies decide what to keep; write policies decide when data travels downward; and AMAT turns hit rates into an average access time you can compare across designs. The same machinery extends to virtual memory and TLBs, where the address itself is translated, and to multi-core coherence, where caches must agree.

For GATE CSE this is one of the most numerical topics in computer organisation: bit-slicing an address, counting misses, converting local to global miss rates, and sizing memory from chips. The chapter develops each idea with explicit formulas and traces, and includes an interactive cache simulator where you can change the geometry and watch the sets fill, conflict misses appear, and AMAT respond.`,
    prereq: `This chapter assumes binary arithmetic, basic statistics (averages) and the pipeline vocabulary from earlier. Use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Powers of 2 | Compute $\\log_2 1024 = 10$, $\\log_2 4096 = 12$ | Every bit doubles: 2¹⁰ = 1024, 2¹² = 4096 |
| Binary and hex | Convert an address like 0x12C between bases | 0x12C = 0001 0010 1100 |
| Bit slicing | Take the low $k$ bits: \`x & (2^k − 1)\` | The low bits are the offset |
| Deterministic formulas | Convert hit rates to AMAT | AMAT = hit + miss rate × penalty |
| Ratios | Convert 0.05 to 5% and back | Miss rate = 1 − hit rate |
| Chip geometry | Multiply rows × columns of chips | 4 × 4 chips of 4K×8 gives 16K×32 |
| Units | Know KiB vs KB, ns vs cycles | 1 KiB = 1024 B; time = cycles × clock period |
| Paging basics | Split an address into page number and offset | The offset is the same idea as a cache offset |

One warm-up in the chapter's language: every cache question starts by cutting an address into fields, so make sure you can count bits before you count misses.`,
    foundations: `Throughout, a cache has capacity $C$ bytes, block (line) size $B$ bytes, associativity $E$ (ways), and $S = C/(B \\cdot E)$ sets.

- **Address fields:** offset $= \\log_2 B$ bits, index $= \\log_2 S$ bits, tag $=$ address width $-$ index $-$ offset.
- **Block address:** $A \\gg \\log_2 B$; set index: block address $\\bmod S$; tag: block address $\\gg \\log_2 S$.
- **Hit/miss:** a hit if the tag is present in the indexed set; otherwise a miss, then fill an empty way or evict (LRU/FIFO/random).
- **Miss types (3C):** compulsory (first access to a block), conflict (would hit in a fully associative cache of the same size), capacity (would miss even there).
- **AMAT:** hit time + miss rate × miss penalty. Multi-level: $AMAT = t_1 + m_1(t_2 + m_2(t_3 + \\dots))$.
- **Local miss rate:** misses in a level divided by accesses to that level. **Global miss rate:** misses in a level divided by all processor accesses (the product of the local rates of all levels above).
- **Write policies:** write-through (always to the next level) or write-back (only on eviction); write-allocate or no-write-allocate on a miss.
- **Memory interfacing:** chips arranged as rows (capacity) × columns (word width); $n$ address bits select $2^{n}$ locations; interleaving spreads consecutive addresses across banks.
- **Virtual memory:** virtual address = VPN | page offset; the TLB caches VPN → PPN; the page table holds valid bits and permissions.
- **Coherence:** all cores see a consistent view of each address (MESI states Modified, Exclusive, Shared, Invalid).`,
    concepts: [
      {
        title: "The hierarchy and the memory wall",
        body: `A memory hierarchy stacks technologies so that the average access is fast and the total capacity is large.

| level | typical size | typical latency | technology |
|---|---|---|---|
| registers | hundreds of bytes | sub-ns | flip-flops |
| L1 cache | 32–64 KiB | 1–4 cycles | SRAM |
| L2 cache | 256 KiB–2 MiB | ~10–14 cycles | SRAM |
| L3 cache | 8–32 MiB | ~30–50 cycles | SRAM |
| main memory | GiBs | ~100 ns (200–400 cycles) | DRAM |
| SSD | hundreds of GiB | ~100 µs | flash |
| disk | TiB | ~10 ms | magnetic |

**SRAM versus DRAM.** SRAM stores a bit in a 6-transistor cell that holds its value as long as power is on: fast, expensive, no refresh. DRAM uses one transistor and a capacitor, must be refreshed, and is much denser and cheaper but slower. That is why caches are SRAM and main memory is DRAM.

**The memory wall.** Processor speed grew faster than DRAM latency, so a main-memory access costs hundreds of cycles. Every level of the hierarchy exists to hide that gap.

**How data moves.** Transfers happen in blocks (a cache line, a page), not words, and the hardware manages the movement transparently. A hit is served by the level; a miss fetches from the next level and may evict something.

> **Common traps.** Treating registers as part of "main memory"; forgetting that a miss fetches the whole block (spatial locality is the payoff); and assuming a lower level is always slower *for every access* (banking and interleaving can overlap).

**Quick self-check.** If L1 takes 1 ns and DRAM 100 ns and 95% of accesses hit L1, the average is $0.95\\cdot1 + 0.05\\cdot100 = 5.95$ ns, dominated by the 5% misses.`,
      },
      {
        title: "Locality and the working set",
        body: `A hierarchy helps only because programs are predictable in two ways.

**Temporal locality.** Recently used data is likely to be used again soon. Loops reuse the same instruction and often the same variables; a counter stays hot in a register or L1 for millions of iterations.

**Spatial locality.** Nearby addresses are likely to be used soon. Arrays are traversed in order, instructions are fetched sequentially, and a cache line of 64 bytes brings in neighbours "for free". This is why block size matters: a bigger block exploits more spatial locality but brings in more useless data and increases the miss penalty.

**Working set.** The set of blocks a program touches in a window of time. If the working set fits in a level, the miss rate is low; if it thrashes (the working set exceeds capacity), misses explode.

**Consequences in code.** Summing a row-major array row by row is fast; summing it column by column reuses each cache line many times less and can be an order of magnitude slower. Linked lists and pointer chasing have poor spatial locality, whereas contiguous vectors have excellent. Iterating a large array twice in one pass is better than two separate passes if the second pass would re-fetch everything.

**Measuring.** Hit rate, miss rate and average memory access time quantify locality for a given trace and a given cache geometry.

> **Common traps.** Assuming locality is a property of the language (it is a property of the access pattern), and forgetting that the block fetch rewards spatial locality only when the neighbours are actually used.

**Quick self-check.** A 4 KiB working set in a 32 KiB L1 stays resident; the same loop over a 1 GiB array will miss on almost every new line no matter how often it loops.`,
      },
      {
        title: "Address decomposition: tag, index, offset",
        body: `Every cache question starts by slicing the address.

For a cache with capacity $C$, block size $B$ and associativity $E$:
- number of blocks $= C/B$;
- number of sets $S = C/(B\\cdot E)$;
- offset bits $= \\log_2 B$;
- index bits $= \\log_2 S$;
- tag bits $= W - \\text{index} - \\text{offset}$, for a $W$-bit address.

The address is then \`tag | index | offset\`. The offset chooses a byte inside the block, the index chooses the set, and the tag identifies which block currently occupies the way.

**Example.** 32-bit addresses, 32 KiB cache, 64 B blocks, 4-way: blocks $= 512$, sets $= 128$, so offset 6 bits, index 7 bits, tag 19 bits.
For address 0x2F4C: offset $= 0x2F4C \\bmod 64 = 12$; block address $= 0x2F4C \\gg 6 = 0xBD = 189$; index $= 189 \\bmod 128 = 61$; tag $= \\lfloor 189/128 \\rfloor = 1$.

\`\`\`widget
{"kind":"cache"}
\`\`\`

**Try it.** Load "Conflict demo" with the 64 B cache, 16 B block, direct-mapped: 0x00 and 0x40 share a set and evict each other. Switch to 2-way: both tags now fit and the misses become hits. Then shrink the cache or lengthen the trace to create capacity misses.

> **Common traps.** Computing the index from the raw address's low bits instead of from the block address; forgetting that the tag is everything above index + offset; and mixing bytes with blocks.

**Quick self-check.** With 8 sets and 32 B blocks, the index is 3 bits and the offset 5; address 0x1234 has offset 0x14 and index $(0x1234 \\gg 5) \\bmod 8 = 0x91 \\bmod 8 = 1$.`,
      },
      {
        title: "Direct-mapped caches",
        body: `A direct-mapped cache has one way per set ($E = 1$), so every block has exactly one possible home: set $=$ block address $\\bmod S$.

**Lookup.** Index selects the single candidate; compare its tag (and valid bit); hit if equal, miss otherwise; on a miss, overwrite that entry. No replacement policy is needed: the victim is forced.

**Pros.** One comparator, the fastest possible hit path, minimal hardware.

**Cons.** Alternating accesses to two blocks that share a set thrash even when the rest of the cache is empty. For example, with 4 sets and 16 B blocks, addresses 0x00 and 0x40 both map to set 0 (block addresses 0 and 4): the sequence 0x00, 0x40, 0x00, 0x40 misses every time. This is the classic conflict miss, and the interactive cache lab shows it disappearing when the associativity rises to 2.

**Set index arithmetic.** With 8 sets, blocks 0 and 8 collide (8 mod 8 = 0), as do 0 and 16, etc. The tag distinguishes them, but only one can be resident.

> **Common traps.** Thinking a bigger cache removes conflicts (it only spreads them; two addresses can still collide), and reading the set number from the byte offset bits instead of the block address.

**Quick self-check.** In a 1 KiB direct-mapped cache with 32 B blocks (32 sets), address 0x000 and 0x400 both map to set 0, since their block addresses 0 and 32 differ by 32.`,
      },
      {
        title: "Set-associative and fully associative caches",
        body: `Set-associative caches generalise: $E$ ways per set, index selects the set, and all $E$ tags in that set are compared in parallel (a MUX selects the hit).

- $E = 1$: direct-mapped (fastest, most conflicts).
- $E =$ number of blocks: fully associative (one set, no index; most flexible, most comparators, slowest hit).
- In between: $E$-way, the usual compromise (4–16 ways in real L1/L2 caches).

**Same capacity, different geometry.** A 32 KiB cache with 64 B blocks has 512 blocks. As associativity rises: 1-way → 512 sets, 2-way → 256 sets, 4-way → 128 sets, 8-way → 64 sets, fully associative → 1 set of 512 ways. The tag grows as the index shrinks.

**Why associativity helps.** A block can occupy any way in its set, so two conflicting blocks can coexist. The cost is $E$ comparators plus a MUX on the hit path, and possibly longer eviction logic. Empirically the miss rate improves sharply from 1 to 2–4 ways and flattens after 8.

**Fully associative** is reserved for small structures (TLBs, victim caches, small L1s) because comparing every tag costs area and energy.

> **Common traps.** Recomputing the index bits with the wrong associativity (the same capacity has fewer sets when $E$ is larger), and assuming more associativity is always faster (hit time rises even as misses fall).

**Quick self-check.** A 16 KiB cache with 32 B blocks and 8 ways has $512/8 = 64$ sets: 6 index bits, 5 offset bits.`,
      },
      {
        title: "Replacement policies and the 3C miss types",
        body: `On a miss with no empty way, the cache must evict something.

**Policies.**
- **LRU (least recently used):** evict the block unused for the longest time. It approximates the future by the past and has the *stack property*: the contents of an $n$-way cache are always contained in those of an $(n+1)$-way cache, so more associativity never increases misses under LRU.
- **FIFO:** evict the oldest inserted. It can suffer **Belady's anomaly** (a larger cache with more misses), because it ignores reuse.
- **Random:** cheap, no bookkeeping, surprisingly competitive.
- **Optimal (Belady):** evict the block needed farthest in the future. It is unimplementable online but is the bound used to grade the others.

**The 3Cs.** Classify each miss:
- **Compulsory:** the first ever access to that block (cold miss).
- **Capacity:** it would also miss in a fully associative cache of the same capacity.
- **Conflict:** it would hit in that fully associative cache but misses here because of limited associativity.

Algorithm: mark compulsory by unique block; for the others, simulate a fully associative cache of the same size; if the block is present there, call it conflict, else capacity.

**Example trace** 0x00, 0x40, 0x00, 0x40 with 4 sets, 16 B blocks, direct-mapped: first 0x00 compulsory, 0x40 compulsory, then both alternate misses of the same blocks. In the fully associative version both blocks fit, so the later misses are conflict. Raising the associativity removes them; if the working set exceeded the capacity, they would be capacity misses instead.

> **Common traps.** Counting distinct blocks versus distinct block *addresses* for compulsory misses, and calling a miss conflict merely because it is not compulsory (capacity must be ruled out).

**Quick self-check.** A loop over 8 blocks in a 4-block cache misses on every block every iteration after the first pass: capacity, not conflict.`,
      },
      {
        title: "Write policies and write traffic",
        body: `A write must eventually reach the next level, and the policy decides when.

**Write-through.** Every write goes to the cache *and* the next level (often with a write buffer to hide the latency). Simple, and every level always holds fresh data, but it consumes bandwidth on every store.

**Write-back.** The write updates only the cache and sets a **dirty** bit; the block is written to the next level only when evicted. Much less traffic when the same block is written repeatedly, at the cost of a dirty bit and more complex control.

**Write misses.** *Write-allocate* fetches the block into the cache before writing (good with write-back, since the block will likely be reused); *no-write-allocate* writes straight to memory (common with write-through for streaming stores).

**Counting traffic.** For $W$ stores of one word to a set of blocks:
- write-through: $W \\times$ word size bytes sent down (plus any block fetches on write misses with allocate);
- write-back: (number of dirty evictions) × block size.

Example: 10 stores to the same block, then one eviction, 4-byte words and 16-byte blocks: write-through sends 40 bytes; write-back sends 16 (one dirty block). If each store were to a different block with no reuse, write-back could be worse because each eviction writes a whole block.

> **Common traps.** Forgetting that write-allocate also performs a read on a write miss, and assuming write-back is always better (it is better with reuse, worse for streaming one-shot writes).

**Quick self-check.** With write-through, no-write-allocate, 8 stores of 4 bytes: 32 bytes written to memory and no block fetched. With write-back + write-allocate, the first store misses and fetches 16 bytes, then all 8 stores are in-cache and one eviction later writes 16.`,
      },
      {
        title: "AMAT and multi-level hierarchies",
        body: `Average memory access time (AMAT) converts hit rates into the number that matters:

$AMAT = \\text{hit time} + \\text{miss rate} \\times \\text{miss penalty}$.

For one level: if hit time is 1 cycle, miss rate 5% and the miss costs 100 cycles, then $AMAT = 1 + 0.05\\cdot100 = 6$ cycles. The 5% of misses dominate.

**Multi-level.** The miss penalty of L1 is the AMAT of L2, and so on:
$AMAT = t_1 + m_1\\left(t_2 + m_2\\left(t_3 + \\dots\\right)\\right)$,
where $t_i$ is the hit time at level $i$ and $m_i$ its local miss rate.

Example: L1 1 cycle, $m_1 = 5\\%$; L2 10 cycles, $m_2 = 20\\%$; DRAM 100 cycles:
$AMAT = 1 + 0.05(10 + 0.2\\cdot100) = 1 + 0.05\\cdot30 = 2.5$ cycles.

**Local versus global miss rate.** The *local* rate at L2 is misses/accesses to L2 (20% above); the *global* rate is misses at L2 divided by all processor accesses, $m_1 \\cdot m_2 = 0.05 \\cdot 0.2 = 1\\%$. Questions mix these deliberately: "the L2 miss rate" usually means local unless stated.

**Improving AMAT.** Lower hit time (smaller/faster cache), lower miss rate (more capacity/associativity, prefetching), or lower miss penalty (multilevel, critical-word-first, wider buses).

> **Common traps.** Multiplying the global instead of the local rate in the formula, and adding penalties instead of nesting them.

**Quick self-check.** If $m_1$ halves to 2.5%, AMAT becomes $1 + 0.025\\cdot30 = 1.75$ cycles: a 30% improvement from halving the L1 miss rate.`,
      },
      {
        title: "Memory interfacing: chip expansion and interleaving",
        body: `Memory chips come in limited shapes, so systems are built by expanding in two directions.

**Chip expansion.** A chip of $R$ words × $W$ bits can be combined:
- **rows** for capacity: $k$ chips in parallel-address but separate chip selects give $kR$ words;
- **columns** for word width: $w$ chips sharing the address and chip select, each driving its own data bits, give $Ww$ bits per word.

To build 16K × 32 from 4K × 8: rows $= 16K/4K = 4$, columns $= 32/8 = 4$, so **16 chips**. Address lines: 14 bits total (16K), of which 12 go to every chip and the top 2 select the row via a 2-to-4 decoder. Data lines: 32, with each group of 8 from one column chip.

**Interleaving.** Memory is often split into banks that can serve requests in parallel:
- **Low-order interleaving:** consecutive words go to different banks, so a sequential stream overlaps accesses and the effective bandwidth multiplies. With 4 banks of access time $t$, 4 consecutive words take about $t + 3\\cdot t/4$ instead of $4t$.
- **High-order interleaving:** consecutive blocks live in the same bank; it behaves like more capacity, not more bandwidth.

**Address decoding** is the chip-select logic: which chip (or bank) responds to this address. Getting it wrong means aliasing: two addresses hitting the same cell.

> **Common traps.** Counting only chips for the width (or only for capacity), mixing address-line counts with data widths, and assuming interleaving always helps (it does for sequential streams; random accesses may not benefit).

**Quick self-check.** 32K × 16 from 8K × 8 chips: rows $32/8 = 4$, columns $16/8 = 2$: 8 chips and 15 address lines (32K).`,
      },
      {
        title: "Virtual memory, the TLB and the paged path",
        body: `Virtual memory gives each program its own address space and makes physical memory paging invisible.

**Address translation.** A virtual address is \`VPN | offset\`. The page table maps VPN → PPN (physical page number) with valid, protection and dirty bits. The physical address is \`PPN | offset\` (the offset is unchanged). If the PTE is not valid, a **page fault** traps to the OS, which loads the page and retries.

**TLB.** The translation lookaside buffer is a small, fully associative (or high-associativity) cache of PTEs. Translation: look up VPN in the TLB; on a hit, get the PPN immediately; on a miss, walk the page table (one or more memory accesses) and refill the TLB.

**Effective access time.** With TLB hit rate $p$, TLB miss cost $c_{walk}$, cache hit time $1$, cache miss penalty $P$ (and miss rate $m$):
$EAT = p(1 + \\text{cache terms}) + (1-p)(c_{walk} + 1 + \\text{cache terms})$.
Numbers: $p = 0.98$, walk $= 20$ cycles, cache hit $= 1$, miss $= 100$, miss rate $m = 0.02$:
$EAT \\approx 1 + 0.02\\cdot20 + 0.02\\cdot100$? Careful: TLB miss and cache miss are separate events, so add their expected costs: $1 + (1-p)c_{walk} + mP = 1 + 0.02\\cdot20 + 0.02\\cdot100 = 1 + 0.4 + 2 = 3.4$ cycles.

**Virtually indexed, physically tagged** caches can start the index before translation finishes, since the offset (and low index bits) are unchanged by translation; the tag comparison waits for the TLB.

> **Common traps.** Equating a TLB miss with a page fault (a TLB miss is usually just a walk), and forgetting that the page offset is not translated.

**Quick self-check.** 4 KiB pages and 32-bit virtual addresses give 20 VPN bits and 12 offset bits; a 4-byte PTE page table has $2^{20}$ entries.`,
      },
      {
        title: "Cache coherence preview: MESI",
        body: `Private caches create a consistency problem: two cores may hold different copies of the same address.

**Coherence** is the per-address contract: a read returns the latest write to that address, and all writes to one address are seen in the same order by every core. It does *not* promise ordering across different addresses (that is memory consistency, a separate issue).

**Invalidation protocol with MESI.**
- **M** (modified): this copy is dirty and unique; no other cache has it.
- **E** (exclusive): clean and unique.
- **S** (shared): clean, possibly in several caches.
- **I** (invalid): not present.

Two cores read X: both go S. Core 1 writes: it gets M and sends invalidations, leaving core 2 at I. Core 2 reads again: a cache-to-cache transfer (or write-back then read) brings X back, and both go S.

**False sharing.** Two independent variables in the same cache line ping-pong between cores even though the program never shares them. Padding or per-thread data alignment fixes it.

**Why it is hard.** Coherence needs snooping or a directory, network messages, and careful ordering; the exam usually asks for the state transitions or the number of invalidations, not the protocol's wire details.

> **Common traps.** Thinking coherence makes a read-modify-write atomic across addresses (it does not; locks are needed), and confusing coherence with consistency.

**Quick self-check.** Two cores both have X in S, then core 1 writes X: core 1 becomes M, core 2 becomes I, and the next read by core 2 must fetch the modified value.`,
      },
      {
        title: "Exam traps and a checklist",
        body: `A final checklist for cache and memory questions.

1. **Slice the address.** Sets $= C/(B\\cdot E)$; offset $= \\log_2 B$; index $= \\log_2 S$; tag $=$ the rest. Use the block address, not the raw address, for index and tag.
2. **Count accesses, not bytes.** A block fetch on a miss is one memory transaction of $B$ bytes; a write-back is another.
3. **AMAT is nested.** $t_1 + m_1(t_2 + m_2 t_3)$. Local miss rate at a level uses accesses to that level; global uses all processor accesses.
4. **3C attribution.** Compulsory = first touch. For the rest, compare with a fully associative cache of the same capacity: hit there ⇒ conflict, miss there ⇒ capacity.
5. **Write policies.** Write-through sends every store; write-back sends dirty evictions; write-allocate adds a read on a write miss.
6. **Interleaving.** Rows = capacity, columns = width; low-order interleaving overlaps consecutive addresses, high-order does not.
7. **TLB ≠ page fault.** A TLB miss walks the page table; a page fault means the PTE is invalid.
8. **Coherence is per address.** It does not make compound operations atomic.

**Common numbers to sanity-check:** hit rate + miss rate = 1; capacity $\\ge$ block size; sets $\\times$ ways $\\times$ block $= C$; AMAT lies between hit time and hit time + miss penalty.

**Exam strategy.** Write tag/index/offset with bit counts, simulate the trace on paper (or in the interactive lab), and derive formulas before plugging in numbers.

**Quick self-check.** 64 KiB, 4-way, 32 B blocks: blocks $= 2048$, sets $= 512$, offset 5, index 9, tag $= 32 - 14 = 18$.`,
      },
    ],
    worked: [
      {
        title: "Tag, index and offset for a 4-way cache",
        body: `Find the address fields for a 32 KiB, 4-way cache with 64 B blocks and 32-bit addresses.

**Counts.** Blocks $= 32768/64 = 512$; sets $= 512/4 = 128$.
**Bits.** Offset $= \\log_2 64 = 6$; index $= \\log_2 128 = 7$; tag $= 32 - 7 - 6 = 19$.

So the address is \`tag(19) | index(7) | offset(6)\`, and the cache holds $128 \\times 4 \\times 64 = 32768$ bytes ✓.

**One address.** 0x2F4C = 0010 1111 0100 1100:
- offset = low 6 bits = 001100 = 12;
- index = next 7 bits = 0100 110? Extract numerically: $0x2F4C \\gg 6 = 0xBD = 189$, $189 \\bmod 128 = 61$;
- tag = $189 \\gg 7 = 1$.

**Sanity check.** The tag is everything above bit 13, so tag = $0x2F4C \\gg 13 = 1$, index = $(0x2F4C \\gg 6) \\& 127 = 61$, offset = $0x2F4C \\& 63 = 12$ ✓.

**Lesson.** The bit counts follow from the three parameters, and the fields are just successive slices of the address: offset first, then index, then tag.`,
      },
      {
        title: "Tracing a direct-mapped stream",
        body: `Trace 0x00, 0x10, 0x20, 0x30, 0x00, 0x40, 0x00 through a 64 B direct-mapped cache with 16 B blocks (4 sets, offset 4 bits, index 2 bits).

| access | block | set | tag | result |
|---|---|---|---|---|
| 0x00 | 0 | 0 | 0 | miss (compulsory), set 0 ← tag 0 |
| 0x10 | 1 | 1 | 0 | miss (compulsory), set 1 ← tag 0 |
| 0x20 | 2 | 2 | 0 | miss (compulsory), set 2 ← tag 0 |
| 0x30 | 3 | 3 | 0 | miss (compulsory), set 3 ← tag 0 |
| 0x00 | 0 | 0 | 0 | hit (set 0 holds tag 0) |
| 0x40 | 4 | 0 | 1 | miss (conflict), set 0 ← tag 1 |
| 0x00 | 0 | 0 | 0 | miss (conflict: evicted by 0x40) |

Hits: 1 of 7. The first four misses are compulsory (new blocks), the last is a conflict: 0x40 and 0x00 share set 0.

If the cache were 2-way, 0x00 and 0x40 could coexist in set 0 and both later accesses would hit. If the cache were 64 B but fully associative with the same trace, all four distinct blocks fit (4 blocks) and only the compulsory misses remain.

**Lesson.** A miss after the first touch is either conflict (fixable by associativity) or capacity (fixable only by more space).`,
      },
      {
        title: "Attributing misses to the 3Cs",
        body: `Attribute the misses of the trace 0x00, 0x40, 0x00, 0x40 to the 3Cs in a 64 B direct-mapped cache with 16 B blocks.

**Direct-mapped run:** 4 accesses, 4 misses (0x00 and 0x40 alternate in set 0).

**Classification:**
- 0x00 first: no earlier block 0 → compulsory.
- 0x40 first: no earlier block 4 → compulsory.
- 0x00 again: not compulsory. Would it hit in a fully associative cache of the same capacity (4 blocks)? Both blocks 0 and 4 fit there, so yes → conflict.
- 0x40 again: same → conflict.

Counts: 2 compulsory, 2 conflict, 0 capacity.

**Contrast a smaller cache** (2 blocks, direct-mapped): the two blocks still fit in a fully associative 2-block cache, so the later accesses remain conflict misses. To get capacity misses the working set must exceed the capacity: with the trace 0x00, 0x40, 0x80, 0x00 and a 2-block cache, the final 0x00 misses even fully associative (three distinct blocks compete for two slots), so it is a capacity miss.

**Contrast more associativity:** with 2-way (2 sets) the later accesses hit, so the conflict misses vanish.

**Lesson.** The classification depends on the capacity, not only on the trace: the same access pattern has conflict misses in one geometry and capacity misses in another.`,
      },
      {
        title: "Two-level AMAT and local vs global miss rates",
        body: `Compute AMAT for L1 1 cycle (miss rate 5%), L2 10 cycles (local miss rate 20%), DRAM 100 cycles, and convert local to global.

**Nested formula.** The L1 miss costs the L2 AMAT:
$AMAT_{L2} = 10 + 0.2 \\cdot 100 = 30$ cycles.
$AMAT = 1 + 0.05 \\cdot 30 = 2.5$ cycles.

**Local versus global.**
- L2 local miss rate = 20% (misses / L2 accesses).
- L2 global miss rate = $0.05 \\times 0.2 = 1\\%$ (L2 misses / all processor accesses).
- DRAM traffic per processor access = 1%.

**A common wrong computation.** Using the global rate as the L2 local rate: $1 + 0.05(10 + 0.01\\cdot100) = 1.55$ cycles, which underestimates the penalty. Or forgetting the L1 term entirely.

**Improvement check.** If the L1 miss rate halved to 2.5%: $AMAT = 1 + 0.025 \\cdot 30 = 1.75$. If instead the L2 hit time halved to 5 cycles: $1 + 0.05(5 + 20) = 2.25$. The first change helps more here, because L1 misses dominate the product.

**Lesson.** Nest the levels, always multiply the miss rates downward, and report whether a rate is local or global.`,
      },
      {
        title: "Write traffic under two policies",
        body: `Count the memory traffic for ten 4-byte stores under two policies (16 B blocks).

**Case A: all ten stores to the same block.**
- Write-through: every store goes down: $10 \\times 4 = 40$ bytes.
- Write-back + write-allocate: the first store misses and fetches 16 B, the other nine hit in the cache, and the dirty block is written once on eviction: $16$ B down (plus the 16 B fetch).

**Case B: ten stores to ten different blocks.**
- Write-through, no-write-allocate: $10 \\times 4 = 40$ B.
- Write-back + write-allocate: ten misses fetch ten blocks ($160$ B) and evict ten dirty blocks ($160$ B), a total of $320$ B: far worse.

**Conclusion.** Write-back wins with reuse (Case A) and loses for streaming one-shot writes (Case B). That is why compilers and ISAs provide non-temporal/streaming stores for the latter.

> **Common trap.** Counting only the data written and forgetting the block fetch that write-allocate performs.

**Quick self-check.** Case A write-back sends 16 B, Case B sends 320 B; write-through is 40 B in both.`,
      },
      {
        title: "Building memory from chips",
        body: `Build a 16K × 32 memory from 4K × 8 chips.

**Rows (capacity):** $16K/4K = 4$.
**Columns (width):** $32/8 = 4$.
**Chips:** $4 \\times 4 = 16$.

**Addressing.** The 16K words need 14 address bits. Each chip has 12 address bits (4K), so every chip receives the low 12 bits, and the high 2 bits drive a 2-to-4 decoder producing the chip-select for the four rows.

**Data.** 32 data lines: within a row, the four column chips each drive 8 bits (one byte lane), all sharing the same address and chip select.

**Word size check.** Each row stores 4K × 32 bits = 4K words of 32 bits; four rows give 16K × 32 ✓.

**Interleaving contrast.** If the four rows are banks with low-order interleaving, consecutive words land in different banks and accesses overlap; with high-order interleaving, consecutive words stay in one bank, which acts like plain capacity expansion.

> **Common traps.** Swapping rows and columns (4 chips would give 16K×8, not 16K×32), and forgetting the decoder that turns the top address bits into chip selects.

**Quick self-check.** 32K × 16 from 8K × 8: rows 4, columns 2, 8 chips, 15 address bits.`,
      },
      {
        title: "Changing only the associativity",
        body: `Change only the associativity of a 32 KiB cache with 64 B blocks and compare two colliding addresses.

**Direct-mapped:** 512 sets, index 9 bits, tag 17.
**4-way:** 128 sets, index 7 bits, tag 19.

**Addresses 0x0000 (block 0) and 0x8000 (block 512).**
- Direct: $0 \\bmod 512 = 0$ and $512 \\bmod 512 = 0$: the same set, one way, so alternating accesses evict each other.
- 4-way: $0 \\bmod 128 = 0$ and $512 \\bmod 128 = 0$: still the same set, but two of the four ways hold both blocks, so both stay resident.

**Add a third address 0x10000 (block 1024).**
- Direct: set 0 again (1024 mod 512 = 0), still thrashing.
- 4-way: $1024 \\bmod 128 = 0$, set 0 with three blocks in four ways: still fine. A fifth colliding block would finally evict.

**Observations.** The index bits changed with associativity, so even the set number of a given address differs between the two designs. Associativity absorbs collisions up to E blocks; beyond that, conflict misses return.

> **Common trap.** Assuming the set of an address is a property of the address alone. It depends on the cache geometry.

**Quick self-check.** With 8-way (64 sets), blocks 0, 128, 256, …, 896 all share set 0: eight blocks fit; a ninth collides.`,
      },
      {
        title: "From virtual address to cache set",
        body: `Translate a virtual address through the TLB into a cache set.

**Given:** 32-bit virtual address 0x00003450, 4 KiB pages, TLB maps VPN 0x3 → PPN 0x5. Cache: 256 B direct-mapped, 64 B blocks (4 sets).

**Split the virtual address.** Page offset = 12 bits = 0x450; VPN = 0x3.

**TLB.** VPN 0x3 hits, PPN = 0x5, so the physical address is 0x00005450 (the offset is copied unchanged).

**Cache fields.** Offset = 6 bits: $0x5450 \\& 0x3F = 0x10 = 16$. Index = 2 bits: $(0x5450 \\gg 6) \\& 3 = 0x151 \\& 3 = 1$. Tag = $0x5450 \\gg 8 = 0x54$.

**Result.** Set 1, byte 16 within the block, tag 0x54. Compare the tag stored in set 1; hit or miss follows.

**Notes.** The offset bits are shared between the page offset and the cache offset (both derive from the address's low bits), which is why virtually indexed caches can begin indexing before the TLB answers. A TLB miss would instead trigger a page-table walk, not necessarily a page fault.

> **Common trap.** Using the virtual address for the tag: with physical tagging the tag comes from the physical address.

**Quick self-check.** If the page offset were 0x850 instead, the cache offset would be $0x850 \\& 0x3F = 0x10$ again (same low 6 bits), while the index would change with the physical page number.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). A 32 KiB cache is 4-way set associative with 64 B blocks. The number of sets is

(A) 512
(B) 128
(C) 64
(D) 32`,
        answer: `The correct choice is **(B): 128**.

Blocks = 32768/64 = 512; sets = blocks/ways = 512/4 = 128. (A) forgets the associativity; (C) would be 8-way; (D) 16-way. Trap: sets, blocks and ways are three different counts: sets × ways = blocks.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Increasing the associativity of a cache of fixed capacity primarily reduces

(A) compulsory misses
(B) conflict misses
(C) capacity misses
(D) the hit time`,
        answer: `The correct choice is **(B)**: conflict misses, the ones caused by two blocks fighting for one set.

(A) compulsory misses are the first touch and cannot be reduced by any cache change. (C) capacity misses would occur even fully associative, so associativity cannot remove them. (D) is wrong: associativity usually *increases* hit time (more comparators and a MUX). Trap: more ways helps only until the set is effectively fully associative.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Average memory access time is

(A) hit time + miss rate × miss penalty
(B) hit time × miss rate + miss penalty
(C) hit time + miss penalty
(D) miss rate × miss penalty`,
        answer: `The correct choice is **(A)**.

AMAT weights the two outcomes: hit time on a hit, hit time plus miss penalty on a miss, giving hit time + miss rate × miss penalty.

(B) multiplies instead of weighting, (C) ignores the hit fraction, (D) omits the hit time. Trap: in a multi-level hierarchy the miss penalty is itself an AMAT, so the formula nests.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). In a write-back cache, a block is written to the next level

(A) on every store
(B) when it is evicted and dirty
(C) only on a read
(D) never`,
        answer: `The correct choice is **(B)**.

Write-back marks the block dirty and defers the memory write until eviction. (A) describes write-through; (C) is irrelevant; (D) is false.

Trap: a dirty block must also be written back when the cache is flushed, and write allocation may fetch the block on a write miss first.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A TLB miss means

(A) the page is not in memory
(B) the translation is not in the TLB and a page-table walk is needed
(C) the program has an illegal address
(D) the cache missed`,
        answer: `The correct choice is **(B)**.

The TLB caches PTEs; a miss only says the PTE is not cached, so the hardware (or OS) walks the page table. (A) and (C) describe a page fault, which happens only if the PTE is invalid or protected. (D) is a different structure entirely.

Trap: TLB miss ≠ page fault, though a TLB miss may end in one.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Two cores both read address X, then core 1 writes X. Under MESI, the states of X in core 1 and core 2 become

(A) S and S
(B) M and I
(C) E and S
(D) I and M`,
        answer: `The correct choice is **(B): M in core 1, I in core 2**.

Two reads give S in both. A write must guarantee no other copy: core 1 obtains ownership (M) and invalidates core 2 (I).

(A) is the state before the write; (C) would be one reader only; (D) swaps the cores. Trap: the invalidation is what makes the next read by core 2 fetch the new value.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). To build a 16K × 32 memory from 4K × 8 chips you need

(A) 4 chips
(B) 8 chips
(C) 16 chips
(D) 32 chips`,
        answer: `The correct choice is **(C): 16 chips**.

Rows for capacity: 16K/4K = 4; columns for width: 32/8 = 4; total 16.

(A) would give 16K × 8, (B) 8K × 32 or 16K × 16 depending on the layout. Trap: both directions of expansion must be counted.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Low-order address interleaving across memory banks mainly improves

(A) capacity
(B) bandwidth for sequential accesses
(C) cache hit rate
(D) the page-table size`,
        answer: `The correct choice is **(B)**.

Consecutive words land in different banks, so their accesses overlap and the effective bandwidth rises. (A) is unchanged (same total memory); (C) is a cache property; (D) is unrelated. Trap: high-order interleaving behaves like plain capacity, not bandwidth.
`,
      },
      {
        question: `GATE-style written question (2 marks). For a 32-bit address, a 16 KiB 2-way cache with 32 B blocks: give the number of sets and the tag/index/offset widths. Then slice address 0x1234.`,
        answer: `Blocks = 16384/32 = 512; sets = 512/2 = 256. Offset = log₂32 = 5; index = log₂256 = 8; tag = 32 − 8 − 5 = 19.

0x1234 = 0001 0010 0011 0100: offset = low 5 bits = 1 0100 = 0x14 = 20; index = next 8 bits: (0x1234 >> 5) & 0xFF = 0x91 & 0xFF = 0x91 = 145; tag = 0x1234 >> 13 = 0.

Check: 0x1234 = 4660; 4660 >> 5 = 145 (index) ✓; 145 >> 8 = 0 (tag) ✓; 4660 & 31 = 20 ✓.

Trap: the index comes from the block address (after the offset), and the widths must add to 32.
`,
      },
      {
        question: `GATE-style written question (2 marks). Trace 0x00, 0x20, 0x00, 0x40 on a 64 B direct-mapped cache with 16 B blocks. Classify each miss as compulsory, conflict or capacity, and say what changes at 2-way.`,
        answer: `Geometry: 4 sets, offset 4 bits, index 2 bits.

| access | block | set | tag | result |
|---|---|---|---|---|
| 0x00 | 0 | 0 | 0 | compulsory miss |
| 0x20 | 2 | 2 | 0 | compulsory miss |
| 0x00 | 0 | 0 | 0 | hit |
| 0x40 | 4 | 0 | 1 | conflict miss (0x00 was evicted) |

Classification: two compulsory, one hit, one conflict (a fully associative 4-block cache holds both 0x00 and 0x40, so capacity is ruled out).

At 2-way (2 sets): 0x00 → set 0, 0x40 → set 0 but a second way, so the 0x40 access misses only the first time (compulsory) and the cache holds both. The conflict disappears; the count becomes two compulsory misses.

Trap: the last access is not capacity because the working set (two blocks) is smaller than the cache (four blocks).
`,
      },
      {
        question: `GATE-style written question (2 marks). L1: 2 cycles, 8% miss. L2: 12 cycles, 25% local miss. DRAM: 120 cycles. Compute AMAT and the global L2 miss rate. What if the L1 miss rate were halved?`,
        answer: `Nest: AMAT = 2 + 0.08 × (12 + 0.25 × 120) = 2 + 0.08 × 42 = 2 + 3.36 = 5.36 cycles.

Global L2 miss rate = 0.08 × 0.25 = 2% of all accesses reach DRAM.

Halving L1 miss to 4%: AMAT = 2 + 0.04 × 42 = 3.68 cycles (a 31% improvement).

Trap: do not use the global rate as the L2 local rate, and do not add the levels linearly (the DRAM penalty is multiplied by both miss rates).
`,
      },
      {
        question: `GATE-style written question (2 marks). Build 64K × 16 from 16K × 4 chips. Give rows, columns, total chips, the number of address lines and how they are distributed.`,
        answer: `Rows = 64K/16K = 4; columns = 16/4 = 4; chips = 16.

Address lines: 64K words need 16 bits. Each chip has 14 bits (16K), so the low 14 go to every chip and the top 2 select the row through a 2-to-4 decoder.

Data lines: 16, four per row (one chip per 4-bit lane).

Trap: using 4 chips only would give 64K × 4; the decoder for the top address bits is as necessary as the chips themselves.
`,
      },
    ],
    cheat: [
      `Hierarchy: registers → L1 → L2 → L3 → DRAM → SSD → disk. SRAM is fast, dense, no refresh; DRAM is cheaper, denser, slower, needs refresh. Data moves in blocks, transparently.`,
      `Locality: temporal (reuse soon) and spatial (neighbours). The working set is what a program touches in a window; if it fits, misses drop.`,
      `Address slicing: offset = log₂(block size); index = log₂(sets); tag = width − index − offset. Sets = capacity / (block × ways). Use the block address for index and tag.`,
      `Direct-mapped: one way, index picks the only candidate, victim forced. Fast but conflict-prone: two hot blocks with the same index thrash.`,
      `Set-associative: E ways per set, E parallel tag compares, victim chosen within the set. Fully associative = one set, no index. More associativity reduces conflicts but raises hit time.`,
      `3C misses: compulsory (first touch), conflict (would hit in a fully associative cache of the same size), capacity (misses even there). Attribute after marking compulsory.`,
      `Replacement: LRU (stack property, no Belady anomaly), FIFO (can suffer Belady's anomaly), random, optimal (Belady, offline bound).`,
      `Write-through: every store goes down (use a write buffer). Write-back: dirty bit, write only on eviction. Write-allocate fetches on a write miss; no-write-allocate does not.`,
      `Write traffic: write-through = stores × word size; write-back = dirty evictions × block size. Write-back wins with reuse, loses for streaming stores.`,
      `AMAT = hit time + miss rate × miss penalty. Multi-level: AMAT = t₁ + m₁(t₂ + m₂(t₃ + …)).`,
      `Local miss rate = misses at a level / accesses to that level. Global = misses at a level / all processor accesses = product of the local rates above it. Read which one is asked.`,
      `Memory expansion: rows = capacity ratio, columns = width ratio; chips = rows × columns. Address bits = log₂(total words); low bits go to every chip, high bits select the row via a decoder.`,
      `Interleaving: low-order spreads consecutive addresses across banks (bandwidth); high-order keeps consecutive addresses together (capacity-like).`,
      `Virtual memory: VA = VPN | page offset; PTE maps VPN → PPN with valid/protection/dirty bits; PA = PPN | offset. Page faults occur only when the PTE is invalid.`,
      `TLB: small associative cache of PTEs. A TLB miss triggers a page-table walk, not necessarily a fault. Virtually indexed, physically tagged caches start early because the offset is untranslated.`,
      `Effective access time: add the expected translation cost to the cache cost: hit time + (1 − p)·walk + m·penalty (keep TLB and cache miss terms separate).`,
      `Coherence is per address: a read sees the latest write, and all writes to one address are seen in the same order. MESI states M, E, S, I; a write invalidates other copies.`,
      `False sharing: independent variables in one cache line ping-pong between cores. Coherence does not make multi-address operations atomic; locks do.`,
      `Sanity checks: hits + misses = accesses; sets × ways × block = capacity; AMAT between hit time and hit time + penalty.`,
      `Trap list: index from the raw address low bits instead of the block address; local vs global miss rate; forget the write-allocate fetch; count chips in one direction only; TLB miss ≠ page fault; coherence ≠ consistency.`,
      `Exam strategy: write tag/index/offset with bit counts, simulate the trace, derive the formula symbolically, then substitute numbers.`,
    ],
    recap: `The memory hierarchy exists because no technology is both fast and large, and it works because programs are local. Temporal and spatial locality let a small, fast level serve most accesses, and the working set decides whether a level is effective. Every cache question starts from the same arithmetic: capacity, block size and associativity determine the number of sets, and the address splits into tag, index and offset.

Mapping is the core mechanism. Direct-mapped caches are fast and rigid; set-associative caches add ways and comparators to absorb conflicts; fully associative caches give maximum freedom at maximum cost. Replacement policies decide which block leaves, and the 3C classification (compulsory, conflict, capacity) diagnoses why a miss happened and what could fix it. Write policies decide when data travels downward, with write-back saving traffic when there is reuse and write-through simplifying coherence.

AMAT converts all of this into a single number, and its multi-level nesting shows why a tiny L1 miss rate still dominates the total. Memory interfacing turns chips into a system with rows for capacity and columns for width, and interleaving buys bandwidth. Virtual memory adds translation on top of the cache, with the TLB as its cache, and multiprocessors add coherence on top of that.

The exam habit that ties it together: slice the address, simulate the trace, classify the misses, then compute the time. Each step is small, and most errors come from skipping one of them.`,
    code: {
      title: "Caches and AMAT as executable checks",
      language: "python",
      code: `"""Memory hierarchy, cache mapping and AMAT, run as executable checks.

Pure standard library: address slicing, a small set-associative cache
simulator with LRU, 3C miss attribution against a fully associative cache,
AMAT nesting and chip-expansion counts.
"""
import math


def log2_exact(value):
    assert value > 0 and value & (value - 1) == 0, 'power of two expected'
    return value.bit_length() - 1


def slices(address, block_size, sets):
    """(tag, index, offset) for a byte address."""
    offset_bits = log2_exact(block_size)
    index_bits = log2_exact(sets)
    offset = address & (block_size - 1)
    index = (address >> offset_bits) & (sets - 1)
    tag = address >> (offset_bits + index_bits)
    return tag, index, offset


def simulate(trace, sets, assoc, block_size):
    """Return per-access (hit, sets snapshot) with LRU replacement."""
    slots = [[None] * assoc for _ in range(sets)]
    clock = 0
    out = []
    for address in trace:
        clock += 1
        _, index, _ = slices(address, block_size, sets)
        tag = slices(address, block_size, sets)[0]
        way = next((i for i, block in enumerate(slots[index]) if block and block[0] == tag), -1)
        hit = way >= 0
        if hit:
            slots[index][way][1] = clock
        else:
            empty = next((i for i, block in enumerate(slots[index]) if block is None), -1)
            if empty >= 0:
                slots[index][empty] = [tag, clock]
            else:
                victim = min(range(assoc), key=lambda i: slots[index][i][1])
                slots[index][victim] = [tag, clock]
        out.append(hit)
    return out


def three_c(trace, sets, assoc, block_size):
    hits = simulate(trace, sets, assoc, block_size)
    fully = simulate(trace, 1, sets * assoc, block_size)
    seen = set()
    counts = {'compulsory': 0, 'conflict': 0, 'capacity': 0, 'hit': 0}
    for i, address in enumerate(trace):
        block_address = address // block_size
        if hits[i]:
            counts['hit'] += 1
        elif block_address not in seen:
            counts['compulsory'] += 1
        elif fully[i]:
            counts['conflict'] += 1
        else:
            counts['capacity'] += 1
        seen.add(block_address)
    return counts


def amat(hit_time, miss_rate, penalty):
    return hit_time + miss_rate * penalty


def amat_two_level(t1, m1, t2, m2, penalty):
    return t1 + m1 * (t2 + m2 * penalty)


def chip_count(total_words, word_bits, chip_words, chip_bits):
    rows = total_words // chip_words
    cols = word_bits // chip_bits
    return rows, cols, rows * cols


# ---------------------------------------------------------------- checks

# Address slicing: 32 KiB 4-way, 64 B blocks -> 128 sets; 0x2F4C.
tag, index, offset = slices(0x2F4C, 64, 128)
assert (tag, index, offset) == (1, 61, 12), (tag, index, offset)
assert 128 * 4 * 64 == 32768

# Direct-mapped conflict: 0x00 and 0x40 share set 0 with 4 sets.
trace = [0x00, 0x40, 0x00, 0x40]
assert simulate(trace, 4, 1, 16) == [False, False, False, False]
assert simulate(trace, 2, 2, 16) == [False, False, True, True]
assert simulate(trace, 1, 4, 16) == [False, False, True, True]

# 3C attribution: 2 compulsory and 2 conflict in the direct-mapped geometry.
counts = three_c(trace, 4, 1, 16)
assert counts == {'compulsory': 2, 'conflict': 2, 'capacity': 0, 'hit': 0}, counts
# With a working set larger than the cache, repeats become capacity misses.
counts_small = three_c([0x00, 0x40, 0x80, 0x00], 2, 1, 16)
assert counts_small['capacity'] == 1, counts_small

# AMAT: one level and two levels.
assert amat(1, 0.05, 100) == 6
assert amat_two_level(1, 0.05, 10, 0.2, 100) == 2.5

# Chip expansion: 16K x 32 from 4K x 8.
assert chip_count(16 * 1024, 32, 4 * 1024, 8) == (4, 4, 16)

print('address 0x2F4C in 128 sets of 64 B blocks: tag/index/offset =', slices(0x2F4C, 64, 128))
print('conflict trace direct-mapped hits:', simulate(trace, 4, 1, 16), '| 2-way hits:', simulate(trace, 2, 2, 16))
print('3C counts (4 sets, 1 way):', counts, '| (2 sets, 1 way):', counts_small)
print('AMAT one level:', amat(1, 0.05, 100), '| two levels:', amat_two_level(1, 0.05, 10, 0.2, 100))
print('16K x 32 from 4K x 8: rows, cols, chips =', chip_count(16 * 1024, 32, 4 * 1024, 8))
print('all memory-hierarchy checks passed')
`,
      explanation: `This script slices an address into tag/index/offset, simulates a set-associative cache with LRU, attributes misses to the 3Cs by comparing against a fully associative run, nests AMAT over two levels, and counts chips for a memory expansion. Each block asserts a known value from the chapter, so a missing index bit or a mis-nested AMAT fails immediately.`,
    },
    diagram: {
      title: "Where an address goes",
      caption: "From virtual address to TLB, cache set, and the miss path.",
      mermaid: `flowchart TD
S[Address from the CPU] --> V{Virtual memory on?}
V -->|Yes| T[TLB lookup for the VPN]
T --> T1{TLB hit?}
T1 -->|Yes| P[Physical address]
T1 -->|No| T2[Page-table walk]
T2 --> T3{PTE valid?}
T3 -->|No| T4[Page fault: OS loads the page]
T3 -->|Yes| P
V -->|No| P
P --> C[Split into tag, index, offset]
C --> C1{Tag in the set?}
C1 -->|Yes| C2[Hit: return the word]
C1 -->|No| C3[Miss: fetch the block]
C3 --> C4{Empty way?}
C4 -->|Yes| C5[Fill it]
C4 -->|No| C6[Evict LRU or FIFO, maybe write back]
C5 --> C7[Update AMAT and 3C counters]
C6 --> C7
C2 --> C7`,
    },
  },
  "gate-cs-computer-organization-and-architecture-i-o-organisation-interrupts-dma-memory-mapped-i-o": {
    intro: `A processor without I/O is a calculator. Talking to devices is where the interesting engineering lives, because devices are slow, asynchronous, and often need to move large blocks while the CPU has better things to do. The core question of this chapter is who does the work: the CPU waiting (programmed I/O), the CPU being notified (interrupts), or a dedicated engine (DMA).

Each answer has a cost model. Polling is simple and wastes CPU time proportional to the wait. Interrupts free the CPU but pay a fixed handling cost per event, and they introduce latency and priority complexity. DMA adds setup and bus-contention costs but frees the CPU for the whole transfer. Choosing well requires the arithmetic: words, device time per word, CPU overhead per word or per interrupt, and setup cost.

Around that core sit the structures: device controllers with registers, the two ways to expose those registers (memory-mapped versus isolated port space), the bus and its arbitration, buffering to smooth rate mismatches, and the cache-coherence complications when a device writes memory behind the CPU's back. For GATE CSE the exam asks for cycle counts, latency components, DMA word counts, bus bandwidth arithmetic and the right method for a given scenario. This chapter develops all of it and includes an interactive timeline where you can race the three strategies and watch the CPU time split.`,
    prereq: `This chapter assumes the CPU organisation basics from earlier chapters. Use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Clock and cycles | Convert a cycle count to time | time = cycles × clock period |
| Addressing | Read M[address] and register numbers | Memory-mapped registers are just addresses |
| Interrupts | Know that an event can divert execution | Save context, jump to a handler, return |
| Bus basics | Distinguish address, data and control lines | One transfer = one bus transaction |
| Arithmetic | Compute ratios and percentages | utilisation = busy time / total time |
| Latency | Add components in sequence | latency = detect + acknowledge + save + vector |
| Binary units | Convert KB, MB and word counts | 1 KB = 1024 B, a word is often 4 B |
| Timing diagrams | Read a handshake request/acknowledge | Ready and valid signs on a transfer |

One warm-up in the chapter's language: if a device needs 5 units per word and there are 32 words, the device alone needs 160 units; every strategy pays that, and they differ only in what the CPU adds.`,
    foundations: `Throughout, a device controller exposes registers (data, status, control), the CPU executes instructions, and the bus carries address, data and control between them.

- **Programmed I/O (polling):** the CPU repeatedly reads the status register and transfers when ready. CPU time = wait time plus transfer time, per word.
- **Interrupt-driven I/O:** the device raises an interrupt request (IRQ) when ready; the CPU finishes the current instruction, acknowledges, saves context, jumps to an ISR through the vector table, transfers, and returns (RTI/IRET).
- **Interrupt latency:** the time from the IRQ to the start of the handler = detection/priority resolution + acknowledge + context save + vector fetch. It does not include the handler's execution.
- **Interrupt nesting/priority:** a higher-priority IRQ can preempt a lower-priority handler; masking disables interrupts temporarily.
- **DMA:** a DMA controller is programmed with source, destination, count and direction; it moves words directly to/from memory, stealing bus cycles, and raises a completion interrupt.
- **DMA modes:** burst (holds the bus for a whole transfer), cycle stealing (one cycle at a time, slowing the CPU), transparent (takes cycles the CPU is not using).
- **Bus arbitration:** daisy chain, centralised parallel, or distributed; the master for a transaction is chosen by a grant.
- **Synchronous vs asynchronous bus:** fixed clocked transfers versus handshaked (request/acknowledge) transfers.
- **Memory-mapped I/O:** device registers occupy ordinary address space (use normal load/store); **isolated (port-mapped) I/O** uses a separate address space and special instructions (IN/OUT).
- **Buffering:** single/double buffering smooths the producer–consumer rate mismatch; scatter-gather lets DMA handle non-contiguous lists.
- **Coherence for DMA:** the device sees memory, not caches, so the CPU may have stale data (cache invalidate) or a dirty block may not be written (flush). Consistent DMA mappings handle this.`,
    concepts: [
      {
        title: "The I/O problem and device controllers",
        body: `I/O is the interface between a processor that executes in nanoseconds and devices that respond in microseconds to milliseconds.

**The controller.** Each device is attached through a controller that presents a small set of registers to the CPU:
- **data** (a byte/word buffer),
- **status** (ready, busy, error bits),
- **control** (commands, interrupt enable).

The CPU never touches the device directly; it reads and writes these registers, and the controller's hardware drives the physical device on the other side. Software that manages it is the **device driver**.

**The rate gap.** A 3 GHz CPU executes a few instructions per nanosecond; a disk seek is milliseconds (millions of cycles) and a network packet arrival is microseconds. The gap is why waiting, interrupting and DMA are all needed: each hides the mismatch differently.

**Synchronisation.** The CPU and device must agree on when data is valid: a ready bit (polling), an interrupt, or a DMA completion. The handshake is the contract.

> **Common traps.** Treating device registers as ordinary memory (they can change behind the program's back, and reads may have side effects), and forgetting that the controller, not the CPU, does the actual device timing.

**Quick self-check.** If a device takes 2 ms per transfer and the CPU runs at 1 GHz, that is about 2 million CPU cycles: enough to make any per-word CPU involvement expensive.`,
      },
      {
        title: "Memory-mapped versus isolated I/O",
        body: `Device registers must be addressable, and there are two conventions.

**Memory-mapped I/O (MMIO).** Device registers occupy addresses in the ordinary memory space. The CPU uses normal loads and stores, every addressing mode works, and protection comes from the page-table permissions. The cost: device addresses consume the memory map, and caches must be told not to cache them (read them as volatile; reads can change without a store and may have side effects).

**Isolated I/O (port-mapped).** A separate address space accessed by special instructions (\`IN\`/\`OUT\` on x86). Device traffic never mixes with memory addresses, the cache is not involved, and the address space is small (typically 64 KiB). The cost: special instructions, less flexible addressing, and a second address decoder.

**Comparison.**
- MMIO: simpler ISA, richer addressing, needs cache control.
- Port-mapped: clean separation, needs special instructions and privilege handling.

Most RISC machines use only MMIO; x86 provides both. ARM uses MMIO; x86 devices often appear as MMIO (PCIe BARs) even though the CPU has \`IN\`/\`OUT\` for legacy devices.

> **Common traps.** Caching a device register (the CPU may never see the device's update), reordering MMIO accesses (needs memory barriers or volatile), and assuming \`IN\`/\`OUT\` are available on every ISA.

**Quick self-check.** A UART data register at 0x40000000 can be written with \`store [0x40000000], 'A'\` under MMIO, but would need \`OUT\` under port-mapped I/O.`,
      },
      {
        title: "Programmed I/O and polling",
        body: `Programmed I/O is the simplest protocol: the CPU drives everything.

**The loop.**
1. Read the status register.
2. Test the ready bit.
3. If not ready, branch back (busy-wait).
4. If ready, read/write the data register.
5. Update the pointer and count, repeat.

**Cost.** Per word the CPU spends the wait $T_d$ plus the transfer instructions $T_c$: total $T_d + T_c$. The CPU is busy 100% of the time but mostly doing nothing useful; the wasted work is $T_d$ per word. Example: a device needs 2 ms per word and the CPU runs at 1 GHz: 2 million cycles of polling per word.

**When polling is right.** Dedicated embedded systems with nothing else to run, devices that are faster than the CPU's interrupt overhead, or cases needing a guaranteed short reaction time without interrupt complexity. It is also the fallback when interrupts are disabled.

**Busy-wait versus sleep.** A polling loop can be replaced by a "wait" instruction that halts the CPU until an interrupt, which is why even polling systems often use interrupts to wake up.

> **Common traps.** Counting only the data transfer and not the wait, and polling in a tight loop while other processes could run (the OS would rather block the process).

**Quick self-check.** A device ready every 500 ns, CPU transfer cost 20 ns: the polling fraction of the CPU is $500/(500+20) \\approx 96\\%$ wasted.`,
      },
      {
        title: "Interrupts: mechanism and priorities",
        body: `An interrupt lets the device notify the CPU instead of being watched.

**The sequence.**
1. The device asserts its interrupt request line when it needs service.
2. The CPU finishes the current instruction (interrupts are checked at instruction boundaries).
3. If not masked and the priority allows, it acknowledges, saves the PC and status, and jumps to the handler through the vector table.
4. The ISR services the device, clears the request, and returns with an interrupt-return instruction that restores context.

**Kinds.** Maskable hardware interrupts (can be disabled), non-maskable (NMI, for catastrophic events), software interrupts/traps (system calls), and exceptions (faults like divide-by-zero or page faults). Level-triggered requests stay asserted until cleared; edge-triggered ones latch a transition.

**Priorities and nesting.** A higher-priority request can preempt a lower-priority ISR if interrupts are re-enabled inside it; otherwise handlers run to completion (non-nesting). Keep ISRs short: they run with the world paused, so defer heavy work.

> **Common traps.** Treating an interrupt like a subroutine call (it is asynchronous and saves/restores different state), forgetting to clear the device's request (it fires again forever), and assuming interrupts are instant (latency is the next concept).

**Quick self-check.** If the ISR takes 100 cycles and the interrupt overhead is 20, a device interrupting every 1000 cycles consumes about 12% of the CPU; every 100 cycles it would saturate it.`,
      },
      {
        title: "Interrupt latency and response time",
        body: `Latency is the price of interrupts, and it has several components.

**Interrupt latency** (request to first handler instruction):
- detection/synchronisation of the request,
- priority resolution among pending requests,
- acknowledge and vector fetch,
- saving the context (PC, flags, registers).

**Response time** adds the handler's own execution until the device is actually serviced.

Example: 2 cycles to detect, 3 to acknowledge, 6 to save state, 4 to fetch the vector: latency 15 cycles. At 1 GHz that is 15 ns; if the device has a 200 ns deadline, the handler has all the rest of the budget.

**Why it matters.** Latency bounds the acceptable interrupt overhead and decides whether a device can be served in time. Nested interrupts complicate it: a handler's own execution is delayed by higher-priority ones. Masking (briefly disabling interrupts) increases latency for everyone.

> **Common traps.** Measuring latency only as the handler execution time (the handler starts after the latency), and forgetting that the CPU must first finish the current instruction (which can itself be long).

**Quick self-check.** A 100-cycle device deadline with 20 cycles of latency leaves 80 cycles for the handler; a handler needing 120 cycles fails even though its "average" cost is fine.`,
      },
      {
        title: "DMA: principle and modes",
        body: `Direct memory access hands the bulk transfer to a dedicated controller.

**Setup.** The CPU programs the DMA controller: source address, destination address, word count, direction, and block size. Then it starts the transfer and goes back to useful work.

**Transfer.** The DMA controller requests the bus, becomes bus master, and moves words between device and memory (or memory and memory) without CPU instructions.

**Completion.** When the count reaches zero, the DMA controller raises an interrupt; the CPU checks status and resumes.

**Modes.**
- **Burst:** the controller holds the bus for a whole block; the CPU is locked out until the burst ends. Fastest for DMA, worst for CPU.
- **Cycle stealing:** the controller takes one bus cycle at a time, interleaved with the CPU. The CPU is slowed but not stopped; the slowdown is roughly the fraction of stolen cycles.
- **Transparent:** the controller uses cycles when the CPU is busy internally (e.g., during instruction decode or cache hits); it does not slow the CPU at all, but can only use spare bus time.

**Cost arithmetic.** Moving $N$ words of $T_d$ each with setup $T_s$ and completion $T_i$:
$T_{DMA} = T_s + N T_d + T_i$ (plus contention), versus polling $N(T_d + T_c)$.
DMA wins when $T_s + T_i < N \\cdot T_c$: the setup amortises over the block.

> **Common traps.** Forgetting the setup cost for small blocks, ignoring that the CPU may still be slowed by cycle stealing, and forgetting cache coherence: the DMA writes memory, not the cache, so the CPU may read stale cached data unless it flushes or invalidates.

**Quick self-check.** 4096 words, $T_d$ = 1 cycle, setup 20, completion 5: DMA ≈ 4121 cycles versus polling 4096(1 + 2) = 12288 (if the CPU waits each word), a 3× saving.`,
      },
      {
        title: "Bus structure, arbitration and handshaking",
        body: `A bus is the shared path between the CPU, memory and devices, carrying address, data and control lines.

**Master and slave.** A bus master initiates a transaction; a slave responds. The CPU is normally the master, but a DMA controller must also become one, which is why arbitration exists.

**Arbitration schemes.**
- **Daisy chain:** a grant line passes through devices in order; the first requester in the chain takes it. Simple, but the priority depends on physical position and the grant propagation is slow.
- **Centralised parallel:** one arbiter receives all requests and drives separate grants. Faster, more wires.
- **Distributed:** each device participates in the decision.

**Bus transactions.** An address phase (send the address) and a data phase (read or write), plus arbitration time before them. Burst transfers send one address and many data words, amortising overhead.

**Synchronous versus asynchronous.**
- **Synchronous:** everything follows a clock; simple and fast for short buses, but the clock must accommodate the slowest device.
- **Asynchronous:** handshake with request/acknowledge (or ready), letting fast and slow devices interoperate at their own speeds, at the cost of more control logic and latency.

> **Common traps.** Ignoring arbitration time when computing bus bandwidth, and assuming a wider data bus always doubles throughput (the address/control overhead may dominate).

**Quick self-check.** A 32-bit bus at 200 MHz with one transfer per cycle has a peak of 800 MB/s; if each transaction costs 2 cycles of overhead plus the data cycle, the effective rate for single-word transactions is about 267 MB/s.`,
      },
      {
        title: "Bus bandwidth and interleaving",
        body: `Bandwidth is the product of how much data one transfer carries and how many transfers happen per second.

$\\text{Bandwidth} = \\frac{\\text{bytes per transfer}}{\\text{bus cycle time}}$.

Example: 32-bit (4-byte) data and a 100 MHz bus with one transfer per cycle: $4 \\times 10^{8} = 400$ MB/s. If arbitration plus address setup costs 2 extra cycles per transaction, a single-word transfer takes 3 cycles and the effective rate is $4 \\times 100\\text{M}/3 \\approx 133$ MB/s. Burst mode amortises: 8 data words after one address phase give $8/9$ of the peak.

**Interleaving.** Multiple memory banks let transfers overlap: with 4 banks and a pipelined bus, the effective bandwidth can approach 4× that of one bank, provided the accesses are sequential and distributed across banks.

**Contention.** When DMA steals cycles, CPU-visible bandwidth drops by the stolen fraction. If DMA takes 30% of bus cycles, the CPU sees 70%.

> **Common traps.** Mixing bits and bytes (a 32-bit bus carries 4 bytes per transfer), ignoring overhead cycles, and assuming the peak bandwidth is the achieved one.

**Quick self-check.** 16-bit data, 50 MHz, 1 transfer per cycle: 2 × 50M = 100 MB/s. Bursting 4 words with one address cycle: 8 bytes per 5 cycles = 80 MB/s? No: 4 words = 8 bytes over 5 cycles at 50 MHz = 8/5 × 50M = 80 MB/s, less than the peak because the overhead is large relative to a short burst.`,
      },
      {
        title: "Buffering, scatter-gather and DMA coherence",
        body: `Devices and CPU run at different rates, and data can be stale, so I/O needs buffers and care.

**Buffering.**
- **Single buffer:** the device fills the buffer while the CPU consumes the previous contents, but they cannot both use it; the CPU may stall.
- **Double buffer:** the device fills one buffer while the CPU drains the other, then they swap. The rate mismatch is smoothed as long as the average rates match.
- **Circular/queue buffer:** many slots, for bursty sources.

**Scatter-gather DMA.** Instead of one contiguous buffer, the DMA controller walks a list of (address, length) descriptors, moving each piece. The OS uses it to transfer a file scattered across pages without copying.

**Cache coherence for DMA.** The device reads and writes main memory, not the CPU cache. Two hazards:
- After the device writes memory, the CPU cache may hold a stale copy → invalidate (or the mapping must be uncached).
- Before the device reads memory, dirty cache lines may not have reached memory → flush/write-back.
Modern systems use coherent DMA (hardware maintains consistency) or explicit cache maintenance on non-coherent mappings.

> **Common traps.** Forgetting the cache maintenance steps (data silently wrong), and using a single buffer when the device can outrun the CPU.

**Quick self-check.** The CPU writes a block, then starts a DMA read of it: the block must be written back from the cache first, or the device reads stale memory.`,
      },
      {
        title: "Choosing the method and an exam checklist",
        body: `The three strategies are not ranked absolutely; the numbers decide.

\`\`\`widget
{"kind":"iotimeline"}
\`\`\`

**Try it.** Start with the defaults (32 words, device 5 per word, interrupt cost 3, DMA setup 12) and compare the three totals. Then set the words to 4: the DMA setup dominates and polling may win. Set words to 64: DMA wins by a wide margin. Raise the interrupt cost above the device time and watch interrupts become CPU-bound.

**The decision table.**
- Tiny transfers or a dedicated system with nothing else to do: **polling** (simple, no overhead, predictable).
- Moderate rates, many devices, multitasking: **interrupts** (CPU free between events, priority handling).
- Large blocks, disks, networks, graphics: **DMA** (CPU only sets up and completes).

**Why DMA scales.** Its CPU cost is fixed ($T_s + T_i$) while the device cost grows with $N$; polling and interrupts pay per word. DMA wins once $N$ is large enough that $T_s + T_i < N \\cdot (\\text{per-word CPU cost})$.

**Final checklist.**
- Is the register access MMIO or port-mapped, and is it cached or volatile?
- Count cycles for the wait, the transfer and the handler separately.
- For interrupts, separate latency from response time.
- For DMA, include setup, completion, contention and cache maintenance.
- For buses, count arbitration and address cycles, not just data.

> **Common trap.** Choosing from intuition rather than arithmetic: the crossover between the strategies is a calculation, and the exam usually gives exactly the numbers needed to do it.`,
      },
    ],
    worked: [
      {
        title: "Pricing polling waste",
        body: `A device takes 2 ms per word and the CPU runs at 1 GHz. How much CPU time is wasted busy-waiting for 100 words?

**Per word:** $2\\text{ ms} \\times 1\\text{ GHz} = 2\\times10^{6}$ cycles of waiting.

**For 100 words:** $2\\times10^{8}$ cycles $= 0.2$ s of CPU time spent doing nothing but testing a ready bit.

**With interrupts:** the CPU is free during the 2 ms and pays only the handler per word, say 50 cycles: $5000$ cycles total, four orders of magnitude less.

**With DMA:** the CPU sets up once (say 100 cycles) and is interrupted once at the end.

**Lesson.** The wait dominates, not the transfer. Any mechanism that lets the CPU do something else during the wait wins by the ratio of wait to overhead, which is why polling survives only when the wait is tiny or there is nothing else to run.`,
      },
      {
        title: "Programmed I/O versus interrupts versus DMA",
        body: `Move 4096 words from a device. Device is ready every 10 cycles, CPU transfer costs 4 cycles per word, interrupt handler 8 cycles, DMA setup 50 and completion 10, one bus cycle per word.

**Programmed I/O:** per word $10 + 4 = 14$ cycles ⇒ $4096 \\times 14 = 57344$ cycles of CPU time, and the transfer finishes at the same time (the CPU is the waiter).

**Interrupt-driven:** the device still needs $4096 \\times 10 = 40960$ cycles; the CPU spends $4096 \\times 8 = 32768$ cycles handling interrupts, interleaved with other work. Total time $\\approx \\max(40960, 32768) = 40960$ cycles, CPU busy 80%.

**DMA:** CPU cost $50 + 10 = 60$ cycles; the device needs about 40960 bus cycles, during which the CPU may be slowed if the DMA steals cycles. Total time $\\approx 50 + 40960 + 10$ cycles, CPU busy under 1%.

**Lesson.** DMA barely changes the transfer time (the device is the bottleneck) but collapses the CPU involvement from tens of thousands of cycles to dozens. Interrupts sit in between. The right metric depends on whether you care about completion time or CPU availability.`,
      },
      {
        title: "Pricing one interrupt and nesting",
        body: `Price one interrupt, then a nested one.

**One interrupt:** detection 2 + acknowledge 3 + save context 6 + vector fetch 4 = 15 cycles of latency, plus the handler, say 25 cycles: 40 cycles of CPU time per event.

At 1 GHz and 10000 events/s: $10000 \\times 40 = 4\\times10^{5}$ cycles/s = 40% of the CPU. At 25000 events/s it saturates.

**Nesting:** a high-priority interrupt arrives while a low-priority handler is running. Its latency adds to the low-priority response time: the low handler is paused for the high handler's latency plus execution (say 40 cycles), so a low-priority device with a 60-cycle deadline may miss it even though its own handler is fast.

**Lesson.** Interrupt cost has two faces: throughput (fraction of CPU consumed) and latency (worst-case delay under nesting). Real-time systems budget both.`,
      },
      {
        title: "Three DMA modes on one transfer",
        body: `Schedule 256 words of transfer under three DMA modes. Bus cycle 1 unit per word, CPU needs 1 unit per instruction and issues one instruction per cycle when it has the bus.

**Burst:** the DMA controller holds the bus for the whole transfer: 256 units. The CPU is locked out for 256 units (but can work from cache/registers during part of it).

**Cycle stealing:** the DMA takes one bus cycle out of every $k$ (say every 2), so the transfer lasts 512 units while the CPU runs at half speed during it. The CPU keeps making progress, but at 50%.

**Transparent:** the DMA uses cycles when the CPU does not need the bus (during ALU-only work, say 40% of cycles), so it takes $256/0.4 = 640$ units but slows the CPU not at all.

**Lesson.** Burst is best for DMA throughput, cycle stealing balances, transparent is best for CPU performance. The choice depends on whether the CPU has other work with a deadline.`,
      },
      {
        title: "Effective bus bandwidth",
        body: `Compute effective bus bandwidth for a 32-bit bus at 100 MHz.

**Single-word transactions:** arbitration 2 cycles + address 1 + data 1 = 4 cycles for 4 bytes.
Bandwidth $= 4\\text{ B} \\times 100\\text{M}/4 = 100$ MB/s (one quarter of the 400 MB/s peak).

**Burst of 8 words:** arbitration 2 + address 1 + 8 data = 11 cycles for 32 bytes.
Bandwidth $= 32 \\times 100\\text{M}/11 \\approx 291$ MB/s.

**With DMA stealing 25% of cycles:** the CPU-visible bandwidth drops to 75% of the above.

**Lesson.** Overhead cycles and burst length dominate the achieved bandwidth. The peak is only reached with long bursts and no arbitration cost.`,
      },
      {
        title: "The DMA crossover block size",
        body: `Find the block size where DMA setup stops dominating.

DMA CPU cost: $T_s + T_i$ fixed. Polling CPU cost per word: $T_c$.
DMA is cheaper when $T_s + T_i < N T_c$, i.e. $N > (T_s + T_i)/T_c$.

With $T_s = 50$, $T_i = 10$, $T_c = 4$: $N > 15$. So from 16 words on, DMA spends less CPU time than polling (ignoring bus contention).

If cycle stealing slows the CPU by 10% during the transfer, add that cost: for small $N$ the fixed setup still dominates, and the crossover moves a little higher. If the device is very slow, the transfer time is long and the percentage slowdown is over a long window, making DMA even more attractive.

**Lesson.** The crossover is a simple inequality. Below it, polling or interrupts; above it, DMA. The exam numbers usually make the crossover an integer.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). In programmed I/O (polling), the CPU

(A) is interrupted by the device when data is ready
(B) repeatedly tests the device status and transfers when ready
(C) hands the transfer to the DMA controller
(D) never accesses the device registers`,
        answer: `The correct choice is **(B)**.

The CPU drives the loop: read status, test ready, transfer. (A) is interrupt-driven I/O, (C) is DMA, (D) is nonsense (the registers are the interface).

Trap: polling keeps the CPU busy the whole time, most of it wasted waiting.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Interrupt latency ends when

(A) the device raises its request
(B) the CPU finishes the current instruction
(C) the first instruction of the handler starts executing
(D) the handler returns`,
        answer: `The correct choice is **(C)**.

Latency is request → handler start: detection, priority resolution, acknowledge, context save and vector fetch. (B) is one component of it, (D) is response time (latency plus handler execution), and (A) is the start point.

Trap: latency and response time are different figures.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). The main advantage of DMA over interrupt-driven I/O for a large block is

(A) it transfers data faster than the device can produce it
(B) it removes per-word CPU involvement
(C) it eliminates the need for a bus
(D) it makes the device interrupt-free forever`,
        answer: `The correct choice is **(B)**.

The device still sets the pace (A is impossible), but the CPU only sets up and completes instead of handling every word. (C) is wrong: DMA uses the bus more heavily. (D) is wrong: completion is still an interrupt.

Trap: DMA improves CPU availability more than it improves transfer time.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). In cycle-stealing DMA, the CPU

(A) is halted for the whole transfer
(B) loses individual bus cycles to the DMA controller, so it runs slower
(C) never loses any cycle
(D) takes over the DMA controller's work`,
        answer: `The correct choice is **(B)**.

The DMA controller takes one cycle at a time, interleaving with the CPU. (A) describes burst mode, (C) describes transparent mode, (D) is backwards.

Trap: the transfer still takes the device's time; the difference is who loses the bus during it.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which statement about memory-mapped I/O is TRUE?

(A) It requires special IN/OUT instructions.
(B) Device registers share the ordinary address space and use normal load/store instructions.
(C) It cannot be protected by page tables.
(D) It has no cache-coherence issues.`,
        answer: `The correct choice is **(B)**.

MMIO maps registers into memory, so every addressing mode and load/store instruction applies, and page-table permissions can protect them. (A) is port-mapped I/O. (C) is false: that is a main advantage. (D) is false: the opposite, registers must be marked uncached/volatile.

Trap: with MMIO, ordinary memory instructions now have device side effects.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A 32-bit data bus runs at 100 MHz with one transfer per cycle and 1 cycle of overhead per transaction. The effective bandwidth for single-word transactions is about

(A) 400 MB/s
(B) 200 MB/s
(C) 100 MB/s
(D) 800 MB/s`,
        answer: `The correct choice is **(B): about 200 MB/s**.

4 bytes per transfer over 2 cycles (1 data + 1 overhead) at 100 MHz: $4 \\times 100\\text{M}/2 = 200$ MB/s. (A) ignores the overhead, (C) uses 4 cycles, (D) doubles the data width.

Trap: the peak is $4 \\times 100\\text{M} = 400$ MB/s, reached only with no overhead or with long bursts.
`,
      },
      {
        question: `GATE-style written question (2 marks). A device is ready every 400 ns. The CPU at 1 GHz spends 20 cycles per word on the transfer and polls otherwise. Find the wasted CPU time per word and the polling fraction for a 100-word transfer.`,
        answer: `Wait per word: 400 ns = 400 cycles. Transfer: 20 cycles. Total per word: 420 cycles, of which 400 are wasted waiting.

For 100 words: 40,000 cycles wasted (40 µs at 1 GHz) and 2,000 cycles transferring; the polling fraction is 400/420 ≈ 95.2%.

Trap: the transfer is only 4.8% of the CPU's busy-wait time, which is exactly the argument for interrupts or DMA.
`,
      },
      {
        question: `GATE-style written question (2 marks). A DMA controller has setup 40 cycles and completion 10. The device transfers one word every 8 cycles. Compare the CPU cost of a 200-word transfer by DMA with polling that costs 5 CPU cycles per word plus the 8-cycle wait.`,
        answer: `Polling per word: 8 (wait) + 5 (transfer) = 13 cycles; for 200 words, 2600 CPU cycles.

DMA: $40 + 10 = 50$ CPU cycles (plus contention during the 1600 cycles of transfer, where the CPU may be slowed).

Ratio: 2600/50 = 52× less CPU involvement. Transfer time is 1600 cycles either way (device-limited), roughly plus DMA setup.

Trap: counting the whole transfer as CPU time in the DMA case.
`,
      },
      {
        question: `GATE-style written question (2 marks). An interrupt has detection 2, acknowledge 4, context save 8 and vector fetch 3 cycles, then a handler of 30 cycles. Find the latency and response time, and the CPU fraction at 1 GHz with 20,000 interrupts per second.`,
        answer: `Latency = 2 + 4 + 8 + 3 = 17 cycles. Response time = latency + 30 = 47 cycles.

CPU fraction = 20,000 × 47 cycles/s = 940,000 cycles/s ⇒ 0.094% at 1 GHz. (At 100 MHz it would be 0.94%.)

Trap: using the handler alone (30) understates the per-event cost, and latency ≠ response time.
`,
      },
      {
        question: `GATE-style written question (2 marks). A bus has 64-bit data, a 200 MHz clock, 2 cycles of arbitration, 1 address cycle and 1 data cycle per single transfer. Compute the effective bandwidth. How does an 8-word burst change it?`,
        answer: `Single transfer: 4 cycles for 8 bytes ⇒ $8 \\times 200\\text{M}/4 = 400$ MB/s (peak $8 \\times 200\\text{M} = 1600$ MB/s).

8-word burst: 2 arbitration + 1 address + 8 data = 11 cycles for 64 bytes ⇒ $64 \\times 200\\text{M}/11 \\approx 1164$ MB/s.

Trap: using the data width times clock (peak) without the arbitration and address cycles.
`,
      },
    ],
    cheat: [
      `Controller registers: data, status, control. The CPU touches registers; the controller drives the device; the driver is the software that manages it.`,
      `Memory-mapped I/O: registers in the ordinary address space, normal loads/stores, protect with page tables, mark uncached/volatile. Port-mapped: separate space, IN/OUT instructions, no cache interaction.`,
      `Programmed I/O (polling): read status, test ready, transfer. CPU busy 100%, mostly wasted: cost per word = wait + transfer.`,
      `Interrupts: device requests, CPU finishes the instruction, acknowledges, saves context, vectors to the ISR, returns. Maskable, non-maskable, software/trap and exceptions are different kinds.`,
      `Interrupt latency = detection + priority resolution + acknowledge + context save + vector fetch. Response time = latency + handler execution. Nesting raises the worst-case latency.`,
      `Priority: higher-priority requests preempt lower ISRs when interrupts are re-enabled; masking delays everyone. Keep ISRs short and defer work.`,
      `DMA: CPU programs source, destination, count, direction; the DMAC becomes bus master and moves words; completion raises an interrupt. CPU cost = setup + completion.`,
      `DMA modes: burst (bus held for the block), cycle stealing (one cycle at a time, CPU slowed), transparent (only spare bus cycles, CPU not slowed).`,
      `DMA crossover: DMA wins when setup + completion < words × per-word CPU cost.`,
      `Bus: address, data and control lines; master initiates, slave responds. Arbitration: daisy chain (position = priority), centralised, distributed.`,
      `Bus transaction = arbitration + address phase + data phase(s). Burst amortises address and arbitration across many words.`,
      `Synchronous bus: clocked, fast, limited by the slowest device. Asynchronous: request/acknowledge handshake, tolerant of speed differences.`,
      `Bandwidth = bytes per transfer × transfers per second = bytes / bus cycle time. Peak is reached only with long bursts and no arbitration.`,
      `Interleaving spreads consecutive addresses over banks to overlap accesses and multiply effective bandwidth.`,
      `Contention: if DMA steals a fraction f of cycles, CPU-visible bandwidth falls by f.`,
      `Buffering: single (one buffer, CPU or device waits), double (fill one while draining the other), circular (bursty). Scatter-gather DMA walks a descriptor list.`,
      `DMA and caches: the device bypasses the cache. After a device write, invalidate; before a device read, flush dirty lines. Coherent DMA hardware does it for you.`,
      `Interrupt cost has two faces: throughput (CPU fraction = events/s × cycles/event) and latency (worst case under nesting).`,
      `Choosing: tiny or dedicated → polling; moderate and many devices → interrupts; large blocks → DMA. Compute the crossover instead of guessing.`,
      `Trap list: caching device registers; forgetting to clear the IRQ; latency ≠ handler time; DMA setup ignored for small blocks; bandwidth computed from peak; bits vs bytes.`,
      `Exam strategy: write the timeline (wait, transfer, setup, completion), convert everything to cycles, then compare totals and CPU busy time separately.`,
    ],
    recap: `I/O is a coordination problem: devices are slow and independent, the CPU is fast, and the bus is shared. The controller and its registers are the interface, exposed either as memory-mapped addresses (normal load/store, protected by page tables, needing cached-register care) or as a separate port space with special instructions.

The three strategies differ in who waits. Polling leaves the CPU in a busy loop: simple, but the wasted cycles are the wait time. Interrupts notify the CPU, which pays latency (detection, acknowledge, context save, vector) and handler time per event, and must deal with priorities and nesting. DMA hands the block to a controller: fixed setup and completion plus bus contention, with per-word CPU cost near zero. The numbers decide: DMA wins for large blocks, interrupts for moderate rates, polling for tiny waits or dedicated systems.

Underneath sit the bus and its arbitration, the trade-off between synchronous and asynchronous transfers, and the bandwidth arithmetic where overhead cycles and burst length dominate. Buffers smooth rate mismatches, scatter-gather handles non-contiguous memory, and cache coherence maintenance is the subtle correctness trap when a device writes memory behind the CPU's back.

The exam habit: draw the timeline, convert everything to cycles, and report CPU busy time and total time separately. Most questions are one of those two numbers, and the mistake is usually counting the transfer as CPU work (or the wait as free).`,
    code: {
      title: "I/O strategies and bus arithmetic as executable checks",
      language: "python",
      code: `"""I/O strategies and bus arithmetic, run as executable checks.

Pure standard library: the cost of polling, interrupt-driven I/O and DMA,
interrupt latency, bus bandwidth with overhead, and the DMA crossover point.
"""


def polling_cycles(words, device_time, cpu_per_word):
    """CPU busy cycles: wait for each word plus transfer it."""
    return words * (device_time + cpu_per_word)


def interrupt_cycles(words, device_time, isr_cost):
    """Elapsed cycles: the device is the bottleneck unless ISRs are slower."""
    return words * max(device_time, isr_cost)


def dma_elapsed(words, device_time, setup, completion):
    return setup + words * device_time + completion


def dma_cpu_cycles(setup, completion):
    return setup + completion


def latency(detect, acknowledge, save, vector):
    return detect + acknowledge + save + vector


def bandwidth(bytes_per_transfer, clock_mhz, cycles_per_transfer):
    """MB/s."""
    return bytes_per_transfer * clock_mhz / cycles_per_transfer


def dma_crossover(setup, completion, cpu_per_word):
    """Smallest block where DMA uses fewer CPU cycles than polling."""
    return (setup + completion) // cpu_per_word + 1


# ---------------------------------------------------------------- checks

# Polling versus DMA CPU involvement for 32 words.
assert polling_cycles(32, 5, 2) == 224
assert dma_cpu_cycles(12, 3) == 15
assert dma_elapsed(32, 5, 12, 3) == 175

# Interrupts are device-bound when the ISR is cheaper than the device.
assert interrupt_cycles(32, 5, 3) == 160
assert interrupt_cycles(32, 5, 8) == 256

# Latency components add.
assert latency(2, 4, 8, 3) == 17

# Bandwidth: 32-bit data at 100 MHz, 1 cycle per transfer, then 4 cycles.
assert bandwidth(4, 100, 1) == 400
assert bandwidth(4, 100, 4) == 100
assert abs(bandwidth(64, 200, 11) - 1163.636) < 0.01

# DMA crossover: setup 12 + completion 3 over a 3-cycle polled word.
assert dma_crossover(12, 3, 3) == 6

# The three strategies ordered for a large block.
assert dma_cpu_cycles(12, 3) < 32 * 3 < polling_cycles(32, 5, 2)

print('polling 32 words:', polling_cycles(32, 5, 2), 'cycles')
print('interrupts 32 words (ISR 3):', interrupt_cycles(32, 5, 3), '| (ISR 8):', interrupt_cycles(32, 5, 8))
print('DMA 32 words:', dma_elapsed(32, 5, 12, 3), 'elapsed, CPU', dma_cpu_cycles(12, 3))
print('interrupt latency:', latency(2, 4, 8, 3), 'cycles')
print('bandwidth 32-bit at 100 MHz: 1 cycle', bandwidth(4, 100, 1), 'MB/s; 4 cycles', bandwidth(4, 100, 4), 'MB/s')
print('DMA crossover block size:', dma_crossover(12, 3, 3), 'words')
print('all I/O checks passed')
`,
      explanation: `This script computes the cycle costs of polling, interrupt-driven I/O and DMA for the same block, adds the components of interrupt latency, converts bus width and clock into bandwidth with and without overhead cycles, and finds the block size where DMA beats polling. Each block asserts the chapter's worked numbers, so a units slip (bits versus bytes, CPU versus elapsed cycles) fails immediately.`,
    },
    diagram: {
      title: "Three ways to move device data",
      caption: "Choose by rate and block size, then check the bus and cache details.",
      mermaid: `flowchart TD
S[Device has data] --> Q{How often?}
Q -->|Rare, tiny| P[Polling]
Q -->|Moderate, many devices| I[Interrupts]
Q -->|Large blocks| D[DMA]
P --> P1[CPU waits: simple but wasteful]
I --> I1[Latency plus handler cost]
D --> D1[Setup plus completion, bus contention]
D1 --> D2{CPU has other work?}
D2 -->|Yes| D3[Burst or cycle stealing]
D2 -->|No| D4[Transparent]
I1 --> C{Where do the registers live?}
P1 --> C
C -->|Memory mapped| M[Ordinary loads and stores]
C -->|Port mapped| T[IN and OUT instructions]`,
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
