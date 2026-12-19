import type { TopicLesson } from "../topicLessons.js"; /** * Digital Logic — 4 authored topic lessons. * * Each entry is a standalone chapter for one topic. No shared module essay, * no runtime composition, no study-coach preamble. The subject begins in the * first sentence and the revision schedule is the only meta material, kept at * the very end. */
export const digitalLogic: Record<string, TopicLesson> = {
  "gate-cs-digital-logic-number-systems-signed-representation-computer-arithmetic": {
    intro: `A computer stores every number as a finite string of bits, and every operation on those bits is ordinary arithmetic modulo a power of two. Number systems study that translation: how a pattern like \`1011\` is read in base 2, 8, 10 or 16; how negative numbers are encoded (sign-magnitude, one's complement, two's complement); how addition, multiplication and division are carried out in hardware; and how fractions are represented, both in fixed point and in the IEEE 754 floating-point standard.

The material is foundational for GATE CSE because every other hardware topic depends on it. Digital logic minimisation assumes you can read binary and hexadecimal fluently; computer organisation builds adders, multipliers and floating-point units from the algorithms here; and almost every exam that mentions overflow, ranges, sign extension or "what does this bit pattern represent" is testing this chapter. The same ideas reappear in C's undefined signed overflow, in hashing (modular arithmetic), and in the floating-point surprises every programmer eventually meets.

The chapter is organised from representation to arithmetic to the two fraction formats. First bases and conversion, then unsigned and signed encodings with their ranges, then the four arithmetic operations at fixed width (with carry and overflow carefully separated), then fixed point, then IEEE 754 with its subnormals, special values and rounding, and finally decimal codes and width-changing rules. Along the way you can flip bits, add signed numbers until they wrap, and break a floating-point value one bit at a time.`,
    prereq: `This chapter assumes school arithmetic and a working knowledge of powers of two. Every specialised idea is recalled below; use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Powers of 2 | Know 2⁰ … 2¹⁰ by heart | 1, 2, 4, 8, 16, 32, 64, 128, 256, 512, 1024 |
| Exponents | Use $2^{a}2^{b} = 2^{a+b}$, $2^{-k} = 1/2^{k}$ | $2^{-3} = 1/8 = 0.125$ |
| Modulo | Compute $17 \\bmod 5$, and $−3 \\bmod 8$ | $−3 = −1\\cdot8 + 5$, so $−3 \\bmod 8 = 5$ |
| Fractions | Convert $3/8$, $5/16$ to decimals | Divide: $3/8 = 0.375$ |
| Binary digits | Read a bit string as a sum of powers | $1011_2 = 8 + 0 + 2 + 1 = 11$ |
| Logarithms | Estimate $\\log_2 1000$ | $2^{10} = 1024$, so it is just under 10 |
| Summation | Expand $\\sum_i d_i b^{i}$ | $d_0b^0 + d_1b^1 + d_2b^2$ |
| Complement | Negate a bit string by flipping 0↔1 | $\\overline{1011} = 0100$ |

One warm-up that exercises the whole chapter: eight switches, four names, one byte.

\`\`\`widget
{"kind":"bases","value":42}
\`\`\`

**Try it.** Toggle the bit worth 64 on top of 42 and notice that every base updates together: the same eight lights are just labelled differently.`,
    foundations: `Throughout, a bit string is written most-significant bit first, indices run from the right ($d_0$ is the least significant digit), and all arithmetic is at a fixed **width** $w$ unless stated otherwise.

- **Positional value.** $(d_k \\dots d_1 d_0)_b = \\sum_{i=0}^{k} d_i b^{i}$ with digits $0 \\le d_i < b$. Base 2 is binary, 8 octal, 10 decimal, 16 hexadecimal (digits 0–9 and A–F).
- **Ranges at width $w$.** Unsigned: $0$ to $2^{w} - 1$. Two's complement: $-2^{w-1}$ to $2^{w-1} - 1$. Sign-magnitude and one's complement: $-(2^{w-1} - 1)$ to $2^{w-1} - 1$.
- **Encodings of a signed integer $x$.** Sign-magnitude: sign bit plus $|x|$. One's complement: bitwise NOT of the magnitude for negatives. Two's complement: $\\overline{\\text{magnitude}} + 1$, or equivalently $x \\bmod 2^{w}$ written in binary.
- **Negation.** In two's complement, $-x = \\overline{x} + 1$; in one's complement, $-x = \\overline{x}$.
- **Addition.** Carry into position $i+1$ is the floor of the sum at position $i$ divided by 2. The final carry out is the $(w+1)$-st bit. **Signed overflow** occurs exactly when the carry into the sign position differs from the carry out of it, equivalently when two operands of the same sign give a result of the opposite sign.
- **Fixed point.** $Q_{m.n}$ stores $m$ integer and $n$ fractional bits, so the represented value is (integer bits) $\\times 2^{-n}$ with resolution $2^{-n}$.
- **IEEE 754 binary32.** 1 sign bit $s$, 8 exponent bits $E$ (bias 127), 23 fraction bits $F$. Normal value $(-1)^{s}(1.F)2^{E-127}$; subnormal $(-1)^{s}(0.F)2^{-126}$; $E = 255$ is infinity ($F = 0$) or NaN.
- **Codes.** BCD encodes each decimal digit in 4 bits; excess-3 is BCD + 3; Gray code changes exactly one bit between consecutive numbers and equals $n \\oplus (n \\gg 1)$.
- **Notation.** $\\overline{x}$ is bitwise complement, $\\gg$ and $\\ll$ are shifts, and $A \\oplus B$ is exclusive OR.`,
    concepts: [
      {
        title: "Positional notation and place value",
        body: `In a positional system the value of a digit depends on where it stands: $(d_k \\dots d_1 d_0)_b = \\sum_i d_i b^{i}$. The base $b$ is the number of available digits ($0$ to $b-1$), and each move left multiplies the digit's worth by $b$.

\`\`\`widget
{"kind":"bases"}
\`\`\`

**Try it.** Flip the leftmost bit (worth 128) and then the rightmost (worth 1): the same "1" changes the total by wildly different amounts. Then type 255 and note that every bit is on, i.e. $2^8 - 1$.

Binary is the hardware language, hexadecimal the compact notation humans read: four binary digits make exactly one hex digit, because $16 = 2^4$. Octal groups three bits, since $8 = 2^3$. This is why memory dumps and colours are written in hex: \`1010 1010\` is \`AA\` is 170.

Fractions extend the same rule to negative exponents: $1101.101_2 = 8 + 4 + 1 + \\frac12 + \\frac18 = 13.625$.

> **Common traps.** A digit must be smaller than the base (\`129\` is not valid octal). Leading zeros do not change the value, but they matter when a fixed width is specified. And the rightmost digit has weight $b^0 = 1$, not $b$.

**Quick self-check.** $2A_{16} = 2\\cdot16 + 10 = 42$, and $42 = 32 + 8 + 2 = 101010_2$.`,
      },
      {
        title: "Base conversion and grouping",
        body: `Conversion is mechanical if you know which direction you are going.

**Any base → decimal.** Expand place values: $1101_2 = 8 + 4 + 1 = 13$; $2A_{16} = 2\\cdot16 + 10 = 42$.

**Decimal integer → any base.** Repeatedly divide by the target base and read the remainders bottom-up:
$13 \\div 2 = 6$ rem 1, $6 \\div 2 = 3$ rem 0, $3 \\div 2 = 1$ rem 1, $1 \\div 2 = 0$ rem 1 ⇒ $1101_2$.
For hex: $42 \\div 16 = 2$ rem 10 (A), $2 \\div 16 = 0$ rem 2 ⇒ $2A$.

**Decimal fraction → any base.** Repeatedly multiply by the base and read the integer parts top-down:
$0.375 \\times 2 = 0.75$ (0), $0.75 \\times 2 = 1.5$ (1), $0.5 \\times 2 = 1.0$ (1) ⇒ $0.011_2$. It stops when the fraction hits 0, which happens only when the denominator divides a power of the base.

**Binary ↔ octal/hex.** Group bits from the binary point outward: triples for octal, quadruples for hex, padding with zeros. $101101_2 = 101\\,101 = 55_8$ and $0010\\,1101 = 2D_{16}$.

> **Common traps.** $0.1$ in decimal never terminates in binary ($0.0001100110011\\ldots$), which is the root of floating-point surprises like $0.1 + 0.2 \\neq 0.3$. For fractions that repeat, a fixed-width representation must round. And do not reverse the remainder order when converting integers.

**Quick self-check.** $100_{10} = 1100100_2 = 64_{16}$, and $0.6875 = 0.1011_2$ (multiply: 0.6875→1.375, 0.375→0.75, 0.75→1.5, 0.5→1.0).`,
      },
      {
        title: "Unsigned binary arithmetic and ranges",
        body: `At width $w$, an unsigned number uses all $2^{w}$ patterns for the values $0$ to $2^{w} - 1$. Addition is ordinary addition modulo $2^{w}$: the result keeps the low $w$ bits and the extra bit is the **carry out**.

Example, 8 bits: $200 + 100 = 300$. Since $300 - 256 = 44$, the stored result is 44 with carry out 1. The carry out is the unsigned overflow flag: it says the true sum needed 9 bits.

Unsigned subtraction $a - b$ borrows when $a < b$; the stored result is $(a - b) \\bmod 2^w$ and the **borrow** flag records the wrap. Equivalently, add the two's complement of $b$ and discard the final carry.

Multiplication of two $w$-bit numbers needs up to $2w$ bits for the exact product (e.g. $255 \\times 255 = 65025$ needs 16 bits), even though the hardware may keep only the low $w$. Division gives quotient and remainder with $a = qb + r$, $0 \\le r < b$.

> **Common trap.** Carry out is *unsigned* overflow, not signed overflow. In 8 bits, $90 + 70 = 160$ has carry out 0 (160 < 256) but overflows the signed range; $200 + 100 = 300$ has carry out 1, yet read as signed ($-56 + 100 = 44$) it is perfectly fine. The two flags answer different questions, and the next sections keep them separate.

**Quick self-check.** In 4 bits, $15 + 1 = 0$ with carry 1 (unsigned wrap), and $7 \\times 7 = 49$ needs 6 bits ($110001_2$), not 4.`,
      },
      {
        title: "Sign-magnitude and one's complement",
        body: `The most literal way to store a sign is to steal the top bit.

**Sign-magnitude.** The MSB is the sign ($0$ = +, $1$ = −) and the rest is the magnitude: at 4 bits, $-3$ is $1011$ ($1$ followed by $011$). Range: $-(2^{w-1}-1)$ to $2^{w-1}-1$. Negation flips just the sign bit, which is cheap, but addition needs a comparison of magnitudes and a separate sign logic, and zero has two forms: $0000$ and $1000$.

**One's complement.** For negatives, invert every bit of the magnitude: at 4 bits, $-3$ is $\\overline{0011} = 1100$. Range is the same as sign-magnitude, and zero is still double ($0000$ and $1111$). Negation is a single NOT. Addition is plain binary addition with an **end-around carry**: if the final carry is 1, add it back into the least significant bit.

Example (4 bits), $5 - 3 = 5 + (-3)$: $0101 + 1100 = 1\\,0001$, carry 1, so $0001 + 1 = 0010 = 2$. ✓
And $3 - 5 = 0011 + 1010 = 1101$ (no carry), which is one's complement for $-2$. ✓

> **Common traps.** Two zeros break comparisons and waste a pattern; the extreme negative value $-(2^{w-1})$ is not representable; and the end-around carry is easy to forget, shifting every negative result by one.

**Quick self-check.** At 6 bits, $-9$ in sign-magnitude is $101001$, in one's complement $110110$. Invert all bits of $110110$ to recover $001001 = 9$.`,
      },
      {
        title: "Two's complement",
        body: `Two's complement removes both problems of the earlier encodings: one zero and ordinary addition.

**Definition.** The $w$-bit pattern of a signed integer $x$ is $x \\bmod 2^{w}$ written in binary. Equivalently, the MSB has weight $-2^{w-1}$ and every other bit its usual positive weight. At 4 bits: $-3 = 16 - 3 = 13 = 1101$.

\`\`\`widget
{"kind":"twos"}
\`\`\`

**Try it.** Set the width to 8 and step to the extremes: the range is asymmetric ($-128$ to $127$) because zero occupies one of the $2^{w}$ patterns and there is no "negative zero".

**Negation.** $-x = \\overline{x} + 1$ (flip all bits, add 1). Check: $0011 \\to 1100 + 1 = 1101$. The exception is the minimum value: $-(-128)$ overflows back to $-128$ at 8 bits.

**Sign extension.** To widen a two's complement number, copy the sign bit into the new positions: $1011$ (4 bits, $-5$) becomes $11111011$ (8 bits, still $-5$). Zero extension would change it to 11. This is why C's signed casts are subtle.

**Hex.** Each 4 bits is one hex digit, so $11011011 = \\text{0xDB}$ and $-37$ at 8 bits is \`0xDB\`. To read a two's complement hex value, if the top hex digit is 8–F it is negative: subtract $2^{w}$.

> **Common traps.** Minimum value has no positive counterpart; right-shifting a negative number is not the same as dividing by a power of two in many languages (arithmetic shift rounds toward $-\\infty$); and widening by zero extension silently changes the value.

**Quick self-check.** $-1$ at 8 bits is \`11111111\` (\`0xFF\`), and $127 + 1$ wraps to $10000000 = -128$ (overflow).`,
      },
      {
        title: "Fixed-width addition, subtraction, carry and overflow",
        body: `Fixed-width addition produces a result plus four flags: the bits themselves, carry ($C$), zero ($Z$), sign ($S$, the top bit) and overflow ($V$). The hardware is a chain of full adders, and each position passes a carry to the next.

**Carry versus overflow.** Carry out of the top bit measures whether the *unsigned* sum exceeded $2^{w} - 1$. Overflow measures whether the *signed* sum left $[-2^{w-1}, 2^{w-1}-1]$. The clean rule:

$V = C_{\\text{into sign}} \\oplus C_{\\text{out of sign}}$,

equivalently: overflow iff both operands have the same sign and the result has the opposite sign.

**Examples at 8 bits:**
- $90 + 70 = 160$: bits $01011010 + 01000110 = 10100000 = -96$ signed, carry out 0, overflow 1. Both addends positive, result negative.
- $200 + 100 = 300$: bits $11001000 + 01100100 = 00101100 = 44$, carry out 1, overflow 0 (signed $-56 + 100 = 44$ is correct).
- $-90 - 70 = -160$: overflow 1 (both negative, result positive).

**Subtraction** is $a - b = a + \\overline{b} + 1$: invert $b$, set the initial carry to 1. The carry out is now inverted to give the borrow. Overflow for subtraction: iff $a$ and $b$ have different signs and the result's sign differs from $a$'s.

> **Common traps.** Setting the carry-in of the adder to 0 for subtraction (it must be 1 when using the complement); reading the carry flag as overflow; and assuming intermediate results cannot overflow when the final answer fits ($a + b - c$ may overflow in $(a+b)$ even when the mathematical answer is in range).

**Quick self-check.** At 4 bits, $7 + 1 = 1000$: $0111 + 0001$, carry out 0, overflow 1 (result $-8$). And $7 + (-1) = 0110 = 6$ with carry out 1, no overflow.`,
      },
      {
        title: "Multiplication: shift-add and Booth's algorithm",
        body: `Multiplication is repeated shift and add, and Booth's algorithm makes the signed version just as simple.

**Unsigned shift-add.** For each bit of the multiplier from LSB to MSB: if it is 1, add the multiplicand shifted by that position; then shift. Equivalently, sum the shifted partial products. Example $11 \\times 13$: $1011 \\times 1101$ gives partial products $1011$, $10110$, $1011000$ (bits 0, 2, 3) whose sum is $10001111_2 = 143$. The exact product of two $w$-bit numbers needs $2w$ bits, so a $32$-bit multiply produces a 64-bit result.

**Booth's algorithm** recodes the multiplier in overlapping pairs $(b_i, b_{i-1})$:

| pair | action |
|---|---|
| 00 or 11 | do nothing |
| 01 | add the multiplicand |
| 10 | subtract the multiplicand |

After each decision, shift the accumulator-and-multiplier register right (arithmetic for signed). A run of 1s in the multiplier becomes one addition at its start and one subtraction at its end, so Booth handles negative numbers uniformly and can be faster when the multiplier has long runs.

Example $-3 \\times -5$ at 4 bits: multiplicand $M = -3 = 1101$, multiplier $Q = -5 = 1011$, with an implicit $b_{-1} = 0$ below the LSB. Reading pairs from the bottom: $(b_0,b_{-1}) = (1,0) \\to -1$ (subtract $M$), $(b_1,b_0) = (1,1) \\to 0$, $(b_2,b_1) = (0,1) \\to +1$ (add $M$), $(b_3,b_2) = (1,0) \\to -1$. The 8-bit accumulator ends at $00001111_2 = 15$. ✓

> **Common traps.** Keeping only $w$ bits of the product (silently wrong whenever the product exceeds $w$ bits); logical versus arithmetic shifts in Booth; and forgetting that the pair recoding looks at the bit below the current one.

**Quick self-check.** $6 \\times 7 = 42$: $110 \\times 111$ gives partial products $110$, $1100$, $11000$, summing to $101010_2 = 42$.`,
      },
      {
        title: "Division: restoring and non-restoring",
        body: `Division is harder than multiplication because it needs a comparison, which is where the two classic algorithms differ.

**Restoring division.** For each bit of the dividend (MSB first): shift the remainder left and bring the next bit down; trial $R - D$; if the trial is $\\ge 0$, keep it and set the quotient bit to 1; otherwise restore the old $R$ and set the bit to 0. It always leaves a nonnegative remainder.

Example $7 \\div 3$ at 4 bits ($0111 \\div 0011$):
- $R = 0000$ after the first bring-down; trial $0 - 3 < 0$ ⇒ $q_3 = 0$, restore $R = 0$.
- Bring down 1: $R = 0001$; trial $1 - 3 < 0$ ⇒ $q_2 = 0$, restore $R = 1$.
- Bring down 1: $R = 0011$; trial $3 - 3 = 0 \\ge 0$ ⇒ $q_1 = 1$, $R = 0$.
- Bring down 1: $R = 0001$; trial $1 - 3 < 0$ ⇒ $q_0 = 0$, restore $R = 1$.
Quotient $0010 = 2$, remainder $0001 = 1$, and $7 = 2\\cdot3 + 1$. ✓

**Non-restoring division.** Instead of restoring, keep the (possibly negative) remainder and alternate: if $R \\ge 0$ subtract $D$, else add $D$; the quotient bit is 1 when the operation was a subtraction and 0 otherwise. At the end, if the remainder is negative, correct it by adding $D$ back (and adjust the quotient). It saves the restore step, which is why hardware often uses it.

> **Common traps.** The quotient needs at most as many bits as the dividend, but the remainder needs the divisor's width; dividing by zero is undefined and must be signalled; and non-restoring needs the final correction.

**Quick self-check.** $13 \\div 4$: quotient 3, remainder 1, since $13 = 3\\cdot4 + 1$; at 4 bits with signed values, $-7 \\div 2$ truncates to $-3$ with remainder $-1$ (or floors to $-4$ with remainder $+1$), a convention worth checking in code.`,
      },
      {
        title: "Binary fractions and fixed-point notation",
        body: `Fixed point keeps the binary point in one agreed place, so hardware can reuse integer adders.

**Format $Q_{m.n}$.** $m$ integer bits and $n$ fractional bits, total $m + n$ bits, representing $V = \\text{integer} \\times 2^{-n}$. Resolution is $2^{-n}$; for a signed $Q_{m.n}$ stored in two's complement, the range is $[-2^{m-1}, 2^{m-1} - 2^{-n}]$.

Example $Q_{4.4}$ at 8 bits signed: resolution $2^{-4} = 0.0625$, range $[-8, 7.9375]$. To represent $3.3125$: compute $3.3125 \\times 16 = 53$, so the stored bits are $00110101_2$ and the value is $53/16$. Negative values use ordinary two's complement of the scaled integer: $-1.5 \\times 16 = -24$, bits $11101000$.

**Operations.**
- Addition/subtraction: only valid when both operands share the same $Q$ format. Overflow is checked as for integers.
- Multiplication: $Q_{m_1.n_1} \\times Q_{m_2.n_2}$ has $n_1 + n_2$ fractional bits, so the product must be shifted right by $n_2$ (or $n_1$) to return to the original format, with rounding.
- Division behaves the other way and needs a left shift.

**Choosing $n$:** more fractional bits means finer resolution but less range and more overflow risk; more integer bits means more range but coarser steps. This trade-off is exactly the one floating point automates.

> **Common traps.** Adding values with different $Q$ formats; forgetting the shift after multiplication; truncating instead of rounding (a bias); and assuming an unsigned format when the value is signed.

**Quick self-check.** In $Q_{1.7}$ (8-bit signed), resolution $1/128 \\approx 0.0078$, range $[-1, 1 - 1/128]$. The value $0.75$ is stored as $0.75 \\times 128 = 96 = 01100000_2$.`,
      },
      {
        title: "IEEE 754 binary32 layout",
        body: `IEEE 754 binary32 packs a real number into 32 bits: 1 sign, 8 exponent, 23 fraction. The stored value is

- normal: $(-1)^{s} \\times 1.F \\times 2^{E-127}$,
- subnormal ($E = 0$): $(-1)^{s} \\times 0.F \\times 2^{-126}$,
- $E = 255$: $\\pm\\infty$ when $F = 0$, NaN otherwise.

\`\`\`widget
{"kind":"ieee"}
\`\`\`

**Try it.** Start at $13.25$, flip only the sign bit (value negates), then only the last fraction bit (value changes by one ULP), then a high exponent bit (the value explodes). The fields tell you why.

### Encoding by hand

For $13.25$: sign 0; $13.25 = 1101.01_2$; normalise $1.10101_2 \\times 2^{3}$; exponent field $3 + 127 = 130 = 10000010_2$; fraction $10101$ followed by 18 zeros. Bits: \`0 10000010 10101000000000000000000\` $= \\text{0x41540000}$.

### Decoding

Group into hex, split the fields, then evaluate: exponent field minus 127 is the power, and the fraction is a sum of halves, quarters, eighths, …

### Why the bias

Storing $E = e + 127$ makes the exponent field unsigned, so hardware can compare floats by comparing their bit patterns as integers. It also frees $E = 0$ for subnormals and zero and $E = 255$ for the specials.

> **Common traps.** The fraction is base-2 after the point (not decimal); the hidden leading 1 is present only for normal numbers; and $1.0 \\times 2^{0}$ is not stored with exponent field 0, but with field 127.

**Quick self-check.** $\\text{0x3F800000}$ is $1.0$: sign 0, exponent $01111111 = 127$, fraction 0. And $\\text{0x40400000}$ is $3.0$ (exponent 128, fraction 0.5).`,
      },
      {
        title: "Subnormals, special values and rounding",
        body: `The reserved exponent values and the finite mantissa make floating point a piecewise system.

**Subnormals** ($E = 0$, $F \\neq 0$) drop the hidden leading bit: value $0.F \\times 2^{-126}$. They fill the gap between zero and the smallest normal $2^{-126}$ with evenly spaced values of size $2^{-149}$. The smallest positive binary32 is $2^{-149} \\approx 1.4 \\times 10^{-45}$; the largest subnormal is $(1 - 2^{-23})2^{-126}$. Precision degrades as you approach zero: the number of significant bits equals the position of the leading 1 in $F$.

**Specials.** $+0$ and $-0$ (both compare equal, but $1/(+0) = +\\infty$ and $1/(-0) = -\\infty$); $\\pm\\infty$ from overflow or division by zero; NaN from $0/0$, $\\infty - \\infty$, $\\sqrt{-1}$, with the property NaN $\\neq$ NaN.

**Rounding.** The default is round to nearest, ties to even. The gap between neighbouring floats is the ULP: at exponent $e$ it is $2^{e-23}$ for binary32. Machine epsilon $2^{-23} \\approx 1.19 \\times 10^{-7}$ is the relative spacing near 1; the unit roundoff is half that, $2^{-24}$.

**Consequences.**
- $0.1 + 0.2 \\neq 0.3$ because 0.1, 0.2 and 0.3 are each rounded to nearby binary values.
- Addition is not associative: $(a + b) + c$ can differ from $a + (b + c)$ when rounding discards different bits.
- Catastrophic cancellation: subtracting nearly equal numbers destroys relative precision. $1.0000001 - 1$ keeps only the few correct digits of the difference.
- Integers above $2^{24}$ are not all representable in binary32: $2^{24} + 1 = 2^{24}$ after rounding (tie to even).

**binary64** (double) uses 1/11/52 with bias 1023, epsilon $2^{-52} \\approx 2.2 \\times 10^{-16}$.

> **Common traps.** Comparing floats with \`==\`; assuming $(a+b)+c = a+(b+c)$; assuming $x + 1 > x$ always; and treating subnormal results as exact.

**Quick self-check.** In binary32, $2^{24} + 1$ rounds to $16777216$, while $2^{24} + 2$ is exactly $16777218$.`,
      },
      {
        title: "Decimal codes, Gray code and error checking",
        body: `Not every bit pattern is a number in the usual sense; some encode decimal digits, reflected sequences or error checks.

**BCD (8421).** Each decimal digit becomes its own 4-bit binary group: $47 = 0100\\,0111$. Only 10 of the 16 patterns are valid. To add BCD, add nibble-wise and correct: if a nibble exceeds 9 (or produced a carry), add 6 to skip the six invalid patterns. Example $27 + 15$: $0010\\,0111 + 0001\\,0101 = 0011\\,1100$; the low nibble $1100 = 12 > 9$, so add $0110$: $0011\\,1100 + 0110 = 0100\\,0010 = 42$. ✓

**Excess-3.** BCD + 3, which makes the code self-complementing (the 9's complement is the bitwise complement) and gives $0000$ no valid digit: $47 = 0111\\,1010$.

**Gray code.** Consecutive values differ in exactly one bit: $G(n) = n \\oplus (n \\gg 1)$. For 0, 1, 2, 3: 000, 001, 011, 010. Used in Karnaugh maps, rotary encoders and asynchronous interfaces where a one-bit change avoids transient invalid patterns. It is *not* a weighted code.

**Parity and Hamming distance.** Append one bit to make the number of 1s even (or odd). This detects any odd number of flipped bits and corrects nothing. The Hamming distance between two codewords is the number of differing bits; a code with minimum distance $d$ detects $d - 1$ errors and corrects $\\lfloor (d-1)/2 \\rfloor$. A single parity bit gives $d = 2$: detect one error, correct none. Hamming(7,4) places parity bits at positions 1, 2, 4 and reaches $d = 3$, enough to correct one error; CRC codes generalise the idea with polynomials.

> **Common traps.** BCD is not binary: $0100\\,0111$ is 47, not the binary value 71. Gray code is not weighted, so it must be decoded by $n = G \\oplus (G \\gg 1) \\oplus \\dots$ (repeated XOR with shifts). Parity fails on two simultaneous errors.

**Quick self-check.** $\\text{Gray}(6)$: $6 = 110$, $6 \\gg 1 = 011$, XOR gives $101 = 5$. And $47$ in BCD is $0100\\,0111$, in excess-3 $0111\\,1010$.`,
      },
      {
        title: "Widths, sign extension and the range summary",
        body: `The same $w$ bits carry different ranges depending on the interpretation. With $w = 8$:

| encoding | range |
|---|---|
| unsigned | $0$ to $255$ |
| sign-magnitude | $-127$ to $127$ |
| one's complement | $-127$ to $127$ |
| two's complement | $-128$ to $127$ |

Each doubling of width doubles the unsigned range and roughly doubles the signed range: $w = 16$ gives $0$ to $65535$ unsigned and $-32768$ to $32767$ signed; $w = 32$ gives $-2^{31}$ to $2^{31}-1$; $w = 64$ gives about $\\pm 9.22 \\times 10^{18}$.

**Changing width.**
- *Widening* a two's complement number: sign-extend (copy the MSB). A $16$-bit register holding \`11111011\` is still $-5$ if you sign-extend the 8-bit \`11111011\`.
- *Widening* an unsigned number: zero-extend.
- *Narrowing*: keep the low $w$ bits. The value is then the old value modulo $2^{w}$, which may be a different number (or even a different sign).

**Why it matters in code.** In C, \`int\` arithmetic is signed and overflow is undefined behaviour (the compiler may assume it never happens); unsigned overflow is defined as modulo $2^{w}$ and wraps. Mixing signed and unsigned in one expression converts to unsigned, which is a classic source of bugs (\`if (i < vec.size())\` with signed \`i\`). Java defines signed overflow as wrapping, and Python has arbitrary precision, so widths appear only when you explicitly mask.

> **Common traps.** Zero-extending a negative value; reading a hex constant like \`0xFFFFFFFF\` as signed without deciding the width; and assuming a language detects overflow (most do not by default).

**Quick self-check.** \`0xFF\` is 255 unsigned and $-1$ signed at 8 bits; widening the signed $-1$ to 16 bits gives \`0xFFFF\` (still $-1$), while zero-extending gives \`0x00FF\` (255).`,
      },
    ],
    worked: [
      {
        title: "Binary to decimal, octal and hexadecimal",
        body: `Convert $101101.101_2$ to decimal, octal and hexadecimal.

**Decimal.** $101101_2 = 32 + 8 + 4 + 1 = 45$; $0.101_2 = \\frac12 + \\frac18 = 0.625$. Total $45.625$.

**Octal.** Group by threes from the binary point: $101\\,101.101 = 55.5_8 = 5\\cdot8 + 5 + \\frac58 = 45.625$.

**Hexadecimal.** Group by fours, padding the fraction: $0010\\,1101.1010 = 2D.A_{16} = 2\\cdot16 + 13 + \\frac{10}{16} = 45.625$.

All three agree, as they must: the grouping is just a relabelling of the same bits (3 bits per octal digit, 4 per hex digit).

**Reverse direction.** $45.625$ in binary: $45 = 101101$; $0.625 \\times 2 = 1.25$ (1), $0.25 \\times 2 = 0.5$ (0), $0.5 \\times 2 = 1.0$ (1) ⇒ $0.101$. Back to $101101.101_2$.

**Lesson.** Hex and octal are shorthand for binary, not separate number systems; decimal conversion is the only one that needs the repeated division/multiplication algorithm.`,
      },
      {
        title: "Encoding −37 three ways and decoding it",
        body: `Encode $-37$ at 8 bits three ways and decode.

**Magnitude:** $37 = 32 + 4 + 1 = 0010\\,0101_2$.

- **Sign-magnitude:** sign bit 1, magnitude $010\\,0101$ ⇒ $1010\\,0101$ (\`0xA5\`).
- **One's complement:** invert the 8-bit magnitude $0010\\,0101$ ⇒ $1101\\,1010$ (\`0xDA\`).
- **Two's complement:** add 1 to the one's complement ⇒ $1101\\,1011$ (\`0xDB\`).

**Decode $1101\\,1011$ as two's complement:** the sign bit is 1, so the value is $-128 + 64 + 16 + 8 + 2 + 1 = -37$. Alternatively flip and add 1: $\\overline{1101\\,1011} = 0010\\,0100$, plus 1 is $0010\\,0101 = 37$, negated.

**Range check.** At 8 bits two's complement covers $-128 \\dots 127$, so $-37$ fits comfortably. Sign-magnitude and one's complement cover only $-127 \\dots 127$: $-128$ has no representation in those, while two's complement stores it as $1000\\,0000$ (and its negation overflows).

**Lesson.** The three encodings share the positive numbers and the magnitude bits; they differ only in how negatives are formed, which is exactly what makes two's complement arithmetic work without special cases.`,
      },
      {
        title: "Carry versus overflow on the same adder",
        body: `Add $90 + 70$ and $200 + 100$ at 8 bits and compare the flags.

**$90 + 70$ (signed overflow, no carry).**
$90 = 0101\\,1010$, $70 = 0100\\,0110$. Sum bits: $1010\\,0000$.
Unsigned: $160$. Signed: $1010\\,0000 = -128 + 32 = -96$.
Carry out: 0 (since $160 < 256$). Overflow: 1, because both operands are positive but the result's sign bit is 1. The true sum $160$ is outside $[-128, 127]$.

**$200 + 100$ (carry, no signed overflow).**
$200 = 1100\\,1000$, $100 = 0110\\,0100$. Sum bits: $0010\\,1100$ with carry out 1.
Unsigned: $300 \\bmod 256 = 44$. Signed: $200$ reads as $-56$, and $-56 + 100 = 44$; the result is correct and in range. The carry out only says the *unsigned* sum exceeded 255.

**Rule.** Overflow $= C_{\\text{into sign}} \\oplus C_{\\text{out of sign}}$. For $90+70$: at the sign bit, $0 + 0 + 1 = 1$ with no carry out, so $1 \\oplus 0 = 1$. For $200+100$: the sign bits are 1 and 0, so the result can never overflow regardless of carries.

**Lesson.** Carry and overflow answer different questions. A carry out can occur with a perfectly valid signed sum, and a signed overflow can occur with no carry at all.`,
      },
      {
        title: "Encoding 13.25 and decoding 0xC0D00000",
        body: `Encode $13.25$ in IEEE 754 binary32 and decode \`0xC0D00000\`.

**Encoding $13.25$.**
1. Sign: positive, $s = 0$.
2. Binary: $13.25 = 1101.01_2$.
3. Normalise: $1.10101_2 \\times 2^{3}$, so the unbiased exponent is 3.
4. Exponent field: $3 + 127 = 130 = 1000\\,0010_2$.
5. Fraction: $10101$ then zeros to 23 bits.

Bits: \`0 10000010 10101000000000000000000\`, grouped as \`0100 0001 0101 0100 0000 0000 0000 0000\` = \`0x41540000\`.

**Decoding \`0xC0D00000\`.**
Hex to fields: \`1100 0000 1101 0000 ...\`, so sign $= 1$, exponent field $= 1000\\,0001 = 129$, fraction $= 1010\\,0000\\ldots$.
Unbiased exponent $129 - 127 = 2$; significand $1 + \\frac12 + \\frac18 = 1.625$.
Value: $-(1.625) \\times 2^{2} = -6.5$.

**Check.** $-6.5 = -110.1_2 = -1.101_2 \\times 2^{2}$: exponent field $129$, fraction $1010\\ldots$ ✓.

**Lesson.** Encoding and decoding are the same three-field split; the hidden leading 1 appears only in decoding (and only for normal numbers).`,
      },
      {
        title: "Four readings of 1011, and widening",
        body: `The bit string $1011$ means four different numbers depending on how it is read.

- **Unsigned:** $8 + 2 + 1 = 11$.
- **Sign-magnitude** (4 bits): sign 1, magnitude $011 = 3$ ⇒ $-3$.
- **One's complement:** invert $0100$ ⇒ magnitude 4 ⇒ $-4$.
- **Two's complement:** $-8 + 2 + 1 = -5$; check $\\overline{1011} + 1 = 0100 + 1 = 0101 = 5$, negated.

Same bits, four interpretations: this is why the width and the encoding must always be stated.

**Widening.** To store $1011$ in 8 bits:
- as unsigned 11: zero-extend ⇒ $0000\\,1011$;
- as two's complement $-5$: sign-extend ⇒ $1111\\,1011$, which is still $-5$ ($-128 + 64 + 32 + 16 + 8 + 2 + 1$).

Zero-extending the signed value would give 11, a silent bug.

**Narrowing.** Keep the low bits: $1111\\,1011$ truncated to 4 bits is $1011 = -5$ (value preserved here because it fits), but $0001\\,0100 = 20$ truncated to 4 bits is $0100 = 4$, a different value ($20 \\bmod 16$).

**Lesson.** A bit pattern is not a number until you specify width and encoding; extension preserves the value only when it matches the signedness.`,
      },
      {
        title: "Shift-add multiplication",
        body: `Compute $11 \\times 13 = 143$ by shift-add.

$11 = 1011_2$ (multiplicand), $13 = 1101_2$ (multiplier). For each 1 bit of the multiplier at position $i$, add the multiplicand shifted left by $i$:

| multiplier bit | position | partial product |
|---|---|---|
| 1 | 0 | $00001011$ (11) |
| 0 | 1 | $0$ |
| 1 | 2 | $00101100$ (44) |
| 1 | 3 | $01011000$ (88) |

Sum: $11 + 44 + 88 = 143 = 10001111_2$. Check with the weights: $128 + 8 + 4 + 2 + 1 = 143$ ✓.

**Hardware view.** A $2w$-bit accumulator, the multiplicand in the upper half of a $2w$-bit register, and the multiplier in the lower half. Each step tests the multiplier's LSB, conditionally adds, then shifts right. After $w$ steps the product occupies the full $2w$ bits. The exact product of two 8-bit numbers needs 16 bits, so truncating to 8 keeps only $143 \\bmod 256$ (here 143 still fits).

**Lesson.** Multiplication is a loop of test-add-shift; the width of the accumulator is the price of exactness.`,
      },
      {
        title: "Booth's algorithm on −3 × −5",
        body: `Multiply $-3 \\times -5 = 15$ with Booth's algorithm at 4 bits.

Registers: $M = 1101$ ($-3$), $A = 0000$, $Q = 1011$ ($-5$), $q_{-1} = 0$. Each step inspects $(Q_0, q_{-1})$, acts on $A$, then arithmetic-shifts the triple $(A, Q, q_{-1})$ right.

| step | $(Q_0, q_{-1})$ | action on A | A | Q | q₋₁ |
|---|---|---|---|---|---|
| 0 | — | initial | 0000 | 1011 | 0 |
| 1 | (1, 0) | $A = A - M = 0011$ | 0011 | 1011 | 0 |
| 1′ | | shift | 0001 | 1101 | 1 |
| 2 | (1, 1) | none | 0001 | 1101 | 1 |
| 2′ | | shift | 0000 | 1110 | 1 |
| 3 | (0, 1) | $A = A + M = 1101$ | 1101 | 1110 | 1 |
| 3′ | | shift | 1110 | 0111 | 0 |
| 4 | (1, 0) | $A = A - M = 0001$ | 0001 | 0111 | 0 |
| 4′ | | shift | 0000 | 1111 | 0 |

Final $AQ = 0000\\,1111_2 = 15$. ✓

**Check the signs.** Both operands are negative, so the product is positive: Booth handles this with no special case because the arithmetic shift preserves the sign and the recoding already encodes it.

**Lesson.** Booth recodes runs of 1s into one add and one subtract; the multiplier's bits drive the decisions while the accumulator holds the running product.`,
      },
      {
        title: "Restoring division of 7 by 3",
        body: `Divide $7$ by $3$ at 4 bits by restoring division.

$D = 0011$, dividend $Q = 0111$, remainder $R = 0000$. Each step shifts $R$ left with the next dividend bit and trials $R - D$:

| step | R after bring-down | R − D | quotient bit | R kept |
|---|---|---|---|---|
| 1 | 0000 | −3 | 0 | 0000 |
| 2 | 0001 | −2 | 0 | 0001 |
| 3 | 0011 | 0 | 1 | 0000 |
| 4 | 0001 | −2 | 0 | 0001 |

Quotient $0010 = 2$, remainder $0001 = 1$, and $7 = 2\\cdot3 + 1$ ✓.

**Why restore?** After a negative trial the algorithm throws the subtraction away, returning $R$ to its pre-trial value; that is one extra addition per zero quotient bit.

**Non-restoring** avoids it by leaving the negative remainder and compensating on the next step (add instead of subtract when $R < 0$). The quotient bits are then interpreted as 1 for a subtraction and 0 for an addition, with a final correction if the remainder ends negative. The saving is one operation per step, at the cost of a more intricate control.

**Lesson.** Division = repeated compare/subtract/shift; the two algorithms differ only in how they handle a failed trial.`,
      },
      {
        title: "The subnormal 2⁻¹³⁰ and lost precision",
        body: `Encode $2^{-130}$ in binary32 and measure the precision lost.

$2^{-130} = 2^{-126} \\times 2^{-4}$ lies below the smallest normal $2^{-126}$, so it is subnormal: exponent field 0, hidden bit 0, value $0.F \\times 2^{-126}$. We need $\\frac{F}{2^{23}} = 2^{-4}$, so $F = 2^{19} = 524288 = \\text{0x80000}$.

Bits: sign 0, exponent \`00000000\`, fraction \`0000 1000 0000 0000 0000 000\`, i.e. \`0x00080000\`.

**Precision.** The ULP down here is fixed at $2^{-149}$ (the spacing of subnormals), so at value $2^{-130}$ the relative spacing is $2^{-149}/2^{-130} = 2^{-19}$: only about 19 bits of relative precision, versus 24 for a normal number. As values approach $2^{-149} \\approx 1.4 \\times 10^{-45}$, precision degenerates to almost nothing.

**Why subnormals exist.** Without them there would be a gap between zero and $2^{-126}$; gradual underflow lets the exponent run out while the value fades smoothly, at the cost of precision.

**Check.** Decode \`0x00080000\`: fraction $2^{19}/2^{23} = 2^{-4}$, times $2^{-126}$ gives $2^{-130}$ ✓.

**Lesson.** The exponent field being zero changes the formula: no hidden 1, exponent fixed at $-126$, and fewer significant bits the smaller the value.`,
      },
      {
        title: "BCD, excess-3, Gray code and a BCD addition",
        body: `Encode 47 in three codes and add two BCD numbers.

**BCD.** Each decimal digit in 4 bits: $47 = 0100\\,0111$ (4 then 7).

**Excess-3.** Add 3 to each digit: $4+3 = 7 = 0111$, $7+3 = 10 = 1010$ ⇒ $0111\\,1010$.

**Gray code.** $47 \\oplus (47 \\gg 1)$: $47 = 101111$, $47 \\gg 1 = 010111$, XOR $= 111000 = 56$. Consecutive values differ in exactly one bit (46 would be $111001$).

**BCD addition $27 + 15$.**
$0010\\,0111 + 0001\\,0101 = 0011\\,1100$.
The low nibble is $1100 = 12 > 9$, so add $0110$: $1100 + 0110 = 1\\,0010$: low nibble 2 with a carry, high nibble $0011 + 1 = 0100$.
Result: $0100\\,0010 = 42$ ✓.

**Why the six correction.** A nibble holds 16 patterns but a decimal digit uses only 10, so the six patterns 1010–1111 must be skipped by adding 6 whenever the sum exceeds 9.

**Lesson.** BCD is decimal in binary clothing; it is not the binary value of the digits, and its arithmetic needs a correction that plain binary does not.`,
      },
      {
        title: "One's complement subtraction with end-around carry",
        body: `Subtract with one's complement at 4 bits.

**$5 - 3$.** $5 = 0101$, $3 = 0011$, so $-3 = 1100$.
$0101 + 1100 = 1\\,0001$: carry out 1, so add it back (end-around): $0001 + 1 = 0010 = 2$ ✓.

**$3 - 5$.** $3 = 0011$, $-5 = 1010$.
$0011 + 1010 = 1101$: no carry, so no end-around. The result is negative: invert to get the magnitude, $\\overline{1101} = 0010 = 2$, so the value is $-2$ ✓.

**$3 - 3$.** $0011 + 1100 = 1111 = -0$, the negative zero. Mathematically 0, but a second pattern for it: one reason one's complement is awkward for comparisons.

**Rule.** Add the complement. If the carry out is 1, add it back and the result is positive. If the carry out is 0, the result is negative and its true magnitude is the complement of the stored bits.

**Lesson.** The end-around carry is the modular arithmetic of $2^w - 1$ in disguise; two's complement instead works modulo $2^w$ and needs no correction or double zero.`,
      },
      {
        title: "Signed Q4.4 fixed point, end to end",
        body: `Work in signed $Q_{4.4}$ at 8 bits: 4 integer bits and 4 fractional bits, two's complement.

**Range and resolution.** Resolution $2^{-4} = 0.0625$; the signed range is $[-8, 8 - 0.0625] = [-8, 7.9375]$.

**Encode $3.3125$.** Scale: $3.3125 \\times 16 = 53$, and $53 = 0011\\,0101_2$. Decode: $53/16 = 3.3125$ ✓.

**Encode $-1.5$.** $-1.5 \\times 16 = -24$; at 8 bits, $-24 = 1110\\,1000_2$. Decode: $1110\\,1000 = -128 + 64 + 32 + 8 = -24$, divided by 16 gives $-1.5$ ✓.

**Multiply $1.5 \\times 2.0$.** Stored as $24$ and $32$; the raw integer product is $768$. The product of $Q_{4.4}$ by $Q_{4.4}$ is $Q_{8.8}$, so $768/256 = 3.0$ ✓. To return to $Q_{4.4}$, shift right by 4: $768 \\gg 4 = 48 = 3.0 \\times 16$.

**Rounding.** $0.1 \\times 16 = 1.6$ rounds to 2, storing $0.125$ with an error $0.025$, at most half a resolution $0.03125$.

**Lesson.** Fixed point is integer arithmetic plus a bookkeeping convention: the same adder works, but you must track the scale through every operation.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). The hexadecimal number 0x2A equals

(A) 32
(B) 42
(C) 44
(D) 52`,
        answer: `The correct choice is **(B): 42**.

0x2A = 2·16 + 10 = 32 + 10 = 42.

(A) treats A as 0; (C) treats A as 12? 2·16+12 = 44; (D) confuses the digits. Trap: hex digits A-F are 10-15.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). The range of values representable in 8-bit two's complement is

(A) −127 to 127
(B) −128 to 127
(C) 0 to 255
(D) −128 to 128`,
        answer: `The correct choice is **(B): −128 to 127**.

The $2^8 = 256$ patterns split as 128 negative values (10000000 to 11111111, i.e. −128 to −1), one zero, and 127 positive values.

(A) is the sign-magnitude/one's-complement range, (C) is unsigned, (D) would need 257 values. Trap: the range is asymmetric because there is no negative zero.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Read the 8-bit pattern 0xFF as a signed two's complement integer.

(A) 255
(B) −1
(C) −0
(D) −127`,
        answer: `The correct choice is **(B): −1**.

0xFF = 1111 1111. Sign bit 1, so decode: −128 + 64 + 32 + 16 + 8 + 4 + 2 + 1 = −1. Or negate: NOT gives 00000000, plus 1 is 00000001, negated is −1.

(A) is the unsigned reading; (C) is the one's-complement reading; (D) is sign-magnitude (1 1111111). Trap: the same bits, four interpretations.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which 8-bit signed two's complement addition overflows?

(A) 90 + 70
(B) −56 + 100
(C) 50 + 30
(D) −40 − 3`,
        answer: `The correct choice is **(A): 90 + 70**.

90 + 70 = 160 > 127, and both operands are positive while the bit result is negative: overflow. Bits: 01011010 + 01000110 = 10100000 = −96 signed.

(B) −56 + 100 = 44 (no overflow; mixed signs), (C) 80 (fits), (D) −43 (fits). Trap: (B) has a carry out? 11001000 + 01100100 = 100101100: carry out 1, yet no signed overflow. Carry and overflow differ.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). The binary32 pattern 0x3F800000 represents

(A) 0.0
(B) 1.0
(C) 2.0
(D) 255.0`,
        answer: `The correct choice is **(B): 1.0**.

0x3F800000 = 0 01111111 000…0: sign 0, exponent field 127 → 2^0, fraction 0 → significand 1.0. Value 1.0.

(A) is 0x00000000; (C) is 0x40000000; (D) confuses the exponent field with a value. Trap: exponent field 127, not 0, is the exponent zero.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). In IEEE 754 binary32, a value with exponent field 0 and nonzero fraction is

(A) zero
(B) a normal number with exponent −127
(C) a subnormal number with value 0.F × 2^−126
(D) infinity`,
        answer: `The correct choice is **(C)**.

Exponent field 0 is reserved: fraction 0 is zero, and fraction nonzero is subnormal, with no hidden leading 1 and fixed exponent −126.

(A) needs fraction 0; (B) is the naive bias arithmetic that the standard deliberately overrides; (D) is exponent field 255 with fraction 0. Trap: the formula changes at the reserved exponents.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). At 4 bits, add 5 + (−3) in one's complement, including the end-around carry.

(A) 0010, i.e. 2
(B) 0011, i.e. 3
(C) 0001, i.e. 1
(D) 1111, i.e. −0`,
        answer: `The correct choice is **(A): 0010 (2)**.

5 = 0101 and −3 = 1100 (invert 0011). Sum: 0101 + 1100 = 1 0001. Carry out 1, so add it back: 0001 + 1 = 0010 = 2. ✓

(D) is what you get from 3 + (−3) = 1111 with no carry: the negative zero, numerically 0 but a second pattern. (B) forgets the end-around carry; (C) forgets it and misreads. Trap: in one's complement a carry out must be folded back into the LSB.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Consecutive Gray-code words differ in exactly one bit. Which property follows?

(A) Gray code is a weighted binary code.
(B) A single-bit error in a Gray-coded position sensor cannot produce a wildly wrong reading on a transition.
(C) Gray code halves the number of bits needed.
(D) Gray code is another name for BCD.`,
        answer: `The correct choice is **(B)**.

Because only one bit changes between adjacent values, a sensor reading at the boundary can be off by at most one position (or ambiguous in that single bit), not by a large jump as with plain binary (where 0111 → 1000 flips four bits).

(A) is false: Gray is not weighted; decoding requires XOR-shift. (C) is false: same number of bits. (D) is false: BCD is per-digit. Trap: Gray code is about adjacency, not magnitude.
`,
      },
      {
        question: `GATE-style written question (2 marks).
(a) Convert 1101.011₂ to decimal and hexadecimal.
(b) Convert 0xB6 to binary and decimal.`,
        answer: `**(a)** Integer part 1101 = 13; fraction .011 = 1/4 + 1/8 = 0.375. So 13.375.
Hex: 1101 . 0110 (pad the fraction to 4 bits) = D.6 = 13 + 6/16 = 13.375 ✓.

**(b)** 0xB6 = 1011 0110. Decimal: 128 + 32 + 16 + 4 + 2 = 182 (or 11·16 + 6 = 182).

Trap: padding the fraction with zeros on the right (not the left) before grouping for hex.
`,
      },
      {
        question: `GATE-style written question (2 marks). Represent −25 at 8 bits in sign-magnitude, one's complement and two's complement. Give the range of each encoding and the hex of the two's complement form.`,
        answer: `25 = 0001 1001.
Sign-magnitude: 1001 1001 (0x99).
One's complement: 1110 0110 (0xE6).
Two's complement: 1110 0111 (0xE7).

Ranges at 8 bits: SM and 1s are −127..127; 2s is −128..127.

Decode check for 2s: 1110 0111 = −128 + 64 + 32 + 4 + 2 + 1 = −25 ✓.

Trap: only the two's complement form is the bit pattern of the integer mod 256 (231 = 0xE7); the others are separate encodings.
`,
      },
      {
        question: `GATE-style written question (2 marks). At 4 bits, compute (−5) + (−4) and 5 − 7 using two's complement. For each, give the bit result, the signed value, and the overflow flag.`,
        answer: `**(−5) + (−4).** −5 = 1011, −4 = 1100. Sum: 1011 + 1100 = 1 0111: result bits 0111 = 7, carry out 1. Signed expected −9, outside [−8, 7] → overflow 1 (both operands negative, result positive). The carried bit 1 in the fifth position is the correct sign of −9 = 1 0111 in 5 bits.

**5 − 7.** 5 = 0101, 7 = 0111, so −7 = 1001. 0101 + 1001 = 1110 = −2 ✓, carry out 0, no overflow (the expected −2 is in range). Note the "borrow" sense: since the final carry is 0, a borrow occurred in the unsigned reading.

Trap: in the first sum a carry out appears and the signed result is still wrong; in the second no carry appears and the result is right.
`,
      },
      {
        question: `GATE-style written question (2 marks). Multiply 6 × 7 using shift-add at 4 bits: list the partial products and the final product, and state how many bits the exact product needs.`,
        answer: `6 = 0110, 7 = 0111. Multiplier bits 0,1,2 are all 1, so the partial products are 0110 (6), 01100 (12), 011000 (24). Sum: 6 + 12 + 24 = 42 = 101010₂.

The exact product of two 4-bit numbers can need up to 8 bits (max 15·15 = 225), though 42 fits in 6. Keeping only the low 4 bits would give 1010 = 10, the wrong answer.

Trap: partial products are shifted, not just repeated; and the accumulator must be wide enough.
`,
      },
      {
        question: `GATE-style written question (2 marks). Use Booth's algorithm at 4 bits to compute 3 × (−4). Show the decisions and the final register contents.`,
        answer: `M = 0011 (3), Q = 1100 (−4), A = 0000, q₋₁ = 0. Pairs from the LSB:

| step | (Q₀, q₋₁) | action | A | Q | q₋₁ |
|---|---|---|---|---|---|
| 1 | (0,0) | none | 0000 | 1100 | 0 |
| 1′ | | shift | 0000 | 0110 | 0 |
| 2 | (0,0) | none | 0000 | 0110 | 0 |
| 2′ | | shift | 0000 | 0011 | 0 |
| 3 | (1,0) | A − M | 1101 | 0011 | 0 |
| 3′ | | shift | 1110 | 1001 | 1 |
| 4 | (1,1) | none | 1110 | 1001 | 1 |
| 4′ | | shift | 1111 | 0100 | 1 |

AQ = 1111 0100 = −12 ✓ (11110100₂ as 8-bit two's complement: −128+64+32+16+4 = −12).

Trap: the shift must be arithmetic (sign-filled), and q₋₁ remembers the bit shifted out of Q.
`,
      },
      {
        question: `GATE-style written question (2 marks). Divide 11 by 3 at 4 bits with restoring division: show the remainder after each step, the quotient bits, and verify the result.`,
        answer: `D = 0011, dividend 1011, R = 0000.

| step | bit | R after bring-down | R − D | q bit | R kept |
|---|---|---|---|---|---|
| 1 | 1 | 0001 | −2 | 0 | 0001 |
| 2 | 0 | 0010 | −1 | 0 | 0010 |
| 3 | 1 | 0101 | 2 | 1 | 0010 |
| 4 | 1 | 0101 | 2 | 1 | 0010 |

Quotient 0011 = 3, remainder 0010 = 2. Verify 11 = 3·3 + 2 ✓.

Trap: each step shifts the remainder left and brings down one dividend bit before the trial subtraction; after a failed trial the remainder must be restored, not kept.
`,
      },
      {
        question: `GATE-style written question (2 marks). Work in signed Q3.5 at 8 bits.
(a) Give the resolution and range.
(b) Encode 2.75 and −1.25.
(c) Encode 0.1 as closely as possible and state the rounding error.`,
        answer: `(a) Resolution 2⁻⁵ = 0.03125; range [−4, 4 − 0.03125] = [−4, 3.96875].

(b) 2.75·32 = 88 = 0101 1000. −1.25·32 = −40 = 1101 1000 (check: −128 + 64 + 16 + 8 = −40).

(c) 0.1·32 = 3.2, rounds to 3 → 0.09375. Error 0.1 − 0.09375 = 0.00625, below half a resolution 0.015625. The stored value is 0000 0011.

Trap: forgetting the scale in (b) (storing the decimal 2.75 directly is impossible in an integer register) and mixing up the number of fractional bits.
`,
      },
      {
        question: `GATE-style written question (2 marks). (a) Encode 0.15625 in binary32.
(b) Decode 0xC2C80000, giving sign, exponent, significand and value.`,
        answer: `(a) 0.15625 = 5/32 = 0.00101₂ = 1.01₂ × 2^−3. Sign 0; exponent field −3 + 127 = 124 = 01111100; fraction 0100…0. Bits: 0011 1110 0010 0000 … = 0x3E200000.

(b) 0xC2C80000 = 1100 0010 1100 1000 …: sign 1; exponent field 10000101 = 133 → 133 − 127 = 6; fraction 1001000… = 1/2 + 1/16 = 0.5625, significand 1.5625. Value −1.5625 × 64 = −100.

Trap: the fraction is a sum of negative powers of 2, and the second parameter in N(μ, σ²) has nothing to do here; exponent field 133 means 2⁶, not 2¹³³.
`,
      },
      {
        question: `GATE-style written question (2 marks). (a) Encode 2^−140 in binary32 and give the relative precision (ULP divided by value).
(b) In binary32, compute 2²⁴ + 1 and 2²⁴ + 3 exactly by hand, stating the rounding rule.`,
        answer: `(a) 2^−140 = F·2^−149 with F = 2⁹ = 512 = 0x200, so exponent field 0, fraction 0000 0000 0010 0000 … and bits 0x00000200. ULP/value = 2^−149/2^−140 = 2^−9, i.e. only 9 bits of relative precision.

(b) Just above 2²⁴ the ULP is 2. 2²⁴ + 1 is exactly halfway between 2²⁴ and 2²⁴ + 2; ties round to even, and 2²⁴ has an even last significand bit, so it rounds to 2²⁴. 2²⁴ + 3 is halfway between 2²⁴ + 2 (last bit 1, odd) and 2²⁴ + 4 (last bit 0, even), so it rounds to 2²⁴ + 4. Hence 2²⁴ + 1 == 2²⁴ in binary32 arithmetic.

Trap: "adding a positive number always increases it" fails in floating point, and the result depends on the tie rule.
`,
      },
      {
        question: `GATE-style written question (2 marks).
(a) Why is 0.1 + 0.2 different from 0.3 in binary64?
(b) Give binary32 values a, b, c with (a + b) + c ≠ a + (b + c).`,
        answer: `(a) A binary fraction represents exactly the numbers whose denominator is a power of 2. 0.1 = 1/10 has a denominator with a factor 5, so its binary expansion 0.000110011… repeats forever and must be rounded to the nearest binary64 value. 0.2 and 0.3 are rounded too, and the rounded sum of the first two differs from the rounded value of 0.3: in practice 0.1 + 0.2 = 0.30000000000000004. The discrepancy is a rounding artifact, not a bug in addition.

(b) Take a = 2²⁴, b = 1, c = −2²⁴ in binary32 (ULP is 2 just above 2²⁴). Then (a + b) + c: a + b rounds to 2²⁴ (tie to even), and adding c gives 0. But a + (b + c) = 2²⁴ + (1 − 2²⁴) = 2²⁴ + (−16777215) = 1 exactly. So 0 ≠ 1: floating-point addition is not associative.

Trap: "equal by algebra" does not survive rounding; reorder sums (e.g., sort small terms together) when precision matters.
`,
      },
    ],
    cheat: [
      `Positional value: (dₖ…d₀)ᵦ = Σdᵢbⁱ, digits 0 ≤ dᵢ < b. Hex groups 4 bits, octal 3, because 16 = 2⁴ and 8 = 2³.`,
      `Conversion: expand place values to go to decimal; repeated division (remainders bottom-up) for integer parts; repeated multiplication (integer parts top-down) for fractions. 0.1 decimal repeats forever in binary.`,
      `Unsigned w bits: 0 to 2ʷ − 1. Addition is mod 2ʷ; the carry out is the unsigned overflow flag.`,
      `Sign-magnitude: MSB is sign, rest is magnitude; range ±(2ʷ⁻¹ − 1); two zeros; negation flips only the sign bit.`,
      `One's complement: negatives are the bitwise NOT of the magnitude; range ±(2ʷ⁻¹ − 1); two zeros; add with end-around carry.`,
      `Two's complement: pattern = x mod 2ʷ; MSB weight −2ʷ⁻¹; range −2ʷ⁻¹ to 2ʷ⁻¹ − 1; negation = NOT + 1; unique zero; sign-extend to widen; negating the minimum overflows.`,
      `Same bits, different numbers: 1011 is 11 unsigned, −3 in sign-magnitude, −4 in one's complement, −5 in two's complement. Always state width and encoding.`,
      `Addition flags: C = carry out (unsigned). V = carry into sign XOR carry out of sign = same-sign operands with opposite-sign result. Subtraction a − b = a + ~b + 1, borrow = NOT carry.`,
      `Shifts: logical shifts fill with 0, arithmetic right shifts fill with the sign bit. Left shift is ×2 mod 2ʷ; arithmetic right shift is floor(x/2), which is not truncation toward 0 for negatives.`,
      `Multiplication: shift-add for unsigned (partial products, 2w-bit exact product). Booth recodes overlapping pairs: 01 → +M, 10 → −M, 00 and 11 → 0, then an arithmetic shift.`,
      `Division: restoring subtracts when possible and restores otherwise; non-restoring keeps the negative remainder and corrects at the end. Always a = qb + r with 0 ≤ r < b; division by zero is undefined.`,
      `Fixed point Qm.n: value = stored integer × 2⁻ⁿ; resolution 2⁻ⁿ; signed range [−2ᵐ⁻¹, 2ᵐ⁻¹ − 2⁻ⁿ]. Add only the same format; after multiplying, shift right by n; rounding error ≤ half a resolution.`,
      `IEEE 754 binary32: 1 sign, 8 exponent (bias 127), 23 fraction. Normal (−1)ˢ(1.F)2^{E−127}; subnormal E = 0 → (−1)ˢ(0.F)2⁻¹²⁶; E = 255 → ±∞ when F = 0, else NaN.`,
      `binary64: 1 sign, 11 exponent (bias 1023), 52 fraction. Machine epsilon is 2⁻²³ for binary32 and 2⁻⁵² for binary64; the ULP at exponent e is 2^{e−23}.`,
      `Subnormals: spacing is fixed at 2⁻¹⁴⁹; the smallest positive binary32 is 2⁻¹⁴⁹ ≈ 1.4 × 10⁻⁴⁵; the largest subnormal is (1 − 2⁻²³)2⁻¹²⁶. Precision shrinks as the value approaches zero.`,
      `Rounding: nearest, ties to even by default. 0.1, 0.2 and 0.3 are not exact, so 0.1 + 0.2 ≠ 0.3; addition is not associative; subtracting near-equal numbers loses precision (catastrophic cancellation); never compare floats with ==.`,
      `BCD: 4 bits per decimal digit; patterns 1010–1111 are invalid; add with a +6 correction whenever a nibble exceeds 9. Excess-3 is BCD + 3, which is self-complementing.`,
      `Gray code: consecutive words differ in exactly one bit; g = n XOR (n >> 1); decode by repeatedly XORing shifted copies; it is not a weighted code.`,
      `Error detection: parity catches an odd number of bit errors; a code with Hamming distance d detects d − 1 errors and corrects floor((d − 1)/2).`,
      `Ranges: 8-bit unsigned 0…255, SM/1s −127…127, 2s −128…127; 16-bit 2s −32768…32767; 32-bit unsigned 0…4294967295, 2s −2147483648…2147483647.`,
      `Trap list: carry ≠ overflow; zero-extension ≠ sign-extension; truncation changes the value; BCD ≠ binary; the subnormal exponent is −126, not −127; negating the minimum overflows; signed overflow is undefined behaviour in C but wraps in Java.`,
    ],
    recap: `Number representation is a contract: a fixed number of bits plus an agreed encoding. Positional notation is the universal rule (sum of digit times a power of the base), and binary, octal and hexadecimal are the same rule at different bases, with hex and octal existing purely as compact groupings of bits.

Signed encodings trade convenience for quirks. Sign-magnitude is intuitive but needs separate sign logic and has two zeros; one's complement fixes negation at a NOT but keeps the double zero and needs an end-around carry; two's complement wins because it is plain modular arithmetic: one zero, ordinary addition, negation as NOT + 1, and a range that is asymmetric by exactly one value. The most examined consequence is the separation of carry (unsigned) from overflow (signed), decided by the carries around the sign bit or by the same-sign/opposite-sign rule.

Arithmetic at fixed width is a set of shift-and-add or compare-and-subtract algorithms: shift-add and Booth for multiplication, restoring and non-restoring for division, each with its own width and correction bookkeeping. Fixed point keeps a binary point by convention, so scales must match before adding and must be shifted after multiplying.

Floating point automates the scale with three fields: sign, biased exponent and fraction. The bias allows integer comparison, the hidden leading bit buys precision, and the reserved exponents create subnormals (gradual underflow with shrinking precision), zeros, infinities and NaN. Rounding to nearest-even makes arithmetic non-associative and explains why 0.1 + 0.2 is not 0.3. Finally, decimal codes and Gray code show that bits often encode something other than a number, and the width-change rules (sign versus zero extension, truncation) decide whether a value survives a cast. The reliable exam habit: name the width and encoding, convert to two's complement, compute, then check the flags against the mathematical answer.`,
    code: {
      title: "Number systems and arithmetic as executable checks",
      language: "python",
      code: `"""Number systems and computer arithmetic, run as executable checks.

Pure standard library: base conversion, two's complement with overflow flags,
IEEE 754 binary32 via struct, BCD and Gray codes, Booth multiplication,
restoring division and fixed point.
"""
import struct
from fractions import Fraction


def to_base(n, base):
    digits = '0123456789ABCDEF'
    if n == 0:
        return '0'
    out = ''
    while n:
        out = digits[n % base] + out
        n //= base
    return out


def from_base(text, base):
    return int(text, base)


def twos(value, width):
    """Bit pattern of value at the given width."""
    return value & ((1 << width) - 1)


def from_twos(bits, width):
    return bits - (1 << width) if bits >= 1 << (width - 1) else bits


def add_signed(a, b, width):
    """Return (signed result, overflow)."""
    total = a + b
    lo, hi = -(1 << (width - 1)), (1 << (width - 1)) - 1
    return from_twos(twos(total, width), width), not (lo <= total <= hi)


def float32_bits(x):
    return struct.unpack('>I', struct.pack('>f', x))[0]


def bits_float32(bits):
    return struct.unpack('>f', struct.pack('>I', bits))[0]


def bcd(n):
    return ' '.join(format(int(d), '04b') for d in str(n))


def bcd_add(x, y):
    """Add two nonnegative integers in packed BCD, correcting each nibble."""
    total = 0
    shift = 0
    carry = 0
    while x or y or carry:
        digit = x % 10 + y % 10 + carry
        carry = 1 if digit > 9 else 0
        if carry:
            digit -= 10
        total += digit * (10 ** shift)
        x //= 10
        y //= 10
        shift += 1
    return total


def gray(n):
    return n ^ (n >> 1)


def gray_decode(g):
    n = g
    shift = 1
    while g >> shift:
        n ^= g >> shift
        shift += 1
    return n


def booth(m, q, width):
    """Booth multiplication of two signed width-bit integers."""
    mask = (1 << width) - 1
    a, qb, qm1, mb = 0, q & mask, 0, m & mask
    for _ in range(width):
        pair = (qb & 1, qm1)
        if pair == (1, 0):
            a = (a - mb) & mask
        elif pair == (0, 1):
            a = (a + mb) & mask
        qm1 = qb & 1
        qb = ((qb >> 1) | ((a & 1) << (width - 1))) & mask
        a = (from_twos(a, width) >> 1) & mask
    return from_twos((a << width) | qb, 2 * width)


def restoring_divide(dividend, divisor, width):
    """Unsigned division with the restoring algorithm; returns (quotient, remainder)."""
    r, q = 0, 0
    for i in range(width - 1, -1, -1):
        r = (r << 1) | ((dividend >> i) & 1)
        q <<= 1
        if r >= divisor:
            r -= divisor
            q |= 1
    return q, r


def q_encode(value, frac_bits):
    """Signed fixed point: scale and round to the nearest integer."""
    return round(Fraction(value) * (1 << frac_bits))


def q_decode(raw, frac_bits):
    return Fraction(raw, 1 << frac_bits)


# ---------------------------------------------------------------- checks

# Bases round-trip.
assert to_base(42, 2) == '101010' and to_base(42, 16) == '2A' and to_base(0, 8) == '0'
assert from_base('101101', 2) == 45 and from_base('2D', 16) == 45
assert from_base('55', 8) == 45

# Two's complement: encode, decode, negation.
assert twos(-37, 8) == 0xDB and from_twos(0xDB, 8) == -37
assert from_twos(twos(-1, 8), 8) == -1
assert (twos(-37, 8) ^ 0xFF) + 1 == twos(37, 8)

# Overflow: same-sign operands leaving the range.
assert add_signed(90, 70, 8) == (-96, True)
assert add_signed(-90, -70, 8) == (96, True)
assert add_signed(100, 20, 8) == (120, False)
assert add_signed(-56, 100, 8) == (44, False)

# IEEE 754 binary32.
assert float32_bits(13.25) == 0x41540000
assert bits_float32(0xC0D00000) == -6.5
assert float32_bits(1.0) == 0x3F800000
assert float32_bits(2.0 ** -130) == 0x00080000

# Rounding: 2^24 + 1 is a tie, rounded to even (2^24).
assert float(bits_float32(float32_bits(2.0 ** 24 + 1))) == 2.0 ** 24
assert float(bits_float32(float32_bits(2.0 ** 24 + 2))) == 2.0 ** 24 + 2
assert 0.1 + 0.2 != 0.3

# Codes.
assert bcd(47) == '0100 0111'
assert gray(47) == 56 and gray_decode(56) == 47
assert bcd_add(27, 15) == 42

# Arithmetic algorithms.
assert booth(-3, -5, 4) == 15
assert booth(3, -4, 4) == -12
assert booth(6, 7, 4) == 42
assert restoring_divide(11, 3, 4) == (3, 2)
assert restoring_divide(7, 3, 4) == (2, 1)

# Fixed point Q4.4.
assert q_encode(3.3125, 4) == 53 and q_decode(53, 4) == Fraction(53, 16)
assert q_decode(q_encode(-1.5, 4), 4) == Fraction(-3, 2)

print('bases: 42 =', to_base(42, 2), '=', to_base(42, 8), '=', to_base(42, 16), '=', to_base(42, 10))
print('-37 at 8 bits: 0x%02X, decoded' % twos(-37, 8), from_twos(twos(-37, 8), 8))
print('90 + 70 at 8 bits:', add_signed(90, 70, 8), '| -56 + 100:', add_signed(-56, 100, 8))
print('13.25 as binary32: 0x%08X | 0xC0D00000 =' % float32_bits(13.25), bits_float32(0xC0D00000))
print('2^-130 as binary32: 0x%08X' % float32_bits(2.0 ** -130))
print('BCD 47 =', bcd(47), '| Gray 47 =', gray(47), '| BCD 27 + 15 =', bcd_add(27, 15))
print('Booth -3 x -5 =', booth(-3, -5, 4), '| 3 x -4 =', booth(3, -4, 4))
print('restoring 11 / 3 =', restoring_divide(11, 3, 4))
print('Q4.4: 3.3125 ->', q_encode(3.3125, 4), '->', q_decode(53, 4))
print('all number-system checks passed')
`,
      explanation: `This script implements the chapter's conversions and algorithms from scratch and checks them against each other: base round-trips, two's complement with overflow flags, IEEE-754 encoding and decoding through struct (including a subnormal and a tie-to-even rounding), BCD, Gray code, Booth multiplication, restoring division and Q4.4 fixed point. Each block asserts its identities, so running it is a quick way to catch a wrong width, bias or correction before the exam.`,
    },
    diagram: {
      title: "What does this bit pattern mean?",
      caption: "Fix the width and the encoding before computing; then pick the operation and check its flags or fields.",
      mermaid: `flowchart TD
S[You have a bit pattern] --> Q{Width and encoding stated?}
Q -->|No| Q1[Fix the width first, then the encoding]
Q -->|Yes| R{What is it for?}
R -->|Arithmetic| A[Two's complement]
R -->|Compare magnitudes| B[Sign-magnitude]
R -->|Legacy complement maths| C[One's complement]
R -->|Decimal display| D[BCD or excess-3]
R -->|Real number| E[IEEE 754]
A --> A1{Operation}
A1 -->|Add or subtract| A2[Check V and C separately]
A1 -->|Multiply| A3[Shift-add or Booth, keep 2w bits]
A1 -->|Divide| A4[Restoring or non-restoring]
E --> E1{Exponent field}
E1 -->|0| E2[Zero or subnormal: leading 0]
E1 -->|1 to 254| E3[Normal: hidden leading 1]
E1 -->|255| E4[Infinity or NaN]
D --> D1[Correct by 6 after each nibble]`,
    },
  },
  "gate-cs-digital-logic-boolean-algebra-logic-gates-minimisation": {
    intro: `Boolean algebra is the arithmetic of two values, 0 and 1, with three operations: AND (∧), OR (∨) and NOT (′). It is the mathematics that digital circuits implement, and it is unusually complete: a handful of axioms generate every identity, and every Boolean function can be written as a formula, drawn as gates, tabulated, or minimised on a map.

The subject matters for GATE CSE because it is the bridge between specification and hardware. A requirement becomes a truth table, the truth table becomes a minimal expression, and the expression becomes a gate network (often NAND-only). Each step has its own examinable skills: reading a specification, converting between canonical forms, applying algebraic laws without a false step, grouping a Karnaugh map correctly (including wrap-around and don't-cares), and counting gates. The same ideas return in combinational circuits, where adders, multiplexers and decoders are built from these primitives, and in hazards, where the algebra predicts glitches.

This chapter builds it in that order: the algebra and its laws, truth tables and canonical forms, gates and universal gates, practical building blocks, K-map minimisation for sum-of-products and product-of-sums, don't-cares, Quine–McCluskey, and finally multi-level design with NAND–NAND realisation and hazard analysis. The K-map is interactive: you can click cells and watch the minimal expression recompute.`,
    prereq: `This chapter assumes binary arithmetic and basic logic from earlier in the book. Use the table as a quick diagnostic; each row includes the exact repair.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Binary numbers | Convert 1011₂ to decimal and back | $1011_2 = 8 + 2 + 1 = 11$ |
| Truth values | Read "if A then B" and its negation | $\\neg(A \\to B) = A \\land \\neg B$ |
| Set notation | Relate $\\cup, \\cap, ^{c}$ to OR, AND, NOT | Union is OR, intersection is AND, complement is NOT |
| Powers | Compute $2^{2^{n}}$ for $n = 2, 3$ | $2^{2} = 4$, $2^{2^{2}} = 16$, $2^{2^{3}} = 256$ |
| Exponents and indices | Number rows of a truth table from 0 | $n$ variables give $2^{n}$ rows, numbered by binary value |
| Basic algebra | Substitute and simplify expressions | $x + x = 2x$ is arithmetic; $x + x = x$ is Boolean |
| Logical equivalence | Show two expressions have the same table | Compare every row, or prove with laws |
| Gate shapes | Recognise AND, OR, NOT, XOR | AND is flat-backed, OR is curved, NOT is a triangle with a bubble |

One warm-up using the chapter's own objects: a truth table you can fill in mentally before the algebra arrives.

| A | B | A ∧ B | A ∨ B | A ⊕ B |
|---|---|---|---|---|
| 0 | 0 | 0 | 0 | 0 |
| 0 | 1 | 0 | 1 | 1 |
| 1 | 0 | 0 | 1 | 1 |
| 1 | 1 | 1 | 1 | 0 |

Notice that XOR is 1 exactly when the inputs differ; that observation is already a one-line definition, and it will reappear as a K-map pattern.`,
    foundations: `Throughout, variables are Boolean (0 or 1), and expressions are built from ∧, ∨, ¬ (also written ·, +, ′) and ⊕ (XOR).

- **Literal:** a variable or its complement, e.g. $A$ or $A'$.
- **Product term (implicant):** an AND of literals, e.g. $A'BC$. **Sum term:** an OR of literals, e.g. $(A + B' + C)$.
- **SOP (sum of products):** an OR of product terms, e.g. $AB' + AC$. **POS:** an AND of sum terms.
- **Minterm $m_i$:** the product term that is 1 on exactly row $i$ of the truth table. **Maxterm $M_i$:** the sum term that is 0 on exactly row $i$.
- **Canonical forms:** $F = \\sum m_i$ over the rows where $F = 1$ (canonical SOP), and $F = \\prod M_i$ over the rows where $F = 0$ (canonical POS).
- **Don't-care:** an input combination whose output is irrelevant, written $×$ or $d$; it may be treated as 0 or 1 to make groups larger.
- **Prime implicant:** a product term covering only 1s (or don't-cares) that cannot be enlarged. **Essential:** covers at least one 1 no other prime implicant covers.
- **K-map:** a truth table arranged in Gray-code order so adjacent cells differ in exactly one variable; group sizes are powers of 2 and edges wrap.
- **Cost:** number of gates and/or literals; a two-level SOP costs one AND per product term, one OR, and inverters per complemented literal (or NAND–NAND).
- **Hazard:** a transient wrong output during an input change, caused by unequal path delays; a static-1 hazard appears when a K-map pair of adjacent 1s is covered by two groups that do not overlap.

Two conventions: $+$ means OR (not addition) and juxtaposition means AND, so $A + BC$ is $A \\lor (B \\land C)$; and $\\bar A$, $A'$ and $\\neg A$ are the same complement.`,
    concepts: [
      {
        title: "Boolean algebra: values, operations and axioms",
        body: `Boolean algebra works over $B = \\{0, 1\\}$ with three basic operations: AND ($A \\land B$, written $AB$ or $A \\cdot B$), OR ($A \\lor B$, written $A + B$) and NOT ($A'$, $\\bar A$ or $\\neg A$). XOR, $A \\oplus B$, is 1 exactly when the inputs differ, and XNOR is its complement. Precedence mirrors arithmetic: NOT binds tightest, then AND, then OR, so $A + BC$ means $A + (BC)$.

The algebra is defined by axioms:

- **Closure:** the operations return elements of $B$.
- **Commutativity:** $AB = BA$, $A + B = B + A$.
- **Associativity:** $(AB)C = A(BC)$, $(A + B) + C = A + (B + C)$.
- **Distributivity:** $A(B + C) = AB + AC$ and $A + BC = (A + B)(A + C)$.
- **Identity elements:** $A \\cdot 1 = A$, $A + 0 = A$.
- **Complement:** $AA' = 0$, $A + A' = 1$.
- **Distinct values:** $0 \\neq 1$.

Every axiom comes in a dual pair: swap AND with OR and 0 with 1, and the statement transforms into another true statement. This **principle of duality** halves the memorisation and is a favourite exam trick.

Two definitions are worth fixing early: the **order of operations** and the fact that $A + BC \\neq (A + B)C$ in general (take $A=1, B=0, C=0$: left is 1, right is 0). The distributive law that does hold is the second one above.

How many Boolean functions are there of $n$ variables? A function is an arbitrary assignment of an output to each of the $2^{n}$ input rows, and each output has 2 choices, so there are $2^{2^{n}}$ functions: 4 of one variable, 16 of two variables, 256 of three. This is why truth tables are small enough to be definitive for small $n$ and hopeless for large $n$.

**Quick self-check.** Verify the second distributive law by expanding: $(A + B)(A + C) = AA + AC + BA + BC = A + A(C + B) + BC = A(1 + C + B) + BC = A + BC$.`,
      },
      {
        title: "Identities and simplification laws",
        body: `From the axioms follow the identities that do all the work in simplification.

| Identity | Dual form |
|---|---|
| $A + 0 = A$ | $A \\cdot 1 = A$ |
| $A + 1 = 1$ | $A \\cdot 0 = 0$ |
| $A + A = A$ (idempotent) | $AA = A$ |
| $A + A' = 1$ | $AA' = 0$ |
| $(A')' = A$ (involution) | — |
| $A + AB = A$ (absorption) | $A(A + B) = A$ |
| $A + A'B = A + B$ | $A(A' + B) = AB$ |
| $(AB)' = A' + B'$ (De Morgan) | $(A + B)' = A'B'$ |
| $AB + A'C + BC = AB + A'C$ (consensus) | $(A+B)(A'+C)(B+C) = (A+B)(A'+C)$ |

The two most useful non-obvious laws are $A + A'B = A + B$ and consensus. Both are easy to over-apply in the wrong direction.

**Proving $A + A'B = A + B$:** $A + A'B = (A + A')(A + B)$ by the second distributive law, and $A + A' = 1$, so it equals $A + B$.

**Proving consensus:** $AB + A'C + BC = AB + A'C + BC(A + A') = AB + A'C + ABC + A'BC = AB(1 + C) + A'C(1 + B) = AB + A'C$.

**A simplification strategy.** Remove complements with De Morgan, factor common literals, apply absorption ($A + AB = A$) and the $A + A'B$ rule, and stop when no group of terms can absorb another. Verify with a truth table when unsure: two expressions are equal iff they agree on every row.

> **Common traps.** $A + BC = (A + B)(A + C)$ is valid, but $A + BC = (A + B)C$ is not. Also $A'B + AB' \\neq A + B$ (it is XOR): on the row $A=B=1$ the left side is 0 and the right side is 1. And $(A + B)' = A' + B'$ is wrong; De Morgan flips the operator.

**Quick self-check.** Simplify $A + AB + A'B$: absorption gives $A + A'B$, then $A + B$. Check the row $A=0,B=1$: original $0+0+1=1$, result 1. ✓`,
      },
      {
        title: "Truth tables and function representations",
        body: `A truth table lists every input combination and the output, so it is a complete specification: two expressions are equivalent exactly when their tables agree on every row. With $n$ variables there are $2^n$ rows, conventionally numbered from 0 in binary order (000, 001, 010, …).

Building a table is mechanical: one column per subexpression, then the final column. For $F = (A + B')(A' + C)$:

| A | B | C | A + B′ | A′ + C | F |
|---|---|---|---|---|---|
| 0 | 0 | 0 | 1 | 1 | 1 |
| 0 | 0 | 1 | 1 | 1 | 1 |
| 0 | 1 | 0 | 0 | 1 | 0 |
| 0 | 1 | 1 | 0 | 1 | 0 |
| 1 | 0 | 0 | 1 | 0 | 0 |
| 1 | 0 | 1 | 1 | 1 | 1 |
| 1 | 1 | 0 | 1 | 0 | 0 |
| 1 | 1 | 1 | 1 | 1 | 1 |

So $F$ is 1 on rows 0, 1, 5, 7.

Three vocabulary items: a **tautology** is 1 on every row (e.g. $A + A'$), a **contradiction** is 0 on every row (e.g. $AA'$), and a **satisfiable** expression is 1 on at least one row. Every expression is satisfiable, tautology or neither; deciding which is the Boolean version of the SAT problem.

Tables are definitive but they grow exponentially. A 10-variable function has 1024 rows, a 30-variable one a billion. This is exactly why algebra and K-maps exist: they manipulate the function without enumerating it. For small $n$, though, the table is the ground truth against which every simplification should be checked.

**Quick self-check.** Is $A + A'B$ equal to $A + B$? Compare on the row $A=0, B=1$: both 1. On $A=1,B=0$: both 1. All four rows agree, so yes, matching the algebraic proof.`,
      },
      {
        title: "Canonical SOP and POS: minterms and maxterms",
        body: `Every Boolean function has exactly two canonical (standard) forms, both read directly off its truth table.

**Minterms and maxterms.** For row $i$ of an $n$-variable table, the minterm $m_i$ is the product that is 1 only on that row (variable if the input is 1, complement if 0), and the maxterm $M_i$ is the sum that is 0 only on that row (the opposite convention). They are complements: $M_i = m_i'$.

Example for $A,B,C$ and row $i = 3$ ($011$): $m_3 = A'BC$, $M_3 = A + B' + C'$.

**Canonical SOP** is the OR of the minterms where the function is 1:
$F = \\sum m_i$ over those rows.
**Canonical POS** is the AND of the maxterms where the function is 0:
$F = \\prod M_i$ over those rows.

Example: $F = AB + C$. Compute the table or reason: $F=1$ when $C=1$ (rows 1,3,5,7) or when $AB=1$ (rows 6,7), so
$F = \\sum m(1,3,5,6,7) = \\prod M(0,2,4)$.

The two index lists are complementary: $\\Sigma m(S) = \\Pi M(\\{0,\\dots,2^n-1\\} \\setminus S)$. Both forms describe the same function; SOP is usually shorter when there are few 1s, POS when there are few 0s.

Canonical forms are unique up to ordering, which makes them ideal for comparing functions and for feeding a K-map (each minterm is one cell). Non-canonical forms are not unique: $AB + C$, $A'BC + AB'C + ABC' + ABC + C$ and many others are all the same function.

> **Common traps.** Mixing the conventions: the minterm uses the complement when the input is 0, the maxterm when the input is 1. And $\\sum m(1,2)$ is not $\\prod M(1,2)$; the index sets are complementary.

**Quick self-check.** XOR of two variables is $\\sum m(1,2) = A'B + AB'$ and $\\prod M(0,3) = (A + B)(A' + B')$. Multiply the POS out: $AA' + AB' + A'B + BB' = AB' + A'B$, the SOP. ✓`,
      },
      {
        title: "Logic gates and universal gates",
        body: `A logic gate is the hardware picture of an operator. The standard set: **AND** (flat back, $Y = AB$), **OR** (curved back, $Y = A + B$), **NOT** (triangle with a bubble, $Y = A'$), **NAND** (AND with a bubble, $Y = (AB)'$), **NOR** (OR with a bubble, $Y = (A + B)'$), **XOR** (OR with a double curve, $Y = A \\oplus B$) and **XNOR** ($Y = (A \\oplus B)'$).

Two facts organise everything:

1. **De Morgan turns bubbles into operators.** $A \\text{ NAND } B = (AB)' = A' + B'$ and $A \\text{ NOR } B = (A + B)' = A'B'$. A NAND is not "AND with the inputs inverted" in the sense of $A'B'$; that is NOR.
2. **NAND and NOR are universal:** any Boolean function can be built from either alone. NOT is NAND with tied inputs, $A' = A \\text{ NAND } A$; AND is a NAND followed by NOT, $AB = ((A \\text{ NAND } B) \\text{ NAND } (A \\text{ NAND } B))$; OR is NAND with both inputs inverted, $A + B = (A' \\text{ NAND } B')$. The NOR constructions are dual.

**XOR from NAND** (4 gates): $t_1 = A \\text{ NAND } B$, $t_2 = A \\text{ NAND } t_1$, $t_3 = B \\text{ NAND } t_1$, $Y = t_2 \\text{ NAND } t_3$. Verify by expanding: $Y = (A t_1)' \\text{ NAND } (B t_1)' = A t_1 + B t_1 = t_1(A + B) = (AB)'(A+B) = (A' + B')(A + B) = A'B + AB'$. ✓

Multi-input gates are associative for AND and OR; XOR is associative too. Fan-in limits (how many inputs a physical gate accepts) are why real circuits are often built from 2-input NANDs, and gate count is a standard exam metric.

> **Common traps.** Drawing NAND as AND with both inputs inverted (that is NOR after De Morgan), forgetting the output bubble, and assuming XOR is universal (it is not: XOR and AND cannot make OR without a constant 1).

**Quick self-check.** Build OR from three NANDs: $A' = A \\text{ NAND } A$, $B' = B \\text{ NAND } B$, then $A + B = A' \\text{ NAND } B'$.

\`\`\`widget
{"kind":"gates","circuit":"half"}
\`\`\`

**Try it.** Toggle A and B and watch Sum light up for exactly one input while Carry lights only when both are 1. Switch to "2:1 MUX" and then "XOR from NAND" to see the same 0/1 signals routed through different gates.`,
      },
      {
        title: "Combinational building blocks: adders, MUX and decoders",
        body: `Boolean algebra becomes useful when it builds circuits that compute.

**Half adder.** Two inputs $A, B$; sum $S = A \\oplus B$ (1 when exactly one input is 1) and carry $C = AB$ (both 1). Canonical: $S = \\sum m(1,2)$, $C = m(3)$.

**Full adder.** Adds $A, B$ and a carry-in $C_{\\text{in}}$:
$S = A \\oplus B \\oplus C_{\\text{in}} = \\sum m(1,2,4,7)$,
$C_{\\text{out}} = AB + AC_{\\text{in}} + BC_{\\text{in}} = \\sum m(3,5,6,7)$.
The carry is majority-of-three, and the sum is parity-of-three: 1 when an odd number of inputs are 1. Chaining full adders gives an $n$-bit ripple-carry adder, with the carry propagating one stage at a time.

**Multiplexer (MUX).** A selector chooses among data inputs. A 2:1 MUX has $Y = S'I_0 + SI_1$; a 4:1 MUX has two select bits and $Y = \\sum$ over the four minterms of the select variables, each multiplied by its data input. A MUX is universal for functions of the select variables: feed constants 0 or 1 (or a remaining variable) into the data inputs.

**Decoder.** An $n$-to-$2^{n}$ decoder activates exactly one output per input pattern, i.e. it generates all minterms of $n$ variables. With OR gates it realises any function in SOP form; with a MUX it selects one of those minterms.

> **Common traps.** Mixing the select-bit order of a MUX, and forgetting that a decoder's output is active-high or active-low depending on the device. For a full adder, $C_{\\text{out}}$ is majority, not XOR.

**Quick self-check.** Implement XOR with a 2:1 MUX: select $S = A$, data $I_0 = B$, $I_1 = B'$. Then $Y = A'B + A B'$, exactly XOR.`,
      },
      {
        title: "Karnaugh maps: layout and grouping",
        body: `A Karnaugh map is a truth table folded so that neighbouring cells differ in exactly one variable. Rows and columns follow Gray-code order (00, 01, 11, 10), not binary order, because that is what makes adjacency mean "one variable changes".

\`\`\`widget
{"kind":"kmaps"}
\`\`\`

**Try it.** Start on Σm(0,2,5,7) and click the preset groups: the cells 0,2 form one pair and 5,7 another. Then load "Wrap corners" on four variables: the four corner cells are one group of four because the map wraps left–right and top–bottom. Finally load "Don't cares" and toggle one × to 0 to see whether the cover changes.

### Grouping rules

- Groups are rectangles of 1, 2, 4, 8 or 16 cells, all containing 1s (don't-cares allowed).
- Edges wrap; corners are adjacent; on a 4-variable map the four corners form a valid group of 4.
- Every 1 must be in at least one group; groups may overlap.
- Use as few groups as possible, each as large as possible.
- Diagonals and L-shapes are not groups, and a group of 3 does not exist.

### Reading a group

For each variable, ask: does it stay fixed over the whole group? If yes, keep it (variable when fixed at 1, complement when fixed at 0); if it changes, drop it. A group of $2^{k}$ cells drops exactly $k$ variables.

Example: the group {0,2,5,7} splits into {0,2} (A=0, C=0, B varies ⇒ $A'C'$) and {5,7} (A=1, C=1 ⇒ $AC$), so $F = A'C' + AC$.

> **Common traps.** Grouping in binary column order (then the "adjacent" cells are not adjacent), missing wrap-around groups, making a group of three, and stopping before checking whether a 1 could join a larger group.

**Quick self-check.** On a 4-variable map, a group of 8 cells leaves only 1 variable; a group of 4 leaves 2 literals.`,
      },
      {
        title: "Don't-care conditions and POS minimisation",
        body: `Don't-care conditions come from input combinations that cannot occur or whose output does not matter: BCD digits 1010–1111, unused states of a counter, or a display whose output is ignored for invalid inputs. On a K-map they are written × and may be treated as 1 or 0, whichever helps.

**Rules for SOP.** Cover every 1. Never cover a 0. A × may be covered if it lets a group grow. Different valid choices give equally correct expressions on the specified rows; they may differ on the don't-care rows, which is allowed.

\`\`\`widget
{"kind":"kmaps"}
\`\`\`

**Try it.** Load "Don't cares" and compare with flipping one × to 0: the minimal expression either stays or gains literals.

**Example.** $F(A,B,C,D) = \\sum m(0,2,4,6,8) + d(10,11,12,13,14,15)$. The 1s are all even digits 0–8. Treating 10, 12, 14 as 1 lets the eight cells with $D = 0$ form one group, so $F = D'$: five minterms and three don't-cares collapse to a single literal. Without don't-cares the same 1s need several groups.

**POS minimisation.** Group the zeros instead (with × free as well), then read each group as a sum term: a variable fixed at 0 appears as itself, fixed at 1 as its complement, and changing variables are dropped. Multiply the sum terms.

Example: $F = \\sum m(0,1,2,5,7)$ has zeros at 3, 4, 6. Group {4,6} ($A=1$, $C=0$, $B$ varies) gives $(A' + C)$; the lone zero 3 gives $(A + B' + C')$. So
$F = (A' + C)(A + B' + C')$.
The SOP form needs three product terms (e.g. $A'C' + AC + A'B'$), so POS wins here: fewer terms and fewer literals.

> **Common traps.** Using a × to cover a 0 in SOP (illegal), forgetting that a don't-care can join several groups, and flipping the convention when reading zero groups: test the factor on one cell of its group, where it must evaluate to 0.

**Quick self-check.** Zeros {4,6} on three variables give $(A' + C)$: at cell 4 ($A=1, C=0$) it is $0 + 0 = 0$, and at cell 5 ($A=1,C=1$) it is 1. Correct.`,
      },
      {
        title: "Quine–McCluskey and prime implicants",
        body: `K-maps are fast for up to four variables and unreliable beyond five. **Quine–McCluskey (QM)** is the systematic alternative: it generates every prime implicant and then chooses a minimum cover, exactly what the K-map does by eye.

**Step 1: list minterms in binary, grouped by the number of 1s.** Terms differing by one bit always sit in adjacent groups (they differ by exactly one 1), so you only compare neighbours.

**Step 2: combine.** Two terms that differ in exactly one position combine into a term with that position replaced by − (a dash means "this literal dropped"). Mark both parents as used and repeat on the combined list. Terms never combined are **prime implicants**.

**Step 3: prime implicant chart.** Rows are prime implicants, columns are the original minterms, and an × marks coverage. A column with a single × makes that row **essential**: it must be in every cover. Remove the essential rows and the columns they cover.

**Step 4: remaining choices.** If every column is gone, done. Otherwise pick a minimum set of rows covering the rest; for small charts, try in order or use Petrick's method (multiply sums of rows per column and expand into a minimum-cost product).

QM guarantees a minimum two-level SOP and is easy to program, but the number of prime implicants can explode with $n$. K-maps are the same algorithm with human vision doing the merging, which is why exams use maps and CAD uses QM or its successors.

> **Common traps.** Forgetting don't-cares in the merge step (they may create implicants but never need covering), stopping at round 1, and assuming every prime implicant is necessary.

**Quick self-check.** For $F = \\sum m(0,1,2,3)$ (3 variables) the prime implicant is $A'$ (pattern 0--): the four cells form one group, dropping two variables.`,
      },
      {
        title: "Multi-level design, NAND realisation and hazards",
        body: `The minimal SOP is rarely the final circuit. Real designs are multi-level, restricted to certain gates, and must not glitch.

**NAND–NAND realisation.** An AND–OR two-level form becomes NAND–NAND directly: the first level NANDs each product, and the second NAND combines them, since $\\big((AB)'\\cdot(CD)'\\big)' = AB + CD$. Complements of literals are made with NAND inverters. So $AB + CD$ is three NANDs plus inverters as needed.

**Multi-level factoring.** $AB + AC = A(B + C)$: one fewer gate and one fewer literal, at the cost of an extra level of delay. Trade-offs are the norm: fewer gates versus shorter critical path versus higher fan-out.

**Hazards.** When an input changes and two paths carrying different delays reconverge, the output can glitch. A **static-1 hazard** is a momentary 0 when the output should stay 1: it happens exactly when two adjacent 1-cells are covered by different groups that do not share a group. Example: $F = AB + A'C$ changing $A$ from 1 to 0 with $B = C = 1$; the first term may fall before the second rises. The cure is the consensus term $BC$ (redundant algebraically), which bridges the transition. Static-0 hazards are the dual in POS; dynamic hazards (multiple glitches) appear in multi-level circuits.

**Detection and repair on a K-map:** look for adjacent 1s in different groups. Add a group covering them. Synchronous designs often just wait for the next clock instead.

> **Common traps.** Believing a minimal expression is always hazard-free (minimality actually *creates* hazards), and thinking adding any gate removes a glitch: only the bridging consensus term does it.

**Quick self-check.** $F = A'B + AC$ has a hazard when $A$ changes with $B = C = 1$; add $BC$ to get $F = A'B + AC + BC$.`,
      },
      {
        title: "Cost trade-offs and an exam trap checklist",
        body: `Two expressions that are logically equal can be wildly different circuits, so design always weighs several costs.

**Cost metrics.** Gate count, literal count, number of levels (delay), maximum fan-in, and the number of gates on the critical path. A two-level SOP has depth 3 (inverters, ANDs, OR); a factored form may have more levels but fewer gates.

**Example: parity (XOR chain).** For $n$ inputs, parity needs $n-1$ XOR gates in a chain. As a 2-level SOP it needs $2^{n-1}$ minterms, each with $n$ literals: for $n = 4$, 8 product terms versus 3 XORs. XOR is the classic case where an unusual gate pays for itself, and it is why parity is rarely built from AND/OR.

**Example: MUX-based design.** A $2^{n-1}$:1 MUX plus one inverter can implement any $n$-variable function (feed the remaining variable as data input). For small $n$ this beats a pile of gates and is a favourite exam construction.

**Choosing a canonical form.** SOP is natural when 1s are few, POS when 0s are few. Both are two-level; a factored multi-level form may be smaller but is not canonical.

**Exam trap checklist.**
- Precedence: $A + BC \\neq (A + B)C$.
- Minterm conventions: complement when the input is 0 for $m_i$, opposite for $M_i$.
- K-map order is Gray, not binary; wrap-around counts.
- NAND is $(AB)'$, not $A'B'$; bubbles flip the operator by De Morgan.
- MUX select order and decoder active-high/low.
- Don't-cares may be used in groups but never cover a 0 in SOP.
- A minimal expression may need a redundant consensus term to remove a hazard.
- $A + A'B = A + B$, but $A'B + AB' \\neq A + B$.

**Quick self-check.** Factoring $AB + AC + AD$ as $A(B + C + D)$: gates drop from 6 to 4 (one AND per term plus one OR becomes one AND plus one OR) and literals from 6 to 4, with one extra level.`,
      },
    ],
    worked: [
      {
        title: "Absorption and the X + X′Y rule",
        body: `Simplify $A + AB + A'B$ and justify every step.

1. $AB$ is absorbed by $A$: $A + AB = A(1 + B) = A$ (absorption, since $1 + B = 1$).
   So the expression becomes $A + A'B$.
2. Apply $X + X'Y = X + Y$ with $X = A$, $Y = B$: $A + A'B = A + B$.

Why step 2 works, without quoting the identity: $A + A'B = (A + A')(A + B)$ by the distributive law $X + YZ = (X + Y)(X + Z)$, and $A + A' = 1$, so the expression is $1 \\cdot (A + B) = A + B$.

**Verify by minterms.** $A$ covers $\\{2,3\\}$, $AB$ covers $\\{3\\}$, $A'B$ covers $\\{1\\}$: the union is $\\{1,2,3\\}$, exactly the minterms of $A + B$. ✓

**A false variant to avoid:** $A + AB' = A$ (not $A + B$), because $AB'$ is already inside $A$. The rule $X + X'Y$ needs the complemented variable to multiply the *other* term.

**Lesson.** Absorption removes terms contained in a larger one; the $X + X'Y$ rule removes a complement when the plain variable is present.`,
      },
      {
        title: "De Morgan versus duality",
        body: `Apply De Morgan and duality to $(A + B'C)'$.

**De Morgan, step by step.**
$(A + B'C)' = A' \\cdot (B'C)'$ (complement flips OR to AND),
$(B'C)' = (B')' + C' = B + C'$ (complement flips AND to OR, double negation).
So the result is $A'(B + C') = A'B + A'C'$.

**Check with a row.** Take $A = 0$, $B = 1$, $C = 0$: inside, $B'C = 0 \\cdot 0 = 0$, so $A + B'C = 0$ and the complement is 1. The result $A'(B + C') = 1 \\cdot (1 + 1) = 1$. ✓ Take $A = 1$: original inside is 1, complement 0; result $A'(\\dots) = 0$. ✓

**Duality.** The dual of an expression swaps AND with OR and 0 with 1, but leaves variables *uncomplemented*. The dual of $A + B'C$ is $A(B' + C)$. Compare with the complement $A'(B + C')$: different objects. The complement applies De Morgan (flipping literals too); the dual does not.

**Why it matters.** Every identity has a dual identity, so proving $A(B+C) = AB + AC$ also proves $A + BC = (A+B)(A+C)$. The principle works because the axioms come in dual pairs.

**Lesson.** De Morgan moves a complement inward by flipping the operator; duality transforms a whole valid identity into another without touching the literals.`,
      },
      {
        title: "Canonical forms of 3-input parity",
        body: `For the 3-input parity function $F = A \\oplus B \\oplus C$, build the truth table and both canonical forms.

| A | B | C | F |
|---|---|---|---|
| 0 | 0 | 0 | 0 |
| 0 | 0 | 1 | 1 |
| 0 | 1 | 0 | 1 |
| 0 | 1 | 1 | 0 |
| 1 | 0 | 0 | 1 |
| 1 | 0 | 1 | 0 |
| 1 | 1 | 0 | 0 |
| 1 | 1 | 1 | 1 |

$F = 1$ on rows 1, 2, 4, 7 and 0 on rows 0, 3, 5, 6.

**Canonical SOP:** $F = \\sum m(1,2,4,7) = A'B'C + A'BC' + AB'C' + ABC$.

**Canonical POS:** $F = \\prod M(0,3,5,6) = (A+B+C)(A+B'+C')(A'+B+C')(A'+B'+C)$.

Check one maxterm: row 3 is $A=0,B=1,C=1$, and $M_3 = A + B' + C'$ evaluates to $0 + 0 + 0 = 0$, as required (the product is 0 there).

Each form has 4 terms because the function is balanced (exactly half the rows are 1); parity is the worst case for two-level SOP, needing $2^{n-1}$ minterms. That is why parity is built with XOR gates instead.

**Lesson.** SOP lists the 1-rows, POS lists the 0-rows; both are complete and unique up to ordering.`,
      },
      {
        title: "K-map minimisation of Σm(0,2,5,7)",
        body: `Minimise $F = \\sum m(0,2,5,7)$ on a three-variable map.

\`\`\`widget
{"kind":"kmaps"}
\`\`\`

The cells 0 and 2 are adjacent (they differ only in $B$), so they form a pair: $A$ is fixed at 0 and $C$ at 0 ⇒ $A'C'$. The cells 5 and 7 are adjacent (differ in $B$): $A = 1$, $C = 1$ ⇒ $AC$. No larger group exists because 1, 3, 4, 6 are 0.

So $F = A'C' + AC$, which is XNOR of $A$ and $C$: the output is 1 when $A$ and $C$ agree.

**POS from the zeros.** Zeros at 1, 3, 4, 6. Group {1,3}: $A = 0$, $C = 1$ ⇒ factor $(A + C')$. Group {4,6}: $A = 1$, $C = 0$ ⇒ factor $(A' + C)$. So $F = (A + C')(A' + C)$, consistent with the SOP (multiply out: $AA' + AC + C'A' + C'C = AC + A'C'$). ✓

**Literal count.** SOP has 2 terms and 4 literals; POS has 2 terms and 4 literals. Here both levels are equally cheap, but the SOP version uses two 2-input ANDs and one OR, while POS uses two ORs and one AND.

**Lesson.** Pairing drops exactly one variable; the map makes both the cover and its dual visible at once.`,
      },
      {
        title: "Don't-cares that collapse to one literal",
        body: `Minimise $F(A,B,C,D) = \\sum m(0,2,4,6,8) + d(10,11,12,13,14,15)$.

\`\`\`widget
{"kind":"kmaps"}
\`\`\`

Without don't-cares, the 1s at 0, 2, 4, 6, 8 require several pairs: {0,2}, {4,6}, {0,8}, {2,?}. With the × cells treated as 1, the eight cells with $D = 0$ (0,2,4,6,8,10,12,14) form one group of 8. A group of 8 on a 4-variable map drops 3 variables, leaving $D'$:

$F = D'$.

**Legality check.** Every 1 lies in the group ✓. No 0 lies in it: the cells with $D = 0$ are exactly the even numbers 0–14, and among them only 0,2,4,6,8 are 1 while 10,12,14 are × (the remaining even numbers are the ones listed) ✓. The don't-cares 11,13,15 are unused, which is allowed.

**POS view.** Zeros are the odd numbers 1,3,5,7,9 (and × elsewhere). Grouping the zeros with × gives the single factor $(D')$: a zero group where $D$ is fixed at 1 contributes the complemented literal $D'$, so $F = (D')$ as well. Both canonical directions agree.

**Lesson.** Don't-cares can turn a many-term function into a single literal. The rule that keeps it honest: cover every 1, cover no 0, and use each × only when it helps.`,
      },
      {
        title: "SOP versus POS for the same function",
        body: `Minimise in both directions: $F = \\sum m(0,1,2,5,7)$ on three variables.

**SOP.** Ones at 0,1,2,5,7. Pairs: {0,1} ⇒ $A'B'$; {0,2} ⇒ $A'C'$; {5,7} ⇒ $AC$; {1,5} ⇒ $B'C$. There are no quads. A minimum cover: $A'C' + AC + A'B'$ (covers 0,2; 5,7; 0,1) or $A'C' + AC + B'C$. Both use 3 terms and 6 literals.

**POS.** Zeros at 3, 4, 6. Groups: {4,6} ⇒ $(A' + C)$ (A fixed 1, C fixed 0, B varies); 3 alone ⇒ $(A + B' + C')$. So
$F = (A' + C)(A + B' + C')$,
which is 2 sum terms and 5 literals: cheaper than the SOP here.

**Verify POS on a 1-row.** Row 5 ($A=1,B=0,C=1$): $(0 + 1)(1 + 1 + 0) = 1$ ✓. Row 3 (a zero): $(1 + 1)(0 + 0 + 0) = 0$ ✓.

**Lesson.** The choice between SOP and POS is a choice between grouping 1s and grouping 0s. Count literals for both before deciding; the smaller set of minterms does not always give the smaller expression.`,
      },
      {
        title: "NAND-only realisation of AB + CD",
        body: `Realise $F = AB + CD$ using only NAND gates.

A two-level AND–OR becomes NAND–NAND by pushing a double complement through De Morgan:
$AB + CD = \\big((AB)' \\cdot (CD)'\\big)'$.

Construction:
1. $t_1 = A \\text{ NAND } B = (AB)'$;
2. $t_2 = C \\text{ NAND } D = (CD)'$;
3. $F = t_1 \\text{ NAND } t_2 = \\big((AB)'(CD)'\\big)' = AB + CD$.

Total: 3 two-input NAND gates.

If the function arrived as $A'B + CD'$, first make the complemented literals: $A' = A \\text{ NAND } A$ and $D' = D \\text{ NAND } D$, then continue as above: 5 NANDs.

**Check a row.** $A=B=1, C=D=0$: $t_1 = 0$, $t_2 = 1$, $F = 0 \\text{ NAND } 1 = 1$; directly $AB + CD = 1 + 0 = 1$ ✓.

**Lesson.** NAND–NAND is AND–OR with bubbles absorbed: the first level produces inverted products, and the final NAND inverts their AND into an OR.`,
      },
      {
        title: "XOR from four NAND gates",
        body: `Build XOR from NAND gates and count them.

$A \\oplus B = A'B + AB'$. With NANDs:
1. $t_1 = A \\text{ NAND } B = (AB)'$;
2. $t_2 = A \\text{ NAND } t_1 = (A \\cdot (AB)')' = A' + AB = A' + B$;
3. $t_3 = B \\text{ NAND } t_1 = B' + A$;
4. $Y = t_2 \\text{ NAND } t_3 = \\big((A' + B)(B' + A)\\big)'$.

Expand the product: $(A' + B)(A + B') = A'A + A'B' + BA + BB' = A'B' + AB$. Its complement is $A'B + AB' = A \\oplus B$ ✓.

**Check rows.** $A = B = 1$: $t_1 = 0$, $t_2 = (1 \\cdot 0)' = 1$, $t_3 = 1$, $Y = (1\\cdot1)' = 0$ ✓. $A = 1, B = 0$: $t_1 = 1$, $t_2 = (1\\cdot1)' = 0$, $t_3 = (0\\cdot1)' = 1$, $Y = (0\\cdot1)' = 1$ ✓.

**Count.** 4 NAND gates, all 2-input. XNOR needs one more NAND (invert the output) or 5 gates. As SOP, XOR is 2 product terms plus inverters; the NAND version is usually smaller because each NAND does both a product and a complement.

**Lesson.** Universal gates can be cheaper than AND/OR because inversion is free in the bubble.

\`\`\`widget
{"kind":"gates","circuit":"nandxor"}
\`\`\`

**Try it.** Flip A and B in the NAND-only XOR and trace the intermediate wires t1, t2, t3: the output is 1 exactly when the inputs differ.`,
      },
      {
        title: "MUX-based XOR and a full adder",
        body: `Implement XOR with a 2:1 multiplexer, then build a full adder from two half adders.

**XOR with a MUX.** A 2:1 MUX computes $Y = S'I_0 + SI_1$. Choose $S = A$, $I_0 = B$, $I_1 = B'$:
$Y = A'B + A B' = A \\oplus B$. ✓
So one MUX and one inverter give XOR. Reading it differently: when $A = 0$ output $B$, when $A = 1$ output $B'$.

**Half adder.** $S = A \\oplus B$, $C = AB$: one XOR and one AND.

**Full adder from two half adders.**
- First HA on $A, B$: $S_1 = A \\oplus B$, $C_1 = AB$.
- Second HA on $S_1, C_{\\text{in}}$: $S = S_1 \\oplus C_{\\text{in}} = A \\oplus B \\oplus C_{\\text{in}}$, $C_2 = S_1 C_{\\text{in}}$.
- Final carry: $C_{\\text{out}} = C_1 + C_2 = AB + (A \\oplus B)C_{\\text{in}}$.

The last expression equals the majority $AB + AC_{\\text{in}} + BC_{\\text{in}}$: expanding $(A \\oplus B)C_{\\text{in}} = A'BC_{\\text{in}} + AB'C_{\\text{in}}$ and adding $AB$ gives $AB(1 + C_{\\text{in}}) + A'BC_{\\text{in}} + AB'C_{\\text{in}} = AB + AC_{\\text{in}} + BC_{\\text{in}}$ by consensus. ✓

**Gate count.** Two HAs (2 gates each) plus one OR: 5 gates, if XOR counts as one. Chaining $n$ full adders gives an $n$-bit ripple-carry adder, with delay proportional to the carry chain.

**Lesson.** Block reuse (HA inside FA) is the hardware version of algebraic factoring: same function, fewer distinct pieces.

\`\`\`widget
{"kind":"gates","circuit":"full"}
\`\`\`

**Try it.** Set A = B = Cin = 1: Sum is 1 (three ones, odd) and Cout is 1 (majority). Set A = B = 1, Cin = 0: Sum 0, Cout 1.`,
      },
      {
        title: "Quine–McCluskey on Σm(0,1,2,3,5)",
        body: `Run Quine–McCluskey on $F = \\sum m(0,1,2,3,5)$ (three variables).

**Group by number of 1s:**
- 0: 000 (m0)
- 1: 001 (m1), 010 (m2)
- 2: 011 (m3), 101 (m5)

**Round 1 combinations** (differ in one bit):
000 + 001 = 00−
000 + 010 = 0−0
001 + 011 = 0−1
001 + 101 = −01
010 + 011 = 01−

**Round 2:** 00− + 0−1 = 0−−; 00− + 01− = 0−−; 0−1 + 01− = 0−−. The term −01 has no partner.

**Prime implicants:** 0−− ($A'$) and −01 ($B'C$).

**Chart:**

| | m0 | m1 | m2 | m3 | m5 |
|---|---|---|---|---|---|
| 0−− | × | × | × | × | |
| −01 | | × | | | × |

$m_0$ appears only in $A'$, and $m_5$ only in $B'C$: both essential. They already cover every minterm, so
$F = A' + B'C$.
Petrick's method is not needed here; it would only matter if some column had no essential row.

**Check.** m5 = 101: $A' = 0$, $B'C = 1 \\cdot 1 = 1$ ⇒ 1 ✓. m2 = 010: $A' = 1$ ⇒ 1 ✓. m6 = 110 (a zero): $A' = 0$, $B'C = 0$ ⇒ 0 ✓.

**Lesson.** QM is the K-map executed mechanically: combine, collect primes, then cover with essentials first.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). How many distinct Boolean functions of 4 variables are there?

(A) 16
(B) 256
(C) 65536
(D) 4294967296`,
        answer: `The correct choice is **(C): 65536**.

A function assigns an output to each of the $2^{4} = 16$ input rows, and each assignment is independent with 2 choices, so there are $2^{16} = 65536$ functions.

(A) is the number of rows, (B) is $2^{8}$ for 3 variables, and (D) is $2^{32}$ for 5 variables. Trap: the exponent is the number of rows, not the number of variables.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which identity is TRUE?

(A) A + A′B = A + B
(B) A + AB = A + B
(C) (A + B)′ = A′ + B′
(D) A + BC = (A + B)C`,
        answer: `The correct choice is **(A)**.

$A + A'B = (A + A')(A + B) = A + B$.

(B) is false: $A + AB = A(1 + B) = A$. (C) is false: De Morgan gives $(A+B)' = A'B'$. (D) is false: try $A=1,B=0,C=0$: left 1, right 0.

Trap: (B) looks like (A) but has no complement; the complement is what lets the other variable escape.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which set of gates is NOT universal by itself?

(A) NAND
(B) NOR
(C) XOR together with AND
(D) {AND, OR, NOT}`,
        answer: `The correct choice is **(C)**: XOR and AND cannot express OR (or negation) without a constant 1.

NAND is universal ($A' = A \\uparrow A$, $AB = (A \\uparrow B) \\uparrow (A \\uparrow B)$), NOR is universal by duality, and {AND, OR, NOT} is the full standard set.

Trap: XOR alone is even weaker (linear functions only), and a set needs to be able to build NOT and one of AND/OR to be universal.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). On a 4-variable K-map, a group of 4 adjacent cells eliminates how many variables from the product term?

(A) 0
(B) 1
(C) 2
(D) 3`,
        answer: `The correct choice is **(C): 2**.

A group of $2^{k}$ cells drops $k$ variables. Here $2^{k} = 4$ gives $k = 2$, leaving $4 - 2 = 2$ literals.

(A) is a single cell (4 literals), (B) is a pair, (D) is a group of 8. Trap: the count is about the size of the group, not its shape.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). In a K-map minimisation of a sum-of-products, a don't-care cell may be

(A) grouped as if it were 1, even if no 1 in the group is specified
(B) used to cover a 0
(C) never used at all
(D) used only when it is the sole cell of a group`,
        answer: `The correct choice is **(A)**: a don't-care may be treated as 1 to enlarge a group that covers at least one specified 1 (and it is fine if it joins several such groups).

(B) is illegal: groups cannot contain a 0. (C) is too strict: using them is often the whole point. (D) is unnecessary: a × alone is never a reason to make a group.

Trap: don't-cares are optional helpers, never requirements: every 1 must be covered, no 0 may be.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). The canonical sum-of-products of $A \\oplus B$ is

(A) $\\sum m(0,3)$
(B) $\\sum m(1,2)$
(C) $\\sum m(0,1,2,3)$
(D) $AB$`,
        answer: `The correct choice is **(B): $\\sum m(1,2)$**.

XOR is 1 when the inputs differ: rows 01 (m1) and 10 (m2), so $A \\oplus B = A'B + AB'$.

(A) is XNOR (the complement), (C) is 1, (D) is AND. Trap: m1 and m2 are the differing rows; the equal rows are 0 and 3.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). $F = AB + A'C$ should not glitch when $A$ changes with $B = C = 1$. Which added term removes the static-1 hazard?

(A) $A'B$
(B) $BC$
(C) $AC$
(D) no term is needed`,
        answer: `The correct choice is **(B): $BC$**.

The two product terms take over from each other during the transition: $AB$ falls and $A'C$ rises, and with unequal delays both can be 0 for an instant. The consensus term $BC$ is 1 throughout (both $B$ and $C$ are 1) and bridges the gap: $AB + A'C + BC = AB + A'C$ algebraically, but the extra group removes the hazard.

(A) and (C) change the function or do not stay 1 during the transition. Trap: minimal expressions are exactly where hazards appear, since a redundant bridging term is what prevents them.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A 2:1 multiplexer has select $S$, data $I_0, I_1$, output $Y = S'I_0 + SI_1$. To realise $Y = A \\oplus B$ you set

(A) $S = A$, $I_0 = B$, $I_1 = B'$
(B) $S = B$, $I_0 = A$, $I_1 = A'$
(C) $S = A$, $I_0 = B'$, $I_1 = B$
(D) both (A) and (B)`,
        answer: `The correct choice is **(D): both (A) and (B)** work, since XOR is symmetric.

With (A): $Y = A'B + A B' = A \\oplus B$. With (B): $Y = B'A + BA' = A \\oplus B$, the same expression with the roles of A and B exchanged.

(C) gives XNOR: $A'B' + AB$. Trap: the MUX is universal for the remaining variable, and there can be more than one valid wiring.
`,
      },
      {
        question: `GATE-style written question (2 marks). Simplify $F = AB + A'B + AB'$ using Boolean laws, and verify the result with minterms.`,
        answer: `$AB + A'B = B(A + A') = B$, so $F = B + AB'$. Then $B + AB' = (B + A)(B + B') = A + B$ by $X + X'Y = X + Y$ (with $X = B$, $Y = A$).

Minterms: $AB$ covers {3}, $A'B$ covers {1}, $AB'$ covers {2}: union {1,2,3} = the minterms of $A + B$ (which excludes only 0). ✓

Trap: $AB + A'B$ is not $B$ plus something with a complement left over; cancel the pair first.
`,
      },
      {
        question: `GATE-style written question (2 marks). For $F = (A + B')(A' + C)$, give the truth table, then write $F$ as $\\sum m$ and as $\\prod M$.`,
        answer: `Evaluate the two factors per row:

| A B C | A + B' | A' + C | F |
|---|---|---|---|
| 000 | 1 | 1 | 1 |
| 001 | 1 | 1 | 1 |
| 010 | 0 | 1 | 0 |
| 011 | 0 | 1 | 0 |
| 100 | 1 | 0 | 0 |
| 101 | 1 | 1 | 1 |
| 110 | 1 | 0 | 0 |
| 111 | 1 | 1 | 1 |

So $F = \\sum m(0,1,5,7) = \\prod M(2,3,4,6)$.

Trap: the maxterm list is the complement of the minterm list, never the same indices.
`,
      },
      {
        question: `GATE-style written question (2 marks). Minimise $F(A,B,C,D) = \\sum m(0,1,2,3,5,7,8,10)$ with a K-map and give the number of literals.`,
        answer: `Groups: {0,2,8,10} (the corners) ⇒ $B'D'$; {1,3,5,7} ⇒ $A'D$; {0,1,2,3} ⇒ $A'B'$.

m8 and m10 are covered only by $B'D'$ (essential), m5 and m7 only by $A'D$ (essential). Together these two cover everything: 0,2,8,10 and 1,3,5,7. The group $A'B'$ is then redundant.

$F = B'D' + A'D$, with 4 literals. Check m3 = 0011: $B'D' = 1$? B=0,D=1 → D'=0 → first 0; $A'D = 1$ → 1 ✓. m8 = 1000: $B'D' = 1$, $A'D = 0$ → 1 ✓. m6 = 0110: 0 + 0 = 0 ✓.

Trap: do not include every large group; a cover needs all 1s, not all groups.
`,
      },
      {
        question: `GATE-style written question (2 marks). For $F = \\sum m(0,1,4,5,6,7)$, minimise as SOP and as POS, and say which is cheaper.`,
        answer: `SOP: {0,1,4,5} ⇒ $B'$; {4,5,6,7} ⇒ $A$. So $F = A + B'$ (2 terms, 2 literals).

POS: zeros are 2,3. Group {2,3}: $A = 0$, $B = 1$, $C$ varies ⇒ factor $(A + B')$. So $F = (A + B')$ (1 term, 2 literals).

The POS form is a single factor, so it is cheaper: one OR gate versus an OR plus an AND (or inverter). Both are the same function: $A + B'$ literally.

Trap: reading a zero group flips the literal convention; test the factor on a zero cell: at $A=0,B=1$ it must be 0. ✓
`,
      },
      {
        question: `GATE-style written question (2 marks). Realise $F = AB + A'C$ with NAND gates only and count them.`,
        answer: `$F = AB + A'C = \\big((AB)' \\cdot (A'C)'\\big)'$.

1. $A' = A \\text{ NAND } A$ (inverter);
2. $t_1 = A \\text{ NAND } B = (AB)'$;
3. $t_2 = A' \\text{ NAND } C = (A'C)'$;
4. $F = t_1 \\text{ NAND } t_2$.

Four NAND gates. If $A'$ is already available as an input, three.

Check $A=1,B=1,C=0$: $t_1 = 0$, $t_2 = (0 \\cdot 0)' = 1$, $F = 0 \\text{ NAND } 1 = 1$; directly $1 + 0 = 1$ ✓.

Trap: do not double-invert the final NAND; the second-level NAND is what turns the inverted products into the OR.
`,
      },
      {
        question: `GATE-style written question (2 marks). Design a full adder: give the truth table, minimal expressions for sum and carry-out, and a gate count using XOR gates.`,
        answer: `| A B Cin | Sum | Cout |
|---|---|---|
| 000 | 0 | 0 |
| 001 | 1 | 0 |
| 010 | 1 | 0 |
| 011 | 0 | 1 |
| 100 | 1 | 0 |
| 101 | 0 | 1 |
| 110 | 0 | 1 |
| 111 | 1 | 1 |

$Sum = A \\oplus B \\oplus C_{in}$ (1 when an odd number of inputs are 1), $\\sum m(1,2,4,7)$.
$C_{out} = AB + AC_{in} + BC_{in}$ (majority), $\\sum m(3,5,6,7)$; as a K-map it is three pairs: $AB$, $AC_{in}$, $BC_{in}$.

Gate count: two XORs for the sum, and $C_{out}$ from $AB + C_{in}(A \\oplus B)$: two ANDs, one XOR-reuse and one OR, so 5 gates total (2 XOR, 2 AND, 1 OR).

Verify row 110: Sum 0 (two 1s), Cout 1 (majority) ✓.

Trap: swapping sum and carry (the carry is majority, the sum parity) is the most common slip.
`,
      },
      {
        question: `GATE-style written question (2 marks). $F = A'B' + AC$ may glitch when $A$ changes with $B = 0$ and $C = 1$. Explain the hazard, find the bridging term, and verify it changes nothing algebraically.`,
        answer: `For $A$ changing while $B = 0, C = 1$: before the change ($A = 0$) $A'B' = 1$; after ($A = 1$) $AC = 1$. The two terms hand over, but with different gate delays both can be 0 momentarily, producing a 0 glitch on an output that should stay 1.

On the K-map, cells 1 (0001? using A,B,C: 001) and 5 (101) are adjacent and lie in different groups. The consensus of $A'B'$ and $AC$ (with $X = A$: $X'Y = A'B'$, $XZ = AC$) is $B'C$.

Add it: $F = A'B' + AC + B'C$. Algebraically the extra term is redundant: $A'B' + AC + B'C = A'B' + AC$ by the consensus theorem. During the transition $B'C = 1$ stays high, so the glitch disappears.

Trap: adding an arbitrary extra term (say $AB$) would change the function; only the consensus term is guaranteed redundant.
`,
      },
    ],
    cheat: [
      `Axioms: closure, commutativity, associativity, distributivity, identities 0 and 1, complements, 0 ≠ 1. Duality swaps AND with OR and 0 with 1, leaving literals alone.`,
      `Core laws: A + AB = A; A + A′B = A + B; A(A′ + B) = AB; AB + A′C + BC = AB + A′C (consensus); (AB)′ = A′ + B′; (A + B)′ = A′B′.`,
      `n variables: 2ⁿ rows, 2ⁿ minterms and maxterms, 2^(2ⁿ) distinct Boolean functions.`,
      `Canonical forms: SOP = Σm over the 1-rows, POS = ΠM over the 0-rows. The index lists are complementary and Mᵢ = mᵢ′.`,
      `Minterm convention: complement a variable that is 0. Maxterm convention: complement a variable that is 1.`,
      `Gates: AND (·), OR (+), NOT (′), NAND (↑), NOR (↓), XOR (⊕). Precedence: NOT binds tightest, then AND, then OR.`,
      `NAND and NOR are each universal: x′ = x NAND x; xy = (x NAND y) NAND (x NAND y); x + y = x′ NAND y′.`,
      `XOR is not universal, and {XOR, AND} cannot make OR without the constant 1.`,
      `K-map order is Gray (00, 01, 11, 10), so neighbours differ in one variable; edges wrap and the four corners of a 4-variable map are adjacent.`,
      `Valid K-map groups are rectangles of 1, 2, 4, 8 or 16 cells. A group of 2ᵏ cells drops k variables: keep variables fixed across the group (1 → variable, 0 → complement).`,
      `SOP cover: cover every 1, never cover a 0, use the largest groups and the fewest of them. Groups may overlap; diagonals, L-shapes and triples are invalid.`,
      `POS cover: group the zeros instead. A variable fixed at 0 enters the sum as itself, fixed at 1 as its complement; multiply the sum terms.`,
      `Don't-cares (×) may be treated as 1 for SOP or as 0 for POS to enlarge groups, but they never have to be covered. Never use one to cover a 0.`,
      `Prime implicant = a maximal group. Essential prime implicant = covers a 1 no other prime covers. Minimum cover = all essentials, then a minimum choice among the rest (Petrick's method if needed).`,
      `Half adder: Sum = A ⊕ B, Carry = AB. Full adder: Sum = A ⊕ B ⊕ Cᵢₙ, Cₒᵤₜ = AB + ACᵢₙ + BCᵢₙ = majority.`,
      `2:1 MUX: Y = S′I₀ + SI₁. 4:1 MUX: Y = S₁′S₀′I₀ + S₁′S₀I₁ + S₁S₀′I₂ + S₁S₀I₃. An n-to-2ⁿ decoder generates every minterm.`,
      `Any n-variable function fits a 2ⁿ⁻¹:1 MUX: select n − 1 variables and feed 0, 1, x or x′ into each data input.`,
      `Cost measures: literals, gates, levels (delay), fan-in. Factoring A(B + C) trades one extra level for fewer gates; parity needs n − 1 XORs while SOP needs 2ⁿ⁻¹ minterms.`,
      `Static-1 hazard: two adjacent 1s lie in different groups with no shared group. Fix by adding the consensus (bridging) group; static-0 is the POS dual; a clock can mask dynamic hazards.`,
      `Trap list: A + BC ≠ (A + B)C; (A + B)′ ≠ A′ + B′; A′B + AB′ ≠ A + B; NAND is (AB)′, not A′B′; watch MUX select order and minterm versus maxterm.`,
      `Design flow: specification → truth table → canonical form → K-map or QM → factored or NAND implementation → hazard and gate-count check.`,
    ],
    recap: `Boolean algebra is the arithmetic of 0 and 1, and its axioms generate every simplification you will ever do. Duality halves the memorisation: every identity comes with a partner obtained by swapping AND with OR and 0 with 1. The practical core is a short list of laws, of which absorption, the X + X′Y rule and consensus do most of the work; De Morgan is what lets you push complements to the literals.

Truth tables are the ground truth: two expressions are equal exactly when they agree on every row. Canonical SOP lists the 1-rows as minterms, canonical POS lists the 0-rows as maxterms, and the two index lists are complements. Gates give the same algebra a physical shape, and NAND and NOR are universal, so any formula can be built from one gate type.

Minimisation is the search for the largest groups. A K-map arranges the table in Gray order so adjacency means one variable changes; a valid group is a power-of-two rectangle, wrapping at the edges, and reading a group keeps fixed variables and drops changing ones. Don't-cares enlarge groups without ever being required. Quine–McCluskey mechanicalises the same search with prime implicants and a cover chart, which is what a program does.

Finally, minimal is not always best: factored forms trade levels for gates, parity prefers XOR chains, and minimal two-level expressions can glitch, which the consensus term repairs. The exam pattern is consistent: write the truth table or canonical form, group carefully, count literals, and check the result on one row of each kind.`,
    code: {
      title: "Boolean algebra and minimisation as executable checks",
      language: "python",
      code: `"""Boolean algebra and minimisation, run as executable checks.

Pure standard library: truth tables and canonical forms, Quine-McCluskey
prime implicants, NAND-only gate constructions, adders and a multiplexer.
"""
from itertools import product


def rows_of(fn, n):
    return [(bits, fn(*bits)) for bits in product([0, 1], repeat=n)]


def minterms_of(fn, n):
    return [i for i, (_, value) in enumerate(rows_of(fn, n)) if value]


def maxterms_of(fn, n):
    return [i for i, (_, value) in enumerate(rows_of(fn, n)) if not value]


def term_for(index, n, mode):
    """Minterm (mode 'm') or maxterm (mode 'M') for a row index."""
    bits = format(index, f'0{n}b')
    if mode == 'm':
        return ''.join(chr(65 + i) if bit == '1' else f"{chr(65 + i)}'" for i, bit in enumerate(bits))
    return ' + '.join(f"{chr(65 + i)}'" if bit == '1' else chr(65 + i) for i, bit in enumerate(bits))


def sop(fn, n):
    terms = [term_for(i, n, 'm') for i in minterms_of(fn, n)]
    return ' + '.join(terms) or '0'


def pos(fn, n):
    terms = [f"({term_for(i, n, 'M')})" for i in maxterms_of(fn, n)]
    return ''.join(terms) or '1'


def prime_implicants(minterms, dont_cares, n):
    """Quine-McCluskey: all prime implicants as patterns over n bits."""
    current = {format(m, f'0{n}b') for m in [*minterms, *dont_cares]}
    primes = set()
    while current:
        items = sorted(current)
        nxt, used = set(), set()
        for i, a in enumerate(items):
            for b in items[i + 1:]:
                diff = [k for k in range(n) if a[k] != b[k]]
                if len(diff) == 1:
                    k = diff[0]
                    nxt.add(a[:k] + '-' + a[k + 1:])
                    used.update((a, b))
        primes.update(current - used)
        current = nxt
    return sorted(primes)


def covers(pattern):
    out = [0]
    for k, ch in enumerate(pattern):
        bit = 1 << (len(pattern) - 1 - k)
        if ch == '-':
            out = [v for x in out for v in (x, x | bit)]
        elif ch == '1':
            out = [x | bit for x in out]
    return out


def minimum_cover(primes, needed):
    cov = {p: set(covers(p)) for p in primes}
    for size in range(1, len(primes) + 1):
        from itertools import combinations
        for combo in combinations(sorted(primes, key=lambda p: (-len(cov[p]), p)), size):
            covered = set().union(*(cov[p] for p in combo))
            if all(m in covered for m in needed):
                return list(combo)
    return []


def nand(a, b):
    return int(not (a and b))


def xor_nand(a, b):
    t1 = nand(a, b)
    t2 = nand(a, t1)
    t3 = nand(b, t1)
    return nand(t2, t3)


def half_adder(a, b):
    return xor_nand(a, b), a and b


def full_adder(a, b, cin):
    s1, c1 = half_adder(a, b)
    s, c2 = half_adder(s1, cin)
    return s, int(bool(c1) or bool(c2))


def mux2(select, i0, i1):
    return i1 if select else i0


# ---------------------------------------------------------------- checks

xor2 = lambda a, b: a ^ b
assert minterms_of(xor2, 2) == [1, 2]
assert maxterms_of(xor2, 2) == [0, 3]
assert sop(xor2, 2) == "A'B + AB'"
assert pos(xor2, 2) == "(A + B)(A' + B')"

parity3 = lambda a, b, c: a ^ b ^ c
assert minterms_of(parity3, 3) == [1, 2, 4, 7]

# QM on F = sum(0,1,2,3,5): prime implicants 0-- and -01, minimal cover both.
primes = prime_implicants([0, 1, 2, 3, 5], [], 3)
assert set(primes) == {'-01', '0--'}
cover = minimum_cover(primes, [0, 1, 2, 3, 5])
assert set(cover) == {'0--', '-01'}

# Don't-cares collapse sum(0,2,4,6,8)+d(10,11,12,13,14,15) to D'.
primes = prime_implicants([0, 2, 4, 6, 8], [10, 11, 12, 13, 14, 15], 4)
cover = minimum_cover(primes, [0, 2, 4, 6, 8])
assert cover == ['---0']

# NAND-only XOR agrees with XOR on every row.
for a, b in product([0, 1], repeat=2):
    assert xor_nand(a, b) == (a ^ b)

# Half and full adder match their definitions.
for a, b in product([0, 1], repeat=2):
    s, c = half_adder(a, b)
    assert s == (a ^ b) and c == (a and b)
for a, b, cin in product([0, 1], repeat=3):
    s, cout = full_adder(a, b, cin)
    assert s == (a ^ b ^ cin)
    assert cout == int(a + b + cin >= 2)

# MUX implements XOR with S = A, I0 = B, I1 = not B.
for a, b in product([0, 1], repeat=2):
    assert mux2(a, b, 1 - b) == (a ^ b)

# Consensus: AB + A'C + BC == AB + A'C on every row.
for a, b, c in product([0, 1], repeat=3):
    assert (a and b) or ((not a) and c) or (b and c) == ((a and b) or ((not a) and c))

print('XOR minterms:', minterms_of(xor2, 2), '| SOP:', sop(xor2, 2), '| POS:', pos(xor2, 2))
print('3-input parity minterms:', minterms_of(parity3, 3))
print('QM for sum(0,1,2,3,5): primes', prime_implicants([0, 1, 2, 3, 5], [], 3), 'cover', minimum_cover(prime_implicants([0, 1, 2, 3, 5], [], 3), [0, 1, 2, 3, 5]))
print("don't-care example cover:", minimum_cover(prime_implicants([0, 2, 4, 6, 8], [10, 11, 12, 13, 14, 15], 4), [0, 2, 4, 6, 8]))
print('XOR from 4 NANDs matches XOR on all rows')
print('full adder: sum = A xor B xor Cin, carry = majority, verified on all 8 rows')
print('MUX with S=A, I0=B, I1=B\\' implements XOR')
print('all Boolean-algebra checks passed')
`,
      explanation: `This script derives canonical SOP/POS from truth tables, runs Quine-McCluskey and an exact minimum cover (including a don't-care example that collapses to one literal), verifies the four-NAND XOR against real XOR on every row, checks half and full adders exhaustively, shows a 2:1 MUX implementing XOR, and confirms the consensus identity. Each block asserts its claim, so a wrong convention (minterm versus maxterm, NAND bubbles) fails loudly.`,
    },
    diagram: {
      title: "From specification to gate network",
      caption: "Each step is a different skill: translate, tabulate, minimise, realise, and check.",
      mermaid: `flowchart TD
S[Specification in words] --> T[Truth table]
T --> M{How many 1s?}
M -->|Few| SOP[Canonical SOP: sum of minterms]
M -->|Few 0s| POS[Canonical POS: product of maxterms]
SOP --> K[K-map or Quine-McCluskey]
POS --> K
K --> P[Prime implicants]
P --> E{Essential?}
E -->|Yes| C[Take it]
E -->|No| H[Choose a minimal cover]
C --> F[Minimal two-level expression]
H --> F
F --> D{Implementation}
D -->|Discrete gates| G[AND-OR-NOT]
D -->|Universal| N[NAND-NAND]
D -->|Cost| X[Factor for fewer gates]
G --> Z[Check hazards and gate count]
N --> Z
X --> Z`,
    },
  },
  "gate-cs-digital-logic-combinational-circuits-adders-mux-decoders-hazards": {
    intro: `A combinational circuit is a pure function in hardware: its outputs depend only on the inputs present right now, with no memory of the past. That purity is what makes the design methods of the previous chapters apply directly. You specify a Boolean function, minimise it, and implement it with gates or standard building blocks. The same contract also makes the analysis tractable: no state, no clocks, just inputs flowing through gates.

The practical subject, though, is larger than the algebra. Real combinational systems are assembled from medium-scale blocks, adders, multiplexers, decoders, encoders, comparators, ROMs and arrays, and the exam tests how those blocks compose as much as how gates combine. It also tests timing: gates have delays, the longest path sets the clock speed, and unequal path delays can produce momentary wrong outputs (hazards) even when the steady-state function is correct.

This chapter follows that structure. It starts with the no-memory contract and the adder family, from half adder to ripple-carry to carry-lookahead, then covers subtraction, comparison and overflow. Next come multiplexers (and Shannon expansion), decoders and encoders, and the programmable arrays ROM, PLA and PAL. The final third is about time: propagation and contamination delay, critical paths, static and dynamic hazards, and the consensus repair. Two interactive labs are included: a timing diagram where you can change gate delays and watch a glitch appear and disappear, and a function generator where you wire a 4:1 MUX or a 3:8 decoder to implement a target Boolean function; the rest of the chapter is carried by traces, tables and proofs.`,
    prereq: `This chapter assumes Boolean algebra and binary arithmetic from earlier in the book. Use the table as a five-minute diagnostic; each row includes the repair.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Boolean laws | Simplify $AC + A'B$ and apply De Morgan | $AC + A'B + BC = AC + A'B$ (consensus) |
| Canonical forms | Convert a truth table to $\\sum m$ and $\\prod M$ | Minterms for 1-rows, maxterms for 0-rows |
| K-maps | Group 1s, including wrap-around and don't-cares | A group of $2^k$ drops $k$ variables |
| Binary addition | Add 4-bit numbers and interpret the carry | $1011 + 0110 = 10001_2$ |
| Two's complement | Negate and detect signed overflow | Overflow iff same-sign addends give the opposite sign |
| MUX basics | Read $Y = S'I_0 + SI_1$ | Selector 0 chooses $I_0$, 1 chooses $I_1$ |
| Decoder basics | A 2-to-4 decoder generates $m_0, \\dots, m_3$ | Output $i$ is active exactly on input pattern $i$ |
| Timing | Delay is a propagation time, not a logic value | A gate's output settles after its delay |

One warm-up that is already the subject in miniature: the full adder's sum is parity and its carry is majority, so a 4-bit adder is really a carry chain with XORs hanging off it. Keep that picture in mind for the ripple versus lookahead comparison.`,
    foundations: `Throughout, $n$-bit vectors are written $A = A_{n-1}\\dots A_0$ (MSB first), $A_i$ is bit $i$, and $\\oplus$ is XOR.

- **Combinational:** outputs depend only on current inputs. **Sequential:** outputs may depend on past inputs (state, flip-flops), treated in the next chapter.
- **Adder:** $S = A \\oplus B \\oplus C_{in}$ (sum bit), $C_{out} = AB + AC_{in} + BC_{in}$ (carry). A **half adder** adds two bits; a **full adder** adds two bits plus a carry-in.
- **Ripple-carry adder:** chain $n$ full adders, carry out of stage $i$ into stage $i+1$. Delay grows linearly with $n$.
- **Carry-lookahead:** define **generate** $G_i = A_iB_i$ and **propagate** $P_i = A_i \\oplus B_i$; then carries are computed in a few levels instead of a chain.
- **Subtractor:** $A - B = A + \\overline{B} + 1$ in two's complement; the same adder with inverted $B$ and $C_{in} = 1$. **Overflow** for signed numbers iff the carries around the sign bit differ.
- **Comparator:** equality by XNOR of each bit pair ANDed; greater/less from the most significant differing bit.
- **MUX (multiplexer):** $2^{k}$ data inputs, $k$ select lines, one output. A $2:1$ MUX is $Y = S'I_0 + SI_1$; a $4:1$ MUX is $Y = S_1'S_0'I_0 + S_1'S_0I_1 + S_1S_0'I_2 + S_1S_0I_3$.
- **Decoder:** $n$ inputs, $2^{n}$ outputs, exactly one active. **Encoder:** the inverse; a **priority encoder** outputs the index of the highest-priority active input.
- **ROM:** fixed AND plane, programmable OR plane. **PLA:** both planes programmable. **PAL:** programmable AND, fixed OR.
- **Timing:** **propagation delay** $t_{pd}$ is the longest time until the output is stable; **contamination delay** $t_{cd}$ is the shortest time before an output may start changing. The **critical path** is the longest input-to-output path.
- **Hazard:** a transient wrong output during a transition. Static-1: output should stay 1 but dips to 0. Static-0: dual. Dynamic: multiple transitions. A **function hazard** cannot be fixed by adding gates (multiple inputs change); a **logic hazard** can (consensus).
- **Active-high/active-low:** a signal that is 1/0 when asserted; bubbles on a gate symbol mean inversion of that terminal.`,
    concepts: [
      {
        title: "Combinational logic: the no-memory contract",
        body: `A combinational circuit is a network of gates with no memory: given the input vector, the output vector is determined. The formal statement is that each output is a Boolean function of the inputs, $Y_j = f_j(X_0, \\dots, X_{n-1})$, and the network merely computes all functions simultaneously.

Two activities dominate practice.

**Analysis (given circuit → function).** Label every gate output with a fresh variable, write its expression from its inputs, and substitute forward until each primary output is expressed in the primary inputs. Then simplify or tabulate. For example, with $t = (A \\cdot B)'$ and $Y = (t \\cdot C)' = (AB)'' + C' = AB + C'$: the circuit implements $Y = AB + C'$. A truth table confirms it.

**Design (given function → circuit).** Specify (truth table or expression), minimise (algebra, K-map or Quine–McCluskey), choose an implementation (discrete gates, NAND-only, MUX, decoder, ROM/PLA), then verify both function and timing.

The no-memory contract is what separates this chapter from the next. Feedback is the usual violation: if an output is wired back into the input network, the circuit may hold a state (a latch) or oscillate (a ring of an odd number of inverters), and a truth table no longer describes it. Even without a clock, such asynchronous circuits are sequential.

> **Common trap.** A circuit with no flip-flop can still be sequential. Look for feedback, not just for clock symbols.

**Quick self-check.** Is $Y = (A \\oplus B) \\cdot (A + B)$ combinational? Yes: it is a pure expression, no feedback; simplify to $A \\oplus B$ (the product is redundant, since $A \\oplus B$ already implies exactly one input is 1, so $A + B = 1$ there).`,
      },
      {
        title: "Adders: half, full and ripple-carry",
        body: `Adding is the model problem for combinational design.

**Half adder.** Inputs $A, B$, outputs sum $S$ and carry $C$:

| A B | S | C |
|---|---|---|
| 00 | 0 | 0 |
| 01 | 1 | 0 |
| 10 | 1 | 0 |
| 11 | 0 | 1 |

$S = A \\oplus B$, $C = AB$.

**Full adder.** Adds a carry-in too:

| A B Cin | S | Cout |
|---|---|---|
| 000 | 0 | 0 |
| 001 | 1 | 0 |
| 010 | 1 | 0 |
| 011 | 0 | 1 |
| 100 | 1 | 0 |
| 101 | 0 | 1 |
| 110 | 0 | 1 |
| 111 | 1 | 1 |

$S = A \\oplus B \\oplus C_{in}$ (parity: 1 for an odd number of ones) and $C_{out} = AB + AC_{in} + BC_{in}$ (majority: 1 when at least two inputs are 1). From a K-map, the carry is three pairs, so it costs three ANDs and one OR, or two half adders and one OR.

**Ripple-carry adder.** Chain $n$ full adders, feeding each carry into the next. Trace $0101 + 0011$ at 4 bits:

| stage | A | B | Cin | Sum | Cout |
|---|---|---|---|---|---|
| bit 0 | 1 | 1 | 0 | 0 | 1 |
| bit 1 | 0 | 1 | 1 | 0 | 1 |
| bit 2 | 1 | 0 | 1 | 0 | 1 |
| bit 3 | 0 | 0 | 1 | 1 | 0 |

Result $1000_2 = 8 = 5 + 3$. ✓

The delay is the problem: bit 3 cannot finish until the carry has crossed all earlier stages, so the worst-case delay grows linearly with $n$ (roughly $2n$ gate delays).

> **Common traps.** Confusing the carry-out with signed overflow (they differ, as the next sections show), and forgetting that the final carry is an extra output bit for unsigned addition.

**Quick self-check.** $A = B = C_{in} = 1$: sum 1 (three ones, odd) and carry out 1 (majority). $A = 1, B = 0, C_{in} = 1$: sum 0 (two ones, even) and carry out 1.`,
      },
      {
        title: "Carry-lookahead and delay",
        body: `The ripple adder is correct but slow: the carry must cross every stage. Carry-lookahead computes the carries in parallel from two per-bit signals.

**Generate and propagate.** For bit $i$:
$G_i = A_iB_i$ (this bit creates a carry regardless of the input carry),
$P_i = A_i \\oplus B_i$ (this bit passes an incoming carry along).
Then the carry recurrence is
$C_{i+1} = G_i + P_iC_i$,
which unrolls into a two-level expression:
$C_1 = G_0 + P_0C_0$,
$C_2 = G_1 + P_1G_0 + P_1P_0C_0$,
$C_3 = G_2 + P_2G_1 + P_2P_1G_0 + P_2P_1P_0C_0$.

Every carry is now an AND–OR of the inputs, so all of them settle after about three gate delays instead of $2n$. The sum bits are $S_i = P_i \\oplus C_i$, one more XOR.

**Example.** $A = 1011$, $B = 0110$, $C_0 = 0$. Per bit from the LSB: $(G_0,P_0) = (0,1)$, $(G_1,P_1) = (1,0)$, $(G_2,P_2) = (0,1)$, $(G_3,P_3) = (0,1)$.
$C_1 = 0$, $C_2 = 1 + 0 = 1$, $C_3 = 0 + 1\\cdot1 + 0 = 1$, $C_4 = 0 + 0 + 1\\cdot1\\cdot1 + 0 = 1$.
Sums: $S_0 = 1$, $S_1 = 0$, $S_2 = 0$, $S_3 = 0$, so the result is $10001_2 = 17 = 11 + 6$. ✓

**Beyond four bits.** Define a block's group generate $G^{*}$ and group propagate $P^{*}$ so that a block behaves like one big bit: $G^{*}$ is 1 if the block generates a carry, $P^{*}$ if it passes one. Blocks compose hierarchically, giving $O(\\log n)$ depth (prefix adders such as Kogge–Stone) at the cost of $O(n\\log n)$ gates; a hybrid with 4-bit lookahead groups and ripple between them is the usual compromise.

> **Common traps.** Using $P_i = A_i + B_i$ in place of $A_i \\oplus B_i$ (both work in the carry recurrence because $G_i$ covers the $A_i = B_i = 1$ case, but mixing conventions between carry and sum is an error), and forgetting that the sum still needs an XOR per bit after the carry is known.

**Quick self-check.** For $A = 1111$, $B = 1111$: every $G_i = 1$, so every carry is 1 and the result is $11110_2 = 30$. ✓`,
      },
      {
        title: "Subtraction, comparators and overflow",
        body: `The adder does subtraction, comparison and overflow detection with small additions.

**Subtraction.** In two's complement, $A - B = A + \\overline{B} + 1$. Feed $\\overline{B}$ and set $C_{in} = 1$ on the same adder. The final carry means $A \\ge B$ (no borrow); a 0 carry means $A < B$ (borrow), and the result bits are the two's complement difference. For 4 bits: $5 - 3 = 0101 + 1100 + 1 = 10010$: carry 1, result $0010 = 2$. And $3 - 5 = 0011 + 1010 + 1 = 1110$: carry 0, result $-2$. ✓

**Full subtractor** (for its own sake): difference $D = A \\oplus B \\oplus B_{in}$ and borrow-out $B_{out} = A'B + A'B_{in} + BB_{in}$, i.e. borrow when $A$ is less than $B + B_{in}$.

**Comparators.** Equality of $n$-bit words: AND over all bits of $A_i \\text{ XNOR } B_i$. Magnitude: scan from the MSB down; the first differing bit decides, or equivalently compute $A - B$ and read the sign/borrow and zero flags. A 1-bit comparator has $A > B = AB'$ and $A = B = A \\odot B$.

**Signed overflow.** For addition of two's complement numbers, overflow iff both operands have the same sign and the result has the opposite sign; in hardware, iff the carry into the sign bit differs from the carry out. For subtraction $A - B$, the rule flips: overflow iff $A$ and $B$ have different signs and the result's sign differs from $A$'s.

> **Common traps.** The final carry of a subtraction means *no borrow*, the opposite of the borrow flag. And the carry-out for unsigned addition says nothing about signed overflow: $200 + 100$ carries but is fine as signed, while $90 + 70$ overflows signed with no carry.

**Quick self-check.** $7 - (-3)$ at 4 bits: $0111 + 0011 = 1010$ with carry 0. Signed values: $7 - (-3) = 10$, outside $[-8,7]$, so overflow (both signs differ? $7$ positive, $-3$ negative, result $1010$ negative: differs from $A$'s sign → overflow ✓).`,
      },
      {
        title: "Multiplexers and Shannon expansion",
        body: `A multiplexer selects one of several inputs. A 2:1 MUX has $Y = S'I_0 + SI_1$; a 4:1 MUX with selects $S_1S_0$ has
$Y = S_1'S_0'I_0 + S_1'S_0I_1 + S_1S_0'I_2 + S_1S_0I_3$,
i.e. the selector's minterms times the data inputs. Data routing (bus multiplexing) is the obvious use, but the MUX is also a universal function generator.

**Shannon expansion.** Any Boolean function splits on one variable:
$F(A, X) = A'F(0, X) + AF(1, X)$.
That is exactly a 2:1 MUX with select $A$ and data inputs the two cofactors $F(0,X)$ and $F(1,X)$. Recurse, and any $n$-variable function is implemented by a $2^{n-1}$:1 MUX with the remaining variable (or 0/1) on the data lines.

**Example.** $F(A,B,C) = \\sum m(1,2,6,7)$ with select bits $A,B$ on a 4:1 MUX. For each $AB$, list the $C$ values:
$AB = 00$: $m_0 = 0, m_1 = 1 \\Rightarrow I_0 = C$;
$AB = 01$: $m_2 = 1, m_3 = 0 \\Rightarrow I_1 = C'$;
$AB = 10$: $m_4 = m_5 = 0 \\Rightarrow I_2 = 0$;
$AB = 11$: $m_6 = m_7 = 1 \\Rightarrow I_3 = 1$.
So the MUX is wired $I = (C, C', 0, 1)$. One MUX plus one inverter implements a 3-variable function.

\`\`\`widget
{"kind":"functiongen"}
\`\`\`

**Try it.** Keep $\\sum m(1,2,6,7)$: in MUX mode wire $I = (C, C', 0, 1)$ and all eight rows match; switch to decoder mode and OR $m_1, m_2, m_6, m_7$ for the same function. Then load Majority or $A \\oplus B \\oplus C$ and watch how the cofactor pattern on each $I_k$ changes.

**Demultiplexer.** The inverse device routes one input to one of $2^{k}$ outputs chosen by the select lines; a decoder with an enable is a demultiplexer.

> **Common traps.** Mixing the select order ($S_1S_0$ vs $S_0S_1$), and assuming the data inputs must be constants: they may be the remaining variable or its complement, which is what makes the scheme compact.

**Quick self-check.** Implement $F = A \\oplus B$ with a 2:1 MUX: select $A$, $I_0 = B$, $I_1 = B'$.`,
      },
      {
        title: "Decoders, encoders and priority encoders",
        body: `A decoder turns $n$ input bits into $2^{n}$ output lines, activating exactly one: output $i$ is active exactly when the input word is $i$. It is therefore a minterm generator: a 2-to-4 decoder produces $m_0, m_1, m_2, m_3$ (often active-low, with all outputs 1 except the selected one).

**Function generation.** OR the decoder outputs that correspond to the 1-rows:
$F(A,B,C) = \\sum m(1,2,6,7)$ is the OR of decoder outputs 1, 2, 6 and 7 from a 3-to-8 decoder. Any function with up to a few outputs is one decoder plus a few OR gates, and a decoder with enable doubles as a demultiplexer.

**Encoders.** The inverse: $2^{n}$ inputs to $n$ outputs. A plain encoder is ambiguous when two inputs are active at once, so real devices use a **priority encoder**, which outputs the index of the highest-priority active input (plus a valid flag). Priority encoders are the standard way to handle interrupts: many devices can request service, one is chosen.

**Parity.** XOR of all bits: even parity is 0 when the number of 1s is even. A chain of XOR gates computes it in $n-1$ XORs, and it is the cheapest error-detecting bit. With a parity bit you detect any odd number of errors; two errors slip through.

**Example, 4-to-2 encoder with priority to the higher index:**
input 1000 → 11, 0100 → 10, 0010 → 01, 0001 → 00, 1010 → 11 (input 3 wins).

> **Common traps.** Forgetting that a decoder's outputs are minterms *in order* (watch the active level), and using a plain encoder where multiple inputs can be simultaneous.

**Quick self-check.** A 4-to-16 decoder needs 4 inputs and 16 outputs; a 3-to-8 decoder plus an OR of outputs 0, 3, 5 implements $m_0 + m_3 + m_5$.`,
      },
      {
        title: "ROM, PLA and PAL",
        body: `Programmable logic arrays implement Boolean functions with two levels of AND/OR planes, and the difference between ROM, PLA and PAL is which plane is programmable.

| Device | AND plane | OR plane | What it implements |
|---|---|---|---|
| ROM | fixed (all minterms) | programmable | any $m$ functions of $n$ inputs, one word per input pattern |
| PLA | programmable | programmable | any SOP, with product terms shared between outputs |
| PAL | programmable | fixed per output | SOP with a fixed number of terms per output |

**ROM.** An $n$-input, $m$-output ROM stores $2^{n}$ words of $m$ bits: a lookup table for every function of $n$ variables, at the cost of $2^{n}$ rows. Its AND plane is a full decoder (all minterms); the OR plane chooses which minterms feed each output.

**PLA.** Both planes are programmable, so it realises exactly the product terms you choose, not every minterm, and those terms can be shared across outputs. For
$F_1 = AB + AC$ and $F_2 = AB + BC$,
the three product terms are $AB$, $AC$, $BC$; $AB$ is shared, so the PLA needs 3 product lines instead of 4 minterms per output.

**PAL.** Only the AND plane is programmable; each output ORs a fixed number of product terms. It is cheaper and faster but cannot share terms between outputs.

**Choosing.** ROM: any function, no minimisation of the product terms needed, but exponential size. PLA: best when functions share implicants. PAL: simple and cheap for small functions. In an FPGA-like setting the same idea scales into lookup tables and programmable interconnect.

> **Common traps.** Saying a ROM "cannot implement arbitrary functions" (it can: it stores every minterm); and assuming a PLA's size equals the sum of the terms of each function separately (sharing reduces it).

**Quick self-check.** For $F_1 = AB + AC$ and $F_2 = AB + BC$, a PLA needs 3 product rows, while a ROM with 2 inputs needs 4 words (one per minterm) for each output.`,
      },
      {
        title: "Static hazards and the consensus repair",
        body: `A **hazard** is a transient wrong output while inputs change, even though the steady-state function is correct. It happens when a signal fans out, travels along two paths with different delays, and reconverges at a gate that needs both copies.

**Static-1 hazard.** The output should stay 1 but momentarily dips to 0. In SOP form it occurs when two adjacent 1-cells in the K-map are covered by different product terms with no common group. Example: $F = AC + A'B$ with $B = C = 1$ and $A$ changing. Before the change $AC = 1$; after, $A'B = 1$; during, if the inverter delay makes $A'$ arrive late, both terms are 0 and $F$ glitches.

**Repair: the consensus term.** Add $BC$. It is algebraically redundant ($AC + A'B + BC = AC + A'B$) but electrically it stays 1 throughout the transition, so the OR never dips. On the K-map it is the group bridging the two adjacent 1s.

\`\`\`widget
{"kind":"hazard"}
\`\`\`

**Try it.** Start with A: 1 → 0 and the default delays: F dips. Drag the inverter delay to 0 and the glitch vanishes (both terms switch together). Restore a delay and press "Add consensus BC": F stays 1.

**Static-0 hazard.** The POS dual: output should stay 0 but spikes to 1, detected by adjacent 0-cells in different sum groups; the fix is a redundant sum factor.

**Function hazards.** If two or more inputs change simultaneously, the output may pass through values that no single-variable change could produce; no added gate can fix that. Fix by ordering the changes or by synchronising with a clock. **Dynamic hazards** (multiple toggles) appear in multi-level circuits when different paths have different numbers of inversions.

> **Common traps.** Assuming a minimal expression is hazard-free (minimality often creates hazards); assuming any extra term helps (only the consensus does); and confusing a hazard with a race (a state-dependent problem in sequential circuits).

**Quick self-check.** $F = AB + A'C$ has a hazard for $A$ changing with $B = C = 1$; add $BC$ to repair it.`,
      },
      {
        title: "Dynamic and function hazards",
        body: `Not every glitch can be fixed by adding gates. The taxonomy matters.

**Logic hazard.** One input changes, and the hazard comes from unequal delays in the different paths of the same signal. It is detectable on the K-map (adjacent cells in different groups) and fixable with a consensus term or by restructuring.

**Function hazard.** Two or more inputs change simultaneously, and the function itself is 0 on some intermediate combination, no matter how the circuit is built. Example: $F = A'B' + AB$ (XNOR). From $(A,B) = (0,0)$ to $(1,1)$, $F$ is 1 at both ends, but if both inputs change together the circuit may pass through $(1,0)$ or $(0,1)$, where $F = 0$. No gate can prevent it: the specification genuinely demands 0 there. Fix by changing one input at a time or by making the transition synchronous.

**Dynamic hazard.** The output changes several times (say $1 \\to 0 \\to 1 \\to 0$) when it should change once. It appears in multi-level circuits where different paths have different numbers of inverters along them. In two-level SOP there are only static hazards; dynamic ones need depth.

Detection: for a single input change, mark the transition edge on the K-map; a static hazard shows as an adjacent pair with no shared group. For multiple input changes, check every intermediate vertex of the cube (all combinations between the start and end) and see whether the function is 0 on any of them; if yes, it is a function hazard.

> **Common traps.** Applying a consensus term to a function hazard (it cannot help: the problem is the specification, not the implementation), and assuming a multi-level circuit is hazard-free because each level's static analysis passed.

**Quick self-check.** $F = AB + A'C$ with only $A$ changing is a logic hazard (fixed by $BC$). $F = A'B' + AB$ with both $A$ and $B$ changing is a function hazard (fixed only by sequencing).`,
      },
      {
        title: "Propagation delay and critical paths",
        body: `Logic settles after a delay, and the delay decides how fast the design can run.

**Two numbers per gate or path.**
- **Propagation delay $t_{pd}$:** the longest time before the output is guaranteed stable at its final value.
- **Contamination delay $t_{cd}$:** the shortest time before the output may start changing.

**Critical path.** The longest input-to-output path by summed $t_{pd}$ sets the worst-case settling time. For an $n$-bit ripple-carry adder, the carry path crosses $n$ full adders at roughly 2 gates each, so the worst delay is $O(n)$; lookahead trades area for $O(\\log n)$.

Example: a 4-bit ripple adder with each full adder's carry taking 2 units has $\\approx 8$ units of carry delay, plus one XOR for the final sum bit.

**Short paths matter too.** The fastest path ($t_{cd}$) is the danger for hold-time violations in the next chapter: data must not arrive at a register too early. Two paths with very different delays are both a glitch source and a timing risk.

**Reading a path list.** For $F = (A + B)C$ realised as OR then AND, the path from $A$ to $F$ has $t_{pd}(OR) + t_{pd}(AND)$. If $C$ arrives late, the path from $C$ has only the AND delay: the critical path starts at whichever input has the longest route, not necessarily the one with the most gates after it.

> **Common traps.** Counting gate *levels* instead of delays (a slow gate at a shallow level can dominate); forgetting the clock period includes register setup and clock-to-output in a sequential design; and ignoring the shortest path when reasoning about hold time.

**Quick self-check.** If AND has delay 2 and OR has delay 3, then $F = (A + B)C$ has $A\\to F$ delay 5 and $C\\to F$ delay 2; the critical path starts at $A$ or $B$.`,
      },
      {
        title: "Multi-output sharing and cost",
        body: `Most real circuits compute several outputs at once, and sharing subexpressions changes the cost dramatically.

**Example.** $F_1 = AB + AC$ and $F_2 = AB + BC$. Implemented separately: 6 AND terms (2 per function, 2 functions) plus 2 ORs = 8 gates. Shared: the products $AB$, $AC$, $BC$ are 3 AND gates, then two ORs = 5 gates, with $AB$ driving both outputs (fan-out 2).

**Cost measures.** Literal count (sum of literal appearances), gate count, number of levels (delay), and maximum fan-out. Sharing usually reduces gates and literals but increases fan-out and can add delay.

**Multi-level sharing.** Factoring across outputs can help more: $F_1 = A(B + C)$ and $F_2 = B(A + C)$ each need an inner OR plus an AND (4 gates total), versus 5 for the shared two-level version, but with more levels (2 vs 2? the factored version is also 2 levels after inputs). Count both and compare honestly.

**Regular structures.** A decoder plus OR gates implements many outputs with a shared decoder: for three functions of the same four variables, one 4-to-16 decoder and one OR per output. More regular and often faster than ad-hoc sharing, at the cost of a large decoder.

**Hazards from sharing.** Two outputs that share a gate can glitch together, and a shared term that is redundant for one function may be essential for another. Timing analysis must consider the shared fan-out.

> **Common traps.** Forgetting fan-out when counting gates (a shared gate still counts once), and assuming the factored version is always faster: it has more levels.

**Quick self-check.** $F_1 = AB + AC + AD$ and $F_2 = AB + AE$: share $AB$ and factor $A$ on the first: $A(B + C + D)$ plus $AB$ reused. Count literals before and after.`,
      },
      {
        title: "A design and exam checklist",
        body: `Before declaring a combinational design finished, check it in this order.

1. **Function.** Does the circuit match the specification on every row, including don't-cares? Write the truth table of the implemented expression and diff it against the intended one.
2. **Canonical sanity.** Convert both to $\\sum m$; the index sets must agree.
3. **Active levels.** Decoders, MUX enables and ROM outputs may be active-low; a missing bubble inverts an entire function.
4. **Minimality.** Compare literals and gates for SOP, POS and a factored form; check whether a standard block (MUX, decoder, ROM, PLA) is cheaper.
5. **Implementation limits.** Fan-in of each gate, number of levels, and whether the chosen gate family (NAND, NOR, AND–OR) is available.
6. **Timing.** Longest path from each input to each output; compare with the required settling time. Shortest path if there is a following register.
7. **Hazards.** For each single input change, check adjacent cells in different groups; add consensus terms if a glitch-free output is required.

**A compact trap list.**
- Carry ≠ overflow; borrow = NOT carry.
- Minterm and maxterm conventions are opposite.
- K-map Gray order and wrap-around.
- NAND is $(AB)'$, not $A'B'$.
- MUX select order and decoder output order.
- A minimal cover may be hazardous; a hazard-free cover may be non-minimal.
- Function hazards are not fixable by gates.
- Ripple delay is linear, lookahead logarithmic (in depth, not area).

> **Exam habit.** In a multiple-choice question, identify which of the six checks the option is testing; most distractors are a different check's true statement.

**Quick self-check.** A circuit is minimal, correct in steady state, and glitches on one input change: which check failed? Hazards (step 6), not function or minimality.`,
      },
    ],
    worked: [
      {
        title: "Deriving the full adder",
        body: `Derive the full adder and trace two rows.

From the table, $S = 1$ exactly on rows 1, 2, 4, 7 (odd number of ones) and $C_{out} = 1$ on rows 3, 5, 6, 7 (at least two ones).

$S = A \\oplus B \\oplus C_{in}$: XOR is associative, so chain two XORs.
$C_{out} = AB + AC_{in} + BC_{in}$: on the K-map the three pairs are $\\{3,7\\}$ ($AB$), $\\{5,7\\}$ ($AC_{in}$) and $\\{6,7\\}$ ($BC_{in}$).

**Trace A = B = Cin = 1:** $S = 1 \\oplus 1 \\oplus 1 = (0) \\oplus 1 = 1$; $C_{out} = 1\\cdot1 + 1\\cdot1 + 1\\cdot1 = 1$. Total value $1 + 1 + 1 = 3 = 11_2$: sum bit 1, carry 1. ✓

**Trace A = 1, B = 0, Cin = 1:** $S = 1 \\oplus 0 \\oplus 1 = 0$; $C_{out} = 0 + 1 + 0 = 1$. Total $2 = 10_2$: sum 0, carry 1. ✓

**Half-adders inside:** $S_1 = A \\oplus B$, $C_1 = AB$; $S = S_1 \\oplus C_{in}$, $C_2 = S_1C_{in}$; $C_{out} = C_1 + C_2$. The same function, five gates if XOR counts as one.

**Lesson.** Parity for the sum, majority for the carry: two different Boolean functions from one table, each minimised separately.`,
      },
      {
        title: "A 4-bit ripple addition, traced",
        body: `Add $0101 + 0011$ with a 4-bit ripple-carry adder.

$A = 0101$ (5), $B = 0011$ (3), $C_0 = 0$.

| stage | $A_i$ | $B_i$ | $C_i$ | $S_i$ | $C_{i+1}$ |
|---|---|---|---|---|---|
| 0 | 1 | 1 | 0 | 0 | 1 |
| 1 | 0 | 1 | 1 | 0 | 1 |
| 2 | 1 | 0 | 1 | 0 | 1 |
| 3 | 0 | 0 | 1 | 1 | 0 |

Result: $S = 1000$ with final carry $C_4 = 0$: $8 = 5 + 3$ ✓.

**Delay.** The carry is produced at stage $i$ only after the carry from stage $i-1$ arrives, so the worst case is a carry rippling through all four stages. If each full adder takes 2 gate delays for its carry, $C_4$ settles after about 8, and the final sum bit needs one more XOR. That is the motivation for lookahead.

**Interpretations.** Unsigned: the result is 8, no overflow (carry out 0). Signed (4-bit): $5 + 3 = 8$ is outside $[-8, 7]$, so signed overflow occurred: both operands are positive but the result $1000$ is $-8$. The carry out is 0 and overflow is 1, again showing they differ.

**Lesson.** One bit-slice repeated, with the carry as the only connection between stages.`,
      },
      {
        title: "Carries by lookahead",
        body: `Compute carries by lookahead for $A = 1011$, $B = 0110$, $C_0 = 0$.

Per bit from the LSB: $G_i = A_iB_i$, $P_i = A_i \\oplus B_i$.

| i | A_i | B_i | G_i | P_i |
|---|---|---|---|---|
| 0 | 1 | 0 | 0 | 1 |
| 1 | 1 | 1 | 1 | 0 |
| 2 | 0 | 1 | 0 | 1 |
| 3 | 1 | 0 | 0 | 1 |

Carries:
$C_1 = G_0 + P_0C_0 = 0$;
$C_2 = G_1 + P_1G_0 + P_1P_0C_0 = 1$;
$C_3 = G_2 + P_2G_1 + P_2P_1G_0 + P_2P_1P_0C_0 = 0 + 1\\cdot1 = 1$;
$C_4 = G_3 + P_3G_2 + P_3P_2G_1 + P_3P_2P_1G_0 = 0 + 0 + 1\\cdot1\\cdot1 + 0 = 1$.

Sums $S_i = P_i \\oplus C_i$: $S_0 = 1$, $S_1 = 0 \\oplus 0 = 0$, $S_2 = 1 \\oplus 1 = 0$, $S_3 = 1 \\oplus 1 = 0$. So $S = 0001$ with $C_4 = 1$, i.e. $10001_2 = 17 = 11 + 6$ ✓.

**Delay comparison.** In ripple form, $C_2$ waits for $C_1$ waits for $C_0$: four stages deep. In lookahead every carry is a two-level AND–OR of the $G$'s and $P$'s, so all four settle in constant depth (about 3 gate delays), at the cost of wider gates.

**Lesson.** Generate and propagate turn a chain into a parallel computation.`,
      },
      {
        title: "Subtraction and overflow in one adder",
        body: `Subtract with the adder $A + \\overline{B} + 1$.

**$5 - 3$:** $A = 0101$, $B = 0011$, $\\overline B = 1100$, $C_0 = 1$.
$0101 + 1100 + 1 = 10010$: result $0010$, carry out 1.
Carry 1 means $A \\ge B$ (no borrow), and the result is $2$. ✓

**$3 - 5$:** $0011 + 1010 + 1 = 1110$: result $1110$, carry out 0.
Carry 0 means a borrow occurred ($A < B$), and $1110$ is $-2$ in two's complement. ✓

**Overflow.** For subtraction, overflow iff the operands have different signs and the result's sign differs from $A$'s:
- $5 - 3$: same sign, no overflow.
- $3 - 5$: different signs, result negative like $A$ (3 is positive) → no overflow, the true answer $-2$ is representable.
- $7 - (-3)$: different signs, result $1010 = -6$ has the opposite sign to $A = 7$ → overflow (true answer 10).

**Full subtractor** for comparison: $D = A \\oplus B \\oplus B_{in}$, $B_{out} = A'B + A'B_{in} + BB_{in}$.

**Lesson.** One adder plus XOR-controlled inversion does both operations; the carry out is the *absence* of borrow, and signed overflow has its own rule.`,
      },
      {
        title: "A function on a 4:1 MUX",
        body: `Implement $F(A,B,C) = \\sum m(1,2,6,7)$ with a 4:1 MUX whose selects are $A,B$ (in that order, $S_1 = A$, $S_0 = B$).

For each select value, read the two $C$-rows:

| AB | rows | $C=0$ | $C=1$ | data input |
|---|---|---|---|---|
| 00 | 0, 1 | 0 | 1 | $I_0 = C$ |
| 01 | 2, 3 | 1 | 0 | $I_1 = C'$ |
| 10 | 4, 5 | 0 | 0 | $I_2 = 0$ |
| 11 | 6, 7 | 1 | 1 | $I_3 = 1$ |

So wire $I_0 = C$, $I_1 = C'$, $I_2 = 0$, $I_3 = 1$: one MUX and one inverter for a 3-variable function.

Check a row: $A=1,B=1,C=0$ is $m_6$, which should be 1; select $AB = 11$ picks $I_3 = 1$ ✓. And $A=0,B=1,C=0$ is $m_2 = 1$, select $01$ picks $I_1 = C' = 1$ ✓.

**Alternative with an 8:1 MUX:** feed each data input with the constant $F$ value for that minterm (0 or 1). More MUX, no inverter.

**Lesson.** Shannon expansion on the select variables turns any function into a MUX wiring: the data inputs are the cofactors, constant or variable.`,
      },
      {
        title: "A function from a decoder",
        body: `Implement $F(A,B,C) = \\sum m(0,2,5)$ with a 3-to-8 decoder plus an OR gate.

A 3-to-8 decoder with inputs $A,B,C$ (MSB first) produces outputs $Y_i = m_i$, one active for each input pattern. Since $F$ is the OR of the minterms where it is 1:

$F = Y_0 + Y_2 + Y_5$.

The decoder is shared: if a second function $G = \\sum m(1,5,7)$ is needed, add another OR gate on $Y_1 + Y_5 + Y_7$ with no extra decoder.

**Active-low variant.** If the decoder outputs are active-low ($\\overline{Y_i} = m_i'$), then $F = (m_0 + m_2 + m_5)$ becomes $F = \\overline{\\overline{m_0}\\cdot\\overline{m_2}\\cdot\\overline{m_5}}$: a NAND of the corresponding active-low outputs instead of an OR.

**Cost.** One decoder ($3$ inputs, $8$ outputs, $8$ AND gates plus inverters) plus one OR. For a few functions of the same variables this is often cheaper and more regular than separate gate networks, and it is exactly a ROM without the storage framing.

**Lesson.** A decoder materialises every minterm once; any number of functions then costs only their OR gates.`,
      },
      {
        title: "Detecting and repairing a static-1 hazard",
        body: `Detect and remove the static-1 hazard in $F = AC' + BC$.

**K-map.** The term $AC'$ covers cells 4, 6 (for three variables, $A=1, C=0$); $BC$ covers cells 3, 7 ($B=1, C=1$). For $A = B = 1$ and $C$ changing, cells 6 ($110$) and 7 ($111$) are adjacent but lie in different groups with no shared group: a hazard.

**Timing argument.** With $A = B = 1$: before $C$ changes ($C=0$) $AC' = 1$; after ($C=1$) $BC = 1$. The two terms switch over, and if the inverter that produces $C'$ is slow, both can be 0 in between.

**Repair.** The consensus of $AC'$ and $BC$ is $AB$ (take $X = C$: $X'Y = C'A$, $XZ = CB$). Add it:
$F = AC' + BC + AB$.
The extra term equals $AC' + BC$ algebraically (consensus theorem), and during the transition $AB = 1$ holds the output high. On the map it is the group bridging cells 6 and 7.

**Cost.** One extra AND gate. The minimal cover was cheaper but hazardous; the hazard-free cover is redundant by design.

**Critical path.** With the repair, the worst path is an input through one AND (1 delay) and the final OR (1 delay): 2 gate delays, versus 3 if the inverter feeds an AND first.

**Lesson.** Hazards are found by adjacency, repaired by consensus, and paid for with redundant logic.`,
      },
      {
        title: "ROM versus PLA versus PAL for two functions",
        body: `Compare ROM, PLA and PAL for $F_1 = AB + AC$ and $F_2 = AB + BC$.

**ROM (3 inputs, 2 outputs).** The AND plane contains all 8 minterms. Each output ORs the minterms where it is 1:
$F_1 = \\sum m(5,6,7)$ ($AB$ covers 6,7; $AC$ covers 5,7$), $F_2 = \\sum m(3,6,7)$.
The ROM stores 8 words of 2 bits; no minimisation of the OR plane is needed, but every minterm row exists whether used or not.

**PLA.** The product terms needed are $AB$, $AC$, $BC$: 3 rows, shared:
$F_1 = AB + AC$, $F_2 = AB + BC$.
The AND plane is programmable, so $AB$ is generated once and fanned out to both OR terms. Smaller than the ROM's 8 rows.

**PAL.** The AND plane is programmable but each output's OR is fixed. If each output has an OR of 2 terms, both functions fit exactly ($F_1 = AB + AC$, $F_2 = AB + BC$), but $AB$ is generated twice, once per output, since PAL cannot share product terms across outputs. Same function, more AND rows than the PLA.

**Summary.** ROM: full generality, exponential row count. PLA: most compact when terms are shared. PAL: simple, fast, no sharing.

**Lesson.** The device choice is a trade-off between flexibility, sharing and cost, not a difference in what can be computed.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). A full adder receives A = 1, B = 1, Cin = 0. Its outputs are

(A) Sum = 0, Cout = 1
(B) Sum = 1, Cout = 1
(C) Sum = 0, Cout = 0
(D) Sum = 1, Cout = 0`,
        answer: `The correct choice is **(A): Sum = 0, Cout = 1**.

Sum is parity of the inputs: $1 \\oplus 1 \\oplus 0 = 0$ (two ones, even). Cout is majority: $1\\cdot1 + 1\\cdot0 + 1\\cdot0 = 1$ (at least two ones). Total $1+1+0 = 2 = 10_2$: sum bit 0, carry 1.

(B) confuses parity with majority; (C) and (D) ignore one of the inputs. Trap: sum is XOR (odd count), carry is majority (at least two).
`,
      },
      {
        question: `GATE-style MCQ (1 mark). The main reason carry-lookahead adders are faster than ripple-carry adders is that

(A) they use fewer gates
(B) the carry into each stage is computed from generate and propagate signals instead of waiting for the previous stage
(C) they avoid XOR gates
(D) they only work for 4 bits`,
        answer: `The correct choice is **(B)**.

In ripple-carry, $C_{i+1}$ waits for $C_i$: delay grows linearly. Lookahead expresses carries directly as $C_{i+1} = G_i + P_iC_i$ unrolled into a two-level AND–OR form, so all carries settle in constant depth (logarithmic with hierarchical prefix networks).

(A) is false: lookahead usually uses *more* gates. (C) is false: sums still use XOR. (D) is false: the technique scales, with area trade-offs. Trap: speed comes from parallelising the carry dependency, not from fewer components.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). In an n-bit adder used to compute A − B as A + ~B + 1, the final carry out is 1. This means

(A) A < B, so a borrow occurred
(B) A ≥ B, so no borrow occurred
(C) the signed result overflowed
(D) B is negative`,
        answer: `The correct choice is **(B): A ≥ B**.

The adder computes $A + (2^{n} - B) = 2^{n} + (A - B)$. When $A \\ge B$ the result is at least $2^{n}$, producing carry 1 (and the low bits are $A - B$). When $A < B$ the sum is below $2^{n}$, the carry is 0, and the low bits are $2^{n} + (A - B)$, the two's complement negative value.

So borrow = NOT carry. (C) is unrelated: overflow is a signed-range question decided by the sign bits. Trap: the carry of subtraction is inverted relative to a borrow flag.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A 4:1 multiplexer has select lines S1 S0, data I0–I3 and output Y. With S1 = 1, S0 = 0, Y equals

(A) I0
(B) I1
(C) I2
(D) I3`,
        answer: `The correct choice is **(C): I2**.

$Y = S_1'S_0'I_0 + S_1'S_0I_1 + S_1S_0'I_2 + S_1S_0I_3$; the select word $10$ (value 2) activates the third term, $I_2$.

(A) is select 00, (B) is 01, (D) is 11. Trap: the select bits are read $S_1S_0$ (MSB first); reversing them swaps I1 and I2.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A 3-to-8 decoder with active-high outputs and inputs A (MSB), B, C has exactly

(A) 1 output high at a time, corresponding to one minterm of A, B, C
(B) 3 outputs high at a time
(C) 8 outputs high at a time
(D) 3 outputs, one per input`,
        answer: `The correct choice is **(A)**.

A decoder activates exactly the output indexed by the input word: for input $ABC = 101$, output $Y_5 = 1$ and all others 0. It is a minterm generator, which is why it implements functions by ORing the desired outputs.

(B) and (C) would be encoders or a different device; (D) confuses the input and output counts. Trap: the output count is $2^{n}$, and the active level (high/low) must be checked.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A plain 4-to-2 encoder is ambiguous when two inputs are simultaneously high. The standard fix is

(A) add a clock
(B) use a priority encoder
(C) use a decoder
(D) invert the outputs`,
        answer: `The correct choice is **(B)**: a priority encoder assigns a fixed precedence and outputs the index of the highest-priority active input, plus a valid flag.

(A) does not resolve simultaneous inputs in a combinational circuit. (C) is the inverse device. (D) does not create a decision rule. Trap: the ambiguity is in the specification, not the wiring; a priority order is the missing information.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which statement about ROM, PLA and PAL is TRUE?

(A) A ROM cannot implement arbitrary Boolean functions.
(B) A PLA can share product terms between outputs while a PAL cannot.
(C) A PAL has a programmable OR plane.
(D) A ROM has a programmable AND plane.`,
        answer: `The correct choice is **(B)**.

PLA has both planes programmable, so a product term can feed several OR terms. PAL has a programmable AND plane but a fixed OR plane (one fixed-width OR per output), so it cannot share terms across outputs.

(A) is false: a ROM stores every minterm, so it implements any function. (C) is false: PAL's OR is fixed. (D) is false: ROM's AND plane is a fixed full decoder. Trap: the three devices differ in which plane is programmable, not in what functions they can express.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). $F = AC + A'B$ is implemented as-is and A changes while B = C = 1. The K-map explanation of the resulting static-1 hazard is

(A) the function has a 0 between two 1s
(B) two adjacent 1-cells are covered by different groups with no shared group
(C) the expression is not minimal
(D) the inputs change simultaneously`,
        answer: `The correct choice is **(B)**.

The transition with $B = C = 1$ moves between cells 7 ($111$) and 3 ($011$), both 1s, covered by $AC$ and $A'B$ respectively. No group contains both, so during the transition both terms can be 0. The consensus term $BC$ covers the pair and repairs it.

(A) describes a function hazard (both inputs changing), not this single-variable logic hazard. (C) is irrelevant: minimal expressions are the usual hazard source. (D) is false: only A changes. Trap: adjacency in different groups is the K-map signature.
`,
      },
      {
        question: `GATE-style written question (2 marks). Add 0110 + 1101 in a 4-bit ripple-carry adder. Give the sum bits, the final carry, and state whether signed overflow occurs.`,
        answer: `Column by column with $C_0 = 0$:

| i | A | B | Cin | Sum | Cout |
|---|---|---|---|---|---|
| 0 | 0 | 1 | 0 | 1 | 0 |
| 1 | 1 | 0 | 0 | 1 | 0 |
| 2 | 1 | 1 | 0 | 0 | 1 |
| 3 | 0 | 1 | 1 | 0 | 1 |

Sum bits $0011$, final carry $C_4 = 1$, so the unsigned result is $10011_2 = 19 = 6 + 13$ ✓.

Signed (4-bit): $6 + (-3) = 3$, which fits. The operands have opposite signs, so no overflow; the sum bits $0011 = 3$ ✓. Note the carry out is 1 while there is no signed overflow: another instance of the carry/overflow distinction. Overflow would require both operands the same sign and the result opposite.
`,
      },
      {
        question: `GATE-style written question (2 marks). For A = 1100 and B = 0101 with C0 = 0, compute G_i and P_i, then all carries by lookahead. What is the result?`,
        answer: `From the LSB: $(A_0,B_0) = (0,1) \\Rightarrow G_0 = 0, P_0 = 1$; $(A_1,B_1) = (0,0) \\Rightarrow G_1 = 0, P_1 = 0$; $(A_2,B_2) = (1,1) \\Rightarrow G_2 = 1, P_2 = 0$; $(A_3,B_3) = (1,0) \\Rightarrow G_3 = 0, P_3 = 1$.

Carries: $C_1 = G_0 + P_0C_0 = 0$; $C_2 = G_1 + P_1G_0 + P_1P_0C_0 = 0$; $C_3 = G_2 + P_2G_1 + P_2P_1G_0 + P_2P_1P_0C_0 = 1$; $C_4 = G_3 + P_3C_3 = 0 + 1 = 1$.

Sums $S_i = P_i \\oplus C_i$: $S_0 = 1$, $S_1 = 0$, $S_2 = 0 \\oplus 0 = 0$, $S_3 = 1 \\oplus 1 = 0$. Result $0001$ with $C_4 = 1$: $10001_2 = 17 = 12 + 5$ ✓.

Trap: the carry into bit 2 can be 0 while the carry into bit 3 is 1 (a generate at bit 2); always evaluate the full unrolled formula rather than assuming monotonic carries.
`,
      },
      {
        question: `GATE-style written question (2 marks). Implement F(A,B,C) = Σm(1,2,6,7) with a 4:1 MUX selecting on A,B. Give each data input and justify one row.`,
        answer: `Group by $AB$:

| AB | rows | C=0 | C=1 | input |
|---|---|---|---|---|
| 00 | 0,1 | 0 | 1 | $I_0 = C$ |
| 01 | 2,3 | 1 | 0 | $I_1 = C'$ |
| 10 | 4,5 | 0 | 0 | $I_2 = 0$ |
| 11 | 6,7 | 1 | 1 | $I_3 = 1$ |

Justification for $AB = 01$: the two rows are $m_2 = 1$ and $m_3 = 0$, so the data input must be 1 when $C = 0$ and 0 when $C = 1$: $C'$.

Implementation: one 4:1 MUX plus one inverter (for $C'$); constants 0 and 1 are tied.

Trap: computing the cofactor for the wrong pair of rows (e.g. ordering $C$ as MSB in the table). The rule is: fix the select bits, then list the remaining variable's values in order.
`,
      },
      {
        question: `GATE-style written question (2 marks). A 3-to-8 decoder with active-high outputs drives two functions: F = Σm(1,3,6) and G = Σm(0,3,6,7). Describe the implementation and count the OR gates needed.`,
        answer: `The decoder generates $Y_i = m_i$ for $i = 0, \\dots, 7$. Then
$F = Y_1 + Y_3 + Y_6$ and $G = Y_0 + Y_3 + Y_6 + Y_7$.

Two OR gates are needed (one per function), with 3 and 4 inputs respectively, plus the shared 3-to-8 decoder. If only 2-input gates are available, the ORs themselves cost 2 and 3 gates.

Sharing check: $Y_3$ and $Y_6$ feed both OR gates, which is exactly the payoff of the shared decoder.

Trap: with active-low decoder outputs you would NAND instead of OR, and the gate count changes.
`,
      },
      {
        question: `GATE-style written question (2 marks). $F = AC' + BC$. (a) Show a static-1 hazard exists for C changing with A = B = 1. (b) Give the repair term. (c) Prove the repair does not change the function.`,
        answer: `(a) With $A = B = 1$: for $C = 0$, $F = AC' = 1$; for $C = 1$, $F = BC = 1$. During the change, $AC'$ falls (after the C signal changes, plus the AND delay) and $BC$ rises (after the same C, plus the same AND delay), but the inverter that produces $C'$ adds delay to the falling path, so both terms can be 0 at once. On the K-map, adjacent 1-cells 6 and 7 are in different groups with no shared group.

(b) Consensus of $AC'$ and $BC$: $AB$. Add it: $F = AC' + BC + AB$.

(c) $AC' + BC + AB = AC' + BC$ by the consensus theorem, so the extra term is 1 only where the first two already give 1. It is redundant as a function but not as a timing bridge: during the transition $AB = 1$ holds the output high.

Trap: any other extra term (say $A'C$) would change the function, not just the timing.
`,
      },
      {
        question: `GATE-style written question (2 marks). Distinguish a static-1 hazard, a static-0 hazard and a dynamic hazard, and explain why a function hazard cannot be fixed by adding gates.`,
        answer: `- **Static-1:** the output should stay 1 but dips to 0 during a transition. In SOP, adjacent 1s in different groups.
- **Static-0:** the output should stay 0 but spikes to 1. Dual condition in POS: adjacent 0s in different sum groups.
- **Dynamic:** the output changes several times when it should change once. Appears in multi-level circuits with paths of different inversion parity.

**Function hazard.** With several inputs changing at once, the function may be 0 on some intermediate combination between the start and end vectors, even though it is 1 at both ends. Example: $F = A'B' + AB$ from $(0,0)$ to $(1,1)$ passes through $(1,0)$ or $(0,1)$, where $F = 0$. Since the value at the intermediate input is fixed by the specification, no implementation can avoid producing it: adding gates cannot change the function. The fix must be sequencing (change one input at a time) or clocking (sample only after settling).

Trap: consensus terms repair logic hazards, not function hazards.
`,
      },
      {
        question: `GATE-style written question (2 marks). A circuit computes $F = (A + B)C$ with gate delays: OR = 3, AND = 2. (a) Give the critical path. (b) Which input arrives last and how long does the output take to settle? (c) If $A$ and $B$ arrive at time 0 and $C$ at time 4, when is $F$ valid?`,
        answer: `(a) Paths: $A \\to$ OR $\\to$ AND (or $B \\to$ OR $\\to$ AND) has delay $3 + 2 = 5$; $C \\to$ AND has delay 2. The critical path is $A$ or $B$ through the OR and the AND.

(b) The worst-case settling time is 5 time units, driven by $A$ or $B$.

(c) With $C$ arriving at 4, the AND can only finish 2 units after its latest input: OR output is ready at 3 (from 0), $C$ at 4, so $F$ is valid by $4 + 2 = 6$. The critical path from time 0 is then 6, because the late input $C$ starts after the early ones.

Trap: the critical path depends on arrival times, not only on path lengths; a short path from a late input can still decide the settling time.
`,
      },
    ],
    cheat: [
      `Combinational = no memory, no feedback; outputs are pure functions of the inputs. Feedback makes a circuit sequential even without a clock (latches, oscillators).`,
      `Design flow: specification → truth table → minimise → implement → verify function and timing. Analysis: label each gate output, substitute forward, simplify.`,
      `Half adder: S = A ⊕ B, C = AB. Full adder: S = A ⊕ B ⊕ Cin (parity), Cout = AB + ACin + BCin (majority).`,
      `Ripple-carry: chain n full adders; delay Θ(n), small area. Carry-lookahead: G = AB, P = A ⊕ B, C(i+1) = G(i) + P(i)C(i); depth O(log n) with prefix networks, larger area.`,
      `Subtraction: A − B = A + ~B + 1 on the same adder. Carry out 1 means A ≥ B; borrow = NOT carry. Full subtractor: D = A ⊕ B ⊕ Bin, Bout = A′B + A′Bin + BBin.`,
      `Signed overflow: addition overflows iff operands have equal signs and the result has the opposite sign (carry into sign XOR carry out). Subtraction flips the operand-sign rule.`,
      `Comparator: equality = AND of all XNOR bit pairs; magnitude from the most significant differing bit, or from the sign/borrow/zero flags of A − B.`,
      `MUX: 2ᵏ data inputs, k selects, one output. 2:1 is Y = S′I0 + SI1; 4:1 is Y = Σ over selector minterms times the data. A demultiplexer is the inverse.`,
      `Shannon expansion: F(A, X) = A′F(0, X) + AF(1, X), a 2:1 MUX per variable. Any n-variable function fits a 2ⁿ⁻¹:1 MUX with data inputs 0, 1, x or x′.`,
      `Decoder n → 2ⁿ: exactly one output active per input word; outputs are the minterms. OR the 1-rows for SOP. Encoder is the inverse; a priority encoder resolves simultaneous inputs.`,
      `Parity = XOR chain, n − 1 XOR gates; detects any odd number of bit errors but corrects none.`,
      `ROM = fixed AND plane (all minterms) + programmable OR. PLA = both planes programmable, product terms shared across outputs. PAL = programmable AND + fixed OR.`,
      `Timing: propagation delay t_pd is the longest time to a stable output; contamination delay t_cd is the shortest time to any change. Critical path = maximum summed t_pd.`,
      `Static-1 hazard: two adjacent 1s in different K-map groups with no shared group. Repair with the consensus term (algebraically redundant, electrically necessary).`,
      `Static-0 hazard: the POS dual, adjacent 0s in different sum groups; repair by adding the redundant sum factor.`,
      `Dynamic hazard: the output toggles several times when it should change once; appears in multi-level circuits with unequal inversion paths.`,
      `Function hazard: several inputs change and the function itself is 0 on an intermediate combination. No gate can fix it; sequence the inputs or clock the result.`,
      `Multi-output sharing (e.g. a common product term) cuts gates and literals but raises fan-out and can create cross-output hazards.`,
      `Delay arithmetic: sum t_pd along each path; levels alone do not determine the critical path, and arrival times can reorder it.`,
      `Trap list: carry ≠ overflow; borrow = NOT carry; MUX select order; decoder active level; minimal ≠ hazard-free; consensus does not fix function hazards; encoder needs priority.`,
      `Exam approach: identify the block (adder, subtractor, MUX, decoder, PLA, hazard), write its defining equations, trace one row, then check timing or hazard only if asked.`,
    ],
    recap: `Combinational circuits are Boolean functions made physical, and the chapter's skill is moving fluently between the three descriptions: expression, truth table and hardware block. The full adder is the atom of arithmetic (parity for the sum, majority for the carry), and chaining it gives ripple-carry addition whose only weakness is the serial carry. Carry-lookahead replaces that chain with generate and propagate signals computed in parallel, trading area for depth, a theme repeated by prefix adders and hybrid designs.

The same adder does subtraction through two's complement, with the carry out meaning no borrow, and it feeds comparators and overflow detection. The sign rules for overflow are worth memorising separately from carries because the two flags answer different questions.

Multiplexers and decoders are the universal glue. Shannon expansion turns any function into MUX wiring, and a decoder materialises all minterms once so that many functions cost only their OR gates. ROM, PLA and PAL are the same idea at industrial scale, distinguished by which plane is programmable and whether product terms can be shared.

Finally, timing: gates have propagation and contamination delays, the critical path sets the settling time, and reconvergent paths with unequal delays create hazards. The K-map detects static hazards by adjacency across groups, consensus terms repair the logic ones, and function hazards remain beyond any gate-level fix. The exam habit that ties it together: name the block, write its equations, trace a row, and only then worry about timing.`,
    code: {
      title: "Combinational blocks and hazards as executable checks",
      language: "python",
      code: `"""Combinational circuits, run as executable checks.

Pure standard library: full adders and ripple addition, a 4:1 MUX realising a
function, a decoder, and a discrete-time simulation of a static-1 hazard with
and without the consensus repair.
"""
from itertools import product


def full_adder(a, b, cin):
    """(sum, carry) -- parity and majority."""
    return a ^ b ^ cin, int(a + b + cin >= 2)


def ripple_add(a, b, n, cin=0):
    """Add two n-bit numbers; returns (value, carry out, bits)."""
    bits, carry = [], cin
    for i in range(n):
        s, carry = full_adder((a >> i) & 1, (b >> i) & 1, carry)
        bits.append(s)
    value = sum(bit << i for i, bit in enumerate(bits))
    return value, carry, bits


def ripple_sub(a, b, n):
    """A - B as A + ~B + 1: returns (bits value, carry out)."""
    value, carry, bits = ripple_add(a, (~b) & ((1 << n) - 1), n, 1)
    return value, carry, bits


def mux4(s1, s0, i0, i1, i2, i3):
    return [i0, i1, i2, i3][(s1 << 1) | s0]


def decoder3(value):
    """3-to-8 active-high decoder outputs."""
    return [1 if i == value else 0 for i in range(8)]


def simulate(inv_delay, and_delay, bridge, steps=16):
    """F = AC + A'B with A falling at t=2, B = C = 1.

    Returns the F waveform. Path delays: inverter then AND for A'C, AND for AC,
    one OR delay at the end.
    """
    A = [1 if t < 2 else 0 for t in range(steps)]

    def delayed(values, delay, pre=0):
        return [values[t - delay] if t - delay >= 0 else pre for t in range(steps)]

    Ainv = [1 - v for v in delayed(A, inv_delay, 1)]
    path1 = delayed([a & 1 for a in A], and_delay, 1)
    path2 = delayed([a & 1 for a in Ainv], and_delay, 0)
    bridge_path = [1] * steps if bridge else [0] * steps
    raw = [int(path1[t] or path2[t] or bridge_path[t]) for t in range(steps)]
    return delayed(raw, 1, 1)


# ---------------------------------------------------------------- checks

# Full adder against the definition on all rows.
for a, b, cin in product([0, 1], repeat=3):
    s, c = full_adder(a, b, cin)
    assert s == (a ^ b ^ cin)
    assert c == int(a + b + cin >= 2)

# Ripple addition.
value, carry, _ = ripple_add(5, 3, 4)
assert (value, carry) == (8, 0)
value, carry, _ = ripple_add(6, 13, 4)
assert (value, carry) == (3, 1)  # 19 mod 16 = 3, carry 1
assert ripple_add(15, 1, 4)[:2] == (0, 1)

# Subtraction: carry out 1 means A >= B.
assert ripple_sub(5, 3, 4)[:2] == (2, 1)
assert ripple_sub(3, 5, 4)[:2] == (14, 0)  # -2 in two's complement, borrow

# MUX realises F = sum(1,2,6,7) with selects A,B and data (C, C', 0, 1).
def target(a, b, c):
    return int((not a and not b and c) or (not a and b and not c) or (a and b))

for a, b, c in product([0, 1], repeat=3):
    assert mux4(a, b, c, 1 - c, 0, 1) == target(a, b, c)

# Decoder is a minterm generator.
for v in range(8):
    out = decoder3(v)
    assert sum(out) == 1 and out[v] == 1

# Hazard: a dip exists with inverter delay and no bridge; gone with bridge.
def dips(wave):
    return [t for t in range(len(wave)) if t >= 2 and wave[t] != wave[-1]]

assert dips(simulate(2, 1, False)), 'expected a glitch'
assert not dips(simulate(2, 1, True)), 'the consensus term should remove it'
assert not dips(simulate(0, 1, False)), 'no skew means no glitch'

print('full adder: verified on all 8 rows')
print('ripple 5 + 3 =', ripple_add(5, 3, 4)[:2], '| 6 + 13 =', ripple_add(6, 13, 4)[:2])
print('subtract: 5 - 3 =', ripple_sub(5, 3, 4)[:2], '| 3 - 5 =', ripple_sub(3, 5, 4)[:2])
print('4:1 MUX implements F with I = (C, C\\', 0, 1) on all rows')
print('3-to-8 decoder: one-hot minterm outputs verified')
print('hazard waveform (no bridge):', simulate(2, 1, False))
print('hazard waveform (consensus):', simulate(2, 1, True))
print('all combinational-circuit checks passed')
`,
      explanation: `This script verifies the chapter's blocks exhaustively: the full adder against parity/majority, ripple addition and subtraction (including the carry-means-no-borrow convention), a 4:1 MUX realising a chosen function on every row, a one-hot decoder, and a discrete-time hazard simulation where the same circuit dips to 0 without the consensus term and stays 1 with it. Each block asserts its claim, so a wrong select order or a forgotten borrow convention fails immediately.`,
    },
    diagram: {
      title: "Choosing a combinational building block",
      caption: "Start from the job, not from the gates; timing is the final check.",
      mermaid: `flowchart TD
S[What is the job?] --> A[Add or subtract]
S --> M[Select or route data]
S --> D[Decode or encode]
S --> F[Realise an arbitrary function]
S --> H[Verify timing]
A --> A1{Ripple or fast?}
A1 -->|Small n| A2[Ripple-carry adder]
A1 -->|Large n| A3[Carry-lookahead or prefix]
M --> M1[MUX or demultiplexer]
D --> D1[Decoder, encoder, priority encoder]
F --> F2{Many outputs?}
F2 -->|Yes| F3[Shared decoder or PLA]
F2 -->|No| F4[Gates, K-map or MUX]
H --> H1{Single input changes?}
H1 -->|Yes| H2[Static hazard: add consensus]
H1 -->|No| H3[Function hazard: sequence or clock]`,
    },
  },
  "gate-cs-digital-logic-sequential-circuits-flip-flops-registers-counters-fsms": {
    intro: `Up to now every circuit has been a pure function: the output depended only on the inputs in front of it. A sequential circuit breaks that rule on purpose. Its output depends on the inputs *and on the past*, because it contains memory. That single change is what makes computers possible: a register holds a value across time, a counter tracks how many events have happened, and a finite state machine remembers which part of a protocol it is in.

The memory element is the flip-flop. A latch is transparent while its control is high; a flip-flop samples only at a clock edge. From those primitives come registers, shift registers, counters and state machines. The design method is also new: you start from a state diagram, build a state table, choose an encoding and a flip-flop type, derive next-state logic with the same combinational tools as before, and finally check timing.

Timing is where sequential design gets serious. Setup and hold times impose conditions on the combinational logic between registers, and they determine the maximum clock frequency and whether a design can fail even at low speed. This chapter develops all of it: latches and flip-flops, timing analysis, registers and counters, Moore and Mealy machines, the FSM design procedure, state reduction and encoding, sequence detectors (with an interactive machine you can feed), and the standard exam traps.`,
    prereq: `This chapter assumes the digital-logic basics from earlier: gates, Boolean algebra, K-maps and combinational blocks. Use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Boolean algebra | Simplify a next-state expression | Use $X + X'Y = X + Y$ and consensus |
| K-maps | Read a next-state function from a table | Group 1s, including don't-cares for unused states |
| MUX/decoder | Recall that a MUX is a function generator | $Y = S'I_0 + SI_1$ |
| Binary counting | Increment and wrap a bit vector | $011 + 1 = 100$ |
| Two's complement | Interpret a signed state value | 4-bit $1010 = -6$ |
| Timing units | Convert ns, MHz | $f = 1/T$; $T = 10$ ns means 100 MHz |
| Tables | Read a state table row by row | Current state plus input gives next state and output |
| Graphs | Follow a directed state diagram | A doubled circle is an accepting state |

One warm-up in the chapter's own language: the next state is a Boolean function of the current state and the input, so every FSM is a combinational circuit with a feedback register. Keep that picture: everything you learned about hazards and delays now applies inside the loop.`,
    foundations: `Throughout, $Q$ is the present state of a memory element, $Q^{+}$ (or $Q_{next}$) the next state after the active clock edge, and $X$ the external input.

- **Sequential circuit:** outputs depend on inputs and stored state. It consists of a state register (flip-flops) plus combinational next-state and output logic.
- **Latch:** level-sensitive memory (transparent while enabled). **Flip-flop:** edge-triggered memory (samples on the rising or falling edge).
- **SR latch:** set/reset, with an invalid (both asserted) input. **D latch:** $Q^{+} = D$ while enabled.
- **Flip-flop characteristic equations:** D: $Q^{+} = D$; JK: $Q^{+} = JQ' + K'Q$; T: $Q^{+} = T \\oplus Q$; SR: $Q^{+} = S + R'Q$ (with $SR = 0$).
- **Excitation table:** the inverse, the input values needed to reach a desired next state (e.g. for JK, $0\\to1$ needs $J=1$).
- **Timing parameters:** $t_{su}$ setup, $t_h$ hold, $t_{cq}$ clock-to-Q, $t_{pd}$ combinational propagation, $t_{cd}$ contamination.
- **Setup constraint:** $T \\ge t_{cq} + t_{pd} + t_{su}$ (plus clock skew). **Hold constraint:** $t_{cq} + t_{cd} \\ge t_h$ (plus skew).
- **FSM:** a state diagram or state table. **Moore** output depends on the state only; **Mealy** output depends on state and input.
- **State encoding:** binary uses $\\lceil\\log_2 S\\rceil$ flip-flops; one-hot uses one per state; Gray and Johnson are between.
- **Counters:** ripple (asynchronous) chains flip-flops; synchronous updates all together. Mod-N counts N states; ring and Johnson counters shift a pattern.
- **Registers:** parallel load, shift left/right, serial in/out.
- **Clock edge conventions:** a bubble on the clock input means falling-edge (or active-low); a triangle means edge-triggered.`,
    concepts: [
      {
        title: "Memory from feedback: latches",
        body: `Memory needs no special component: two NOR gates cross-coupled hold a value.

**NOR SR latch.** $Q = (R + Q')'$ and $Q' = (S + Q)'$.

| S | R | result |
|---|---|---|
| 0 | 0 | hold (remember) |
| 1 | 0 | set: Q = 1 |
| 0 | 1 | reset: Q = 0 |
| 1 | 1 | forbidden: both outputs 0; the next state is unpredictable when released |

The forbidden input is not a value you can store; it is the one case where $Q$ and $Q'$ are not complements. The NAND version reverses the active level (inputs active-low).

**Gated D latch.** Add a control $E$: when $E = 1$, $Q$ follows $D$ (transparent); when $E = 0$, it holds. This is level-sensitive: while enabled, every change of $D$ passes through. That transparency is why a latch is not a flip-flop: cascaded latches on the same level can leak data through several stages at once.

**Why edge-triggering matters.** A flip-flop samples only at a clock edge, so its output changes once per cycle and the next-state logic has a full period to settle. Master–slave construction (two latches with opposite enables) is one classic way to get edge behaviour.

**State equations.** For the SR latch: $Q^{+} = S + R'Q$, with the constraint $SR = 0$. For the D latch: $Q^{+} = D$ while enabled, $Q^{+} = Q$ otherwise.

> **Common traps.** Mixing active-high and active-low inputs, and treating a latch as if it were edge-triggered (timing analysis differs).

**Quick self-check.** Starting from $Q = 0$ with $(S,R) = (1,0)$: $Q = 1$. Then $(0,0)$ holds $Q = 1$. Then $(0,1)$ resets it to 0.`,
      },
      {
        title: "Flip-flops and characteristic equations",
        body: `A flip-flop is an edge-triggered memory element. Four types cover the syllabus.

**D flip-flop.** $Q^{+} = D$ at the active edge. The simplest to use: whatever is on $D$ is captured.

**JK flip-flop.** $Q^{+} = JQ' + K'Q$.

| J | K | next |
|---|---|---|
| 0 | 0 | hold Q |
| 0 | 1 | reset 0 |
| 1 | 0 | set 1 |
| 1 | 1 | toggle Q′ |

The JK is an SR latch with the forbidden state resolved into a toggle, which is exactly what makes it useful for counters.

**T flip-flop.** $Q^{+} = T \\oplus Q$: toggle when $T = 1$, hold otherwise.

**SR flip-flop.** $Q^{+} = S + R'Q$ with $SR = 0$.

**Excitation tables** (the inverse direction, needed for design):
- D: to go to 1 set $D = 1$; to 0 set $D = 0$.
- JK: $0\\to0$: $J=0$; $0\\to1$: $J=1, K=x$; $1\\to0$: $K=1$; $1\\to1$: $J=0, K=x$ (or $J=x, K=0$).
- T: toggle if next differs from current, so $T = Q \\oplus Q^{+}$.

**Master–slave and race-around.** A level-triggered JK with the clock high can toggle repeatedly while the clock is high (race-around). Edge-triggered or master–slave devices avoid it. The exam may ask why the JK has a toggle mode but the gated latch misbehaves: the answer is edge versus level.

> **Common traps.** Confusing the characteristic table (given inputs → next state) with the excitation table (given transition → inputs), and forgetting that a JK with both inputs 1 inverts the stored bit.

**Quick self-check.** A JK with $J = K = 1$ alternates 0, 1, 0, 1 each edge; with $J = 1, K = 0$ it stays at 1 after one edge regardless of its start.`,
      },
      {
        title: "Timing: setup, hold and clock frequency",
        body: `Flip-flops have timing requirements, and they decide the maximum clock speed.

**Parameters.**
- $t_{su}$ (setup): data must be stable this long *before* the edge.
- $t_h$ (hold): data must stay stable this long *after* the edge.
- $t_{cq}$ (clock-to-Q): delay from the edge to the output changing.
- $t_{pd}$: worst-case delay through the combinational logic between registers.
- $t_{cd}$: shortest (contamination) delay of that logic.
- $t_{skew}$: difference in clock arrival times.

**Setup constraint (limits frequency).** The data launched at one edge must arrive and settle before the next edge:
$T \\ge t_{cq} + t_{pd} + t_{su} + t_{skew}$,
so $f_{max} = 1/T_{min}$.

**Hold constraint (limits correctness at any speed).** The next data must not arrive too early, before the same edge's hold window closes:
$t_{cq} + t_{cd} \\ge t_h + t_{skew}$.
Notice: the hold check does not contain $T$. Making the clock slower never fixes a hold violation.

\`\`\`widget
{"kind":"fftiming"}
\`\`\`

**Try it.** Drag D's transition into the shaded window: Q turns uncertain as soon as the change lands within $t_{su}$ before or $t_h$ after the edge. Stretch the clock period and watch the window stay put while the next edge moves away, which is why a slower clock can fix a setup violation but never a hold violation.

**Example.** $t_{cq} = 2$, $t_{pd} = 6$, $t_{su} = 1$, skew $= 0$: $T \\ge 9$ ns, so $f_{max} \\approx 111$ MHz. If the logic is pipelined into two halves of 3 ns, $T \\ge 6$ ns and $f_{max} \\approx 167$ MHz. If $t_h = 2$ and $t_{cq} + t_{cd} = 3$, the hold check passes (3 ≥ 2); a fast path ($t_{cd} = 0.5$) would need attention.

**Metastability.** If setup or hold is violated, the flip-flop output may hover between 0 and 1 for an unpredictable time. Synchronisers (two chained flip-flops) reduce the risk; they do not eliminate it in theory.

> **Common traps.** Forgetting skew, thinking a slower clock helps with hold violations, and mixing up $t_{pd}$ with the clock period.

**Quick self-check.** If $t_{cq} = 1$, $t_{pd} = 4$, $t_{su} = 0.5$, skew $= 0.5$, then $T \\ge 6$ ns and $f_{max} = 166.7$ MHz.`,
      },
      {
        title: "Registers and shift registers",
        body: `Registers group flip-flops under a common control; shift registers add movement.

**Parallel register.** An $n$-bit register of D flip-flops with an enable:
$Q_i^{+} = \\text{En} \\cdot D_i + \\text{En}' \\cdot Q_i$.
One clock edge loads or holds the whole word.

**Shift register.** Chain the flip-flops ($Q_i^{+} = Q_{i-1}$ for a right shift), optionally with mode control:
- **SISO** (serial in, serial out): a delay line.
- **SIPO** (serial in, parallel out): deserialiser, the receiver of a serial link.
- **PISO** (parallel in, serial out): serialiser.
- **Universal**: a 2-bit mode selects hold, shift left, shift right or parallel load:
  $Q_i^{+} = M_1M_0\\,D_i + M_1M_0'\\,Q_{i+1} + M_1'M_0\\,Q_{i-1} + M_1'M_0'\\,Q_i$.

**Counters from shift registers.**
- **Ring counter:** circulate a single 1. A 4-bit ring has 4 states ($1000 \\to 0100 \\to 0010 \\to 0001 \\to 1000$). It needs a valid initial state; all zeros is a lock-up state.
- **Johnson (twisted-ring) counter:** feed the complement back. A 4-bit Johnson has $2n = 8$ states ($0000 \\to 1000 \\to 1100 \\to 1110 \\to 1111 \\to 0111 \\to 0011 \\to 0001 \\to 0000$), which gives a cheap mod-8 counter with one inverter.

**Applications.** Serial communication, CRC generation (a linear feedback shift register), pseudo-random pattern generation (LFSR), and one-hot FSM state registers.

> **Common traps.** Bit order and shift direction (MSB-first versus LSB-first changes the transmitted string), ring counters locking at zero, and forgetting that a universal register's mode inputs are synchronous too.

**Quick self-check.** A 4-bit SIPO fed $1,0,1,1$ LSB-first ends with $Q = 1011$ after four edges, regardless of the initial content.`,
      },
      {
        title: "Counters: ripple, synchronous and mod-N",
        body: `Counters are the most common sequential circuit after registers.

**Asynchronous (ripple) counter.** Chain T flip-flops with $T = 1$, clocking each stage from the previous stage's $Q$. Each stage divides its input frequency by 2, so a 4-bit ripple counter divides by 16. It is cheap but the outputs do not change simultaneously: each stage waits for the previous one, and intermediate states like $1111 \\to 0000$ can be decoded incorrectly during the ripples. As a divider it is fine; as a source of parallel state it is risky.

**Synchronous counter.** All flip-flops share the clock; next-state logic computes when each bit toggles. For a binary up-counter with bits $Q_2Q_1Q_0$, the toggle conditions are $T_0 = 1$, $T_1 = Q_0$, $T_2 = Q_1Q_0$: bit $i$ flips when all lower bits are 1. It costs more gates but every output changes on the same edge.

**Mod-N counters.** A $k$-bit counter naturally has $2^{k}$ states; for mod $N < 2^{k}$ you detect state $N$ (or $N-1$) and reset or parallel-load. Unused states must be given transitions (or a reset) so the counter cannot lock up: a self-starting design. Example: mod-6 with 3 bits counts 000 to 101, then resets; states 110 and 111 should return to 000.

**Johnson and ring counters** use shift registers for cheap non-binary sequences (see the previous section).

> **Common traps.** Decoding a ripple counter mid-transition (glitches), forgetting unused-state lock-up, and mixing up "mod-N counts N states 0 to N−1" with "divides frequency by N" (they coincide for a simple counter but not for arbitrary sequences).

**Quick self-check.** A 4-bit ripple counter driven at 1 MHz has LSB output at 500 kHz and MSB at 62.5 kHz; it cycles through all 16 states once every 16 clock periods.`,
      },
      {
        title: "Finite state machines: Moore and Mealy",
        body: `A finite state machine (FSM) is the abstract model of a sequential circuit: a finite set of states $S$, a start state, an input alphabet, a transition function $\\delta(s, x)$, and an output function.

**Moore machine.** Output depends only on the state: $\\lambda(s)$. It is safe to decode because the output changes with the state, after the edge (one clock of latency).

**Mealy machine.** Output depends on state and input: $\\lambda(s, x)$. It reacts within the same cycle (no latency) but can produce glitches when the input is noisy, and generally needs fewer states.

\`\`\`widget
{"kind":"fsm","machine":"mod3"}
\`\`\`

**Try it.** Tick the mod-3 counter and watch the state cycle 0 → 1 → 2 → 0, then switch to the even-parity checker and feed 1, 0, 1: the state records the parity of the number of 1s seen, not their order. A machine with no inputs at all is just a counter driven by the clock.

**Representations.** State diagram (circles and labelled arrows), state table (rows states, columns inputs), and state-assigned table (binary codes). They are three views of $\\delta$ and $\\lambda$, and the exam may give any one and ask for another.

**Design questions.** How many states are needed (a sequence detector for a pattern of length $k$ can use $k$ or fewer with overlaps)? Moore or Mealy? Which encoding (binary, one-hot, Gray)? All three affect the flip-flop count and the next-state logic.

> **Common traps.** Drawing a Moore output on a transition (or a Mealy output on a state); forgetting the overlap transition in a detector; and treating "unused states" as don't-cares in a way that leaves the machine unable to recover.`,
      },
      {
        title: "The FSM design procedure",
        body: `The design procedure is a fixed pipeline; the hard parts are the specification and the encoding.

1. **Specify** the behaviour (a detector, a controller, a counter).
2. **Draw the state diagram** with outputs correctly placed (on states for Moore, edges for Mealy).
3. **Build the state table**: rows current states, columns inputs, entries next state (and output).
4. **Reduce** equivalent states if desired.
5. **Assign codes** (binary, one-hot, Gray).
6. **Choose flip-flops** and write the excitation table for each transition.
7. **Derive next-state and output logic** (K-map per flip-flop).
8. **Implement and verify**, including unused states.

**Example: overlapping Moore detector for "10".**
States: S0 (nothing useful), S1 (last bit was 1), S2 (saw 10, output 1).
Transitions: S0: 0→S0, 1→S1. S1: 0→S2, 1→S1. S2: 0→S0, 1→S1.
Encode S0=00, S1=01, S2=10 and use D flip-flops with state variables $Q_1Q_0$:

| $Q_1Q_0$ | X | $Q_1^{+}Q_0^{+}$ | Z |
|---|---|---|---|
| 00 | 0 | 00 | 0 |
| 00 | 1 | 01 | 0 |
| 01 | 0 | 10 | 0 |
| 01 | 1 | 01 | 0 |
| 10 | 0 | 00 | 1 |
| 10 | 1 | 01 | 1 |
| 11 (unused) | 0/1 | 00 | 0 |

K-maps give $D_1 = Q_1'Q_0X'$ and $D_0 = X(Q_1' + Q_0')$, and $Z = Q_1$. The unused state 11 is mapped to 00, so the machine recovers.

Trace $X = 101$: 00 → (1) 01 → (0) 10 with output 1 → (1) 01. ✓

> **Common traps.** Output taken combinationally from the input (that is Mealy, not Moore), unused states left as don't-cares in a way that locks the machine, and forgetting the overlap transition (after 10, a 1 returns to S1, not S0).

**Quick self-check.** With the equations above, the input 0 from state 10 returns to 00 and the output returns to 0 one edge later.`,
      },
      {
        title: "State reduction and equivalence",
        body: `Two states are **equivalent** if, for every input sequence, they produce the same output sequence. Equivalent states can be merged without changing the machine's behaviour, reducing flip-flop count.

**Partition refinement** decides equivalence mechanically:
1. Start with a partition by output (Moore) or by output row (Mealy).
2. Split each block: two states stay together only if, for every input, their next states are in the same block.
3. Repeat until no block splits. The final blocks are the equivalence classes.

**Example.** States A, B, C, D with $X = 0, 1$:

| state | X=0 | X=1 | Z |
|---|---|---|---|
| A | B | C | 0 |
| B | D | A | 0 |
| C | B | C | 1 |
| D | D | A | 0 |

$P_0$ by output: $\\{A, B, D\\}, \\{C\\}$.
$P_1$: A goes to $(B, C)$ (blocks 1, 2), B goes to $(D, A)$ (block 1, 1), D goes to $(D, A)$ (1, 1). So A splits off: $\\{A\\}, \\{B, D\\}, \\{C\\}$.
$P_2$: B and D both go to $(B, A)$ now, and A goes to $(B, C)$: no further split. Result: $\\{A\\}, \\{B, D\\}, \\{C\\}$: merge B and D, giving a 3-state machine.

**Implication tables** do the same by hand: mark pairs with different outputs, then propagate "if (A,B) were equivalent then (nextA, nextB) must be". Equivalent states are useful for minimal hardware, but one-hot encodings sometimes deliberately keep unreduced states for speed.

> **Common traps.** Same output now but different futures (not equivalent), and in Mealy machines the output lives on transitions, so compare (state, input) pairs, not just states.

**Quick self-check.** In the table above, B and D are equivalent because both outputs are 0 and both go to D on 0 and A on 1.`,
      },
      {
        title: "Sequence detectors",
        body: `A sequence detector is the canonical FSM exercise: output 1 whenever the last $k$ inputs spell a target pattern.

**The state is the matched prefix length.** For pattern 1011, states $S_0 \\dots S_4$ mean "the longest suffix that is a prefix of the pattern has length 0 … 4". On each input, extend the match and fall back to the longest suffix that is still a prefix. That fallback is what makes the detector *overlapping*: after 1011, a 0 goes to $S_2$ (suffix "10"), not $S_0$.

\`\`\`widget
{"kind":"fsm"}
\`\`\`

**Try it.** Feed 1, 0, 1, 1 in the 1011 detector: the output asserts in $S_4$. Then feed 0 and watch the state go to $S_2$ instead of $S_0$, and feed 1 to land back in $S_4$ after two more bits. Compare with the even-parity machine, where every 1 flips the state.

**Moore versus Mealy.** The Moore detector outputs from the state (latency one clock, glitch-free decoding). A Mealy detector puts the output on the transition that completes the pattern, needing only $k$ states (the final state can be merged with a prefix state) but producing the output combinationally with the input. GATE questions often ask for the minimum number of states: Moore needs $k+1$ for a $k$-bit pattern in the worst case (with overlaps it can be fewer after reduction), Mealy needs at most $k$.

**Non-overlapping variant.** On a match, reset to $S_0$ instead of keeping the suffix: the same machine with different fallback edges.

> **Common traps.** Forgetting overlap transitions, drawing the output on the wrong edge (Moore output on a transition), and assuming the minimum state count is always $k+1$: it is an upper bound, and reduction can do better.

**Quick self-check.** For the pattern 11 with overlap, two states suffice: $S_0$ (no trailing 1) and $S_1$ (trailing 1); 1 from $S_1$ outputs and stays $S_1$.`,
      },
      {
        title: "State encodings",
        body: `The state encoding changes the hardware even when the abstract machine is fixed.

**Binary:** $\\lceil \\log_2 S \\rceil$ flip-flops for $S$ states. Fewest bits, but the next-state logic is a dense function of several variables.

**One-hot:** $S$ flip-flops, exactly one set at a time. More bits, but each next-state equation is often just a sum of incoming transitions, and the output is a single state bit. Popular in FPGAs, where flip-flops are abundant and wide logic is expensive.

**Gray:** adjacent states differ in one bit, which matters for asynchronous inputs and low-power designs (fewer transitions).

**Johnson:** $n$ flip-flops produce $2n$ states by shifting a pattern with the complement fed back; cheap for small moduli.

**Comparison for mod-6.** Binary: 3 flip-flops. One-hot: 6. Johnson with 3 flip-flops gives exactly 6 states. Gray is not usable here without a custom sequence. So the "best" count is 3 for binary/Johnson and 6 for one-hot, but one-hot often has the simplest next-state equations and the fastest critical path.

**Counting rules.** Number of flip-flops: binary $\\lceil\\log_2 S\\rceil$, one-hot $S$, Johnson $n$ with $S = 2n$, ring $n$ with $S = n$. Unused binary codes ($2^{\\lceil\\log_2 S\\rceil} - S$ of them) must be handled.

> **Common traps.** Assuming one-hot always uses more hardware (it uses more flip-flops but often fewer gates), and forgetting that unused binary states need transitions.

**Quick self-check.** For 10 states: binary needs 4 flip-flops, one-hot 10, and a Johnson counter 5 flip-flops (2n = 10).`,
      },
      {
        title: "Metastability and clock-domain crossings",
        body: `A flip-flop sampled exactly at its clock edge can enter **metastability**: its output hovers between 0 and 1 for an unpredictable time before resolving. This happens when setup or hold time is violated, typically because the data comes from an unrelated clock domain or an asynchronous input.

**Why it cannot be removed, only made unlikely.** The resolving time is governed by the energy difference between the two stable states; with a random arrival time there is always a nonzero probability of a long resolve. Mean time between failures grows exponentially with the settling time available.

**The two-flop synchroniser.** Pass the asynchronous signal through two flip-flops on the destination clock before using it. The first may go metastable; the second samples after a full clock period, by which time the probability of remaining metastable is tiny. The MTBF formula is roughly
$\\text{MTBF} = \\frac{e^{t_r/\\tau}}{T_0 f_{clk} f_{data}}$,
so the reliability improves exponentially with the extra settling time $t_r$.

**Multi-bit signals are the trap.** Putting a synchroniser on each bit of a bus is unsafe: bits may resolve in different cycles, producing a value that never existed. Use Gray coding for counters (one bit changes at a time), a handshake (data stable, request toggled, acknowledged), or an asynchronous FIFO with Gray pointers.

**Clock-domain crossings** appear whenever two parts of a design use different clocks. The exam may ask for the minimum number of synchroniser stages (usually 2), or why a single flop is insufficient, or which crossing technique fits a bus.

> **Common traps.** Believing a synchroniser makes metastability impossible, and synchronising a multi-bit bus bit by bit.

**Quick self-check.** A button input (asynchronous) needs at least a two-flop synchroniser before it enters FSM logic; a 16-bit counter crossing domains should use Gray code or a FIFO, not 16 separate synchronisers.`,
      },
      {
        title: "A sequential design checklist",
        body: `Before an exam answer or a design review, run through this list.

**Model and states.**
- Moore or Mealy? Output on the state or on the transition?
- Is the start state drawn, and does every state have an outgoing transition for every input?
- Overlapping or non-overlapping matching?
- Are unused states recovered (self-starting) or left as don't-cares?

**Encoding and flip-flops.**
- Binary ($\\lceil\\log_2 S\\rceil$), one-hot ($S$), Gray, Johnson ($2n$)?
- D, JK, T or SR, and the correct excitation table for each?
- Is the state register the only memory, or are there latches hiding in the combinational logic?

**Timing.**
- Setup: $T \\ge t_{cq} + t_{pd} + t_{su} + t_{skew}$?
- Hold: $t_{cq} + t_{cd} \\ge t_h + t_{skew}$ (independent of $T$)?
- Clock edges and active levels consistent across all devices?
- Asynchronous inputs synchronised with two flops? Multi-bit crossings handled by Gray/handshake/FIFO?

**Counters and registers.**
- Modulus and unused-state handling?
- Ripple versus synchronous, and whether the outputs are decoded during transitions?
- Shift direction and bit order?

**Exam habits.**
- Count the flip-flops first: it usually eliminates two options.
- For a state-diagram question, trace one input string through each option.
- For a timing question, draw the waveform edge by edge rather than trusting a formula.
- For an FSM design question, write the state table before the equations.

> **Common trap.** Answering the question you expected instead of the one asked: "minimum number of states" and "minimum number of flip-flops" are different questions with different answers (state reduction helps the first; encoding helps the second).

**Quick self-check.** A mod-5 counter needs 3 flip-flops in binary, 5 in one-hot; the binary version has 3 unused states that must be handled.`,
      },
    ],
    worked: [
      {
        title: "Analysing the NOR SR latch",
        body: `Analyse the cross-coupled NOR latch.

Gates: $Q = (R + Q')'$, $Q' = (S + Q)'$. Characteristic equation: $Q^{+} = S + R'Q$.

| S | R | $Q$ (before) | $Q^{+}$ |
|---|---|---|---|
| 0 | 0 | 0 | 0 (hold) |
| 0 | 0 | 1 | 1 (hold) |
| 1 | 0 | 0/1 | 1 (set) |
| 0 | 1 | 0/1 | 0 (reset) |
| 1 | 1 | 0/1 | 0 (invalid) |

**Why 11 is invalid.** With $S=R=1$, both outputs are forced to 0, violating $Q' = \\overline{Q}$. When the inputs return to 00 simultaneously, the feedback loop resolves to whichever gate is faster: the next state is unpredictable, and in real hardware it may even oscillate. Design rules forbid $SR = 1$ (the gated version uses $S \\cdot R = 0$ as a constraint).

**Hold state is genuine memory.** With $S=R=0$, each output feeds the other: the pair is bistable and keeps its value indefinitely as long as power is on. This is the whole idea of a latch.

**Active-low variant.** The NAND latch has the opposite convention: 00 is the forbidden input and 11 holds.

**Lesson.** Memory = feedback + a stable pair of states; the forbidden input is where the feedback has no consistent solution.`,
      },
      {
        title: "Maximum clock frequency",
        body: `Compute the maximum clock frequency for a register-to-register path with
$t_{cq} = 2$ ns, $t_{pd} = 5$ ns, $t_{su} = 1$ ns, $t_h = 1.5$ ns, $t_{cd} = 0.8$ ns, skew $= 0.3$ ns.

**Setup (frequency):**
$T \\ge t_{cq} + t_{pd} + t_{su} + t_{skew} = 2 + 5 + 1 + 0.3 = 8.3$ ns,
so $f_{max} = 1/8.3\\text{ ns} \\approx 120.5$ MHz.

**Hold (correctness at any speed):**
$t_{cq} + t_{cd} = 2.8 \\ge t_h + t_{skew} = 1.8$. ✓ No hold violation.

**What if the skew were 1.2 ns (clock arriving late at the second register)?**
Setup: $T \\ge 2+5+1+1.2 = 9.2$ ns (slower). Hold: $2.8 \\ge 1.5+1.2 = 2.7$: barely passes. Negative skew would do the reverse: faster clock but risk of a hold failure.

**What if the hold check failed?**
Adding delay to the data path (buffers) or reducing skew fixes it. Slowing the clock does nothing: the hold equation has no $T$.

**Lesson.** Setup sets the maximum frequency; hold sets a minimum path delay. Both are checked separately, and skew enters both with different signs.`,
      },
      {
        title: "The JK flip-flop: toggle mode and race-around",
        body: `Explain the JK flip-flop's toggle mode and the race-around problem.

**Characteristic equation:** $Q^{+} = JQ' + K'Q$.

- $J = K = 0$: $Q^{+} = Q$ (hold).
- $J = 1, K = 0$: $Q^{+} = Q' + Q = 1$ (set).
- $J = 0, K = 1$: $Q^{+} = 0$ (reset).
- $J = K = 1$: $Q^{+} = Q'$ (toggle).

Starting from $Q = 0$ with $J = K = 1$, successive edges give $0, 1, 0, 1$: a T flip-flop is exactly a JK with $J = K = T$.

**Race-around.** A level-triggered JK built from a gated latch can, while the clock is high, toggle more than once: the output feeds back and the enable is still active, so the final value depends on the gate delays – the output "races around" the loop. The fix is edge-triggering (master–slave or edge-detection), not a wider clock.

**Excitation table** (for design): to force $0 \\to 0$ use $J = 0$; $0 \\to 1$ use $J = 1$; $1 \\to 0$ use $K = 1$; $1 \\to 1$ use $J = K = 0$ (don't-cares allowed).

**Lesson.** Level sensitivity plus feedback means the number of toggles per clock depends on delay; edge-triggering makes it exactly one.`,
      },
      {
        title: "Ripple versus synchronous counters",
        body: `Compare a 4-bit ripple-counter and a synchronous one, both clocked at 8 MHz.

**Ripple (asynchronous).** Each T flip-flop is clocked by the previous stage's $Q$, so it divides by 2:

| output | frequency |
|---|---|
| Q0 | 4 MHz |
| Q1 | 2 MHz |
| Q2 | 1 MHz |
| Q3 | 0.5 MHz |

The state cycles through all 16 values once per 16 clock periods. If each flip-flop has a 5 ns delay, the last output settles 20 ns after the edge, so the counter supports at most about $1/(4\\cdot5\\text{ ns}) = 50$ MHz, and its parallel outputs are not valid simultaneously during the ripple.

**Glitch on decoding.** On the transition $0111 \\to 1000$, the stages fall in order: $0110$, then $0100$, then $0000$, then $1000$. A decoder for the state 0100 (the count 4) pulses mid-transition, even though the counter never "was" 4. A synchronous counter updates all bits from the same edge and does not show these intermediate states; a registered decoder removes the remaining hazards.

**Synchronous.** Common clock, next-state logic: bit $i$ toggles when all lower bits are 1. It needs more gates but has one clock period of delay total, not $n$ cumulative delays.

> **Common traps.** Treating the ripple counter's outputs as a stable state word, and assuming a synchronous counter is automatically glitch-free (skew plus decoding can still glitch unless the output is registered).

**Quick self-check.** At 8 MHz, Q3 completes one period every 2 µs? $1/0.5\\text{ MHz} = 2\\,\\mu s$: yes.`,
      },
      {
        title: "A self-starting mod-6 counter",
        body: `Design a mod-6 counter (states 0 to 5) from a 3-bit binary counter.

**Plain 3-bit counter sequence:** 000, 001, 010, 011, 100, 101, 110, 111, then 000.

**To keep only 0–5:** detect the terminal count 101 (5) and force the next state to 000. Then the register sequence is exactly 000 → 001 → … → 101 → 000, and the unused states 110 and 111 must also be steered to 000. All unused states recover, so the counter is self-starting.

(If instead you decode 110 and reset on it, the register spends one clock in state 110 before returning to 000: the *visible* count is still 0–5, but the state graph has a seventh vertex. Decoding the terminal count avoids that extra state.)

**Alternative:** parallel-load 000 when the count reaches 110, which avoids relying on the carry path.

**Why not simply use the don't-cares 110, 111 in the next-state K-map?** If you map them as don't-cares, the minimiser may choose transitions like 110 → 101 or 111 → 110, which still eventually reach the valid loop, but it may also choose a closed loop among unused states (for example 110 ↔ 111), which would lock forever. Explicit recovery transitions prevent that.

**Outputs:** the count itself, or a terminal-count pulse when the state is 101. The pulse lasts one clock; if the state 110 exists for one clock before the reset, decoding 6 would also produce a pulse, so decode 5 or register the output.

**Flip-flop count:** 3 (binary), though only 6 of the 8 states are used. One-hot would need 6 flip-flops.

> **Common traps.** Lock-up through unused states, and a reset that creates an extra transient state in the output.

**Quick self-check.** After reset, the counter takes 6 clock periods to return to 000, so it divides the clock by 6.`,
      },
      {
        title: "Reducing a five-state machine",
        body: `Reduce this state table:

| state | X=0 | X=1 | Z |
|---|---|---|---|
| A | B | C | 0 |
| B | D | A | 0 |
| C | E | B | 1 |
| D | D | A | 0 |
| E | E | B | 1 |

**Step 1, split by output:** $P_0 = \\{A, B, D\\}, \\{C, E\\}$.

**Step 2, refine by next-state blocks:**
- $A \\to (B, C) = (\\text{block 1}, \\text{block 2})$: straddles both, so A must leave the first block.
- $B \\to (D, A) = (1, 1)$, $D \\to (D, A) = (1, 1)$: B and D stay together.
- $C \\to (E, B) = (2, 1)$, $E \\to (E, B) = (2, 1)$: C and E stay together.
So $P_1 = \\{A\\}, \\{B, D\\}, \\{C, E\\}$.

**Step 3, refine again:** A goes to $(\\{B,D\\}, \\{C,E\\})$; B and D both go to $(\\{B,D\\}, \\{A\\})$; C and E both go to $(\\{C,E\\}, \\{B,D\\})$. No block splits: stable.

**Merged machine (3 states):** $\\{A\\}$, $\\{B,D\\}$, $\\{C,E\\}$ with the same transitions inside each class and outputs 0, 0, 1.

**Benefit:** 3 states need 2 flip-flops instead of $\\lceil\\log_2 5\\rceil = 3$. The cost is the reduction work; one-hot encoding might deliberately skip it.

**Lesson.** Partition refinement is just "same output now, and same block next, for every input", repeated to a fixed point.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). Which device is edge-triggered rather than level-sensitive?

(A) D latch
(B) JK flip-flop
(C) Gated SR latch
(D) Transparent latch`,
        answer: `The correct choice is **(B)**.

A flip-flop samples only at a clock edge; a latch is transparent while its enable is high. (A), (C) and (D) are all latches (the transparent latch is the D latch). Trap: "flip-flop" and "latch" are often used loosely in prose, but in timing questions the distinction decides whether data can leak through in the same cycle.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A JK flip-flop has J = K = 1 and currently Q = 0. After the next clock edge, Q is

(A) 0
(B) 1
(C) undefined
(D) toggles twice`,
        answer: `The correct choice is **(B): 1**.

With J = K = 1 the JK toggles: $Q^{+} = JQ' + K'Q = Q'$, so 0 becomes 1 (and 1 would become 0). (A) would be the hold mode (J = K = 0). (C) is the SR latch's forbidden 11 case, which the JK resolves into a toggle. (D) is the race-around bug of a level-triggered construction, not of an edge-triggered flip-flop.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). For a register-to-register path, the setup constraint on the clock period is

(A) $T \\ge t_{cq} + t_{pd} + t_{su} + t_{skew}$
(B) $T \\ge t_{cq} + t_{cd} + t_h$
(C) $T \\ge t_{su} + t_h$
(D) $T \\le t_{cq} + t_{pd}$`,
        answer: `The correct choice is **(A)**.

The launch edge takes $t_{cq}$ to change Q, the logic takes up to $t_{pd}$, and the capture register needs the data stable $t_{su}$ before the next edge; skew eats margin. (B) is the hold check (and contains the wrong parameters). (C) ignores the logic and clock-to-Q. (D) is backwards and would make faster logic require a slower clock.

Trap: keep the setup and hold inequalities separate; only setup contains $T$.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A hold-time violation is best fixed by

(A) decreasing the clock frequency
(B) adding delay to the data path or reducing clock skew
(C) increasing the clock frequency
(D) removing the capture flip-flop`,
        answer: `The correct choice is **(B)**.

The hold check is $t_{cq} + t_{cd} \\ge t_h + t_{skew}$: it contains no clock period, so slowing the clock (A) does nothing. Too-fast data or too much skew must be countered with extra path delay (buffers) or less skew. (C) makes setup worse, and (D) changes the architecture. Trap: hold violations are the ones that do not go away when you slow down.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A 4-bit ripple counter is clocked at 1 MHz. The frequency at its MSB output is

(A) 500 kHz
(B) 125 kHz
(C) 62.5 kHz
(D) 1 MHz`,
        answer: `The correct choice is **(C): 62.5 kHz**.

Each of the 4 stages divides by 2, so the MSB is $10^6/2^4 = 62500$ Hz. (A) is after one stage, (B) after three, (D) the clock itself. Trap: the division factor is $2^{n}$, and the ripple delay (not the frequency division) limits how fast the clock may run.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). In a Moore machine the output depends on

(A) the input only
(B) the state only
(C) state and input
(D) the clock only`,
        answer: `The correct choice is **(B)**.

Moore outputs are attached to states, so they change only at clock edges and are glitch-free to decode. (C) is a Mealy machine. (A) is a combinational circuit. (D) confuses the state update with the output function.

Trap: in a state diagram, a Moore output is written inside the circle, a Mealy output on the arrow.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A Moore machine detects the pattern 101 with overlap. The minimum number of states is

(A) 2
(B) 3
(C) 4
(D) 5`,
        answer: `The correct choice is **(C): 4**.

States track the matched prefix: S0 (nothing), S1 ("1"), S2 ("10"), S3 ("101", output 1). S3 cannot be merged with a prefix state because its output differs. (B) 3 is what a Mealy version needs (the output can live on the completing transition). Trap: Moore generally needs one more state than Mealy for the same pattern, and overlap can reduce the count but here does not below 4.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). An 8-state FSM is implemented with one-hot encoding. How many flip-flops are used?

(A) 3
(B) 4
(C) 8
(D) 16`,
        answer: `The correct choice is **(C): 8**.

One-hot uses one flip-flop per state. (A) is the binary minimum $\\lceil\\log_2 8\\rceil = 3$. One-hot spends more flip-flops but usually has simpler next-state equations and faster paths. Trap: "minimum flip-flops" is binary encoding, not one-hot.
`,
      },
      {
        question: `GATE-style written question (2 marks). Explain why a D latch is not a substitute for a D flip-flop in a shift register. Illustrate with a two-stage example.`,
        answer: `A D latch is transparent while its enable is high: any change on D passes straight to Q. A D flip-flop samples only at the edge, so Q changes once per clock.

Two latches in series with the same enable would both be transparent at once, so a new bit could propagate through both stages in the same clock phase instead of advancing one stage. A shift register needs each stage to capture the previous stage's old value exactly once, which edge-triggering guarantees.

The classic fix is the master–slave pair: two latches with opposite enables (one transparent while the clock is high, the other while low), which together behave like an edge-triggered device.

Trap: cascading latches with a common enable is a common "works in simulation, fails in timing" bug.
`,
      },
      {
        question: `GATE-style written question (2 marks). A register path has $t_{cq} = 1.5$ ns, $t_{pd} = 4$ ns, $t_{su} = 0.8$ ns, $t_h = 0.6$ ns, $t_{cd} = 0.4$ ns and skew $= 0.2$ ns.
(a) Find the minimum clock period and maximum frequency.
(b) Check hold.
(c) If the logic is pipelined into two equal halves, find the new maximum frequency.`,
        answer: `(a) $T \\ge 1.5 + 4 + 0.8 + 0.2 = 6.5$ ns, so $f_{max} = 1/6.5\\text{ ns} \\approx 153.8$ MHz.

(b) $t_{cq} + t_{cd} = 1.9 \\ge t_h + t_{skew} = 0.8$. ✓ No hold violation.

(c) Each half has $t_{pd} = 2$ ns: $T \\ge 1.5 + 2 + 0.8 + 0.2 = 4.5$ ns, so $f_{max} \\approx 222.2$ MHz. Pipelining trades latency (one extra cycle) and area (one more register) for frequency.

Trap: skew appears in both inequalities with different signs depending on its direction, and the hold check never uses $T$.
`,
      },
      {
        question: `GATE-style written question (2 marks). Design a Moore detector for 10 with overlap: state diagram, state table with binary codes, and next-state equations with D flip-flops.`,
        answer: `States: S0 (no useful suffix), S1 (last bit 1), S2 (saw 10, output 1).
Transitions: S0: 0→S0, 1→S1; S1: 0→S2, 1→S1; S2: 0→S0, 1→S1.

Encode S0 = 00, S1 = 01, S2 = 10 (Q1Q0). Table ($Q_1Q_0$, X → next):

| state | X=0 | X=1 |
|---|---|---|
| 00 | 00 | 01 |
| 01 | 10 | 01 |
| 10 | 00 | 01 |
| 11 | 00 | 00 (recovery) |

K-map results: $D_1 = Q_1'Q_0X'$ and $D_0 = X(Q_1' + Q_0')$, output $Z = Q_1$.
Trace 101: 00 → 01 → 10 (Z=1) → 01. ✓

Trap: after 10, a 1 must return to S1 (overlap), not S0; and unused state 11 is given a recovery transition.
`,
      },
      {
        question: `GATE-style written question (2 marks). Reduce the state table and give the merged machine.

| state | X=0 | X=1 | Z |
|---|---|---|---|
| A | B | C | 0 |
| B | B | D | 1 |
| C | A | C | 0 |
| D | B | D | 1 |`,
        answer: `Partition by output: $P_0 = \\{A, C\\}, \\{B, D\\}$.

Refine: A → (B, C) = (block 2, block 1); C → (A, C) = (block 1, block 1) ⇒ A and C split. B → (B, D) = (2, 2); D → (B, D) = (2, 2) ⇒ B and D stay together.

$P_1 = \\{A\\}, \\{C\\}, \\{B, D\\}$; refining again gives the same blocks (B, D both go to block {B,D} on either input). Merge B and D into one state (call it BD), yielding 3 states:

A: 0→BD, 1→C, Z=0; C: 0→A, 1→C, Z=0; BD: 0→BD, 1→BD, Z=1.

Trap: comparing only current outputs is not enough; equivalence needs equal next-state blocks for every input too.
`,
      },
      {
        question: `GATE-style written question (2 marks). A 4-bit ring counter starts at 1000, and a 4-bit Johnson counter starts at 0000.
(a) List the ring states and its period.
(b) List the Johnson states and its period.
(c) Why does the ring counter need a valid initial state?`,
        answer: `(a) Ring (circulate one 1): 1000 → 0100 → 0010 → 0001 → 1000. Period 4.

(b) Johnson (shift with the complement of the last bit fed back): 0000 → 1000 → 1100 → 1110 → 1111 → 0111 → 0011 → 0001 → 0000. Period 8.

(c) Because 0000 is a fixed point of the ring shift: once all flip-flops are zero, the counter never leaves. It must be initialised, or the logic must force a 1 on startup (self-starting variant). The Johnson counter has no such bad state here: all 16 codes split into two 8-cycles, and 0000 is on one of them.

Trap: a ring counter of n bits has n valid states out of $2^{n}$; the rest are invalid and need recovery.
`,
      },
      {
        question: `GATE-style written question (2 marks). A button signal from the outside world enters a chip running at 100 MHz.
(a) Why is a single flip-flop not enough?
(b) What does a two-flop synchroniser do, and what does it not guarantee?
(c) How should a 16-bit counter cross into this clock domain?`,
        answer: `(a) The button is asynchronous: it can change within the setup/hold window, leaving the flop metastable for an unpredictable time; a single flop propagates that uncertainty into the logic.

(b) The first flop may go metastable; the second samples after one full period, giving the first time to resolve. It reduces the probability of failure exponentially (MTBF grows with the settling time), so it does not guarantee zero metastability, and it adds one or two cycles of latency.

(c) Not with 16 independent synchronisers: bits can resolve in different cycles and produce a value that never existed. Use a Gray-coded counter (one bit changes at a time), a handshake (request/acknowledge), or an asynchronous FIFO with Gray pointers.

Trap: a synchroniser is safe for a single bit; buses need a coherent crossing scheme.
`,
      },
    ],
    cheat: [
      `Sequential = memory: outputs depend on inputs and state. Structure: state register plus next-state logic plus output logic.`,
      `Latch = level-sensitive (transparent while enabled); flip-flop = edge-triggered (samples at the edge). Cascading latches on one enable leaks through several stages.`,
      `SR latch (NOR): Q⁺ = S + R′Q, with SR = 0 forbidden (both outputs 0, unpredictable on release). The NAND version is active-low (00 forbidden).`,
      `D latch: Q⁺ = D while enabled, holds otherwise. D flip-flop: Q⁺ = D at the edge.`,
      `Characteristic equations: D: Q⁺ = D. JK: Q⁺ = JQ′ + K′Q (00 hold, 01 reset, 10 set, 11 toggle). T: Q⁺ = T ⊕ Q. SR: Q⁺ = S + R′Q.`,
      `Excitation tables (design direction): D = Q⁺; T = Q ⊕ Q⁺; JK: 0→1 needs J = 1, 1→0 needs K = 1, 1→1 uses J = 0, 0→0 uses K = 0 (the other input is a don't-care).`,
      `Setup: T ≥ t_cq + t_pd + t_su + t_skew. Hold: t_cq + t_cd ≥ t_h + t_skew. Only setup contains T; slowing the clock never fixes a hold violation.`,
      `Maximum frequency f_max = 1/T_min. Pipelining inserts registers to shorten the longest path, trading latency and area for speed.`,
      `Metastability follows a setup/hold violation. A two-flop synchroniser reduces the failure probability exponentially (MTBF grows with settling time); it never guarantees zero.`,
      `Clock-domain crossing: synchronise single bits; for buses use Gray code (one bit changes), a handshake, or an asynchronous FIFO. Never one synchroniser per bit.`,
      `Registers: parallel load Qᵢ⁺ = En·Dᵢ + En′·Qᵢ. Shift register: Qᵢ⁺ = Qᵢ₋₁ (direction and bit order matter).`,
      `Ring counter: n states circulating one 1; all-zero is a lock-up, so it needs a valid initialisation. Johnson: 2n states with the complement fed back (one inverter).`,
      `Counters: ripple divides by 2 per stage but the parallel outputs are skewed and can glitch when decoded. Synchronous counters update together with next-state logic.`,
      `Mod-N: force the next state at the terminal count, and give every unused state a recovery transition so the counter is self-starting.`,
      `FSM = state register plus combinational next-state and output logic. Moore output depends on the state; Mealy on state and input (faster, fewer states, glitch-prone).`,
      `FSM design: specification → state diagram → state table → reduce → encode → choose flip-flops → excitation table → K-maps for next state and output → circuit → check unused states.`,
      `State reduction by partition refinement: equivalent means same output and equivalent next-state blocks for every input, repeated to a fixed point.`,
      `Encodings: binary ⌈log₂S⌉ flip-flops; one-hot S; Johnson n for 2n states; ring n for n states; Gray when adjacent states should differ in one bit.`,
      `Sequence detectors: state = length of the matched prefix; overlap transitions use the longest suffix that is still a prefix. Moore usually needs one more state than Mealy.`,
      `Unused states: never treat them as don't-cares without checking that the machine cannot lock into a closed loop outside the valid states.`,
      `Trap list: latch ≠ flip-flop; setup ≠ hold; Moore adds a cycle of latency; one-hot is not minimum flip-flops; a synchroniser is not a bus solution; ripple outputs are not simultaneous.`,
      `Exam approach: count flip-flops first, trace one input string through the options, draw the edge-by-edge waveform for timing, and always test the unused states.`,
    ],
    recap: `Sequential circuits add memory, and with it the notion of state. The primitive is the latch, built from cross-coupled gates: feedback plus a stable pair of outputs. Level-sensitive latches are simple but transparent, so practical designs use edge-triggered flip-flops, whose characteristic equations (D, JK, T, SR) and excitation tables convert a desired transition into the required inputs.

From flip-flops come registers, shift registers and counters. Counters show the recurring theme of this chapter: the cheap version (ripple) is slow and glitch-prone, the fast version (synchronous) costs logic. Mod-N designs must handle unused states or they can lock up, and ring/Johnson counters show how shift registers generate sequences with almost no logic.

Finite state machines are the general model: a state register plus next-state and output logic. Moore outputs depend on the state, Mealy on state and input. The design procedure is a pipeline from specification to state diagram, table, reduction, encoding, excitation, K-maps and circuit, and it reuses all the combinational skills of the previous chapter. Sequence detectors make the overlap logic concrete: the state tracks the longest matched prefix, and the fallback transitions are where most errors happen.

Timing closes the loop. Setup constraints set the maximum clock frequency, hold constraints are independent of it, and metastability makes asynchronous inputs a probabilistic problem that synchronisers only mitigate. The exam habits that matter: count flip-flops, trace one input string, draw the waveform edge by edge, and check what happens in the unused states.`,
    code: {
      title: "Sequential circuits as executable checks",
      language: "python",
      code: `"""Sequential circuits, run as executable checks.

Pure standard library: latch and flip-flop next-state functions, a self-starting
mod-6 counter, a 1011 sequence detector, and a clock-period calculation.
"""


def sr_next(s, r, q):
    """NOR SR latch: Q+ = S + R'Q, with SR = 0 forbidden (returns None)."""
    if s and r:
        return None
    return int(bool(s) or (not r and bool(q)))


def jk_next(j, k, q):
    """JK characteristic equation Q+ = JQ' + K'Q."""
    return int((bool(j) and not q) or (not k and q))


def t_next(t, q):
    """T flip-flop toggles when T = 1."""
    return int(bool(t) != bool(q))


def d_next(d, q):
    """D flip-flop simply captures D (q is unused but kept for symmetry)."""
    return int(bool(d))


def mod6_next(q):
    """3-bit counter kept in 0..5: after 5 comes 0, and 6, 7 recover to 0."""
    return 0 if q >= 5 else q + 1


def mod6_cycle(start):
    """Transient states, then the repeating loop."""
    q, seen = start, []
    while q not in seen:
        seen.append(q)
        q = mod6_next(q)
    return seen


def mod6_loop(start):
    path = mod6_cycle(start)
    return path[path.index(mod6_next(path[-1])):]


# 1011 Moore detector: state = longest matched prefix.
TRANSITIONS = {
    'S0': {'0': 'S0', '1': 'S1'},
    'S1': {'0': 'S2', '1': 'S1'},
    'S2': {'0': 'S0', '1': 'S3'},
    'S3': {'0': 'S2', '1': 'S4'},
    'S4': {'0': 'S2', '1': 'S1'},
}


def detect(bits):
    state, out = 'S0', []
    for bit in bits:
        state = TRANSITIONS[state][bit]
        out.append(1 if state == 'S4' else 0)
    return out


def max_frequency(t_cq, t_pd, t_su, skew):
    period = t_cq + t_pd + t_su + skew
    return period, 1e3 / period  # ns -> MHz


# ---------------------------------------------------------------- checks

# SR latch: hold, set, reset, forbidden.
assert sr_next(0, 0, 1) == 1 and sr_next(0, 0, 0) == 0
assert sr_next(1, 0, 0) == 1 and sr_next(0, 1, 1) == 0
assert sr_next(1, 1, 0) is None

# JK: hold, set, reset, toggle.
assert [jk_next(j, k, 0) for j, k in [(0, 0), (1, 0), (0, 1), (1, 1)]] == [0, 1, 0, 1]
assert [jk_next(j, k, 1) for j, k in [(0, 0), (1, 0), (0, 1), (1, 1)]] == [1, 1, 0, 0]
assert t_next(1, 0) == 1 and t_next(1, 1) == 0 and d_next(1, 0) == 1

# Mod-6 counter: a 6-cycle from every state (self-starting).
for start in range(8):
    loop = mod6_loop(start)
    assert len(loop) == 6 and set(loop) == set(range(6)), (start, loop)

# 1011 detector: overlapping matches.
assert detect('1011') == [0, 0, 0, 1]
assert detect('10110') == [0, 0, 0, 1, 0]
assert detect('1011011') == [0, 0, 0, 1, 0, 0, 1]
assert detect('111') == [0, 0, 0]

# Timing: the worked example.
period, freq = max_frequency(1.5, 4, 0.8, 0.2)
assert abs(period - 6.5) < 1e-12
assert abs(freq - 153.846) < 0.01

print('SR latch: hold/set/reset verified, 11 forbidden')
print('JK: hold, set, reset, toggle =', [jk_next(j, k, 0) for j, k in [(0, 0), (1, 0), (0, 1), (1, 1)]])
print('mod-6 counter path from 6:', mod6_cycle(6), '| loop:', mod6_loop(6))
print('1011 detector on 1011011:', detect('1011011'))
print('clock period', period, 'ns ->', round(freq, 2), 'MHz')
print('all sequential-circuit checks passed')
`,
      explanation: `This script verifies the chapter's state machines: SR-latch hold/set/reset and its forbidden input, the JK characteristic table in both states, a self-starting mod-6 counter, the overlapping 1011 detector on several strings, and the worked clock-period example. Every block asserts its claim, so a wrong next-state equation or a forgotten forbidden input fails immediately.`,
    },
    diagram: {
      title: "From state diagram to working hardware",
      caption: "The design pipeline, plus the two checks that are most often forgotten: unused states and timing.",
      mermaid: `flowchart TD
S[Specification] --> D[State diagram]
D --> T[State table]
T --> R{Equivalent states?}
R -->|Yes| R1[Merge by partition refinement]
R -->|No| E[Choose encoding]
R1 --> E
E --> F[Pick flip-flop type]
F --> X[Excitation table]
X --> K[K-maps for next state and output]
K --> C[Circuit: register plus logic]
C --> U{Unused states recover?}
U -->|No| U1[Add recovery transitions]
U -->|Yes| V[Verify function]
U1 --> V
V --> W[Check setup and hold]
W --> Z[Done: simulate and test]`,
    },
  },
};
