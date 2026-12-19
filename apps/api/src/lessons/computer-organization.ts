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

\`\`\`widget
{"kind":"iformat"}
\`\`\`

**Try it.** Build \`ADDI R3, R2, -5\`: set the I-type opcode to 8, rs to 2, rt to 3, and the immediate to 0xFFFB. Watch bit 15 turn on: the signed reading becomes -5 while the sign-extended 32-bit value fills its top half with 1s. Then switch to R-type and see the same 32 cells split into six fields instead of four.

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

**Quick self-check.** 4 KiB pages and 32-bit virtual addresses give 20 VPN bits and 12 offset bits; a 4-byte PTE page table has $2^{20}$ entries.

\`\`\`widget
{"kind":"tlb"}
\`\`\`

**Try it.** Load the TLB hit, then the miss and the page fault: the VA strip splits into VPN and offset, the TLB either answers or sends you to the page table, and only a valid PTE produces a physical address for the cache.`,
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

**Quick self-check.** If the ISR takes 100 cycles and the interrupt overhead is 20, a device interrupting every 1000 cycles consumes about 12% of the CPU; every 100 cycles it would saturate it.

\`\`\`widget
{"kind":"irqtimeline"}
\`\`\`

**Try it.** Raise the context-save cost and the high-priority ISR length: the nested timeline shortens the urgent latency but pushes the low-priority handler's completion later.`,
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
    intro: `Pipelining is the single most important idea in processor performance: instead of making one instruction finish faster, overlap many instructions so that one finishes every cycle. A five-stage pipeline can approach a fivefold speedup in throughput without making any individual stage faster, because the work of different instructions is happening simultaneously in different stages.

The catch is that overlap only works when instructions are independent. Registers create dependencies (a later instruction needs an earlier result), branches make the next instruction uncertain, and resources can be wanted by two stages at once. These are hazards, and the engineering of a pipeline is largely the engineering of handling them: forwarding values around the register file, inserting bubbles when forwarding is too late, predicting branches and flushing when the prediction is wrong. Every fix trades hardware or cycles for speed.

For GATE CSE this is a formula-heavy, reasoning-heavy topic: ideal cycles, speedup, CPI decomposition, stall cycles, branch penalty, and the difference between latency and throughput all appear. The chapter develops the five-stage model, structural/data/control hazards with their stalls, forwarding and load-use, branch prediction (with an interactive predictor you can drive), CPI and execution time, Amdahl's law, benchmarking, and power. The formulas are simple; the skill is counting cycles correctly and knowing which effect applies.`,
    prereq: `This chapter assumes the datapath and timing vocabulary from earlier chapters. Use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Stages | Know fetch, decode, execute, memory, write back | Each stage does one part of one instruction |
| Clock period | Convert cycles to time | time = cycles × period |
| Registers | Know reads are combinational and writes are edge-triggered | A pipeline register holds a stage's output for one cycle |
| Dependencies | Spot that I2 uses I1's result | Write the register names and compare |
| CPI | Average cycles per instruction | cycles / instructions |
| Amdahl | Compute a speedup on a fraction | $1/((1-f) + f/s)$ |
| Probability | Average a predictor's accuracy | Weight each outcome pattern by its frequency |
| Powers of two | Read 2-bit states as four values | 00, 01, 10, 11 |

One warm-up in the chapter's language: if one instruction takes 5 cycles alone and 3 instructions take 7 cycles in a pipeline, the ideal speedup is $15/7 \\approx 2.14$, not 5, because fill and drain are not overlapped.`,
    foundations: `Throughout, a pipeline has $k$ stages (usually 5: IF, ID, EX, MEM, WB), $n$ instructions, and a clock period $T$. Registers are $R_d$ (destination), $R_s, R_t$ (sources).

- **Pipeline register:** hardware between stages holding the stage's result, e.g., IF/ID holds the fetched instruction and PC.
- **Ideal cycles:** $k + (n - 1)$ for $n$ instructions in a full pipeline; ideal CPI $= 1$ once full.
- **Speedup:** $\\frac{\\text{non-pipelined time}}{\\text{pipelined time}}$. For $k$ stages and large $n$, ideal speedup approaches $k$; the stage-limited clock (slowest stage) is the reason it is not exactly $k$.
- **Hazard:** a situation preventing the next instruction from executing in its intended cycle.
  - **Structural:** hardware resource conflict.
  - **Data:** a dependency (RAW, WAR, WAW); only RAW causes a real stall in a simple in-order 5-stage pipeline.
  - **Control:** branch/jump decision not yet known.
- **Forwarding (bypassing):** sending a result from a pipeline register directly to the unit needed, avoiding the register-file round trip. Load-use still needs one stall.
- **Stall (bubble):** a cycle with no useful work, implemented by freezing earlier stages and injecting a NOP.
- **CPI:** $1 +$ average stall cycles per instruction (data + control).
- **Execution time:** instruction count × CPI × clock period.
- **Amdahl's law:** speedup $\\le 1/((1-f) + f/s)$ where $f$ is the improved fraction and $s$ its speedup.
- **Latency versus throughput:** pipelining improves throughput (instructions per time), not the latency of one instruction (which may even grow with pipeline registers).
- **Branch penalty:** cycles lost when a branch is mispredicted (the wrongly fetched instructions are flushed).`,
    concepts: [
      {
        title: "The pipeline idea and speedup",
        body: `Pipelining overlaps the execution of several instructions instead of making any one faster.

**Without a pipeline:** each instruction occupies the whole datapath for $k$ stages, so $n$ instructions take $n \\cdot k$ cycles and throughput is one instruction per $k$ cycles.

**With a pipeline:** stage 1 works on instruction 1 while stage 2 works on instruction 2, and so on. After the pipeline fills, every stage is busy and one instruction completes per cycle. Latency per instruction is unchanged (or slightly worse), but throughput improves by roughly $k$.

**Numbers.** With $k = 5$ stages and $n = 100$ instructions:
- non-pipelined: $500$ cycles;
- pipelined: $5 + (100 - 1) = 104$ cycles;
- speedup: $500/104 \\approx 4.81$, close to but below 5.

The gap has three causes: the fill and drain (overhead $\\propto k$ relative to $n$), the fact that the clock is set by the slowest stage plus register overhead, and stalls from hazards.

> **Common traps.** Confusing latency with throughput (a pipelined instruction is not faster, many are), and claiming a speedup of exactly $k$ for finite $n$.

**Quick self-check.** $k = 4$, $n = 12$: ideal cycles $4 + 11 = 15$, speedup $48/15 = 3.2$.`,
      },
      {
        title: "The five stages and pipeline registers",
        body: `A classic RISC pipeline has five stages, each doing one part of one instruction.

1. **IF (instruction fetch):** read the instruction at PC; $PC \\leftarrow PC + 4$.
2. **ID (decode/read):** decode the opcode; read registers $rs$ and $rt$; sign-extend the immediate.
3. **EX (execute):** ALU operation or address computation; the branch condition is resolved here.
4. **MEM (memory):** data memory read/write for loads and stores.
5. **WB (write back):** write the result into the register file.

Pipeline registers between stages carry both data and control information: IF/ID holds the instruction and the incremented PC; ID/EX holds the read values and the control signals for EX; EX/MEM holds the ALU result and the destination register; MEM/WB holds the memory output and the destination.

**The clock period** is set by the slowest stage plus register overhead: $T = \\max(\\text{stage delays}) + t_{setup} + t_{cq}$. Splitting into more stages shortens each stage and raises the clock, but adds register overhead and more hazards.

> **Common traps.** Forgetting that even an idle stage consumes a cycle, and ignoring the pipeline-register overhead when comparing a 5-stage with a 10-stage design.

**Quick self-check.** In a store instruction, MEM writes memory and WB does nothing; the instruction still occupies all five slots (the idle WB is a wasted opportunity that a superscalar machine might fill).`,
      },
      {
        title: "Structural hazards",
        body: `A structural hazard occurs when two stages need the same hardware in the same cycle.

**Classic example: one memory.** In a von Neumann machine, IF reads an instruction while MEM reads/writes data. Two instructions in different stages both want the memory in the same cycle, so one must wait. Fixes: separate instruction and data caches (Harvard architecture), or stall the pipeline (insert a bubble), or use a multi-ported memory.

**Other examples.** One ALU shared between EX and the branch target adder; one register-file write port if two instructions would write in the same cycle (rare in a simple pipeline, common in superscalar designs).

**Cost.** A stall wastes a cycle; if the structure is contended frequently (a load/store-heavy mix with one memory), the pipeline degrades toward the non-pipelined rate. Duplicating the resource costs area but removes the conflict.

> **Common traps.** Forgetting that instruction fetch also uses memory (only data accesses are usually considered), and assuming the pipeline is hazard-free because the datapath is "fully pipelined" when a resource is not.

**Quick self-check.** A program with 30% load/store instructions in a single-memory 5-stage machine can collide on roughly 30% of cycles without separate caches; with I-cache and D-cache, zero structural stalls.`,
      },
      {
        title: "Data hazards: RAW, WAR and WAW",
        body: `A data hazard exists when an instruction depends on the result of another.

**Three dependency types.**
- **RAW (read after write):** the consumer needs the producer's new value. This is a *true* dependency and cannot be eliminated, only hidden (forwarding, stalling, scheduling).
- **WAR (write after read):** the producer overwrites a register the consumer still needs. It is a *false* dependency: renaming or in-order stage ordering removes it.
- **WAW (write after write):** two writes to the same register must happen in order. Also false, removed by renaming.

In a simple in-order 5-stage pipeline, instructions pass stages in order, so WAR and WAW are naturally respected; only RAW can stall. Out-of-order machines need register renaming precisely to avoid false stalls.

**RAW example.** \`I1: ADD R1, R2, R3\` then \`I2: SUB R4, R1, R5\`. I1 writes R1 in WB (cycle 5), I2 reads R1 in ID (cycle 3), so without help I2 would read the old value. The fix is either a stall until the write is visible or forwarding the value from the EX/MEM register.

> **Common traps.** Calling every dependency a hazard (only dependencies that would actually cause a wrong result in the given schedule are hazards), and mislabeling WAR/WAW as needing stalls in an in-order pipeline.

**Quick self-check.** \`I1: LW R1, 0(R2); I2: ADD R3, R1, R4\` is RAW; \`I1: ADD R1, ...; I2: ...; I3: ADD R1, ...\` contains a WAW between I1 and I3.`,
      },
      {
        title: "Forwarding and load-use stalls",
        body: `Forwarding (bypassing) supplies a result directly from a pipeline register to the unit that needs it, instead of waiting for the register-file write.

**Paths.** The ALU result in EX/MEM can go to the EX stage of the next instruction; the memory output in MEM/WB can too. Priority matters: if two producers are in flight for the same register, the **newer** one (EX/MEM) wins over the older (MEM/WB).

**Load-use.** A load's data is available only at the end of MEM, one stage later than an ALU result. So \`LW R1, ...\` followed immediately by a consumer of R1 needs **one stall** even with forwarding: the consumer's EX would need data the load has not produced yet. Scheduling an independent instruction into that slot removes the bubble.

**Numbers.** With forwarding, an ALU-dependent pair costs 0 extra cycles; a load-use pair costs 1. Without forwarding, an ALU-dependent pair costs 2 (ID waits for WB) and a load-use pair 3.

> **Common traps.** Forwarding into the wrong MUX input, forget newest-producer priority, and assuming forwarding removes load-use stalls.

**Quick self-check.** \`LW R1, 0(R2); ADD R3, R1, R4; OR R5, R3, R6\`: the load-use pair costs 1 bubble; the ADD→OR pair costs 0 with forwarding. Total 1 stall.

\`\`\`widget
{"kind":"pipelinediagram"}
\`\`\`

**Try it.** Load "ALU chain" with forwarding on (no stalls), switch it off (ID repeats for the two dependent instructions), then load "Load-use" and notice the single bubble even with forwarding on. Finish with "Taken branch" to see the two flushed slots.`,
      },
      {
        title: "Control hazards and branch penalty",
        body: `A control hazard arises because the pipeline must fetch the next instruction before it knows which one that is.

**Branches.** In a 5-stage pipeline with the branch resolved in EX, two instructions (IF, ID) have been fetched by the time the outcome is known. If the branch is taken and the prediction was not, both are flushed: a penalty of 2 cycles. Resolving earlier (in ID, with extra hardware) reduces the penalty to 1; resolving later increases it.

**Jumps and returns** have the same problem, often worse (a return address may depend on the stack).

**The penalty formula.** Cycles lost = misprediction rate × penalty per misprediction. With 20% branches, half predicted wrong (10%), 2-cycle penalty: $0.1 \\times 2 = 0.2$ extra CPI.

**Fixes.**
- **Predict not taken:** simple; the penalty is paid on taken branches.
- **Predict taken:** penalty on not-taken branches.
- **Delayed branch:** execute one or more instructions after the branch regardless (the delay slots), filling them with useful work where possible.
- **Dynamic prediction:** use history (the next concept).
- **Early resolution:** compute the target and condition in ID.

> **Common traps.** Forgetting that flushed instructions still occupy cycles, and counting the penalty once per branch instead of once per misprediction.

**Quick self-check.** 1000 instructions, 15% branches, 40% of branches taken, predict-not-taken, penalty 2: misses = 60 branches, extra cycles 120, CPI = $(1000 + 120)/1000 = 1.12$.`,
      },
      {
        title: "Branch prediction",
        body: `Branch prediction guesses the outcome before it is known, so fetch can continue without waiting.

**Static prediction.** Always not-taken (simple), always taken, or back-taken/forward-not-taken (BTFN: loops repeat, so backward branches are usually taken). No state, modest accuracy.

**Dynamic prediction.** Keep state per branch:
- **1-bit:** predict the last outcome. Fast to adapt, but two mispredicts per pattern change and it thrashes on alternating patterns.
- **2-bit saturating counter:** four states (strong/weak taken, weak/strong not taken), increment on taken and decrement on not taken. One unusual outcome does not flip the prediction, which helps loops and steady patterns.
- **Correlating / gshare:** use the history of recent branches (global or local) as extra index bits, capturing correlations like "if the loop condition is true then the inner branch is also true".
- **BTB (branch target buffer):** caches the target address, so fetch can redirect without waiting for decode.
- **RAS (return address stack):** predicts procedure returns.

\`\`\`widget
{"kind":"predictor"}
\`\`\`

**Try it.** Start with TTTTN: both predictors miss on the first and last branch. Switch to the alternating pattern: the 1-bit predictor misses every time (it always predicts the opposite), while the 2-bit one misses on every flip too until it settles. The "mostly taken" preset is where the 2-bit inertia wins.

**Cost model.** Extra CPI = misprediction rate × penalty. A predictor with 90% accuracy and a 2-cycle penalty adds 0.2 to CPI.

> **Common traps.** Judging predictors by one pattern (each wins on some), and forgetting that a misprediction flushes *all* instructions fetched after the branch.

**Quick self-check.** For T N T N repeated, the 1-bit predictor misses every branch after the first, giving near-zero accuracy; the 2-bit predictor is no better on that pattern.`,
      },
      {
        title: "CPI and execution time",
        body: `CPI turns pipeline effects into one number.

$\\text{CPI} = 1 + \\text{stall cycles per instruction}$,

with the stall term split into data (load-use, non-forwardable), control (branch mispredictions) and structural components.

$\\text{Execution time} = \\text{instruction count} \\times \\text{CPI} \\times \\text{clock period} = \\frac{IC \\times CPI}{f}$.

**Worked numbers.** Base CPI 1, 25% loads with a load-use stall on half of them (0.125 cycles), branches at 20% with 50% mispredicted and a 2-cycle penalty (0.2 cycles), structural stalls 0.05: CPI $= 1 + 0.125 + 0.2 + 0.05 = 1.375$.

**Speedup versus the unpipelined machine** is not simply $1/CPI$: the unpipelined machine has a different clock. Compare execution times with each machine's own clock period.

**Where the losses are.** Fill/drain, stalls, and the stage-limited clock. Improving forwarding, scheduling, prediction or stage balance each attacks one of them.

> **Common traps.** Using the ideal CPI of 1 in an execution-time problem with hazards, and adding stall *rates* to *cycles* without multiplying by the right base.

**Quick self-check.** 10⁹ instructions, CPI 1.375, 2 GHz: time $= 1.375 \\times 10^{9} / 2\\times10^{9} = 0.6875$ s.`,
      },
      {
        title: "Amdahl, benchmarks, latency and power",
        body: `Pipelining is one lever among several, and each has its own accounting.

**Amdahl's law.** If a fraction $f$ of the time is improved by a factor $s$, the overall speedup is at most
$\\frac{1}{(1-f) + f/s}$,
and as $s \\to \\infty$ it saturates at $1/(1-f)$. Example: $f = 0.2$, $s = 5$: $\\frac{1}{0.8 + 0.04} = 1.19$, with a ceiling of $1/0.8 = 1.25$.

**Latency versus throughput.** Pipelining raises throughput (instructions per second) while per-instruction latency may stay the same or grow (more stages, more registers). Parallelism raises throughput differently (more cores).

**Benchmark averages.** For ratios of times, use the geometric mean: averaging speedups $2\\times$ and $8\\times$ arithmetically gives 5, geometrically $\\sqrt{16} = 4$: the geometric mean is the consistent one. Arithmetic means are fine for raw times.

**Power and energy.** Dynamic power $P \\approx \\alpha C V^{2} f$ (activity × capacitance × voltage² × frequency), plus leakage. Energy $= P \\times t$. Raising frequency requires voltage, so the power grows faster than linearly: doubling $f$ with $V$ up by 20% multiplies dynamic power by $1.2^{2} \\times 2 = 2.88$. This is why clock scaling hit a wall and architects went wide and parallel.

> **Common traps.** Adding speedups, applying Amdahl with the fraction of *instructions* instead of time, and forgetting that energy per task can improve while power worsens.

**Quick self-check.** If 40% of the time is improved 3×, the speedup is $1/(0.6 + 0.133) = 1.36$ and the ceiling is 1.67.`,
      },
      {
        title: "Exam traps and a pipeline checklist",
        body: `A checklist for pipeline questions.

1. **Draw the space-time diagram.** Rows are instructions, columns cycles, entries IF/ID/EX/MEM/WB. Count before computing.
2. **Mark hazards on the diagram.** RAW when a consumer's ID/EX meets an unready producer; load-use needs one bubble even with forwarding.
3. **Count stalls.** With forwarding: ALU→consumer 0, load→consumer 1. Without: 2 and 3. Branch penalty = number of flushed instructions.
4. **CPI.** $1 +$ stalls/instructions. Do not multiply percentages by the wrong base.
5. **Speedup.** Compare the same clock for the ideal case ($k$ stages); for real cases use execution times.
6. **Amdahl.** $1/((1-f)+f/s)$; check the ceiling $1/(1-f)$.
7. **Averages.** Geometric mean for speedup ratios.
8. **Power.** $V^{2}f$ scaling, then energy = power × time.
9. **Definitions.** Latency per instruction versus throughput; structural versus data versus control hazard; true (RAW) versus false (WAR/WAW) dependencies; stall versus flush.
10. **Sanity checks.** CPI ≥ 1; speedup ≤ number of stages (ideal); pipelined cycles for $n$ instructions $\\ge k + n - 1$.

**Trap list.**
- Claiming speedup equals the number of stages for finite $n$.
- Forgetting fill and drain.
- Confusing latency with throughput.
- Counting a branch penalty once per branch rather than per misprediction.
- Using arithmetic means for speedups.
- Forgetting that forwarding does not fix load-use.
- Assuming WAR/WAW stall an in-order pipeline.

**Quick self-check.** $k = 5$, $n = 20$, one load-use stall and one 2-cycle branch flush: cycles $= 5 + 19 + 1 + 2 = 27$, CPI $= 27/20 = 1.35$.`,
      },
    ],
    worked: [
      {
        title: "Ideal cycles and speedup for 50 instructions",
        body: `Compute ideal cycles and speedup for 50 instructions in a 5-stage pipeline.

**Pipelined cycles:** $k + (n-1) = 5 + 49 = 54$.

**Non-pipelined cycles:** each instruction occupies all five stages: $50 \\times 5 = 250$.

**Speedup:** $250/54 \\approx 4.63$, below the ideal 5 because the fill/drain overhead ($k-1 = 4$ cycles) is 7% of the total for $n = 50$ and shrinks as $n$ grows ($n = 500$: $500/504 \\approx 4.96$).

**Lesson.** The ideal speedup is asymptotic. For finite programs, count $k + n - 1$ and compare with $kn$.

**Quick check.** For $n = 1$ the pipeline gives 5 cycles, identical to non-pipelined: no overlap with a single instruction.`,
      },
      {
        title: "Scheduling a load-use pair",
        body: `Schedule \`LW R1,0(R2); ADD R3,R1,R4\` and remove the stall by reordering.

**With forwarding, no reorder:**
LW: IF1 ID2 EX3 MEM4 WB5.
ADD: IF2 ID3 stall(4) EX5 MEM6 WB7.
One bubble: 7 cycles for 2 instructions, CPI 3.5 in this tiny window.

**Why the bubble:** the load's data appears at the end of MEM (cycle 4), but ADD needs it at the start of EX, which would be cycle 4 without the stall. One cycle of separation is required.

**Reordered:** \`LW; OR R5,R6,R7; ADD R3,R1,R4\` (the OR is independent):
LW: 1-5; OR: IF2 ID3 EX4 MEM5 WB6; ADD: IF3 ID4 EX5 MEM6 WB7.
No stall: 7 cycles for 3 instructions, CPI 2.33, and the same 7 cycles now complete three instructions instead of two.

**Lesson.** Compiler scheduling can fill load-use bubbles with independent work. If no independent instruction exists, the bubble is unavoidable.`,
      },
      {
        title: "Forwarding with newest-producer priority",
        body: `Apply forwarding with newest-producer priority to this chain:

I1: \`ADD R1, R2, R3\`
I2: \`ADD R4, R1, R5\`
I3: \`ADD R1, R6, R7\`
I4: \`ADD R8, R1, R9\`

**Dependencies.** I2 reads R1 (from I1). I3 writes R1 (WAW with I1, but in-order stages preserve it). I4 reads R1 and must get I3's value, not I1's.

**Timeline.** I1 EX3, I2 EX4, I3 EX5, I4 EX6. When I4 is in EX (cycle 6), I1's result sits in MEM/WB and I3's in EX/MEM. Both match R1, so the priority logic must choose EX/MEM (I3, newer).

**Stalls.** None with forwarding: each consumer is one instruction after its producer, and ALU results are available at the end of EX.

**If priority were reversed,** I4 would compute with I1's stale R1, a wrong answer that no stall would fix: the value would be old but "ready".

**Lesson.** Forwarding needs both the correct source matching and the newest producer among matches. WAW does not stall an in-order pipeline but is exactly why priority matters.`,
      },
      {
        title: "CPI from stall frequencies",
        body: `Build CPI from stall frequencies and convert to execution time.

Given: base CPI 1; 25% loads, half followed immediately by a consumer (one load-use bubble); 20% branches, 50% mispredicted, 2-cycle penalty; a structural stall every 20 instructions.

**Per instruction:**
- load-use: $0.25 \\times 0.5 \\times 1 = 0.125$;
- branch: $0.20 \\times 0.50 \\times 2 = 0.200$;
- structural: $1/20 = 0.05$.

**CPI** $= 1 + 0.125 + 0.2 + 0.05 = 1.375$.

**Execution time** for $10^{9}$ instructions at 2 GHz: $1.375 \\times 10^{9} / 2\\times10^{9} = 0.6875$ s, versus 0.5 s for an ideal CPI of 1: the hazards cost 37.5%.

**Lesson.** CPI decomposes into independent contributions; each fix (better scheduling, prediction, more resources) attacks one term.`,
      },
      {
        title: "Counting a load-use bubble plus a branch flush",
        body: `Count lost slots for a 5-instruction program with one load-use bubble and one taken branch resolved in EX.

**Base:** $k + (n-1) = 5 + 4 = 9$ cycles.

**Load-use:** +1 cycle (the consumer's EX is delayed one cycle).

**Taken branch, resolved in EX:** the two instructions fetched after the branch (in IF and ID) are wrong and must be flushed, then re-fetched: +2 cycles.

**Total:** $9 + 1 + 2 = 12$ cycles, CPI $= 12/5 = 2.4$.

**If the branch were predicted correctly:** the 2 flush cycles disappear, CPI falls to $10/5 = 2.0$. If it were resolved in ID, only one instruction would be flushed (penalty 1).

**Lesson.** Every hazard adds a specific number of cycles; list them and add, do not guess.`,
      },
      {
        title: "Tracing TTTTN on both predictors",
        body: `Trace the pattern T T T T N through the two predictors and price the misses.

**1-bit predictor, starting N (not taken):**

| # | outcome | predict | correct? | state after |
|---|---|---|---|---|
| 1 | T | N | ✗ | T |
| 2 | T | T | ✓ | T |
| 3 | T | T | ✓ | T |
| 4 | T | T | ✓ | T |
| 5 | N | T | ✗ | N |

2 misses.

**2-bit predictor, starting WN (1):**

| # | outcome | predict | correct? | state after |
|---|---|---|---|---|
| 1 | T | N | ✗ | WT (2) |
| 2 | T | T | ✓ | ST (3) |
| 3 | T | T | ✓ | ST |
| 4 | T | T | ✓ | ST |
| 5 | N | T | ✗ | WT (2) |

2 misses: a tie on this pattern.

**On T T T N T T T T:** 1-bit misses 3 (first T, the N, and the following T); 2-bit misses 2 (first T and the N), because it stays weakly taken after one N and predicts the next T correctly. That is the inertia argument for more bits.

**Lesson.** No predictor dominates every pattern; compare on realistic mixes, and convert accuracy to CPI with the penalty.`,
      },
      {
        title: "Amdahl on a 20% slice",
        body: `Speed a 20% slice up 5× and find the ceiling.

**Amdahl:** $f = 0.2$, $s = 5$:
$\\text{speedup} = \\frac{1}{(1-0.2) + 0.2/5} = \\frac{1}{0.8 + 0.04} = 1.19$.

**Ceiling:** as $s \\to \\infty$, $\\frac{1}{0.8} = 1.25$. Even an infinitely fast slice leaves the other 80% unchanged.

**Contrast:** speeding the same slice by 2 gives $1/(0.8+0.1) = 1.11$; the first improvements matter much more than later ones.

**Lesson.** Amdahl bounds any local optimisation by the untouched fraction. Pipelining the whole datapath is powerful precisely because it attacks almost everything, while optimising one instruction class has a ceiling.`,
      },
      {
        title: "Power and energy when frequency doubles",
        body: `Double the frequency with a voltage lift and price power and energy.

Dynamic power $P \\approx \\alpha C V^{2} f$. With $f \\to 2f$ and $V \\to 1.2V$:
$P' / P = (1.2)^{2} \\times 2 = 2.88$.

**Energy per task:** time halves, so $E' / E = 2.88/2 = 1.44$: 44% more energy for the same work, even though it finishes sooner. With unchanged voltage, $P$ doubles and energy per task is unchanged.

**If power is the constraint,** doubling frequency is impossible without major cooling; architectures instead go wide, add cores, or improve instructions per cycle, which raise throughput at lower voltage.

**Lesson.** Frequency scaling costs superlinearly in power because voltage must rise. That is the physical reason the era of easy clock scaling ended.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). 100 instructions run in a 5-stage pipeline with no hazards. The number of cycles is

(A) 100
(B) 104
(C) 105
(D) 500`,
        answer: `The correct choice is **(B): 104**.

Ideal cycles $= k + n - 1 = 5 + 99 = 104$: the first instruction needs the 5 fill cycles, then one finishes per cycle. (A) is the full-pipeline steady state only, (C) adds an extra drain cycle, (D) is non-pipelined.

Trap: fill and drain are $k-1$ cycles of overhead, not $k$.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). With forwarding, the number of stall cycles for a load immediately followed by an instruction that uses the loaded value is

(A) 0
(B) 1
(C) 2
(D) 3`,
        answer: `The correct choice is **(B): 1**.

The load's data is ready at the end of MEM, one stage after an ALU result, so the consumer's EX must wait one cycle. (A) is the case for ALU-produced operands with forwarding; (C) and (D) are the no-forwarding counts (2 for ALU, 3 for load).

Trap: forwarding removes most stalls, not the load-use one.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). WAR and WAW hazards are called false dependencies because

(A) they never occur
(B) they come from register-name reuse, not data flow, and renaming removes them
(C) they always require stalls in order
(D) they only occur in out-of-order machines`,
        answer: `The correct choice is **(B)**.

WAR (write after read) and WAW (write after write) arise because instructions reuse register names; the data itself does not flow that way. Register renaming (or in-order stage passing) eliminates them. (A) is false (they exist), (C) is false for in-order pipelines, and (D) is backwards: out-of-order machines are exactly where renaming is needed.

Trap: only RAW is a true dependency that cannot be removed.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A branch resolves in the EX stage of a 5-stage pipeline. The penalty for a misprediction is

(A) 0 cycles
(B) 1 cycle
(C) 2 cycles
(D) 4 cycles`,
        answer: `The correct choice is **(C): 2 cycles**.

When the branch is in EX, the two instructions fetched after it (in IF and ID) are wrong and must be flushed. Resolving in ID would give 1; resolving in MEM would give 3.

Trap: the penalty is the number of wrongly fetched instructions, not the branch instruction's own latency.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). On the alternating pattern T N T N, which predictor performs better?

(A) the 1-bit predictor
(B) the 2-bit predictor
(C) both are equally poor
(D) neither can predict anything`,
        answer: `The correct choice is **(C): both are equally poor**.

Both adapt only after a miss, and every outcome flips, so each prediction is always the opposite of the actual outcome after the first: both miss essentially every branch. (A) and (B) each win on other patterns (the 2-bit on mostly-taken loops, the 1-bit on some fast-changing ones).

Trap: judging a predictor on one pattern; compare on realistic mixes.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). If 20% of the time is improved by a factor of 5, Amdahl's law gives a speedup of about

(A) 1.19
(B) 1.25
(C) 1.67
(D) 5`,
        answer: `The correct choice is **(A): 1.19**.

$1/(0.8 + 0.2/5) = 1/0.84 = 1.19$. (B) is the ceiling $1/0.8$ for infinite improvement, (C) would be for 50%, (D) ignores the untouched 80%.

Trap: multiplying the local speedup by the fraction.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). The correct average of speedup ratios 2× and 8× is

(A) arithmetic: 5
(B) geometric: 4
(C) harmonic: 3.2
(D) the maximum: 8`,
        answer: `The correct choice is **(B): the geometric mean 4**.

For ratios, $\\sqrt{2 \\cdot 8} = 4$ is the consistent mean (it treats 2× faster and 2× slower symmetrically). (A) overstates, (C) applies to rates, (D) is not an average.

Trap: averaging speedups arithmetically flatters the result.
`,
      },
      {
        question: `GATE-style written question (2 marks). Base CPI 1; 30% loads, 20% of loads cause a load-use stall; 25% branches, 40% mispredicted with a 2-cycle penalty. Compute CPI and execution time for 2×10⁹ instructions at 3 GHz.`,
        answer: `Stalls per instruction: loads $0.30 \\times 0.20 \\times 1 = 0.06$; branches $0.25 \\times 0.40 \\times 2 = 0.20$. CPI $= 1 + 0.06 + 0.20 = 1.26$.

Time $= IC \\times CPI / f = 2\\times10^{9} \\times 1.26 / 3\\times10^{9} = 0.84$ s.

Trap: multiplying the branch percentage by the penalty without the misprediction rate (that would give 0.5 instead of 0.2).
`,
      },
      {
        question: `GATE-style written question (2 marks). Draw the pipeline schedule for \`LW R1,0(R2); ADD R3,R1,R4; OR R5,R6,R7\` with forwarding, count the cycles, and show the reordered schedule with no stall.`,
        answer: `With forwarding, no reorder:
LW: IF1 ID2 EX3 MEM4 WB5.
ADD: IF2 ID3 stall4 EX5 MEM6 WB7.
OR: IF3 stall4 stall5 ID6? Once ADD leaves ID at 5, OR can be in ID5 and EX6, MEM7, WB8.
Total 8 cycles (one bubble).

Reordered LW; OR; ADD:
LW 1–5; OR IF2 ID3 EX4 MEM5 WB6; ADD IF3 ID4 EX5 MEM6 WB7.
Total 7 cycles for 3 instructions, no bubble.

Trap: the bubble occupies EX, and the instruction behind it is held in ID, so both rows shift by the same cycle.
`,
      },
      {
        question: `GATE-style written question (2 marks). Trace T T N N T through the 1-bit and 2-bit predictors (start not-taken / weak not-taken) and count the misses.`,
        answer: `1-bit, start N:
T: predict N, miss → T
T: predict T, hit
N: predict T, miss → N
N: predict N, hit
T: predict N, miss → T
3 misses.

2-bit, start WN(1):
T: predict N, miss → WT(2)
T: predict T, hit → ST(3)
N: predict T, miss → WT(2)
N: predict T, miss → WN(1)
T: predict N, miss → WT(2)
4 misses.

Here the 1-bit predictor wins: the pattern changes often enough that the 2-bit inertia hurts. On long runs of taken branches the 2-bit wins instead.

Trap: the state updates even on a correct prediction (a hit still moves the counter).
`,
      },
      {
        question: `GATE-style written question (2 marks). A core runs at 2 GHz with dynamic power 10 W. The frequency is raised to 3 GHz, requiring a voltage increase from 1.0 V to 1.1 V. Find the new dynamic power and the energy per task.`,
        answer: `Power scales as $V^{2} f$: $10 \\times (1.1/1.0)^{2} \\times (3/2) = 10 \\times 1.21 \\times 1.5 = 18.15$ W.

Energy per task: time scales as $1/f$, so energy ratio $= 1.815/1.5 = 1.21$ per task: 21% more energy for the same work, though it finishes sooner.

Trap: scaling power only with frequency (would give 15 W) and forgetting that voltage must rise to support the higher frequency.
`,
      },
    ],
    cheat: [
      `Pipelining overlaps instructions; it improves throughput, not the latency of one instruction. Ideal cycles = k + (n − 1), ideal CPI = 1.`,
      `Ideal speedup = nk/(k + n − 1) → k as n → ∞. Fill and drain cost k − 1; the stage-limited clock and hazards eat the rest.`,
      `Five stages: IF fetch and PC+4; ID decode, read registers, sign-extend; EX ALU and branch resolve; MEM data memory; WB register write. Pipeline registers carry data and control.`,
      `Clock period = slowest stage + register setup + clock-to-Q. More stages raise the clock but add overhead and hazards.`,
      `Structural hazard: two stages need one resource (single memory for IF and MEM). Fix: separate memories, duplicate, or stall.`,
      `Dependencies: RAW (true, cannot be removed), WAR and WAW (false, removed by renaming or in-order passing). Only RAW stalls a simple in-order pipeline.`,
      `Forwarding: bypass EX/MEM or MEM/WB to EX. Newest producer wins when two match. Removes ALU-use stalls.`,
      `Load-use: data ready at the end of MEM, so the consumer still needs one bubble even with forwarding. Reschedule independent work into the slot.`,
      `Control hazard: branch outcome unknown while fetching. Penalty = number of wrongly fetched instructions flushed (2 in a 5-stage pipeline if resolved in EX).`,
      `Branch prediction: static (not taken, taken, BTFN) or dynamic (1-bit, 2-bit saturating, correlating/gshare) plus BTB for targets and RAS for returns.`,
      `1-bit predictor repeats the last outcome; 2-bit needs two mistakes to flip (hysteresis). 2-bit helps steady patterns, 1-bit adapts faster on flips. No predictor wins every pattern.`,
      `Extra CPI = misprediction rate × penalty. CPI = 1 + data stalls + control stalls + structural stalls.`,
      `Execution time = IC × CPI × T = IC × CPI / f. Hazards raise CPI; pipeline registers raise T.`,
      `Amdahl: speedup ≤ 1/((1 − f) + f/s), ceiling 1/(1 − f). Local improvements are bounded by the untouched fraction.`,
      `Benchmarks: geometric mean for speedup ratios, arithmetic mean for raw times.`,
      `Power: P ≈ αCV²f + leakage; energy = P × t. Raising f forces V up, so power grows faster than linearly.`,
      `Shifts: logical vs arithmetic; the pipeline uses arithmetic shifts for signed values.`,
      `Scheduling: move independent instructions into load-use bubbles; compiler and hardware both do it.`,
      `Superscalar issues several per cycle; out-of-order adds renaming and scoreboarding; both need the same hazard reasoning plus more bookkeeping.`,
      `Trap list: speedup = k for finite n; forgetting fill/drain; latency vs throughput; penalty per branch instead of per misprediction; forwarding does not fix load-use; WAR/WAW do not stall in order.`,
      `Exam strategy: draw the space-time diagram, count cycles, decompose CPI, and only then substitute into time = IC × CPI × T.`,
    ],
    recap: `Pipelining turns one expensive instruction path into a throughput machine by overlapping stages. The ideal arithmetic is simple: k stages and n instructions take k + n - 1 cycles, so the speedup approaches k for large n. The real machine falls short for three reasons: fill and drain, a clock set by the slowest stage plus register overhead, and hazards.

Hazards are the heart of the chapter. Structural conflicts are solved with more hardware or stalls. Data hazards split into true RAW dependencies, which cannot be removed but can be forwarded or scheduled around, and false WAR/WAW dependencies, which renaming or in-order passing removes. Forwarding handles ALU results; the load-use case still needs one bubble because memory data arrives a stage later. Control hazards come from branches, and their cost is the number of flushed instructions times the misprediction rate; prediction (static, 1-bit, 2-bit, correlating) and early resolution are the remedies, each with its own accuracy profile.

CPI collects all of it: one plus the stall contributions. Execution time multiplies by instruction count and clock period, so a fix is only worth it if it improves the product. Amdahl's law bounds local optimisations, benchmark averaging needs geometric means for ratios, and power scaling explains why frequency alone stopped being the answer. The exam skill is counting cycles on a diagram and keeping each effect in its own term.`,
    code: {
      title: "Pipelining and prediction as executable checks",
      language: "python",
      code: `"""Pipelining, CPI and branch prediction, run as executable checks.

Pure standard library: ideal cycles and speedup, CPI from stall rates,
Amdahl's law, 1-bit and 2-bit predictor simulations, and power scaling.
"""


def pipeline_cycles(n, k):
    return k + n - 1


def speedup(n, k):
    return (n * k) / pipeline_cycles(n, k)


def cpi(base, *stalls):
    return base + sum(stalls)


def amdahl(fraction, factor):
    return 1 / ((1 - fraction) + fraction / factor)


def one_bit(outcomes, start=0):
    """Predict the last outcome; return (misses, predictions)."""
    last, misses, predictions = start, 0, []
    for taken in outcomes:
        prediction = last
        predictions.append(prediction)
        if prediction != taken:
            misses += 1
        last = taken
    return misses, predictions


def two_bit(outcomes, start=1):
    """Saturating 2-bit counter in states 0..3 (0 = strong not taken)."""
    state, misses, states = start, 0, []
    for taken in outcomes:
        prediction = 1 if state >= 2 else 0
        if prediction != taken:
            misses += 1
        state = min(3, state + 1) if taken else max(0, state - 1)
        states.append(state)
    return misses, states


def dynamic_power(voltage_ratio, frequency_ratio, base_power=1.0):
    return base_power * voltage_ratio ** 2 * frequency_ratio


# ---------------------------------------------------------------- checks

# Ideal cycles and speedup.
assert pipeline_cycles(100, 5) == 104
assert pipeline_cycles(50, 5) == 54
assert abs(speedup(50, 5) - 250 / 54) < 1e-12
assert speedup(10 ** 6, 5) < 5

# CPI from the worked mix.
assert abs(cpi(1, 0.125, 0.2, 0.05) - 1.375) < 1e-12

# Amdahl.
assert abs(amdahl(0.2, 5) - 1.190476) < 1e-5
assert abs(amdahl(0.2, 1e9) - 1.25) < 1e-6

# Predictor traces.
assert one_bit([1, 1, 1, 1, 0])[0] == 2
assert two_bit([1, 1, 1, 1, 0])[0] == 2
assert one_bit([1, 1, 1, 0, 1, 1, 1, 1])[0] == 3
assert two_bit([1, 1, 1, 0, 1, 1, 1, 1])[0] == 2
assert two_bit([1, 0, 1, 0])[0] == 4
assert one_bit([1, 0, 1, 0])[0] == 4

# Power: f x1.5 with V x1.1.
assert abs(dynamic_power(1.1, 1.5) - 1.815) < 1e-12
assert abs(dynamic_power(1.2, 2) - 2.88) < 1e-12

print('50 instructions, 5 stages: cycles', pipeline_cycles(50, 5), 'speedup', round(speedup(50, 5), 3))
print('CPI from the worked mix:', cpi(1, 0.125, 0.2, 0.05))
print('Amdahl f=0.2 s=5:', round(amdahl(0.2, 5), 3), '| ceiling:', amdahl(0.2, 1e9))
print('TTTTN misses: 1-bit', one_bit([1, 1, 1, 1, 0])[0], '| 2-bit', two_bit([1, 1, 1, 1, 0])[0])
print('TTTNTTTT misses: 1-bit', one_bit([1, 1, 1, 0, 1, 1, 1, 1])[0], '| 2-bit', two_bit([1, 1, 1, 0, 1, 1, 1, 1])[0])
print('power V x1.2, f x2:', dynamic_power(1.2, 2))
print('all pipelining checks passed')
`,
      explanation: `This script checks the chapter's arithmetic: ideal cycles and speedup for finite n, CPI from stall rates, Amdahl with its ceiling, 1-bit and 2-bit predictor simulations on patterns where each wins, and the V²f power scaling. Each block asserts a worked value, so a wrong fill/drain count or a predictor state update that should be a miss fails loudly.`,
    },
    diagram: {
      title: "Hazard, then fix",
      caption: "Identify what can go wrong in the overlap, then choose the cheapest repair.",
      mermaid: `flowchart TD
S[Instruction in the pipeline] --> H{What can go wrong?}
H -->|Resource conflict| A[Structural hazard]
H -->|Needs an earlier result| B[Data hazard]
H -->|Branch uncertainty| C[Control hazard]
A --> A1[Duplicate the resource or stall]
B --> B1[Forward from EX/MEM or MEM/WB]
B1 --> B2{Still too late?}
B2 -->|Load-use| B3[One bubble or reschedule]
C --> C1[Predict: static or dynamic]
C1 --> C2{Mispredicted?}
C2 -->|Yes| C3[Flush and pay the penalty]
C2 -->|No| C4[Continue, no penalty]
A1 --> Z[CPI = 1 + stalls]
B3 --> Z
C3 --> Z
C4 --> Z
Z --> T[Time = IC × CPI × period]`,
    },
  },
};
