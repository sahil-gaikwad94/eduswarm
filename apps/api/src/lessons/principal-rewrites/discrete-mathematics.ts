import type { TopicLesson } from "../../topicLessons.js";

/**
 * Engineering Mathematics — Discrete Mathematics.
 * Rebuilt as a compact working toolkit: logic, proof, sets, relations,
 * groups, counting, recurrences/generating functions, and graphs.
 */
export const discreteMathematicsRewrite: Record<string, TopicLesson> = {
  "gate-cs-engineering-mathematics-discrete-mathematics-logic-relations-graphs-counting": {
    intro: `Discrete mathematics studies objects that can be counted and listed: truth values, sets, pairs, functions, permutations, sequences, and networks. Calculus describes smooth change; discrete mathematics describes structure. A program state is a value from a finite set, a dependency graph is a relation, a recursive function is a sequence defined by a recurrence, and a protocol is a state machine whose possible behaviours can be counted.

The subject works through a small set of linked questions. Logic asks when a statement is true or an argument is valid. Proof asks how to establish a universal claim from definitions, with induction handling infinitely many cases at once. Sets, relations and functions describe collections, links and mappings; equivalence relations and partial orders organise those links into classes and hierarchies. Groups capture reversible operations and symmetry. Counting and generating functions count structures systematically instead of listing them. Graph theory asks which connectivity, matching, colouring and traversal properties a network has.

GATE CSE draws a large share of its mathematics marks from these topics, and the questions reward precision more than memory. Most wrong options break exactly one definition: the converse mistaken for the implication, "for all inputs some witness" swapped with "one witness for all inputs", a closed walk called a path, a maximal element called maximum, a recurrence that fits the first three terms but not the fourth. This chapter builds each definition from a concrete example, embeds an interactive lab where the idea has a moving picture, and finishes with complete worked answers and exam-style practice.`,

    prereq: `Only school algebra and careful reading are assumed. Every symbol used later is either in the table below or defined on first use.

| Idea | What you must be able to do | Quick repair |
|---|---|---|
| Statements | Decide whether a declarative sentence is true or false | "10 is odd" has a truth value; "close the door" does not |
| Set notation | Read $x \\in A$, $A \\subseteq B$, $A = \\{1, 2, 3\\}$ | $A \\subseteq B$ means every element of $A$ belongs to $B$ |
| Divisibility | Decide whether $a$ divides $b$ and find gcd | $3 \\mid 12$; $\\gcd(12, 18) = 6$ |
| Powers and factorials | Expand $2^3 \\cdot 2^4$, $n!$, and cancel fractions | $2^7 = 128$; $5! = 120$; $0! = 1$ |
| Binomial coefficients | Evaluate $\\binom{n}{k} = \\frac{n!}{k!(n-k)!}$ | $\\binom{5}{2} = 10$; $\\binom{n}{0} = \\binom{n}{n} = 1$ |
| Sums | Read $\\sum_{i=1}^{4} i = 10$ | Add the first and last term and multiply by the count |
| Matrices over small sets | Read a relation as a grid of 0s and 1s | Entry $(i, j) = 1$ means $i$ is related to $j$ |
| Modular arithmetic | Compute $17 \\bmod 5$ and $3^{2} \\bmod 7$ | $17 = 3 \\cdot 5 + 2$, so the remainder is 2 |

**Notation used throughout.** $\\mathbb{N} = \\{0, 1, 2, \\ldots\\}$, $\\mathbb{Z}$ is the set of integers, $\\mathbb{R}$ is the set of real numbers, $|A|$ is the size of a finite set, $\\mathcal{P}(A)$ is its power set, and $A \\times B$ is the set of ordered pairs. A function written $f: A \\to B$ maps each element of $A$ to exactly one element of $B$.`,

    foundations: `Discrete mathematics is mostly definitions plus two habits: testing a definition on the smallest example, and counting every case exactly once. The summary table is the reference; each idea is developed in the sections that follow.

| Area | Core objects | Central tools | Typical exam question |
|---|---|---|---|
| Logic | propositions, predicates, quantifiers | truth tables, normal forms, resolution, quantifier negation | Is this formula a tautology? Is this argument valid? |
| Proof | universal and existential claims | direct proof, contrapositive, contradiction, induction | Prove a divisibility or recurrence statement |
| Sets and functions | sets, power sets, mappings | inclusion-exclusion, injection/surjection/bijection, pigeonhole | How many functions are injective? How many elements in a union? |
| Relations | ordered pairs, equivalence relations, partial orders | closures, equivalence classes, Hasse diagrams, lattices | Is this relation an equivalence relation? Draw the Hasse diagram |
| Groups | sets with an operation | axioms, subgroups, order of an element, Lagrange's theorem | Does this form a group? What are the possible subgroup orders? |
| Counting | arrangements, selections, distributions | product and sum rules, combinations, stars and bars, inclusion-exclusion | How many strings, functions, arrangements satisfy the constraints? |
| Sequences | recurrences, generating functions | characteristic equations, partial fractions, coefficient extraction | Solve the recurrence; find the coefficient of $x^n$ |
| Graphs | vertices, edges, paths, matchings | Euler/Hamilton criteria, Hall's theorem, colouring bounds | Does an Euler trail exist? What is the chromatic number? |

**The proof toolkit in one table.**

| Goal | Method | What you write |
|---|---|---|
| Prove $p \\to q$ | Direct | Assume $p$, derive $q$ |
| Prove $p \\to q$ | Contrapositive | Assume $\\neg q$, derive $\\neg p$ (equivalent to the original) |
| Prove $\\neg p$ | Contradiction | Assume $p$, derive a false statement |
| Prove $\\forall n \\ge 0,\\; P(n)$ | Induction | Base case $P(0)$, then assume $P(k)$ and prove $P(k+1)$ |
| Prove $\\forall n \\ge n_0,\\; P(n)$ with many earlier cases | Strong induction | Assume $P(n_0), \\dots, P(k)$ and prove $P(k+1)$ |
| Prove $\\exists x,\\; P(x)$ | Construction | Exhibit a specific $x$ and check $P(x)$ |
| Disprove $\\forall x,\\; P(x)$ | Counterexample | Exhibit one $x$ with $\\neg P(x)$ |

**A word about counting.** The sum rule applies to disjoint alternatives; the product rule applies to independent stages. Counting two ways is the most reliable check: if one method gives $N$ and another gives the same $N$, the answer is probably right. Most counting errors come from double counting objects that belong to two cases or from missing objects at the boundaries.`,

    concepts: [
      {
        title: "Logic: turning arguments into calculations",
        body: `A **proposition** is a statement with a definite truth value: true or false, never both. A **predicate** contains variables and becomes a proposition once the variables are fixed. Compound propositions are built with connectives:

| Connective | Symbol | True when |
|---|---|---|
| Not | $\\neg p$ | $p$ is false |
| And | $p \\land q$ | both are true |
| Or (inclusive) | $p \\lor q$ | at least one is true |
| Exclusive or | $p \\oplus q$ | exactly one is true |
| Implies | $p \\to q$ | false only when $p$ is true and $q$ is false |
| If and only if | $p \\leftrightarrow q$ | $p$ and $q$ have the same truth value |

The conditional is the one that causes most errors. Read $p \\to q$ as a promise: *if $p$ holds, then $q$ holds*. The promise is broken only when $p$ happens and $q$ does not. When $p$ is false the promise is not tested, so the implication is true by default. This is why $p \\to q \\equiv \\neg p \\lor q$.

Four related statements must be kept apart:

| Name | Form | Equivalent to $p \\to q$? |
|---|---|---|
| Original | $p \\to q$ | yes |
| Converse | $q \\to p$ | no |
| Inverse | $\\neg p \\to \\neg q$ | no |
| Contrapositive | $\\neg q \\to \\neg p$ | yes |

"The contrapositive is equivalent" is the workhorse of proofs. "The converse is equivalent" is the most common false move in reasoning questions.

\`\`\`widget
{"kind":"logic","variant":"implication"}
\`\`\`

**Try it.** Set $p$ true and $q$ false: $p \\to q$ is false and no other row breaks the promise. Then set $p$ false and $q$ true: the implication is true, while the converse $q \\to p$ is false. The columns for the contrapositive always equal the original, and the converse and inverse always equal each other.

**Normal forms.** Two standard shapes organise any formula:
- **CNF (conjunctive normal form):** an AND of clauses, where each clause is an OR of literals. Example: $(p \\lor \\neg q) \\land (q \\lor r)$.
- **DNF (disjunctive normal form):** an OR of terms, where each term is an AND of literals. Every truth table row with output 1 becomes one term.

A **minterm** is a conjunction containing every variable once; the OR of the 1-rows is the canonical DNF. A **maxterm** is a disjunction containing every variable once; the AND of the 0-rows is the canonical CNF.

**Resolution.** From clauses $(A \\lor x)$ and $(B \\lor \\neg x)$, conclude $(A \\lor B)$. The variable $x$ is resolved away. Resolution is sound and, with refutation, complete for propositional logic: to prove a formula $F$, add $\\neg F$ to the clause set and derive the empty clause (a contradiction). For example, to prove $r$ from $p \\lor q$, $\\neg p \\lor r$, $\\neg q \\lor r$:
1. Resolve $p \\lor q$ with $\\neg p \\lor r$ on $p$ → $q \\lor r$.
2. Resolve $q \\lor r$ with $\\neg q \\lor r$ on $q$ → $r \\lor r$, which is $r$.

**Validity, satisfiability, entailment.** A **tautology** is true for every assignment; a **contradiction** is false for every assignment; a **contingency** is sometimes true. A formula is **satisfiable** if at least one assignment makes it true. An argument with premises $P_1, \\dots, P_n$ and conclusion $Q$ is **valid** iff $(P_1 \\land \\cdots \\land P_n) \\to Q$ is a tautology, equivalently $P_1 \\land \\cdots \\land P_n \\land \\neg Q$ is unsatisfiable.

**Precedence.** Without parentheses: $\\neg$ binds tightest, then $\\land$, then $\\lor$, then $\\to$, then $\\leftrightarrow$. So $\\neg p \\land q$ means $(\\neg p) \\land q$, and $p \\land q \\lor r$ means $(p \\land q) \\lor r$. Parenthesise in your own work.`,
      },
      {
        title: "Quantifiers: the order of words changes the truth",
        body: `Predicates turn into propositions through quantifiers over a domain $D$:
- Universal: $\\forall x\\, P(x)$ means $P(x)$ holds for every $x \\in D$.
- Existential: $\\exists x\\, P(x)$ means at least one $x \\in D$ makes $P(x)$ true.
- Unique existential: $\\exists! x\\, P(x)$ means exactly one $x$ works.

Always state the domain. The domain is assumed non-empty in this chapter unless a question says otherwise, which matters for the implication between $\\forall$ and $\\exists$: with a non-empty domain, $\\forall x\\, P(x)$ implies $\\exists x\\, P(x)$.

**Negation rules (swap the quantifier and negate the inside):**
$$
\\neg \\forall x\\, P(x) \\equiv \\exists x\\, \\neg P(x), \\qquad
\\neg \\exists x\\, P(x) \\equiv \\forall x\\, \\neg P(x).
$$
"All students passed" negates to "some student did not pass", not "no student passed". "There is a prime even number" negates to "every even number is not prime" (or "no even number is prime").

\`\`\`widget
{"kind":"quantifiers"}
\`\`\`

**Try it.** Take the domain to be a tiny set of two values. Flip between $\\forall x \\exists y\\, R(x,y)$ and $\\exists y \\forall x\\, R(x,y)$ and watch which one holds. In the first, the helper $y$ may depend on $x$; in the second, one fixed $y$ must work for every $x$. The widget highlights this dependence, which is the difference between "every student has a tutor" and "one tutor teaches every student".

**Nested quantifiers as a game.** Read the quantifier string left to right. Each $\\forall$ lets an adversary choose a value; each $\\exists$ lets you respond using the choices already made. A statement is true when you have a winning response for every adversarial play.

- $\\forall x \\exists y\\, (x + y = 0)$ over the integers is true: respond to each $x$ with $y = -x$.
- $\\exists y \\forall x\\, (x + y = 0)$ is false: no single $y$ works for both $x = 0$ and $x = 1$.
- $\\forall x \\forall y\\, (x \\cdot y = 0)$ is false: take $x = y = 1$.

**Common forms to translate carefully.**

| English | Formula |
|---|---|
| Every A is a B | $\\forall x\\, (A(x) \\to B(x))$ |
| Some A is a B | $\\exists x\\, (A(x) \\land B(x))$ |
| No A is a B | $\\forall x\\, (A(x) \\to \\neg B(x))$, equivalently $\\neg \\exists x\\, (A(x) \\land B(x))$ |
| A only if B | $A \\to B$ |
| A is sufficient for B | $A \\to B$ |
| A is necessary for B | $B \\to A$ |

Notice that "every A is a B" uses $\\to$, not $\\land$. Writing $\\forall x\\, (A(x) \\land B(x))$ says everything in the domain is both A and B, which is much stronger. "Some A is a B" uses $\\land$, not $\\to$: using $\\to$ allows any non-A element to make it true.

**Proofs with quantifiers.** To prove $\\forall x\\, P(x)$, start with an arbitrary $x$ and derive $P(x)$ without using special properties of $x$. To refute it, give one counterexample. To prove $\\exists x\\, P(x)$, give one witness and check it. To use a universally quantified hypothesis, instantiate it with a relevant term. To use an existentially quantified hypothesis, name a witness and keep track that it is fixed, not arbitrary.`,
      },
      {
        title: "Proofs: induction, contradiction, and common holes",
        body: `A proof is a chain of logically justified steps from definitions and assumptions to the claim. The method depends on the shape of the claim.

**Direct proof.** To prove $p \\to q$, assume $p$ and derive $q$. Example: if $n$ is odd, then $n^2$ is odd. Write $n = 2k + 1$; then $n^2 = 4k^2 + 4k + 1 = 2(2k^2 + 2k) + 1$, which is odd.

**Contrapositive.** To prove $p \\to q$, prove $\\neg q \\to \\neg p$. Example: if $n^2$ is even then $n$ is even. Contrapositive: if $n$ is odd then $n^2$ is odd, already proved above. The contrapositive is logically equivalent to the original; the converse is not.

**Contradiction.** To prove $p$, assume $\\neg p$ and derive a false statement. Classic example: $\\sqrt{2}$ is irrational. Assume $\\sqrt{2} = a/b$ with integers $a, b$ and no common factor. Then $a^2 = 2b^2$, so $a^2$ is even and therefore $a$ is even. Write $a = 2c$; then $4c^2 = 2b^2$, so $b^2 = 2c^2$ and $b$ is even. Both $a$ and $b$ are even, contradicting the choice that they share no factor.

**Mathematical induction.** To prove $P(n)$ for all integers $n \\ge n_0$:
1. **Base case:** prove $P(n_0)$.
2. **Inductive step:** assume $P(k)$ for some $k \\ge n_0$ and prove $P(k+1)$.

The conclusion then covers every $n \\ge n_0$, like a row of dominoes: the first falls, and each falling one knocks the next. Induction is not circular because the step proves an implication for every $k$, not the conclusion itself.

Example: $\\sum_{i=1}^{n} i = \\frac{n(n+1)}{2}$.
- Base $n = 1$: left $= 1$, right $= \\frac{1 \\cdot 2}{2} = 1$.
- Step: assume $\\sum_{i=1}^{k} i = \\frac{k(k+1)}{2}$. Then
$$
\\sum_{i=1}^{k+1} i = \\frac{k(k+1)}{2} + (k+1) = \\frac{(k+1)(k+2)}{2}.
$$

**Strong induction.** Assume $P(n_0), P(n_0+1), \\dots, P(k)$ and prove $P(k+1)$. It is useful when the next case depends on several smaller cases, such as the Fibonacci recurrence or the division algorithm. Every strong induction can be rewritten as ordinary induction on the statement "$P$ holds for all values up to $k$".

**Induction with a lower bound.** For $n \\ge 5$, $2^n > n^2$. Base $n = 5$: $32 > 25$. If $2^k > k^2$ for $k \\ge 5$, then $2^{k+1} = 2 \\cdot 2^k > 2k^2$, and $2k^2 \\ge (k+1)^2$ because $k^2 - 2k - 1 \\ge 0$ for $k \\ge 3$. This illustrates why the base case matters: the inequality fails for small $n$.

\`\`\`widget
{"kind":"proofsort"}
\`\`\`

**Try it.** Order the proof steps in the lab. The first line states the assumption or the base case, the middle lines apply a definition or the induction hypothesis, and the last line states the conclusion. A step that assumes what you are trying to prove is not a step; it is the error called circular reasoning.

**Common proof errors.**
- **Proving the converse.** "If it rains the ground is wet" is not proved by showing wet ground when it rains; that is the original direction. Assuming the conclusion and deriving the hypothesis proves the converse.
- **Using $n = 1, 2, 3$ and generalising.** Three examples never prove a universal statement.
- **Missing the base case.** The inductive step alone can prove false statements; for example, "all horses are the same colour" fails because the base case for two horses needs a bridge.
- **Dividing by a quantity that may be zero.** Always state why a denominator is nonzero.
- **Confusing an existential with a universal.** One witness proves $\\exists$; it does not prove $\\forall$.`,
      },
      {
        title: "Sets, functions, and counting mappings",
        body: `A set is a collection of distinct objects. The standard operations are union $A \\cup B$ (in at least one), intersection $A \\cap B$ (in both), difference $A - B$ (in $A$ but not $B$), and complement $A'$ (in the universal set but not $A$). Two sets are equal when they have the same elements; order and repetition do not matter.

**Counting a union.** For two sets:
$$
|A \\cup B| = |A| + |B| - |A \\cap B|.
$$
For three sets:
$$
|A \\cup B \\cup C| = |A| + |B| + |C| - |A \\cap B| - |A \\cap C| - |B \\cap C| + |A \\cap B \\cap C|.
$$
Inclusion-exclusion generalises to any number of sets: add single sets, subtract pairwise intersections, add triple intersections, and alternate signs. It works because each element in exactly $k$ sets is counted $\\binom{k}{1} - \\binom{k}{2} + \\cdots = 1$ times in the alternating sum.

\`\`\`widget
{"kind":"venn"}
\`\`\`

**Try it.** Move the membership switches in the Venn lab and check that the counted union always equals the alternating sum. Switch an element from "in both" to "only A" and watch the intersection term change by one while the union count stays the same.

**Cartesian product and power set.** $A \\times B$ is the set of all ordered pairs $(a, b)$ with $a \\in A$ and $b \\in B$; $|A \\times B| = |A|\\,|B|$. The power set $\\mathcal{P}(A)$ is the set of all subsets of $A$. To build a subset, decide independently for each element whether it is in or out, so $|\\mathcal{P}(A)| = 2^{|A|}$. In particular, $\\emptyset \\in \\mathcal{P}(A)$ and $A \\in \\mathcal{P}(A)$ for every set $A$.

**Functions.** A function $f: A \\to B$ assigns exactly one element of $B$ to each element of $A$. Let $|A| = m$ and $|B| = n$.

| Property | Meaning | Count of functions |
|---|---|---|
| All functions | Every input has exactly one output | $n^m$ |
| Injective (one-to-one) | Different inputs always have different outputs | $n(n-1)\\cdots(n-m+1)$ for $m \\le n$; 0 for $m > n$ |
| Surjective (onto) | Every element of $B$ is hit by at least one input | Count by inclusion-exclusion over missing outputs |
| Bijective | Injective and surjective | $m!$ when $m = n$; 0 otherwise |

For $m > n$, no injective function $A \\to B$ exists: this is the **pigeonhole principle** in function form. If $m$ pigeons enter $n < m$ holes, some hole receives at least two pigeons. More generally, with $m$ items in $n$ boxes, some box receives at least $\\lceil m/n \\rceil$ items.

**Surjection count for $m \\ge n$:** the number of onto functions from an $m$-set to an $n$-set is
$$
\\sum_{k=0}^{n} (-1)^k \\binom{n}{k} (n-k)^m.
$$
The $k$-th term excludes functions that miss a chosen set of $k$ outputs. For $n = 2$ this gives $2^m - 2$, the number of strings over $\\{0,1\\}$ that use both symbols.

**Composition and inverses.** If $f: A \\to B$ and $g: B \\to C$, then $(g \\circ f)(x) = g(f(x))$. Composition of injections is injective; composition of surjections is surjective; composition of bijections is a bijection. A function $f: A \\to B$ has an inverse $f^{-1}: B \\to A$ iff it is bijective. If $f$ is injective but not surjective, it is invertible onto its image, not onto all of $B$.

**A useful counting pattern.** "How many functions $f: A \\to B$ have $f(1) = b_0$?" Fix the value of one input, leaving $m - 1$ free inputs, so the count is $n^{m-1}$. "How many are injective with $f(1) = b_0$?" Choose distinct outputs for the remaining $m - 1$ inputs from the $n - 1$ unused outputs: $(n-1)(n-2)\\cdots$. Fixing one value early often turns a hard count into a smaller independent choice.`,
      },
      {
        title: "Relations: equivalence classes and partial orders",
        body: `A relation from $A$ to $B$ is a subset of $A \\times B$. When $A = B$, a binary relation $R$ on $A$ can have four key properties:

| Property | Meaning | Quick test on a small set |
|---|---|---|
| Reflexive | For every $x$, $(x, x) \\in R$ | Every diagonal cell is 1 |
| Symmetric | $(x, y) \\in R$ implies $(y, x) \\in R$ | The matrix is symmetric across the diagonal |
| Antisymmetric | $(x, y) \\in R$ and $(y, x) \\in R$ imply $x = y$ | No off-diagonal pair has both directions |
| Transitive | $(x, y) \\in R$ and $(y, z) \\in R$ imply $(x, z) \\in R$ | Every path of length 2 is closed by an edge |

**Closures.** The reflexive closure adds all $(x, x)$. The symmetric closure adds every missing reverse pair. The transitive closure adds every pair connected by a directed path; it is computed by repeated squaring of the Boolean adjacency matrix (Warshall's algorithm) or by a graph traversal from each vertex.

\`\`\`widget
{"kind":"relation"}
\`\`\`

**Try it.** Select an equivalence relation and watch the set split into disjoint classes: every element belongs to exactly one class, and two elements share a class exactly when they are related. Then switch to a partial order and inspect the direction arrows. Reflexivity is visible on the diagonal, symmetry as paired arrows, transitivity as completed triangles.

**Equivalence relations.** A relation that is reflexive, symmetric and transitive is an **equivalence relation**. It partitions the set into disjoint **equivalence classes** $[x] = \\{y : y \\sim x\\}$. Conversely, every partition gives an equivalence relation by declaring two elements related when they lie in the same block. Two equivalence classes are either identical or disjoint; there are no overlaps.

Examples:
- Congruence modulo $m$: $x \\sim y$ iff $x \\equiv y \\pmod{m}$. Classes are residue classes $0, 1, \\dots, m-1$.
- "Same length" on strings of fixed alphabet.
- "Same remainder" on integer division.
- On functions: $f \\sim g$ iff $f(0) = g(0)$; classes are indexed by the shared value at 0.

**Partial orders.** A relation that is reflexive, antisymmetric and transitive is a **partial order**; the pair $(A, \\preceq)$ is a **poset**. Write $x \\prec y$ when $x \\preceq y$ and $x \\ne y$.

Examples: divisibility on positive integers; set inclusion on a power set; componentwise comparison on integer vectors; $\\le$ on numbers.

Vocabulary in a poset:
- **Minimal** element: no other element is strictly smaller. **Maximal**: no other element is strictly larger. A poset can have several of each.
- **Least** element: smaller than or equal to every element; **greatest**: larger than or equal to every element. Least/greatest, when they exist, are unique.
- **Comparable** pair: $x \\preceq y$ or $y \\preceq x$. An **antichain** has no comparable pairs.
- **Chain**: a totally ordered subset.

**Hasse diagram.** Draw the cover relations: $x$ is covered by $y$ when $x \\prec y$ and no element lies strictly between them. Place smaller elements lower; do not draw self-loops or transitive edges. Reading upward gives the order. For the divisibility poset on divisors of 12, the cover relations are 1–2, 1–3, 2–4, 2–6, 3–6, 4–12, 6–12.

**Lattices.** A poset is a **lattice** when every pair of elements has a least upper bound (join, $\\sqcup$) and a greatest lower bound (meet, $\\sqcap$). The power set under inclusion is a lattice: join is union, meet is intersection. The divisors of 12 under divisibility form a lattice: join is lcm, meet is gcd. The diamond $\\{1, 2, 3, 6\\}$ under divisibility has 1 as bottom, 6 as top, with 2 and 3 incomparable; it is a lattice but not a chain. A lattice that is distributive and complemented is a **Boolean algebra**; the power set lattice is the standard example.

**Typical exam traps.** "Maximal" does not mean "greatest": a poset can have two maximal elements and no greatest element. Antisymmetric is not the opposite of symmetric: the identity relation is both. Transitivity must hold for all triples, not only for the edges explicitly drawn. A relation can be reflexive and symmetric without being transitive, as with "shares a letter with" on nonempty strings.`,
      },
      {
        title: "Groups: reversible operations and symmetry",
        body: `A **binary operation** on a set $G$ combines two elements into one: multiplication on numbers, addition modulo $n$, composition of permutations, or matrix multiplication. A **group** $(G, *)$ is a set with an operation satisfying four axioms:

1. **Closure:** for all $a, b \\in G$, $a * b \\in G$.
2. **Associativity:** $(a * b) * c = a * (b * c)$ for all $a, b, c$.
3. **Identity:** there exists $e \\in G$ with $e * a = a * e = a$ for every $a$.
4. **Inverses:** for every $a \\in G$, there exists $a^{-1} \\in G$ with $a * a^{-1} = a^{-1} * a = e$.

If the operation also commutes ($a * b = b * a$), the group is **abelian**. A **monoid** has closure, associativity and an identity, but not necessarily inverses. A **semigroup** has only closure and associativity.

\`\`\`widget
{"kind":"group"}
\`\`\`

**Try it.** In the lab, test candidate structures against the axioms. A set with an operation can fail closure (an odd integer plus another odd integer is even), fail identity, or fail inverses (the natural numbers under addition have no negative inverses). Once the axioms pass, the element table becomes a small finite group and the Cayley table shows the symmetry of the structure.

**Examples.**
- $(\\mathbb{Z}, +)$ is an infinite abelian group with identity 0 and inverse $-a$.
- $(\\mathbb{Z}_n, +)$ with addition modulo $n$ is a finite abelian group of order $n$.
- The units of $\\mathbb{Z}_p$ for prime $p$, under multiplication modulo $p$, form a group of order $p - 1$.
- The symmetries of an equilateral triangle form the dihedral group $D_3$ of order 6; it is not abelian because rotating then reflecting differs from reflecting then rotating.
- The invertible $n \\times n$ real matrices under multiplication form $GL(n, \\mathbb{R})$; the determinant of a product is the product of determinants, which makes inverses and non-commutativity easy to see.

**Order and subgroups.** The **order** of a group $|G|$ is its number of elements. The **order of an element** $g$ is the smallest positive $k$ with $g^k = e$. A **subgroup** $H \\subseteq G$ is a subset that is itself a group under the same operation (equivalently, nonempty and closed under $a b^{-1}$).

**Lagrange's theorem.** If $H$ is a subgroup of a finite group $G$, then $|H|$ divides $|G|$. The cosets $gH$ partition $G$ into blocks of size $|H|$. Consequences:

- The order of any element divides $|G|$ (the subgroup generated by $g$ has order $\\operatorname{ord}(g)$).
- In a group of order $p$ with $p$ prime, the only subgroup orders are 1 and $p$. Any non-identity element generates the whole group, so every group of prime order is cyclic.
- The converse is false: in a group of order 12 there may be no subgroup of order 6 (for example, the alternating group $A_4$ has none), so Lagrange's theorem is a necessary condition only. Do not claim "subgroup of every divisor order" without checking.

**Cyclic groups.** A group generated by a single element $g$ is cyclic, written $\\langle g \\rangle = \\{e, g, g^2, \\dots, g^{k-1}\\}$ where $k$ is the order of $g$. The group $(\\mathbb{Z}_n, +)$ is cyclic generated by 1. In a cyclic group of order $n$, elements of order $d$ exist iff $d \\mid n$, and the number of generators (elements of order $n$) is $\\varphi(n)$, Euler's totient. For example, $\\mathbb{Z}_8$ has elements of order 1, 2, 4 and 8, and $\\varphi(2) = 1$ element of order 2 (namely 4).

**Worked check of an element's order.** In the units mod 7 under multiplication, take 3: $3^1 = 3$, $3^2 = 2$, $3^3 = 6$, $3^4 = 4$, $3^5 = 5$, $3^6 = 1$. The order is 6, matching $|\\mathbb{Z}_7^*| = 6$, so 3 is a generator. Take 2: $2^1 = 2$, $2^2 = 4$, $2^3 = 1$, so its order is 3, which divides 6.`,
      },
      {
        title: "Counting: arrangements, distributions, and inclusion-exclusion",
        body: `Counting rests on two rules. The **product rule**: if a procedure has $n_1$ choices at stage 1, then $n_2$ choices at stage 2 for every outcome, ..., the total is $n_1 n_2 \\cdots n_k$. The **sum rule**: if a task can be done in one of several mutually exclusive ways, add the counts. Most mistakes come from using the product rule on stages that are not independent or the sum rule on cases that overlap.

**Order matters or not?** The first decision in any arrangement problem is whether swapping two selected items produces a different outcome.

| Selection | Order matters | Order does not matter |
|---|---|---|
| With repetition | $n^r$ | $\\binom{n + r - 1}{r}$ (stars and bars) |
| Without repetition | $P(n, r) = \\frac{n!}{(n-r)!}$ | $\\binom{n}{r} = \\frac{n!}{r!(n-r)!}$ |

**Why combinations divide by $r!$.** Each unordered set of $r$ chosen items appears in $r!$ different orders among the permutations. Dividing removes exactly that overcount.

\`\`\`widget
{"kind":"counting","n":4,"r":2,"ordered":true,"repeat":false}
\`\`\`

**Try it.** Start with $n = 4$, $r = 2$, ordered, no repetition: 12 outcomes. Switch ordered off: 6 outcomes, because each pair appears twice in the ordered list. Turn repetition on with order on: $4^2 = 16$ outcomes. Turn repetition on and order off: $\\binom{4 + 2 - 1}{2} = 10$ multisets, like choosing 2 scoops from 4 flavours where double scoops are allowed.

**Stars and bars.** The number of nonnegative integer solutions to
$$
x_1 + x_2 + \\cdots + x_k = n
$$
is $\\binom{n + k - 1}{k - 1}$. Picture $n$ stars in a row and $k - 1$ bars separating them into $k$ boxes; the number of arrangements is the binomial coefficient. If each variable must be at least 1, subtract 1 from each first: $y_i = x_i - 1$ leaves a sum of $n - k$, giving $\\binom{n - 1}{k - 1}$. If each is at least $t_i$, shift each by $t_i$ first.

\`\`\`widget
{"kind":"starsbars"}
\`\`\`

**Try it.** Count the ways to distribute $n$ identical items among $k$ distinct boxes, with and without a minimum per box. The lab shows the bars moving between boxes; two distributions are different exactly when their bar positions differ.

**Inclusion-exclusion.** To count elements with at least one of several properties, alternate sums of intersections:
$$
|A_1 \\cup \\cdots \\cup A_m| = \\sum_i |A_i| - \\sum_{i<j} |A_i \\cap A_j| + \\sum_{i<j<k} |A_i \\cap A_j \\cap A_k| - \\cdots
$$
For divisibility on $\\{1, \\dots, N\\}$, $|A_d| = \\lfloor N/d \\rfloor$ and intersections correspond to $\\operatorname{lcm}$.

**Arrangements with restrictions.**
- **Together:** treat a block as one item, arrange the blocks, then arrange inside the block. Two named people together among 5 in a row: $4! \\cdot 2! = 48$.
- **Apart:** arrange the unrestricted items first, then place separated items into the gaps. No two of 3 named people adjacent among 5: arrange the other 2 ($2!$), leaving 3 gaps (before, between, after); choose 3 gaps and order the 3 people: $2! \\cdot 3! = 12$. Alternatively use inclusion-exclusion on "together".
- **Repeated letters:** divide by the factorial of each repeat count. BALLOON has 7 letters with L twice and O twice: $7!/(2!2!) = 1260$.
- **Circular arrangements:** fix one person to break rotational symmetry, then arrange the rest: $(n-1)!$. If mirror images are also identified (a garland), divide by 2 for $n \\ge 3$.

**Useful counts to recognise.** Number of subsets of an $n$-set $= 2^n$. Number of subsets of size $k$ $= \\binom{n}{k}$. Number of strings of length $n$ over an alphabet of size $q$ $= q^n$. Number of derangements (permutations with no fixed point) $D_n = n! \\sum_{k=0}^{n} (-1)^k/k!$, with $D_1 = 0$, $D_2 = 1$, $D_3 = 2$, $D_4 = 9$, $D_5 = 44$. Number of ways to partition $n$ labelled items into $k$ nonempty unordered blocks is the Stirling number of the second kind $S(n, k)$; the total number of partitions is the Bell number $B_n = \\sum_k S(n, k)$.`,
      },
      {
        title: "Recurrences and generating functions",
        body: `A recurrence defines a sequence by earlier terms. Examples include $a_n = 2a_{n-1} + 1$ (with $a_0 = 0$) and the Fibonacci recurrence $F_n = F_{n-1} + F_{n-2}$. Solving a recurrence means finding a closed form so that $a_{100}$ or $a_n$ can be read directly.

**Linear homogeneous recurrences with constant coefficients.** For
$$
a_n = c_1 a_{n-1} + \\cdots + c_k a_{n-k},
$$
assume $a_n = r^n$. Substitution gives the **characteristic equation** $r^k - c_1 r^{k-1} - \\cdots - c_k = 0$.

- **Distinct roots** $r_1, \\dots, r_k$: general solution $a_n = A_1 r_1^n + \\cdots + A_k r_k^n$.
- **Repeated root** $r$ with multiplicity $m$: terms $(A_0 + A_1 n + \\cdots + A_{m-1} n^{m-1}) r^n$.
- Constants $A_i$ are fixed by the initial conditions.

**Nonhomogeneous recurrences.** For
$$
a_n = c_1 a_{n-1} + \\cdots + c_k a_{n-k} + f(n),
$$
the general solution is $a_n^{(h)} + a_n^{(p)}$, a homogeneous solution plus one particular solution. A trial for $a_n^{(p)}$ follows the shape of $f(n)$: constant, polynomial of the same degree, $A \\cdot b^n$, or $A n^s b^n$ if $b$ is a root of multiplicity $s$ of the characteristic equation. The last adjustment is called the **resonance** case: if the forcing matches a homogeneous mode, multiply the trial by $n$ until it is no longer a homogeneous solution.

\`\`\`widget
{"kind":"recurrence"}
\`\`\`

**Try it.** Use the recurrence lab to step through its terms and compare the predicted closed form with the actual sequence. A closed form is correct only when it matches every initial condition and satisfies the recurrence for every $n$. One quick check: substitute $n = 0, 1, 2$ before trusting the algebra.

**Generating functions.** The generating function of a sequence $a_0, a_1, \\ldots$ is the formal power series
$$
A(x) = \\sum_{n \\ge 0} a_n x^n.
$$
It turns sequence operations into algebra:

| Operation on sequences | Operation on generating functions |
|---|---|
| $c_n = a_n + b_n$ | $C(x) = A(x) + B(x)$ |
| $c_n = \\sum_{k=0}^{n} a_k b_{n-k}$ (convolution) | $C(x) = A(x)B(x)$ |
| $c_n = a_{n-1}$ (shift) | $C(x) = xA(x)$ |
| $c_n = n a_n$ | $C(x) = x A'(x)$ |
| $c_n = a_n - a_{n-1}$ | $C(x) = (1 - x)A(x)$ |

The standard building blocks come from the geometric series:
$$
\\frac{1}{1 - x} = \\sum_{n \\ge 0} x^n, \\qquad
\\frac{1}{1 - ax} = \\sum_{n \\ge 0} a^n x^n, \\qquad
\\frac{1}{(1 - x)^2} = \\sum_{n \\ge 0} (n+1)x^n.
$$

**Coefficient extraction.** Expand or use partial fractions. For $A(x) = \\frac{1}{1 - 3x + 2x^2} = \\frac{1}{(1-x)(1-2x)} = \\frac{A}{1-x} + \\frac{B}{1-2x}$: $1 = A(1-2x) + B(1-x)$, so $A + B = 1$ and $-2A - B = 0$, giving $A = -1$, $B = 2$. Hence $a_n = 2 \\cdot 2^n - 1 = 2^{n+1} - 1$.

\`\`\`widget
{"kind":"generating"}
\`\`\`

**Try it.** In the generating-function lab, multiply series and watch the coefficients combine by convolution. Then read a coefficient from a rational form. The product rule for generating functions is the reason they solve recurrences: a recurrence with constant coefficients turns into an algebraic equation for $A(x)$.

**Worked derivation.** For $a_n = 2a_{n-1} + 1$ with $a_0 = 0$, multiply by $x^n$ and sum over $n \\ge 1$:
$$
A(x) = 2x A(x) + \\frac{x}{1 - x}
\\;\\Longrightarrow\\;
A(x) = \\frac{x}{(1-x)(1-2x)}.
$$
Partial fractions: $\\frac{x}{(1-x)(1-2x)} = \\frac{-1}{1-x} + \\frac{1}{1-2x}$, so $a_n = 2^n - 1$, which matches the first terms $0, 1, 3, 7, 15$.

**Catalan numbers.** The recurrence $C_n = \\sum_{k=0}^{n-1} C_k C_{n-1-k}$ with $C_0 = 1$ has generating function $C(x) = 1 + xC(x)^2$, giving
$$
C(x) = \\frac{1 - \\sqrt{1 - 4x}}{2x}, \\qquad C_n = \\frac{1}{n+1}\\binom{2n}{n}.
$$
The first values are $1, 1, 2, 5, 14, 42, 132$. Catalan numbers count binary trees with $n$ nodes, balanced parenthesis strings of length $2n$, triangulations of a convex $(n+2)$-gon, and monotone lattice paths that stay above the diagonal. Recognising one of these forms saves all the algebra.

\`\`\`widget
{"kind":"catalan"}
\`\`\`

**Try it.** Change $n$ and check that the recurrence, the closed form, and the combinatorial object all agree. For $n = 4$: $C_4 = 14$, and there are 14 full binary trees with 4 internal nodes.`,
      },
      {
        title: "Graphs: connectivity, matching, and colouring",
        body: `A graph $G = (V, E)$ has vertices and edges. The exam focuses on four families of facts: connectivity and trees, paths that use every edge or vertex, matchings, and colourings.

**Trees and connectivity.** A connected acyclic graph on $n$ vertices has exactly $n - 1$ edges, and any two vertices are joined by a unique path. A graph with $n$ vertices is a tree iff it is connected and has $n - 1$ edges; equivalently, removing any edge disconnects it. A spanning tree of a connected graph has $n - 1$ edges. The number of labelled trees on $n$ vertices is $n^{n-2}$ (Cayley's formula), and Prüfer codes give a bijection between labelled trees and sequences of length $n - 2$ over the labels.

**Euler trails and circuits.** An **Euler trail** uses every edge exactly once. In a connected undirected graph:
- an Euler circuit exists iff every vertex has even degree;
- an Euler trail (not a circuit) exists iff exactly two vertices have odd degree, and the trail starts at one odd vertex and ends at the other.

The number of odd-degree vertices is always even (handshake lemma), so counts of 0 or 2 are the only possibilities for a trail. In a directed graph, an Euler circuit requires every vertex's in-degree to equal its out-degree and a single strongly connected component after ignoring zero-degree vertices.

**Hamiltonian paths and cycles.** A **Hamiltonian path** visits every vertex exactly once; a **Hamiltonian cycle** is a Hamiltonian path whose endpoints are joined. Deciding whether one exists is NP-complete in general, so GATE asks about sufficient conditions and standard families. **Dirac:** if every vertex of a simple graph with $n \\ge 3$ vertices has degree at least $n/2$, the graph is Hamiltonian. **Ore:** if every pair of nonadjacent vertices has degree sum at least $n$, the graph is Hamiltonian. Both give sufficient conditions, not necessary ones. Complete graphs and complete bipartite graphs $K_{m,n}$ with $m = n$ are Hamiltonian; $K_{1,3}$ and any graph with a vertex of degree 1 (unless $n \\le 2$) is not.

**Bipartite graphs and colouring.** A graph is **bipartite** iff it has no odd cycle; equivalently, vertices can be partitioned into two independent sets. A **proper colouring** gives colours to vertices so adjacent vertices differ; the **chromatic number** $\\chi(G)$ is the minimum number of colours. Bounds:
$$
\\omega(G) \\le \\chi(G) \\le \\Delta(G) + 1,
$$
where $\\omega(G)$ is the clique number and $\\Delta(G)$ the maximum degree. Useful values: $\\chi(K_n) = n$; $\\chi(C_n) = 2$ for even $n$ and 3 for odd $n$; every tree with at least one edge has $\\chi = 2$; every bipartite graph with an edge has $\\chi = 2$; the wheel graph with an odd rim needs 4 colours; a wheel with an even rim needs 3. Greedy colouring in any vertex order gives at most $\\Delta + 1$ colours, and the bound is tight for a clique $K_{\\Delta+1}$ or an odd cycle. **Brooks' theorem** sharpens this: for a connected graph that is neither complete nor an odd cycle, $\\chi \\le \\Delta$.

\`\`\`widget
{"kind":"graph"}
\`\`\`

**Try it.** In the graph lab, test bipartiteness and colouring on small examples. A cycle of odd length fails 2-colouring and forces 3 colours; an even cycle succeeds with 2. Add a chord and see whether a clique appears, raising the lower bound $\\omega$. The chromatic number sits between the clique lower bound and the greedy upper bound.

**Matchings.** A **matching** is a set of edges with no shared endpoints. A **maximum matching** has the largest possible size; a **perfect matching** saturates every vertex. For bipartite graphs with parts $L$ and $R$:

- **Hall's marriage theorem:** a matching saturating $L$ exists iff for every subset $S \\subseteq L$, its neighbourhood $N(S)$ satisfies $|N(S)| \\ge |S|$.
- **König's theorem:** the size of a maximum matching equals the size of a minimum vertex cover (a set of vertices meeting every edge).

\`\`\`widget
{"kind":"matching"}
\`\`\`

**Try it.** In the matching lab, construct a bipartite graph and find an augmenting path. An augmenting path alternates between unmatched and matched edges and increases the matching size by one. When no augmenting path exists, the matching is maximum (Berge's lemma). Try a Hall violation: three left vertices sharing only two right neighbours; the maximum matching has size 2, and the neighbourhood of those three left vertices has size 2 < 3.

**A complete matching example.** Left $\\{a, b, c\\}$, right $\\{x, y, z\\}$, edges $a$–$x$, $a$–$y$, $b$–$x$, $b$–$y$, $c$–$x$, $c$–$y$, $c$–$z$. The matching $a$–$x$, $b$–$y$, $c$–$z$ is perfect. Check Hall: $N(\\{a,b,c\\}) = \\{x,y,z\\}$ has size 3; every pair of left vertices has neighbourhood at least 2 (for example $N(\\{a,b\\}) = \\{x,y\\}$); single vertices have at least 2 neighbours. Remove the edge $c$–$z$; then $N(\\{a,b,c\\}) = \\{x,y\\}$, size 2 < 3, so no perfect matching exists, although a matching of size 2 does.

**Planarity in one paragraph.** A graph is planar when it can be drawn with no edge crossings. A simple connected planar graph with $V \\ge 3$ has $E \\le 3V - 6$; if it is bipartite, $E \\le 2V - 4$. $K_5$ violates the first bound (10 > 9) and $K_{3,3}$ violates the second (9 > 8); by Kuratowski's theorem, a graph is planar iff it contains no subdivision of $K_5$ or $K_{3,3}$. Euler's formula for a connected planar drawing is $V - E + F = 2$, so $F = E - V + 2$.`,
      },
      {
        title: "Problem-solving method for discrete mathematics",
        body: `Discrete mathematics questions are short but easy to misread. A fixed reading routine protects against the classic traps.

**Step 1 — translate the words into the exact definition.** Underline quantifiers ("for every", "there exists"), scope ("all", "some", "exactly one"), and type of object (sets, relations, functions, graphs). Write the formula or structure before calculating. A sentence like "every student who passed has a friend who helped" is $\\forall x\\, (P(x) \\to \\exists y\\, H(y,x))$, not $\\exists y \\forall x$.

**Step 2 — test the smallest examples.** For a claim about all sets or graphs, try $n = 0, 1, 2, 3$. For a relation property, use a 2- or 3-element set. For a recurrence, compute the first four terms. Small examples expose missing base cases, swapped quantifiers, and claims that fail because of a self-loop or an empty set.

**Step 3 — count every object once.** Label the cases and check that they are disjoint and exhaustive. If two methods count the same set, compare the answers. In counting strings and selections, decide order and repetition first, then apply the right formula and divide for identical objects.

**Step 4 — use the structural theorem.** Most graph and group questions are one theorem away: Handshake lemma, tree edge count, Euler odd-degree criterion, Hall's condition, Lagrange's theorem, orbit-stabiliser, Cayley's formula. State the theorem you are using and check its hypotheses (connected? simple? finite? nonempty?).

**Step 5 — verify the answer against a known case.** After solving a recurrence, check $n = 0, 1$. After simplifying a Boolean expression, check one row where the original and simplified forms should agree. After proving a group property, test it on $\\mathbb{Z}_4$ or the symmetries of a triangle.

**High-frequency mistakes to eliminate:**
- **Converse versus contrapositive.** Only the contrapositive is equivalent to the original implication.
- **$\\to$ versus $\\land$ in translated English.** "All A are B" uses $\\to$; "some A are B" uses $\\land$.
- **Mixing up maximum and maximal.** A poset can have several maximal elements and no greatest element.
- **Assuming every divisor of $|G|$ is a subgroup order.** Lagrange gives a necessary condition, not a sufficient one.
- **Counting ordered selections as combinations.** Divide by $r!$ only when order does not matter.
- **Forgetting the empty set and the zero function.** $\\emptyset \\subseteq A$, and there is exactly one function from $\\emptyset$ to any set.
- **Treating a walk as a path.** A path repeats no vertices; a walk may repeat both vertices and edges.
- **Forgetting disconnected components in graph checks.** Bipartiteness, components and matching need every component considered.
- **Assuming a graph is Hamiltonian from high degrees alone.** Dirac is sufficient, not necessary, and it needs $n \\ge 3$ and degree at least $n/2$ for every vertex.
- **Generating functions with the wrong initial conditions.** The coefficient at $n = 0$ matters; include the constant term carefully.

**How to write a short exam proof.** State the claim. State the method ("Proof by induction on $n$" or "Proof by contradiction"). Show the base case and the step in separate paragraphs. End with the conclusion sentence ("Hence $P(n)$ holds for all $n \\ge 1$ by induction"). Marks are given for the structure and the key justification, not for length.`,
      },
    ],

    worked: [
      {
        title: "Worked 1: resolution proof and a tautology check",
        body: `Show that the formula $((p \\to q) \\land (q \\to r)) \\to (p \\to r)$ is a tautology using resolution, and identify the contrapositive of $p \\to q$.

**Step 1 — convert to clauses.** Rewrite implications using $A \\to B \\equiv \\neg A \\lor B$:
- $p \\to q \\equiv \\neg p \\lor q$;
- $q \\to r \\equiv \\neg q \\lor r$;
- $p \\to r \\equiv \\neg p \\lor r$.

**Step 2 — negate the whole formula for refutation.** The formula is $X \\to Y$ with $X = (p \\to q) \\land (q \\to r)$ and $Y = p \\to r$. Its negation is $X \\land \\neg Y$:
$$
(\\neg p \\lor q) \\land (\\neg q \\lor r) \\land \\neg(\\neg p \\lor r).
$$
And $\\neg(\\neg p \\lor r) \\equiv p \\land \\neg r$.

**Step 3 — resolve.** The clause set is $\\{\\neg p \\lor q,\\; \\neg q \\lor r,\\; p,\\; \\neg r\\}$.
- Resolve $\\neg p \\lor q$ with $p$ on $p$ → $q$.
- Resolve $q$ with $\\neg q \\lor r$ on $q$ → $r$.
- Resolve $r$ with $\\neg r$ → the empty clause.

**Step 4 — conclude.** The empty clause is a contradiction, so the negated formula is unsatisfiable and the original formula is a tautology. This is the rule "implication is transitive" written as a formula.

**Contrapositive.** The contrapositive of $p \\to q$ is $\\neg q \\to \\neg p$. It is logically equivalent to $p \\to q$. The converse is $q \\to p$ and the inverse is $\\neg p \\to \\neg q$; neither is equivalent to the original in general.`,
      },
      {
        title: "Worked 2: negating nested quantifiers",
        body: `Negate the statement: "Every student has a friend who helps with every subject."

**Step 1 — write it formally.** Domain: people for students/friends, subjects for courses. Let $H(f, s, x)$ mean friend $f$ helps student $x$ with subject $s$.
$$
\\forall x\\, \\bigl(S(x) \\to \\exists f\\, (F(f) \\land \\forall s\\, (T(s) \\to H(f,s,x)))\\bigr).
$$

**Step 2 — apply negation rules from outside in.** Negation flips each quantifier and negates the body:
$$
\\neg \\forall x\\, (\\cdots) \\equiv \\exists x\\, \\neg(\\cdots).
$$
Keep moving inward: $\\neg(S(x) \\to \\cdots) \\equiv S(x) \\land \\neg(\\cdots)$. Then
$$
\\exists x\\, \\Bigl(S(x) \\land \\forall f\\, (F(f) \\to \\neg \\forall s\\, (T(s) \\to H(f,s,x)))\\Bigr).
$$
Then $\\neg \\forall s\\, (T(s) \\to H) \\equiv \\exists s\\, (T(s) \\land \\neg H)$.

**Step 3 — translate back.** "There is a student such that for every friend, there is some subject with which that friend does not help the student." In natural words: "Some student gets no help from any friend in at least one subject per friend."

**Step 4 — compare the wrong versions.**
- "Every student has no friend who helps with every subject" is a different statement, with the quantifiers in the wrong order.
- "No student has a friend who helps with every subject" is $\\neg \\exists x \\cdots$, the negation of a different sentence.
- "There is a subject such that no friend helps every student" moves $\\exists s$ outside $\\forall f$. In the correct negation, $s$ can depend on the friend; it need not be the same subject for all friends.

The order of quantifiers is the content of the statement. Swapping $\\forall f$ and $\\exists s$ changes "for every friend there is a subject they miss" into "there is one subject every friend misses".`,
      },
      {
        title: "Worked 3: inclusion-exclusion and a surjection count",
        body: `**Part A.** How many integers from 1 to 1000 are divisible by 3 or 5 or 7?

**Part A.** Let $A, B, C$ be the sets divisible by 3, 5, 7. Use $\\lfloor 1000/d \\rfloor$ and lcm for intersections:
- $|A| = 333$, $|B| = 200$, $|C| = 142$;
- $|A \\cap B| = \\lfloor 1000/15 \\rfloor = 66$;
- $|A \\cap C| = \\lfloor 1000/21 \\rfloor = 47$;
- $|B \\cap C| = \\lfloor 1000/35 \\rfloor = 28$;
- $|A \\cap B \\cap C| = \\lfloor 1000/105 \\rfloor = 9$.

Inclusion-exclusion:
$$
333 + 200 + 142 - 66 - 47 - 28 + 9 = 543.
$$
So 543 integers qualify. Sanity check: about $1000(1/3 + 1/5 + 1/7)$ minus overlaps; 543 is plausible.

**Part B.** How many surjective functions are there from a 5-element set to a 4-element set?

A function from $5$ inputs to $4$ outputs has $4^5 = 1024$ total possibilities. To be onto, every output must be hit. Use inclusion-exclusion over outputs that are missed:
$$
\\sum_{k=0}^{4} (-1)^k \\binom{4}{k} (4-k)^5
= 4^5 - 4\\cdot 3^5 + 6\\cdot 2^5 - 4\\cdot 1^5
= 1024 - 972 + 192 - 4 = 240.
$$
So there are 240 onto functions.

**Part C.** How many injective functions are there from a 5-element set to a 4-element set?

Zero. An injection needs 5 distinct outputs but only 4 are available; by the pigeonhole principle two inputs must share an output. In general, injections from $m$ to $n$ exist iff $m \\le n$.`,
      },
      {
        title: "Worked 4: equivalence classes, Hasse diagram, and a lattice",
        body: `On the set $S = \\{1, 2, 3, 4, 6, 12\\}$, define $a \\sim b$ iff $a \\equiv b \\pmod{3}$, and define $a \\preceq b$ iff $a$ divides $b$.

**Part A — equivalence classes mod 3.** Residues:
- class 0: $\\{3, 6, 12\\}$;
- class 1: $\\{1, 4\\}$;
- class 2: $\\{2\\}$.

These three classes are disjoint and cover $S$. Mod-3 congruence is reflexive, symmetric and transitive on $\\mathbb{Z}$. On the subset $S$ it is still an equivalence relation; the classes are the intersections of the full residue classes with $S$. Number of classes $= 3$.

**Part B — divisibility poset.** Divisibility is reflexive ($a \\mid a$), antisymmetric (if $a \\mid b$ and $b \\mid a$ for positives, then $a = b$), and transitive. Cover relations (no intermediate divisor in $S$):
- $1 \\prec 2$, $1 \\prec 3$;
- $2 \\prec 4$, $2 \\prec 6$;
- $3 \\prec 6$;
- $4 \\prec 12$, $6 \\prec 12$.

Hasse diagram levels: bottom 1; next 2, 3; next 4, 6; top 12. (Draw 2 and 3 on the same level, 4 and 6 on the same level, 12 at the top.)

**Part C — lattice properties.** For every pair, the least upper bound is their lcm (in the set) and the greatest lower bound is their gcd:
- $2 \\sqcup 3 = 6$, $2 \\sqcap 3 = 1$;
- $4 \\sqcup 6 = 12$, $4 \\sqcap 6 = 2$;
- $3 \\sqcup 4 = 12$, $3 \\sqcap 4 = 1$.

All joins and meets stay in $S$, so the poset is a lattice. Least element: 1. Greatest element: 12. Minimal elements: 1 only. Maximal elements: 12 only. The subset $\\{2, 3\\}$ is an antichain; $\\{1, 2, 4, 12\\}$ is a chain.

**Part D — is it a Boolean algebra?** A finite lattice is a Boolean algebra iff it is distributive and complemented. This lattice has 6 elements, and every finite Boolean algebra has $2^k$ elements (its size is a power of two). Since 6 is not a power of two, it is not a Boolean algebra. Check distributivity directly if needed: in this divisor lattice joins/meets are lcm/gcd, which distribute, so the failure is the complement: 2 has no complement because there is no $x$ with $2 \\sqcup x = 12$ and $2 \\sqcap x = 1$. (Try $x = 6$: lcm(2,6)=6 ≠ 12; $x = 12$: gcd=2 ≠ 1.)`,
      },
      {
        title: "Worked 5: solving two recurrences and extracting a coefficient",
        body: `**Part A.** Solve $a_n = 5a_{n-1} - 6a_{n-2}$ with $a_0 = 1$, $a_1 = 4$.

Characteristic equation: $r^2 - 5r + 6 = 0$, so $(r - 2)(r - 3) = 0$ and roots are 2 and 3. General solution:
$$
a_n = A \\cdot 2^n + B \\cdot 3^n.
$$
Initial conditions: $A + B = 1$; $2A + 3B = 4$. Subtract twice the first from the second: $B = 2$. Then $A = -1$. Hence
$$
a_n = 2 \\cdot 3^n - 2^n.
$$
Check $n = 2$: formula gives $18 - 4 = 14$; recurrence gives $5(4) - 6(1) = 14$. Good.

**Part B.** Solve $a_n = 4a_{n-1} - 4a_{n-2}$ with $a_0 = 1$, $a_1 = 4$.

Characteristic equation: $r^2 - 4r + 4 = (r - 2)^2$, a repeated root 2. General solution:
$$
a_n = (A + Bn) 2^n.
$$
$n = 0$: $A = 1$. $n = 1$: $(A + B)2 = 4$, so $A + B = 2$ and $B = 1$. Hence $a_n = (n+1)2^n$. Check $n = 2$: $3 \\cdot 4 = 12$; recurrence $4(4) - 4(1) = 12$.

**Part C.** Find $[x^5]\\frac{1}{(1-x)(1-2x)}$.

Partial fractions: $\\frac{1}{(1-x)(1-2x)} = \\frac{A}{1-x} + \\frac{B}{1-2x}$ with $1 = A(1-2x) + B(1-x)$. Setting $x = 1$ gives $A = -1$; setting $x = 1/2$ gives $B = 2$. Thus the coefficient is $-1 + 2 \\cdot 2^5 = -1 + 64 = 63$.

Alternatively, the sequence satisfies $c_n = 2c_{n-1} + 1$ with $c_0 = 1$ (since $A(x) = \\frac{1}{1-x} \\cdot \\frac{1}{1-2x}$ is a convolution of all-ones and powers of 2), giving $c_n = 2^{n+1} - 1$ and $c_5 = 63$. Two methods agree.

**Part D.** Why does $a_n = 2a_{n-1} + 2^n$ need a resonant trial? Homogeneous root is 2, and the forcing is $2^n$, so try $a_n^{(p)} = A n \\cdot 2^n$ (not $A 2^n$, which is already homogeneous). Substituting gives $A n 2^n = 2A(n-1)2^{n-1} + 2^n$, so the $n$-terms cancel and $A = 1$: a particular solution is $n 2^n$.`,
      },
      {
        title: "Worked 6: groups and Lagrange's theorem",
        body: `**Part A.** Is the set of nonzero integers under multiplication a group?

No. The operation is closed on nonzero integers? The product of two nonzero integers is a nonzero integer, so closure holds; multiplication is associative; 1 is an identity. But 2 has no multiplicative inverse among the integers (1/2 is not an integer), so inverses fail. It is a monoid, not a group.

**Part B.** Let $G$ be a group of order 20. Which numbers could be the order of an element? Which subgroup orders are forced to exist?

By Lagrange's theorem, the order of an element divides $|G| = 20$, so possible element orders are divisors of 20: 1, 2, 4, 5, 10, 20. (Not every divisor is guaranteed to occur; the statement is a necessary condition. A cyclic group of order 20 has elements of all these orders, while other groups of order 20 may not.) A subgroup order must also divide 20, so possible values are again 1, 2, 4, 5, 10, 20. Lagrange does **not** guarantee subgroups of every divisor order. For example, $A_4$ has order 12 but no subgroup of order 6. What is guaranteed: the trivial subgroups $\\{e\\}$ and $G$, and by Cauchy's theorem a subgroup of every prime order dividing $|G|$ (here orders 2 and 5).

**Part C.** A group $G$ has order 15 and an element $g$ with $g^{5} = e$, $g \\ne e$. What can you conclude about $\\operatorname{ord}(g)$?

The order of $g$ divides 5 and is not 1 (since $g \\ne e$); 5 is prime, so $\\operatorname{ord}(g) = 5$. The subgroup $\\langle g \\rangle$ has order 5.

**Part D.** In $\\mathbb{Z}_{12}$ under addition, find the order of 8 and the subgroup it generates.

The order is the smallest positive $k$ with $8k \\equiv 0 \\pmod{12}$. Compute $8, 16 \\equiv 4, 24 \\equiv 0$, so the order is 3. The subgroup is $\\{0, 8, 4\\}$, closed under addition mod 12, and $3 \\mid 12$.`,
      },
      {
        title: "Worked 7: Euler trail, perfect matching, and chromatic number",
        body: `**Part A.** A connected graph has degrees $(4, 4, 3, 3, 2, 2)$. Does it have an Euler trail? An Euler circuit?

Every degree is even (4, 4, 2, 2) except two vertices of degree 3. Exactly two odd-degree vertices, so an Euler trail exists starting at one degree-3 vertex and ending at the other. An Euler circuit needs all degrees even, so it does not exist. To make the graph Eulerian, add one edge between the two odd-degree vertices.

**Part B.** Bipartite graph with left $L = \\{a, b, c\\}$, right $R = \\{x, y, z\\}$, edges: $a$–$x$, $a$–$y$, $b$–$x$, $b$–$y$, $c$–$y$, $c$–$z$. Does a perfect matching exist? Find a maximum matching.

Check Hall on $L$. Single vertices have at least 2 neighbours. Pairs: $N(\\{a,b\\}) = \\{x,y\\}$ size 2; $N(\\{a,c\\}) = \\{x,y,z\\}$ size 3; $N(\\{b,c\\}) = \\{x,y,z\\}$ size 3. Triple: $N(\\{a,b,c\\}) = \\{x,y,z\\}$ size 3. All subsets satisfy $|N(S)| \\ge |S|$, so by Hall's theorem a matching saturating $L$ exists. Since $|L| = |R| = 3$, it is a perfect matching. One is $a$–$x$, $b$–$y$, $c$–$z$. Remove edge $c$–$z$: then $N(\\{a,b,c\\}) = \\{x,y\\}$, size 2 < 3, so Hall fails. Still, matching $a$–$x$, $b$–$y$ has size 2 (or $a$–$y$, $b$–$x$), and maximum size is 2 because only $x, y$ are adjacent to the left side. By König's theorem, the minimum vertex cover also has size 2, for example $\\{x, y\\}$.

**Part C.** Find the chromatic number of $C_7$, of the wheel with a 7-cycle rim, and of $K_{3,3}$.

- $C_7$: odd cycle, so $\\chi = 3$ (2 colours fail around the odd loop; 3 suffice).
- Wheel with a 7-cycle rim plus a hub joined to every rim vertex: the rim needs 3 colours, and the hub must avoid all of them, so $\\chi = 4$. In general, a wheel with an odd rim has $\\chi = 4$, and with an even rim $\\chi = 3$.
- $K_{3,3}$: bipartite and has edges, so $\\chi = 2$. (It is not planar, but colouring and planarity are independent.)`,
      },
    ],

    exam: [
      {
        question: `Practice (1 mark). Which of the following formulas is a tautology? A. $(p \\to q) \\to (q \\to p)$ B. $(p \\to q) \\lor (q \\to p)$ C. $(p \\land q) \\to p$ D. Both B and C`,
        answer: `Answer D. Check each:
- B: $(p \\to q) \\lor (q \\to p) \\equiv (\\neg p \\lor q) \\lor (\\neg q \\lor p)$, which is always true because $p \\lor \\neg p$ appears. A quick case check: if $p$ is true then $q \\to p$ is true; if $p$ is false then $p \\to q$ is true.
- C: $(p \\land q) \\to p$ is true in every row because $p \\land q$ can be true only when $p$ is true; in the rows where the antecedent is false the implication is vacuously true.
- A fails when $p$ is false and $q$ is true: $p \\to q$ is true and $q \\to p$ is false, so the implication is false.

So both B and C are tautologies.`,
      },
      {
        question: `Practice (1 mark). Negate: "For every integer $n$, if $n$ is prime then $n$ is odd or $n = 2$." A. For every prime $n$, $n$ is even and not 2. B. There exists an integer $n$ that is prime and is neither odd nor 2. C. There exists an integer $n$ that is not prime and is even. D. Every integer is composite and even.`,
        answer: `Answer B. Negating $\\forall n\\, (P(n) \\to Q(n))$ gives $\\exists n\\, (P(n) \\land \\neg Q(n))$. Here $Q(n)$ is "n is odd or n = 2", whose negation is "n is not odd and n ≠ 2" (by De Morgan). So there exists a prime n that is neither odd nor 2, i.e., an even prime other than 2.

Option A keeps the universal quantifier and gets the direction wrong. Option C drops the primeness condition and changes the conclusion. Option D is far too strong.`,
      },
      {
        question: `Practice (2 marks). Let $S = \\{1, 2, 3, 4\\}$. How many equivalence relations on $S$ contain both $(1, 2)$ and $(2, 3)$?`,
        answer: `An equivalence relation containing $(1,2)$ and $(2,3)$ must contain $(1,3)$ by transitivity and all reflexive pairs and symmetric reverses. So 1, 2, 3 lie in the same equivalence class. Element 4 has two choices:
- join the class: one class $\\{1,2,3,4\\}$;
- stay separate: classes $\\{1,2,3\\}$ and $\\{4\\}$.

Number of equivalence relations = 2.

More generally, equivalence relations on a set correspond exactly to partitions. Containing the chain 1~2~3 fixes that 1, 2, 3 are in the same block, so only the placement of the remaining elements is free.`,
      },
      {
        question: `Practice (2 marks). How many integers between 1 and 500 (inclusive) are divisible by 4 or by 6?`,
        answer: `Let A = divisible by 4, B = divisible by 6. $|A| = \\lfloor 500/4 \\rfloor = 125$; $|B| = \\lfloor 500/6 \\rfloor = 83$. Intersection: multiples of $\\operatorname{lcm}(4,6) = 12$: $|A \\cap B| = \\lfloor 500/12 \\rfloor = 41$.

By inclusion-exclusion: $125 + 83 - 41 = 167$.

A frequent error is using $4 \\times 6 = 24$ instead of 12 for the intersection, which gives the wrong overlap. Always take the least common multiple.`,
      },
      {
        question: `Practice (2 marks). Solve the recurrence $a_n = 4a_{n-1} - 4a_{n-2}$ with $a_0 = 1$ and $a_1 = 4$.`,
        answer: `Characteristic equation: $r^2 - 4r + 4 = (r - 2)^2 = 0$, repeated root $r = 2$. For a repeated root, the general solution is $a_n = (A + Bn) 2^n$.

Use initial conditions:
- $a_0 = A = 1$.
- $a_1 = (1 + B) \\cdot 2 = 4$, so $1 + B = 2$ and $B = 1$.

Therefore $a_n = (n + 1)2^n$.

Check $n = 2$: $a_2 = 3 \\cdot 4 = 12$; recurrence gives $4(4) - 4(1) = 12$.

A common error is to keep $A \\cdot 2^n + B \\cdot 2^n$ as the general solution for a repeated root; that collapses to one constant and cannot fit two initial conditions. The factor $n$ is essential.`,
      },
      {
        question: `Practice (1 mark). A group $G$ has order 15. Which of the following can be the order of a subgroup? A. 4 B. 6 C. 5 D. 9`,
        answer: `Answer C. By Lagrange's theorem, the order of a subgroup divides the order of the group. The divisors of 15 are 1, 3, 5, 15. Only 5 appears among the options.

4, 6 and 9 do not divide 15, so each is impossible. Note that Lagrange gives a necessary condition; showing 5 must occur needs Cauchy's theorem for the prime 5 (or Sylow), but the question only asks which could occur, and Lagrange eliminates the rest.`,
      },
      {
        question: `Practice (2 marks). A simple graph has 6 vertices with degrees 3, 3, 3, 3, 2, 2. How many edges does it have? Is it connected? Can it have an Euler circuit?`,
        answer: `Handshake lemma: $2E = 3+3+3+3+2+2 = 16$, so $E = 8$.

**Connected? Yes, it must be connected.** Suppose the graph were disconnected. Every vertex has degree at least 2, so every component needs at least 3 vertices. With 6 vertices and at least two components, the only possible split is 3 + 3. But a simple graph on 3 vertices has maximum degree 2, while the sequence contains four vertices of degree 3 — a contradiction. Hence every simple graph with this degree sequence is connected.

**Euler circuit? No.** An Euler circuit requires every vertex to have even degree, but four vertices have odd degree 3. A graph has an Euler trail only when it has exactly 0 or 2 odd-degree vertices; with four, it has neither an Euler circuit nor an Euler trail.`,
      },
    ],

    cheat: [
      "p → q ≡ ¬p ∨ q; contrapositive ¬q → ¬p is equivalent; converse and inverse are not.",
      "Negate quantifiers by flipping them: ¬∀x P(x) ≡ ∃x ¬P(x), ¬∃x P(x) ≡ ∀x ¬P(x).",
      "Resolution: (A ∨ x) and (B ∨ ¬x) give (A ∨ B); refute by deriving the empty clause from the negated claim.",
      "Induction = base case + (P(k) → P(k+1)); strong induction assumes all earlier cases up to k.",
      "|A ∪ B| = |A| + |B| − |A ∩ B|; for three sets add triple intersection back.",
      "|P(A)| = 2^|A|. Functions m → n: total nᵐ, injective n(n−1)…(n−m+1) if m ≤ n, surjective by inclusion-exclusion.",
      "Equivalence relation = reflexive + symmetric + transitive; classes partition the set.",
      "Partial order = reflexive + antisymmetric + transitive; Hasse diagram shows cover relations; maximal ≠ greatest.",
      "Group axioms: closure, associativity, identity, inverses. Lagrange: subgroup order and element order divide |G|.",
      "Counting: P(n,r)=n!/(n−r)!, C(n,r)=P/r!; stars and bars: x₁+…+x_k=n has C(n+k−1,k−1) solutions.",
      "Linear recurrence: distinct roots A r₁ⁿ + B r₂ⁿ; repeated root (A + Bn)rⁿ; match forcing in nonhomogeneous case, multiply by n on resonance.",
      "Generating functions: 1/(1−x)=Σxⁿ, 1/(1−ax)=Σaⁿxⁿ; convolution becomes multiplication; Catalan C_n = C(2n,n)/(n+1).",
      "Tree on n vertices: n−1 edges; labelled trees n^(n−2). Euler circuit: all degrees even; Euler trail: exactly 0 or 2 odd.",
      "Bipartite iff no odd cycle; χ(C_n)=2 even / 3 odd; ω ≤ χ ≤ Δ+1. Hall: |N(S)| ≥ |S| for every S ⊆ L; König: max matching = min vertex cover.",
    ],

    recap: `Discrete mathematics gives a precise language for structures and a set of tools for counting them. Logic turns claims into formulas; implication, quantifier order and negation rules decide validity; normal forms and resolution give mechanical proof procedures. Proof techniques — direct, contrapositive, contradiction and induction — turn definitions into universal statements, with induction handling infinite families through a base case and a step.

Sets and functions organise collections and mappings; inclusion-exclusion counts unions; pigeonhole and injection/surjection/bijection counts classify functions. Relations build equivalence classes (partitions) and partial orders (Hasse diagrams, lattices), and groups abstract reversible operations, with Lagrange's theorem tying subgroup and element orders to the group order. Counting chooses between order and no order, repetition and no repetition, and uses stars and bars for distributions. Recurrences are solved through characteristic equations and generating functions, which turn convolution into multiplication and provide closed forms such as Catalan numbers. Graphs collect connectivity, Euler and Hamiltonian paths, bipartiteness, colouring bounds, Hall's matching condition and colouring theorems into one toolkit for reasoning about networks.`,

    diagram: {
      title: "Which discrete-mathematics tool does the question need?",
      caption: "Translate the wording into an object first, then pick the matching tool.",
      mermaid: `flowchart TD
Q[Discrete maths question] --> A{What object is described?}
A -->|Statements and truth| L[Logic]
L --> L1[Truth table, normal form, resolution]
A -->|All / some claims| Pr[Proof]
Pr --> Pr1[Direct, contrapositive, contradiction, induction]
Pr1 --> Pr2[Quantifier order and witnesses]
A -->|Collections and mappings| S[Sets and functions]
S --> S1[Inclusion-exclusion, power set]
S1 --> S2[Injective, surjective, bijective counts; pigeonhole]
A -->|Links on one set| R[Relations]
R --> R1[Reflexive, symmetric, transitive]
R1 --> R2{Equivalence or order?}
R2 -->|Equivalence| R3[Partition into classes]
R2 -->|Partial order| R4[Hasse diagram, lattice]
A -->|Operation with axioms| G[Groups]
G --> G1[Closure, associativity, identity, inverses]
G1 --> G2[Lagrange: orders divide |G|]
A -->|Arrange, select, distribute| C[Counting]
C --> C1{Order? Repetition?}
C1 --> C2[Permutations, combinations, stars and bars]
C1 --> C3[Inclusion-exclusion, Catalan, Stirling]
C1 --> C4[Recurrence, characteristic roots, generating functions]
A -->|Networks| Gr[Graphs]
Gr --> Gr1[Connectivity, trees, Euler and Hamilton]
Gr --> Gr2[Matching: Hall and König]
Gr --> Gr3[Colouring: bipartite, clique and degree bounds]`,
    },
  },
};
