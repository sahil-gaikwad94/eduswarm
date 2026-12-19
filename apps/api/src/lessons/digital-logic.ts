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
    intro: `Imagine two wall switches in series with one lamp: both must be up for light, while switches on alternative paths light it if either is up. Listing every switch position beside the lamp result gives a small yes-or-no checklist that the rest of this chapter shortens without changing the answer. A Boolean function assigns 0 or 1 to every input combination, and its truth table is the complete specification from which algebraic expressions, simplified forms and gate networks are all derived. This lesson covers the basic gates and XOR and XNOR, reading and building expressions from requirements, the algebra laws including absorption, De Morgan and duality, canonical sum-of-products and product-of-sums forms, Karnaugh-map minimisation with don't-cares, prime and essential implicants, the Quine–McCluskey tabular method, and NAND-only and NOR-only implementation. The central discipline is that two expressions are equivalent only when their output columns agree on every row, so every simplification step must be a proven identity and every final circuit is checked against the original table.`,
    foundations: `Variables take values 0 and 1 only, and what 1 means physically, active-high or active-low, must be defined before a specification is translated. A literal is a variable or its complement, a product term is an AND of literals and a sum term is an OR of literals. Precedence is NOT tightest, then AND, then OR, with parentheses overriding, and the width of a complement bar matters: the bar over AB is NAND, while NOT A AND B is a different function. Variable order is fixed at the start, conventionally A as the most significant bit, because minterm indices are binary numbers read in that order. An n-variable function has 2ⁿ rows and at most 2ⁿ minterms, and the number of distinct functions is 2 raised to 2ⁿ. Cost is not a single number: minimum terms, minimum literals, minimum gates and minimum delay are different criteria and can select different circuits, so the metric in a question must be read before minimising. Prerequisites are AND, OR and NOT as two-valued operations.`,
    concepts: [
      {
        title: "Start here: light switches that only answer yes or no",
        body: `Picture the switches on a wall. Each switch is either up or down, and a lamp is either on or off. There is no half-up position in this chapter, and that forced yes-or-no choice is the whole subject. Take two switches, A and B, controlling one lamp. Wire the lamp through both switches in series, and the lamp is on only when both are up. That series rule is AND. Wire them as two alternative paths, and the lamp is on when either switch is up. That alternative-path rule is OR. Put a switch whose up position opens the path instead of closing it, and you have NOT, the switch read backwards. Now list the four possible positions of the two switches, A and B as up-up, up-down, down-up and down-down. That list is a truth table, nothing more mysterious than a checklist of every switch position with the lamp result written beside it. Two plain phrases will recur. A literal is one switch or its backwards version. A product term is a series requirement that several switches must all satisfy together. Once the checklist is written, the rest of Boolean algebra is just a disciplined way of rewriting the same checklist with fewer switches.`,
      },
      {
        title: "Switches that answer yes or no: AND, OR, NOT, XOR, and complement scope",
        body: `NOT inverts, AND is 1 only when all inputs are 1, and OR is 1 when at least one input is 1; NAND and NOR negate AND and OR outputs. XOR is 1 exactly when the inputs differ, giving A ⊕ B = A′B + AB′, the two product terms covering rows 01 and 10 without overlap. XNOR is 1 exactly when they match, A ⊙ B = AB + A′B′, covering rows 00 and 11. Multi-input AND and OR chains need no brackets because both operations are associative, so ABC means all three and A + B + C means at least one. The useful identities A ⊕ A = 0 and A ⊕ 0 = A follow directly from the differ definition. The persistent edge trap is bar scope: the complement of the product AB differs from the product of NOT A and B on row 01, and only parentheses or a full-width bar distinguish NAND from that product.`,
      },
      {
        title: "Truth tables: reading expressions and translating specifications",
        body: `A truth table lists all input combinations with the output, so F(A, B) = A + B′ is completely defined by outputs 1, 0, 1, 1 for rows 00, 01, 10, 11, with row 01 the only zero. Any other expression with that output column is equivalent, and any that differs on one row is not. Translating English is safest through the table: an alarm that sounds when door D or window W is open, but only when system S is armed, is Alarm = S(D + W), because SD + W would sound whenever W = 1 even unarmed. Similarly a warning that is active when temperature T is high, or when pressure P and override E are both active, is W = T + PE, not (T + P)E, which would wrongly require the override for temperature alone. Build the table from the words first, then read the expression off it and verify row by row.`,
      },
      {
        title: "Algebra laws: absorption, De Morgan, duality, and a false step",
        body: `The core identities include A + 0 = A, A·1 = A, A + 1 = 1, A·0 = 0, A + A = A, A·A = A, A + A′ = 1 and A·A′ = 0, with AND and OR commutative and distributive over each other, notably A + BC = (A + B)(A + C). Absorption, A + AB = A and A(A + B) = A, works because if A = 0 then AB = 0, and if A = 1 the first term already forces the output. De Morgan moves a bar inward by complementing every variable and swapping AND with OR: the negation of A(B + C) becomes first A′ + (B + C)′, then A′ + B′C′. Duality generates valid identities by swapping AND with OR and 0 with 1 throughout, for example A + 0 = A dualises to A·1 = A. The boundary case is an invalid step: A + BC = (A + B)C fails at A = 1, B = 0, C = 0, where the left side is 1 and the right side is 0, so one counterexample row destroys the claimed identity. De Morgan deserves a physical reading rather than blind trust. Series switches fail to conduct when at least one member fails, so the negation of a series requirement is the alternative-path requirement on the negated members. That sentence is the law in words. It also shows the common failure mode: complementing the variables but forgetting to swap the wiring, or swapping the wiring but forgetting to complement, produces a different checklist, and one row such as 100 exposes it immediately.`,
      },
      {
        title: "Canonical SOP and POS: minterms and maxterms",
        body: `A minterm is an AND of every variable once, complemented where the row variable is 0 and plain where it is 1, so row 101 for A, B, C gives AB′C, minterm index 5, and a minterm is 1 on exactly one row. Canonical SOP ORs the minterms of the 1-rows, written Σm with the indices, for example Σm(1, 3, 5, 7) expands to A′B′C + A′BC + AB′C + ABC. A maxterm is the dual OR term, complemented where the row variable is 1 and plain where it is 0, so row 101 gives A′ + B + C′, and it is 0 on exactly one row. Canonical POS ANDs the maxterms of the 0-rows, written ΠM, so zeros at 0, 2, 6 give (A + B + C)(A + B′ + C)(A′ + B′ + C). Canonical forms are unique and always available from a table, which makes them good specifications and poor circuits. SOP suits few 1-rows and POS suits few 0-rows, and simplification then removes literals that canonical expansion carries.`,
      },
      {
        title: "Karnaugh maps: grouping neighbouring squares drops one switch",
        body: `A K-map rearranges the truth table so neighbouring cells differ in exactly one variable, using Gray-code order 00, 01, 11, 10 for each pair of variables, so neighbouring labels including the wrapped pair 10-to-00 differ in exactly one bit; ordinary binary order would break that property, which is why the map wraps: first and last columns are neighbours, as are the four corners. Groups contain 1, 2, 4, 8 or 16 cells, each doubling eliminates one more variable, groups may overlap, and diagonal grouping is forbidden. For Σm(0, 2, 5, 7) the cells 000 and 010 share A′C′ once B is eliminated, and 101 and 111 give AC, so F = A′C′ + AC, the XNOR of A and C with B irrelevant. A don't-care may be taken as 1 to enlarge a group or ignored entirely, but a required 0 must never enter a group of 1s. An implicant is a valid product term, a prime implicant cannot be enlarged, and an essential prime implicant is the sole cover of some required 1, so it belongs to every minimum cover. Why does grouping work at all? Two neighbouring squares have the same lamp result although one switch differs. Since the result does not change when that switch flips, the circuit need not ask about that switch for those rows, so the variable is dropped. A group of four repeats the trick for a second switch, which is why sizes must double and why each doubling removes exactly one variable. Diagonal squares fail the test because they differ in two switches. Grouping the cells 000 and 011 diagonally would drop both A and B and produce the term C′ alone, which wrongly claims the rows 001 and 010 as well. The visual temptation to group diagonally is precisely the error the Gray ordering exists to prevent. Wraparound is not an exception. The first and last columns differ in one switch by construction, so they are genuine neighbours standing on a cylinder.`,
      },
      {
        title: "Four-variable and five-variable maps: corners wrap and layers stack",
        body: `A four-variable map has 16 cells with rows AB and columns CD, each in Gray order 00, 01, 11, 10. The top row wraps to the bottom row, the left column wraps to the right column, and all four corners are mutually adjacent, because each corner pair differs in exactly one variable around the wrap. A group of 4 drops two variables and a group of 8 drops three, exactly as in three variables, only with more wrap choices to notice. A five-variable map has 32 cells drawn as two four-variable layers, one for the fifth variable equal to 0 and one for it equal to 1. Cells in the same position on the two layers are adjacent, since they differ only in the layer variable. A group may therefore use corresponding cells in both layers, and doing so drops the layer variable along with every other variable that varies inside the group. The practical method is unchanged: place every 1, look for groups of 8 and 4 first including wrap and cross-layer groups, then pairs, and read each group from the variables constant across all its cells. The new errors are missing a wrap group at the corners and failing to see a cross-layer group because the two layers are drawn apart. Beyond five variables the drawing stops being useful and tabular combining takes over.`,
      },
      {
        title: "POS minimisation: group the zeroes and read sum terms",
        body: `Product-of-sums minimisation is the exact dual of SOP minimisation, performed on the zeroes instead of the ones. Place 0s for the zero rows and 1s elsewhere. Group the zeroes in powers of two, with the same Gray adjacency, wrapping and don't-care rules, never including a required 1. Read each group as a sum term by the dual rule: a variable constant at 0 throughout the group contributes itself plain, a variable constant at 1 contributes its complement, and a variable that varies is dropped. The dual reading is the part students reverse. In an SOP group a constant 0 gives a complemented literal because the product must be 0 there, while in a POS group a constant 0 gives the plain variable because the sum must be 0 there, and a sum is 0 only when every literal in it is 0. Each zero group becomes one sum factor, and the factors are ANDed. Choose POS when zeroes are fewer or group larger than ones, and always compare the final literal counts before committing, because the cheaper form in one metric may lose in the other. A don't-care may be grouped with zeroes to enlarge a zero group, exactly as it may be grouped with ones for SOP, but never with a required opposite value.`,
      },
      {
        title: "Quine–McCluskey combining and universal-gate implementation",
        body: `Quine–McCluskey mechanises the same cancellation: list minterms in binary grouped by number of 1 bits, then combine pairs differing in exactly one bit, replacing that bit with a dash that deletes the variable. For Σm(0, 2, 5, 7) the binary forms are 000, 010, 101 and 111; 000 combines with 010 into 0-0, meaning A′C′, and 101 combines with 111 into 1-1, meaning AC, with no further combination possible. Either dash term or the K-map is checked by confirming both cover exactly the same rows. A prime-implicant chart then marks which primes cover each minterm, a column with one mark identifies an essential prime, and remaining columns are covered at minimum cost under the stated metric. NAND is universal because tying its inputs makes NOT, a following NAND-inverter makes AND, and inverted inputs into a NAND make OR by De Morgan; NOR is dual. Consequently SOP becomes NAND–NAND and POS becomes NOR–NOR, with inversion bubbles cancelling only on the same signal path. The dash in Quine–McCluskey is the same dropped switch wearing tabular clothes. When two minterms differ in exactly one bit, writing a dash there records that the output is 1 for both settings of that variable, so the variable can be omitted from the term. Combining minterms that differ in two bits would need two dashes at once and would claim the two unlisted rows between them, which may be required zeroes. That is the tabular version of the diagonal-grouping error. The method therefore fails, by design, whenever the tempting pair is not a one-bit pair, and recognizing that refusal is part of using the method correctly. NAND-only XOR and XNOR are the counted versions of universality. For XOR, let the first NAND compute the negation of AB, let the second NAND combine A with that output, and let the third combine B with that same output. A final NAND of the second and third outputs gives A XOR B in exactly four two-input NAND gates. Tracing the four input pairs shows the middle node is 1 only for input 00, and the network output is 1 exactly for 01 and 10. XNOR is that XOR output inverted, and one more tied-input NAND makes the inverter, so XNOR costs five two-input NAND gates by this construction. Counting gates without stating the construction invites the common error of quoting four for both.`,
      },
      {
        title: "Petrick's method: choosing a cover when essentials run out",
        body: `After essential prime implicants are selected, the minterms still uncovered may be covered by more than one prime, and choosing greedily can waste literals. Petrick's method makes the choice algebraically. For each uncovered minterm write a sum, in the logical OR sense, of the prime implicants that cover it. Then take the product of those sums over all uncovered minterms, expanding it into a sum of products. Each product names a candidate cover, the set of primes in that product. Discard any product that is a superset of another product, because the smaller cover is never worse, then choose the remaining product with the fewest terms, breaking ties by the fewest total literals under the stated cost metric. Absorption does much of the work: a factor repeated because two minterms share the same covering primes collapses, and a product containing both a prime and that prime plus others reduces to the smaller choice. Petrick's method proves minimality for the stated metric instead of hoping a greedy pick was optimal, at the cost of an expansion that grows with the number of uncovered minterms. That growth is why essentials are removed first and why the tabular chart is kept small.`,
      },
    ],
    worked: [
      {
        title: "Simplify A + AB + A′B to A + B, justifying every step",
        body: `Start with F = A + AB + A′B. First apply absorption to the first two terms: A + AB = A, because when A = 0 the product AB is 0 and when A = 1 the term A already forces the output, so B cannot matter. The expression reduces to F = A + A′B. Next use the distributive identity X + YZ = (X + Y)(X + Z) with X = A, Y = A′ and Z = B: A + A′B = (A + A′)(A + B). The complement law gives A + A′ = 1. Multiplying by 1 changes nothing, leaving F = A + B. Spot-check the rows: original gives 0 only at A = 0, B = 0, since there every term is 0, and gives 1 at 01, 10 and 11, exactly the OR table. Each step replaced the expression by a proven identity, so the final two-literal form is equivalent, not merely similar-looking.`,
      },
      {
        title: "Minimise Σm(0, 2, 5, 7) on a three-variable K-map",
        body: `Write the minterms as A B C rows: m0 = 000, m2 = 010, m5 = 101 and m7 = 111, and place them with columns BC in Gray order 00, 01, 11, 10 so wrapped neighbours differ in one bit. Group m0 with m2: A stays 0 and C stays 0 while B changes from 0 to 1, so B is eliminated and the term is A′C′. Group m5 with m7: A stays 1 and C stays 1 while B changes, giving the term AC. The two groups are disjoint, cover all four required 1s, and neither can be enlarged because row 001 and row 110 are required 0s. The minimal SOP is F = A′C′ + AC. This is XNOR between A and C: the output is 1 precisely when A and C match, at rows 000, 010, 101 and 111, and B never influences it, which the table confirms.`,
      },
      {
        title: "Use don't-cares legally: required 1s at 1, 3, 5, 7 with don't-cares at 0, 2, 4, 6",
        body: `Plot required 1s at minterms 1, 3, 5, 7, meaning every odd row where C = 1, and mark minterms 0, 2, 4, 6 as don't-care rather than 0. Assigning each don't-care the value 1 makes all eight cells available, and the whole three-variable map is one group of eight. Across that group A, B and C all vary, so every variable is eliminated and the term is the constant 1: F = 1. This is legal only because the even rows are genuinely unspecified; the implementation is free to output 1 there. If any even row were a required 0, including it would produce a wrong 1 and the group-of-eight simplification would be invalid, leaving the smaller cover by C from the odd rows alone. The check performed before using a don't-care is always the same: does enlarging the group include any required opposite-valued cell, and if not, is the larger group cheaper under the stated cost?`,
      },
      {
        title: "Build NOT, AND and OR from NAND only, then realise AB + CD as NAND–NAND",
        body: `A NAND gate with both inputs tied to A outputs the negation of A·A, which is A′, so NAND makes NOT with one gate. Feeding that NAND output through a second tied-input NAND inverts it again, giving AB from a NAND plus inverter, which is AND. For OR, invert each input with tied NANDs to get A′ and B′, then apply one NAND: the output is the negation of A′B′, which by De Morgan is A + B. Now implement F = AB + CD. First level: one NAND computes (AB)′ and another computes (CD)′. Second level: a NAND combining those outputs gives the negation of (AB)′(CD)′, which De Morgan turns into AB + CD. The circuit uses five two-input NAND gates and no explicit AND or OR gate. The general pattern is that an SOP first level followed by a NAND final gate is equivalent to AND–OR, because the two inversions introduced by De Morgan cancel on the output path.`,
      },
      {
        title: "Variant: minimise Σm(0, 1, 2, 3, 5, 7) and read off two dropped switches",
        body: `Step 1, write every row as A B C. The required 1-rows are 000, 001, 010, 011, 101 and 111. Rows 100 and 110 are required 0s and must stay outside every group. Step 2, place the rows on the map with columns B C in Gray order 00, 01, 11, 10, so edge neighbours differ in one switch. Step 3, look for the largest group first. The four cells 000, 001, 010 and 011 form a block of four. A is 0 in all four cells, while B and C each take both settings inside the block. Grouping therefore drops B and C and leaves the term A′. Step 4, cover what remains. Cells 001 and 111 are already covered by A′, but cells 101 and 111 are not. Together with 001 and 011 they form the column block of all rows with C equal to 1, namely 001, 011, 101 and 111. That block drops A and B and leaves the term C. Step 5, check coverage. A′ covers 0, 1, 2 and 3. C covers 1, 3, 5 and 7. The union is exactly 0, 1, 2, 3, 5, 7, and neither required zero row, 100 or 110, is included. Step 6, state the result and verify by rows. F = A′ + C is two literals in two terms. Row 100 gives A′ = 0 and C = 0, so F = 0 as required. Row 111 gives C = 1, so F = 1. No group of eight is legal, because it would swallow the required zeroes, and no diagonal shortcut is needed, because the two legal blocks already cover everything with the fewest possible literals.`,
      },
      {
        title: "Minimise a four-variable function on a wrapping K-map",
        body: `Let F(A, B, C, D) equal the sum of minterms 0, 2, 5, 7, 8, 10, 13 and 15, with rows AB and columns CD each in Gray order 00, 01, 11, 10. Step 1, place the ones. Reading each required minterm as ABCD gives 0000, 0010, 0101, 0111, 1000, 1010, 1101 and 1111. Step 2, find a group of four at the corners. The cells 0000, 0010, 1000 and 1010 are the four corners of the map, using the top and bottom rows as wrap neighbours and the first and last columns as wrap neighbours. Across those four cells B is 0 and D is 0 in every cell, while A takes both values and C takes both values, so the group drops A and C and gives the term B prime D prime, written B′D′. Step 3, find the second group of four. The cells 0101, 0111, 1101 and 1111 form the central block with B equal 1 and D equal 1 in every cell, while A and C vary, giving the term BD. Step 4, check the cover. B′D′ covers minterms 0, 2, 8 and 10, BD covers 5, 7, 13 and 15, the union is exactly the required eight minterms, and no required zero is included. Neither group can grow to eight cells, because every neighbouring cell outside them is a required zero such as 0001 or 0110. The minimal result is F equal B′D′ plus BD, the XNOR of B and D, with A and C completely irrelevant. Spot checks agree: row 0110 has B 1 and D 0 so F is 0, and row 1111 has B and D both 1 so F is 1.`,
      },
      {
        title: "Minimise a five-variable function with a group spanning both layers",
        body: `Let variables be A, B, C, D, E in that order, with A the layer variable worth 16, and let F be the sum of minterms 0, 1, 2, 3, 12, 13, 14, 15, 16, 17, 18, 19, 28, 29, 30 and 31. Draw two four-variable layers for BCDE, one with A equal 0 and one with A equal 1. Step 1, note the layers match. In the A equal 0 layer the ones are BCDE patterns 0000, 0001, 0010, 0011 and 1100, 1101, 1110, 1111. The A equal 1 layer has exactly the same BCDE pattern, giving minterms 16 to 19 and 28 to 31. Step 2, group across the layers. Take all cells with B equal 0 and C equal 0 in both layers: minterms 0, 1, 2, 3 in the first layer and 16, 17, 18, 19 in the second. Corresponding cells in the two layers are adjacent, so this is one legal group of eight. Inside it A differs between layers, D and E take both values, and only B equal 0 and C equal 0 are constant, giving the term B′C′. Step 3, group the remaining ones. All cells with B equal 1 and C equal 1 in both layers, minterms 12 to 15 and 28 to 31, likewise form a cross-layer group of eight giving the term BC. Step 4, verify. B′C′ covers eight required minterms, BC covers the other eight, and neither group touches a required zero such as minterm 4, which has B 0 and C 1. The minimal form is F equal B′C′ plus BC, the XNOR of B and C, with A, D and E irrelevant. The layer variable dropped out only because the group used both layers, which is the whole point of the five-variable drawing.`,
      },
      {
        title: "Quine-McCluskey tabular combining and Petrick choice for a four-variable function",
        body: `Let F(A, B, C, D) be the sum of minterms 0, 2, 5, 7, 8, 9, 10, 11, 13 and 15. Step 1, group the minterms by their number of 1 bits. Zero ones: 0000. One 1: 0010 and 1000. Two ones: 0101, 1001 and 1010. Three ones: 0111, 1011, 1101 and 1111. Only neighbouring groups can combine, since combining needs exactly one differing bit. Step 2, first combining round. Pairing one-bit neighbours gives the dash terms 00-0 from 0000 and 0010, -000 from 0000 and 1000, -010 from 0010 and 1010, 01-1 from 0101 and 0111, -101 from 0101 and 1101, -111 from 0111 and 1111, 100- from 1000 and 1001, 10-0 from 1000 and 1010, 10-1 from 1001 and 1011, 1-01 from 1001 and 1101, 101- from 1010 and 1011, 1-11 from 1011 and 1111, and 11-1 from 1101 and 1111. Step 3, second combining round. Terms with dashes in the same place and one other differing bit combine to -0-0, to -1-1, to 1--1, and to 10--. No third round is possible, so those four are the prime implicants: B′D′ covering 0, 2, 8, 10; BD covering 5, 7, 13, 15; AD covering 9, 11, 13, 15; and AB′ covering 8, 9, 10, 11. Step 4, find essentials from the chart. Minterm 2 is covered only by B′D′ and minterm 5 only by BD, so both are essential and belong to every cover. They cover 0, 2, 5, 7, 8, 10, 13 and 15, leaving minterms 9 and 11 uncovered. Step 5, apply Petrick to the remainder. Minterm 9 can use AD or AB′, and minterm 11 can use AD or AB′, giving the product AD plus AB′ times AD plus AB′. Expansion and absorption reduce this to AD plus AB′, with the product term AD times AB′ absorbed by each single prime, so either one prime finishes the cover. Both choices cost one term and two literals, a genuine tie. Choosing AD gives F equal B′D′ plus BD plus AD, three terms and six literals, and checking the cover gives exactly the ten required minterms.`,
      },
      {
        title: "POS minimisation from the zeroes for the product of maxterms 0, 1, 2, 4 and 5",
        body: `Let F(A, B, C) be zero exactly at rows 000, 001, 010, 100 and 101, the product of maxterms 0, 1, 2, 4 and 5, and one at rows 011, 110 and 111. Step 1, plot zeroes on a three-variable map with columns BC in Gray order and group only zeroes. Step 2, take the four zeroes with B equal 0, namely 000, 001, 100 and 101. They form one group of four in which A and C vary and B is constant 0. Read a zero group as a sum term with the dual rule, constant 0 giving the plain variable, so this group gives the factor B alone. That factor is zero exactly on those four rows, as required. Step 3, cover the remaining zero at 010. Group it with 000, which shares A equal 0 and C equal 0 while B varies between the two rows, giving a sum term A plus C. Grouping 010 alone would give the longer maxterm A plus B prime plus C, so the pair grouping is cheaper. Step 4, write the POS form F equal B times the sum A plus C. Step 5, verify by rows. The factor B is zero at 000, 001, 100 and 101, and the factor A plus C is zero at 000 and 010, so the product is zero at exactly 000, 001, 010, 100 and 101. The one rows check out: 011 gives B equal 1 and A plus C equal 1, 110 gives both factors 1, and 111 gives both factors 1. Reversing the reading rule, writing B prime for the B equal 0 group, would make that factor one on the zero rows and zero on rows the function requires to be one, which the row check catches immediately.`,
      },
      {
        title: "Build XOR from four NAND gates and XNOR from five, counting every gate",
        body: `Use only two-input NAND gates, writing NAND of X and Y as the negation of XY. Step 1, define the internal nodes for XOR. Node N1 is NAND of A and B. Node N2 is NAND of A and N1. Node N3 is NAND of B and N1. The output is NAND of N2 and N3, four gates in total. Step 2, trace input 00. N1 is NAND of 0 and 0, which is 1. N2 is NAND of 0 and 1, which is 1. N3 is NAND of 0 and 1, which is 1. The output is NAND of 1 and 1, which is 0. Step 3, trace input 01. N1 is 1, N2 is NAND of 0 and 1 which is 1, N3 is NAND of 1 and 1 which is 0, and the output is NAND of 1 and 0, which is 1. Step 4, trace input 10. By symmetry N1 is 1, N2 is NAND of 1 and 1 which is 0, N3 is NAND of 0 and 1 which is 1, and the output is 1. Step 5, trace input 11. N1 is NAND of 1 and 1, which is 0. N2 and N3 are both NAND with a 0 input, so both are 1, and the output is NAND of 1 and 1, which is 0. The output column 0, 1, 1, 0 is XOR, using four NAND gates and no separate inverter. Step 6, build XNOR. Feed the XOR output into one more NAND with both inputs tied together, which inverts it. That is a fifth gate, and the output column becomes 1, 0, 0, 1, exactly XNOR. The counts to quote are four for XOR and five for XNOR under this construction.`,
      },
    ],
    exam: [
      {
        question: `Practice: Simplify the negation of A(B + C) correctly. A) A′ + B′C′ B) A′(B′ + C′) C) A′ + B + C D) B′C′`,
        answer: `Correct: A. Moving the bar inward complements every variable and swaps each operator: the outer AND becomes OR, giving A′ plus the negation of (B + C), and the inner OR becomes AND, giving A′ + B′C′. B swaps only the inner operator and drops the A′ term's correct placement, producing a function that is 0 at row 100 where the original expression is 1. C complements A but forgets to complement B and C and to swap the inner operator. D drops the A′ term entirely, so it is 0 whenever B and C are not both 0 even if A is 0, which the original negation requires to be 1. The reliable procedure is complement all, swap all, then verify one row.`,
      },
      {
        question: `Practice: Simplify A + AB + ABC by absorption. A) AB + ABC B) ABC C) 1 D) A`,
        answer: `Correct: D. Absorption applies twice: A + AB = A, and then A + ABC = A, because when A = 0 both products vanish and when A = 1 the bare term A already forces the output. So the whole expression is just A. A keeps only the product terms and loses the output on rows where A = 1 with B = 0, for example row 100, where the original is 1. B keeps only the smallest term and fails on every row with A = 1 but not all variables 1. C confuses A + A′ = 1 with absorption; here no complement of A appears, and the expression is 0 at 000.`,
      },
      {
        question: `Practice: For variables A, B, the function is zero only at row A = 0, B = 1. Its canonical maxterm is: A) A′B B) A′ + B C) A + B′ D) AB′`,
        answer: `Correct: C. A maxterm complements variables that are 1 in the zero row and leaves 0-row variables plain, so row 01 gives A + B′. This sum is 0 only when A = 0 and B′ = 0, that is B = 1, exactly row 01. A and D are minterm-shaped products: A′B is actually the minterm for row 01, 1 there rather than 0, and AB′ is the minterm for row 10. B is the maxterm for row 10, zero at A = 1, B = 0, the wrong row. The minterm and maxterm rules are exact opposites, and keeping the zero-row definition straight is the whole question.`,
      },
      {
        question: `Practice: A prime implicant is the only implicant covering required minterm 6. What follows? A) It is prime but optional, since other groups can cover 6 B) It is essential and belongs to every minimum cover C) It cannot be prime, because essential terms are not maximal D) It must be excluded to minimise literals`,
        answer: `Correct: B. Essential means sole cover: some required 1, here minterm 6, is covered by this implicant and by no other prime implicant, so every valid cover, minimum or not, must include it. A contradicts the premise, because if another group could cover 6 the implicant would not be the only cover. C confuses the two definitions: primeness is maximality, inability to enlarge, and an essential implicant is still prime. D reverses the logic, since excluding it leaves minterm 6 uncovered and the expression wrong on that row, however many literals are saved. After essential terms are selected, only the still-uncovered minterms need a covering choice.`,
      },
      {
        question: `Practice: On a three-variable K-map the four cells 000, 010, 100 and 110 form one legal group. Which product term does the group give? A) A′ B) B′ C) C′ D) AB`,
        answer: `Correct: C. Read the group column by column. A takes both settings inside the group, so A is dropped. B also takes both settings, so B is dropped. C is 0 in every cell of the group, so the surviving literal is C′, giving F contribution C′. Option A would claim every row with A equal to 0, including 001, which is outside the group and may be a required zero. Option B makes the same overclaim for rows with B equal to 0, including rows 001 and 101 that lie outside the group. Option D names only the two rows 110 and 111, far too narrow for a four-cell group. Each doubling removes one variable, and after two doublings only the constant third variable remains.`,
      },
      {
        question: `Practice: On a five-variable map, corresponding cells in the A equal 0 and A equal 1 layers are grouped together with D and E also varying, while B and C stay 0. What term and variable count result? A) Term B′C′, eliminating A, D and E B) Term A′B′C′, eliminating only D and E C) Illegal, because groups cannot span layers D) Term B′C′D′E′, eliminating only A`,
        answer: `Correct: A. Corresponding cells in the two layers differ only in A, so they are adjacent and a group may span the layers. With eight cells, A varies across layers, D and E vary inside each layer, and B and C are constant 0, leaving the product term B′C′. B keeps A in the term, which contradicts using both layers, and also claims only half the grouped cells. C states a false rule, since cross-layer adjacency is exactly how the fifth variable is eliminated. D keeps D and E as constants even though both vary inside the group, naming a single minterm pattern rather than the group of eight.`,
      },
      {
        question: `Practice: For a POS function the zero group has A constant 1, B constant 0, and C varying. Its sum term is: A) A′ plus B B) A plus B′ C) A′B D) A plus B`,
        answer: `Correct: A. Read a zero group with the dual rule: a variable constant at 1 contributes its complement, a variable constant at 0 contributes itself plain, and a varying variable is dropped. So A constant 1 gives A′, B constant 0 gives B, and C disappears, giving the sum A′ plus B. That sum is zero exactly when A is 1 and B is 0, the constant pattern of the group, with C free. B reverses both literals, producing a sum zero on the opposite corner. C is a product term, a minterm shape, not a sum factor. D complements neither constant, so it is zero at A 0 and B 0, a different group.`,
      },
      {
        question: `Practice: After essentials are chosen, minterms 9 and 11 remain, each covered by primes P and Q only. Petrick's product for the remainder is P plus Q, times P plus Q. The minimum cover choice is: A) Both P and Q, forced B) Either P alone or Q alone, then compare literals C) Neither, a third prime is required D) P and Q and their product term as three primes`,
        answer: `Correct: B. The product expands to P plus Q plus PQ, and absorption P plus PQ equals P, likewise for Q, so one prime alone covers both remaining minterms. The remaining decision is the literal tie-break between P and Q under the stated cost. A wastes a term, since either prime already covers minterms 9 and 11. C contradicts the premise that P and Q are the covering primes for both minterms. D treats the expanded product term P times Q as a separate prime implicant to include, when it is only a candidate cover in the expansion and is absorbed by the smaller choices.`,
      },
      {
        question: `Practice: Using two-input NAND gates only, the counts for XOR and for XNOR by the standard constructions are: A) 4 and 4 B) 4 and 5 C) 3 and 4 D) 5 and 5`,
        answer: `Correct: B. XOR takes four NAND gates: one for the NAND of the inputs, two combining that node with each input, and a final NAND of those two outputs. XNOR is XOR inverted, and one tied-input NAND makes that inverter, for five gates in total. A gives XNOR the XOR count and forgets the final inversion. C is one gate short for XOR, which needs both the shared first NAND and the final combining NAND in addition to the two side gates. D overcounts XOR by charging for an inverter the four-gate network does not use.`,
      },
    ],
    cheat: [
      "De Morgan: complement every variable and swap AND with OR; complement of AB differs from A′B.",
      "Absorption: A + AB = A; A + ABC = A. Consensus AB + A′C + BC = AB + A′C.",
      "Minterm: 1-variables plain, 0-variables complemented. Maxterm: exactly opposite; Σm lists 1-rows, ΠM lists 0-rows.",
      "K-map labels use Gray order 00, 01, 11, 10; map wraps at edges and corners; group sizes are powers of two.",
      "Each doubling of a group eliminates one variable; never group diagonally or include a required opposite cell.",
      "Don't-cares may be taken as 1 to enlarge a group or ignored, but never override a required value.",
      "Prime implicant cannot be enlarged; essential prime implicant is the sole cover of some required 1 and is forced.",
      "NAND and NOR are universal: tied inputs make NOT; SOP maps to NAND–NAND and POS to NOR–NOR by De Morgan.",
      "QM combining: group minterms by number of 1 bits, combine pairs differing in exactly one bit with a dash deleting that variable, and repeat; terms that never combine are prime implicants.",
      "Petrick after essentials: form a product of sums of primes covering each uncovered minterm, expand it, discard any product that is a superset of another, then choose fewest terms and then fewest literals.",
      "POS from zeroes: group the 0-cells, constant 0 gives the plain variable, constant 1 gives its complement, varying variable drops; AND the resulting sum factors together.",
      "Five-variable map: draw two 4-variable layers, corresponding cells across layers are adjacent, so a cross-layer group drops the layer variable; corners and edges still wrap in Gray order.",
    ],
    recap: `A truth table is the complete definition of a Boolean function, and equivalence means identical output columns. Behind every row sits a switch position: series paths are AND, alternative paths are OR, a backwards switch is NOT, and a dropped variable is a switch the answer never needed to ask about. Gates, laws and canonical forms move between specifications and expressions, with absorption, distribution and De Morgan as the working identities and a single counterexample row destroying any false step. K-maps and Quine–McCluskey perform the same one-bit cancellations visually or tabularly, with don't-cares as free assignments and essential prime implicants forced into every minimum cover. Finally, NAND or NOR universality turns any minimised SOP or POS into a single-gate-type network, after which the original table is the verification.`,
    code: {
      title: "Verify identities and NAND constructions exhaustively",
      language: "python",
      code: `from itertools import product\n\ndef check(f, g, n):\n    return all(f(*row) == g(*row) for row in product([False, True], repeat=n))\n\nprint(check(lambda a, b: a or (a and b) or ((not a) and b), lambda a, b: a or b, 2))\nprint(check(lambda a, b, c: c, lambda a, b, c: ((not a) and (not b) and c) or ((not a) and b and c) or (a and (not b) and c) or (a and b and c), 3))\n\ndef nand(x, y):\n    return not (x and y)\n\ndef or_via_nand(a, b):\n    return nand(nand(a, a), nand(b, b))\n\nprint(check(or_via_nand, lambda a, b: a or b, 2))\nprint([m for m in range(8) if ((m >> 2) & 1) == ((m >> 0) & 1)])`,
      explanation: "Exhaustive row checking is the computational form of the truth-table definition: the first check proves the absorption-and-distribution simplification A + AB + A′B = A + B on all four rows, the second confirms that Σm(1, 3, 5, 7) is exactly the function C, and the third verifies the three-NAND OR construction. The final list prints the minterms where A and C match, namely 0, 2, 5 and 7, confirming the K-map result A′C′ + AC.",
    },
    diagram: {
      title: "From specification to gate network",
      caption: "Canonical form specifies; algebra, K-map or tabular combining minimises; universality implements.",
      mermaid: `flowchart TD\n    T[Truth table] --> C[Canonical SOP from 1-rows or POS from 0-rows]\n    C --> M[Algebra / K-map / Quine-McCluskey]\n    M --> P[Prime implicants, essentials forced]\n    P --> R[Minimal cover under stated cost]\n    R --> N[NAND-NAND for SOP or NOR-NOR for POS]\n    N --> V[Verify every row against T]`,
    },
  },
  "gate-cs-digital-logic-combinational-circuits-adders-mux-decoders-hazards": {
    intro: `Turn the dials of a combination lock and the bolt answers only for where the dials stand now, however you got there. A combinational circuit is that lock built from gates: present inputs in, a settled answer out after a short delay, with nowhere to remember earlier settings. A combinational circuit produces outputs that depend only on the current inputs, with no stored state and no feedback, so holding the inputs fixed guarantees the same output once propagation delay has elapsed. This lesson derives half and full adders, ripple-carry and carry-lookahead addition, subtraction and comparators built from an adder, multiplexers and demultiplexers as function implementers, decoders, encoders, priority encoders and parity, and finally physical delay, critical paths and hazards. The design discipline is uniform: specify the truth table, derive the canonical expression, simplify, choose a structured implementation such as a MUX or decoder, and verify against all input combinations before considering timing. A combinational block is then a reusable contract: valid input levels in, settled correct levels out, composable without hidden memory.`,
    foundations: `A full adder stage is written A, B, carry-in producing sum and carry-out; stages chain from least to most significant with initial carry-in usually 0 for addition. Select-line order is stated before any MUX or decoder table, conventionally S1 as the more significant select bit, because reversing it wires data inputs to the wrong cases. Outputs are active-high unless the problem states otherwise, and decoder and encoder polarity must be read from the statement. The static discipline assumed throughout is that inputs present valid logic levels, outputs are sampled or used only after the relevant propagation delay, and exactly one input is allowed to change for the single-transition hazard analysis. Propagation delay is the guaranteed settling bound, while contamination delay is the earliest a change may begin; confusing the two, or adding delays of parallel paths as if they were serial, is the main timing error. Prerequisites are binary addition and Boolean simplification.`,
    concepts: [
      {
        title: "Start here: a lock that remembers nothing",
        body: `Think of a combination lock with no memory at all. Turn the dials to a setting, and the bolt answer depends only on where the dials stand right now. Spin the dials through a hundred other settings on the way there, and the lock does not care. A combinational circuit is that lock made of gates. Show it the present inputs, wait a short settling moment while signals ripple through the gates, and the output is settled. Change the inputs, and a new settled output follows. The past is forgotten the instant it stops being present. One tiny example carries the idea. Two switches feed an AND gate. With both switches up the lamp is on. Hold both up for an hour or a minute, the lamp answer is identical, because there is nowhere for the history to be stored. Three plain words matter. Settled means enough time has passed for every gate delay to finish. A select line is a chooser switch that picks which waiting input reaches the output. Feedback would mean an output wired back to an input so the past could be stored, and combinational circuits forbid exactly that loop. Everything here, adders, multiplexers and decoders, is a memoryless lock of some shape: dials in, settled answer out.`,
      },
      {
        title: "Adding one column: sum is odd-count, carry is majority",
        body: `A half adder adds two bits with no carry-in: S = A ⊕ B and C = AB, so A = B = 1 gives S = 0, C = 1, the binary result 10. A full adder adds carry-in as a third bit: S = A ⊕ B ⊕ Cin is 1 exactly when an odd number of inputs are 1, and Cout = AB + ACin + BCin is 1 exactly when at least two inputs are 1, which is why carry is called the majority function, the three terms being the three possible pairs. With all inputs 1 the total is 3, giving S = 1 and Cout = 1, binary 11. A full adder is two half adders plus an OR gate: the first half adder forms A ⊕ B and AB, the second XORs that sum with Cin and ANDs it with AB to contribute the remaining carry terms, and the OR merges carries. Building upward, n such stages in a column chain form an n-bit adder.`,
      },
      {
        title: "Why the carry has to wait, and how lookahead jumps ahead",
        body: `Chaining full adders makes the carry ripple: bit 0 computes immediately, but bit 1 may wait for bit 0's carry-out, bit 2 for bit 1's, and the most significant stage can wait through almost every earlier stage, so worst-case carry delay grows roughly linearly with width, near n times a per-stage carry delay. Carry lookahead instead precomputes, for each bit, generate G = AB, meaning a carry is produced regardless of carry-in, and propagate P = A ⊕ B, meaning exactly one input is 1 so an incoming carry passes through. The recurrence Ci+1 = Gi + PiCi expands by substitution: C1 = G0 + P0C0, then C2 = G1 + P1G0 + P1P0C0, and C3 = G2 + P2G1 + P2P1G0 + P2P1P0C0, all computable by parallel gates instead of waiting for a serial ripple. Some texts define propagate with OR instead of XOR; the recurrence still closes, but XOR propagate here means exactly one bit, also the pre-carry sum bit. Carry-select computes both carry assumptions and selects, carry-skip lets a block pass a carry through, and prefix trees combine generate-propagate pairs in logarithmic depth, all trading area, power and fan-out for speed.`,
      },
      {
        title: "Subtraction with an adder, overflow rules, and comparators",
        body: `Two's complement subtraction reuses the adder: A − B = A + B′ + 1, implemented in an ALU by a SUB control that XORs each B bit, Bi′ = Bi ⊕ SUB, and presets the initial carry C0 = SUB, so one adder both adds when SUB = 0 and subtracts when SUB = 1, discarding the final carry in fixed width. Signed overflow for addition is same-sign operands yielding an opposite-sign result; for subtraction it is opposite-sign operands yielding a result whose sign differs from A, namely V = (AMSb ⊕ BMSb)(AMSb ⊕ SMSb) for subtraction versus the complemented first factor for addition, the sign-bit form of the carry rule. An equality comparator ANDs per-bit XNORs, EQ as the product over all positions of Ai ⊙ Bi, so one differing bit clears the output. Magnitude comparison scans from the most significant bit: the first differing bit decides, with GT built from terms like the top-bit A2B2′ plus equality-gated lower terms E2A1B1′ and E2E1A0B0′, exactly one of GT, LT, EQ being 1. Thus A = 1001₂ = 9 exceeds B = 0111₂ = 7 at the top bit alone, lower bits irrelevant. A dedicated subtractor stage states the same operation with borrow instead of carry. A half subtractor takes A and B with no borrow in: difference D equals A XOR B, and borrow out equals A′B, because borrow is produced exactly when A is 0 and B is 1. A full subtractor adds borrow in, Bin: D equals A XOR B XOR Bin, and Bout equals A′B plus A′Bin plus BBin, the three cases where the bits being subtracted exceed A, namely B alone, Bin alone with B zero, and both together. The borrow out simplifies to A′(B plus Bin) plus BBin. Subtraction by adder and subtraction by borrow chain give the same difference bits, with borrow out equal to the complement of carry out in the adder form at each matching column, but the borrow equations are what a subtractor-structured question asks for.`,
      },
      {
        title: "Multiplexers, demultiplexers, and Shannon expansion",
        body: `A 2:1 MUX routes D0 when S = 0 and D1 when S = 1, giving Y = S′D0 + SD1 directly from the two select cases. A 4:1 MUX uses two select bits S1S0 to choose among D0 to D3 in binary order, and in general k select bits choose among 2ᵏ data inputs, so 8:1 needs 3 selects and 16:1 needs 4. The reason a MUX implements any function is Shannon expansion: F = S′F restricted to S = 0 plus S F restricted to S = 1, where the data inputs are the two cofactors of F with respect to the select variable. Implementing with select A, B and remaining variable C, each data input is whatever F becomes for that AB pair: C, C′, 0 or 1 combinations. A demultiplexer inverts the direction, routing one data input D to the selected output only, with Yi = D times the minterm of the select bits, so for a 1:4 DEMUX Y3 = D·S1·S0 and D = 0 forces every output to 0. Select order written above the table prevents the reversed-wiring error. The MUX shortcut works because fixing the select lines freezes the question being asked. With selects held at one combination, every remaining variable still varies freely, so the output must be some function of those remaining variables alone, and that function is exactly the cofactor wired to that data input. The shortcut fails only when the select order in the wiring differs from the select order in the table, swapping two cofactors. That single swap is the most common MUX error, which is why the order is written before any wire is drawn.`,
      },
      {
        title: "Decoders, encoders, priority encoders, and parity",
        body: `An n-to-2ⁿ decoder asserts exactly one output per input code, and its outputs are the minterms of the inputs: a 2-to-4 decoder gives Y0 = A1′A0′, Y1 = A1′A0, Y2 = A1A0′ and Y3 = A1A0, each optionally ANDed with an enable E so that E = 0 silences all outputs. ORing decoder outputs for the 1-rows implements any SOP function, sharing one decoder among several outputs that share minterms. An encoder reverses the mapping only for one-hot inputs: a 4-to-2 encoder gives Y1 = D2 + D3 and Y0 = D1 + D3, valid only when exactly one Di is active. With D1 and D3 both active those equations produce a code naming neither input uniquely, so simultaneous requests need a priority encoder, which outputs the highest-priority active index plus a valid flag, with D3 highest in the usual ordering; the valid flag distinguishes code 00 meaning D0 selected from code 00 meaning no request. Parity is XOR of the data bits, 1 exactly for an odd number of ones: data 1110010 has four ones, so its even-parity bit is 0. One parity bit detects any odd number of flips and no even number, and it locates nothing. The valid flag on a priority encoder deserves the same care as the code bits. Code 00 is ambiguous by itself, since it can mean that input zero won or that nobody asked. The flag removes the ambiguity at the cost of one extra wire. Omitting it is the encoder version of reading bits without a label: the pattern is present but its meaning is not.`,
      },
      {
        title: "ROM, PLA and PAL: which array is programmable decides sharing",
        body: `Programmable logic implements sums of products by choosing what each array computes. A ROM has a fixed AND array that generates every minterm of the inputs and a programmable OR array, so each output ORs whichever minterm lines are programmed. Nothing is shared or saved in the AND array, because all minterms exist whether an output uses them or not, and the cost grows as 2 to the n minterm lines for n inputs. A PLA makes both arrays programmable: the AND array generates only the product terms the design needs, and those product terms may be shared by several outputs through the programmable OR array, so a product used by two functions is generated once. A PAL has a programmable AND array but a fixed OR array, with a fixed number of AND outputs wired to each function output. The fixed OR grouping is cheaper and faster to manufacture but inflexible: a function needing more product terms than its fixed OR inputs cannot be implemented directly, and a product needed by two outputs must be generated twice, once in each output group, because the fixed wiring cannot share it. The counting discipline is therefore to list the product terms per output, mark which are identical across outputs, and then charge shared terms once for a PLA, twice for a PAL, and not at all in the ROM AND array, which instead charges for every minterm.`,
      },
      {
        title: "Delay, critical path, and hazards with their assumptions",
        body: `Real gates settle in time: propagation delay bounds when the output is guaranteed correct, contamination delay bounds how soon it may start changing, and fan-out loading slows both, none of which Boolean algebra models. Delays add along a serial path, for example inverter, AND and OR delays of 1, 2 and 1.5 ns give a 4.5 ns path, but reconverging parallel paths settle at the maximum path delay plus the final gate, never the sum of both paths; the critical path is simply the longest input-to-output path under the stated model. A hazard is a transient wrong output from unequal path delays. In F = AC′ + BC with A = B = 1, the steady output is C′ + C = 1 before and after any C change, yet the first product can turn off before the second turns on, glitching low: a static-1 hazard. Adding the logically redundant consensus term AB bridges that interval, giving F = AC′ + BC + AB with an unchanged truth table. The dual static-0 hazard in POS form needs a redundant sum term, a dynamic hazard changes multiple times for one intended change, and a function hazard arises when several inputs change together; every hazard claim must state SOP or POS form and the single-input-change assumption. The consensus cure works because the added term is the bridge between two neighbouring groups. On the K-map the two original groups sit side by side, and the consensus product covers the shared border cells that the hand-off between groups traverses. While the changing signal is in transit, at least one of the three terms is therefore 1 at every instant. The cure fails, or becomes pointless, when the inputs change together rather than one at a time, because then the output may legitimately pass through intermediate values belonging to neither starting nor ending row. A hazard fix is thus always a statement about a stated transition, never a blanket promise for all switching. The three hazard families must be told apart by the settled values and the number of inputs that change. A static-0 hazard is the dual of static-1: the output should stay 0 during a single input change but glitches to 1. It arises in POS form when two sum terms hand off through different delays, and the cure is the dual redundant sum term bridging the zero groups. A dynamic hazard occurs when the output should change once, say 0 to 1, but changes several times, 0 to 1 to 0 to 1, because in a multilevel circuit the changing input reaches the output through paths of different delays and an intermediate product pulses on and off before the longest path settles. No single consensus term cures a multilevel dynamic hazard in general; synchronous sampling after the maximum path delay, or redesign, is the answer. A function hazard is different in kind: several inputs change at once, so the circuit legitimately passes through intermediate input rows that belong to neither the starting nor the ending row, and the output may pulse even with zero gate-delay mismatch. If any intermediate row has a different output, a pulse is possible for some change ordering, and no redundant term can remove it, because the intermediate row genuinely requires that output. Function hazards are managed by controlling input skew or by sampling after settling, never by consensus terms.`,
      },
    ],
    worked: [
      {
        title: "Derive the full adder and trace A = B = Cin = 1 and A = 1, B = 0, Cin = 1",
        body: `The sum bit must be 1 for odd counts of ones, so S = A ⊕ B ⊕ Cin. The carry must be 1 for counts of two or three, so Cout = AB + ACin + BCin, the OR of the three possible pairs, which is the majority function. Trace all ones: S = 1 ⊕ 1 ⊕ 1 = 1, each pair term is 1 so Cout = 1, and the outputs read as binary 11 = 3, matching 1 + 1 + 1. Trace A = 1, B = 0, Cin = 1: S = 1 ⊕ 0 ⊕ 1 = 0, and Cout = 0 + 1 + 0 = 1, giving binary 10 = 2, matching the arithmetic total. Structurally, a first half adder forms A ⊕ B and AB; a second half adder XORs A ⊕ B with Cin for S and ANDs A ⊕ B with Cin; an OR of AB and that result is Cout. Checking the two traces against the integer totals 3 and 2 verifies both the parity sum and majority carry equations.`,
      },
      {
        title: "Trace the 4-bit ripple addition 0101 + 0011 column by column",
        body: `Add A = 0101₂ = 5 and B = 0011₂ = 3 with initial carry C0 = 0, stages counted from the least significant bit. Bit 0: A0 = 1, B0 = 1, Cin = 0, so S0 = 0 and Cout = 1. Bit 1: A1 = 0, B1 = 1, Cin = 1, so S1 = 0 because three-input XOR totals two ones, and Cout = 1 from the A1Cin and B1Cin pairs. Bit 2: A2 = 1, B2 = 0, Cin = 1, so S2 = 0 and Cout = 1. Bit 3: A3 = 0, B3 = 0, Cin = 1, so S3 = 1 and Cout = 0. Reading sum bits from most significant to least gives 1000₂ = 8, matching 5 + 3. The trace also shows the ripple explicitly: the carry born at bit 0 is a live input to bits 1, 2 and 3 in turn, which is why the most significant result cannot settle until that chain completes.`,
      },
      {
        title: "Implement F(A, B, C) = Σm(1, 2, 6, 7) with a 4:1 MUX",
        body: `Use A and B as select lines S1S0, in that order, leaving C to form the data inputs. For AB = 00 the function rows are m0 = 0 at C = 0 and m1 = 1 at C = 1, so F = C and D0 = C. For AB = 01 the rows are m2 = 1 and m3 = 0, so F falls as C rises and D1 = C′. For AB = 10 the rows are m4 = 0 and m5 = 0, so D2 = 0. For AB = 11 the rows are m6 = 1 and m7 = 1, so D3 = 1. Wire D0 = C, D1 = C′, D2 = 0, D3 = 1, with selects A, B. This is Shannon expansion twice over: each data input is the cofactor of F for one select combination. Reversing the select order would exchange the AB = 01 and AB = 10 cases and wire C′ and 0 into the wrong inputs, which is why the select order is written above the table before connecting anything.`,
      },
      {
        title: "Remove the static-1 hazard in F = AC′ + BC and compute a critical path",
        body: `Set A = B = 1 in F = AC′ + BC. Before a C transition either C = 0 makes the first term 1, or C = 1 makes the second term 1, so the steady output is 1 on both sides. During the change, however, the inverted C path and the direct C path have different delays; the term AC′ can fall before BC rises, leaving both products 0 and F glitching to 0. This is a static-1 hazard under the single-input-change assumption for C. The consensus theorem, XY + X′Z + YZ = XY + X′Z, identifies AB as the redundant term here. The safe form F = AC′ + BC + AB keeps AB = 1 throughout the transition when A = B = 1, while the steady-state table is unchanged because AB is logically redundant. For timing, suppose two parallel paths of 2.5 ns and 4.0 ns reconverge at a final OR gate of 1.0 ns: settling takes max(2.5, 4.0) + 1.0 = 5.0 ns, the slower path plus the final gate, not the sum of all three delays.`,
      },
      {
        title: "Variant: subtract 0101 − 0011 with the same adder hardware",
        body: `Step 1, state the rule. Subtraction is addition of the complement: A − B = A + B′ + 1 in fixed width, where the final carry is discarded. Set SUB = 1, which XORs every B bit and presets the initial carry C0 = 1. Step 2, form the transformed subtrahend. B = 0011 becomes B′ = 1100, and A stays 0101. Step 3, add bit 0. A0 = 1, transformed B0 = 0, C0 = 1. Two ones give sum bit 0 and carry-out 1. Step 4, add bit 1. A1 = 0, transformed B1 = 0, carry-in 1. One one gives sum bit 1 and carry-out 0. Step 5, add bit 2. A2 = 1, transformed B2 = 1, carry-in 0. Two ones give sum bit 0 and carry-out 1. Step 6, add bit 3. A3 = 0, transformed B3 = 1, carry-in 1. Two ones give sum bit 0 and carry-out 1. Step 7, read the result. Sum bits from most to least significant are 0010, which is 2, matching 5 − 3. The final carry-out here is 1 and is discarded in 4-bit width. Step 8, interpret that carry correctly. In subtraction a discarded final carry of 1 signals that no unsigned borrow was needed, since 5 was at least 3, while a final carry of 0 would signal an unsigned underflow wrapped modulo 16. Signed overflow is judged separately, by the sign rule for subtraction, and must never be read off the discarded carry. One adder, one control bit, two operations: that reuse is why the SUB XOR network and the preset carry exist.`,
      },
      {
        title: "Subtract 5 minus 3 with full subtractor borrow equations, bit by bit",
        body: `Use A equal 0101 and B equal 0011, processing bit 0 first with borrow in 0, and evaluate D equals A XOR B XOR Bin and Bout equals A′B plus A′Bin plus BBin at every column. Step 1, bit 0: A0 is 1, B0 is 1, Bin is 0. Difference D0 is 1 XOR 1 XOR 0, which is 0. Borrow out is A′B which is 0, plus A′Bin which is 0, plus BBin which is 0, so Bout is 0. Step 2, bit 1: A1 is 0, B1 is 1, Bin is 0. D1 is 0 XOR 1 XOR 0, which is 1. Bout is A′B, which is 1 times 1, namely 1, so Bout is 1. This is the half subtractor borrow case, A equal 0 and B equal 1. Step 3, bit 2: A2 is 1, B2 is 0, Bin is 1. D2 is 1 XOR 0 XOR 1, which is 0. Bout terms are A′B equal 0, A′Bin equal 0 because A is 1, and BBin equal 0, so Bout is 0. The incoming borrow is absorbed exactly here. Step 4, bit 3: A3 is 0, B3 is 0, Bin is 0. D3 is 0 and Bout is 0. Step 5, read the result. Difference bits from most to least significant are 0010, value 2, matching 5 minus 3, and the final borrow out is 0, confirming no unsigned underflow. The half subtractor is the same equations with Bin forced to 0, which is why bit 1, with Bin 0, produced the pure A′B borrow.`,
      },
      {
        title: "Implement F equal sum of minterms 0, 2 and 5 with a decoder as function generator",
        body: `Use a 3-to-8 active-high decoder with inputs A, B, C and all outputs Y0 through Y7, where Yk is 1 exactly when ABC equals the binary form of k, and one OR gate. Step 1, list the required rows. F is 1 at 000, 010 and 101, and 0 at 001, 011, 100, 110 and 111. Step 2, connect the decoder outputs for the 1 rows to the OR gate, namely Y0, Y2 and Y5. Leave Y1, Y3, Y4, Y6 and Y7 unconnected. Step 3, verify row by row. At ABC equal 000 only Y0 is 1, so the OR output is 1. At 001 only Y1 is 1, it is not connected, so the OR output is 0. At 010 only Y2 is 1, so the output is 1. At 011 only Y3 is active and unconnected, so the output is 0. At 100 only Y4 is active, output 0. At 101 only Y5 is active, output 1. At 110 only Y6 is active, output 0. At 111 only Y7 is active, output 0. The OR column is therefore 1 exactly at minterms 0, 2 and 5, which is F. Step 4, note the active-low variant. With an active-low decoder the selected output is 0 and the others are 1, so a NAND gate combining the same three outputs gives 1 exactly when one of them is the selected 0, reproducing F, while an OR gate would give the complement pattern. The decoder is doing the AND array of a canonical SOP for free, which is why ORing its outputs needs no minimisation to be correct, only to be cheap.`,
      },
      {
        title: "Share product AB in ROM, PLA and PAL for F1 equal AB plus AC and F2 equal AB plus BC",
        body: `Work with inputs A, B, C. Step 1, expand both functions to minterms. F1 equals AB plus AC is 1 at 101, 110 and 111, minterms 5, 6 and 7. F2 equals AB plus BC is 1 at 011, 110 and 111, minterms 3, 6 and 7. The product AB appears in both functions, and minterms 6 and 7 appear in both expansions. Step 2, ROM realisation. A 3-input ROM generates all eight minterms m0 through m7 in its fixed AND array whether they are used or not. Program the OR array so F1 ORs lines m5, m6 and m7, and F2 ORs lines m3, m6 and m7. The shared lines m6 and m7 exist once, but the AND array still paid for all eight minterms including the unused m0, m1, m2 and m4 lines. Step 3, PLA realisation. Generate only the needed products AB, AC and BC in the programmable AND array, three product terms in total, with AB generated once. Program F1 as the OR of AB and AC, and F2 as the OR of AB and BC, sharing the single AB product between both outputs. Step 4, PAL realisation. Assume each output has a fixed OR of two product inputs, matching the two products per function. The fixed wiring cannot share a product between output groups, so the programmable AND array must generate AB twice, once feeding F1 and once feeding F2, plus AC and BC, for four product generations in total. Step 5, compare the charges. ROM pays eight fixed minterms, PLA pays three shared products, and PAL pays four duplicated products under the stated two-input fixed OR, which is exactly the flexibility ordering the three device names promise.`,
      },
      {
        title: "Static-0 hazard in POS form: timing glitch and the redundant sum factor",
        body: `Let F equal the product A plus C times A′ plus B, with B equal C equal 0 held fixed, and let A change from 0 to 1. Step 1, check the settled values. Before the change A equal 0 gives the first factor 0 and the second factor A′ plus B equal 1, so F is 0. After the change A equal 1 gives the first factor 1 and the second factor 0 plus B, which is 0, so F is still 0. The output should stay 0 throughout this single-input change. Step 2, assign the stated path delays to the output. The direct A path through the first OR and the final AND takes 2 ns in total, while the A path through the inverter and the second OR takes 4 ns in total. Step 3, trace the glitch. At time 0, F is 0. At 2 ns the direct path has raised the first factor to 1, but the inverted path has not yet lowered the second factor from 1, so both factors are 1 and F glitches to 1. At 4 ns the second factor falls to 0 and F returns to 0. A momentary 1 where 0 was required is a static-0 hazard, the POS dual of the static-1 case. Step 4, add the redundant sum factor B plus C, giving F equal A plus C times A′ plus B times B plus C. With B equal C equal 0 that factor is 0 for the whole transition, holding F at 0 while the other two factors hand off. Step 5, verify redundancy. If the first two factors are both 1, then either A equal 1 forces B equal 1 through the second factor, or A equal 0 forces C equal 1 through the first factor, and in both cases B plus C is 1, so the added factor never changes the settled truth table.`,
      },
      {
        title: "Function hazard from simultaneous inputs, and dynamic hazard from unequal multilevel paths",
        body: `Case one, function hazard. Let F equal A XOR B and let both inputs change together from 00 to 11. The settled output is 0 at both ends, since equal inputs give XOR 0. Suppose A arrives 2 ns before B because of input skew. For those 2 ns the circuit genuinely sees input 10, and XOR of 1 and 0 is 1, so the output pulses to 1 for 2 ns before B arrives and the output settles back to 0. If B arrives first the intermediate row is 01, which also gives 1, so either ordering pulses. No consensus term can cure this, because the intermediate rows 10 and 01 require output 1 in F itself. The cure is to control skew or sample only after all inputs have settled, which is a system discipline, not a gate fix. Case two, dynamic hazard. In a multilevel circuit let one input change so that the settled output must go from 0 to 1 exactly once, with other inputs fixed, and let the three paths from the changing input to the output have total delays 2 ns, 5 ns and 8 ns, the middle path passing through an inverter into a series gate. Before 2 ns the output is 0. At 2 ns the shortest path turns its product on and the output rises to 1. At 5 ns the inverter path cancels that product at the series gate before the longest path has arrived, and the output falls to 0. At 8 ns the longest path turns the final product on and the output rises to 1 and stays there. One intended transition became 0 to 1 to 0 to 1, three transitions in all. Sampling after 8 ns plus the final gate delay, or redesigning the multilevel paths, is the remedy, since the hazard lives in the path delays rather than in one adjacent pair of K-map groups.`,
      },
    ],
    exam: [
      {
        question: `Practice: A full adder has A = 1, B = 0, Cin = 1. Its outputs are: A) S = 1, Cout = 0 B) S = 0, Cout = 1 C) S = 1, Cout = 1 D) S = 0, Cout = 0`,
        answer: `Correct: B. The sum is parity: 1 ⊕ 0 ⊕ 1 = 0, since exactly two inputs are 1. The carry is majority: the pair A·Cin is 1, so Cout = AB + ACin + BCin = 1. The outputs read as binary 10, the value 2 of the arithmetic total. A keeps an odd-parity intuition from a two-input half adder and forgets Cin. C assumes the carry must accompany a 1 sum or that three ones are present. D computes the sum correctly but misses the one input pair, A and Cin, that already forces a carry. Both equations must be evaluated, not just one of them.`,
      },
      {
        question: `Practice: With C1 = G0 + P0C0 and C2 = G1 + P1C1, the expanded carry C2 is: A) G1 + P1C0 B) G0 + P0C0 C) G1 + P1G0 + P1P0C0 D) P1P0C0`,
        answer: `Correct: C. Substitute the expression for C1 into C2: C2 = G1 + P1(G0 + P0C0), then distribute P1 to get G1 + P1G0 + P1P0C0. The three terms read physically as generate at bit 1, propagate a bit-0 generate through bit 1, or propagate the initial carry through both bits. A uses C0 where C1 belongs, skipping the expansion of the first stage. B is simply C1 relabelled, one stage short. D keeps only the initial-carry path and drops both generate terms, so it asserts no carry when bit 1 itself generates one. Expansion by repeated substitution is the whole carry-lookahead construction.`,
      },
      {
        question: `Practice: A 3-to-8 active-high decoder receives ABC = 110. Which output is active? A) Y3 only B) Y5 only C) Y6 only D) All outputs at 1`,
        answer: `Correct: C. Binary 110 is decimal 6, and an active-high decoder asserts exactly the output whose index equals the input code, here Y6, with all others 0. A reads the bits in reverse order, taking 011 = 3, which contradicts the stated order with A as most significant bit. B is an off-by-one index, one below the code value. D describes no decoder behaviour; one-hot means exactly one active line in this mode. The decoder outputs are minterms, and Yk is 1 exactly on row k, so the input code itself is the active output number.`,
      },
      {
        question: `Practice: What is the even-parity bit for data 1110010? A) 1, because parity bits are always set B) 0, because the data already has an even number of ones C) It cannot be determined without the data length D) 1, because there are four ones`,
        answer: `Correct: B. The data 1110010 contains four ones, already even, so the even-parity bit is 0 and the total stays even. A states a rule that does not exist; the parity bit is computed from the count. C is wrong because the convention, even parity, is given in the question, making the bit fully determined. D reaches 1 by treating any nonzero count as requiring a set bit, which is exactly the odd-parity reflex the question tests against. Parity then detects any odd number of later flips and misses every even number, including this zero-flip case being correctly even.`,
      },
      {
        question: `Practice: For F = AC′ + BC with A = B = 1 and C changing, which redundant term bridges the transition and removes the static-1 hazard? A) AB B) AC C) A′C D) ABC′`,
        answer: `Correct: A. During the C change, AB = 1 throughout when A = B = 1, holding F at 1 while the AC′ term falls and the BC term rises at different delays; AB is the consensus term of the two existing products. B, AC, is 0 during the first half of the transition when C = 0, so it cannot bridge. C is 0 whenever A = 1, giving no cover at all in this case. D also vanishes again when C = 1, failing to cover the boundary where the other two terms hand off. The redundant term must be 1 for the whole single-input transition, which is checkable on the K-map as the group covering the boundary cells.`,
      },
      {
        question: `Practice: How many select lines does an 8:1 multiplexer need? A) 2 B) 3 C) 8 D) 16`,
        answer: `Correct: B. Each select line doubles the number of selectable inputs, so k select lines choose among 2 raised to k inputs. Solving 2 raised to k = 8 gives k = 3, since 2 cubed is 8. Option A gives only 4 inputs, one bit short. Option C confuses the number of data inputs with the number of chooser switches, spending a switch per input. Option D overshoots in the other direction, since 16 inputs would need 4 select lines. Counting doublings, 1 to 2 to 4 to 8, lands on three select lines directly.`,
      },
      {
        question: `Practice: A full subtractor has A equal 0, B equal 1 and borrow in equal 1. Its difference and borrow out are: A) D 0, Bout 0 B) D 0, Bout 1 C) D 1, Bout 1 D) D 1, Bout 0`,
        answer: `Correct: B. Difference is A XOR B XOR Bin, which is 0 XOR 1 XOR 1, equal 0. Borrow out is A′B plus A′Bin plus BBin. With A equal 0 the first two terms are both 1 through A′, so Bout is 1 regardless of the third term. In words, subtracting B plus Bin, which is 2, from A equal 0 must borrow. A gets the difference right by parity but misses that A equal 0 with any positive subtrahend forces a borrow. C adds the two subtrahend bits as if difference were their sum. D misses the borrow that the A′B and A′Bin terms both assert.`,
      },
      {
        question: `Practice: Two outputs are F1 equal AB plus AC and F2 equal AB plus BC. How many product terms must a PLA generate, counting the shared AB once, and how many must a PAL with fixed OR groups generate? A) PLA 4, PAL 3 B) PLA 3, PAL 4 C) PLA 3, PAL 3 D) PLA 4, PAL 4`,
        answer: `Correct: B. The distinct products are AB, AC and BC. A PLA generates each programmable product once and shares AB between both OR arrays, for three product generations. A PAL has fixed OR wiring per output, so the shared AB must be generated twice, once inside each output group, giving four generations: AB twice, plus AC, plus BC. A duplicates nothing and shares everything, which no fixed-OR device can do. C charges the PAL the PLA sharing it cannot perform. D charges the PLA for generating AB twice, which is precisely the sharing a PLA exists to provide.`,
      },
      {
        question: `Practice: A POS circuit should stay at output 0 while A changes, with the other factor held at 0, but glitches to 1. This is a static-0 hazard, and the bridging factor type is: A) A redundant product AB added in SOP form B) A redundant sum factor that is 0 throughout the transition C) A tied output to 0 D) No fix exists for static-0 hazards`,
        answer: `Correct: B. In POS form the dual cure is a redundant sum factor that equals 0 for the whole single-input transition, holding the AND of factors at 0 while the two real factors hand off at different delays. The factor is logically implied by the other factors, so the truth table is unchanged. A adds a product term, which belongs to the SOP static-1 cure and would not hold a POS output at 0. C hard-wires the output and destroys the function on every other row. D is false by duality with the static-1 consensus cure.`,
      },
      {
        question: `Practice: F equals A XOR B, and A and B both change from 0 to 1 at slightly different times. A pulse appears at the output. The hazard type and correct remedy are: A) Static-1 hazard, add the consensus term AB B) Function hazard, since intermediate rows 10 and 01 genuinely output 1, so control skew or sample after settling C) Dynamic hazard, shorten the longest path D) No hazard, because settled outputs agree`,
        answer: `Correct: B. Several inputs changed together, so the circuit passed through an intermediate row, 10 or 01 depending on arrival order, and both rows require XOR output 1 while both settled rows require 0. That is a function hazard, arising from the change itself rather than from gate delay mismatch on one input. A consensus term cannot help because the intermediate row legitimately outputs 1 in the specified function. C names the multilevel multiple-transition family, which needs a single intended transition. D ignores the transient row, which is the whole phenomenon.`,
      },
    ],
    cheat: [
      "Half adder: S = A ⊕ B, C = AB. Full adder: S = A ⊕ B ⊕ Cin, Cout = AB + ACin + BCin, the majority function.",
      "Ripple carry delay grows about linearly with bits; lookahead uses G = AB, P = A ⊕ B, Ci+1 = Gi + PiCi expanded in parallel.",
      "Subtract with the adder: A − B = A + B′ + 1; SUB control XORs B bits and presets C0 = SUB.",
      "k select bits choose among 2ᵏ inputs. 2:1 MUX: Y = S′D0 + SD1; data inputs are the cofactors of F.",
      "Decoder outputs are minterms with enable E; OR the 1-row outputs for SOP. Encoder assumes one-hot; priority encoder adds valid flag.",
      "Parity bit is XOR of data: detects odd numbers of flips, never even numbers, and locates no error.",
      "Serial delays add along one path; parallel reconverging paths settle at max path plus final gate: the critical path.",
      "Static-1 hazard in SOP: add the consensus product bridging adjacent groups; dual redundant sum for static-0 in POS.",
      "Full subtractor: D = A ⊕ B ⊕ Bin and Bout = A′B + A′Bin + BBin; half subtractor forces Bin = 0, leaving Bout = A′B exactly when A = 0 and B = 1.",
      "ROM, PLA, PAL sharing: ROM generates every minterm in a fixed AND array; PLA generates only needed products and shares each once; PAL has fixed OR groups, so a shared product must be generated again per output.",
      "Hazard families: static means settled output is unchanged yet glitches back and forth; dynamic means one intended change glitches through several transitions; function means several inputs change, so intermediate rows may genuinely require the pulsed value.",
      "Bridge test: the SOP consensus product must stay 1, or the POS redundant sum stay 0, for the whole single-input transition and cover the border between adjacent groups; a function hazard has no such cure — control skew or sample only after settling.",
    ],
    recap: `Combinational circuits are Boolean functions with a timing contract instead of memory: settled inputs give settled, specified outputs. Like a lock with no memory, the circuit answers only the present dial setting, which is why the same adder can add and subtract, why a MUX freezes selects and wires cofactors, and why a hazard bridge must cover one stated hand-off. Adders expose the structure most clearly, with parity for sum, majority for carry, a serial ripple in the simple chain and generate-propagate expansion in lookahead. The same adder subtracts under a control bit, MUXes implement functions through Shannon cofactors, decoders generate minterms for ORing, encoders compress one-hot codes, and parity checks odd error counts only. Real gates add propagation and contamination delay, and hazards are disciplined away with redundant consensus terms under stated single-change assumptions.`,
    code: {
      title: "Verify full adder, ripple addition, and the 4:1 MUX function exhaustively",
      language: "python",
      code: `def full_adder(a, b, cin):\n    s = a ^ b ^ cin\n    cout = (a and b) or (a and cin) or (b and cin)\n    return int(s), int(cout)\n\nfor a in (0, 1):\n    for b in (0, 1):\n        for cin in (0, 1):\n            s, cout = full_adder(a, b, cin)\n            assert cout * 2 + s == a + b + cin\n\ndef ripple4(a, b):\n    carry = 0\n    out = 0\n    for i in range(4):\n        s, carry = full_adder((a >> i) & 1, (b >> i) & 1, carry)\n        out |= s << i\n    return out, carry\n\nprint(ripple4(0b0101, 0b0011))\n\ndef mux_function(a, b, c):\n    data = [c, 1 - c, 0, 1]\n    return data[(a << 1) | b]\n\nones = [m for m in range(8) if mux_function((m >> 2) & 1, (m >> 1) & 1, m & 1)]\nprint(ones)`,
      explanation: "The full-adder loop asserts the defining invariant Cout·2 + S = A + B + Cin on all eight input triples, covering the parity sum and majority carry at once. The ripple function chains four stages with carry passed upward, reproducing 0101 + 0011 = 1000 with no final carry. The MUX function encodes the worked wiring D0 = C, D1 = C′, D2 = 0, D3 = 1 and lists its 1-rows as 1, 2, 6, 7, exactly Σm(1, 2, 6, 7).",
    },
    diagram: {
      title: "Full adder from two half adders",
      caption: "Sum is the XOR of all three bits; carry is the OR of the pairwise majority terms.",
      mermaid: `flowchart LR\n    A[A] --> H1[Half adder 1]\n    B[B] --> H1\n    H1 --> X[XOR with Cin]\n    Cin[Cin] --> X\n    X --> S[Sum]\n    H1 --> O[OR]\n    X --> A2[AND carry path]\n    Cin --> A2\n    A2 --> O\n    O --> Cout[Cout]`,
    },
  },
  "gate-cs-digital-logic-sequential-circuits-flip-flops-registers-counters-fsms": {
    intro: `Keep a notebook beside a question sheet: the sheet, called D, may change freely, but the notebook, called Q, copies it only when a bell rings at one chosen clock edge. Between rings the notebook holds its old entry, and that enforced delay between seeing a value and storing it is the whole idea of memory here. A sequential circuit's output depends on its current inputs and on a stored state summarising the relevant past, because feedback lets a storage element hold a value after the commanding input is removed. This lesson builds that memory from SR and D latches, edge-triggered flip-flops with their characteristic and excitation tables, setup and hold timing with metastability and synchronisers, registers and shift registers, ripple and synchronous binary counters including MOD-N, ring and Johnson counters, and Moore and Mealy finite-state machines with encoding, minimisation, overlapping sequence detection and reset discipline. The invariant method throughout is present state plus inputs, evaluated through combinational logic, becomes next state only at the active clock event; a combinational truth table alone never describes this behaviour.`,
    foundations: `Q denotes the present stored state and Q⁺ the next state scheduled for the active clock event; the active edge, rising or falling, must be stated for every flip-flop, and inputs here are active-high. A state captures exactly the past information that can affect future behaviour, nothing more. Setup time is the stability interval required before the active edge, hold time the stability interval required after it, and clock-to-Q delay runs from the edge to the output change, with maximum values used for setup checks and minimum values for hold checks. Synchronous reset takes effect only at an active edge, while asynchronous reset acts immediately and its release has its own recovery and removal timing. The initial or reset state is part of the specification, and behaviour in unused states is part of it too. Prerequisites are Boolean logic, combinational circuits and binary adders, since every sequential stage is storage wrapped around combinational next-state logic.`,
    concepts: [
      {
        title: "Start here: a notebook that writes only when the bell rings",
        body: `Imagine a student with a notebook and a question sheet. The sheet, called D, can be changed at any moment. The notebook entry, called Q, cannot. The notebook is copied from the sheet only at the instant a bell rings, at one chosen clock edge, and between rings the notebook keeps whatever it already holds however frantically the sheet changes. Run the tiny trace. Before the first ring the sheet says D = 1, so at the ring the notebook becomes Q = 1. Midway to the next ring someone changes the sheet to D = 0. The notebook still reads 1, because no bell has rung. At the next ring it finally copies the 0. Memory is precisely this delay between seeing a value and being allowed to store it. Three plain words follow. The state is what the notebook currently holds. The next state is what it will hold if the bell rings now with the present sheet and notebook. The clock edge is the bell instant, rising from low to high in this lesson, and only that instant matters. Contrast the notebook with an open doorway. A level-sensitive latch is the doorway: while the enable is held open, Q transparently follows any D change. A flip-flop is the notebook: one snapshot per bell, then stillness. Almost every timing idea in this chapter is a variation on when the snapshot is safe to take.`,
      },
      {
        title: "Feedback loop: two gates holding each other's hand",
        body: `Two cross-coupled NOR gates form an SR latch in which each output feeds the other gate, so the pair reinforces its own stable configuration after the inputs are removed; that feedback is the memory. With S = 1, R = 0 the latch sets Q = 1, with S = 0, R = 1 it resets Q = 0, and with S = R = 0 each gate reproduces the other's output inverted, holding the state. The combination S = R = 1 forces both NOR outputs to 0, destroying the complementary Q and Q′ relationship the latch depends on. When both inputs are then released to 0 together, each gate tries to drive its output to 1 and the final state is decided by which gate is faster, an unpredictable race, so S = R = 1 is forbidden rather than a third stored value. Gating the latch with enable E blocks input changes while E = 0 and allows them while E = 1, but the forbidden combination still exists whenever the gate is enabled. The race on release is unknowable for a concrete reason. When S and R fall together, each gate starts driving its output toward 1, and the first output to rise begins forcing the other back down. Which gate wins depends on microscopic transistor differences, temperature and supply noise on that particular chip at that particular instant. No logic equation can predict the winner, so a well-formed design never asks the question. Forbidden here means the specification refuses to promise an answer, not that the circuit explodes.`,
      },
      {
        title: "D latch transparency versus the edge-triggered D flip-flop",
        body: `The D latch removes the forbidden state by deriving complementary requests from one data input, S = E·D and R = E·D′, so S and R can never both be 1. While E = 1 the latch is transparent: Q follows D through as many changes as occur during the active level, and while E = 0 it holds the last followed value. That level sensitivity lets a value race through transparent stages during one long enable pulse, which synchronous designs must avoid. The edge-triggered D flip-flop instead samples D only at the active clock edge, Q⁺ = D, and holds Q between edges however D moves; in the standard trace D rising mid-cycle changes nothing, and only the next active edge captures it. A master–slave pair explains the behaviour with two latches enabled on opposite clock phases: the master captures the input while the slave holds the output, then the master closes and the slave transfers, so the input cannot flow continuously through during one level.`,
      },
      {
        title: "SR, T and JK flip-flops: characteristic equations and race-around",
        body: `At the active edge each flip-flop type defines Q⁺ from present Q and inputs. The SR flip-flop holds for S = R = 0, resets for 01, sets for 10 and forbids 11, summarised for the legal cases by Q⁺ = S + R′Q. The T flip-flop holds for T = 0 and toggles for T = 1, Q⁺ = T ⊕ Q, since XOR with 0 preserves Q and XOR with 1 complements it. The JK flip-flop keeps the SR set, reset and hold cases but defines J = K = 1 as toggle, Q⁺ = JQ′ + K′Q, removing the forbidden input by giving it defined behaviour. In a level-triggered JK circuit with J = K = 1, the changing Q feeds back while the clock is still active and the output can toggle repeatedly within one clock level, the race-around condition, cured by master–slave or edge-triggered construction. Race-around is a feedback-during-the-level defect and is distinct from metastability, which is an analogue sampling-boundary effect. Its timing form is precise: in a level-triggered JK with J equal K equal 1, each clock-to-Q delay during one long active clock level allows one more unwanted toggle, so a clock high time longer than the flip-flop delay produces multiple toggles and a final state that depends on pulse width. The SR latch release race is the analogue cousin, where S equal R equal 1 forces both NOR outputs to 0 and the winner on simultaneous release is decided by unmatched gate delays. Both races are cured by construction, master-slave or edge triggering for JK and complementary steering for D, not by hoping the delays match.`,
      },
      {
        title: "Excitation tables: solving backwards from desired transitions",
        body: `A characteristic table runs forwards, inputs and present Q to next Q, while an excitation table runs backwards, present Q and desired Q⁺ to the required inputs, which is what design from a state table needs. For D the solution is immediate: D = Q⁺ for all four transitions. For T, solving Q⁺ = T ⊕ Q gives T = Q ⊕ Q⁺, so T = 1 exactly when the bit must change; the transition 1 to 0 therefore needs T = 1. For JK the table contains don't-cares: 0 to 0 needs J = 0, K = X; 0 to 1 needs J = 1, K = X; 1 to 0 needs J = X, K = 1; 1 to 1 needs J = X, K = 0, with X free because set and reset actions are not both active in those rows. The don't-cares are design freedom to be spent simplifying the input equations, not missing data. The conversion method is then mechanical: write the desired state table, substitute excitation values per flip-flop, and minimise each input with a K-map before assigning unused-state behaviour. The JK don't-cares are genuine freedom, and spending them well is where the gate saving hides. On a 0-to-1 transition only J matters, because K is never asked to act while the output is rising, so K may be chosen purely to make the K-map group larger. The same logic frees J on falling transitions. Treating an X as an unknown to be feared wastes that freedom. Treating it as a free choice to be optimized is the point of the excitation table. The shortcut fails only if a don't-care is spent in a way that also distorts an unused-state row the designer intended to control, so unused rows must be fixed before the final simplification, not discovered after it. The same excitation idea runs circuit analysis in reverse. Given a wired circuit, read each flip-flop input equation, substitute into the characteristic equation to get next state as a function of present state and inputs, and tabulate every present-state and input row. For a D flip-flop wired with D equal Q XOR X, the next state is Q XOR X, so X equal 0 holds and X equal 1 toggles, revealing a T flip-flop with T equal X wearing a D package. Conversion is the deliberate version of that reading: to make a D flip-flop behave as a JK, set the D equation equal to the JK characteristic right side, D equal JQ′ plus K′Q, and build that combinational logic in front of D. In general, equate the available device characteristic equation to the desired next-state function and solve for its inputs, spending don't-cares only after unused rows are fixed.`,
      },
      {
        title: "Being ready at the bell: setup, hold, and the danger zone",
        body: `Reliable sampling needs D stable before the edge for the setup time and still stable after it for the hold time, with the new Q appearing after the clock-to-Q delay. For a register-to-register path the period must satisfy Tclk ≥ tcq,max + tcomb,max + tsetup, using maximum delays, because the launched value must traverse the logic and arrive early enough for the next capture edge. Hold uses the opposite corner, tcq,min + tcont,min ≥ thold, because a value arriving too early corrupts the capture at the current edge; fast logic can therefore violate hold while easily meeting setup. If D changes inside the setup-hold window the storage element can go metastable, hovering at an unstable analogue level before resolving unpredictably, which no logic equation describes. A two-flip-flop synchroniser lets the first stage absorb that resolution for one extra cycle before synchronous logic consumes the signal, reducing propagation probability without abolishing it, and it does not rescue narrow pulses or mutually consistent multi-bit buses, which need handshakes or an asynchronous FIFO. Mechanical bounce is a separate problem solved by debouncing after synchronisation. Waiting helps in a specific way. A metastable flip-flop is balanced like a pencil on its tip, and even a tiny average tilt resolves it quickly, so the probability of still being unresolved falls sharply with the extra resolution time a synchroniser stage provides. That is why one stage is useful and two stages are far better, and also why the synchroniser can promise a lower failure rate but never an exact arrival cycle. The snapshot may be taken from a still-wobbling notebook for one cycle. The discipline is to keep that wobbly value away from any logic that branches on it until it has settled.`,
      },
      {
        title: "Rows of notebooks: registers, counters, and state machines",
        body: `A register is n D flip-flops on a shared clock, loadable in parallel, and an enable MUX per bit gives DFF = E·D + E′·Q so the word holds when E = 0 and loads when E = 1 at the edge. Shift registers move bits one position per edge in SISO, SIPO, PISO or PIPO arrangements, with direction read from the wires, and a universal shift register adds hold, left, right and parallel-load modes under a control field. A counter is a register following a prescribed state cycle: ripple counters clock later stages from earlier outputs and accumulate delay and transient states, while synchronous counters share the clock and use next-state logic, for a 3-bit up-counter T0 = 1, T1 = Q0, T2 = Q1Q0, and for a down-counter T1 = Q0′, T2 = Q1′Q0′. A MOD-N counter needs k = ceil(log2 N) flip-flops, a ring counter circulates one 1 through n states with 000…0 as lockout, and a Johnson counter feeds back the inverted last bit for 2n states. An FSM wraps registers in a state table; Moore output depends on state alone, Mealy on state and input, so a 101 detector reaches its output on a transition and must fall back to the suffix-1 state after a match to catch overlaps, with binary, one-hot or Gray encoding chosen by flip-flop count against logic complexity, equivalent states merged by partition refinement, unused states given recovery, and asynchronous reset released synchronously. Unused states need an explicit exit because flip-flops do not power up politely. At switch-on, or after a voltage dip or a radiation upset, the registers can hold any encoding, including one the state diagram never drew. If the next-state logic from that encoding wanders among unused encodings forever, the machine is locked up even though every drawn transition is correct. The fix is cheap insurance: give every unused encoding a next state inside the legal cycle, or add a watchdog that forces a known state. The same reasoning applies to counters. A MOD-6 counter drawn only for six states but built from three flip-flops physically owns eight states, and the two undrawn ones will be visited by real hardware unless the specification sends them home. Drawing the full table, unused rows included, is what turns a diagram into a complete specification.`,
      },
      {
        title: "State reduction by partition refinement: merge only proven equivalents",
        body: `Two Moore states are equivalent when they have the same output and, for every input, move to equivalent next states. Partition refinement finds the coarsest such grouping without guessing. Start with one initial partition grouped by output alone, since states with different outputs can never merge. Then repeatedly refine: inside each block, split states whose next-state blocks differ for some input, using the current partition to name the block each next state belongs to. States that land in different destination blocks for the same input cannot be equivalent, because one input step exposes the difference. Repeat until a full pass splits nothing. The remaining blocks are the minimal states, and merging each block into one state gives the reduced machine with identical input-output behaviour from the corresponding start state. The iteration count matters: a difference two steps ahead in the future is invisible in the first pass and appears only after the block it passes through has itself split, so stopping after one pass can merge states that a longer input sequence distinguishes. Equivalence is a statement about all future input sequences, which is why the refinement must run to a fixed point and why the worked trace checks the pass where a late split occurs.`,
      },
      {
        title: "Ripple counters settle late, and the Johnson derivation from twisted feedback",
        body: `A ripple counter clocks each stage from the output of the previous stage, so a count change ripples down the chain one clock-to-Q delay at a time. While the ripple is in flight the register holds transient codes that are neither the old count nor the new count, yet any downstream decoder sampling in that window sees them as real. The most significant bit is valid only after all stages have rippled, roughly n times the per-stage delay for n bits, and that settling bound, not the input clock alone, limits usable frequency when the decoded count is consumed every cycle. A synchronous counter avoids the transient codes by updating all bits from one shared edge with precomputed next-state logic. The Johnson, or twisted-ring, counter is a shift register whose inverted last output feeds the first input. Starting from all zeroes, ones fill the register on successive shifts and then zeroes fill it as the feedback turns to 0, giving exactly 2n states for n flip-flops, each successive pair differing in one bit. The other encodings are not harmless leftovers: for a 4-bit Johnson counter they form a separate cycle, so the counter must be reset or loaded to a cycle state such as 0000 before use. Ring counters contrast by circulating a single 1 through only n states and locking up on the all-zeroes pattern unless preset.`,
      },
    ],
    worked: [
      {
        title: "Derive the 3-bit synchronous up-counter with T flip-flops and verify it",
        body: `Require the cycle 000, 001, 010, 011, 100, 101, 110, 111, then 000, with bits Q2Q1Q0 and a shared clock. Bit 0 changes on every count, so T0 = 1. Bit 1 changes exactly when bit 0 is currently 1, because the carry into bit 1 occurs on those transitions, so T1 = Q0. Bit 2 changes exactly when bit 1 is about to change while bit 0 is 1, that is Q1Q0 = 1, so T2 = Q1Q0. Verify 011: T0 = 1 toggles Q0 to 0, T1 = 1 toggles Q1 to 0, T2 = 1 toggles Q2 to 1, giving 100. Verify 101: T0 = 1 gives Q0 = 0, T1 = Q0_old = 1 gives Q1 = 1, T2 = Q1_old·Q0_old = 0 holds Q2 = 1, giving 110. From 111 all three T inputs are 1, all bits toggle, and the counter wraps to 000. Every present state was evaluated before its edge, and the update applies only at the active edge plus clock-to-Q delay.`,
      },
      {
        title: "Design a synchronous MOD-6 up-counter including unused-state recovery",
        body: `A MOD-6 counter needs k flip-flops with 2ᵏ ≥ 6, so k = 3, since two flip-flops give only four states. Choose the cycle 000 to 001 to 010 to 011 to 100 to 101 and back to 000, which is simply binary counting with the terminal count 101 redirecting to 000 instead of 110. The complete present-state table must also define the unused encodings 110 and 111, because physical flip-flops can power up or be disturbed there. Assign both unused states a synchronous next state of 000, so every illegal present state rejoins the legal cycle within one clock using the same edge discipline as normal counting. The behaviour is then defined for all eight present states: six follow the count, two recover to 000, and no state can lock up. Designing only the six-state cycle and checking 110 to see what the raw equations happen to do is incomplete; the naive binary equations would continue 110 to 111 to 000 and waste a cycle in an illegal state, which this specification expressly avoids.`,
      },
      {
        title: "Check a setup path and a hold path, finding one pass and one violation",
        body: `Setup check, ignoring skew and uncertainty: the launch flip-flop has clock-to-Q maximum 0.8 ns, the combinational logic maximum 3.2 ns, and the capture flip-flop setup time 0.5 ns. The minimum period is Tclk ≥ 0.8 + 3.2 + 0.5 = 4.5 ns, with the launched value required to be stable at the capture input at least 0.5 ns before its edge. Hold check on a short path: minimum clock-to-Q is 0.15 ns and minimum contamination delay through the logic is 0.10 ns, so new data can arrive 0.25 ns after the capture edge. The capture hold time is 0.30 ns, and 0.25 is less than 0.30, so hold is violated by 0.05 ns even though this path is fast. The fix is to add delay to the short path, for example a buffer, until minimum arrival reaches at least 0.30 ns. The two checks use opposite delay corners and are independent: shortening logic helps setup and hurts hold.`,
      },
      {
        title: "Design the overlapping Mealy detector for 101 and trace 10101",
        body: `Read one bit per clock and output 1 when the last three bits are 101. Let S0 mean no useful prefix, S1 mean suffix 1 matched, and S2 mean suffix 10 matched, each the longest suffix of the stream so far that is also a prefix of 101. Transitions: from S0, input 0 stays S0 and input 1 goes S1; from S1, input 0 goes S2 and input 1 stays S1 because the suffix still ends in 1; from S2, input 0 goes S0 since suffix 100 has no nonempty prefix of 101, and input 1 detects the pattern with output 1 while moving to S1 because that final 1 starts a possible new match. The table is Mealy because output 1 lives on the S2-to-S1 transition with input 1. Trace 1, 0, 1, 0, 1 from S0: states pass through S1, S2, S1, S2, S1 with outputs 0, 0, 1, 0, 1, detecting matches ending at bits 3 and 5. Returning to S0 after a match would miss the second detection in 10101. Three states need two flip-flops in binary encoding, and the unused encoding 11 still needs a specified recovery behaviour.`,
      },
      {
        title: "Variant: build the 2-bit up-counter from D flip-flops by excitation",
        body: `Step 1, require the count cycle 00, 01, 10, 11, then 00, with bits Q1Q0 and a shared rising edge. Step 2, remember the D rule Q plus equals D, so each flip-flop input must simply be the desired next value of its own bit. Step 3, write the low bit. Q0 alternates every count, staying in place for zero counts and flipping each edge, so its next value is the complement of its present value. Therefore D0 = Q0′. Step 4, write the high bit. Q1 holds across 00 to 01, flips on 01 to 10, holds across 10 to 11, and flips on 11 to 00. It flips exactly when the present low bit Q0 is 1 and the transition is about to carry, so its next value is Q1 XOR Q0, which simplifies by rows to D1 = Q1′Q0 + Q1Q0′. Step 5, verify from 00. D1 = 0 and D0 = 1, so the edge gives 01, the first count. Step 6, verify from 01. D1 = 1 because Q0 is 1 while Q1 is 0, and D0 = 0, so the edge gives 10. Step 7, verify from 10. D1 stays 1 because Q1 is 1 and Q0 is 0, and D0 = 1, so the edge gives 11. Step 8, verify the wrap from 11. D1 = 0 and D0 = 0, so the edge gives 00 and the cycle closes. Every input was evaluated from the present state before the edge, and both notebooks copied their sheets simultaneously at the bell. Using present Q0 rather than any already-updated low bit is the whole derivation, and confusing those two Q0 values is the standard error this variant is built to expose.`,
      },
      {
        title: "Reduce a five-state Moore machine by partition refinement, showing the late split",
        body: `Specify a Moore machine with states A, B, C outputting 0 and D, E outputting 1, and transitions written as input 0 then input 1: A goes to B then C, B goes to B then D, C goes to C then C, D goes to E then D, and E goes to E then D. Step 1, initial partition P0 by output: block one is A, B, C and block two is D, E. Step 2, refine using P0 block names. For input 0 every zero-output state moves inside block one, and for input 1, A and C move to C in block one while B moves to D in block two. So B splits away on the input-1 destination, giving P1 with blocks A and C together, B alone, and D and E together. Step 3, refine again using P1 names. A on input 0 moves to B, which is now alone in its block, while C on input 0 moves to C, which is in the A and C block. Their input-0 destination blocks now differ, so A and C split at this second refinement, giving P2 with A alone, B alone, C alone, and D and E together. Step 4, refine once more. D on inputs 0 and 1 moves to E and D, both in the D and E block, and E moves to E and D in the same block, so D and E never split, and the singleton blocks cannot split. P2 is stable and minimal. Step 5, write the reduced machine with four states A, B, C and F for the merged D and E block. Outputs stay 0, 0, 0 and 1. Transitions are A to B on 0 and C on 1, B to B on 0 and F on 1, C to C on both inputs, and F to F on both inputs. The late A and C split at step 3 is the point of the trace: their outputs agree and their one-step destinations agreed under P0, yet the input sequence 0 distinguishes them because A goes to B while C stays at C.`,
      },
      {
        title: "Ripple counter transient counts and the frequency limit from accumulated delay",
        body: `Use a 4-bit ripple up counter whose stages are negative-edge T flip-flops with T tied to 1, each stage clocked by the Q output of the previous stage, starting from count 0111, value 7. Step 1, apply the input clock edge. Stage 0 toggles its Q0 from 1 to 0 first, and the register momentarily reads 0110, value 6. Step 2, the falling Q0 clocks stage 1, whose Q1 toggles from 1 to 0, and the register momentarily reads 0100, value 4. Step 3, the falling Q1 clocks stage 2, whose Q2 toggles from 1 to 0, giving the transient 0000, value 0. Step 4, the falling Q2 clocks stage 3, whose Q3 toggles from 0 to 1, giving the settled count 1000, value 8. The true count went 7 to 8, but the register displayed 6, then 4, then 0 on the way, so any decoder watching during the ripple sees false counts. Step 5, add the delays. With maximum clock-to-Q delay 1.5 ns per stage, Q0 is valid at 1.5 ns, Q1 at 3.0 ns, Q2 at 4.5 ns and the most significant bit Q3 at 6.0 ns after the input edge. Step 6, compute the usable frequency. If the decoded count is captured at the next edge with 0.5 ns setup time, the period must be at least 6.0 plus 0.5, which is 6.5 ns, so the maximum frequency is 1 divided by 6.5 ns, about 153.8 MHz. A synchronous counter with the same flip-flops would settle all bits one clock-to-Q delay after the shared edge instead of four delays after it.`,
      },
      {
        title: "Derive the 4-bit Johnson counter sequence and its separate unused cycle",
        body: `Use four D flip-flops as a right-shifting register with bits ordered Q3 Q2 Q1 Q0, clocked together, where the next Q3 is the complement of the present Q0 and each other bit takes the value of the more significant neighbour. Step 1, start reset at 0000. The feedback is the complement of Q0, which is 1, so the first shift gives 1000. Step 2, the feedback stays 1 while Q0 is still 0, so shifts give 1100, then 1110, then 1111, as ones fill the register from the left. Step 3, once Q0 becomes 1 at 1111 the feedback becomes 0, and shifts give 0111, then 0011, then 0001, as zeroes fill from the left while the ones leave at the right. Step 4, from 0001 the feedback is 0 because Q0 is 1, and shifting right with feedback 0 gives 0000, closing the cycle. The full cycle is 0000, 1000, 1100, 1110, 1111, 0111, 0011, 0001, back to 0000: eight states, twice the four flip-flops, because n shifts fill ones and n shifts fill zeroes. Consecutive states differ in exactly one bit. Step 5, check an unused encoding. Starting at 0010 gives 1001, then 0100, then 1010, then 1101, then 0110, then 1011, then 0101, then back to 0010, a separate eight-state cycle that never reaches the counting cycle. The counter therefore needs a reset or parallel load to 0000 at power-up, and claiming it is automatically self-starting from any encoding is false for this machine.`,
      },
      {
        title: "Design the overlapping Mealy detector for 1011 and trace 1011011",
        body: `Read one bit per clock and output 1 exactly on the transition that completes 1011, allowing overlaps. Name each state by the longest suffix of the stream so far that is a prefix of 1011: S0 for the empty suffix, S1 for suffix 1, S2 for suffix 10, and S3 for suffix 101. Step 1, build the transitions on input 0. From S0 input 0 stays S0. From S1, appending 0 gives suffix 10, so the next state is S2. From S2, appending 0 gives 100, whose longest prefix suffix is empty, so back to S0. From S3, appending 0 gives 1010, whose longest prefix suffix is 10, so S2. Step 2, build the transitions on input 1, all with output 0 except the last. From S0 input 1 goes to S1. From S1 input 1 keeps suffix 1, staying at S1. From S2 input 1 completes suffix 101, going to S3. From S3 input 1 completes the pattern 1011, so output 1, and the next state is S1 because that final 1 is itself the prefix 1 of a possible overlapping match. Output on a transition makes the machine Mealy. Step 3, trace the stream 1, 0, 1, 1, 0, 1, 1 from S0. States visited are S1, S2, S3, S1, S2, S3, S1, and outputs on the seven clocks are 0, 0, 0, 1, 0, 0, 1. Step 4, locate the matches. The first output at clock 4 ends the match in stream bits 1 to 4. The second output at clock 7 ends the match in bits 4 to 7, which are 1, 0, 1, 1 and share bit 4 with the first match. Falling back to S1 after the first detection, instead of resetting to S0, is what preserves that overlap.`,
      },
      {
        title: "Analyse a D flip-flop circuit with D equal Q XOR X and name the machine",
        body: `Given one D flip-flop whose input is wired as D equal Q XOR X, with present state Q, input X and output taken as Q itself, derive the behaviour instead of guessing it. Step 1, write the next-state equation. For a D flip-flop the next state Q plus equals D, and substituting the wiring gives Q plus equals Q XOR X. Step 2, tabulate all four present-state and input rows. Row Q 0, X 0 gives next state 0 XOR 0, which is 0, a hold. Row Q 0, X 1 gives next state 1, a set on this clock. Row Q 1, X 0 gives next state 1, a hold at 1. Row Q 1, X 1 gives next state 0, a toggle. Step 3, name the behaviour. X equal 0 always holds Q, and X equal 1 always complements Q. That is exactly the T flip-flop characteristic Q plus equals Q XOR T with T equal X, so the circuit is a T flip-flop implemented with a D device and one XOR gate. Step 4, trace X equal 1, 1, 0, 1 starting from Q equal 0. Clock 1 toggles to 1. Clock 2 toggles to 0. Clock 3 with X equal 0 holds at 0. Clock 4 toggles to 1. The state sequence after the clocks is 1, 0, 0, 1, matching the table row by row. There are two states and no unused encodings, so no recovery question arises.`,
      },
      {
        title: "Convert a D flip-flop to JK behaviour through the excitation equation",
        body: `We need combinational logic in front of a D flip-flop so the pair behaves as a JK flip-flop with inputs J and K. Step 1, equate the equations. The D device gives Q plus equals D. JK behaviour requires Q plus equals JQ′ plus K′Q, the set term when J is active and Q is 0 plus the hold term when K is inactive and Q is 1. Therefore wire D equal JQ′ plus K′Q. Step 2, verify by the JK rows. Hold, J 0 K 0: from Q 0 the formula gives 0, and from Q 1 it gives Q, which is 1, so Q holds in both cases. Reset, J 0 K 1: from Q 0 it gives 0, and from Q 1 it gives 0 plus 0, so Q becomes 0. Set, J 1 K 0: from Q 0 it gives 1, and from Q 1 it gives 1 both ways, so Q becomes or stays 1. Toggle, J 1 K 1: from Q 0 it gives JQ′ equal 1, so Q becomes 1, and from Q 1 it gives 0, so Q becomes 0. All four JK rows match. Step 3, realise the logic. One inverter makes Q′ from Q, one inverter makes K′ from K, two AND gates form JQ′ and K′Q, and one OR gate sums them into D. In two-input gates that is two inverters, two ANDs and one OR in front of the D input, with J and K as the external controls. The general conversion rule used here is the same for any target device: set the available next-state equation equal to the desired one and solve for the available input.`,
      },
      {
        title: "Compute maximum clock frequency with skew, and check the hold corner separately",
        body: `Consider a synchronous register-to-register path with maximum clock-to-Q delay 2 ns, maximum combinational delay 5 ns, capture setup time 1 ns, and worst-case clock skew allowance 0.5 ns added to the budget. Step 1, form the minimum period. The launched value must traverse clock-to-Q, then the logic, then be stable for the setup time before the capture edge, with skew consuming margin, so T minimum equals 2 plus 5 plus 1 plus 0.5, which is 8.5 ns. Step 2, invert for frequency. One divided by 8.5 ns is about 0.1176 per ns, which is 117.6 MHz, since one per nanosecond is one gigahertz in these units. Any clock faster than about 117.6 MHz violates setup on this path, no matter how comfortably the hold corner passes. Step 3, check hold separately with minimum delays. Suppose minimum clock-to-Q is 0.4 ns and minimum contamination through the logic is 0.3 ns, giving earliest new-data arrival 0.7 ns after the capture edge, against a hold time of 0.5 ns. Since 0.7 is at least 0.5, hold passes. Step 4, state the independence. Setup uses maximum delays and sets the maximum frequency, hold uses minimum delays and is not improved by slowing the clock, because both launch and capture edges move together. Improving the frequency therefore means shortening the maximum-delay path or reducing setup and skew, while a hold failure would mean padding the short path.`,
      },
      {
        title: "SR latch release race and JK race-around as timing failures",
        body: `Case one, the SR latch race. Start a NOR-based SR latch in the held state Q equal 0 with its complement output 1, then apply S equal R equal 1. Each NOR gate has one input 1, so both outputs are forced to 0 and the complementary pair is destroyed. Now release both inputs to 0 at the same instant. Each gate sees one 0 input and tries to drive its output to 1 for the other gate, which should then drive its output back to 0. Step 1, assign example delays: suppose the NOR gate driving Q has delay 1.0 ns and the gate driving the complement output has delay 1.4 ns. The Q side rises first at 1.0 ns and forces the complement output to stay 0, so the latch settles at Q equal 1. Step 2, swap the two delays, 1.4 ns on the Q side and 1.0 ns on the complement side, and the latch settles at Q equal 0 instead. Same inputs, same release, opposite result, decided only by unmatched delays and noise, which is why S equal R equal 1 is forbidden rather than defined. Case two, JK race-around timing. In a level-triggered JK latch structure with J equal K equal 1 and a clock-to-Q delay of 2 ns, the output toggles once per delay interval for as long as the clock level stays active. With a 12 ns active clock pulse, toggles occur near 2, 4, 6, 8, 10 and 12 ns, and the final state depends on the exact pulse width, so a small width change flips the result. Edge-triggered or master-slave construction breaks the feedback during the level and allows exactly one toggle per active edge.`,
      },
    ],
    exam: [
      {
        question: `Practice: A positive-edge D flip-flop sees D = 0 just before a rising edge, then D becomes 1 midway through the high phase and stays 1. What is stored? A) 1, immediately when D changed B) 0 at that rising edge, then 1 sampled at the next rising edge C) 1 at the falling edge D) An unknowable value because D changed after the edge`,
        answer: `Correct: B. Sampling happens only at the rising edge, where D = 0, so Q becomes 0 after the clock-to-Q delay; the later change to 1 is held off until the next rising edge, where it is sampled. A describes a level-sensitive D latch while enable is active, not this edge-triggered device. C invokes the wrong edge: a positive-edge flip-flop ignores the falling transition entirely. D overstates metastability, which threatens only changes inside the setup-hold window around an edge; a mid-phase change that is stable well before the next edge is a normal input. Present state, edge, then next state: that order prevents the error.`,
      },
      {
        question: `Practice: A JK flip-flop has J = K = 1 and present Q = 1. Its next state Q⁺ is: A) 1, hold behaviour B) 0, toggle behaviour C) Invalid, as with S = R = 1 in an SR latch D) X, metastable`,
        answer: `Correct: B. The JK table defines J = K = 1 as toggle, Q⁺ = JQ′ + K′Q, so with Q = 1 the output becomes 0. A is the J = K = 0 hold row, not this input combination. C imports the SR latch's forbidden case, which is precisely what the JK definition removes by assigning toggle to that combination. D confuses a defined logic transition with metastability, an analogue timing failure that occurs only when inputs violate the setup-hold window around the edge, not from a stable J = K = 1. The four JK rows hold, reset, set, toggle are complete, with no invalid or unknown row.`,
      },
      {
        question: `Practice: What is the minimum number of flip-flops in a MOD-13 counter, and why? A) 3, because 13 needs about three decimal digits B) 4, because 2³ = 8 is below 13 and 2⁴ = 16 reaches it C) 13, one flip-flop per state D) 2, because 13 in binary is 1101`,
        answer: `Correct: B. A MOD-N counter needs the smallest k with 2ᵏ ≥ N. Here 2³ = 8 < 13 ≤ 16 = 2⁴, so k = 4 flip-flops give sixteen encodings of which thirteen are used. A guesses from decimal digits, which have no bearing on binary state capacity. C confuses binary encoding with one-hot encoding, which would indeed spend thirteen flip-flops but is not the minimum. D mistakes the number of bits in one numeral for the number of states representable. The unused three encodings still require a defined recovery policy in a complete design.`,
      },
      {
        question: `Practice: How many states has the standard sequence of a 4-bit Johnson counter? A) 4 B) 8 C) 16 D) 5`,
        answer: `Correct: B. A Johnson counter shifts with the inverted last output fed back to the first input, so ones fill the register and then zeroes fill it, producing 2n states for n flip-flops: 2·4 = 8. A counts the one-hot ring counter, which circulates a single 1 and has only n states. C counts every binary encoding 2⁴ = 16, but most encodings never occur in the twisted-ring cycle. D would fit a MOD-5 counter, a different specification altogether. The 3-bit instance runs 000, 001, 011, 111, 110, 100, six states, confirming the 2n pattern.`,
      },
      {
        question: `Practice: An output is 1 only when the machine is in state S2 and the current input is 1, and the machine remains in S2. This output is: A) Moore, because S2 is a fixed state B) Mealy, because it depends on state and input C) Combinational, because it uses the input D) Registered, because S2 is stored`,
        answer: `Correct: B. A Mealy output is a function of present state and current input, Y = G(Q, X); here the same state S2 gives different outputs for input 0 and 1, which a Moore output Y = G(Q) cannot do. A misreads the fixed state as the whole condition and ignores the input dependence. C names the absence of memory, but this circuit has stored state S2 and uses it. D is true of the state storage yet irrelevant to output classification, and Moore outputs are not defined by being registered either. The test is always whether changing the input, state fixed, can change the output.`,
      },
      {
        question: `Practice: A T flip-flop has present Q = 0 and must go to Q⁺ = 1 at the next edge. What T input is required? A) T = 0 B) T = 1 C) T is a don't-care D) No T value can make this change`,
        answer: `Correct: B. Solve the characteristic equation backwards. The T rule is Q⁺ = T XOR Q, so the required input is T = Q XOR Q⁺. With Q = 0 and Q⁺ = 1, that gives T = 0 XOR 1 = 1, meaning toggle. Option A, T = 0, is the hold row, which would keep Q at 0 and miss the required change. Option C mistakes this designer-solved row for a free don't-care, but here the desired transition fixes T uniquely because it must differ from Q. Option D is wrong because toggling is exactly the operation that performs a 0-to-1 change. In words, T = 1 whenever the bit must change, and T = 0 whenever it must hold.`,
      },
      {
        question: `Practice: In partition refinement for a Moore machine, states A and C share an output and their one-step destinations share a block in the first refinement, but in the second refinement A moves to a singleton block while C moves inside their shared block. What follows? A) A and C are equivalent, stop refining B) A and C split in the second refinement and are not equivalent C) Only the output partition matters D) A and C merge with the singleton state`,
        answer: `Correct: B. Refinement uses current blocks to name destinations. Once the destination of A sits alone in its block while the destination of C remains in the shared A and C block, an input taking A to its destination block and C to a different block distinguishes the two states, so they split and cannot be equivalent. A stops one pass too early, merging states that a one-step input after the first refinement already distinguishes. C ignores transitions entirely, which would merge states with identical outputs but different futures. D merges in the wrong direction, since refinement only splits blocks, never merges blocks that an earlier pass separated.`,
      },
      {
        question: `Practice: A 4-bit ripple counter counts 7 to 8. During the ripple the register transiently shows: A) Only 8, all bits change together B) 6, then 4, then 0, then 8 C) 7, then 9 D) 15, then 8`,
        answer: `Correct: B. Stage 0 toggles first, turning 0111 into 0110, value 6. Its falling output clocks stage 1, giving 0100, value 4. That clocks stage 2, giving 0000, value 0. Finally stage 3 toggles to the settled 1000, value 8. A describes a synchronous counter with a shared clock, not this ripple chain. C invents an overshoot count that no toggle stage produces on this transition. D would require the unused high bits to be set transiently, but each stage here toggles exactly once from 1 to 0 except the last from 0 to 1.`,
      },
      {
        question: `Practice: A 4-bit Johnson counter powers up in encoding 0010 with no reset. What is true? A) It is in the main 8-state cycle B) It is on a separate cycle and never reaches the main cycle without reset or load C) It locks at 0010 forever D) It has only 4 states available`,
        answer: `Correct: B. From 0010 the twisted feedback generates 1001, 0100, 1010, 1101, 0110, 1011 and 0101, then returns to 0010. That is a self-contained eight-state cycle disjoint from the counting cycle that starts at 0000, so the machine runs forever in the wrong cycle until a reset or load moves it. A assumes self-starting behaviour that this encoding does not have. C is wrong because the state keeps changing each clock, it is the cycle that is wrong, not a lockup at one encoding. D confuses the four flip-flops with the state count, which is eight even on the wrong cycle.`,
      },
      {
        question: `Practice: In the overlapping Mealy detector for 1011, the machine is in state S3, meaning suffix 101 seen, and input 1 arrives. The output and next state are: A) Output 0, next S0 B) Output 1, next S1 C) Output 1, next S0 D) Output 0, next S3`,
        answer: `Correct: B. Input 1 at S3 completes the pattern 1011, so the Mealy output on this transition is 1. The next state is S1, not S0, because the just-received final 1 is the longest suffix of the completed stream that is also a prefix of 1011, preserving any overlapping match that starts with that bit. A misses the detection and throws away the overlapping prefix. C detects correctly but resets, so a stream such as 1011011 would lose the second overlapping match ending at the last bit. D holds the old suffix on a completing input, contradicting the longest-suffix rule.`,
      },
      {
        question: `Practice: To convert a D flip-flop into JK behaviour, the required D input is: A) D equal J plus K B) D equal JQ′ plus K′Q C) D equal J XOR K D) D equal JQ plus KQ′`,
        answer: `Correct: B. JK behaviour requires the next state JQ′ plus K′Q: set when J is active and Q is 0, hold when K is inactive and Q is 1, with toggle falling out of the sum. Since a D flip-flop takes Q plus equals D, wiring D to that expression reproduces every JK row. A is the SR-style sum and cannot toggle. C gives 1 for J not equal K, which is set-or-reset behaviour rather than JK. D swaps the complemented variable in each term, giving the complement behaviour, reset where set is required and vice versa.`,
      },
      {
        question: `Practice: A path has clock-to-Q maximum 2 ns, logic maximum 5 ns, setup 1 ns and skew allowance 0.5 ns. The maximum clock frequency is about: A) 200 MHz B) 117.6 MHz C) 125 MHz D) 1 GHz`,
        answer: `Correct: B. The minimum period is the sum 2 plus 5 plus 1 plus 0.5, which is 8.5 ns, and one divided by 8.5 ns is about 117.6 MHz. A ignores setup and skew and inverts only part of the budget. C inverts 8 ns, dropping the skew allowance from the sum. D treats nanoseconds as if the period were 1 ns, ignoring every stated delay. Setup is governed by maximum delays, which is why all four terms enter the period before inverting.`,
      },
    ],
    cheat: [
      "SR latch: 10 set, 01 reset, 00 hold, 11 forbidden with both outputs 0 and an unpredictable release race.",
      "D latch follows D while EN = 1 and holds at EN = 0; D flip-flop samples Q⁺ = D only at the active edge.",
      "Characteristic: JK Q⁺ = JQ′ + K′Q with 11 toggle; T Q⁺ = T ⊕ Q; SR legal-case Q⁺ = S + R′Q.",
      "Excitation: D = Q⁺; T = Q ⊕ Q⁺; JK 0→0 J0KX, 0→1 J1KX, 1→0 JXK1, 1→1 JXK0.",
      "Setup: Tclk ≥ tcq,max + tcomb,max + tsetup. Hold: tcq,min + tcont,min ≥ thold; opposite corners, faster can fail hold.",
      "Metastability is an analogue sampling-window failure; a 2-flip-flop synchroniser adds resolution time but guarantees no exact arrival cycle.",
      "Up-counter T: T0 = 1, T1 = Q0, T2 = Q1Q0; down-counter uses complemented lower bits. Ring n states, Johnson 2n states.",
      "Moore Y = G(Q); Mealy Y = G(Q, X). Overlapping detector falls back to the longest suffix that is a prefix, never blindly to reset.",
      "Partition refinement: start grouped by output alone, then split any block whose states move to different blocks for some input, and repeat to a fixed point before merging; stopping after one pass can merge states a longer input sequence distinguishes.",
      "Ripple settle time: the most significant bit is valid after about n per-stage clock-to-Q delays, with transient false counts meanwhile; capture needs period at least that settle time plus setup, while a synchronous counter settles in one clock-to-Q delay.",
      "Race-around: a level-triggered JK with J = K = 1 toggles once per clock-to-Q delay for as long as the clock level stays active, so the final state depends on pulse width; master-slave or edge triggering allows exactly one toggle per active edge.",
      "Unused states need a defined exit back to the legal cycle within one clock, or a watchdog reset; a Johnson counter powered up off its main cycle stays on a separate cycle until reset or load to 0000.",
    ],
    recap: `Sequential behaviour is present state plus inputs becoming next state at the active edge and nowhere else. The notebook-and-bell picture carries the whole chapter: the sheet may change freely, the notebook copies only at the ring, the copy is safe only outside the danger window around the ring, and every undrawn notebook page still needs a rule for getting back to a drawn one. Feedback in the SR latch creates storage with one forbidden input, the D latch removes it by complementary steering while staying level-transparent, and edge-triggered flip-flops sample once per cycle through master–slave action. Characteristic tables describe devices, excitation tables invert them for design, and setup, hold and clock-to-Q corners decide whether the sampled value is trustworthy, with metastability managed rather than abolished. Registers, shift registers and counters are disciplined state cycles, and FSM design adds Moore-Mealy output timing, encoding choice, minimisation, overlapping-match transitions, unused-state recovery and careful reset release.`,
    code: {
      title: "Simulate the 101 Mealy detector and the 3-bit up-counter",
      language: "python",
      code: `def detect_101(bits):\n    state = 0\n    outputs = []\n    for x in bits:\n        if state == 0:\n            state = 1 if x else 0\n            outputs.append(0)\n        elif state == 1:\n            state = 2 if x == 0 else 1\n            outputs.append(0)\n        else:\n            if x:\n                state = 1\n                outputs.append(1)\n            else:\n                state = 0\n                outputs.append(0)\n    return outputs\n\nprint(detect_101([1, 0, 1, 0, 1]))\n\ndef up_counter(steps):\n    q2, q1, q0 = 0, 0, 0\n    seq = [(q2, q1, q0)]\n    for _ in range(steps):\n        t0, t1, t2 = 1, q0, q1 and q0\n        q0 = q0 ^ t0\n        q1 = q1 ^ t1\n        q2 = q2 ^ t2\n        seq.append((q2, q1, q0))\n    return seq\n\nprint(up_counter(8))`,
      explanation: "The detector implements the Mealy table exactly: state 2 with input 1 is the only row outputting 1, and it falls back to state 1 so the overlapping match in 10101 is caught, giving outputs 0, 0, 1, 0, 1. The counter evaluates all toggle inputs from the present state before applying the edge update, with T0 = 1, T1 = Q0 and T2 = Q1Q0, and produces the full cycle 000 through 111 back to 000 in eight steps.",
    },
    diagram: {
      title: "Mealy detector for 101 with overlap fallback",
      caption: "Detection is on the S2 transition with input 1, falling back to S1 to preserve the overlapping suffix.",
      mermaid: `stateDiagram-v2\n    [*] --> S0\n    S0 --> S0: 0/0\n    S0 --> S1: 1/0\n    S1 --> S2: 0/0\n    S1 --> S1: 1/0\n    S2 --> S0: 0/0\n    S2 --> S1: 1/1`,
    },
  },
};
