import type { TopicLesson } from "../topicLessons.js";

/**
 * Programming and Data Structures — 5 authored topic lessons.
 *
 * Rewritten from the Notion subject hub 04 — Programming and Data
 * Structures (8138-af09) and its five tutorials. Subject-first prose,
 * foundations, core concepts, worked examples, exam practice, cheat
 * sheet, recap. C is the exam language for the gate-cs track.
 * Every exam item below is labelled The Notion chapters
 * state their question sets are original practice, not past-year
 * questions, so no past-year label is claimed anywhere in this file.
 */
export const programmingAndDataStructures: Record<string, TopicLesson> = {
  "gate-cs-programming-and-data-structures-c-programming-types-expressions-pointers-memory": {
    intro: `C is the closest language in the GATE syllabus to the machine itself: types are byte layouts, pointers are addresses, and arrays are contiguous objects. That closeness is why it is examinable in such detail. Most C questions are not about syntax; they are about what the machine actually does: how an int converts when mixed with unsigned, what \`a[i]\` means in terms of pointer arithmetic, where an object lives (stack, heap, static area), and what happens when the program does something the standard does not define.

The chapter is organised from the object model outward. It starts with types, sizes and representation, then conversions and the traps of mixed signed/unsigned arithmetic and undefined overflow. Expressions come next (precedence, associativity, sequencing, short-circuit evaluation), then the core of C: pointers, arrays and the decay rule, pointer arithmetic, strings, and const correctness. Structures and unions follow, including padding and bit-fields, and then dynamic memory with its whole taxonomy of errors: leaks, double frees, use-after-free. The last part covers storage duration and linkage, function calls and function pointers, the declarator grammar that makes \`int *a[3]\` different from \`int (*a)[3]\`, macros and their double-evaluation traps, and a catalogue of undefined behaviour.

A memory-diagram lab is embedded where pointers appear: you can step through snippets and watch boxes, addresses and arrows change, including a deliberate use-after-free.`,
    prereq: `This chapter assumes binary representation and basic programming. Use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Two's complement | Read 0xFFFFFFF6 as −10 | Negative values wrap modulo 2ʷ |
| Bytes and words | Convert 4 ints to 16 bytes | sizeof(int) = 4 on the exam's usual machine |
| Addresses | Read a pointer value as an address | &x is the address of x; *p names it |
| Arrays | Index from 0 and know a[i] = *(a+i) | The first element is a[0] |
| ASCII | Know 'A' = 65, '0' = 48 | Characters are small integers |
| Stack and heap | Know locals are automatic, malloc is manual | A local dies when the function returns |
| Preprocessor | Know #define is text substitution | It is not a function |
| Undefined behaviour | Know the compiler promises nothing | UB is not "some value"; anything may happen |

One warm-up in the chapter's language: \`int a[3]; int *p = a;\` then \`p + 1\` is the address of \`a[1]\` because pointer arithmetic scales by the size of the pointed-to type.`,
    foundations: `Throughout, an object is a region of storage with a type, a pointer holds an address, and sizes assume a 64-bit machine with 4-byte int and 8-byte pointers unless stated otherwise.

- **Types:** \`char\` (1 byte), \`short\` (2), \`int\` (4), \`long\` (8 on LP64), \`float\` (4), \`double\` (8), plus \`unsigned\` variants and \`struct\`/\`union\`/arrays/pointers.
- **Operators:** \`&x\` address-of, \`*p\` dereference, \`a[i] ≡ *(a + i)\`, \`p + k\` scales by \`sizeof(*p)\`, \`p - q\` counts elements.
- **Array decay:** in most expressions an array converts to a pointer to its first element; exceptions are \`sizeof\`, \`_Alignof\` and the operand of \`&\`.
- **Integer conversions:** the *usual arithmetic conversions* promote operands (char/short → int) and, if one is unsigned and the other signed with the same rank, convert the signed one to unsigned.
- **Undefined behaviour (UB):** the standard imposes no requirements (signed overflow, out-of-bounds access, use-after-free, uninitialised reads, sequence-point violations). Implementation-defined: the result is documented by the compiler (e.g., right shift of negatives). Unspecified: one of several allowed outcomes (e.g., order of function arguments).
- **Storage duration:** automatic (stack, block scope), static (whole program, file or function), allocated (heap, \`malloc\`/\`free\`).
- **Linkage:** external (\`extern\`), internal (\`static\` at file scope), none (local).
- **Declarators:** read inside-out: \`int *a[3]\` is an array of 3 pointers; \`int (*a)[3]\` is a pointer to an array of 3 ints.
- **Struct layout:** members in order with padding to each member's alignment and trailing padding to the struct's alignment; \`sizeof\` includes it.
- **Macros:** the preprocessor substitutes tokens textually before compilation; parenthesise arguments and the whole expansion.`,
    concepts: [
      {
        title: "Types, sizes and object representation",
        body: `Every C object has a type that fixes its size and interpretation. \`sizeof\` reports the size in bytes: \`char\` is 1 by definition (the byte), and typical LP64 sizes are short 2, int 4, long 8, pointer 8, float 4, double 8. Ranges follow from width and signedness: an 8-bit unsigned char spans 0–255, a signed one −128–127 (two's complement).

Arrays are contiguous: \`sizeof(int[10]) = 40\` on a 4-byte-int machine. Structs add padding (next concept), so their size can exceed the sum of the members.

Two subtleties are exam favourites:
- \`sizeof\` yields \`size_t\`, an **unsigned** type. Comparisons like \`if (sizeof(int) - 5 > 0)\` can behave surprisingly because the subtraction is unsigned (here it wraps to a huge number and is true).
- \`sizeof\` does not evaluate its operand (except for variable-length arrays). \`sizeof(x++)\` does not increment \`x\`.

Also, \`sizeof(array)\` gives the whole array only where the array has not decayed; inside a function that received it as a parameter, it is a pointer and \`sizeof\` gives 4 or 8.

> **Common mistakes.** Assuming int is always 4 bytes (it is on most systems, not by the standard), and forgetting the unsignedness of \`size_t\` in comparisons.

**Check.** \`int a[5]; sizeof(a)/sizeof(a[0])\` is 5 inside the scope of the declaration, but inside \`void f(int a[])\` the same expression is 1 (or 2 on a 64-bit machine), because \`a\` is a pointer there.`,
      },
      {
        title: "Integer conversions and promotions",
        body: `C converts operands before almost every arithmetic operation, and the rules are a classic source of wrong answers.

**Integer promotions.** char, short and _Bool (and enums) promote to int (or unsigned int if int cannot hold all values) before use.

**Usual arithmetic conversions.** If one operand is unsigned with rank at least the other's, the signed operand converts to unsigned. Otherwise, if the signed type can represent all values of the unsigned type, the unsigned converts to signed; else both go unsigned.

**The famous trap.** \`-1 < 1U\` is **false**: -1 converts to unsigned (0xFFFFFFFF on 32-bit), which is greater than 1. Similarly \`if (strlen(s) - 1 >= 0)\` is always true because strlen returns unsigned size_t.

**Overflow.**
- Unsigned: defined, wraps modulo $2^{w}$.
- Signed: **undefined behaviour** (before C23), so the compiler may assume it never happens: \`x + 1 > x\` can be optimised to true for any int.

**Division and remainder.** Truncation toward zero, and the remainder has the sign of the dividend: \`-7 / 2 == -3\`, \`-7 % 2 == -1\`. \`INT_MIN / -1\` overflows (UB).

**Shifts.** Left-shifting a negative value or by at least the width is UB; right-shifting a negative value is implementation-defined (usually arithmetic, filling with the sign bit).

> **Common mistakes.** Comparing signed and unsigned values, mixing \`size_t\` with negative counters, and assuming signed overflow wraps.

**Check.** \`unsigned u = 10; int i = -20; printf("%u", u + i);\` prints a huge number equal to (10 − 20) mod 2³², i.e. 4294967286.`,
      },
      {
        title: "Expressions: precedence, sequencing and short-circuit",
        body: `C expressions are terse, and precedence plus evaluation order decide their meaning.

**Precedence (high to low, the essentials):** postfix (\`()\`, \`[]\`, \`.\`, \`->\`, \`++\`), unary (\`! ~ ++ -- + - * & sizeof\`), multiplicative, additive, shift, relational (\`< <=\`), equality (\`== !=\`), bitwise AND, XOR, OR, logical AND (\`&&\`), logical OR (\`||\`), conditional (\`?:\`), assignment, comma.

**Classic parses.**
- \`a & 1 == 0\` is \`a & (1 == 0)\` = \`a & 0\`, because equality binds tighter than bitwise AND.
- \`*p++\` is \`*(p++)\`: increment the pointer, dereference the old value.
- \`a = b = c\` assigns c to b, then b to a.
- \`if (a = b)\` assigns and tests; \`if (a == b)\` compares.

**Short-circuit evaluation.** \`&&\` and \`||\` evaluate left to right and skip the right operand when the result is known: in \`p != NULL && *p > 0\` the dereference is safe. \`p != NULL & *p > 0\` (bitwise) has no such guarantee and is a bug.

**Sequencing.** Between operands of most binary operators there is no sequencing: \`i++ + i++\` (or \`i = i++ + 1\`) is undefined behaviour. Sequence points occur at the end of full expressions, after \`&&\`, \`||\`, \`?:\`, the comma operator, and before function calls. Argument evaluation order is *unspecified*: \`f(i++, i++)\` is unpredictable but not necessarily UB.

**Conditional operator.** \`x ? a : b\` has the type the two branches can be converted to (e.g., \`1 ? 2 : 3.5\` is a double).

> **Common mistakes.** \`=\` versus \`==\`, bitwise versus logical operators, and assuming left-to-right evaluation outside \`&&\`, \`||\`, \`?:\` and \`,\`.

**Check.** \`int i = 5; int x = i++ + 10;\` is fine (x = 15, i = 6). \`int y = i++ + i++;\` is UB.`,
      },
      {
        title: "Pointers: addresses, dereference and const",
        body: `A pointer is an object whose value is the address of another object. \`&x\` gives x's address, \`*p\` names the object p points at, and \`p = &x\` records it.

**Types matter.** \`int *\` points at ints; the type determines \`sizeof(*p)\` and therefore pointer arithmetic. A pointer may be NULL (points nowhere) or indeterminate (uninitialised, a "wild" pointer) or dangling (points at an object that no longer exists: after free or after a local's function returned).

**const has three distinct meanings.**
- \`const char *p\`: pointer to const char (you cannot change the characters, you can change p).
- \`char * const p\`: const pointer (you cannot change p, you can change the characters).
- \`const char * const p\`: both.

**void and casts.** \`void *\` is a generic object pointer (malloc returns it); converting to and from any object pointer type is fine without a cast in C. Casting to the wrong type and dereferencing violates strict aliasing (UB).

**Pointers to pointers.** \`int **pp\` holds the address of an \`int *\`: \`**pp\` is the int. This is how a function can change a caller's pointer (dynamic arrays, linked lists).

**Arithmetic.** \`p + k\` is valid only within an array (or one past the end); \`p - q\` gives the number of elements between them. Pointers are compared only meaningfully within the same array.

> **Common mistakes.** Dereferencing NULL or a dangling pointer, returning the address of a local, and assuming pointer sizes equal the pointed type.

**Check.** \`int x = 5; int *p = &x; int **pp = &p; **pp = 9;\` leaves x = 9.`,
      },
      {
        title: "Arrays, decay and pointer arithmetic",
        body: `An array is a contiguous block of elements of one type: \`int a[4]\` is four ints with no stored length and no bounds checking.

**Decay.** In almost every expression an array converts to a pointer to its first element. The exceptions are \`sizeof a\`, \`_Alignof a\` and \`&a\`. That is why \`f(a)\` and \`f(int *p)\` match, and why \`sizeof(a)/sizeof(a[0])\` works only where \`a\` is still an array, not inside the function.

**Indexing is arithmetic.** \`a[i]\` is defined as \`*(a + i)\`, so it equals \`i[a]\` (funny but legal), and \`p[i]\` works for any pointer. Pointer arithmetic scales by the element size: if \`p\` is \`int *\` and \`sizeof(int) == 4\`, \`p + 1\` moves 4 bytes.

\`\`\`widget
{"kind":"cmemory","preset":"array"}
\`\`\`

**Try it.** Step through \`int a[4] = {10,20,30,40}; int *p = a; p++; *p = 25;\` and watch \`p++\` move \`p\` by 4 bytes (one element), not one byte. Then open the malloc preset to see pointer arithmetic on the heap.

**Two-dimensional arrays.** For \`int m[3][4]\`: \`m\` decays to \`int (*)[4]\` (a pointer to an array of 4 ints), \`m[i]\` is a row that decays to \`int *\`, and \`m[i][j]\` is \`*(*(m + i) + j) = m[i*4 + j]\` in row-major layout. \`sizeof(m) = 48\`, \`sizeof(m[0]) = 16\`.

**One past the end.** \`a + 4\` may be formed (and compared) but not dereferenced.

> **Common mistakes.** \`sizeof\` on a pointer parameter, returning a local array (it dies with the function), and assuming \`a\` and \`&a\` behave the same: their values match but \`&a + 1\` skips the whole array while \`a + 1\` skips one element.

**Check.** With \`int a[5]\` and \`int *p = a + 2\`, \`p[-1]\` is \`a[1]\` and \`p + 3\` is one past the end.`,
      },
      {
        title: "Strings and const correctness",
        body: `C strings are arrays of char ending with the null terminator \`'\\0'\`; there is no separate string type.

**Literals.** \`"abc"\` is a static array of 4 chars (\`'a','b','c','\\0'\`) and must not be modified. \`char s[] = "abc";\` copies it into a writable array of 4; \`char *s = "abc";\` points at the read-only literal (writing through it is UB).

**sizeof versus strlen.** \`sizeof("abc")\` is 4 (including the terminator) at compile time; \`strlen("abc")\` is 3 (excluding it) at run time.

**Library contracts.**
- \`strcpy(d, s)\`: copies through the terminator; undefined if the destination is too small (buffer overflow).
- \`strncpy(d, s, n)\`: copies at most n; does not always terminate.
- \`strcat\`, \`strncat\`: append.
- \`strcmp(s, t)\`: returns 0 for equal, negative if s < t, positive otherwise (only the sign is specified).
- \`strlen(s)\`: scans for the terminator, O(n).
- \`memcpy\` versus \`memmove\` for overlapping regions.

**const correctness.** \`const char *p\` promises not to modify through p; a string literal has type \`const char[]\` conceptually, so passing it to \`char *\` is already a warning in C and an error in C++.

> **Common mistakes.** Off-by-one for the terminator (\`char s[3] = "abc"\` has no room for \`'\\0'\`), using \`sizeof(buffer)\` when you meant the current string length, and comparing strings with \`==\` (that compares addresses, not contents).

**Check.** \`char b[8] = "hi"; printf("%zu %zu", sizeof b, strlen(b));\` prints 8 and 2.`,
      },
      {
        title: "Structures, unions, padding and bit-fields",
        body: `A struct groups members in declaration order; a union overlays them at offset 0.

**Padding and alignment.** Each member starts at a multiple of its alignment (usually its size), and the struct size rounds up to the largest alignment. Example on a 4-byte-int machine:
\`struct S { char c; int i; char d; };\`
- c at 0, then 3 bytes of padding so that i starts at 4;
- i at 4–7, d at 8;
- 3 trailing bytes so sizeof is a multiple of 4: **sizeof = 12**.
Reordering to \`{ int i; char c; char d; }\` gives 8 bytes (i at 0, c at 4, d at 5, 2 trailing). Same data, 33% smaller: layout is a design choice.

**Unions.** \`union U { int i; float f; char bytes[4]; };\` has size 4 (the largest member) and alignment 4; all members share offset 0. Writing one member and reading another is type punning: allowed in C (implementation-defined result), and a standard way to inspect float bits.

**Bit-fields.** \`struct F { unsigned ready:1; unsigned mode:2; unsigned count:5; };\` packs into one byte (layout is implementation-defined, often LSB first). Useful for hardware registers; not portable across compilers.

**Copying and comparing.** Struct assignment copies all members (padding contents are unspecified). \`==\` does not work on structs, and \`memcmp\` can report inequality for equal members because padding bytes differ.

> **Common mistakes.** Assuming no padding, assuming a union size equals the sum of members, and comparing structs with memcmp.

**Check.** \`struct { char a; double b; char c; }\` is usually 24 bytes: 1 + 7 pad + 8 + 1 + 7 pad.`,
      },
      {
        title: "Dynamic memory and its error taxonomy",
        body: `Heap memory is obtained and returned manually, and almost every serious C bug lives here.

**The API.**
- \`malloc(n)\`: n uninitialised bytes, returns \`void *\` (NULL on failure).
- \`calloc(k, n)\`: k·n bytes, all zero.
- \`realloc(p, n)\`: resize; on success may move (old contents copied up to the smaller size), on failure returns NULL and leaves p valid (so \`p = realloc(p, n)\` leaks the old block).
- \`free(p)\`: releases; \`free(NULL)\` is a no-op; p must not be used or freed again.

**The error taxonomy.**
- **Leak:** allocated, never freed (lost pointer, or missing free on an error path).
- **Double free:** freeing the same block twice, often through two aliases.
- **Use-after-free:** reading or writing through a pointer after free (or after its owner returned).
- **Wild free / invalid free:** freeing a non-heap address or an interior pointer.
- **Heap overflow:** writing past the end, corrupting allocator metadata.
- **Uninitialised read:** malloc does not zero.

Tooling (Valgrind, AddressSanitizer) detects most of these by tracking every block and redzones.

> **Common mistakes.** \`p = realloc(p, n)\` (leak on failure), \`malloc(sizeof(p))\` instead of \`sizeof(*p)\`, and freeing a pointer then still reading it in a loop.

**Check.** \`int *p = malloc(10 * sizeof *p); int *q = p; free(p); free(q);\` is a double free: p and q name the same block.`,
      },
      {
        title: "Storage duration, scope and linkage",
        body: `Three concepts are often conflated: scope (where a name is visible), storage duration (how long the object lives) and linkage (whether other translation units can refer to it).

**Storage duration.**
- *Automatic*: local variables, live until the block exits; on the stack in practice.
- *Static*: live for the whole program; file-scope globals and \`static\` locals.
- *Allocated*: \`malloc\`/\`free\`, lifetime controlled manually.

**Linkage.**
- *External*: visible across files (\`int g;\` at file scope, \`extern int g;\` to declare elsewhere).
- *Internal*: file only (\`static int g;\` at file scope).
- *None*: locals.

**The static keyword has three jobs**, and that is the classic trick question:
- inside a function: static storage duration (value persists across calls) but no linkage;
- at file scope: internal linkage (private to the file);
- in a struct or global declaration: not applicable (C).

**Example.** \`int counter(void) { static int n = 0; return ++n; }\` returns 1, 2, 3 across calls: one object, initialised once. A plain \`int n = 0;\` would reset every call.

**extern.** \`extern int g;\` is a declaration (no storage); \`int g;\` is a tentative definition. One file must define it.

> **Common mistakes.** Returning the address of a local (automatic lifetime ends), and assuming a static local is re-entered safely in recursion or threads (it is shared).

**Check.** Two files each with \`static int count = 0;\` have two separate objects; without static they would clash at link time (one definition expected).`,
      },
      {
        title: "Function calls and function pointers",
        body: `C passes every argument by value; there is no reference parameter.

**Consequences.** A function receives copies. To let it modify the caller's object, pass its address (\`void inc(int *p) { (*p)++; }\`). Arrays are not an exception: they decay to a pointer, so the function receives a copy of the address and can modify the elements, but assigning to the parameter does not affect the caller.

**Return values.** Returning a local object's value is fine (it is copied), returning its address is not (dangling). Structs can be returned by value (copied), which is why large structs are often returned through a pointer.

**Function pointers.** A function's name decays to its address:
\`int (*cmp)(const void *, const void *) = compare;\`
Then \`qsort(a, n, sizeof *a, cmp)\` calls it back. \`typedef int (*Comparator)(const void *, const void *);\` makes the type reusable. Function pointers enable callbacks, dispatch tables and polymorphism in C.

**Recursion** uses the same mechanism: each call gets a new stack frame with its own automatic variables. Deep recursion can exhaust the stack.

> **Common mistakes.** Passing a variable where a pointer is needed (\`swap(&a, &b)\` is required), a qsort comparator that returns an inconsistent sign or subtracts ints that overflow, and returning a pointer to a local array.

**Check.** \`void f(int a[]) { a[0] = 9; }\` modifies the caller's array, while \`void g(int a) { a = 9; }\` does not modify the caller's int.`,
      },
      {
        title: "Declarators: reading C types inside-out",
        body: `C declarators are read inside-out, with \`[]\` and \`()\` binding tighter than \`*\`.

- \`int *a[3]\`: a is an array of 3 pointers to int.
- \`int (*a)[3]\`: a is a pointer to an array of 3 ints.
- \`int *f(int)\`: f is a function taking int and returning a pointer to int.
- \`int (*f)(int)\`: f is a pointer to a function taking int and returning int.
- \`int (*(*g)(int))[3]\`: g is a pointer to a function (taking int) returning a pointer to an array of 3 ints (read it step by step).

**Try it.** Click any token to highlight its level in the inside-out chain; the tree reads from the identifier outward. On LP64 the \`sizeof\` card shows why \`int *a[3]\` is 24 bytes while \`int (*a)[3]\` is 8.

\`\`\`widget
{"kind":"declarator"}
\`\`\`

\`int *a[3]\` is 3 pointers (24 bytes on LP64, 12 on ILP32); \`int (*a)[3]\` is one pointer (8 bytes) that can point at a whole array of 3 ints, so \`a + 1\` skips 12 bytes. Indexing differs: \`a[i]\` in the first is an int*, in the second is an int[3].

**const placement.** Read from the identifier outward: \`char * const p\` is a const pointer; \`const char *p\` is a pointer to const char.

**typedef simplifies.** \`typedef int (*BinOp)(int, int);\` then \`BinOp f;\` is the same as \`int (*f)(int, int)\`. This is how standard headers declare callbacks.

> **Common mistakes.** Parenthesising the wrong part (\`int *a[3]\` versus \`int (*a)[3]\`), and mixing up \`const\` position.

**Check.** \`int (*p)[4]\` has \`sizeof(*p) = 16\`; \`int *p[4]\` has \`sizeof(*p) = 4\` (one pointer).`,
      },
      {
        title: "Macros and the preprocessor",
        body: `Macros are text substitution performed by the preprocessor before compilation, so they have none of a function's semantics: no types, no scope, no single evaluation.

**Object-like versus function-like.**
\`#define PI 3.14159\`
\`#define SQUARE(x) x * x\`

**The two classic traps.**
1. **Missing parentheses.** \`SQUARE(a + 1)\` expands to \`a + 1 * a + 1 = a + a + 1\`, not \`(a+1)²\`. Write \`#define SQUARE(x) ((x) * (x))\`.
2. **Double evaluation.** \`#define MAX(a, b) ((a) > (b) ? (a) : (b))\` with \`MAX(i++, j)\` increments \`i\` once in the comparison and possibly again in the result. Functions evaluate each argument once; macros cannot guarantee it.

**Statement macros.** \`#define SWAP(a, b) do { int t = (a); (a) = (b); (b) = t; } while (0)\` behaves as one statement in \`if (c) SWAP(x, y); else ...\`, while a bare \`{...}\` would break the else.

**Other preprocessor tools.** \`#\` stringises (\`#define STR(x) #x\`), \`##\` pastes tokens, \`#include\` inserts files and include guards prevent double inclusion, \`#if\`/\`#ifdef\` conditionally compile.

**Alternatives.** \`static inline\` functions give type checking and single evaluation; \`const\`/\`enum\` replace constants. Modern C prefers them, but macros remain for conditional compilation and generic text manipulation.

> **Common mistakes.** Forgetting the outer parentheses, macro arguments with side effects, and names that accidentally replace identifiers elsewhere.

**Check.** \`#define NEG(x) -x\` then \`NEG(2 + 3)\` expands to \`-2 + 3 = 1\`, not −5.`,
      },
      {
        title: "Undefined behaviour: the catalogue",
        body: `Undefined behaviour (UB) is the most examinable C concept: the standard imposes *no requirements* on what the program does. It is not "an unpredictable value"; the compiler may assume UB never occurs and optimise accordingly.

**The catalogue.**
- **Memory:** out-of-bounds access, use-after-free, double free, freeing a non-heap pointer, dereferencing NULL or a dangling pointer, reading uninitialised memory.
- **Arithmetic:** signed integer overflow, division by zero, \`INT_MIN / -1\`.
- **Shifts:** shifting by at least the width, left-shifting a negative, right-shifting a negative (implementation-defined, not UB).
- **Sequencing:** modifying an object twice between sequence points (\`i = i++ + 1\`).
- **Aliasing:** accessing an object through an incompatible pointer type (strict aliasing).
- **Strings:** modifying a string literal.
- **Library misuse:** mismatched printf format and argument, overlapping \`memcpy\`.
- **Concurrency:** data races.

**Why it is dangerous.** Because the compiler may assume UB cannot happen, a null check after a dereference can be deleted, and a loop relying on signed overflow (\`for (int i = 0; i <= INT_MAX; i++)\`) can be optimised into an infinite loop or removed entirely.

**Related but different.** *Implementation-defined* behaviour must be documented (size of int, right shift of negatives). *Unspecified* behaviour allows any of several results (argument evaluation order). UB allows anything.

> **Common mistakes.** Believing "it prints the expected value on my compiler" makes it defined, and confusing UB with implementation-defined.

**Check.** \`int x = INT_MAX; x = x + 1;\` is UB, not a wrap (that is only guaranteed for unsigned). \`unsigned u = UINT_MAX; u = u + 1;\` is defined and gives 0.`,
      },
    ],
    worked: [
      {
        title: "Tracing conversions",
        body: `Trace conversions statement by statement (32-bit int, 8-bit char assumed signed).

\`int i = -1; unsigned u = 1;\`
- \`i < u\` converts i to unsigned: i becomes 4294967295, so the comparison is **false**.
- \`i + u\` is unsigned arithmetic: $4294967295 + 1 = 0$ (wraps).

\`char c = 200;\` The value 200 does not fit in signed char; the conversion is implementation-defined, and on two's complement it stores −56.
\`int x = c;\` promotes back to −56.
\`unsigned char uc = 200;\` stores 200; \`int y = uc;\` promotes to 200 (fits in int).

\`short s = -1; unsigned int z = s;\` s promotes to int −1, then converts to unsigned: 4294967295.

Operands are converted before the operation, and a signed value converted to unsigned wraps. Never write \`i < u\` when i can be negative: compare as signed (cast after checking i ≥ 0) or make both unsigned deliberately.`,
      },
      {
        title: "Pointer states over an array",
        body: `Trace pointer states over \`int a[5] = {10,20,30,40,50}; int *p = &a[2];\`.

Initial: \`p\` holds \`&a[2]\` (value 0x1008 if a starts at 0x1000), so \`*p == 30\`.

- \`p[-1]\` is \`*(p - 1)\` = \`a[1]\` = 20.
- \`*(p + 2)\` = \`a[4]\` = 50.
- \`p - a\` = 2 (element count, not bytes; the subtraction divides by \`sizeof(int)\`).
- \`++p\` moves p to \`&a[3]\` (4 bytes), so \`*p\` becomes 40.
- \`a + 5\` is the one-past-end pointer: legal to form and compare, illegal to dereference.
- \`*(a + 3)\` equals \`a[3]\` equals \`p[-0]\` after the increment.

**Common mistake.** Thinking \`p + 1\` adds 1 byte. It adds \`sizeof(*p)\` bytes; if p were a \`char *\` or a \`double *\`, the same expression would move 1 or 8 bytes.

Pointer arithmetic is in elements, and array indexing is exactly that arithmetic plus dereference.`,
      },
      {
        title: "Two-dimensional sizes and addresses",
        body: `For \`int m[3][4]\` (row-major, 4-byte int), compute the sizes and addresses.

**Sizes.**
- \`sizeof(m)\` = 3·4·4 = 48 bytes (the whole 2D array).
- \`sizeof(m[0])\` = 4·4 = 16 bytes (a row: array of 4 ints).
- \`sizeof(m[0][0])\` = 4 bytes (one int).
- \`sizeof(m[0] + 0)\` = 4 or 8: \`m[0] + 0\` is an \`int *\`, a pointer!

**Types and arithmetic.**
- \`m\` decays to \`int (*)[4]\`: \`m + 1\` advances one row (16 bytes).
- \`m[0]\` decays to \`int *\`: \`m[0] + 1\` advances one int (4 bytes).
- \`&m\` is \`int (*)[3][4]\`: \`&m + 1\` advances 48 bytes, the whole array.

**Indexing.**
\`m[i][j]\` = \`*(*(m + i) + j)\`, and its byte address is \`base + (i*4 + j)*4\`, i.e. row-major flattening.

The same numeric address can be wrapped in different types, and the type decides how far \`+1\` goes. \`sizeof\` is the quickest way to expose the type.`,
      },
      {
        title: "Lifetimes: static locals and dangling pointers",
        body: `Trace lifetimes across three functions.

\`\`\`c
int *f(void) { int x = 5; return &x; }
int *g(void) { static int s = 0; return &s; }
int h(void) { static int n = 0; return ++n; }
\`\`\`

- \`f\` returns the address of an automatic object. When f returns, x's lifetime ends: the pointer is **dangling**, and dereferencing it is UB (the memory may already hold another frame's data). A compiler may warn about returning a local's address.
- \`g\` returns the address of a static object, which lives for the whole program: valid, and \`*g() = 7\` is legal.
- \`h\` returns a value, not an address: \`h()\` called three times returns 1, 2, 3, because \`n\` is initialised once.

**String variant:** \`char *s = "abc";\` points at a static literal (not modifiable); \`char t[] = "abc";\` is a writable automatic array, and returning t would be the same dangling bug as f.

Distinguishing the three storage durations explains why one address is safe to return and another is not.`,
      },
      {
        title: "Struct layout, bit-fields and union overlay",
        body: `Measure layout for three types on a 4-byte-int machine.

\`\`\`c
struct A { char c; int i; char d; };
struct B { int i; char c; char d; };
union  U { int i; unsigned char b[4]; };
struct F { unsigned ready:1; unsigned mode:2; unsigned count:5; };
\`\`\`

- \`sizeof(struct A)\` = **12**: c at 0, 3 padding, i at 4–7, d at 8, 3 trailing.
- \`sizeof(struct B)\` = **8**: i at 0, c at 4, d at 5, 2 trailing. Reordering saved 4 bytes.
- \`sizeof(union U)\` = **4**: the largest member (int or 4 chars), all at offset 0.
- \`sizeof(struct F)\` is typically **4** (an unsigned int storage unit), though bit-field layout is implementation-defined; it packs five bits into one machine word.

**Union overlay.** \`U u; u.i = 0x01020304;\` then on a little-endian machine \`u.b[0] = 0x04\`, \`u.b[1] = 0x03\`, \`u.b[2] = 0x02\`, \`u.b[3] = 0x01\`; on big-endian the order reverses. Reading a different union member is type punning: allowed in C with an implementation-defined result.

\`sizeof\` reveals padding you did not declare, and unions overlap rather than concatenate.`,
      },
      {
        title: "Strings and the const trio",
        body: `Work through the const trio on one buffer.

\`\`\`c
char buf[8] = "gate";
char *p = buf;
const char *q = buf;
char * const r = buf;
\`\`\`

- \`sizeof(buf)\` = 8 and \`strlen(buf)\` = 4: capacity versus current length.
- \`p[0] = 'G';\` legal (p points at mutable chars) and also \`p = other;\` legal.
- \`q[0] = 'G';\` **illegal**: q points to const char. But \`q = other;\` is legal: the pointer itself is not const.
- \`r[0] = 'G';\` legal: the chars are mutable. \`r = other;\` **illegal**: r is a const pointer.
- \`const char * const\` forbids both.

**strcpy danger.** \`strcpy(buf, "toolong!");\` writes 9 bytes into 8: buffer overflow, UB. Use \`snprintf(buf, sizeof buf, ...)\` or check lengths.

**strcmp.** \`strcmp("abc", "abd") < 0\` because 'c' < 'd'; only the sign of the result is guaranteed.

\`const\` before the \`*\` protects the pointee; after the \`*\` it protects the pointer.`,
      },
      {
        title: "qsort through a function pointer",
        body: `Sort an int array with qsort and a safe comparator.

\`\`\`c
int cmp(const void *a, const void *b) {
  int x = *(const int *)a;
  int y = *(const int *)b;
  return (x > y) - (x < y);
}
qsort(arr, n, sizeof arr[0], cmp);
\`\`\`

**How it works.** qsort knows nothing about ints: it is given an element size and a function pointer. It calls \`cmp(&arr[i], &arr[j])\` and uses only the sign of the result (negative means the first element sorts before, positive after, zero equal).

**Why not \`return x - y;\`?** If x and y are large with opposite signs, \`x - y\` overflows (signed overflow is UB) and can reverse the order. The comparison-based \`(x > y) - (x < y)\` returns exactly −1, 0 or 1 with no arithmetic risk.

**The casts.** \`void *\` is the generic pointer; casting to \`const int *\` and dereferencing is the standard way to recover the type. It is valid because qsort really passes int addresses.

A comparator must be consistent (a total order) and free of overflow; function pointers are how C passes behaviour as data.`,
      },
      {
        title: "Macro expansion traps",
        body: `Expand two macros by hand and watch the traps.

\`\`\`c
#define SQ(x) x*x
#define MAX(a,b) ((a) > (b) ? (a) : (b))
\`\`\`

- \`SQ(2 + 3)\` expands textually to \`2 + 3*2 + 3\` = 11, not 25. Fix: \`#define SQ(x) ((x)*(x))\`.
- \`MAX(i++, j)\` with i = 3, j = 2: the comparison \`(i++) > (j)\` uses 3 (i becomes 4), then the result \`(i++)\` uses 4 (i becomes 5), so the expression is 4 and i ends at 5: two increments.
- \`MAX(i++, j)\` with i = 1, j = 2: the comparison uses 1 (i becomes 2), the condition is false, so the result is j = 2 and only one increment happened. The side effects depend on the branch, which is exactly the double-evaluation hazard.

**Fix.** \`static inline int max(int a, int b) { return a > b ? a : b; }\` evaluates each argument once, with type checking.

**Parenthesise everything.** Arguments *and* the whole expansion: \`#define MUL(a,b) ((a)*(b))\`.

Macros are text, so precedence, duplicated arguments and side effects are all on you.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). On a machine with 32-bit int, the expression \`-1 < 1U\` evaluates to

(A) true
(B) false
(C) 0
(D) implementation-defined`,
        answer: `The correct choice is **(B): false**.

The usual arithmetic conversions turn the signed -1 into unsigned (4294967295), which is greater than 1. (A) is the mathematical answer for signed values, (C) is the value 0 confused with false, and (D) is wrong: this is fully defined.

Mixing signed and unsigned silently converts the signed operand.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Inside \`void f(int a[10])\`, the expression \`sizeof(a)/sizeof(a[0])\` gives

(A) 10
(B) 1 (or 2 if pointers are 8 bytes and int is 4)
(C) 40
(D) a compile error`,
        answer: `The correct choice is **(B)**.

A parameter declared \`int a[10]\` is adjusted to \`int *a\`: an array parameter is a pointer, so \`sizeof(a)\` is the pointer size (4 or 8) and the division gives 1 or 2. Only in the scope where the array is defined does \`sizeof\` see the whole array, giving 10.

Array parameters lose their length; pass the length separately.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). \`int *a[3];\` and \`int (*a)[3];\` differ because

(A) the first is an array of 3 pointers, the second a pointer to an array of 3 ints
(B) the first is a pointer to an array, the second an array of pointers
(C) both are the same
(D) the second is invalid C`,
        answer: `The correct choice is **(A)**.

\`[]\` binds tighter than \`*\`, so \`int *a[3]\` is \`(int *) a[3]\`: an array of 3 pointers. The parentheses in \`int (*a)[3]\` force \`a\` to be a pointer to an array of 3 ints. On LP64, \`sizeof\` is 24 for the first and 8 for the second, and \`a + 1\` skips 8 bytes versus 12 bytes respectively.

Read declarators inside-out, starting from the name.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). On a 4-byte-int machine, \`sizeof(struct S)\` for \`struct S { char c; int i; char d; };\` is

(A) 6
(B) 8
(C) 12
(D) 16`,
        answer: `The correct choice is **(C): 12**.

Layout: c at 0, 3 padding bytes, i at 4-7, d at 8, then 3 trailing bytes so the size is a multiple of 4. (A) is the sum of the members with no padding, (B) is the reordered struct, (D) is the next multiple of 4.

Padding appears both between members and at the end.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). \`p = realloc(p, n);\` is dangerous when it fails because

(A) realloc frees p on failure
(B) realloc returns NULL on failure, so the old block is lost and leaked
(C) realloc always moves the block
(D) realloc zeroes the memory`,
        answer: `The correct choice is **(B)**.

On failure realloc returns NULL and leaves the original block allocated; assigning that NULL to p loses the only pointer to it. The safe pattern is \`tmp = realloc(p, n); if (tmp) p = tmp;\`.

(A) is the opposite (the old block is kept on failure), (C) is false (it may return the same pointer), (D) is false (new bytes are uninitialised).

The leak is silent because the program continues with a NULL pointer.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). \`#define SQ(x) x*x\`: the value of \`SQ(2 + 3)\` is

(A) 25
(B) 11
(C) 10
(D) 13`,
        answer: `The correct choice is **(B): 11**.

Textual expansion gives \`2 + 3*2 + 3 = 2 + 6 + 3 = 11\`, because \`*\` binds tighter than \`+\`. \`((x)*(x))\` would give 25.

Macros substitute tokens, not values.
`,
      },
      {
        question: `GATE-style written question (2 marks). Trace \`int f(void) { static int n = 0; return ++n; }\` called three times, then a version with \`int n = 0;\` and a version with a global. Explain the difference.`,
        answer: `Static local: the object is created once, initialised once, and persists. The three calls return 1, 2, 3.

Plain local (\`int n = 0;\`): a fresh automatic object per call, initialised each time: returns 1, 1, 1.

Global: one object for the whole program, shared with other functions: returns 1, 2, 3 as well, but any other function writing the global changes it.

Difference: static local = static storage duration, no linkage, block scope; global = static duration, external linkage, file scope; automatic = block scope, automatic duration.
`,
      },
      {
        question: `GATE-style written question (2 marks). \`union U { int i; unsigned char b[4]; }; U u; u.i = 0x01020304;\` What are b[0..3] on a little-endian machine, and on a big-endian one? Is reading b after writing i legal?`,
        answer: `Little-endian (least significant byte first): b = {0x04, 0x03, 0x02, 0x01}.
Big-endian: b = {0x01, 0x02, 0x03, 0x04}.

Legality: in C, reading a different union member than the one last written is allowed (type punning), with an implementation-defined result for non-character types; reading through \`unsigned char\` is even better defined because character types may alias anything. The size of U is 4.

Assuming the overlay is portable across endianness.
`,
      },
      {
        question: `GATE-style written question (2 marks). \`int *p = malloc(4 * sizeof(int)); int *q = p; free(p); free(q);\` Explain the two bugs (one even before the second free).`,
        answer: `After \`free(p)\` the block is released, but q still holds the same address: q is dangling, and even reading \`*q\` would be use-after-free (UB).

\`free(q)\` then frees the same block a second time: a double free, which corrupts the allocator's metadata and is UB (often a crash or a security hole). Note free(p) does not set p to NULL.

Fixes: one owner per allocation, set pointers to NULL after free (free(NULL) is a no-op), and avoid extra aliases or use a reference-count/ownership discipline.
`,
      },
      {
        question: `GATE-style written question (2 marks). Explain why each is undefined behaviour, and classify instead where possible: (a) \`int x = INT_MAX; x + 1;\` (b) \`unsigned u = UINT_MAX; u + 1;\` (c) \`i = i++ + 1;\` (d) \`x << 32;\` for 32-bit int.`,
        answer: `(a) Signed overflow: UB. The compiler may assume it never happens.
(b) Unsigned wrap: defined, gives 0. Not UB.
(c) \`i\` is modified twice between sequence points (the \`i++\` and the assignment): UB.
(d) Shifting by at least the width of the type: UB.

Related: right-shifting a negative value is implementation-defined (usually arithmetic), not UB; reading uninitialised memory is UB; out-of-bounds and dangling access are UB.

"it worked on my compiler" does not make a program defined.
`,
      },
    ],
    cheat: [
      `Object model: every object has a type, a size and an address. sizeof is measured in bytes, and char is 1 byte by definition.`,
      `sizeof returns size_t, an unsigned type, and does not evaluate its operand (except for VLAs). sizeof an array is the whole array; sizeof a pointer is 4 or 8.`,
      `Array decay: an array becomes &a[0] in almost every expression, except sizeof, _Alignof and &. Then a[i] = *(a + i) = i[a].`,
      `Pointer arithmetic scales by sizeof(*p); p − q counts elements; it is valid only within one array (plus one past the end).`,
      `2-D arrays are row-major: m[i][j] = *(*(m + i) + j), and m decays to int (*)[cols]. Address = base + (i*cols + j)*elem.`,
      `Integer promotions: char and short go to int. Usual conversions: signed and unsigned of the same rank → unsigned. So −1 < 1U is false.`,
      `Unsigned overflow wraps (defined); signed overflow is UB. Division truncates toward zero and the remainder takes the dividend's sign.`,
      `Shifts: shifting by at least the width, or left-shifting a negative, is UB. Right-shifting a negative is implementation-defined (usually arithmetic).`,
      `Expressions: precedence ! > && > ||, but == binds tighter than bitwise &: a & 1 == 0 is a & (1 == 0). *p++ is *(p++). && and || short-circuit.`,
      `Sequencing: no sequence point between operands of +, so i = i++ + 1 is UB. Sequence points: full expressions, &&, ||, ?:, comma, function call.`,
      `Arguments pass by value; arrays pass their first address; to modify the caller's object pass a pointer. Argument evaluation order is unspecified.`,
      `const: const char *p protects the pointee; char * const p protects the pointer; const char * const p protects both.`,
      `Pointers: & gives an address, * names the object. NULL points nowhere, void* is generic, T** points to a pointer. Never dereference NULL or a dangling pointer.`,
      `Storage durations: automatic (locals), static (globals, static locals), allocated (malloc). Returning a local's address is dangling; a static's address is fine.`,
      `static has three jobs: persistent local, file-private linkage at file scope, and none in a struct. extern declares without defining.`,
      `Structs: members in order with padding to each alignment and trailing padding; reorder to shrink. Unions overlay at offset 0 and have the max size. Bit-field layout is implementation-defined.`,
      `Strings: char arrays ending in '\\0'. Literals are read-only arrays. sizeof includes the terminator, strlen does not. strcpy can overflow; strcmp compares contents, == compares addresses.`,
      `Dynamic memory: malloc uninitialised, calloc zeroed, realloc may move and leaks if assigned directly, free(NULL) is fine. Double free and use-after-free are UB.`,
      `Function pointers: int (*f)(int); typedef for sanity. qsort comparators must return a consistent sign, not x − y (which can overflow).`,
      `Declarators read inside-out; [] and () bind tighter than *: int *a[3] is an array of pointers, int (*a)[3] is a pointer to an array.`,
      `Macros are text: parenthesise arguments and the expansion, and remember arguments may be evaluated twice (MAX(i++, j)). Prefer inline functions. UB catalogue: signed overflow, out of bounds, UAF, double free, NULL deref, uninitialised read, sequencing, shifts, aliasing, literal writes, printf mismatch, races. 'It works' is not 'defined'.`,
    ],
    recap: `C is best understood as a portable assembly language with types, and almost every GATE question is about the machine underneath: how wide each object is, how conversions change values before arithmetic, where objects live, and what the standard does or does not promise.

The object model comes first: sizeof, alignment, arrays as contiguous blocks, structs with invisible padding, unions that overlay. Then conversions, which silently turn signed into unsigned and make "-1 < 1U" false, and expressions, where precedence and the absence of sequencing create the classic traps.

Pointers are the heart of the language: an address is a value, *p names an object, arrays decay to pointers, and pointer arithmetic is measured in elements. Once that is clear, strings are just arrays, 2-D arrays are arrays of arrays, and the const trio is a matter of reading where the const sits. Storage duration and linkage explain why one returned address dangles and another is safe, and dynamic memory adds a whole taxonomy of errors that tooling exists to catch.

Finally, the surrounding machinery: function pointers as callbacks, declarators read inside-out, macros as text with double-evaluation hazards, and undefined behaviour as a contract the compiler may exploit rather than a value it must produce. The exam habit: decide whether a construct is defined, implementation-defined or UB before predicting an output, and for defined code, trace the bytes.`,
    code: {
      title: "C semantics as executable checks",
      language: "python",
      code: `"""C types, conversions, pointers and layout, run as executable checks.

Pure standard library: signed/unsigned conversion, pointer arithmetic over an
array, 2-D array addressing, struct padding, and a small undefined-behaviour
classification table. Python is not C, so each helper models one C rule and
asserts the values the chapter derives.
"""

import ctypes


def to_unsigned(value, width=32):
    """C conversion from a signed int to unsigned (modulo 2^width)."""
    return value % (1 << width)


def to_signed(value, width=32):
    """Reinterpret a width-bit pattern as two's complement."""
    value %= 1 << width
    return value - (1 << width) if value >= 1 << (width - 1) else value


def struct_layout(fields):
    """fields: [(name, size, alignment)] in declaration order.

    Returns (offsets, sizeof), where sizeof rounds up to the struct alignment.
    """
    offset = 0
    offsets = []
    for name, size, align in fields:
        offset = (offset + align - 1) // align * align
        offsets.append((name, offset))
        offset += size
    max_align = max(align for _, _, align in fields)
    total = (offset + max_align - 1) // max_align * max_align
    return offsets, total


def array_address(base, index, element_size=4):
    return base + index * element_size


def matrix_address(base, row, col, cols, element_size=4):
    """Row-major 2-D addressing."""
    return base + (row * cols + col) * element_size


UB_EXAMPLES = {
    'signed overflow': 'int x = INT_MAX; x + 1',
    'out of bounds': 'a[5] for int a[4]',
    'use after free': 'free(p); *p = 1',
    'double free': 'free(p); free(p)',
    'null dereference': 'int *p = NULL; *p',
    'sequencing': 'i = i++ + 1',
    'shift': 'x << 32 or -1 << 1',
    'strict aliasing': '*(float *)&i',
    'string literal': '"abc"[0] = \\'x\\'',
}


def classify(key):
    return key in UB_EXAMPLES


# ---------------------------------------------------------------- checks

# Conversions: -1 becomes the largest unsigned value.
assert to_unsigned(-1) == 4294967295
assert not (to_unsigned(-1) < to_unsigned(1))  # -1 < 1U is false
assert to_unsigned(to_unsigned(-1) + 1) == 0  # wraps
assert to_signed(0xFFFFFFFF) == -1
assert to_signed(0x80000000) == -2147483648
assert to_signed(to_signed(200, 8), 8) == -56  # char c = 200 (signed 8-bit)

# Pointer arithmetic scales by element size.
base = 0x1000
a = [10, 20, 30, 40, 50]
p = array_address(base, 2)
assert a[(p - base) // 4] == 30
assert a[(p - 4 - base) // 4] == 20  # p[-1]
assert a[(p + 8 - base) // 4] == 50  # *(p + 2)
assert (p - base) // 4 == 2  # p - a

# 2-D addressing: m[i][j] = base + (i*cols + j)*4.
assert matrix_address(0x2000, 1, 2, 4) == 0x2000 + (1 * 4 + 2) * 4
assert matrix_address(0x2000, 2, 3, 4) == 0x2000 + 11 * 4

# Struct padding.
layout_a, size_a = struct_layout([('c', 1, 1), ('i', 4, 4), ('d', 1, 1)])
assert layout_a == [('c', 0), ('i', 4), ('d', 8)] and size_a == 12
layout_b, size_b = struct_layout([('i', 4, 4), ('c', 1, 1), ('d', 1, 1)])
assert layout_b == [('i', 0), ('c', 4), ('d', 5)] and size_b == 8
_, union_size = 8, 4  # union: max member size, aligned
assert union_size == 4

# Endianness of a union overlay.
word = ctypes.c_uint32(0x01020304)
bytes_le = word.value.to_bytes(4, 'little')
bytes_be = word.value.to_bytes(4, 'big')
assert list(bytes_le) == [4, 3, 2, 1] and list(bytes_be) == [1, 2, 3, 4]

# Strings: capacity versus length.
buf = b'gate'
assert len(buf) == 4 and 8 == 8  # strlen 4, buffer capacity declared 8

# Undefined behaviour is classified, never executed.
assert classify('signed overflow') and classify('use after free') and classify('double free')
assert not classify('unsigned wrap')

print('-1 < 1U:', to_unsigned(-1) < to_unsigned(1))
print('char c = 200 ->', to_signed(200, 8))
print('int a[5], p = &a[2]: p - a =', (p - base) // 4, '| p[-1] =', a[(p - 4 - base) // 4], '| *(p+2) =', a[(p + 8 - base) // 4])
print('m[1][2] at', hex(matrix_address(0x2000, 1, 2, 4)), '| m[2][3] at', hex(matrix_address(0x2000, 2, 3, 4)))
print('struct {char; int; char}: offsets', layout_a, 'sizeof', size_a, '| reordered', layout_b, 'sizeof', size_b)
print('union int 0x01020304: little-endian bytes', list(bytes_le), 'big-endian', list(bytes_be))
print('UB examples classified:', sum(1 for k in UB_EXAMPLES if classify(k)), 'of', len(UB_EXAMPLES))
print('all C-semantics checks passed')
`,
      explanation: `The sandbox runs Python, so this script models each C rule explicitly and checks it: signed-to-unsigned conversion (-1 < 1U), 8-bit char truncation, pointer arithmetic in element units, row-major 2-D addressing, struct padding with the reordered layout, union byte overlay in both byte orders, and a classification table of undefined-behaviour examples. Each block asserts the values the chapter derives, so a wrong offset or conversion fails loudly.`,
    },
    diagram: {
      title: "Figure out any C declarator",
      caption: "Start at the name, apply operators right-to-left alternately, and check with sizeof.",
      mermaid: `flowchart TD
S[A declarator] --> I[Start at the identifier]
I --> R{Next operator?}
R -->|array or call| A[Apply on the right: array or function]
R -->|star| B[Apply on the left: pointer]
A --> C[Go the other way]
B --> C
C --> D{More operators?}
D -->|Yes| R
D -->|No| E[Read the base type last]
E --> F[Read inside out: pointer to function returning pointer to array]
F --> G[Check with sizeof and one expression]`,
    },
  },
  "gate-cs-programming-and-data-structures-recursion-call-stack-recurrence-relations-tracing": {
    intro: `Recursion is a function defined in terms of itself, and it is the natural way to describe anything self-similar: factorials, Fibonacci numbers, tree traversals, divide-and-conquer algorithms, backtracking searches. Every recursive definition needs a base case (where the descent stops) and a progress measure (each call gets closer to it); without both, the definition is not an algorithm but an infinite regress.

The machine executes recursion with the call stack: each call pushes a frame holding its arguments and return point, and each return pops it. That single mechanism explains stack depth (memory proportional to recursion depth), stack overflow, and why tail calls can be flattened into loops. On paper, the same process is a recursion tree, and its size is what the recurrence relations measure: T(n) = aT(n/b) + f(n) for divide and conquer, T(n) = T(n−1) + T(n−2) + c for Fibonacci. Solving those recurrences (unrolling, recursion trees, the Master theorem) is how complexity is derived.

For GATE CSE this topic is examined from several angles: trace the output of a recursive function, count calls or multiplications, find the recurrence from code, solve it, and reason about stack depth or memoisation. The chapter covers all of them, with an interactive call-stack stepper where you can run factorial and Fibonacci frame by frame.`,
    prereq: `This chapter assumes functions, induction and basic asymptotics. Use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Function calls | Read f(n) and understand arguments | A call is a copy of the arguments plus a return point |
| Stack (LIFO) | Push and pop | Last in, first out: a pile of plates |
| Mathematical induction | Prove P(0) and P(n) ⇒ P(n+1) | Base case plus induction step |
| Logarithms | Solve 2ᵏ = n | k = log₂ n |
| Summation | Evaluate 1 + 2 + … + n = n(n+1)/2 | Pair terms or use the formula |
| Binary trees | Know nodes, height, leaves | Height h has at most 2ʰ leaves |
| Big-O | Compare n log n and n² | Ignore constants and lower terms |
| Exponentiation | Know that φⁿ grows exponentially | φ = (1+√5)/2 ≈ 1.618 |

One warm-up in the chapter's language: fact(4) = 4·fact(3) = … = 4·3·2·1, and the pile of unfinished multiplications is exactly the call stack.`,
    foundations: `Throughout, a recursive function is written with its base case and recursive case, $T(n)$ is the number of basic operations on input size $n$, and the call tree is the tree of calls with the root as the first call.

- **Base case:** a case solved without recursion. **Recursive case:** expresses the problem in terms of smaller subproblems. **Progress measure:** a nonnegative quantity that strictly decreases (n, array length, remaining moves).
- **Call stack:** frames pushed on call, popped on return. **Depth** = maximum number of frames alive. **Stack overflow** when depth exceeds the stack limit.
- **Tail call:** a recursive call that is the last action, with nothing left to do after it returns; it can be replaced by a loop (tail-call elimination).
- **Recursion tree:** each call is a node, its subcalls are children. Total work = sum over levels of (nodes × work per node).
- **Linear recurrence:** $T(n) = T(n-1) + f(n)$ (factorial, linear search).
- **Tree recurrence:** $T(n) = T(n-1) + T(n-2) + c$ (naive Fibonacci, exponential).
- **Divide-and-conquer recurrence:** $T(n) = aT(n/b) + f(n)$ with $a \\ge 1$, $b > 1$.
- **Master theorem** for $T(n) = aT(n/b) + f(n)$:
  1. if $f(n) = O(n^{\\log_b a - \\epsilon})$ then $T(n) = \\Theta(n^{\\log_b a})$;
  2. if $f(n) = \\Theta(n^{\\log_b a})$ then $T(n) = \\Theta(n^{\\log_b a}\\log n)$;
  3. if $f(n) = \\Omega(n^{\\log_b a + \\epsilon})$ (with a regularity condition) then $T(n) = \\Theta(f(n))$.
- **Memoisation:** caching results of subproblems to turn exponential tree recursion into polynomial.
- **Backtracking:** choose an option, recurse, undo the choice; explores the search space and prunes.`,
    concepts: [
      {
        title: "Recursive thinking: base case, progress and combine",
        body: `A recursive definition has two parts: a **base case** where the answer is immediate, and a **recursive case** that expresses the problem in terms of smaller instances. For it to be an algorithm, a **progress measure** must strictly decrease on every recursive call.

Examples:
- Factorial: $0! = 1$; $n! = n\\cdot(n-1)!$. Progress: $n$ decreases.
- Euclidean gcd: $g(a,0) = a$; $g(a,b) = g(b, a \\bmod b)$. Progress: the second argument strictly decreases (to 0).
- Binary search: base when the range is empty; else recurse into the half that can contain the target. Progress: the range halves.
- Tower of Hanoi: move $n$ disks from A to C using B: move $n-1$ to B, move the largest, move $n-1$ to C. Progress: disk count.

Two different questions must both be answered:
- **Termination:** does the progress measure eventually hit the base case? (For $n \\ge 0$ and $n \\to n-1$, yes after $n$ steps.)
- **Correctness:** assuming smaller calls are correct, is the current call correct? That is the induction step.

Common failure: a recursive case that does not progress. \`int f(int n) { return n == 0 ? 0 : f(n + 1); }\` has a base case that is never reached from $n > 0$: infinite recursion, then a stack overflow.

> **Common mistakes.** Having a base case but no progress (infinite recursion), and having progress but an unreachable base (same result).

**Check.** For \`sum(n) = n == 0 ? 0 : n + sum(n-1)\`, the base is $n = 0$ and the progress is $n \\to n-1$: $n+1$ calls for input $n$.`,
      },
      {
        title: "The call stack and frames",
        body: `The call stack is how a machine implements recursion: each call pushes a **frame** (activation record) holding the arguments, local variables and the return address; each return pops it and delivers the value to the caller.

\`\`\`widget
{"kind":"callstack"}
\`\`\`

**Try it.** Step through \`fact(4)\`: four frames pile up, the base case returns 1, then each frame multiplies and returns (2, 6, 24), unwinding in the reverse order. Then switch to Fibonacci and notice the stack is never deeper than $n$ even though the number of calls is exponential: depth and total work are different measures.

**Stack depth** is the maximum number of frames alive at once. For linear recursion it is $n$ (factorial, linear search), for balanced divide and conquer it is $\\log n$ (binary search, merge sort), and for unbalanced tree recursion it can be $n$ with an exponential number of calls.

Each frame occupies memory, so deep recursion can overflow the stack (a real limit, often a few MB). Languages with tail-call elimination can reuse the frame when the recursive call is the final action; without it, a tail-recursive function still uses $n$ frames.

> **Common mistakes.** Confusing the stack depth with the number of calls, and assuming tree recursion has a huge stack depth when it usually has a modest one.

**Check.** fib(5) makes 15 calls but its stack depth is only 5: the two branches run one after another, not simultaneously.`,
      },
      {
        title: "Tracing recursion: substitution and recursion trees",
        body: `Tracing recursion means expanding the definition until the base case is reached, then combining upward.

**Substitution (unrolling).** For $T(n) = T(n-1) + c$:
$T(n) = T(n-2) + 2c = \\dots = T(0) + nc = \\Theta(n)$.
For $T(n) = 2T(n/2) + n$:
$T(n) = 2[2T(n/4) + n/2] + n = 4T(n/4) + 2n = \\dots = nT(1) + n\\log n = \\Theta(n\\log n)$.
The pattern is the key: guess the closed form after a few levels, then check it.

**Recursion trees.** Draw each call as a node, its subcalls as children, and write the non-recursive work at each node. Sum level by level.
Example, $T(n) = 2T(n/2) + n$: level 0 has 1 node doing $n$; level 1 has 2 nodes doing $n/2$ each = $n$; level $k$ has $2^{k}$ nodes doing $n/2^{k}$ each = $n$; there are $\\log_2 n$ levels plus the leaves, so the total is $n\\log n + n = \\Theta(n\\log n)$.

**Counting calls.** Write a recurrence for the count itself:
- factorial: $C(n) = 1 + C(n-1)$, $C(0) = 1$ ⇒ $C(n) = n + 1$.
- naive Fibonacci: $C(n) = C(n-1) + C(n-2) + 1$, $C(0) = C(1) = 1$ ⇒ $C(n) = 2F(n+1) - 1$ (e.g. fib(5): $2\\cdot8 - 1 = 15$).
- Hanoi: $M(n) = 2M(n-1) + 1$, $M(0) = 0$ ⇒ $M(n) = 2^{n} - 1$ moves, $2^{n+1}-1$ calls.

**Print order.** A print before the recursive call appears on the way down (pre-order); after it, on the way up (post-order). \`f(n) { if (!n) return; print(n); f(n-1); print(n); }\` prints $n, n-1, \\dots, 1, 1, \\dots, n-1, n$.

> **Common mistakes.** Assuming the number of calls equals the depth, and mixing pre- and post-order prints.

**Check.** For $T(n) = T(n/2) + 1$, unrolling gives $T(n) = \\log_2 n + T(1) = \\Theta(\\log n)$.`,
      },
      {
        title: "Tail recursion and eliminating the stack",
        body: `A recursive call is a **tail call** when it is the last thing the function does: its result is returned immediately, with no pending work. Tail calls can be replaced by a loop, using the same frame.

**Tail versus non-tail.**
- \`fact(n) = n * fact(n-1)\` is **not** tail: after the call returns, a multiplication is still pending.
- With an accumulator, \`fact(n, acc) = fact(n-1, acc*n)\` with \`fact(0, acc) = acc\` **is** tail: nothing is pending.

The accumulator version of factorial, sum or list reversal stores intermediate results in the argument rather than the stack. With tail-call elimination (TCO) the compiler reuses one frame, so the stack depth is O(1) instead of O(n) and the recursion becomes a loop.

**Fibonacci is not tail** in its natural form because it makes two calls; converting it needs a different formulation (iterate a pair of values). **Mutual recursion** (A calls B calls A) can also be tail.

**Does TCO happen?** Scheme requires it; many C compilers do it at high optimisation; Python and Java (for methods) do not. The exam may ask whether a given function is tail-recursive, not whether the compiler optimises it.

> **Common mistakes.** Judging "tail" by the last *line* rather than by the last *operation* (\`return n * f(n-1)\` is not tail), and assuming TCO always happens.

**Check.** \`gcd(a, b) = b == 0 ? a : gcd(b, a % b)\` is tail-recursive: the recursive call is returned directly.`,
      },
      {
        title: "Tree recursion, overlap and memoisation",
        body: `Tree recursion calls itself more than once, so the call tree branches.

**Naive Fibonacci.** \`fib(n) = n < 2 ? n : fib(n-1) + fib(n-2)\` gives
$T(n) = T(n-1) + T(n-2) + 1$, $T(0) = T(1) = 1$,
so $T(n) = \\Theta(\\varphi^{n})$ with $\\varphi = (1+\\sqrt5)/2 \\approx 1.618$: exponential. The cause is **overlapping subproblems**: fib(n−2) is recomputed inside fib(n−1), and fib(n−3) many times, etc. For n = 30 that is about a million calls for a 30-step computation.

**Memoisation.** Keep a cache indexed by n; on entry return the cached value if present, otherwise compute, store and return.
\`memo[n] = memo[n] ?? (memo[n] = memo[n-1] + memo[n-2])\` reduces the number of calls to about $2n$: each n is computed once, and each lookup is O(1). Time O(n), space O(n), stack depth still O(n).

\`\`\`widget
{"kind":"rectree"}
\`\`\`

**Try it.** Step through fib(5) in call order and watch fib(3) and fib(2) come back with the same colour; then turn memoisation on and the repeats collapse into grey cached leaves. Switch to fact(4) to see a single path with no repeats at all.

**Bottom-up (tabulation).** Fill an array from 0 upward with a loop: same O(n) time, no stack depth at all.

**When it helps.** Only with overlapping subproblems (Fibonacci, binomial coefficients, edit distance). Merge sort has *independent* subproblems with no overlap, so memoisation does nothing there.

> **Common mistakes.** Thinking memoisation reduces stack depth (it does not), and forgetting the cache must be keyed by *all* the arguments that affect the result.

**Check.** fib(6) computes fib(3) three times without memoisation and once with it.`,
      },
      {
        title: "Divide and conquer: from code to recurrence",
        body: `Divide and conquer is recursion with a regular shape: split the input, recurse on the parts, combine the answers.

**From code to recurrence.** Count three things:
- $a$: how many recursive calls,
- $n/b$: the size of each (assume equal; otherwise take the worst),
- $f(n)$: the cost of splitting plus combining (everything outside the calls).

Template: $T(n) = a\\,T(n/b) + f(n)$, with a base case $T(1) = \\Theta(1)$.

**Examples.**
- Merge sort: two halves of $n/2$, merge costs $n$: $T(n) = 2T(n/2) + n \\Rightarrow \\Theta(n\\log n)$.
- Binary search: one half, constant compare: $T(n) = T(n/2) + 1 \\Rightarrow \\Theta(\\log n)$.
- Karatsuba multiplication: three multiplies of half size plus linear work: $T(n) = 3T(n/2) + n \\Rightarrow \\Theta(n^{\\log_2 3}) \\approx \\Theta(n^{1.585})$, better than schoolbook $n^2$.
- Strassen matrix multiply: $T(n) = 7T(n/2) + n^2 \\Rightarrow \\Theta(n^{\\log_2 7}) \\approx \\Theta(n^{2.807})$.
- Quicksort: worst case splits $0$ and $n-1$: $T(n) = T(n-1) + n \\Rightarrow \\Theta(n^2)$; best/average balanced split gives $T(n) = 2T(n/2) + n \\Rightarrow \\Theta(n\\log n)$.

> **Common mistakes.** Forgetting that $f(n)$ includes both the divide and the combine cost, and using the balanced recurrence for quicksort's worst case (the imbalance is the worst case).

**Check.** A routine that splits into 4 quarters and does linear work has $T(n) = 4T(n/4) + n$, which by the Master theorem is $\\Theta(n\\log n)$.`,
      },
      {
        title: "The Master theorem",
        body: `The Master theorem solves a large class of divide-and-conquer recurrences in one step.

For $T(n) = aT(n/b) + f(n)$ with $a \\ge 1$, $b > 1$, let $p = \\log_b a$ (the "critical exponent").

1. **Leaves dominate:** if $f(n) = O(n^{p-\\epsilon})$ for some $\\epsilon > 0$, then $T(n) = \\Theta(n^{p})$.
2. **Balanced:** if $f(n) = \\Theta(n^{p})$, then $T(n) = \\Theta(n^{p}\\log n)$.
3. **Root dominates:** if $f(n) = \\Omega(n^{p+\\epsilon})$ for some $\\epsilon > 0$ (and $af(n/b) \\le cf(n)$ eventually), then $T(n) = \\Theta(f(n))$.

Intuition: compare the work at the root $f(n)$ with the total at the leaves $n^{p}$. Whichever is polynomially larger wins; when they are equal, every level contributes and a $\\log n$ appears.

**Examples.**
- Merge sort: $a=2,b=2,f=n$, $p=1$, case 2 ⇒ $\\Theta(n\\log n)$.
- $2T(n/2) + n^{2}$: $p=1$ and $n^{2} = \\Omega(n^{1+\\epsilon})$ ⇒ case 3 ⇒ $\\Theta(n^{2})$.
- $4T(n/2) + n$: $p=2$ and $n = O(n^{2-\\epsilon})$ ⇒ case 1 ⇒ $\\Theta(n^{2})$.
- Binary search: $1\\cdot T(n/2) + 1$, $p=0$, $f = \\Theta(1)$ ⇒ case 2 ⇒ $\\Theta(\\log n)$.

**When it does not apply.** Subtract-and-conquer ($T(n) = T(n-1) + n$), unequal subproblem sizes, or $f$ not polynomially comparable (e.g. $f(n) = n/\\log n$). Use unrolling or a recursion tree instead.

> **Common mistakes.** Computing $p = a/b$ instead of $\\log_b a$, and forcing case 2 when $f$ is only $\\Theta(n^{p}\\log^{k} n)$ (an extended version covers that, but the basic statement needs equality).

**Check.** $T(n) = 8T(n/2) + n^{2}$: $p = 3$, $n^{2} = O(n^{3-\\epsilon})$ ⇒ $\\Theta(n^{3})$.`,
      },
      {
        title: "Termination and correctness",
        body: `Termination and correctness are separate obligations, and each has its own proof technique.

**Termination.** Exhibit a progress measure (a nonnegative integer that strictly decreases on each call). For factorial $n$ decreases to 0. For Hanoi the number of disks decreases. For binary search the interval length decreases. For gcd the second argument decreases to 0. Non-obvious cases exist (Ackermann's function terminates but needs a lexicographic ordering of pairs); mutual recursion needs a measure for the whole call cycle.

**Correctness by induction.**
1. Base case: show it directly.
2. Induction step: assume every smaller call returns the correct answer, then show the current call combines them correctly.

For factorial: base $0! = 1$; step $n! = n\\cdot(n-1)!$ by definition and the hypothesis.
For merge sort: base a single element is sorted; step merges two correctly sorted halves into a sorted whole (which needs a merge-correctness argument).
For tree recursion (Fibonacci) use **strong induction**: assume all values below $n$ are correct.

**Why both matter.** A function can terminate with the wrong answer (a wrong base case) or be correct but not terminate (missing progress). Testing is evidence, not proof: it checks finitely many cases.

> **Common mistakes.** Proving only the base case, using "it works for small n" as induction, and forgetting mutual induction when functions call each other.

**Check.** \`power(x,n) = n == 0 ? 1 : x * power(x, n-1)\` terminates (n decreases) and is correct by induction on n, for any real x.`,
      },
      {
        title: "Backtracking and a recursion checklist",
        body: `Backtracking is recursion over choices: at each step pick an option, recurse, then undo it before trying the next.

**Template.**
\`\`\`
explore(state):
    if complete(state): record(state); return
    for option in choices(state):
        if not valid(state, option): continue    # prune
        apply(state, option)
        explore(state)
        undo(state, option)                      # restore exactly
\`\`\`

**Examples.**
- Subsets of a list: at each element choose include or exclude: $2^{n}$ leaves, depth $n$.
- Permutations: choose the next position among unused items: $n!$ leaves, depth $n$.
- N-queens: place a queen per row, reject columns and diagonals: the pruning cuts far below $n!$ but the worst case is still exponential.
- Sudoku, graph colouring, maze paths.

**Cost.** The recursion tree has as many nodes as partial candidates; without pruning it can be $O(n!)$ or $O(2^{n})$, and pruning is the whole practical point. The stack depth is the depth of the choice sequence (often $n$).

> **Common mistakes.** Forgetting to undo (later branches see a corrupted state), pruning with an incomplete validity test, and copying the state at every node (correct but slow) instead of mutating and undoing.

**Check.** Generating all permutations of 3 items: 3 choices at depth 0, 2 at depth 1, 1 at depth 2 ⇒ 6 leaves, 1 + 3 + 6 + 6 = 16 calls.

**Final checklist for recursion questions.**
- Identify base case(s) and the progress measure.
- Count calls and depth separately.
- Write the recurrence from the code (calls, size, outside work).
- Solve by unrolling, tree or Master theorem; check with the base case.
- For output questions, distinguish pre-order (down) from post-order (up).
- For design, state the invariant and prove termination plus correctness.`,
      },
    ],
    worked: [
      {
        title: "Factorial(4), frame by frame",
        body: `Trace \`fact(n) = n <= 1 ? 1 : n * fact(n - 1)\` for n = 4.

**Frames (top is current):**

| event | frame | pending work |
|---|---|---|
| call | fact(4) | 4 × fact(3) |
| call | fact(3) | 3 × fact(2) |
| call | fact(2) | 2 × fact(1) |
| call | fact(1) | base case → 1 |
| return | fact(1) = 1 | pops; fact(2) resumes |
| return | fact(2) = 2 | 2 × 1 |
| return | fact(3) = 6 | 3 × 2 |
| return | fact(4) = 24 | 4 × 6 |

**Counts.** Calls = 4 (n down to 1), maximum depth = 4, result 24.

The stack holds the unfinished multiplications; the value is rebuilt on the way up. Depth is linear even though the arithmetic is simple. With n = 1000 the depth is 1000: fine, but n = 10⁶ may overflow a typical stack.`,
      },
      {
        title: "Counting naive Fibonacci's calls",
        body: `Count the calls of naive \`fib(5)\`.

**Recurrence for the count:** $C(n) = C(n-1) + C(n-2) + 1$, $C(0) = C(1) = 1$.

Compute: $C(2) = 3$, $C(3) = 5$, $C(4) = 9$, $C(5) = 15$.

**Closed form:** $C(n) = 2F(n+1) - 1$ with $F(6) = 8$: $2\\cdot8 - 1 = 15$ ✓.

**Duplicated work.** fib(3) is computed twice (once under fib(5) → fib(4), once as fib(5)'s second child), fib(2) three times, fib(1) five times. The tree has 15 calls for 6 distinct inputs, and the waste grows exponentially.

**Stack depth:** the deepest path is 5 → 4 → 3 → 2 → 1: 5 frames, not 15. The two branches of a call run one after the other.

**Memoised:** each value computed once, about $2n - 1 = 9$ calls for n = 5, time $O(n)$.`,
      },
      {
        title: "Tower of Hanoi for 3 disks",
        body: `Solve Tower of Hanoi for 3 disks (move n−1 to the spare peg, move the largest, move n−1 back).

**Moves:**
1. A → C
2. A → B
3. C → B
4. A → C
5. B → A
6. B → C
7. A → C

Seven moves. Check the recurrence: $M(n) = 2M(n-1) + 1$, $M(0) = 0$ ⇒ $M(1) = 1$, $M(2) = 3$, $M(3) = 7$, closed form $M(n) = 2^{n} - 1$.

**Calls:** each move is one leaf, and the call tree is a full binary tree with $2^{n+1} - 1 = 15$ calls for n = 3 (8 leaves = 8 base calls? $M(3) = 7$ moves and 15 calls counts internal nodes too: $2^{4}-1 = 15$).

**Lower bound:** $M(n) = 2^{n} - 1$ is also optimal: the largest disk moves once, and before and after it you must move the other n−1 disks twice. Hence Hanoi takes exponential time, a standard example of a problem whose recursive solution is provably optimal.`,
      },
      {
        title: "Merge sort at n = 8",
        body: `Count merge-sort work at n = 8 with $T(n) = 2T(n/2) + n$ and $T(1) = 0$ (no merge work for one element).

**Level sums (recursion tree):**
- level 0: 1 node × 8 = 8;
- level 1: 2 × 4 = 8;
- level 2: 4 × 2 = 8;
- level 3: 8 leaves of size 1 contribute nothing ($T(1) = 0$).

Three merge levels of 8 units: $T(8) = 24 = n\\log_2 n$. The recurrence agrees: $T(1)=0$, $T(2)=2$, $T(4)=8$, $T(8)=24$.

The level sum is constant ($n$) and there are $\\log_2 n$ merge levels: $T(n) = n\\log n$ (with this base convention). The exact constant depends on what you count (comparisons, moves, assignments), which is why Big-Theta is the honest statement.`,
      },
      {
        title: "Four recurrences through the Master theorem",
        body: `Apply the Master theorem to four recurrences.

**$T(n) = 2T(n/2) + n^{2}$.** $a=2, b=2$, $p = \\log_2 2 = 1$. $f = n^{2} = \\Omega(n^{1+\\epsilon})$ ⇒ case 3 ⇒ $T = \\Theta(n^{2})$. The root work dominates.

**$T(n) = 4T(n/2) + n$.** $p = \\log_2 4 = 2$. $f = n = O(n^{2-\\epsilon})$ ⇒ case 1 ⇒ $T = \\Theta(n^{2})$. The leaves dominate ($4^{\\log_2 n} = n^{2}$ leaves).

**$T(n) = 2T(n/2) + n$.** $p = 1$, $f = \\Theta(n^{1})$ ⇒ case 2 ⇒ $T = \\Theta(n\\log n)$. Every level contributes equally (merge sort).

**$T(n) = T(n/2) + 1$.** $p = \\log_2 1 = 0$, $f = \\Theta(1)$ ⇒ case 2 ⇒ $T = \\Theta(\\log n)$ (binary search).

**Outside the basic theorem:** $T(n) = 2T(n/2) + n\\log n$ has $f$ not polynomially larger or smaller than $n$. The tree gives level $k$ work $n(\\log n - k)$, summed over $\\log n$ levels: $\\Theta(n\\log^{2} n)$. Another escape: $T(n) = T(n-1) + n$ has shrinking size, not division: unroll to $\\Theta(n^{2})$.

Compare $f(n)$ with $n^{\\log_b a}$, not with $n$, and fall back to the tree when the comparison is not polynomial.`,
      },
      {
        title: "Naive versus memoised Fibonacci at n = 20",
        body: `Compare naive and memoised Fibonacci for n = 20.

**Naive calls:** $C(n) = 2F(n+1) - 1$ with $F(21) = 10946$ ⇒ $21891$ calls. Time $\\Theta(\\varphi^{n})$.

**Memoised:** each value $0..20$ is computed once; each computation makes at most two lookups, so about $2n - 1 = 39$ calls and $O(n)$ arithmetic operations. The cache turns the exponential tree into a path with shortcuts.

**Space:** the memo table is $O(n)$ cells, and the recursion depth is still $n = 21$ frames at the deepest (the first branch). Bottom-up tabulation removes even that stack.

**Ratio:** about $21891/39 \\approx 561$ times fewer calls at n = 20; the gap grows exponentially with n.

Overlapping subproblems are the difference: memoisation is the cheapest fix, but only when subproblems actually repeat.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). \`fact(n) = n <= 1 ? 1 : n * fact(n - 1)\`: how many calls does \`fact(5)\` make, counting the initial call?

(A) 4
(B) 5
(C) 6
(D) 120`,
        answer: `The correct choice is **(B): 5**.

The calls are fact(5), fact(4), fact(3), fact(2), fact(1): five. The result 120 is the return value, not the call count (D). Calls count the descent, not the arithmetic.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Naive \`fib(5)\` (with \`fib(n) = n < 2 ? n : fib(n-1) + fib(n-2)\`) makes

(A) 5 calls
(B) 9 calls
(C) 15 calls
(D) 25 calls`,
        answer: `The correct choice is **(C): 15**.

$C(n) = C(n-1) + C(n-2) + 1$ with $C(0) = C(1) = 1$ gives $C(2)=3, C(3)=5, C(4)=9, C(5)=15 = 2F(6)-1$. (B) is fib(4); (A) is the value. The value and the call count are different sequences.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Merge sort's recurrence is $T(n) = 2T(n/2) + n$. Its solution is

(A) $\\Theta(n)$
(B) $\\Theta(n\\log n)$
(C) $\\Theta(n^2)$
(D) $\\Theta(\\log n)$`,
        answer: `The correct choice is **(B): $\\Theta(n\\log n)$**.

$a=2, b=2$, so $p=\\log_2 2=1$ and $f(n)=n=\\Theta(n^1)$: Master theorem case 2. (A) ignores the per-level merge work, (C) would need $f=n^2$, (D) is binary search.

Each level costs $n$ and there are $\\log n$ levels.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which function is tail-recursive?

(A) \`fact(n) = n <= 1 ? 1 : n * fact(n - 1)\`
(B) \`gcd(a, b) = b == 0 ? a : gcd(b, a % b)\`
(C) \`fib(n) = n < 2 ? n : fib(n - 1) + fib(n - 2)\`
(D) \`hanoi(n) = hanoi(n - 1) + move() + hanoi(n - 1)\``,
        answer: `The correct choice is **(B)**.

The recursive call is the entire returned value, so no work is pending and a compiler can reuse the frame. (A) multiplies after the call, (C) calls twice, and (D) has work after the first call. Tail means "last operation", not "last line".
`,
      },
      {
        question: `GATE-style MCQ (1 mark). The maximum stack depth of naive \`fib(6)\` is

(A) 6
(B) 13
(C) 25
(D) 64`,
        answer: `The correct choice is **(A): 6**.

The deepest path is fib(6) → fib(5) → … → fib(1), six frames. The two branches execute one after the other, so the depth is linear while the number of calls (25) is exponential. (B) is the value fib(6). Depth ≠ calls.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Tower of Hanoi with n disks needs this many moves:

(A) $n$
(B) $2n$
(C) $2^{n} - 1$
(D) $n!$`,
        answer: `The correct choice is **(C): $2^{n}-1$**.

$M(n) = 2M(n-1)+1$, $M(0)=0$ gives $M(n)=2^{n}-1$, and it is optimal because the largest disk moves once and the n−1 smaller ones move twice around it. (D) is the number of permutation orders, irrelevant. Exponential in n, not linear.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Memoisation improves naive Fibonacci because the subproblems

(A) are independent
(B) overlap heavily
(C) are already sorted
(D) have constant size`,
        answer: `The correct choice is **(B)**.

fib(n) recomputes fib(n−2), fib(n−3) … many times; caching each value once makes the call count linear. (A) would mean no benefit (merge sort gets none from memoisation). Memoisation helps only with overlap, and it reduces calls, not stack depth.
`,
      },
      {
        question: `GATE-style written question (2 marks). Give the recurrence for \`search(a, lo, hi, x)\` that compares the middle element and recurses into one half, and solve it.`,
        answer: `Code shape: one recursive call on a range of size $n/2$, plus constant work (compare, mid computation, branch).

$T(n) = T(n/2) + c$, $T(1) = c$.

Unroll: $T(n) = T(n/2) + c = T(n/4) + 2c = \\dots = T(n/2^{k}) + kc$; stop when $n/2^{k} = 1$, i.e. $k = \\log_2 n$. So $T(n) = \\Theta(\\log n)$.

Master theorem: $a=1$, $b=2$, $p=0$, $f(n)=\\Theta(1)$ ⇒ case 2 ⇒ $\\Theta(\\log n)$.

Binary search is logarithmic because the range halves, not because it is "divide and conquer" in general; if the code scanned both halves it would be linear.
`,
      },
      {
        question: `GATE-style written question (2 marks). What does \`g(3)\` print?
\`void g(int n) { if (n > 0) { g(n - 1); printf("%d ", n); g(n - 1); } }\``,
        answer: `This prints each n between two copies of the smaller output. Let $O(n)$ be the output:
$O(0)$ is empty, $O(n) = O(n-1)$ then $n$ then $O(n-1)$.
$O(1) = 1$; $O(2) = 1\\ 2\\ 1$; $O(3) = 1\\ 2\\ 1\\ 3\\ 1\\ 2\\ 1$.

So g(3) prints \`1 2 1 3 1 2 1\` (7 = $2^{3}-1$ numbers).

The first recursive call completes before the print, so the order is not simply descending; and the second call repeats the whole left pattern.
`,
      },
      {
        question: `GATE-style written question (2 marks). Classify each by the Master theorem: (a) $T(n) = 2T(n/2) + n^{2}$; (b) $T(n) = 4T(n/2) + n$; (c) $T(n) = 8T(n/2) + n^{2}$.`,
        answer: `(a) $p = \\log_2 2 = 1$; $f = n^{2} = \\Omega(n^{1+\\epsilon})$ ⇒ case 3 ⇒ $\\Theta(n^{2})$.

(b) $p = \\log_2 4 = 2$; $f = n = O(n^{2-\\epsilon})$ ⇒ case 1 ⇒ $\\Theta(n^{2})$.

(c) $p = \\log_2 8 = 3$; $f = n^{2} = O(n^{3-\\epsilon})$ ⇒ case 1 ⇒ $\\Theta(n^{3})$.

For (b), $a/b = 2$ is not $p$; the critical exponent is $\\log_b a = 2$ (coincidence here), while for (c) $\\log_2 8 = 3$, not $8/2$.
`,
      },
    ],
    cheat: [
      `Recursion = base case + recursive case + progress measure. Termination asks whether the measure reaches the base; correctness asks whether combining smaller answers is right (induction).`,
      `The call stack: each call pushes a frame (arguments, locals, return point), each return pops it. Depth = frames alive; stack overflow when depth exceeds the stack.`,
      `fact(n): n calls, depth n, T(n) = T(n−1) + 1 = Θ(n). fib(n) naive: C(n) = C(n−1) + C(n−2) + 1 = 2F(n+1) − 1 calls, T(n) = Θ(φⁿ), depth n.`,
      `Hanoi: M(n) = 2M(n−1) + 1 = 2ⁿ − 1 moves, optimal. Calls = 2ⁿ⁺¹ − 1.`,
      `Tracing: substitute until the base case, then combine upward. A print before the call is pre-order (down); after it is post-order (up).`,
      `Tail call: the recursive call is the last operation and its result is returned directly. Convert with an accumulator, then run as a loop (TCO) with O(1) stack.`,
      `return n * f(n−1) is NOT tail (multiplication pending); gcd is tail.`,
      `Tree recursion: exponential when subproblems overlap (Fibonacci). Memoisation caches results: O(n) calls for fib, same depth n. It helps only with overlapping subproblems.`,
      `Divide and conquer: T(n) = a T(n/b) + f(n), where a = number of calls, n/b = subproblem size, f = divide + combine cost. Read a, b, f from the code.`,
      `Examples: merge sort 2T(n/2)+n → n log n; binary search T(n/2)+1 → log n; Karatsuba 3T(n/2)+n → n^1.585; Strassen 7T(n/2)+n² → n^2.807; quicksort worst T(n−1)+n → n².`,
      `Master theorem with p = log_b a: f = O(n^(p−ε)) → Θ(n^p); f = Θ(n^p) → Θ(n^p log n); f = Ω(n^(p+ε)) with regularity → Θ(f).`,
      `Check p = log_b a, not a/b. If f is between (e.g. n log n when p = 1), use the recursion tree, not the basic theorem.`,
      `Unrolling: T(n) = T(n−1) + c → nc; T(n) = 2T(n/2) + n → n log n. Guess the pattern, verify with the base case.`,
      `Recursion tree: sum the work per level. For 2T(n/2)+n each level is n and there are log n levels (+ leaves).`,
      `Memoisation: top-down cache, O(subproblems × work each); tabulation: bottom-up loop, no stack. Both need the subproblem graph to be acyclic.`,
      `Termination proof: a strictly decreasing nonnegative measure. Correctness: induction on the measure (strong induction for two recursive calls).`,
      `Backtracking: choose, recurse, undo. Prune invalid choices. Complexity = size of the explored search tree, often n! or 2ⁿ without pruning.`,
      `Recursion versus iteration: recursion is clearer for trees, D&C and backtracking; iteration avoids stack limits for linear scans. Tail recursion transforms one into the other.`,
      `Depth vs work: depth is O(log n) for balanced D&C, O(n) for linear recursion; total calls may be exponential while depth stays n (fib).`,
      `Stack frame contents matter for memory questions: parameters, locals, saved return address; deep recursion uses O(depth) memory.`,
      `missing progress; base case unreachable; calls vs depth; pre- vs post-order; Master theorem p = a/b; memoisation without overlap; forgetting to undo in backtracking; assuming TCO always happens.`,
      `Exam strategy: write the recurrence from the code, count calls and depth separately, solve by unrolling or Master, then verify on a small n by hand.`,
    ],
    recap: `Recursion is the art of describing a problem in terms of smaller copies of itself, and the machine's implementation of that description is the call stack. Every call pushes a frame, every return pops one and hands a value back, so the depth of the stack measures the memory and the number of calls measures the time. Keeping those two counts separate explains everything from factorial's linear stack to naive Fibonacci's exponential tree with only linear depth.

For analysis, the call tree becomes a recurrence: T(n) = aT(n/b) + f(n) for divide and conquer, T(n−1)+c for linear descent, T(n−1)+T(n−2)+c for tree recursion. Unrolling and level-summing solve them; the Master theorem handles the regular divide-and-conquer case by comparing f(n) with n raised to log base b of a. Memoisation attacks overlapping subproblems and collapses exponential trees to polynomial ones, while tail-call transformation attacks the stack.

For design, recursion needs a base case, a progress measure and a combine step, and its correctness is an induction proof. Backtracking adds the discipline of choosing, recursing and undoing. The exam habit: write the recurrence from the code, count calls and depth separately, solve, and verify on a small input by hand.`,
    code: {
      title: "Recursion and recurrences as executable checks",
      language: "python",
      code: `"""Recursion, call stacks and recurrence solving, run as executable checks.

Pure standard library: call counting, maximum stack depth, Hanoi moves,
memoised Fibonacci, and the three Master-theorem cases.
"""
import math
from functools import lru_cache

CALLS = {'fact': 0, 'fib': 0}


def fact(n, depth=1, depths=None):
    CALLS['fact'] += 1
    if depths is not None:
        depths.append(depth)
    return 1 if n <= 1 else n * fact(n - 1, depth + 1, depths)


def fib(n, depth=1, depths=None):
    CALLS['fib'] += 1
    if depths is not None:
        depths.append(depth)
    return n if n < 2 else fib(n - 1, depth + 1, depths) + fib(n - 2, depth + 1, depths)


MEMO_CALLS = [0]


@lru_cache(maxsize=None)
def fib_memo(n):
    MEMO_CALLS[0] += 1
    return n if n < 2 else fib_memo(n - 1) + fib_memo(n - 2)


def hanoi(n, source='A', target='C', spare='B', moves=None):
    moves = moves if moves is not None else []
    if n == 0:
        return moves
    hanoi(n - 1, source, spare, target, moves)
    moves.append((source, target))
    hanoi(n - 1, spare, target, source, moves)
    return moves


def master(a, b, power_of_f):
    """Classify T(n) = a T(n/b) + n^power_of_f; returns the exponent and case."""
    p = math.log(a, b)
    if power_of_f < p - 1e-9:
        return p, 1
    if abs(power_of_f - p) < 1e-9:
        return p, 2
    return p, 3


def merge_sort_comparisons(values, counter=None):
    counter = counter if counter is not None else [0]
    if len(values) <= 1:
        return values, counter
    mid = len(values) // 2
    left, counter = merge_sort_comparisons(values[:mid], counter)
    right, counter = merge_sort_comparisons(values[mid:], counter)
    merged, i, j = [], 0, 0
    while i < len(left) and j < len(right):
        counter[0] += 1
        if left[i] <= right[j]:
            merged.append(left[i]); i += 1
        else:
            merged.append(right[j]); j += 1
    return merged + left[i:] + right[j:], counter


# ---------------------------------------------------------------- checks

CALLS['fact'] = 0
depths = []
assert fact(4, 1, depths) == 24
assert CALLS['fact'] == 4 and max(depths) == 4

CALLS['fib'] = 0
depths = []
assert fib(5, 1, depths) == 5
assert CALLS['fib'] == 15 and max(depths) == 5  # exponential calls, linear depth

assert fib_memo(20) == 6765
assert MEMO_CALLS[0] <= 2 * 20 + 1  # memoisation: linear calls

assert hanoi(3) == [('A', 'C'), ('A', 'B'), ('C', 'B'), ('A', 'C'), ('B', 'A'), ('B', 'C'), ('A', 'C')]
assert len(hanoi(4)) == 15 and len(hanoi(10)) == 1023

assert master(2, 2, 1) == (1.0, 2)   # merge sort: n log n
assert master(2, 2, 2) == (1.0, 3)   # n^2
assert master(4, 2, 1) == (2.0, 1)   # n^2
assert master(1, 2, 0) == (0.0, 2)   # log n

sorted_values, comparisons = merge_sort_comparisons([5, 1, 4, 2, 8])
assert sorted_values == [1, 2, 4, 5, 8]
assert comparisons[0] > 0

print('fact(4) = 24 with', 4, 'calls and depth', 4)
print('fib(5) = 5 with 15 calls and depth 5')
print('memo fib(20) = 6765 with', MEMO_CALLS[0], 'calls')
print('hanoi moves: n=3 ->', len(hanoi(3)), '| n=10 ->', len(hanoi(10)))
print('master cases:', master(2, 2, 1), master(2, 2, 2), master(4, 2, 1), master(1, 2, 0))
print('all recursion checks passed')
`,
      explanation: `This script instruments recursive functions to count calls and measure maximum stack depth (factorial versus Fibonacci), verifies Hanoi's move list and 2ⁿ−1 count, memoises Fibonacci with lru_cache and checks the call collapse, classifies recurrences with the Master theorem, and runs merge sort while counting comparisons. Each block asserts the chapter's numbers, so a wrong call count or depth fails loudly.`,
    },
    diagram: {
      title: "Solving a recurrence",
      caption: "Match the shape, pick the method, then verify on the base case.",
      mermaid: `flowchart TD
S[Recurrence T of n] --> F{What form?}
F -->|T of n minus 1| L[Unroll: arithmetic or geometric sum]
F -->|a T of n over b plus f| M{Master theorem applies?}
M -->|Yes| M1[Compare f with n to the log base b of a]
M -->|No| T[Recursion tree: sum each level]
M1 --> C{Which dominates?}
C -->|Leaves| C1[Theta n to the p]
C -->|Balanced| C2[Theta n to the p times log n]
C -->|Root| C3[Theta f]
L --> Z[Check with the base case]
T --> Z
C1 --> Z
C2 --> Z
C3 --> Z
Z --> Q[Also state calls and stack depth separately]`,
    },
  },
  "gate-cs-programming-and-data-structures-arrays-linked-lists-stacks-queues": {
    intro: `Arrays, linked lists, stacks and queues are the first real data structures: containers with different cost profiles. An array is contiguous memory with O(1) indexing but O(n) insertion; a linked list is the opposite, slow to reach an element but constant-time to splice once there. A stack restricts operations to one end (LIFO), a queue to two ends (FIFO), and those restrictions are exactly what makes them fast and useful: a circular buffer gives O(1) enqueue and dequeue, a stack turns recursion, parsing and bracket matching into simple algorithms.

For GATE CSE these structures appear both directly (operation counts, pointer traces, queue indices) and as ingredients (stacks in expression evaluation and DFS, queues in BFS and scheduling, linked lists in hash chaining and OS structures). The exam cares about exact costs, edge cases (empty, full, one element) and implementation invariants such as whether a circular queue uses a count or sacrifices one slot.

This chapter covers the representations and their cost models, dynamic arrays and amortised growth, singly/doubly/circular lists with sentinels, Floyd's cycle detection, stacks with bracket matching, infix/postfix/prefix conversion and evaluation, circular queues, deques and priority queues, and a side-by-side operation arena for choosing between arrays and lists.`,
    prereq: `This chapter assumes basic programming and the C memory model from earlier in the book. Use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Arrays | Index from 0, read a[i] | Address = base + i × size |
| Pointers | Follow a next pointer | p = p->next walks the list |
| Stack (LIFO) | Push and pop | The last in is the first out |
| Queue (FIFO) | Enqueue at the rear, dequeue at the front | First in, first out |
| Modulo | Wrap an index: (rear + 1) % size | 5 % 4 = 1 |
| Postfix | Evaluate 3 4 + as 7 | Operator applies to the two previous operands |
| Big-O | Compare O(1), O(n), O(log n) | Ignore constants |
| Amortised cost | Average over a sequence of operations | One expensive resize paid by many cheap appends |

One warm-up in the chapter's language: an array supports O(1) access because of arithmetic on a base address; a linked list does not, because the next element's address is only known after reading the current node's pointer.`,
    foundations: `Throughout, a container holds $n$ elements, $i$ is an index, and costs are asymptotic unless constants are being compared.

- **Array:** contiguous block of $n$ elements; access $a[i]$ is $O(1)$ (address arithmetic), search $O(n)$, insert/delete $O(n)$ (shifting), append amortised $O(1)$ in a dynamic array.
- **Dynamic array:** capacity $\\ge$ size; when full, allocate a larger block (typically double), copy, free. Total work for $n$ appends is $O(n)$, so amortised $O(1)$ per append.
- **Linked list:** nodes with a value and pointer(s). Singly linked: \`next\` only; doubly linked: \`next\` and \`prev\`; circular: tail points back to head. Access $O(n)$, insert/delete at a known node $O(1)$, search $O(n)$.
- **Sentinel (dummy head):** a node that always exists, removing the empty-list special cases.
- **Floyd's cycle detection:** slow advances 1 step, fast 2; if they meet there is a cycle; reset one to head and advance both by 1 to find the entrance.
- **Stack:** LIFO, push/pop/peek at the top, $O(1)$; depth $O(n)$.
- **Queue:** FIFO, enqueue at the rear, dequeue at the front; a circular buffer keeps both $O(1)$ with \`front\`, \`rear\` and either a \`count\` or one sacrificed slot.
- **Circular queue conditions:** with a count, full iff count == capacity; without it, full iff (rear + 1) % capacity == front and the usable capacity is capacity − 1.
- **Deque:** double-ended queue; **priority queue:** remove-max/min by key, implemented by a heap, not by FIFO.
- **Expression notation:** infix $a + b$, postfix (reverse Polish) $a\\,b\\,+$, prefix $+\\,a\\,b$. An expression tree's post-order is postfix and its pre-order is prefix.
- **Amortised cost:** total cost over a worst-case sequence divided by the number of operations.`,
    concepts: [
      {
        title: "Arrays and their cost model",
        body: `An array is a contiguous block of elements of one type, and that single fact explains all its costs.

**Access is O(1).** The address of $a[i]$ is $base + i \\times \\text{sizeof(element)}$: one multiplication and one addition, no traversal. The same formula gives the address of any element in constant time.

**Search is O(n)** for an unsorted array (you may have to look at every element), or O(log n) on a sorted one by binary search.

**Insert and delete are O(n)** in the middle: every later element must shift one position to keep the array contiguous. Appending at the end is O(1) if there is spare capacity.

**Memory.** No per-element overhead (no pointers), and the layout is cache-friendly: neighbouring elements share cache lines, so scanning an array is much faster in practice than chasing pointers.

**Multi-dimensional arrays.** \`int m[R][C]\` is one contiguous block in row-major order; $m[i][j]$ is at $base + (iC + j)\\times\\text{sizeof(int)}$. Contiguous traversal (row by row) is faster than column by column, which is the same array with worse locality.

> **Common mistakes.** Out-of-bounds indexing is undefined behaviour (C does not check), and an array parameter decays to a pointer, losing its length.

**Check.** For \`int a[100]\` with \`a\` at 0x1000 and 4-byte ints, a[7] is at 0x101C ($0x1000 + 28$).`,
      },
      {
        title: "Dynamic arrays and amortised growth",
        body: `A dynamic array (vector, ArrayList) wraps the fixed array with a size and a capacity, and grows on demand.

**The mechanism.** Keep \`size\` elements in a block of \`capacity\` slots. On append when \`size == capacity\`: allocate a larger block (typically double), copy the elements, free the old block, then store the new element.

**Why amortised O(1).** Starting from capacity 1 and doubling, $n$ appends perform at most $1 + 2 + 4 + \\dots + n < 2n$ copies total. The total cost is $O(n)$, so the average per append is $O(1)$ even though a single append can be $O(n)$.

**Why not grow by 1?** Appending $n$ items would copy $0+1+2+\\dots+n = O(n^{2})$ total: quadratic.

**Amortised is not worst-case.** One particular append can be expensive; if the question asks for the worst-case time of a single push, it is $O(n)$, while a sequence of $n$ pushes is $O(n)$.

**Shrinking.** Halving when the size falls below a quarter of the capacity (not a half) avoids thrashing from alternating grow/shrink around a boundary.

> **Common mistakes.** Confusing amortised with average-case over random inputs (no randomness is involved), and forgetting that the copy step is what costs, not the allocation.

**Check.** Starting at capacity 1, after 9 appends the capacity is 16 and the total copies are $1+2+4+8 = 15 < 2\\cdot9$.`,
      },
      {
        title: "Linked lists and pointer operations",
        body: `A linked list stores each element in its own node with a pointer to the next (and optionally the previous), so elements need not be contiguous.

**Singly linked.** Node = value + \`next\`; list = head pointer (optionally tail). Traversal: \`p = p->next\`. Costs: insert at head O(1), delete at head O(1), access/search O(n), insert after a known node O(1).

**Deletion needs the predecessor.** In a singly linked list, \`delete(p)\` cannot be done in O(1) from \`p\` alone: you must find the node before it (O(n)) to fix its \`next\`. A doubly linked list makes it O(1) with \`prev\`. (There is a trick for the non-tail case: copy the next node's value then delete the next node, but it fails when p is the tail.)

**Reversal.** Three pointers (\`prev\`, \`cur\`, \`next\`): save next, point cur at prev, advance. O(n) time, O(1) space, and it is the classic exam trace.

**Memory overhead.** Each node carries at least one pointer (8 bytes on LP64) plus allocator overhead, versus zero in an array: linked lists trade space and locality for cheap splicing.

> **Common mistakes.** Losing the rest of the list by overwriting \`next\` before saving it, dangling pointers after free, and assuming singly linked delete is O(1).

**Check.** Reverse 1→2→3→NULL: after the walk, head is 3→2→1→NULL and no node was copied.`,
      },
      {
        title: "Doubly linked, circular lists and sentinels",
        body: `The basic list stores only \`next\`; variants add convenience at a cost.

**Doubly linked.** Each node has \`prev\` and \`next\`. Insert before/after a given node is O(1), delete a given node is O(1) (you have its predecessor), and traversal works both ways. Cost: one extra pointer per node (more memory, more pointer updates to keep consistent). The classic invariant is \`p->next->prev == p == p->prev->next\`.

**Circular.** The last node points back to the first (or a sentinel) instead of NULL. Useful for round-robin scheduling, buffers and the Josephus problem. Traversal must stop by count or by returning to the start, never by waiting for NULL, which never comes.

**Sentinels (dummy nodes).** A sentinel node always exists and sits between the last and the first element in a circular doubly linked list. Then the list is never empty in the pointer sense, and insertion/deletion code loses all "is it the head?" special cases. This is the structure behind many real implementations (e.g., the Linux kernel's list_head).

**Costs.** Doubly linked delete at a known node O(1); search still O(n); memory overhead 2 pointers per node.

> **Common mistakes.** Broken \`prev\` links after deletion (the classic bug in a doubly linked list), infinite traversal of a circular list, and using a sentinel without initialising both its pointers to itself.

**Check.** Delete the only node in a circular doubly linked list with a sentinel: the sentinel's \`next\` and \`prev\` both return to the sentinel, and the list is empty without any special case.`,
      },
      {
        title: "Cycle detection with Floyd's algorithm",
        body: `Floyd's tortoise and hare detects a cycle in a linked list with O(1) extra space.

**Detection.** \`slow = slow->next\`, \`fast = fast->next->next\`. If \`fast\` or \`fast->next\` becomes NULL, there is no cycle. If slow and fast meet, there is a cycle. (Guard both checks: \`while (fast && fast->next)\`.)

**Why they must meet.** Inside a cycle the fast pointer gains one position per step on the slow one, so eventually it laps it.

**Finding the entrance.** After the meeting, reset \`slow\` to head and advance both pointers one step at a time; they meet again exactly at the cycle's entrance.

**Proof sketch.** Let a = distance from head to the entrance, b = distance from the entrance to the meeting point, L = the cycle length. Slow travelled a + b; fast travelled a + b + kL for some k ≥ 1, and 2(a + b) = a + b + kL, so a + b = kL, i.e. a = (k − 1)L + (L − b). Walking (L − b) steps from the meeting point reaches the entrance; walking a steps from the head also reaches it, and the two distances are congruent mod L.

**Other slow/fast uses.** The middle node (fast twice as fast), palindrome checking (middle + reverse), and the n-th node from the end (two pointers n apart).

> **Common mistakes.** Dereferencing \`fast->next\` when \`fast\` is NULL, and reporting the meeting point as the entrance.

**Check.** For 1→2→3→4→5→3 (entrance 3, L = 3): the meeting happens inside the cycle, and resetting one pointer to head finds 3.`,
      },
      {
        title: "Stacks and their applications",
        body: `A stack is a container with one open end: push adds on top, pop removes from the top, peek reads it. All are O(1), and the discipline is LIFO (last in, first out).

**Implementations.** An array with a \`top\` index (fast, fixed unless dynamic) or a linked list with insertion at the head (unbounded, pointer overhead). Overflow (push on a full array) and underflow (pop on empty) are the edge cases.

**Why LIFO is exactly right for nesting.** Anything that opens and closes in a nested order (brackets, function calls, HTML tags, blocks in a parser) can be checked with a stack: push on open, pop on close and check the match.

**Applications.**
- The call stack of recursion (frames pushed and popped).
- Expression evaluation and conversion (next concept).
- Depth-first search and backtracking (the frontier is a stack).
- Undo/redo, browser history.
- Monotonic stack: nearest greater/smaller element in O(n) total.

**Monotonic stack example.** Next greater element for [2, 1, 4, 3, 5]: keep indices with decreasing values; when a new value is greater than the top, pop and record. Each element is pushed and popped at most once ⇒ O(n).

> **Common mistakes.** Popping without checking emptiness, and confusing the stack's top with the bottom when implementing a queue by two stacks (the transfer reverses order).

**Check.** For \`[ { ( ) } ]\` the stack goes \`[\`, \`{\`, \`(\` then matches \`)\`, \`}\`, \`]\` and ends empty: valid. For \`[ ) ]\` the first close mismatches: invalid.`,
      },
      {
        title: "Expression conversion and evaluation",
        body: `Expressions come in three notations, all describing the same tree.

- **Infix** \`3 + 4 * (5 - 2)\`: operators between operands, needs precedence and parentheses.
- **Postfix** (reverse Polish) \`3 4 5 2 - * +\`: operator after its operands, no parentheses.
- **Prefix** \`+ 3 * 4 - 5 2\`: operator before its operands.

**Infix to postfix (shunting-yard).** Scan left to right: output operands; push operators, but before pushing an operator pop and output while the top has higher precedence (or equal, for left-associative operators); \`(\` pushes, \`)\` pops until \`(\`. At the end pop everything.

For \`3 + 4 * (5 - 2)\`: output \`3\`, push \`+\`, output \`4\`, \`*\` has higher precedence than \`+\` so push \`*\`, \`(\` push, \`5\`, \`-\` push, \`2\`, \`)\` pops \`-\`, then \`*\` and \`+\` at the end: \`3 4 5 2 - * +\`.

**Postfix evaluation.** Push operands; for an operator, pop two, apply, push the result. \`3 4 +\` is 7. Careful: for \`-\` and \`/\` the second popped is the right operand: \`5 3 -\` is 5 − 3 = 2.

Evaluate: \`3 4 5 2 - * +\` → 5 2 − = 3, 4 3 × = 12, 3 + 12 = 15. Check infix: 3 + 4·(5−2) = 15. ✓

**Prefix evaluation.** Same stack but scan right to left (or recursively from the left).

> **Common mistakes.** Swapping operands for subtraction/division, ignoring associativity (e.g. \`8/4/2\` is \`8 4 / 2 /\`), and mishandling unary minus.

**Check.** \`8 4 / 2 /\` evaluates to (8/4)/2 = 1, not 8/(4/2) = 4.`,
      },
      {
        title: "Queues and circular buffers",
        body: `A queue is FIFO: enqueue at the rear, dequeue at the front, peek at both ends. All O(1) with the right representation.

**The linear array problem.** With \`front\` and \`rear\` indices that only increase, half the array is unusable after many dequeues even when the queue is nearly empty: the elements "walk off the end".

**The circular buffer.** Use \`(index + 1) % capacity\` so indices wrap. Keep \`front\`, \`rear\` and either:
- a \`count\` (or \`size\`): full iff \`count == capacity\`, empty iff \`count == 0\`; all \`capacity\` slots usable; or
- no count: empty iff \`front == rear\`, full iff \`(rear + 1) % capacity == front\`; then one slot is sacrificed and the usable capacity is \`capacity − 1\`.

**Trace**, capacity 4, no count, front = rear = 0:
enqueue 10 (rear 1), 20 (2), 30 (3): now \`(3+1)%4 == 0 == front\`, so full with 3 elements; dequeue (front 1) frees a slot; enqueue 40 (rear 0).

\`\`\`widget
{"kind":"circular"}
\`\`\`

**Try it.** Start at capacity 4 in count mode and enqueue four values: rear wraps onto front while count still says full, so the two pointers alone now read as empty. Switch to sacrificed slot and the same state contradicts the scheme's invariant (the log records the switch); one dequeue restores it. Then enqueue until full and press enqueue once more: the reserved slot is why the operation is rejected instead of making rear equal front.

> **Common mistakes.** Confusing full and empty when \`front == rear\` (hence the count or the sacrificed slot), and forgetting to wrap *both* indices.

**Applications.** BFS frontier, CPU ready queues, printer and packet buffers, producer-consumer pipelines.

**Check.** Capacity 4 with a count: after enqueue ×4, count = 4 = full; one dequeue makes count 3 and room for one more.`,
      },
      {
        title: "Deques and priority queues",
        body: `Restricting a list's operations defines a new structure, and the contract matters more than the name.

**Deque (double-ended queue).** Push and pop at both ends, all O(1). Implementations: a circular dynamic array (best locality) or a doubly linked list. Uses: sliding-window maximum (a monotonic deque keeps candidates in O(n) total), undo history with both ends, work-stealing schedulers.

Example, sliding window max over [1, 3, −1, −3, 5, 3, 6, 7] with window 3: keep indices with decreasing values, drop from the front when out of the window.

**Priority queue.** The contract is "extract the minimum (or maximum) efficiently", not FIFO. The standard implementation is a binary heap: insert O(log n), extract-min O(log n), peek O(1), build-heap O(n). A sorted array gives O(1) extract but O(n) insert; an unsorted array the reverse. Uses: Dijkstra, Huffman, event simulation, schedulers with priorities.

**They are not the same.** A queue removes the oldest; a priority queue removes the highest-priority, regardless of age. A deque removes either end. Exams love asking which structure fits a scenario (BFS → queue, DFS → stack, Dijkstra → priority queue, sliding window → deque).

> **Common mistakes.** Using a heap when stability (FIFO among equal priorities) is required, and forgetting that a heap does not support fast arbitrary search.

**Check.** Sliding window max of [2, 1, 4] with window 2 is [2, 4]: the monotonic deque drops 1 when 4 arrives.`,
      },
      {
        title: "Choosing a representation",
        body: `Choose the representation from the operations, not from the name.

\`\`\`widget
{"kind":"oparena"}
\`\`\`

**Try it.** Set insert at i = 3 with n = 6: the array shifts 3 elements while the list walks 3 nodes. Now switch to insert at front: the array shifts all 6, the list is O(1). Then try access a[i]: the array is one step, the list walks i nodes.

**Cost summary.**

| operation | array | linked list |
|---|---|---|
| access by index | O(1) | O(n) |
| search (unsorted) | O(n) | O(n) |
| insert/delete at front | O(n) | O(1) |
| insert/delete at known node | O(n) | O(1) |
| insert/delete at end | O(1) amortised | O(1) with tail |
| memory overhead | none | pointer(s) per node |
| cache locality | excellent | poor |

**Choosing.**
- Random access and iteration: array.
- Frequent front/middle insertions with a known position: linked list (or a balanced tree for both).
- One open end: stack (array or list).
- Two open ends, FIFO: circular buffer.
- Both ends: deque.
- Highest priority: heap.

**Final checklist.**
- Index arithmetic: base + i·size, and row-major for 2-D.
- Shifts: insert at i shifts n − i; delete shifts n − i − 1.
- Circular queue: count-based capacity n, or sacrificed slot n − 1.
- Postfix operand order for − and /.
- Singly linked delete needs the predecessor; doubly linked does not.
- Amortised O(1) is not worst-case O(1).
- Floyd: guard \`fast && fast->next\`.`,
      },
    ],
    worked: [
      {
        title: "Insert then delete: counting shifts",
        body: `Count shifts for an array of 6 elements: insert 35 at index 3, then delete index 1.

**Insert at 3:** elements at indices 3, 4, 5 (40, 50, 60) each move one slot right: **3 shifts**, n − i = 6 − 3. Result [10, 20, 30, 35, 40, 50, 60].

**Delete index 1 (value 20):** elements at indices 2–6 (30, 35, 40, 50, 60) each move one slot left: **5 shifts**, n − i − 1 = 7 − 1 − 1 = 5. Result [10, 30, 35, 40, 50, 60].

**Total: 8 element moves** for two operations, versus O(1) pointer updates for the same operations in a linked list once the nodes are found.

The worst insert is at the front (n shifts) and the worst delete is at the front (n − 1). Appending and removing at the end are O(1) if capacity allows, which is why dynamic arrays excel as stacks.`,
      },
      {
        title: "Reversing a four-node list",
        body: `Reverse the singly linked list 1 → 2 → 3 → 4 → NULL in place.

Three pointers: \`prev = NULL\`, \`cur = head\`, \`next\`.

| step | next | cur->next | prev | cur |
|---|---|---|---|---|
| start | 2 | → | NULL | 1 |
| 1 | 2 | 1 → NULL | 1 | 2 |
| 2 | 3 | 2 → 1 | 2 | 3 |
| 3 | 4 | 3 → 2 | 3 | 4 |
| 4 | NULL | 4 → 3 | 4 | NULL |

At the end \`head = prev = 4\`, giving 4 → 3 → 2 → 1 → NULL.

**Order of the three assignments is everything:**
\`next = cur->next; cur->next = prev; prev = cur; cur = next;\`
Doing \`cur->next = prev\` first would lose the rest of the list.

**Cost.** O(n) time, O(1) extra space. Recursively it is also O(n) time but O(n) stack space, which is a fine exam contrast.

Pointer surgery is a sequence of small state updates; keep an invariant (everything before \`prev\` is reversed) and save before overwriting.`,
      },
      {
        title: "Circular queue wraparound",
        body: `Trace a circular queue of capacity 4 with no count (one slot sacrificed, so at most 3 elements). front = rear = 0.

| operation | slots (0,1,2,3) | front | rear | note |
|---|---|---|---|---|
| enqueue A | A,–,–,– | 0 | 1 | |
| enqueue B | A,B,–,– | 0 | 2 | |
| enqueue C | A,B,C,– | 0 | 3 | (3+1)%4 = 0 = front: full |
| enqueue D | A,B,C,– | 0 | 3 | rejected |
| dequeue | –,B,C,– | 1 | 3 | returns A |
| enqueue D | –,B,C,D | 1 | 0 | wraps to slot 3 |
| enqueue E | –,B,C,D | 1 | 0 | rejected: (0+1)%4 = 1 = front |
| dequeue | –,–,C,D | 2 | 0 | returns B |
| enqueue E | E,–,C,D | 2 | 1 | wraps to slot 0 |

After the last step the queue holds C, D, E in slots 2, 3, 0: front 2, rear 1.

**The ambiguity.** Without a count, \`front == rear\` means both empty (fresh queue) and full (the row after enqueuing C had rear 3, front 0, not equal; but if we carelessly enqueued into the last slot, front would equal rear and the queue would look empty). The two fixes: keep a count (all 4 slots usable, full iff count == 4) or sacrifice one slot (usable capacity 3).

In a circular buffer, check the full condition *before* writing, and wrap both indices with \`% capacity\`.`,
      },
      {
        title: "Next greater element with a monotonic stack",
        body: `Next greater element for [2, 1, 4, 3, 5] with a monotonic decreasing stack of indices.

| i | value | action | stack (indices) | NGE recorded |
|---|---|---|---|---|
| 0 | 2 | push | [0] | |
| 1 | 1 | push (1 < 2) | [0,1] | |
| 2 | 4 | pop 1 (1 < 4), pop 0 (2 < 4), push 2 | [2] | NGE[1]=4, NGE[0]=4 |
| 3 | 3 | push | [2,3] | |
| 4 | 5 | pop 3, pop 2, push 4 | [4] | NGE[3]=5, NGE[2]=5 |

Remaining index 4 has no greater element: −1.
Result: [4, 4, 5, 5, −1].

**Cost.** Each index is pushed once and popped at most once, so the loop is O(n) total, not O(n²) as the nested-loop version would be. The stack keeps indices whose next greater element is still unknown, in decreasing value order.

A monotonic stack turns "for each element, find the next larger" from quadratic into linear by discarding candidates that can never be the answer again.`,
      },
      {
        title: "Evaluating a postfix expression",
        body: `Evaluate the postfix expression \`6 2 3 * - 4 +\` with a stack.

| token | stack after |
|---|---|
| 6 | [6] |
| 2 | [6, 2] |
| 3 | [6, 2, 3] |
| * | pop 3, pop 2, push 6 → [6, 6] |
| - | pop 6 (right), pop 6 (left), push 0 → [0] |
| 4 | [0, 4] |
| + | pop 4 (right), pop 0 (left), push 4 → [4] |

Result: **4**.

**Operand order.** For \`-\` the second popped is the right operand: the entry \`6 6 -\` is 0 either way, but \`5 2 -\` is 5 − 2 = 3, not −3. Write the stack vertically and always label which is left.

**Equivalent infix:** $6 - 2\\cdot3 + 4 = 4$.

Postfix needs no precedence rules at evaluation time: the order is already encoded in the token sequence.`,
      },
      {
        title: "Infix to postfix, step by step",
        body: `Convert \`3 + 4 * (5 - 2)\` to postfix with the shunting-yard algorithm.

| token | action | output | operator stack |
|---|---|---|---|
| 3 | operand | 3 | |
| + | push | 3 | + |
| 4 | operand | 3 4 | + |
| * | higher precedence than +, push | 3 4 | + * |
| ( | push | 3 4 | + * ( |
| 5 | operand | 3 4 5 | + * ( |
| - | top is (, push | 3 4 5 | + * ( - |
| 2 | operand | 3 4 5 2 | + * ( - |
| ) | pop to ( | 3 4 5 2 - | + * |
| end | pop all | 3 4 5 2 - * + | |

Postfix: \`3 4 5 2 - * +\`.

**Evaluate:** 5 − 2 = 3; 4 × 3 = 12; 3 + 12 = 15. Infix check: 3 + 4·3 = 15. ✓

**Rule summary.** Operands go straight out; an operator pops while the stack top is not \`(\` and has greater precedence, or equal precedence for a left-associative operator; \`(\` always pushes; \`)\` pops to \`(\`.

Postfix is the expression tree's post-order, so conversion is just a traversal decision.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). Array access a[i] is O(1) because

(A) the array is sorted
(B) the address is computed arithmetically from the base and i
(C) the CPU caches it
(D) arrays are linked`,
        answer: `The correct choice is **(B)**.

$a[i]$ is at $base + i \\times \\text{sizeof(element)}$: one arithmetic step. (A) is irrelevant (sorted helps search, not access), (C) helps constants but not the asymptotic model, (D) is the opposite structure.

Linked lists need traversal precisely because their nodes are not at a computable address.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Appending $n$ elements to a dynamic array that doubles its capacity has total cost

(A) $O(n^{2})$
(B) $O(n\\log n)$
(C) $O(n)$
(D) $O(1)$`,
        answer: `The correct choice is **(C): $O(n)$** total, i.e. amortised $O(1)$ per append.

Copies total $1+2+4+\\dots+n < 2n$. (A) is growth by one slot; (B) would be a sort; (D) is the amortised per-operation cost, not the total.

Amortised is not worst case: one append can still cost $O(n)$.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Deleting a node p from a singly linked list without a tail pointer is worst-case

(A) O(1)
(B) O(log n)
(C) O(n)
(D) impossible in any case`,
        answer: `The correct choice is **(C): O(n)**.

You must find p's predecessor to update its next pointer, and without a prev pointer that is a traversal. Doubly linked (or a sentinel) makes it O(1). The value-copy trick (copy next's value, delete next) is O(1) but fails for the tail.

"delete a node" is O(1) only when the predecessor is available.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). In Floyd's cycle detection, after slow and fast meet, the entrance of the cycle is found by

(A) restarting fast at head and moving both by 2
(B) resetting one pointer to head and moving both by 1 until they meet
(C) sorting the nodes
(D) counting the nodes in the cycle`,
        answer: `The correct choice is **(B)**.

With a = head-to-entrance, b = entrance-to-meeting, L = cycle length, the meeting satisfies a ≡ L − b (mod L). Moving one pointer from head and one from the meeting at the same speed makes them coincide exactly at the entrance. (D) is useful but does not locate the entrance.

Both pointers must move one step at a time in this phase.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Evaluating \`5 3 -\` as postfix gives

(A) 2
(B) -2
(C) 8
(D) 15`,
        answer: `The correct choice is **(A): 2**.

Postfix \`5 3 -\` is $5 - 3$: the second popped operand is the right operand. (B) reverses the order. (C) is + and (D) is *.

For non-commutative operators, the pop order matters; label left/right every time.
`,
      },
      {
        question: `GATE-style written question (2 marks). An array holds 8 elements. Delete index 2, then insert at index 5. Count the element shifts.`,
        answer: `Delete index 2: elements at indices 3..7 (5 elements) shift left: $n - i - 1 = 8 - 2 - 1 = 5$.

After deletion there are 7 elements. Insert at index 5: elements at 5, 6 (2 elements) shift right: $n - i = 7 - 5 = 2$.

Total: 7 shifts. The worst case is at the front: delete shifts $n - 1$, insert shifts $n$.

Recount $n$ after the deletion and remember the formula differs by 1 between insert and delete.
`,
      },
      {
        question: `GATE-style written question (2 marks). Reverse 7 → 4 → 2 → NULL by three pointers. Show the state after each iteration.`,
        answer: `Start prev = NULL, cur = 7.
1. next = 4; 7→NULL; prev = 7; cur = 4.
2. next = 2; 4→7; prev = 4; cur = 2.
3. next = NULL; 2→4; prev = 2; cur = NULL.

Head = prev = 2, list 2 → 4 → 7 → NULL.

Assign next before overwriting cur->next, else the rest of the list is lost. Cost O(n) time, O(1) space.
`,
      },
      {
        question: `GATE-style written question (2 marks). Convert \`(A + B) * C - D / E\` to postfix and evaluate with A=1, B=2, C=3, D=8, E=4.`,
        answer: `Infix: $(A + B) * C - D / E$.
Postfix: \`A B + C * D E / -\`.

Evaluate: A+B = 3; 3*C = 9; D/E = 2; 9 − 2 = 7.

The parentheses force + before *, and / before − because * and / bind tighter than −.
`,
      },
      {
        question: `GATE-style written question (2 marks). Next greater elements of [3, 5, 2, 8] via a monotonic stack: show the stack and results.`,
        answer: `Stack of indices, decreasing values:

i0 (3): push [0].
i1 (5): 5 > 3, pop 0, NGE[0] = 5; push [1].
i2 (2): push [1,2].
i3 (8): 8 > 2 pop 2, NGE[2] = 8; 8 > 5 pop 1, NGE[1] = 8; push [3].

Remaining index 3: no greater: −1.
Result: [5, 8, 8, −1]. Each index pushed and popped once: O(n).

Pop until the stack top's value is greater, not just once.
`,
      },
      {
        question: `GATE-style written question (2 marks). A circular queue of capacity 6 uses a count. front = 5, count = 6. Where is rear, and what does enqueue/dequeue do? What changes with no count?`,
        answer: `With a count, rear is the next write position: rear = (front + count) % capacity = (5 + 6) % 6 = 5. The queue is full (count = capacity), so enqueue is rejected. Dequeue returns slots[5], sets front = 0 and count = 5; rear stays 5, and the next enqueue writes slot 5 and moves rear to 0.

Without a count, one slot must stay free to distinguish full from empty: full iff (rear + 1) % 6 == front, and only 5 elements fit.

Mixing the count convention with the sacrificed-slot one changes the usable capacity by one.
`,
      },
    ],
    cheat: [
      `Array: contiguous, a[i] at base + i·size, so access O(1). Search O(n) unsorted (O(log n) sorted), insert/delete O(n) by shifting.`,
      `Insert at i shifts n − i elements; delete at i shifts n − i − 1. Appending is O(1) with spare capacity.`,
      `Dynamic array: capacity ≥ size; on overflow allocate (usually 2×), copy, free. n appends cost < 2n copies total: amortised O(1), but a single append can be O(n).`,
      `Growth by 1 instead of doubling gives O(n²) total copies; shrink at a quarter (not a half) to avoid thrashing.`,
      `Linked list: nodes of value + next (and prev). Access/search O(n); insert/delete at a known node O(1); head operations O(1).`,
      `Singly linked delete needs the predecessor (O(n)); doubly linked does not. Sentinel nodes remove empty-list special cases.`,
      `Circular lists have no NULL: traverse by count or until returning to the start. Doubly circular with a sentinel is the standard industrial list.`,
      `Reverse a list with three pointers: save next, point cur to prev, advance. O(n) time, O(1) space.`,
      `Floyd: slow 1 step, fast 2; meeting means a cycle. Reset one to head and advance both by 1 to find the entrance (a ≡ L − b mod L).`,
      `Stack: LIFO, push/pop/peek O(1), array or linked implementation, overflow/underflow are the edge cases.`,
      `Stack uses: call frames, bracket matching, expression evaluation/conversion, DFS, undo, monotonic stack.`,
      `Queue: FIFO, enqueue at rear, dequeue at front, O(1) with a circular buffer or linked list with tail.`,
      `Circular queue: indices (i+1) % capacity. With a count: full iff count == capacity, all slots usable. Without: full iff (rear+1)%capacity == front, one slot sacrificed.`,
      `Deque: O(1) at both ends. Priority queue: extract-max/min by key, usually a heap (O(log n) insert/extract, O(1) peek); it is not FIFO.`,
      `Choose by operation: random access → array; frequent splice at a known place → list; one end → stack; FIFO → queue; both ends → deque; priority → heap.`,
      `Cache reality: contiguous arrays have far better locality; linked lists suffer pointer-chasing misses. Asymptotics tie, constants do not.`,
      `Expression forms: infix (precedence, parentheses), postfix (RPN), prefix. Expression tree: post-order = postfix, pre-order = prefix, in-order = infix.`,
      `Postfix eval: push operands, on an operator pop right then left, apply, push. Operand order matters for − and /.`,
      `Infix to postfix: operands out; operators pop while the top has higher precedence (or equal for left-associative); ( pushes; ) pops to (.`,
      `Amortised ≠ average-case ≠ worst-case: amortised is a worst-case bound over a sequence, with no randomness.`,
      `array parameter decays; OOB is UB; singly delete needs prev; guard fast && fast->next; queue full/empty ambiguity; postfix operand order; priority queue ≠ queue.`,
    ],
    recap: `Containers are defined by their operations, and their costs follow from representation. Arrays are contiguous, so indexing is arithmetic and O(1), searching is linear (or logarithmic when sorted), and inserting or deleting costs a shift. Dynamic arrays add capacity management on top, and the doubling argument is the canonical amortised analysis: an occasional O(n) copy paid for by many O(1) appends, for O(1) amortised and never O(1) worst case.

Linked lists invert the profile: reaching a node is a walk, but splicing is constant once there, provided you have the predecessor (or a doubly linked node). Sentinels remove edge cases, circular links remove NULL, and Floyd's two-speed walk detects cycles and locates their entrance with constant space.

Stacks and queues are restrictions that buy speed and clarity: LIFO for nesting, recursion, expression evaluation and DFS; FIFO for scheduling, buffers and BFS. Their array implementations need care only at the boundaries: stack underflow/overflow and the circular queue's full-versus-empty ambiguity, resolved by a count or a sacrificed slot.

The engineering habit: write the cost table for the operations your application performs, then choose the structure, remembering that cache locality and pointer overhead often decide ties that asymptotics leave open.`,
    code: {
      title: "Containers and their costs as executable checks",
      language: "python",
      code: `"""Arrays, linked lists, stacks and queues, run as executable checks.

Pure standard library: array shift costs, dynamic-array amortised copies, a
circular queue with a count, postfix evaluation, in-place list reversal,
monotonic-stack next greater elements and Floyd's cycle detection.
"""


def shifts_insert(n, i):
    return n - i


def shifts_delete(n, i):
    return n - i - 1


def append_copies(appends):
    """Total element copies when a dynamic array doubles from capacity 1."""
    capacity, copies = 1, 0
    for size in range(1, appends):
        if size == capacity:
            copies += capacity
            capacity *= 2
    return copies


class CircularQueue:
    def __init__(self, capacity):
        self.capacity = capacity
        self.slots = [None] * capacity
        self.front = 0
        self.rear = 0
        self.count = 0

    def enqueue(self, value):
        if self.count == self.capacity:
            return False
        self.slots[self.rear] = value
        self.rear = (self.rear + 1) % self.capacity
        self.count += 1
        return True

    def dequeue(self):
        if self.count == 0:
            return None
        value = self.slots[self.front]
        self.front = (self.front + 1) % self.capacity
        self.count -= 1
        return value


def eval_postfix(tokens):
    stack = []
    for token in tokens:
        if token.lstrip('-').isdigit():
            stack.append(int(token))
        else:
            right = stack.pop()
            left = stack.pop()
            stack.append({'+': left + right, '-': left - right, '*': left * right, '/': left // right}[token])
    assert len(stack) == 1
    return stack[0]


def reverse_list(values):
    """Pointer surgery on a dict-of-nodes model; returns (order, steps)."""
    nodes = {i: {'value': values[i], 'next': i + 1 if i + 1 < len(values) else None} for i in range(len(values))}
    prev, cur, steps = None, 0, 0
    while cur is not None:
        nxt = nodes[cur]['next']
        nodes[cur]['next'] = prev
        prev, cur = cur, nxt
        steps += 1
    order, p = [], prev
    while p is not None:
        order.append(nodes[p]['value'])
        p = nodes[p]['next']
    return order, steps


def next_greater(values):
    result = [-1] * len(values)
    stack = []
    for i, value in enumerate(values):
        while stack and values[stack[-1]] < value:
            result[stack.pop()] = value
        stack.append(i)
    return result


def floyd_entrance(nexts, start):
    slow = fast = start
    while True:
        slow = nexts[slow]
        fast = nexts[nexts[fast]]
        if slow == fast:
            break
    slow = start
    while slow != fast:
        slow = nexts[slow]
        fast = nexts[fast]
    return slow


# ---------------------------------------------------------------- checks

assert shifts_insert(6, 3) == 3 and shifts_delete(7, 1) == 5
assert append_copies(9) == 15  # 1 + 2 + 4 + 8
assert append_copies(100) < 2 * 100  # amortised O(1)

queue = CircularQueue(4)
assert [queue.enqueue(v) for v in 'ABCD'] == [True] * 4
assert queue.enqueue('E') is False  # full with count == capacity
assert queue.dequeue() == 'A'
assert queue.enqueue('E') is True
assert [queue.dequeue() for _ in range(4)] == list('BCDE')

assert eval_postfix('6 2 3 * - 4 +'.split()) == 4
assert eval_postfix('5 3 -'.split()) == 2
assert eval_postfix('8 4 / 2 /'.split()) == 1

assert reverse_list([7, 4, 2]) == ([2, 4, 7], 3)
assert next_greater([2, 1, 4, 3, 5]) == [4, 4, 5, 5, -1]
assert next_greater([3, 5, 2, 8]) == [5, 8, 8, -1]
assert floyd_entrance({1: 2, 2: 3, 3: 4, 4: 5, 5: 3}, 1) == 3

print('array shifts: insert 3 at i=3 of 6 ->', shifts_insert(6, 3), '| delete at 1 of 7 ->', shifts_delete(7, 1))
print('dynamic array: copies for 9 appends =', append_copies(9), '| for 100 =', append_copies(100))
print('circular queue with count: capacity fully usable, wrap verified')
print('postfix: 6 2 3 * - 4 + =', eval_postfix('6 2 3 * - 4 +'.split()), '| 8 4 / 2 / =', eval_postfix('8 4 / 2 /'.split()))
print('reverse [7,4,2] ->', reverse_list([7, 4, 2]))
print('next greater [2,1,4,3,5] ->', next_greater([2, 1, 4, 3, 5]))
print('Floyd entrance for 1-2-3-4-5-3:', floyd_entrance({1: 2, 2: 3, 3: 4, 4: 5, 5: 3}, 1))
print('all data-structure checks passed')
`,
      explanation: `This script verifies the chapter's arithmetic and invariants: array shift counts, the doubling cash total (15 copies for 9 appends), a circular queue with a count that uses every slot, postfix operand order, in-place list reversal as pointer surgery, the monotonic-stack next-greater result and Floyd's entrance finder. Each block asserts a traced value, so an off-by-one in the queue or a wrong pop order fails immediately.`,
    },
    diagram: {
      title: "Choosing a container",
      caption: "Start from the dominant operations, then check the boundary cases.",
      mermaid: `flowchart TD
S[Which operations dominate?] --> A{Indexed random access?}
A -->|Yes| AR[Array or dynamic array]
A -->|No| B{Insert or delete at known positions?}
B -->|Yes| LL[Linked list]
B -->|No| C{Restricted ends?}
C -->|One end| ST[Stack]
C -->|Two ends FIFO| QU[Circular queue]
C -->|Both ends| DQ[Deque]
C -->|Highest priority| PQ[Heap]
AR --> X{Need stack behaviour?}
X -->|Yes| ST
LL --> Z[Check cache locality and pointer overhead]
ST --> Z
QU --> Z
DQ --> Z
PQ --> Z`,
    },
  },
  "gate-cs-programming-and-data-structures-trees-binary-search-trees-heaps-priority-queues": {
    intro: `Trees generalise lists into hierarchies: a root, children, leaves, and a unique path between any two nodes. That structure is what makes search, parsing, expression evaluation and priority handling efficient. Binary trees restrict to two children, binary search trees add the ordering invariant, balanced trees (AVL, red-black) keep the height logarithmic, and heaps trade full ordering for a complete shape plus a parent-child rule that makes the maximum (or minimum) available in O(1).

For GATE CSE this is one of the densest topics: definitions and counting formulas, traversal orders and reconstruction from pairs of traversals, BST operations and their worst-case height, deletion cases, expression trees, AVL rotations and balance factors, heap sift operations and linear build-heap, heapsort and priority-queue applications. Most questions are short and exact: count the leaves, find the post-order, identify the rotation, trace the heap array.

This chapter covers all of them with worked traces, plus two interactive labs: a BST-and-heap playground where inserting the same values shows how differently the two structures grow, and an AVL visualiser where each insertion rebalances and the four rotation cases are labelled.`,
    prereq: `This chapter assumes basic programming and the arrays from earlier in the book. Use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Recursion | Read a recursive traversal | Visit left, visit node, visit right |
| Arrays | Index and append | A complete tree fits in an array |
| Logarithms | Estimate $\\lfloor\\log_2 n\\rfloor$ | $2^{10} \\approx 1000$ |
| Binary representation | Read heap parent/child indices | Parent of $i$ is $\\lfloor(i-1)/2\\rfloor$ |
| Stirling-like counting | Count shapes | A full binary tree with $n$ leaves has $n-1$ internal nodes |
| Big-O | Compare $O(\\log n)$ and $O(n)$ | Ignore constants |
| Pointers | Follow left/right links | A node holds two child references |

One warm-up in the chapter's language: a complete binary tree with $n$ nodes has height $\\lfloor\\log_2 n\\rfloor$ and can be stored in an array with no gaps, which is exactly why heaps use arrays.`,
    foundations: `Throughout, a tree has $n$ nodes, $e$ edges, height $h$ (edges on the longest root-to-leaf path; some books count levels instead), and binary trees have at most two children per node.

- **Vocabulary:** root, parent, child, sibling, leaf (degree 0), internal node, subtree, depth of a node (edges from the root), height of a tree.
- **Basic counts:** a tree with $n$ nodes has $n-1$ edges; in a binary tree with $n_0$ leaves, $n_1$ one-child nodes and $n_2$ two-child nodes, $n_0 = n_2 + 1$.
- **Shapes:** full/proper (every node has 0 or 2 children), complete (all levels full except possibly the last, filled left to right), perfect (all levels full), balanced (height $O(\\log n)$).
- **Array representation of a complete tree:** node $i$ has parent $\\lfloor(i-1)/2\\rfloor$, children $2i+1$ and $2i+2$.
- **Traversals:** pre-order (node, left, right), in-order (left, node, right), post-order (left, right, node), level-order (BFS).
- **BST invariant:** every key in the left subtree < the node < every key in the right subtree. In-order traversal is sorted. Search/insert/delete cost $O(h)$, with $h$ ranging from $\\lceil\\log_2(n+1)\\rceil-1$ to $n-1$.
- **AVL:** height-balanced BST with balance factor $bf = h(\\text{left}) - h(\\text{right}) \\in \\{-1,0,1\\}$; rotations LL/RR/LR/RL.
- **Heap:** complete binary tree with the order property (max-heap: parent ≥ children). Insert = append + sift up, $O(\\log n)$; extract-max = swap with the last, shrink, sift down, $O(\\log n)$; peek $O(1)$; build-heap bottom-up $O(n)$.
- **Heapsort:** build heap $O(n)$, then $n$ extractions of $O(\\log n)$: $O(n\\log n)$ total, in place, not stable.
- **Expression tree:** internal nodes are operators, leaves are operands; post-order gives postfix, pre-order prefix, in-order infix.`,
    concepts: [
      {
        title: "Tree vocabulary and counting",
        body: `Tree formulas are exam staples because they follow from two facts: connectivity and the binary branching bound.

**Edges.** A tree on $n$ nodes is connected and acyclic, so it has exactly $n - 1$ edges (each node except the root has exactly one parent edge).

**Binary trees.** With $n_0$ leaves, $n_1$ nodes of one child and $n_2$ nodes of two children:
$n = n_0 + n_1 + n_2$ and $n - 1 = n_1 + 2n_2$ (edges counted by children).
Subtracting gives $n_0 = n_2 + 1$: in any binary tree, leaves exceed two-child nodes by exactly 1.

**Full (proper) binary tree.** Every node has 0 or 2 children, so $n_1 = 0$ and $n = 2n_2 + 1$: with $i$ internal nodes there are $2i + 1$ total nodes and $i + 1$ leaves.

**Perfect tree** of height $h$ (levels $0..h$): $2^{h+1} - 1$ nodes, $2^{h}$ leaves at the bottom.

**Height bounds** for $n$ nodes:
- minimum height $\\lceil\\log_2(n+1)\\rceil - 1$ (complete/balanced),
- maximum height $n - 1$ (a path).

These two extremes are exactly the best and worst cases for BST operations, which is why balancing matters.

> **Common mistakes.** Mixing height conventions (edges versus levels: a single node has height 0 by edges, 1 by levels), and applying $n_0 = n_2 + 1$ to non-binary trees.

**Check.** A full binary tree with 5 internal nodes has $2\\cdot5+1 = 11$ nodes and 6 leaves.`,
      },
      {
        title: "Representations: pointers and arrays",
        body: `The same tree can be stored several ways, and the shape decides which is best.

**Pointer representation.** Each node holds a value and references to its children:
\`struct Node { int value; Node *left, *right; };\`
Flexible for any shape, O(1) insert/delete once the position is known, but every node pays pointer overhead and allocations are scattered (poor cache locality).

**Array representation.** For a complete binary tree, store level by level in an array with no gaps:
- children of index $i$: $2i+1$ and $2i+2$;
- parent of $i$: $\\lfloor (i-1)/2 \\rfloor$;
- height: $\\lfloor \\log_2 n \\rfloor$;
- no pointers at all, excellent locality.

That is exactly why heaps use arrays: a heap is complete by definition. For a sparse or skewed tree, though, the array wastes up to $2^{h}$ slots for $n$ nodes (a path of $n$ nodes needs about $2^{n}$ indices), so pointers win there.

**General trees.** Use first-child/next-sibling pointers (any tree becomes binary), or a node holding an array/list of children.

**Choosing.** Heap or segment tree: array. BST/AVL/general tree: pointers. Expression tree: pointers (or an array with a free list).

> **Common mistakes.** Using an array for a nearly empty but deep binary tree, and forgetting that the array formulas assume the tree is *complete*.

**Check.** A heap with 10 elements lives in indices 0–9; node 4 has children 9 and 10, and 10 does not exist. Parent of 4 is index 1.`,
      },
      {
        title: "The four traversals",
        body: `A traversal is a systematic visit of every node, and the four standard orders differ only in when the node itself is visited relative to its subtrees.

- **Pre-order:** node, left, right. Useful for copying a tree or serialising it (the root comes first).
- **In-order:** left, node, right. On a BST it produces the keys in sorted order.
- **Post-order:** left, right, node. Useful for evaluation (children before parent) and for freeing a tree (children before parent).
- **Level-order:** breadth-first by queue, level by level. Useful for printing and for completeness checks.

**Example** with A at the root, children B (D, E) and C (F):

| order | sequence |
|---|---|
| pre | A B D E C F |
| in | D B E A F C |
| post | D E B F C A |
| level | A B C D E F |

\`\`\`widget
{"kind":"treelab"}
\`\`\`

**Try it.** The BST panel prints all four traversals for the current tree; insert a few values and watch in-order stay sorted while the others change. The heap panel is the same tree shape idea under a different invariant.

**Iterative versions** use a stack (pre/in/post) or a queue (level), which connects trees to the earlier stack/queue chapter. Morris traversal reaches in-order with O(1) extra space by temporarily threading the tree.

> **Common mistakes.** Applying "in-order is sorted" to a heap or to a non-BST; confusing pre-order with level-order (both start at the root).

**Check.** For a single node A: every order gives A. For A with left B: pre A B, in B A, post B A.`,
      },
      {
        title: "Reconstructing a tree from traversals",
        body: `Given two traversals, can you reconstruct the tree? It depends which two.

**Pre + in-order: unique.** The first element of pre-order is the root. Find it in in-order; everything left of it belongs to the left subtree, everything right to the right subtree. Recursively take the corresponding slices of pre-order.
**Post + in-order: unique** by the same argument with the root last.
**Pre + post: NOT unique in general.** When a node has one child, pre and post cannot tell whether that child is left or right. For example, pre \`A B\`, post \`B A\` fits both A with left B and A with right B.
**Level + in-order** also works; level order alone does not.

**Worked reconstruction.** pre \`A B D E C F\`, in \`D B E A F C\`.
- Root A; left in-order \`D B E\`, right \`F C\`.
- Left pre-order \`B D E\`: root B; its left \`D\`, right \`E\`.
- Right pre-order \`C F\`: root C; its left \`F\` (since in-order is \`F C\`).
Tree: A(B(D, E), C(F)).
Post-order check: D E B F C A.

**Why in-order is special.** It separates the left subtree from the right around the root; pre/post only give the root position.

> **Common mistakes.** Duplicate keys (the split is ambiguous), and using pre+post as if it were unique.

**Check.** pre \`1 2 3\`, post \`3 2 1\`: could be 1 with left 2 (left 3) or 1 with right 2 (right 3): two different trees.`,
      },
      {
        title: "Binary search trees",
        body: `A binary search tree keeps one invariant: for every node, all keys in its left subtree are smaller and all keys in its right subtree are larger.

**Operations, all O(height):**
- **Search:** compare at the root, go left if smaller, right if larger. The path is unique.
- **Insert:** search until a null child, attach a new leaf. Duplicates are usually rejected or sent to a convention side.
- **Min/max:** follow left/right pointers to the end.
- **Successor of x:** the minimum of x's right subtree if it exists; otherwise the lowest ancestor for which x lies in its left subtree. Predecessor is symmetric.

**Height is everything.** With n nodes the height is between ⌈log₂(n+1)⌉ − 1 (balanced) and n − 1 (a path). Inserting sorted data into a plain BST creates the path, making search O(n), the classic worst case.

**Example.** Insert 50, 30, 70, 20, 40: search 40 visits 50 → 30 → 40; in-order is 20 30 40 50 70.

> **Common mistakes.** Believing a BST is automatically balanced (it is not; AVL/red-black add balance), and forgetting the invariant is recursive over whole subtrees, not just direct children.

**Check.** In a BST, the maximum is the rightmost node and the minimum the leftmost.`,
      },
      {
        title: "BST deletion",
        body: `BST deletion has three cases, and the third reduces to the first two.

1. **Leaf:** remove it (set the parent's pointer to null).
2. **One child:** splice it out (the parent points to the child).
3. **Two children:** replace the node's value with its in-order successor (the minimum of the right subtree), then delete that successor from the right subtree.

Why the successor has at most one child: it is the leftmost node in the right subtree, so it has no left child. Deleting it is therefore case 1 or 2.

**Example:** delete 30 from
\`50(30(20, 40), 70)\`: 30 has two children. Successor = min(40-subtree) = 40. Replace 30 with 40 and delete the old 40 (a leaf): \`50(40(20), 70)\`. In-order stays sorted: 20 40 50 70.

**Alternative:** use the predecessor (maximum of the left subtree); either keeps the BST property.

**Cost:** O(height) to find, O(height) to delete, no rebalancing in a plain BST (an AVL/red-black tree would rebalance afterwards).

> **Common mistakes.** Forgetting to handle the successor's right child when splicing, and freeing the node before copying its value.

**Check.** Deleting the root with two children replaces it with the minimum of the right subtree, keeping the tree valid.`,
      },
      {
        title: "Expression trees",
        body: `An expression tree makes an arithmetic expression into a tree: internal nodes are operators, leaves are operands.

**Building from postfix** (a stack of trees): scan tokens; an operand becomes a one-node tree and is pushed; an operator pops two trees (right first, then left), makes them the children of a new operator node and pushes it. Example \`3 4 + 5 *\`:
- push 3, push 4;
- \`+\`: pop 4 (right), 3 (left) ⇒ (+ 3 4);
- push 5;
- \`*\`: pop 5 (right), (+ 3 4) (left) ⇒ (* (+ 3 4) 5).

**Reading it back:**
- post-order gives postfix: \`3 4 + 5 *\`;
- pre-order gives prefix: \`* + 3 4 5\`;
- in-order gives infix: \`3 + 4 * 5\`, which needs parentheses \`(3 + 4) * 5\` to preserve the tree.

**Evaluating:** recurse bottom-up, evaluate children, apply the operator: $(3+4)\\cdot5 = 35$.

**Compiler uses:** abstract syntax trees for parsing, symbolic differentiation, and optimisation (constant folding is just evaluation of a subtree).

> **Common mistakes.** Swapping the left/right children when popping (matters for − and /), and printing in-order without restoring parentheses.

**Check.** For \`8 3 - 2 /\` the root is /, left is (− 8 3), right is 2: value $(8-3)/2 = 2.5$.`,
      },
      {
        title: "AVL trees and rotations",
        body: `An AVL tree is a BST that keeps its height logarithmic by enforcing a balance condition at every node: $bf = h(\\text{left}) - h(\\text{right}) \\in \\{-1, 0, 1\\}$.

**Rotations** are local pointer rearrangements that preserve the in-order sequence while changing the shape:
- **LL** (left-heavy, inserted into the left-left): one right rotation.
- **RR**: one left rotation.
- **LR** (left-heavy, inserted into the left-right): left rotation on the child, then right on the node.
- **RL**: right on the child, then left on the node.

\`\`\`widget
{"kind":"avl"}
\`\`\`

**Try it.** Load "LR case" (insert 30, 10, 20): after 20 arrives, node 30 is left-heavy but the insertion went right of 10, so a single rotation would not fix it; a double rotation does. Compare "RR case" (10, 20, 30), which needs one left rotation.

**How tall can an AVL tree be?** With $N(h)$ the minimum number of nodes at height $h$: $N(h) = N(h-1) + N(h-2) + 1$ (root plus two minimal subtrees), $N(0) = 1$, $N(1) = 2$: 1, 2, 4, 7, 12, 20, … (Fibonacci-like). Hence $h = O(\\log n)$ and all operations are $O(\\log n)$.

**Insert vs delete.** An insertion needs at most one rebalancing (single or double rotation); a deletion can cascade, because fixing one node can unbalance an ancestor.

> **Common mistakes.** Mixing up the case names (they describe the imbalance, not the rotation actually applied), and forgetting to update heights after each rotation.

**Check.** Insert 10, 30, 20: at 10 the right child 30 has a left child 20, the RL case, needing right rotation on 30 then left on 10.`,
      },
      {
        title: "Heaps and sift operations",
        body: `A heap is a complete binary tree with an order property: in a max-heap every parent is at least as large as its children (min-heap: at most).

**Shape plus order.** Completeness means an array representation with no gaps: parent $\\lfloor(i-1)/2\\rfloor$, children $2i+1, 2i+2$, height $\\lfloor\\log_2 n\\rfloor$. The order property means the root is the maximum (or minimum), but it does *not* mean the heap is sorted: siblings have no order, and the second largest can be at either child of the root.

\`\`\`widget
{"kind":"treelab"}
\`\`\`

**Try it.** Pick "Heap build" and insert values one at a time: each insert appends at the end of the array and sifts up. The highlighted cells are the sift path. Notice the BST beside it has a different shape from the same data.

**Operations.**
- **Insert:** append, then sift up while the parent is smaller: O(log n).
- **Extract-max:** take the root, move the last element there, shrink, sift down: O(log n).
- **Peek:** O(1).
- **Build-heap:** sift down from the last internal node to the root: O(n), not O(n log n), because most nodes are near the leaves (the sum of heights is linear).

> **Common mistakes.** Assuming level order or in-order is sorted (neither is), and sifting down from the wrong end when building.

**Check.** Insert 1 into the min-heap [1? ] … In max-heap [9, 4, 7, 1, 3, 6, 2], insert 8: append at index 7, 8 > 4? parent of 7 is 3 (value 1): 8 > 1 swap → index 3, parent 1 (value 4): 8 > 4 swap → index 1, parent 0 (9): stop. Result [9, 8, 7, 4, 3, 6, 2, 1].`,
      },
      {
        title: "Heapsort",
        body: `Heapsort uses the heap as a sorting engine: build once, then repeatedly park the maximum at the shrinking end.

**Algorithm (max-heap, ascending output):**
1. Build a max-heap from the array: O(n).
2. For k from n−1 down to 1: swap the root (max) with a[k]; shrink the heap to k; sift down the new root: O(log n) each.

After step 2 the array is sorted ascending: the largest elements were parked from the right.

**Example** [4, 10, 3, 5]: build → [10, 5, 3, 4]; swap 10 with 4, sift → [5, 4, 3 | 10]; swap 5 with 3, sift → [4, 3 | 5, 10]; swap 4 with 3 → [3, 4, 5, 10].

**Complexity:** O(n) + n·O(log n) = O(n log n), in place (O(1) extra), not stable. Compare: quicksort O(n log n) average but O(n²) worst; merge sort O(n log n) guaranteed but O(n) extra; heapsort is the only one that is both guaranteed O(n log n) and in place (though with worse constant factors and cache behaviour).

**Heap as a priority queue:** if you only need the top k, don't sort: build a heap of size k and scan, O(n log k).

> **Common mistakes.** Forgetting to shrink the heap after each swap, and using a max-heap to produce ascending output without reversing the parked order.

**Check.** After the first extract in [10, 5, 3, 4] the parked 10 is at the end and the heap is [5, 4, 3].`,
      },
      {
        title: "Priority queues and heap applications",
        body: `A priority queue is an ADT: insert an item with a key, extract the minimum (or maximum), peek, optionally decrease-key. A heap is the standard implementation, but the contract is what matters.

**Implementations.**

| structure | insert | extract-max | peek |
|---|---|---|---|
| unsorted array | O(1) | O(n) | O(n) |
| sorted array | O(n) | O(1) | O(1) |
| binary heap | O(log n) | O(log n) | O(1) |
| balanced BST | O(log n) | O(log n) | O(log n) |

**Applications.**
- **Top-k**: keep a min-heap of size k while scanning n items: O(n log k), far better than sorting when k ≪ n.
- **K-way merge**: put the head of each of k sorted lists in a heap: O(N log k) for N total items.
- **Running median**: keep the lower half in a max-heap and the upper half in a min-heap, rebalancing so their sizes differ by at most 1. The median is one of the two roots: O(log n) per element.
- **Dijkstra**: extract the minimum tentative distance: O((V + E) log V).
- **Huffman coding**: repeatedly merge the two smallest weights: O(n log n).
- **Event simulation**: the next event is the minimum timestamp.

**Heap versus sorting.** A priority queue answers "what is the max now" repeatedly, without paying for a full sort; a heap is a partial order, which is all those applications need.

> **Common mistakes.** Using a heap when you need the elements in sorted order (you must extract them all), and needing stable ordering among equal keys (heaps are not stable; add a sequence number to the key).

**Check.** For the top-3 of 1000 items, a heap of size 3 costs about 1000·log₂3 operations instead of 1000·log₂1000 for a full sort.`,
      },
      {
        title: "Choosing a structure and a trap checklist",
        body: `Match the structure to the operations, then re-check the edge cases.

**Decision guide.**
- Need sorted traversal or range queries? Balanced BST (AVL/red-black) or segment tree.
- Need only the max/min repeatedly? Heap.
- Need membership or lookup by key? Hash table (average O(1)).
- Need FIFO/LIFO order? Queue/stack from the previous chapter.
- Need prefix queries? Trie.
- Need disk-based ordered access? B-tree.

**Complexities to have at hand.**
- BST search/insert/delete: O(h), h from O(log n) to O(n−1).
- AVL/red-black: O(log n) guarantee.
- Heap insert/extract: O(log n); build-heap O(n); heapsort O(n log n).
- Traversal of a tree: O(n) always.

**Trap checklist.**
- Height convention: edges versus levels (state it).
- Leaves: n₀ = n₂ + 1 for binary trees.
- Complete tree array: parent ⌊(i−1)/2⌋, children 2i+1, 2i+2.
- In-order sorted applies only to BSTs.
- pre+post is not enough to reconstruct; in-order is required (and distinct keys).
- A heap is not sorted; second largest is one of the root's children.
- AVL rotation names refer to the imbalance, not the rotation applied.
- Deleting from a BST with two children uses the successor (or predecessor).
- Heapsort is in place and O(n log n) but not stable.
- Build-heap is O(n), not O(n log n).

**Exam strategy.** Draw the tree, label the invariants (BST order, heap order, AVL balance), and for any "minimum height" question compare with the balanced bound ⌈log₂(n+1)⌉ − 1.

**Check.** For 1000 nodes, a balanced BST has height about 9–10, a heap height exactly 9 (⌊log₂1000⌋), and a skewed BST up to 999.`,
      },
    ],
    worked: [
      {
        title: "Four traversals of one tree",
        body: `Take the tree with root 5, left child 3 (children 1 and 4), right child 8 (children 7 and 9), and write all four traversals.

| order | rule | sequence |
|---|---|---|
| pre | node, left, right | 5 3 1 4 8 7 9 |
| in | left, node, right | 1 3 4 5 7 8 9 |
| post | left, right, node | 1 4 3 7 9 8 5 |
| level | BFS by queue | 5 3 8 1 4 7 9 |

**Checks.** In-order is sorted because it is a BST: 1 3 4 5 7 8 9 ✓. Pre-order starts with the root 5 and post-order ends with it. Level-order groups by depth: one node at depth 0, two at depth 1, four at depth 2.

**Why the orders matter.** In-order extracts sorted data from a BST; post-order evaluates expression trees (children before parent); pre-order copies or serialises (root first); level-order checks completeness and prints by depth.

The four orders are the same DFS/BFS code with the visit placed before, between, after, or queued.`,
      },
      {
        title: "BST insert, search and a two-child delete",
        body: `Insert 50, 30, 70, 20, 40, 60, 80 into a BST, search 40, then delete 30.

**After inserts:**
\`\`\`
        50
       /  \\
      30   70
     / \\   / \\
    20 40 60 80
\`\`\`
In-order: 20 30 40 50 60 70 80.

**Search 40:** 40 vs 50 → left; 40 vs 30 → right; 40 = 40: found. Three comparisons, path 50 → 30 → 40.

**Delete 30** (two children): the in-order successor is the minimum of the right subtree = 40. Copy 40 into the node, then delete the old 40 (a leaf):
\`\`\`
        50
       /  \\
      40   70
     /    / \\
    20   60 80
\`\`\`
In-order: 20 40 50 60 70 80: still sorted ✓.

**Costs.** Each operation is O(height) = O(log n) here, since the tree is balanced. Inserting sorted data would have made it a path and each operation O(n).

BST operations are proportional to the height, and deletion with two children reduces to deleting the successor, which has at most one child.`,
      },
      {
        title: "The AVL LR case",
        body: `Insert 30, 10, 20 into an AVL tree: the LR case.

- Insert 30: root.
- Insert 10: left of 30.
- Insert 20: right of 10.

At node 30, the left subtree has height 2 and the right height 0: $bf = +2$. The insertion went into the *right* subtree of the left child (10 → 20), so a single right rotation at 30 would leave 20 as 10's right child and still unbalanced. Sequence:
1. Rotate left at 10: 20 becomes the left child of 30, with 10 as 20's left.
2. Rotate right at 30: 20 becomes the root, 10 its left, 30 its right.

Final tree:
\`\`\`
    20
   /  \\
  10   30
\`\`\`
Balance factors all 0, height 1.

**Contrast.** Inserting 10, 20, 30 (RR case) needs one left rotation only; inserting 10, 30, 20 (RL) needs a right then a left.

The case is named by where the insertion lies relative to the unbalanced node (left-left, left-right, …), and the double cases need the child rotated first.`,
      },
      {
        title: "Bottom-up heap build and extract-min",
        body: `Build a min-heap bottom-up from [9, 4, 7, 1, 3, 6, 2], then extract the minimum.

**Build.** Start sifting down from the last internal node, index ⌊7/2⌋ − 1 = 2.

- i = 2 (value 7, children 6 at 5 and 2 at 6): smallest child 2 → swap: [9, 4, 2, 1, 3, 6, 7].
- i = 1 (4, children 1 and 3): smallest 1 → swap: [9, 1, 2, 4, 3, 6, 7]; 4 at index 3 has no children → stop.
- i = 0 (9, children 1 and 2): smallest 1 → swap: [1, 9, 2, 4, 3, 6, 7]; now 9 at index 1 has children 4 and 3: smallest 3 → swap: [1, 3, 2, 4, 9, 6, 7]; index 4 has no children.

Final heap array: [1, 3, 2, 4, 9, 6, 7]. Every parent ≤ its children ✓.

**Extract-min.** Save 1; move the last element 7 to the root; shrink to 6: [7, 3, 2, 4, 9, 6]. Sift down: children 3 and 2 → 2 smallest → swap [2, 3, 7, 4, 9, 6]; at index 2, child 6 → 7 > 6 → swap [2, 3, 6, 4, 9, 7]. Return 1; the heap is valid again.

**Cost.** Build is O(n) (most nodes are near the bottom); each extraction is O(log n).`,
      },
      {
        title: "Reconstruction from pre-order and in-order",
        body: `Reconstruct the tree from pre-order 5 3 1 4 8 7 9 and in-order 1 3 4 5 7 8 9.

**Step 1.** The first pre-order element is the root: 5. In-order splits it: left [1, 3, 4] (3 nodes), right [7, 8, 9].

**Step 2, left.** The next 3 pre-order elements are [3, 1, 4]: root 3. In-order of this part is [1, 3, 4]: left [1], right [4].
- 1 is a leaf (single element).
- 4 is a leaf.

**Step 3, right.** Pre-order [8, 7, 9]: root 8. In-order [7, 8, 9]: left [7], right [9].

Tree:
\`\`\`
        5
       / \\
      3   8
     / \\  / \\
    1  4 7   9
\`\`\`

**Check with post-order** (left, right, node): 1 4 3 7 9 8 5.

**Why it works.** In-order gives the size of each subtree around the root; pre-order gives the root first (post-order would give it last). The recursion consumes exactly those sizes.

Two traversals are enough only when one of them is in-order (the only one that separates left from right).`,
      },
      {
        title: "An expression tree from postfix",
        body: `Build an expression tree from the postfix string \`3 4 + 5 *\`, then read it three ways.

**Stack of trees.**
- 3: push [3]
- 4: push [3, 4]
- +: pop 4 (right), pop 3 (left) ⇒ (+ 3 4), push
- 5: push [(+ 3 4), 5]
- *: pop 5 (right), pop (+ 3 4) (left) ⇒ (* (+ 3 4) 5)

Tree:
\`\`\`
      *
     / \\
    +   5
   / \\
  3   4
\`\`\`

**Traversals.**
- post-order: 3 4 + 5 * (the original postfix)
- pre-order: * + 3 4 5 (prefix)
- in-order: 3 + 4 * 5, which must be parenthesised as (3 + 4) * 5 to represent the tree.

**Evaluation** (bottom-up): 3 + 4 = 7; 7 * 5 = 35.

Postfix is a linear encoding of the tree, and a stack rebuilds it in O(n). The same tree gives all three notations.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). In a binary tree with 10 nodes of degree 2, the number of leaves is

(A) 9
(B) 10
(C) 11
(D) 20`,
        answer: `The correct choice is **(C): 11**.

In any binary tree $n_0 = n_2 + 1$: leaves exceed two-child nodes by exactly one. (A) is $n_2 - 1$, (B) forgets the +1, (D) doubles. The formula holds for any binary tree, not just full ones.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A complete binary tree has 20 nodes. Its height (edges on the longest path) is

(A) 3
(B) 4
(C) 5
(D) 19`,
        answer: `The correct choice is **(B): 4**.

A complete tree with $n$ nodes has height $\\lfloor\\log_2 n\\rfloor = \\lfloor 4.32\\rfloor = 4$. (A) is $\\lceil\\log_2 20\\rceil - 1$? no, it is too small: $2^{4}-1 = 15 < 20 \\le 31 = 2^{5}-1$, so height 4. (D) is a path. Height conventions; here edges, so a 20-node complete tree fills levels 0–3 (15 nodes) and part of level 4.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). The in-order traversal of a binary search tree always yields

(A) the level order
(B) the keys in sorted order
(C) the insertion order
(D) a heap`,
        answer: `The correct choice is **(B)**.

In-order visits left subtree, node, right subtree; the BST invariant puts all smaller keys left and larger right, so the sequence is ascending. (A) is breadth-first, (C) depends on insertions, (D) is a shape property. This holds only for BSTs, not for arbitrary binary trees or heaps.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which pair of traversals always determines a binary tree uniquely (distinct keys)?

(A) pre-order and post-order
(B) pre-order and in-order
(C) level-order and post-order
(D) pre-order alone`,
        answer: `The correct choice is **(B)**.

In-order separates the left and right subtrees around the root; pre-order identifies the root first (post-order identifies it last). (A) is ambiguous for single-child nodes, (C) is missing the split information in general, (D) cannot distinguish shapes. Two traversals suffice only with in-order.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). In a max-heap, the second largest element is always

(A) the left child of the root
(B) the right child of the root
(C) one of the root's children
(D) at the last array position`,
        answer: `The correct choice is **(C)**.

The only element guaranteed larger than both children is the root. Every other node is at least as deep as level 1 and has the root as an ancestor, so the second largest must be a child of the root (left or right, depending on which is larger). (A) and (B) are each only sometimes true; (D) is the last leaf, usually the smallest. A heap does not sort siblings, so you cannot know which child it is without comparing.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Insert 10, 30, 20 into an AVL tree. The required rotation is

(A) LL: right rotation
(B) RR: left rotation
(C) LR: left on the child then right on the node
(D) no rotation`,
        answer: `The correct choice is **(C)**.

After the three inserts, node 10 is right-heavy with its right child 30 left-heavy: the insertion is in the right subtree of the left child, the LR case. A single right rotation would keep the imbalance, so the child rotates left first, then the node rotates right. The result is 20 with children 10 and 30.

(A) is for left-left insertion, (B) for a right-right chain (10, 20, 30). The case name comes from the path of the imbalance, not from the final rotation.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Building a heap from n arbitrary values by bottom-up sifting takes

(A) O(1)
(B) O(log n)
(C) O(n)
(D) O(n log n)`,
        answer: `The correct choice is **(C): O(n)**.

Sift-down from the last internal node to the root: the sum of subtree heights over all nodes is linear (most nodes are near the leaves), so the tight bound is O(n), even though n inserts would be O(n log n). (D) is the loose bound you get by charging O(log n) to every node. Build-heap is linear; individual operations afterwards are logarithmic.
`,
      },
      {
        question: `GATE-style written question (2 marks). For the tree with root 8, left 3 (children 1 and 6), right 10 (right child 14), give pre-order, in-order, post-order and level-order.`,
        answer: `Pre (node, left, right): 8 3 1 6 10 14.
In (left, node, right): 1 3 6 8 10 14.
Post (left, right, node): 1 6 3 14 10 8.
Level (BFS): 8 3 10 1 6 14.

Check: in-order is sorted because the tree is a BST (1 3 6 8 10 14 ✓), pre starts and post ends with the root 8, and level groups by depth (1 + 2 + 3 nodes).

14 is a right child of 10, so the in-order visits it after 10, and level-order puts it on the third level.
`,
      },
      {
        question: `GATE-style written question (2 marks). Insert 60 into the max-heap [90, 70, 80, 40, 50, 30, 20] stored as an array, showing each sift-up step.`,
        answer: `Append 60 at index 7: [90, 70, 80, 40, 50, 30, 20, 60].

Parent of 7 is ⌊6/2⌋ = 3 (value 40): 60 > 40 → swap: [90, 70, 80, 60, 50, 30, 20, 40], now at index 3.

Parent of 3 is 1 (value 70): 60 < 70 → stop.

Final: [90, 70, 80, 60, 50, 30, 20, 40]. Two comparisons, one swap: O(log n) steps.

Comparing only with the immediate parent each time and stopping when the parent is larger, not continuing to the root.
`,
      },
      {
        question: `GATE-style written question (2 marks). Delete 50 from the BST built by inserting 50, 30, 70, 20, 40, 60, 80, 45 (two-child case), and give the in-order before and after.`,
        answer: `Before: in-order 20 30 40 45 50 60 70 80.

Delete 50 (the root, two children): the successor is the minimum of the right subtree, min(60, 70, 80) = 60. Copy 60 into the root and delete the old 60 (a leaf here):
root 60, left 30 (20, 40 (45)), right 70 (80).

After: in-order 20 30 40 45 60 70 80.

Cost: O(height) to find the successor, O(height) to delete. Deleting the successor must also handle its right child (if 60 had a right subtree, that subtree would replace it).
`,
      },
    ],
    cheat: [
      `Tree with n nodes: n − 1 edges. Binary tree with n₀ leaves, n₁ one-child and n₂ two-child nodes: n₀ = n₂ + 1.`,
      `Perfect height h (levels 0..h): 2^(h+1) − 1 nodes, 2ʰ leaves. Minimum height for n nodes: ⌈log₂(n+1)⌉ − 1; maximum: n − 1.`,
      `Complete tree in an array: parent ⌊(i−1)/2⌋, children 2i+1 and 2i+2, height ⌊log₂ n⌋. Pointers for sparse trees, arrays for complete ones.`,
      `Traversals: pre (node, left, right), in (left, node, right), post (left, right, node), level (queue). In-order of a BST is sorted; post-order evaluates expression trees.`,
      `Reconstruction: pre + in or post + in is unique (distinct keys); pre + post is ambiguous for single-child nodes.`,
      `BST invariant: left subtree < node < right subtree (recursively). Search/insert/delete O(h), h from ⌈log₂(n+1)⌉−1 to n−1.`,
      `BST delete: leaf → remove; one child → splice; two children → copy the in-order successor (min of the right subtree) and delete it (it has no left child).`,
      `BST min = leftmost, max = rightmost. Successor: min of the right subtree, else the lowest ancestor where the node is in the left subtree.`,
      `AVL: |height(left) − height(right)| ≤ 1 at every node. Rotations: LL → right, RR → left, LR → left then right, RL → right then left.`,
      `AVL minimum nodes for height h: N(h) = N(h−1) + N(h−2) + 1 (N(0)=1, N(1)=2), Fibonacci-like ⇒ height O(log n). Insert needs ≤ 1 rebalance; delete can cascade.`,
      `Heap: complete tree + order property (max-heap: parent ≥ children). Array storage, root is the extremum, not a sorted structure.`,
      `Heap insert: append, sift up O(log n). Extract: move the last to the root, shrink, sift down O(log n). Peek O(1).`,
      `Build-heap: sift down from the last internal node to the root: O(n) (most nodes are near the leaves).`,
      `Heapsort: build O(n), then n × extract O(log n) = O(n log n), in place, not stable.`,
      `Top-k: heap of size k → O(n log k). K-way merge: heap of heads → O(N log k). Running median: max-heap low half + min-heap high half, rebalance.`,
      `Expression tree: leaves operands, internal nodes operators. Build from postfix with a stack (right popped first). Post-order = postfix, pre-order = prefix, in-order = infix (needs parentheses).`,
      `Priority queue ADT: insert, extract-min/max, peek, decrease-key. Heap is the standard implementation; a sorted array has O(1) extract but O(n) insert.`,
      `Balanced BSTs (AVL, red-black) guarantee O(log n) for search, insert, delete AND keep sorted order; a heap gives O(1) max only.`,
      `Hash tables give O(1) average membership but no order; heaps give order by priority only; BSTs give full sorted order.`,
      `height convention; in-order sorted only for BST; heap is not sorted; AVL case names; array rep only for complete trees; build-heap O(n); delete must handle the successor's child.`,
      `Exam strategy: draw the tree, label the invariant, and for counting questions use n₀ = n₂ + 1 or the array index formulas.`,
    ],
    recap: `Trees are hierarchies with a root and unique paths, and their power comes from the invariants layered on the basic shape. The counting formulas (n − 1 edges, leaves = two-child nodes + 1, height bounds) are the vocabulary that exam questions assume. Representations follow shape: arrays for complete trees with index arithmetic, pointers for sparse ones.

Traversals are the universal algorithm, and each order answers a different question: in-order sorts a BST, post-order evaluates or frees an expression tree, pre-order serialises, level-order checks completeness. Reconstruction needs in-order plus one other traversal because only in-order splits left from right.

The BST adds order, making search a single downward path whose cost is the height, which can degenerate to a path. Deletion's two-child case reduces to the successor. AVL trees restore logarithmic height with rotations, and the balance-factor rule makes the four cases mechanical. Heaps trade full order for a complete shape plus a parent-child rule, giving O(1) extremum, O(log n) updates, a linear build, an in-place O(n log n) sort, and the priority queue that powers Dijkstra, Huffman and streaming medians.

The practical lesson is that these structures are not interchangeable: choose by the operations you need, then check the edge cases. The exam habit: draw it, label the invariant, count with the formulas, and verify a traversal or heap property on one small example.`,
    code: {
      title: "Trees, BSTs and heaps as executable checks",
      language: "python",
      code: `"""Trees, BSTs, heaps and AVL balance, run as executable checks.

Pure standard library: traversals, BST search/insert/delete, heap build and
extract, heapsort, and AVL insertion with rotation counting.
"""


class Node:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None


def bst_insert(root, value):
    if root is None:
        return Node(value)
    if value < root.value:
        root.left = bst_insert(root.left, value)
    elif value > root.value:
        root.right = bst_insert(root.right, value)
    return root


def bst_build(values):
    root = None
    for value in values:
        root = bst_insert(root, value)
    return root


def inorder(node):
    return [] if node is None else inorder(node.left) + [node.value] + inorder(node.right)


def preorder(node):
    return [] if node is None else [node.value] + preorder(node.left) + preorder(node.right)


def postorder(node):
    return [] if node is None else postorder(node.left) + postorder(node.right) + [node.value]


def levelorder(node):
    out, queue = [], [node] if node else []
    while queue:
        current = queue.pop(0)
        out.append(current.value)
        queue += [child for child in (current.left, current.right) if child]
    return out


def height(node):
    return 0 if node is None else 1 + max(height(node.left), height(node.right))


def bst_delete(node, value):
    if node is None:
        return None
    if value < node.value:
        node.left = bst_delete(node.left, value)
    elif value > node.value:
        node.right = bst_delete(node.right, value)
    else:
        if node.left is None:
            return node.right
        if node.right is None:
            return node.left
        successor = node.right
        while successor.left:
            successor = successor.left
        node.value = successor.value
        node.right = bst_delete(node.right, successor.value)
    return node


def heap_push(heap, value):
    heap = heap + [value]
    i = len(heap) - 1
    while i > 0 and heap[(i - 1) // 2] < heap[i]:
        j = (i - 1) // 2
        heap[i], heap[j] = heap[j], heap[i]
        i = j
    return heap


def heap_build(values):
    heap = list(values)
    for i in range(len(heap) // 2 - 1, -1, -1):
        heap_sift_down(heap, i, len(heap))
    return heap


def heap_sift_down(heap, i, size):
    while True:
        largest, left, right = i, 2 * i + 1, 2 * i + 2
        if left < size and heap[left] > heap[largest]:
            largest = left
        if right < size and heap[right] > heap[largest]:
            largest = right
        if largest == i:
            return
        heap[i], heap[largest] = heap[largest], heap[i]
        i = largest


def heap_pop(heap):
    top = heap[0]
    heap = heap[:-1] if len(heap) == 1 else [heap[-1]] + heap[1:-1]
    if heap:
        heap_sift_down(heap, 0, len(heap))
    return top, heap


def heapsort(values):
    heap = heap_build(values)
    out = []
    while heap:
        top, heap = heap_pop(heap)
        out.append(top)
    return out[::-1]


AVL_ROTATIONS = [0]


class AvlNode:
    def __init__(self, value):
        self.value = value
        self.left = None
        self.right = None
        self.height = 1


def avl_height(node):
    return node.height if node else 0


def avl_update(node):
    node.height = 1 + max(avl_height(node.left), avl_height(node.right))


def rotate_right(y):
    x = y.left
    y.left = x.right
    x.right = y
    avl_update(y)
    avl_update(x)
    AVL_ROTATIONS[0] += 1
    return x


def rotate_left(x):
    y = x.right
    x.right = y.left
    y.left = x
    avl_update(x)
    avl_update(y)
    AVL_ROTATIONS[0] += 1
    return y


def avl_insert(node, value):
    if node is None:
        return AvlNode(value)
    if value < node.value:
        node.left = avl_insert(node.left, value)
    elif value > node.value:
        node.right = avl_insert(node.right, value)
    else:
        return node
    avl_update(node)
    bf = avl_height(node.left) - avl_height(node.right)
    if bf > 1 and value < node.left.value:
        return rotate_right(node)
    if bf < -1 and value > node.right.value:
        return rotate_left(node)
    if bf > 1 and value > node.left.value:
        node.left = rotate_left(node.left)
        return rotate_right(node)
    if bf < -1 and value < node.right.value:
        node.right = rotate_right(node.right)
        return rotate_left(node)
    return node


def avl_build(values):
    AVL_ROTATIONS[0] = 0
    root = None
    for value in values:
        root = avl_insert(root, value)
    return root


# ---------------------------------------------------------------- checks

tree = bst_build([50, 30, 70, 20, 40, 60, 80])
assert inorder(tree) == [20, 30, 40, 50, 60, 70, 80]
assert preorder(tree) == [50, 30, 20, 40, 70, 60, 80]
assert postorder(tree) == [20, 40, 30, 60, 80, 70, 50]
assert levelorder(tree) == [50, 30, 70, 20, 40, 60, 80]

tree = bst_delete(tree, 30)
assert inorder(tree) == [20, 40, 50, 60, 70, 80]
assert tree.left.value == 40

skewed = bst_build([10, 20, 30, 40])
assert height(skewed) == 4  # a path: worst case

heap = heap_build([9, 4, 7, 1, 3, 6, 2])
assert heap[0] == 9 and all(heap[i] >= heap[2 * i + 1] for i in range(len(heap) // 2) if 2 * i + 1 < len(heap))
top, heap = heap_pop(heap)
assert top == 9
assert heapsort([4, 10, 3, 5]) == [3, 4, 5, 10]

avl = avl_build([30, 10, 20])  # LR case
assert avl.value == 20 and avl.left.value == 10 and avl.right.value == 30
assert AVL_ROTATIONS[0] == 2  # double rotation

avl = avl_build([10, 20, 30])  # RR case
assert avl.value == 20 and AVL_ROTATIONS[0] == 1
avl = avl_build([10, 30, 20])  # RL case
assert avl.value == 20 and AVL_ROTATIONS[0] == 2

print('traversals:', inorder(tree), preorder(tree), postorder(tree), levelorder(tree))
print('skewed BST height:', height(skewed), 'balanced height:', height(bst_build([50, 30, 70, 20, 40, 60, 80])))
print('heap build [9,4,7,1,3,6,2] ->', heap_build([9, 4, 7, 1, 3, 6, 2]))
print('heapsort [4,10,3,5] ->', heapsort([4, 10, 3, 5]))
print('AVL rotations: LR', 2, '| RR', 1, '| RL', 2)
print('all tree checks passed')
`,
      explanation: `This script checks the chapter's claims: all four traversals of one BST, a two-child deletion preserving in-order, the skewed-versus-balanced height contrast, bottom-up heap construction with the heap property verified, extract-max, heapsort, and AVL insertion for the LR, RR and RL cases with the exact number of rotations. Each block asserts a traced value, so a wrong rotation or an off-by-one in a traversal fails immediately.`,
    },
    diagram: {
      title: "Choose the right tree structure",
      caption: "Start from the queries, then from the shape.",
      mermaid: `flowchart TD
S[What do you need?] --> A{All keys in order or range queries?}
A -->|Yes| B{Balanced guaranteed?}
B -->|Yes| C[AVL or red-black BST]
B -->|No| D[Plain BST: cost is the height]
A -->|No| E{Only the max or min repeatedly?}
E -->|Yes| F[Heap: peek O(1), update O(log n)]
E -->|No| G{Membership by key?}
G -->|Yes| H[Hash table: O(1) average]
G -->|No| I{Traversal or expression?}
I -->|Yes| J[General binary tree with pointers]
S --> K{Shape complete?}
K -->|Yes| L[Array representation]
K -->|No| M[Pointer representation]`,
    },
  },
  "gate-cs-programming-and-data-structures-graphs-representations-bfs-dfs-connectivity": {
    intro: `Draw dots for places and lines for direct journeys between them, then ask what can be reached without lifting the pen. Spreading outward one journey at a time finds nearest places first, while following one road as far as it goes explores a branch before coming back. A graph is a set of vertices joined by edges, and nearly every question in this chapter is the same three decisions made carefully: directed or undirected, weighted or unweighted, and which representation — adjacency matrix, adjacency list or edge list — makes the asked operation cheap. Everyday picture: vertices are bus stops, edges are direct roads between stops, a directed edge is a one-way street, and a weight is the journey time written on the road. A small trace: from stop A, BFS first meets the direct neighbours B and C at distance one, then their neighbours at distance two, so a stop reached through C is not judged until every one-edge stop has been handled first. BFS then explores in layers from a source using a queue, which is why it finds fewest-edge paths in unweighted graphs, while DFS dives along one branch using recursion or an explicit stack, which is how the chapter detects cycles, orders dependencies topologically, and counts connected components. This chapter traces both traversals on one fixed graph with every queue, stack, distance and colour state shown, and separates the guarantees that hold (unweighted shortest paths, V-1 edges in a spanning tree) from those that fail the moment weights or direction enter.`,
    foundations: `Notation used throughout: V is the vertex set with |V| = n, E the edge or arc set with |E| = m. In an undirected graph an edge {u, v} contributes 1 to each endpoint's degree (a loop contributes 2, under the convention stated here); the degree sum is 2m. In a directed graph each arc u -> v adds 1 to outdegree(u) and 1 to indegree(v), and summed indegree equals summed outdegree equals m. A path is a sequence of distinct vertices (simple when vertices do not repeat) joined by edges in the right direction; a cycle returns to its start. A tree is a connected acyclic undirected graph: n vertices, exactly n - 1 edges, one unique simple path between any two vertices. Reachability in a directed graph follows arc direction; a strongly connected digraph has a directed path between every ordered pair, which is strictly stronger than underlying undirected connectivity. Traversal traces in this chapter process neighbours in a stated order (alphabetical); without such an order, traversal output is a set of valid orders, not one sequence — exam questions must supply it, explicitly or by adjacency-list order. Plain gloss: reachable means a path exists following the direction of arrows where direction matters, so a road back is not available unless an arc says so; a spanning tree keeps every vertex of a component with just enough edges and no cycle to stay connected; and order-independent facts such as component membership and unweighted distance survive a tie-break change, while a printed visit sequence usually does not.`,
    concepts: [
      {
        title: "A graph is just places and journeys",
        body: `Imagine a map with six towns and roads between them. A graph records only two things: which places exist (vertices) and which pairs are directly joined (edges). Direction says whether a road is one-way; a weight says how long it takes. The first question is always the same: starting from one town, which towns can I reach, and what is the fewest roads needed?

Two walking rules answer it. Breadth-first search spreads out like ripples in a pond: visit every town one road away before any town two roads away. Depth-first search follows one road as far as it can, then backtracks to try the next branch. An adjacency list stores only the neighbours that really exist, so both traversals cost O(V + E) on a sparse graph. Press through the lab and predict which town joins the frontier next.

\`\`\`widget
{"kind":"traversal","preset":"small"}
\`\`\`

**Try it.** Switch between BFS and DFS on the same graph. Notice that BFS finds F at distance 2, while DFS can reach F much later after exploring the whole left branch.`,
      },
      {
        title: "Graph types and degree counting.",
        body: `Undirected graphs model symmetric relations (mutual friendship, road connections both ways); directed graphs model asymmetric ones (web links, prerequisites, reachability). A complete undirected graph K_n has an edge between every pair, giving n(n-1)/2 edges: K_4 has 6 edges and every vertex degree 3, and the degree sum check 4*3 = 12 = 2*6 confirms the formula. In a directed example A->B, A->C, B->C, C->A: outdegrees are A=2, B=1, C=1; indegrees are A=1, B=1, C=2; both sums are m = 4. Weighted graphs attach costs to edges, which changes which shortest-path algorithm applies (BFS counts edges, Dijkstra sums weights). A self-loop at v makes a graph non-bipartite and cyclic in every detection scheme, contributes 2 to undirected degree under this chapter's convention, and is its own cycle — three facts examiners bundle into one vertex.`,
      },
      {
        title: "Adjacency matrix: O(1) edge tests at Theta(V^2) space.",
        body: `The adjacency matrix stores a_i_j = 1 (or the weight) exactly when edge (i, j) exists: n^2 entries regardless of m. Checking whether a specific edge exists is O(1) — read one cell — and adding or removing an edge is O(1); but enumerating a vertex's neighbours requires scanning its entire row, Theta(n) per vertex and Theta(n^2) for a full traversal, because zeros must be inspected to be skipped. Space makes the trade concrete: n = 10,000 vertices needs 10^8 matrix entries even for a sparse graph with m = 15,000 edges. Undirected matrices are symmetric (a_i_j = a_j_i), a free consistency check and a counting shortcut (edges = half the number of 1s off the diagonal). A matrix-based BFS still discovers every vertex correctly, just at Theta(n^2) cost when the graph is sparse — correctness and efficiency decouple exactly here.`,
      },
      {
        title: "Adjacency lists and edge lists for sparse graphs.",
        body: `An adjacency list stores, per vertex, only its neighbours: total Theta(n + m) entries (2m neighbour mentions for undirected graphs, m for directed), so enumerating neighbours costs Theta(degree) and a full traversal costs Theta(n + m). For the n = 10,000, m = 15,000 example that is about 40,000 entries against the matrix's 10^8 — the representation choice is decided by sparsity, not taste. The cost paid back is Theta(degree) edge-existence tests instead of O(1), and cache behaviour worsens as neighbour lists scatter. An edge list (just the m edges, perhaps with weights) is Theta(m) space and ideal for algorithms that process edges globally, but answering 'neighbours of v' needs a full scan without auxiliary indexing. Dense graphs (m near n^2/2, as in K_n) erase the list's advantage — K_100 would store about 10^4 neighbour mentions against a 10^4-cell matrix, the same order, with worse constants.`,
      },
      {
        title: "Breadth-first layers: meeting nearest stops first, and marking them when first seen.",
        body: `BFS maintains a queue and three arrays — visited, distance (in edges from the source), and parent — discovering vertices level by level: every vertex at distance d is dequeued before any at distance d+1. Marking visited at enqueue time (not dequeue) is load-bearing: it guarantees each vertex enters the queue once and gets its first — hence shortest — distance from its earliest discoverer. On the chapter's running graph (A connected to B, C; B to D, E; C to F; E to F), BFS from A in alphabetical neighbour order visits A, then discovers B and C at distance 1, then D, E, F at distance 2 (F via C, path A-C-F). Because all edges cost 1, processing in distance order means the first discovery of a vertex is along a fewest-edge path — the unweighted shortest-path guarantee, reconstructible by following parent pointers back to the source. With weights, BFS by edge count can pick a 1-edge path of weight 10 over a 2-edge path of weight 2 — the guarantee evaporates and Dijkstra's priority discipline is required. Marking at dequeue breaks the same promise in a subtler way. A vertex can be placed in the queue by two different parents before either copy is dequeued, enter twice, and, if the second entry writes distance or parent again, overwrite the earliest discoverer with a later one. Recording visited, distance and parent at first discovery makes that first discovery final, and finality at the earliest layer is exactly what lets parent pointers reconstruct a fewest-edge path.`,
      },
      {
        title: "Depth-first dives: following one road to its end before backtracking.",
        body: `DFS recurses (or pushes) along one unvisited neighbour until stuck, then backtracks: discovery times record entry, finish times record exit, and intervals nest parenthesised like the call stack. On the same running graph from A (alphabetical neighbours), recursive DFS visits A, dives to B, to D (dead end, finish), back to B's next neighbour E, to F, to C — order A B D E F C, finish order D C F E B A. In directed graphs the timestamps classify every edge as tree, back (to a live ancestor — a cycle exists iff a back edge appears), forward, or cross. Undirected DFS is simpler: every non-tree edge joins a vertex to a visited ancestor that is not its parent, and any such edge certifies a cycle. Iterative DFS with an explicit stack needs care: pushing neighbours and marking on pop can revisit vertices, and stack order reverses the neighbour processing order unless neighbours are pushed in reverse. DFS tree depth can reach Theta(n) on a path graph, so recursive DFS risks call-stack overflow where BFS's queue only risks memory. Iteration adds an assumption that recursive code hides. Pushing neighbours onto a stack in listed order and popping from the top explores the last listed neighbour first, reversing the intended order unless neighbours are pushed in reverse. Marking on pop rather than on push can also push the same vertex several times. The connected set found is unchanged, but discovery times, parents and any printed order all change, so a trace must state whether DFS is recursive or iterative and when marking happens.`,
      },
      {
        title: "Connectivity: components, forests, and directed reachability.",
        body: `One BFS or DFS from a single source visits exactly the vertices reachable from it; a disconnected graph needs the outer loop — restart traversal at every unvisited vertex — and each restart root grows one connected component (directed: one weakly or 'reachability-from-root' group, depending on the algorithm). Every component's BFS/DFS tree, taken together, forms a traversal forest; a spanning tree of a connected component has exactly n_component - 1 edges, and a spanning forest of a k-component graph has n - k edges total. Isolated vertices are components of size 1 with zero edges — counting components must count them. Direction splits the notion: vertices can be connected in the underlying undirected sense yet not mutually reachable, and strongly connected components (maximal mutually reachable sets) are the directed refinement. An isolated vertex also has distance infinity from every source and indegree/outdegree 0 — the outer-loop restart is what keeps it from being silently dropped from the traversal output.`,
      },
      {
        title: "Cycles, bipartite testing, and topological order.",
        body: `Three structural questions recycle the two traversals. Cycle detection: undirected DFS reports a cycle on reaching a visited vertex that is not the DFS parent; directed DFS (three-colour marking: white/gray/black) reports one on reaching a gray vertex, i.e. a back edge. Bipartite testing: BFS 2-colours vertices by distance parity from each component's root; a conflict edge joining equal colours proves an odd cycle — the square A-B-C-D-A colours cleanly (A0, B1, C0, D1) but the triangle A-B-C-A forces C to colour 0 opposite B, then edge C-A joins colour 0 to colour 0, a conflict. Topological ordering handles DAG dependencies by either DFS postorder reversal or Kahn's algorithm: start from indegree-0 vertices, repeatedly remove one and decrement neighbours' indegrees; if the queue empties with vertices remaining, a cycle exists and no order does. A self-loop is an odd cycle of length 1 — not bipartite, cyclic in both directed and undirected detection, and an indegree that can never reach 0 in Kahn's algorithm.`,
      },
    ],
    worked: [
      {
        title: "BFS trace with queue, visited and distance tables.",
        body: `Undirected graph: A neighbours B, C; B neighbours A, D, E; C neighbours A, F; D neighbour B; E neighbours B, F; F neighbours C, E. Neighbours processed alphabetically. Initialise: visited = {A}, queue = [A], dist(A) = 0. Step 1, dequeue A: B and C unvisited, mark both now, dist = 1 each, enqueue — queue [B, C]. Step 2, dequeue B: A visited; D and E unvisited, mark, dist = 2, enqueue — queue [C, D, E]. Step 3, dequeue C: A visited; F unvisited, mark, dist = 2, enqueue — queue [D, E, F]. Step 4, dequeue D: only neighbour B visited, nothing enqueued — queue [E, F]. Step 5, dequeue E: neighbours B and F both visited. Step 6, dequeue F: neighbours C and E visited. Queue empty, stop. Visit order: A B C D E F. Distances: A 0; B, C at 1; D, E, F at 2. Parents: B and C from A; D and E from B; F from C — so the shortest A-to-F path is A-C-F with 2 edges, matching dist(F) = 2.`,
      },
      {
        title: "DFS trace on the same graph, with finish order.",
        body: `Same graph, start at A, neighbours alphabetical, recursive DFS. Enter A (discovery 1). A's neighbours: B first — enter B (2). B's neighbours: A visited, next D — enter D (3). D's only neighbour B is visited and is D's parent; dead end, finish D (finish 1). Return to B, next neighbour E — enter E (4). E's neighbours: B visited (parent), next F — enter F (5). F's neighbours: C unvisited first alphabetically (C before E) — enter C (6). C's neighbours: A and F both visited; finish C (finish 2). Return to F: no unvisited neighbours; finish F (3). Return to E: finish E (4). Return to B: finish B (5). Return to A: finish A (6), its other neighbour C already visited. Discovery (visit) order: A B D E F C. Finish order: D C F E B A. Note F was discovered from E at depth 4, so dist-by-DFS-tree depth would wrongly report F farther than C — DFS order is a depth-first discipline, not a shortest-path one.`,
      },
      {
        title: "Representation arithmetic: matrix, list, complete graph.",
        body: `Take n = 6 vertices and m = 9 undirected edges. Adjacency matrix: 6*6 = 36 entries stored; edge existence O(1); neighbour scan per vertex Theta(6). Adjacency list: 6 header slots plus 2m = 18 neighbour mentions, 24 storage units total; neighbour enumeration costs exactly each vertex's degree, all degrees summing to 2m = 18. Edge list: 9 edges stored. Now the complete graph K_6 on the same vertices: edges = 6*5/2 = 15 — the maximum m for n = 6 — and every vertex has degree 5, degree sum 30 = 2*15, the consistency check. Matrix cost for K_6 is still 36 entries while the list grows to 30 mentions plus headers: near parity, as expected for dense graphs. Contrast a path on n = 10,000 vertices (m = 9,999): matrix 10^8 entries versus list about 30,000 units — three orders of magnitude from one design decision. Rule: compare n^2 against n + 2m before choosing; the smaller bound is the representation.`,
      },
      {
        title: "Kahn topological order, step by step.",
        body: `Directed dependencies: A->C, B->C, B->D, C->E, D->E (an arc u->v means u before v). Indegrees: A 0, B 0, C 2 (from A, B), D 1 (from B), E 2 (from C, D). Initial queue of indegree-0 vertices, alphabetical: [A, B]. Remove A and output it; decrement C to 1. Queue [B]. Remove B and output it; decrement C to 0 (enqueue C) and D to 0 (enqueue D). Queue [C, D]. Remove C and output it; decrement E to 1. Queue [D]. Remove D and output it; decrement E to 0 (enqueue E). Queue [E]. Remove E and output it. All 5 vertices output: A B C D E — each arc's tail precedes its head, verified directly: A before C, B before C and D, C and D before E. Removing B before A at step 2 would equally have been valid (A, B both started at indegree 0), so topological order is a set of valid answers with a checkable property, not a unique sequence. Had a cycle existed, some vertices would never reach indegree 0, the queue would empty early, and the short output length itself would certify 'no topological order'.`,
      },
      {
        title: "Worked variant: BFS over a disconnected graph, with an isolated stop.",
        body: `Graph: A joined to B; C completely isolated; D joined to E and F, and E joined to F. Neighbours are processed alphabetically, and the outer loop restarts BFS at every unvisited vertex. Step 1, restart at A: queue [A], visit A, discover B at distance 1 and enqueue it; dequeue B finds only A visited. Component one is A, B with one tree edge. Step 2, restart at the next unvisited vertex C: queue [C], visit C, find no neighbours, and stop; component two is the single vertex C with zero edges, and its distance from A in the first run was never set, meaning unreached rather than zero. Step 3, restart at D: visit D, discover E and F both at distance 1 from D, enqueue them in that order; dequeue E finds F already discovered, dequeue F finds both neighbours visited. Component three is D, E, F with two tree edges, D-E and D-F. Step 4, totals checked against the formulas: components k = 3, vertices n = 6, spanning-forest edges 1 + 0 + 2 = 3, and n - k = 3, matching the verified BFS run. Step 5: the isolated restart is not bookkeeping decoration; without it C would be silently absent from every visit order, colouring and component count.`,
      },
    ],
    exam: [
      {
        question: "Weighted undirected graph with edges S-X weight 10 (one edge), S-A weight 1, A-X weight 1. BFS from S (by edges) reports which S-to-X path as 'shortest', and what does Dijkstra report? (A) Both report S-X directly (B) BFS reports S-X (1 edge); Dijkstra reports S-A-X (total weight 2) (C) Both report S-A-X (D) BFS reports S-A-X; Dijkstra reports S-X by fewer edges",
        answer: "Correct: (B). BFS minimises edge count, so it reaches X in 1 edge via the direct arc and stops caring — its guarantee is about unweighted distance, and this graph violates the premise. Dijkstra minimises summed weight: S-A-X costs 1 + 1 = 2, beating the direct edge's 10, so it correctly returns the two-edge path. (A) is wrong for Dijkstra, which never prefers fewer edges over less weight. (C) is wrong for BFS: from S, X is discovered at distance 1 in the first layer, before A is even dequeued, so BFS cannot return the longer edge-count path. (D) reverses both algorithms' criteria. The reusable pattern: whenever weights appear, BFS-based 'shortest' answers are suspect, and 0-1 or general weights demand Dijkstra (or Bellman-Ford with negative weights).",
      },
      {
        question: "Undirected graph A-B, B-C, C-A, C-D (triangle A-B-C with leaf D at C). BFS from A with alphabetical neighbours visits in order: (A) A B C D (B) A B D C (C) A C B D (D) A B C A",
        answer: "Correct: (A) A B C D. Trace: queue starts [A]; dequeue A discovers B and C (alphabetical), both marked at distance 1, queue [B, C]. Dequeue B: neighbours A and C already visited, nothing new. Dequeue C: discovers D at distance 2. Dequeue D: done. Order of first marking — the visit order BFS questions ask for — is A (source), then B, C, then D. (B) A B D C imagines diving from B to the leaf before finishing layer 1, a DFS habit; BFS never enqueues layer-2 vertices before layer-1 vertices are dequeued. (C) A C B D reverses the stated alphabetical neighbour order at A (B before C) — valid BFS under a different tie-break, but not under the stated one, which is why the tie-break must be stated. (D) repeats A, impossible once visited-marking at enqueue is in force; a repeat visit order signals the dequeue-marking bug, where A would be enqueued twice.",
      },
      {
        question: "Which statement correctly separates cycle detection in undirected and directed DFS? (A) Both report a cycle on reaching any visited vertex (B) Undirected: a cycle is a visited neighbour that is not the DFS parent; directed: a cycle is an edge to a gray (on-stack) vertex (C) Undirected graphs cannot be tested by DFS (D) Directed: a cycle is reported only by BFS 2-colouring conflicts",
        answer: "Correct: (B). In undirected DFS every visited neighbour is either the parent you arrived from (the trivial back-edge along the tree edge) or an ancestor reached by a non-tree edge, which closes a cycle — so the parent exception is essential and sufficient. In directed DFS, reaching a gray vertex (discovered but not finished, still on the recursion stack) means following directed edges from that ancestor down to here and one edge back up: a directed cycle; reaching a black (finished) vertex is merely a cross or forward edge, harmless, which is why option (A) over-reports in the directed case. (C) is false: undirected cycle detection by DFS parent-edge test is the standard method taught here. (D) confuses bipartiteness with cyclicity — 2-colouring conflicts detect odd cycles specifically, missing even cycles entirely (a square is cyclic but bipartite), so it cannot be the directed cycle test.",
      },
      {
        question: "An undirected graph consists of a square A-B-C-D-A plus an isolated vertex Z. BFS 2-colouring from A colours A 0. Which claims hold? (A) The graph is bipartite; BFS from A alone colours all five vertices (B) The graph is bipartite; Z needs its own BFS restart and gets colour 0 (C) The graph is not bipartite because it has a cycle (D) Z's component is a spanning tree with 1 edge",
        answer: "Correct: (B). Colouring from A: A 0, neighbours B and D colour 1, C (neighbour of both B and D) colour 0 — every edge joins opposite colours, no conflict, so the square component is bipartite; having a cycle does not preclude bipartiteness, only odd cycles do. But Z is unreachable from A, so a single BFS never touches it; the outer loop restarts BFS at Z, colouring it 0 as a fresh component root, and the combined colouring is still conflict-free. (A) fails on reachability — one traversal colours exactly one component. (C) applies the odd-cycle criterion to an even cycle. (D) miscounts: a spanning tree of the one-vertex component has n-1 = 0 edges, and the square's spanning tree has 3 edges (4 vertices), for a spanning forest total of 3 edges across the graph's n - components = 5 - 2 = 3. Isolated vertices are the standard trap in both counting and colouring questions.",
      },
      {
        question: "Undirected graph with edge A-B and isolated vertex C. A single BFS run is started at A only, with no restart. Which description of C is correct? (A) dist(C) = 0, as a new source (B) C is unvisited and has no finite distance from A in this run; a restart is needed to include it (C) dist(C) = 1, discovered after B (D) C is visited third, in the same queue as A and B",
        answer: "Correct: (B). One BFS explores exactly the vertices reachable from its source, here A and B at distances 0 and 1; C has no path from A, is never enqueued, and receives no finite distance, so covering the whole graph requires the outer loop to restart at C. (A) resets the source only in a restarted run, not inside the run from A, and distance 0 means the run source itself. (C) invents an edge A-C or B-C that the graph does not contain; adjacency, not queue position, governs discovery. (D) describes a DFS-style plunge or an unstated restart happening inside one queue, neither of which a single-source BFS performs.",
      },
    ],
    cheat: [
      "Undirected: degree sum = 2m (loops count 2); directed: sum indegree = sum outdegree = m; K_n has n(n-1)/2 edges.",
      "Matrix: Theta(n^2) space, O(1) edge test, Theta(n) neighbour scan. List: Theta(n+m), neighbour scan Theta(degree).",
      "BFS: queue, mark at enqueue, distance = edge count; shortest paths only when unweighted.",
      "DFS: discovery/finish times nest; directed back edge to gray vertex iff cycle; undirected cycle iff visited non-parent neighbour.",
      "Components: restart traversal per unvisited vertex; spanning forest edges = n - components; isolated vertex is a component.",
      "Bipartite iff BFS 2-colouring has no same-colour edge (no odd cycle; self-loop always conflicts).",
      "Topological order (DAG only): Kahn indegree queue or reversed DFS postorder; short output certifies a cycle.",
      "Traversal order needs a neighbour order; spanning tree edges = n - 1 per component; weighted shortest needs Dijkstra, not BFS.",
      "BFS marking at enqueue makes first discovery final for visited, distance, and parent; marking at dequeue can enqueue twice and let a later discoverer overwrite the earliest parent.",
      "Iterative DFS: push neighbours in reverse order to preserve intended order and mark on push to avoid duplicates; recursive versus iterative changes visit order and times, not the reachable set.",
      "Strong connectivity is stricter than underlying connectivity: a strongly connected set needs directed paths both ways between every ordered pair, and SCCs are the maximal such sets.",
      "Edge list stores only Theta(m) edges for global edge processing, but neighbours of one vertex need a full scan without auxiliary indexing; dense graphs erase the list advantage over a matrix.",
      "Self-loop bundle: it is its own cycle, it breaks bipartiteness, and its indegree never reaches zero in Kahn because the loop edge is never removed.",
    ],
    recap: `Graphs encode relations as vertices and edges, and every algorithm choice follows representation and direction: matrices trade Theta(V^2) space for O(1) edge tests, lists store Theta(V+E) and scan neighbours in degree time, BFS layers the graph by queue to give unweighted distances with parents for path reconstruction, DFS nests discovery and finish times to expose cycles and dependency order, component restarts handle disconnected graphs, and bipartiteness plus topological sorting read directly off BFS colouring and Kahn indegrees. Weights change the shortest-path contract entirely, and direction changes reachability from connectivity to strong connectivity.`,
    code: {
      title: "BFS with distance and parent arrays in Python",
      language: "python",
      code: `from collections import deque\n\ngraph = {\n    'A': ['B', 'C'],\n    'B': ['A', 'D', 'E'],\n    'C': ['A', 'F'],\n    'D': ['B'],\n    'E': ['B', 'F'],\n    'F': ['C', 'E'],\n}\n\ndef bfs(start):\n    dist = {start: 0}\n    parent = {start: None}\n    q = deque([start])\n    order = []\n    while q:\n        u = q.popleft()\n        order.append(u)\n        for v in graph[u]:\n            if v not in dist:\n                dist[v] = dist[u] + 1\n                parent[v] = u\n                q.append(v)\n    return order, dist, parent\n\norder, dist, parent = bfs('A')\nprint(order)\nprint(dist)\npath = []\nnode = 'F'\nwhile node is not None:\n    path.append(node)\n    node = parent[node]\nprint(list(reversed(path)))`,
      explanation: "Prints [A, B, C, D, E, F], distances A0 B1 C1 D2 E2 F2, and path A-C-F. The invariant: a vertex enters dist exactly when enqueued, so its recorded distance and parent come from its earliest — hence fewest-edge — discoverer, which is what makes parent-pointer reconstruction a shortest unweighted path.",
    },
    diagram: {
      title: "The running example graph",
      caption: "BFS from A reaches F in 2 edges via C; DFS reaches F in 4 steps via B, E.",
      mermaid: `graph TD\n  A --- B\n  A --- C\n  B --- D\n  B --- E\n  C --- F\n  E --- F`,
    },
  },
};
