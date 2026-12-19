import type { TopicLesson } from "../topicLessons.js"; /** * Engineering Mathematics — 4 authored topic lessons rewritten from the * Notion tutorials (01 Discrete Mathematics, 02 Linear Algebra, * 03 Calculus, 04 Probability & Statistics). * * One topic = one lesson. The subject starts in the first sentence. */
export const engineeringMathematics: Record<string, TopicLesson> = {
  "gate-cs-engineering-mathematics-discrete-mathematics-logic-relations-graphs-counting": {
    intro: `Discrete mathematics is the mathematics of separate, countable things: a switch that is on or off, a list of names, a pair of linked web pages, a row of labelled boxes, a timetable, a network of roads. There is no calculus of smooth motion here. Instead you build precise models — truth values, sets, relations, functions, groups, graphs and sequences — and then ask exact questions: Is this argument valid? Are these two structures really the same shape? Does a perfect pairing exist? How many arrangements satisfy the rules?

The subject is really four toolkits that keep borrowing from one another. **Logic** turns English claims into formulas and gives mechanical tests for validity. **Sets, relations and functions** describe collections, links, rankings and input-output rules, while **groups** capture operations that can always be undone. **Combinatorics** counts structures by splitting them into disjoint, exhaustive cases and turning those splits into formulas, recurrences and generating functions. **Graph theory** models networks and asks whether paths, trees, pairings, colourings and crossing-free drawings exist.

| Toolkit | Objects you manipulate | Questions GATE CSE asks |
|---|---|---|
| Logic and proofs | propositions, predicates, quantifiers, proof steps | equivalence, normal forms, resolution, negation, validity, quantifier order |
| Sets, relations, functions, groups | sets, ordered pairs, mappings, operations | closure, equivalence classes, partial orders, lattices, injective/surjective maps, group axioms |
| Combinatorics | arrangements, selections, partitions, sequences | permutations, combinations, stars and bars, pigeonhole, inclusion-exclusion, Stirling numbers, recurrences, generating functions, Catalan numbers |
| Graph theory | vertices, edges, paths, trees, matchings | Euler trails, trees, Cayley/Prüfer, Hall/König, chromatic number, planarity, Hamiltonian cycles |

GATE CSE usually tests this chapter through short, sharp questions. A question may look like a one-line definition check, yet the marks hinge on a single distinction: converse versus contrapositive, “for every input some witness” versus “one witness for every input”, maximum versus maximal, necessary versus sufficient, a bound that proves nonplanarity versus one that merely fails to rule it out. The exam rewards precise definitions, one well-chosen tiny example, and case splits that cover every possibility exactly once.

Every concept below has an interactive lab embedded inside the explanation. Before you click, write down your prediction; then test it, watch which quantity changes, and explain why the result had to happen. That predict–test–explain loop is how the definitions stop being memorised words and become tools you can use under time pressure.`,
    prereq: `This chapter assumes only school algebra and a willingness to read notation carefully. Every specialised tool you need is either recalled below or built from scratch in the concepts. Use this bridge as a five-minute diagnostic: if any line feels unfamiliar, the exact repair is written beside it.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Statements and truth | Decide whether a declarative sentence is true or false, and negate a simple claim | “All cats are black” negates to “at least one cat is not black”, not “all cats are white” |
| Sets | Read roster notation A = {1, 2, 3}, membership x ∈ A, subset A ⊆ B | A ⊆ B means every element of A is also in B; ∅ is a subset of every set; A is not a subset of B only if some element of A lies outside B |
| Divisibility | Find quotients, remainders, gcd and lcm of small numbers | gcd(12, 18) = 6 and lcm(12, 18) = 36; check via prime factorisations 12 = 2²·3 and 18 = 2·3² |
| Exponents and factorials | Expand aᵐ·aⁿ, (aᵐ)ⁿ, n! and cancellations in fractions | 2³·2⁴ = 2⁷ = 128; 5! = 120; 0! = 1 by convention so formulas stay consistent |
| Binomial coefficients | Evaluate C(n, k) = n!/(k!(n − k)!) and spot symmetry | C(5, 2) = C(5, 3) = 10; C(n, 0) = C(n, n) = 1; C(n, k) = 0 when k < 0 or k > n |
| Sequences and sums | Write the first few terms of a sequence, read Σ notation | a₀ = 1, aₙ = 2aₙ₋₁ + 1 gives 1, 3, 7, 15, …; Σ from i = 1 to 4 of i is 1 + 2 + 3 + 4 = 10 |
| Basic if–then reasoning | Separate a claim from its converse and know what a counterexample does | “If it rains, the ground is wet” does not let you conclude it rained from wet ground; one dry-rain day disproves only the original claim when it rains and stays dry |

**Mathematical notation is read left to right, but logic formulas need parentheses.** The symbol ¬ binds tightest, then ∧, then ∨, then →, then ↔. When in doubt, parenthesise: p → q → r is ambiguous to most readers, while (p → q) → r and p → (q → r) say different things.

Two vocabulary habits prevent a large share of errors. First, separate **objects from collections**: x ∈ A talks about one element, A ⊆ B compares two sets. Second, separate **a rule from a structure**: a recurrence is an equation describing terms, while a sequence is the list of values; a relation is a set of ordered pairs, while “equivalence relation” is a property that set may or may not have.

**Warm-up lab — ordering and repetition in counting.** Before any formulas, test your intuition. With four kinds available and two picks, order matters and repetition is forbidden unless you flip the switches. How many outcomes do you expect? Enter your guess, check it, then turn repetition on and off and watch both the count and the list of outcomes change.

\`\`\`widget
{"kind":"counting","n":4,"r":2,"ordered":true,"repeat":false}
\`\`\`

If you can read the table, evaluate C(8, 3), simplify 2ˣ⁺¹/2ˣ, and explain why “n is even” is the negation of “n is odd” rather than “n is prime”, you are ready. Everything else is introduced where it is first used.`,
    foundations: `This page is the notation dictionary you can return to at any time. Definitions themselves are taught where they appear; what follows fixes the symbols and the default conventions used throughout the chapter.

### Logic and quantifiers

| Symbol | Read it as | Meaning in one line |
|---|---|---|
| ¬p | not p | flips truth value; true exactly when p is false |
| p ∧ q | p and q | true only when both are true |
| p ∨ q | p or q | inclusive or: true when at least one is true |
| p ⊕ q | p xor q | exclusive or: true when exactly one is true |
| p → q | if p then q | false only in the row p true, q false |
| p ↔ q | p if and only if q | true when p and q have the same truth value |
| ∀x P(x) | for every x, P(x) | P holds for each element of the stated domain |
| ∃x P(x) | there exists x with P(x) | at least one domain element makes P true |
| ∃!x P(x) | there exists a unique x | exactly one domain element makes P true |

**Default convention:** the domain of discourse is non-empty unless a question says otherwise. That convention is what makes ∀x P(x) imply ∃x P(x) and makes negating a quantified statement swap ∀ with ∃. A formula with free variables is a predicate, not yet a proposition, until the variables are bound or assigned values.

### Sets, relations and functions

| Symbol | Read it as | Meaning in one line |
|---|---|---|
| x ∈ A | x belongs to A | x is an element of set A |
| A ⊆ B | A is a subset of B | every element of A belongs to B; A = B allowed |
| A ⊂ B | A is a proper subset | A ⊆ B and A ≠ B |
| P(A) | power set of A | the set of all subsets of A; has 2^|A| elements |
| A ∪ B, A ∩ B | union, intersection | in at least one; in both |
| A − B, A′ | difference, complement | in A but not B; in the universal set but not A |
| A × B | Cartesian product | all ordered pairs (a, b) with a ∈ A, b ∈ B |
| R ⊆ A × B | binary relation | a set of ordered pairs; we write aRb for (a, b) ∈ R |
| f : A → B | function from A to B | each a ∈ A is assigned exactly one f(a) ∈ B |

For a relation R on a set A, **reflexive** means (a, a) ∈ R for every a ∈ A; **symmetric** means (a, b) ∈ R implies (b, a) ∈ R; **antisymmetric** means (a, b) and (b, a) both in R force a = b; **transitive** means (a, b), (b, c) ∈ R imply (a, c) ∈ R. Note that antisymmetric is not the negations of symmetric: a relation can be both (equality is), neither, or exactly one.

### Counting and sequences

| Symbol | Read it as | Meaning in one line |
|---|---|---|
| n! | n factorial | n(n − 1)⋯1, with 0! = 1 |
| P(n, r) | n-permutations of r | n!/(n − r)!, ordered r-tuples without repetition |
| C(n, r), (n choose r) | binomial coefficient | n!/(r!(n − r)!), unordered r-subsets |
| S(n, k) | Stirling number of the second kind | partitions of n labelled elements into k unlabelled nonempty blocks |
| Bₙ | Bell number | total partitions of n elements, Σₖ S(n, k) |
| Dₙ | derangement number | permutations of n elements with no fixed point |
| aₙ | nth term of a sequence | indexing usually starts at n = 0 or n = 1; check the question |
| A(x) = Σ aₙxⁿ | ordinary generating function | formal power series whose coefficient of xⁿ is aₙ |
| Cₙ | Catalan number | balanced structures of size n; Cₙ = C(2n, n)/(n + 1) |

Conventions worth keeping straight: C(n, r) = 0 if r < 0 or r > n; a sum over an empty range is 0 and a product over an empty range is 1; when a question says “distinct”, it means no repetition, and “identical” means objects of the same type are indistinguishable. Always check whether structures are **labelled** or **unlabelled**, ordered or unordered, before choosing a formula.

### Graphs and groups

| Symbol | Read it as | Meaning in one line |
|---|---|---|
| G = (V, E) | graph | a finite vertex set V and an edge set E |
| deg(v) | degree of v | number of edges incident with v; a loop normally counts twice |
| Kₙ, Kₘ,ₙ | complete, complete bipartite | all C(n, 2) edges; all m·n cross edges between parts |
| Pₙ, Cₙ | path, cycle | n vertices in a line; n vertices in a ring |
| W₅ | wheel on a 5-cycle rim | 5 rim vertices plus 1 hub joined to all of them (6 vertices total) |
| δ(G), Δ(G) | minimum, maximum degree | smallest and largest vertex degree in G |
| χ(G), ω(G) | chromatic number, clique number | fewest colours for a proper colouring; size of largest complete subgraph |
| (G, ∗) | group | a set with an associative binary operation, identity and inverses for every element |

**Graph defaults:** unless stated otherwise, a graph is finite, simple (no loops or multiple edges) and undirected. A **walk** may repeat vertices and edges; a **trail** may not repeat edges; a **path** may not repeat vertices (and therefore not edges). A **cycle** is a closed path with at least three vertices in a simple graph. A **matching** is a set of edges sharing no endpoint. A **tree** is a connected acyclic graph. “Graph” in a question may deliberately say directed, weighted or multigraph — read the adjectives first.

### Three habits that carry the whole chapter

1. **Write the quantifiers and domains before reasoning.** “Every prime is odd” hides “for every integer p, if p is prime then p is odd”; the counterexample p = 2 immediately shows the sentence is false. The converse “every odd prime is odd” is true.
2. **Test on the smallest nontrivial example.** A two-element set exposes quantifier order, symmetry versus antisymmetry and injectivity versus surjectivity faster than abstract algebra. For graphs, start with C₃, C₄, P₃ and K₁,₃.
3. **A proof needs a general argument; a disproof needs one counterexample.** Failing to find a counterexample is not a proof. Conversely, finding one example that satisfies a statement does not prove a universal claim — only an example that violates it disproves one.

Useful logical equivalence to keep at hand: **p → q ≡ ¬p ∨ q ≡ ¬q → ¬p**. The first form is the mechanical expansion, the second is the contrapositive. Converse q → p and inverse ¬p → ¬q are equivalent to each other, but not to p → q; they share the same truth value only on rows where p and q agree.`,
    concepts: [
      {
        title: "Propositions, connectives and implication",
        body: `A **proposition** is a declarative sentence that is either true or false — not both, not neither. “7 is prime” is true, “10 is odd” is false, and both are propositions. “Close the door” is a command, “Is the server up?” is a question, and “x > 5” has no truth value until x is chosen, so none of those three is a proposition. A sentence with a variable such as “x > 5” is a **predicate** (or propositional function): it becomes a proposition once x is assigned a value or a quantifier binds it.

Compound propositions are built from simpler ones with connectives. Negation ¬p flips the truth value. Conjunction p ∧ q is true only when both parts are true. Disjunction p ∨ q is **inclusive** or: true when at least one part is true, including both. Exclusive or p ⊕ q is true when exactly one is true. The biconditional p ↔ q is true exactly when p and q agree. Each connective is completely specified by a truth table, which is why logic can be mechanical.

### Implication: a one-way promise

The conditional **p → q** (read “if p then q”, “p implies q”, or “p only if q”) is false in exactly one row: p true and q false. In every other row it is true. That includes the row p false, q true and the row p false, q false, where the promise was never tested. This is called **vacuous truth**: “If 2 + 2 = 5, then I am the king” is true because the antecedent never happened, so the promise that a true antecedent would be accompanied by a true consequent was never broken.

Read p → q as a guarantee: “whenever p happens, q happens too.” A guarantee is broken only by a case where p happens and q does not. This is why **p → q ≡ ¬p ∨ q**: every row except p true, q false satisfies at least one of ¬p and q. Useful vocabulary:

- p is **sufficient** for q: knowing p is enough to conclude q.
- q is **necessary** for p: without q, p cannot be true. Both phrases describe the same implication p → q, not its converse.
- **Converse:** q → p. **Inverse:** ¬p → ¬q. **Contrapositive:** ¬q → ¬p.

Only the contrapositive is logically equivalent to p → q. The converse and inverse are equivalent to each other, not to the original. “If it rains, the ground is wet” does not license “if the ground is wet, it rained” (sprinklers exist). Testing a single row settles non-equivalence: when p is false and q is true, p → q is true but its converse q → p is false.

A **tautology** is true under every assignment (p ∨ ¬p); a **contradiction** is false under every assignment (p ∧ ¬p); a **contingency** is true on some assignments and false on others. Two formulas are **logically equivalent** when they have the same truth value in every row, written F ≡ G. The biconditional p ↔ q is itself equivalent to (p → q) ∧ (q → p), and to ¬p ↔ ¬q.

### Read precedence carefully

Without parentheses, ¬ binds tightest, then ∧, then ∨, then →, then ↔. So ¬p ∧ q means (¬p) ∧ q, not ¬(p ∧ q), and p ∧ q ∨ r means (p ∧ q) ∨ r. When meaning matters, add parentheses; exam statements often rely on exactly this precedence.

**Try it — flip the switches and hunt for the one false row.** Set p = True and q = False to break the promise. Then set p = False and q = True: p → q is true only because the risky case never arose, while the converse q → p turns false. The columns for p → q and ¬q → ¬p always match; the columns for the converse and inverse change together but differ from the original.

\`\`\`widget
{"kind":"logic","variant":"implication"}
\`\`\`

**Quick self-check.** Without looking at the table, write the contrapositive of “If a graph is a tree, then it is bipartite.” Then explain why the converse (“if a graph is bipartite, it is a tree”) fails: an even cycle is bipartite but contains a cycle, so it is not a tree. Also count how many of the four rows of p → q evaluate to true — three, not two, because the vacuous row p = False, q = False is also true.`,
      },
      {
        title: "Normal forms, logical equivalence and resolution",
        body: `Truth tables decide truth, but they grow exponentially and hide structure. Two normal shapes organise every propositional formula into a standard list of constraints, and resolution then gives a mechanical proof method.

### Literals, clauses and the two normal forms

A **literal** is a variable or its negation: p, ¬q. A **clause** is a disjunction of literals, such as (p ∨ ¬q ∨ r). A formula is in **conjunctive normal form (CNF)** when it is an AND of clauses — a conjunction of disjunctions, like (p ∨ q) ∧ (¬p ∨ r) ∧ (¬q ∨ r). A formula is in **disjunctive normal form (DNF)** when it is an OR of conjunctions of literals, like (p ∧ q) ∨ (¬p ∧ r). Each conjunction in a DNF is sometimes called a term or minterm when it contains every variable.

Every formula has both a CNF and a DNF. The truth table gives a direct construction: for **DNF**, look at the rows where the formula is true and make one conjunction per true row, writing the variable if it is true in that row and its negation if false; OR the rows together. For **CNF**, look at the rows where the formula is false and make one clause per false row, writing the negation of the assignment on that row; AND the clauses together. Algebra gets there faster in practice: eliminate ↔ and → using p → q ≡ ¬p ∨ q and p ↔ q ≡ (p → q) ∧ (q → p), push negations inward with De Morgan (¬(p ∧ q) ≡ ¬p ∨ ¬q and ¬(p ∨ q) ≡ ¬p ∧ ¬q), remove double negation, then distribute ∧ over ∨ for CNF or ∨ over ∧ for DNF. Example:

**F = (p ∧ q) ∨ r** is already DNF shape but not CNF. Distribute ∨ over ∧: **(p ∧ q) ∨ r ≡ (p ∨ r) ∧ (q ∨ r)**, which is CNF. Checking one row, p = true, q = false, r = false: F is false, and the CNF gives (true ∨ false) ∧ (false ∨ false) = false. The truth-table DNF confirms both forms list exactly the satisfying rows.

### Satisfiability, entailment and resolution

A formula is **satisfiable** if some assignment makes it true, **unsatisfiable** if none does, and **valid** (a tautology) if every assignment makes it true. Validity of F is equivalent to unsatisfiability of ¬F. A set of premises entails a conclusion G, written premises ⊨ G, exactly when premises ∧ ¬G is unsatisfiable.

**Resolution** is a refutation rule on clauses. If two clauses contain complementary literals x and ¬x, delete both and take the OR of what remains:

**(A ∨ x) and (B ∨ ¬x) resolve to (A ∨ B).**

To prove premises entail G, convert every premise to CNF, add the clauses of ¬G, and repeatedly resolve until the **empty clause □** appears. The empty clause is the disjunction of zero literals and can never be satisfied, so deriving it certifies unsatisfiability. Example: premises (p ∨ q), (¬p ∨ r), (¬q ∨ r) entail r. Add ¬r, giving the clause set {(p ∨ q), (¬p ∨ r), (¬q ∨ r), (¬r)}. Resolve (p ∨ q) with (¬p ∨ r) on p to get (q ∨ r). Resolve that with (¬q ∨ r) on q to get the unit clause (r). Resolve (r) with (¬r) to derive □. Since the premises together with ¬r are unsatisfiable, the premises entail r.

Resolution is **refutation-complete** for propositional logic: if a clause set is unsatisfiable, some resolution sequence derives the empty clause. It is not a direct proof of a satisfiable formula — a satisfiable set never derives the empty clause, and resolution alone does not give a satisfying assignment without extra bookkeeping. A resolvent containing both x and ¬x is a tautology and adds nothing useful; discard it. A **Horn clause** has at most one positive literal, and for Horn clause sets unit propagation decides satisfiability quickly, a fact used in logic programming and SAT solvers.

**Try it — two labs in one idea.** In the first lab switch to the **CNF / DNF** tab. Toggle p, q, r and compare the F column with the CNF columns (p ∨ r) and (q ∨ r): every true row of F is a true row of both clauses, and the two CNF clauses are true together exactly when F is true.

\`\`\`widget
{"kind":"logic","variant":"normal"}
\`\`\`

In the second lab you are given the four clauses above. Click two clauses that share a variable and its negation, then resolve them. Work from the left column to the right: derive (q ∨ r), then (r), then the empty clause □.

\`\`\`widget
{"kind":"resolution","clauses":[["p","q"],["¬p","r"],["¬q","r"],["¬r"]]}
\`\`\`

**Quick self-check.** Is (p ∨ ¬p) ∧ q in CNF? Yes — it is a conjunction of two clauses, and it is equivalent to q. Is every DNF also CNF? No; (p ∧ q) ∨ r has top connective ∨, so it is not in CNF until rewritten as (p ∨ r) ∧ (q ∨ r). Try to state why adding ¬G is legitimate: premises entail G means every model of the premises makes G true, so no assignment makes all premises and ¬G true together — exactly unsatisfiability.`,
      },
      {
        title: "Predicates, quantifiers and nested scope",
        body: `Propositional logic can only inspect whole sentences. **First-order logic** looks inside them with predicates and quantifiers, which is where statements like “every student has solved some problem” become precise.

### Predicates, domains and quantifiers

A **predicate** P(x) is a statement with a variable, such as “x is even” or “x < y”. It is neither true nor false until x is given a value, or a quantifier binds it. The **domain of discourse** is the set of values the variable may take. Once a domain is fixed, a quantified statement has a truth value:

- **Universal:** ∀x P(x) is true when P(x) holds for every x in the domain.
- **Existential:** ∃x P(x) is true when P(x) holds for at least one x in the domain.
- **Uniqueness:** ∃!x P(x) means exactly one x in the domain satisfies P.

The domain is part of the statement, not decoration. “∀x (x² ≥ x)” is true over the integers (check 0 and 1 give equality and all other integers satisfy it) but false over the rationals or reals, where x = 1/2 gives 1/4 < 1/2. On a **finite** domain {a₁, …, aₙ}, ∀x P(x) is the finite conjunction P(a₁) ∧ ⋯ ∧ P(aₙ) and ∃x P(x) is the finite disjunction P(a₁) ∨ ⋯ ∨ P(aₙ); this is why enumerating a small domain is a valid way to test a quantified claim.

### Word order changes who chooses first

With more than one quantifier, the left-to-right order matters. Compare:

- **∀x ∃y R(x, y):** for every x, there is a y that works with that x. The witness y may depend on x. “Every student has solved at least one problem on the list” — each student may have solved a different problem.
- **∃y ∀x R(x, y):** there is one y that works for every x. A single witness must serve all x. “There is a problem on the list that every student has solved” — much stronger.

Think of a two-player game. When you read a quantifier from left to right, ∀ means the opponent chooses any value, and ∃ means you respond with a value after seeing the opponent's choice. Thus ∀x ∃y lets you respond after x is known, while ∃y ∀x commits you first. If switching the first two quantifiers were always allowed, the two statements would be equivalent; the identity relation on a two-element domain is a one-line counterexample. On {1, 2} with R(x, y) meaning x = y, ∀x ∃y R(x, y) is true (respond y = x), but ∃y ∀x R(x, y) is false because no single y equals both 1 and 2. Switching **adjacent identical** quantifiers is harmless: ∀x∀y is the same as ∀y∀x, and ∃x∃y is the same as ∃y∃x.

### Negating quantifiers

Push a negation through a quantifier by swapping ∀ ↔ ∃ and negating the body:

- ¬∀x P(x) ≡ ∃x ¬P(x): “not all pass” means “at least one fails”. One counterexample destroys a universal claim.
- ¬∃x P(x) ≡ ∀x ¬P(x): “no one passes” means “everyone fails”.
- ¬∀x ∃y R(x, y) ≡ ∃x ∀y ¬R(x, y).
- ¬∃y ∀x R(x, y) ≡ ∀y ∃x ¬R(x, y).

The rule repeats through any number of nested quantifiers. Notice that negation flips the order of dependency too: when false, ∀x∃y breaks at some special x for which every y fails. This is why a counterexample to a ∀∃ claim often has the shape “here is an x, and no y works for it.”

**Try it — play the quantifier game.** The grid is a relation R(x, y) over a small domain. Start with the identity preset x = y and statement ∃y∀x (the widget's shared-witness mode) — it is false while the opposite order ∀x∃y is true. Now switch to the less-than preset x < y on domain {1, 2, 3}: does some single y satisfy x < y for every x? No, so ∃y∀x fails, yet ∀x∃y still holds because each x can pick a larger y. Flip cells to build your own relation and watch the explanation name the witness or the counterexample.

\`\`\`widget
{"kind":"quantifiers","variant":"shared"}
\`\`\`

**Quick self-check.** Translate “Not every student passed every exam” into logic. The negation applies to ∀ students, flipping it to “there exists a student” and then to “there exists an exam” inside, giving ∃s ∃e (student s did not pass exam e). A common wrong answer is ∀s ∃e (s did not pass e), which says every student failed at least one exam — similar English, different statement. Also check the negation of “Some student passed every exam”: ∃s∀e Pass(s, e) negates to ∀s∃e ¬Pass(s, e), meaning every student failed at least one exam.`,
      },
      {
        title: "Direct proof, contrapositive, contradiction and induction",
        body: `A **proof** is a finite chain of justified steps from definitions and assumptions to a conclusion. Discrete mathematics uses a small, reliable toolkit; most exam proof questions ask which technique applies or which step of a proposed proof breaks.

### Direct proof, counterexample and existence

To prove an implication **p → q directly**, assume p is true and derive q using definitions and previously proved facts. Example: if n is even, then n² is even. Assume n = 2k for an integer k; then n² = 4k² = 2(2k²), which is twice an integer, hence even.

Not every statement is an implication. To prove a **universal** statement ∀x P(x), take an arbitrary x (not a special one) and prove P(x); the argument must work for every allowed value. To disprove a universal statement, exhibit one **counterexample**. To prove an **existential** statement ∃x P(x), constructing one witness x and verifying P(x) is enough. To disprove it, prove the universal negation ∀x ¬P(x).

A **biconditional** p ↔ q requires both directions: assume p and derive q, then assume q and derive p. Writing “the converse is similar” is fine only when you actually have the converse argument; each direction uses different assumptions.

### Contrapositive and contradiction

Proving the **contrapositive** proves the original because p → q ≡ ¬q → ¬p. Example: “If n² is even, then n is even.” The direct route is awkward, but the contrapositive says “if n is odd, then n² is odd.” Assume n = 2k + 1; then n² = 4k² + 4k + 1 = 2(2k² + 2k) + 1, odd. Done.

**Proof by contradiction** assumes the negation of the whole claim and derives a statement known to be false (often a contradiction of the form r ∧ ¬r or something impossible like 0 = 1). To prove p → q by contradiction, assume p ∧ ¬q and derive a contradiction. To prove √2 is irrational, suppose √2 = a/b in lowest terms; squaring gives a² = 2b², so a is even, say a = 2k; substituting gives 4k² = 2b², so b² = 2k², making b even too. Then a and b share a factor 2, contradicting “lowest terms”. Therefore no such fraction exists.

Contradiction and contrapositive are close relatives. Contrapositive is usually cleaner when you can directly prove ¬q → ¬p; contradiction is natural when you need to use both p and ¬q together, or when the statement has no convenient implication shape (“there are infinitely many primes”).

### Induction and strong induction

**Mathematical induction** proves a statement P(n) for all integers n ≥ n₀ in two steps. The **base case** verifies P(n₀). The **inductive step** assumes P(k) for some arbitrary k ≥ n₀ (the inductive hypothesis) and proves P(k + 1). Together they cover every n ≥ n₀ like a row of falling dominoes.

Example: prove 1 + 3 + 5 + ⋯ + (2n − 1) = n² for n ≥ 1. Base: n = 1 gives 1 = 1². Inductive step: assume the sum of the first k odd numbers is k². Then the sum of the first k + 1 odd numbers is k² + (2(k + 1) − 1) = k² + 2k + 1 = (k + 1)², which is the claimed formula for k + 1. The hypothesis is used inside the algebra, and the base case anchors the chain.

**Strong induction** assumes P(n₀), P(n₀ + 1), …, P(k) all hold and proves P(k + 1). It is equivalent in logical power to ordinary induction, but it is more convenient when the next case depends on several earlier cases, such as factoring every integer n ≥ 2 into primes or the recurrence for matchings in a path. Common induction errors are forgetting the base case, assuming P(k + 1) instead of P(k), proving the step only for k = 1, or using the statement for a smaller case that is not covered by the hypothesis. Starting at n₀ = 5? Then induction proves nothing about n = 2 — the base case must match the claimed range.

**Try it — assemble proofs like a chain.** Shuffle the steps of the contrapositive proof, then check your order. Read each step as an implication: the first line must state the assumption, every later line must depend only on earlier lines, and the last line must explicitly link the contrapositive back to the original claim.

\`\`\`widget
{"kind":"proofsort","preset":"contrapositive"}
\`\`\`

Now switch to the induction preset and place the base case first, then the hypothesis, then the step that adds the next term, and finally the conclusion. Ask yourself: which line would be invalid if the inductive hypothesis were deleted? Then try the infinite-primes contradiction and notice that the final step does not just say “impossible” — it says which earlier assumption is contradicted.

**Quick self-check.** Which proof method fits “If a graph has a vertex of odd degree, it has another vertex of odd degree”? A direct proof via the handshake identity works: the sum of all degrees is twice the number of edges, an even number, so odd-degree vertices must come in pairs. Which fits “There is no largest prime”? Contradiction (suppose finitely many, multiply them and add 1). Which fits “Every n ≥ 2 can be written as a product of primes”? Strong induction. Choosing the technique is half the answer in GATE proof questions; also remember that one counterexample is a complete disproof, while checking ten examples is not a proof.`,
      },
      {
        title: "Sets, Venn regions and inclusion–exclusion",
        body: `A **set** is a collection of distinct objects called its elements. We describe it by listing (A = {1, 2, 3}), by a defining property (B = {n ∈ ℤ : n is even}), or by a rule. The **cardinality** |A| is the number of elements; the **empty set** ∅ has 0 elements; the **universal set** U contains every object under discussion. Order and repetition in a roster do not matter: {1, 2} = {2, 1} = {1, 1, 2}.

Two levels of membership are constantly confused:

| Statement | Meaning | How to disprove it |
|---|---|---|
| x ∈ A | x itself is one of the elements of A | show x is not in the list/property |
| A ⊆ B | every element of A is also in B | exhibit one x ∈ A with x ∉ B |
| A ⊂ B | A ⊆ B and A ≠ B (proper subset) | show A ⊆ B and some b ∈ B is not in A |

Always remember ∅ ⊆ A for every set A, and A ⊆ A for every A. Also {1} ∈ {1, 2} is false while {1} ⊆ {1, 2} is true — the left set contains the number 1, while {1} is a set, not an element of {1, 2} unless the set was written {{1}, 2}.

### Building new sets

The **power set** P(A) is the set of all subsets of A, including ∅ and A itself. If |A| = n, then |P(A)| = 2ⁿ because each element independently faces an in-or-out choice. For A = {1, 2, 3}, P(A) has 8 sets: ∅, three singletons, three pairs and {1, 2, 3}. The **Cartesian product** A × B is the set of ordered pairs (a, b) with a ∈ A and b ∈ B, and |A × B| = |A|·|B|. Pairs are ordered: (1, 2) ≠ (2, 1).

Set operations combine sets just as connectives combine truth values:

- **Union** A ∪ B: elements in A or B (or both). In logic it matches inclusive OR.
- **Intersection** A ∩ B: elements in both A and B. It matches AND.
- **Difference** A − B: elements in A that are not in B; A − B = A ∩ B′ where B′ = U − B is the complement.
- **Symmetric difference** A ⊕ B = (A − B) ∪ (B − A): elements in exactly one of A, B. It matches XOR.

Sets obey distributive, associative, commutative and absorption laws; the ones worth memorising cold are **De Morgan's laws**: (A ∪ B)′ = A′ ∩ B′ and (A ∩ B)′ = A′ ∪ B′, together with A ∪ (B ∩ C) = (A ∪ B) ∩ (A ∪ C) and A ∩ (B ∪ C) = (A ∩ B) ∪ (A ∩ C). A Venn diagram with three sets has 2³ = 8 elementary regions, one for each combination of “inside/outside A, B, C”. Every set expression is a truth condition on those three bits, so you can always test an identity by checking regions instead of guessing.

### Counting what is in a union

Adding cardinalities double-counts overlaps. For two finite sets, **inclusion–exclusion** corrects exactly:

|A ∪ B| = |A| + |B| − |A ∩ B|.

For three sets, add the singles, subtract the pairwise overlaps, then add back the triple overlap because elements in all three were added three times and subtracted three times:

|A ∪ B ∪ C| = |A| + |B| + |C| − |A ∩ B| − |A ∩ C| − |B ∩ C| + |A ∩ B ∩ C|.

Equivalently, the number of elements lying outside every set is |U| − |A ∪ B ∪ C| when all sets live in U. For example, if 25 students pass maths, 20 pass physics, 10 pass both and there are 40 students in total, then 25 + 20 − 10 = 35 pass at least one, leaving 5 who pass neither.

**Try it — shade the truth set.** The diagram tracks three sets A, B, C and all eight regions, including the outside region ∅. The target is ((A ∪ B) ∩ C): predict which regions should light up before clicking, then select every region where the expression is true and press check. Afterwards switch the target to (A ∪ B ∪ C)′ and verify De Morgan's law: being outside all three is the same as being in A′, B′ and C′ at once.

\`\`\`widget
{"kind":"venn","expr":"union-cap-c"}
\`\`\`

**Quick self-check.** How many subsets of a 10-element set contain a fixed element x? Fix x inside, and each of the other 9 elements is independently in or out: 2⁹ = 512. How many contain x or do not? All 2¹⁰; no need for inclusion–exclusion on complementary conditions. For a tricky three-set count, draw the Venn regions, label the innermost overlap first, and fill outward rather than plugging into the formula blindly.`,
      },
      {
        title: "Cardinality, countability and Cantor's diagonal",
        body: `For finite sets, “same size” means a bijection (one-to-one pairing) exists. For infinite sets we are not allowed to count, so **bijection becomes the definition**: sets A and B have the same cardinality, written |A| = |B|, exactly when there is a bijection f : A → B. We write |A| ≤ |B| if there is an injection A → B, and |A| < |B| if an injection exists but no bijection does. If both |A| ≤ |B| and |B| ≤ |A|, the Schröder–Bernstein theorem guarantees a bijection, so the comparison behaves like ordinary numbers.

### Countably infinite sets

A set is **countably infinite** when it can be paired with the natural numbers ℕ = {0, 1, 2, …}; equivalently, its elements can be listed in a sequence a₀, a₁, a₂, … with every element appearing eventually. A set that is finite or countably infinite is called **countable**.

- **Integers ℤ** are countable, even though they stretch in both directions: list 0, 1, −1, 2, −2, 3, −3, ….
- **Ordered pairs ℕ × ℕ** are countable by ranging over diagonals where i + j is constant: (0,0); (1,0), (0,1); (2,0), (1,1), (0,2); and so on. Every pair has finite i + j, so it appears after finitely many diagonals.
- **Rationals ℚ** are countable: write non-negative fractions p/q in a grid (p and q non-negative, q > 0), walk the diagonals, and skip entries that repeat a value already listed or have q = 0. Every rational appears, so the list is a surjection from ℕ; deleting duplicates gives an enumeration. Negative rationals are handled by interleaving sign as with ℤ.
- **Finite binary strings** are countable: list the empty string, then all 2¹ strings of length 1, then all 2² of length 2, and so on. Each length contributes finitely many strings, so the concatenation of these finite blocks is a sequence covering every string.

Closure facts are useful in GATE questions: every subset of a countable set is countable; the union of two countable sets is countable; more generally, a countable union of countable sets is countable (walk an infinite grid of blocks and diagonalise, or use ℕ × ℕ). This is why the set of finite strings over any finite alphabet, the set of all finite programs, and the set of all integer polynomials are countable.

### Uncountable sets and diagonalisation

A set that cannot be listed is **uncountable**. The open interval (0, 1) is uncountable; so is the set of real numbers. **Cantor's diagonal argument:** suppose every real in (0, 1) appeared in a list x₀, x₁, x₂, …. Write each xᵢ as a decimal 0.dᵢ₁dᵢ₂dᵢ₃…. Build a new decimal y = 0.e₁e₂e₃… by choosing eᵢ ≠ dᵢᵢ, using only the digits 1 and 2. Then y differs from every listed xᵢ in position i, so y is not in the list, contradicting completeness. Choosing digits 1 and 2 avoids the ambiguity 0.4999… = 0.5000…; every real has at least one expansion not ending in all 9s, and a 1/2-only expansion can never be the all-9s version.

A second route shows the **power set** P(ℕ) is uncountable and, in fact, larger than ℕ. Elements of P(ℕ) correspond to infinite binary sequences (bit i says whether i belongs to the subset), which are infinite strings, not finite ones. Cantor's theorem says there is no surjection from any set A onto P(A): given any proposed pairing f, form the diagonal set D = {a ∈ A : a ∉ f(a)}. If D = f(d) for some d, then d ∈ D exactly when d ∉ f(d) = D, a contradiction. Therefore P(ℕ) is uncountable.

Perspective: ℵ₀ is the cardinality of ℕ; the reals have the uncountable cardinality c. There are as many rationals as natural numbers despite apparent density, and there are more reals in any interval than all rationals combined. For the exam, remember the concrete classifications: ℤ, ℕ × ℕ, ℚ, finite strings, finite subsets of ℕ, and algebraic numbers are countable; ℝ, (0, 1), P(ℕ), infinite binary strings, and the set of all real-valued functions on ℕ are uncountable.

**Try it — a bijection is a perfect pairing.** For equal finite sets, a bijection is nothing more than a perfect pairing: every input has a unique output and every output is used. Choose 4 inputs and 4 outputs, hit “spread”, then click an input to redirect its arrow and watch injectivity and surjectivity change. Set the codomain to 3 and see why no function from 4 inputs to 3 outputs can be both injective and surjective — the finite shadow of the pigeonhole principle, and exactly the “pairing both ways” idea that defines countability with ℕ.

\`\`\`widget
{"kind":"function","m":4,"n":4}
\`\`\`

**Quick self-check.** Is the set of all subsets of ℕ that are finite countable? Yes: each finite subset is a finite set of naturals, and those can be listed by size then lexicographically (or paired via a finite-string-like encoding, since each subset has a largest element and is a finite set of pairs). Is the set of all subsets of ℕ countable? No: that is P(ℕ), uncountable as shown above. The difference between finite subsets and all subsets is precisely finite strings (countable) versus infinite binary sequences (uncountable), a classic GATE distinction.`,
      },
      {
        title: "Relations, closures and equivalence classes",
        body: `A **binary relation** R on a set A is a subset of A × A: a collection of ordered pairs (a, b). We write a R b for (a, b) ∈ R. Relations describe “who is connected to whom” — equality, less-than, divisibility, same-remainder modulo 5, reachability in a network. Three representations are interchangeable: a set of ordered pairs, an |A| × |A| **adjacency (Boolean) matrix** with a 1 in row a, column b when a R b, and a **directed graph** with an arrow a → b for each pair. The matrix view is especially useful for checking properties one row or column at a time.

### Five properties, read from quantifiers

Let R be a relation on A (assume A is non-empty when testing reflexivity):

| Property | Formal condition | Intuition |
|---|---|---|
| Reflexive | ∀a ∈ A, (a, a) ∈ R | every element relates to itself; diagonal of matrix all 1s |
| Irreflexive | ∀a ∈ A, (a, a) ∉ R | no element relates to itself; diagonal all 0s |
| Symmetric | ∀a, b, (a, b) ∈ R → (b, a) ∈ R | every arrow has a return arrow; matrix is symmetric |
| Antisymmetric | ∀a, b, (a, b) ∈ R ∧ (b, a) ∈ R → a = b | two-way arrows only between equal elements |
| Transitive | ∀a, b, c, (a, b) ∈ R ∧ (b, c) ∈ R → (a, c) ∈ R | you can shortcut any two-step chain |
| Asymmetric | ∀a, b, (a, b) ∈ R → (b, a) ∉ R | no pair relates in either/both direction both ways; implies irreflexive |

Two common traps. First, **not symmetric** is weaker than **antisymmetric**: antisymmetry forbids a two-way pair of distinct elements, while “not symmetric” only says some arrow lacks its reverse. The relation “divides” on {1, 2, 4} is anticommutative in this sense: 1 | 2 but 2 does not divide 1; it is not symmetric, and indeed it is antisymmetric (if a | b and b | a for positive integers then a = b). Second, the **equality relation** is reflexive, symmetric, antisymmetric and transitive all at once — symmetry and antisymmetry are not opposites. The **empty relation** on a non-empty set is symmetric, antisymmetric and transitive, but not reflexive. Reflexivity and irreflexivity are exact opposites; symmetry and asymmetry are not.

### Closures

A **closure** of R with respect to a property is the smallest relation containing R that has that property (intersection of all relations containing R with the property).

- **Reflexive closure:** R ∪ {(a, a) : a ∈ A}. Add exactly the missing diagonal pairs.
- **Symmetric closure:** R ∪ R⁻¹, where R⁻¹ = {(b, a) : (a, b) ∈ R}. Add the reverse of every off-diagonal pair.
- **Transitive closure R⁺:** add (a, c) whenever there is a directed path of length ≥ 1 from a to c in R. Equivalently R ∪ R² ∪ R³ ∪ …, where R² = R ∘ R. Matrix powers with Boolean arithmetic compute it; repeated squaring or Floyd–Warshall is efficient for large sets. The **reflexive–transitive closure** R* allows paths of length 0 as well, so it adds the diagonal.

Closures can force chains: if (1, 2) and (2, 3) are in R, transitivity forces (1, 3); if (2, 1) is also present, it forces (3, 1) and (2, 2), (3, 3) through combined steps. Always compute transitive closure on the whole relation, not just on the original pairs once.

### Equivalence relations and partitions

A relation that is **reflexive, symmetric and transitive** is an **equivalence relation**. Its **equivalence class** of a is [a] = {x ∈ A : x R a}. Classes are either identical or disjoint: if c ∈ [a] ∩ [b], then a R c and b R c, so symmetry gives c R b and transitivity gives a R b, hence [a] = [b]. Every element belongs to its own class by reflexivity. Therefore the classes form a **partition** of A — a collection of non-empty, pairwise disjoint subsets whose union is A.

The converse also holds: every partition defines an equivalence relation by declaring two elements related when they lie in the same block. This one-to-one correspondence between equivalence relations and partitions is a favourite GATE idea. Examples: congruence modulo m partitions ℤ into m classes of equal remainders; “same parity” gives two classes (odd, even); “same first letter” partitions words by initial; equality gives singleton classes; the universal relation gives one class; the empty relation is not reflexive and so is not an equivalence relation on a non-empty set. **Counting** equivalence relations on an n-element set is counting partitions, the Bell number Bₙ; partitions into exactly k classes are counted by the Stirling number S(n, k), developed later.

**Try it — inspect a relation as a matrix.** Load the same-parity preset: it is an equivalence relation with classes {1, 3} and {2, 4}. Click each property chip to see the witness cells highlighted; click individual cells to break symmetry or transitivity and watch the verdicts update. Then run “transitive closure” after creating a chain and see the shortcut pairs added. Switch to x ≤ y to see a reflexive, antisymmetric, transitive relation (a partial order) that is not symmetric, and to x = y to see symmetry and antisymmetry together.

\`\`\`widget
{"kind":"relation","preset":"parity"}
\`\`\`

**Quick self-check.** On A = {1, 2, 3}, how many pairs must a relation contain to be reflexive? At least 3, the diagonal pairs (1,1), (2,2), (3,3). If a relation is symmetric and contains (1, 2), what else must it contain? (2, 1) — that is one extra pair, and transitivity with itself yields nothing new unless other pairs combine. What are the equivalence classes of congruence mod 4 on {0, 1, 2, 3, 4, 5, 6}? {0, 4}, {1, 5}, {2, 6}, {3}.`,
      },
      {
        title: "Partial orders, Hasse diagrams, lattices and Boolean algebra",
        body: `A **partial order** is a relation R on A that is **reflexive, antisymmetric and transitive**. The pair (A, R) is a **partially ordered set**, or poset; we usually write a ≼ b instead of a R b. “Partial” means some pairs may be **incomparable**: neither a ≼ b nor b ≼ a. If every pair is comparable, the order is a **total order** (linear order), such as ≤ on the integers or ⊆ on the power set of a one-element set. Subset inclusion on P({1, 2, 3}) is partial, not total: {1} and {2} are incomparable.

Standard examples: (ℤ, ≤); (positive integers, divisibility |), where a ≼ b iff a divides b; (P(S), ⊆); the divisor lattice of n where x ≼ y iff x divides y. Notice that divisibility is reflexive (a | a), antisymmetric for positive integers (a | b and b | a imply a = b), and transitive.

### Hasse diagrams and special elements

The **Hasse diagram** of a finite poset draws elements as points with larger elements above smaller ones, and joins covers only: x is covered by y (x ⋖ y) when x ≺ y and no z lies strictly between them. Reflexive loops and transitive shortcuts are omitted because they can be read off from paths upward. Example: the Hasse diagram of P({a, b, c}) is a cube's skeleton: ∅ at the bottom, three singletons in the next layer, three pairs above them, {a, b, c} at the top; the edge from ∅ to {a, b} is omitted because it is already implied by ∅ ⊆ {a} ⊆ {a, b}.

Be precise about four words that look similar:

- **Minimal:** no element is strictly below it. **Maximal:** no element is strictly above it. There can be several of each.
- **Least (bottom, 0):** below or equal to every element. **Greatest (top, 1):** above or equal to every element. If they exist, they are unique and must be the only minimal/maximal element respectively.

In the poset ({2, 3, 6, 12}, divisibility), 2 and 3 are both minimal and incomparable, 12 is the only maximal element and also the greatest. In a poset of two incomparable elements a, b, both are maximal, and there is no greatest element. “Maximal” is a local statement (nothing above), “greatest” is a global statement (above everything); conflating them is a classic exam trap. Analogous definitions hold for minimum/least.

For a subset S of a poset, an **upper bound** of S is an element above every member of S; a **lower bound** is below every member. A **least upper bound** (lub, sup, **join**) is an upper bound that is ≤ every other upper bound. A **greatest lower bound** (glb, inf, **meet**) is a lower bound that is ≥ every other lower bound. When they exist, meet and join are unique by antisymmetry. Notation: a ∧ b = meet, a ∨ b = join — note that these symbols match set intersection/union and propositional AND/OR, which is not an accident.

### Lattices, distributivity and Boolean algebras

A **lattice** is a poset in which every pair of elements has a meet and a join. Every non-empty finite lattice has a bottom 0 (meet of all elements) and top 1 (join of all elements). In a lattice the operations satisfy absorption, idempotence, commutativity and associativity; a lattice is **distributive** when meet distributes over join (and equivalently join over meet):

a ∧ (b ∨ c) = (a ∧ b) ∨ (a ∧ c).

A **Boolean algebra** is a distributive lattice with bottom 0, top 1, and a **complement** a′ for every element satisfying a ∧ a′ = 0 and a ∨ a′ = 1. In a distributive lattice complements are unique (if a′ and a″ both worked, a′ = a′ ∨ (a ∧ a″) = (a′ ∨ a) ∧ (a′ ∨ a″) = a′ ∨ a″ and symmetrically a″ ≤ a′). A complemented lattice without distributivity can have multiple complements, so all the axioms matter.

The two models to know:

- **Power set lattice (P(S), ⊆):** meet is ∩, join is ∪, 0 = ∅, 1 = S, complement is S − A. It is a Boolean algebra with 2^{|S|} elements; distributive laws are exactly set distributivity. It is the canonical finite Boolean algebra.
- **Divisor lattice Dₙ** of positive divisors of n, ordered by divisibility: meet is gcd, join is lcm, bottom 1, top n. It is distributive. It is a Boolean algebra exactly when n is **squarefree** (product of distinct primes). For n = 30 = 2·3·5, D₃₀ has 8 divisors and is isomorphic to P({2, 3, 5}): each divisor corresponds to its set of prime factors, gcd is intersection of prime sets and lcm is union. For n = 12 = 2²·3, the divisors are 1, 2, 3, 4, 6, 12; element 2 has no complement because a complement x would need gcd(2, x) = 1 (so x is odd) and lcm(2, x) = 12 (impossible since x ∈ {1, 3}). Still distributive and still has 0 and 1, but not Boolean.

Two consequences worth quoting: in a distributive lattice each element has at most one complement, and every finite Boolean algebra has 2ᵏ elements for some k (it is isomorphic to the power set of its atoms — minimal non-zero elements). A finite lattice with 6 elements can look like a lattice but cannot be Boolean, since 6 is not a power of 2.

**Try it — meet, join and complements live.** In D₁₂ click 4 and 6: the widget reports meet = gcd(4, 6) = 2 and join = lcm(4, 6) = 12, highlighting the cover path through the diagram. Click 2 and inspect its complement check: none exists. Now switch n to 30; every element acquires a unique complement and the badge changes to “Boolean algebra ✓” with 8 = 2³ elements. Try n = 8 to see a chain (four divisors) that is a lattice but not complemented, and n = 6 to see a 4-element Boolean algebra.

\`\`\`widget
{"kind":"lattice","n":12}
\`\`\`

**Quick self-check.** In (P({1, 2, 3, 4}), ⊆), what is the meet and join of {1, 2} and {2, 3}? Meet {2}, join {1, 2, 3}; complement of {1, 2} is {3, 4}. How many elements does a Boolean algebra with 4 atoms have? 2⁴ = 16. In D₁₈, is 6 the meet of 12 and 18? D₁₈ has divisors 1, 2, 3, 6, 9, 18 (12 is not a divisor of 18), so use elements inside D₁₈: meet(6, 9) = gcd(6, 9) = 3 and join(6, 9) = lcm(6, 9) = 18. Is D₁₈ Boolean? No — 18 = 2·3² is not squarefree, so it has 6 divisors (not a power of 2) and 3 has no complement.`,
      },
      {
        title: "Functions, composition and counting mappings",
        body: `A **function** f : A → B is a rule assigning to each element a ∈ A exactly one element f(a) ∈ B. The set A is the **domain**, B is the **codomain**, the **image** (or range) is f(A) = {f(a) : a ∈ A} ⊆ B, and the **preimage** of b is f⁻¹({b}) = {a ∈ A : f(a) = b}. The codomain is the allowed output set; the image is the set actually hit. Repetition of outputs is allowed and unused outputs are allowed — a function is not required to be “onto” or collision-free unless we say so. For example f : ℝ → ℝ, f(x) = x² has image [0, ∞); it never outputs −1 even though −1 is in the codomain. A constant function sends every input to one fixed value; the identity function id_A(a) = a sends each element to itself.

Two views are useful to keep side by side. As a relation, f ⊆ A × B must satisfy **totality** (every a ∈ A appears in exactly one pair) and **single-valuedness** (no a appears with two different outputs). Its adjacency matrix has exactly one 1 in every row. A relation can have rows with zero or several 1s; that is the entire difference between a relation and a function.

### Injective, surjective, bijective

Let f : A → B. Then:

- **Injective (one-to-one):** f(a₁) = f(a₂) implies a₁ = a₂. Equivalently, distinct inputs always have distinct outputs; every output in the image has exactly one preimage. Proof template: assume f(x) = f(y) and derive x = y.
- **Surjective (onto):** for every b ∈ B there exists a ∈ A with f(a) = b. Equivalently, image f(A) = B; every codomain element has at least one preimage.
- **Bijective:** both injective and surjective. Each element of B has exactly one preimage, so the arrows form a perfect pairing between A and B.

A bijection has a two-sided **inverse** function f⁻¹ : B → A defined by f⁻¹(b) = the unique a with f(a) = b. Conversely, a function has an inverse iff it is bijective. If f : A → B and g : B → C are bijections, then g ∘ f is a bijection and (g ∘ f)⁻¹ = f⁻¹ ∘ g⁻¹ — the order reverses.

For finite sets of sizes |A| = m and |B| = n, the Pigeonhole Principle gives quick obstructions: if m > n, two inputs must share an output, so f cannot be injective; if m < n, at most m outputs can be hit, so f cannot be surjective. Consequently, when m = n, the three properties collapse: **injective ⇔ surjective ⇔ bijective**. This equivalence is special to finite sets: f : ℕ → ℕ, f(n) = 2n is injective but not surjective; g(n) = ⌊n/2⌋ is surjective but not injective; yet both sets have the same cardinality. On infinite sets, “same size” is defined by existence of some bijection, not by this equivalence.

### Counting functions between finite sets

Let A have m elements and B have n elements. The number of functions A → B is **nᵐ**, because each of the m inputs independently chooses one of n outputs.

- **Injective functions:** choose the images of the inputs one at a time without repeating: n(n − 1)⋯(n − m + 1) = n!/(n − m)! = P(n, m) when m ≤ n, and 0 when m > n.
- **Bijections:** only when m = n, and then m! = P(m, m).
- **Surjective functions:** counted by inclusion–exclusion (developed with Stirling numbers later): for i = 0, …, n, exclude the i missing outputs, giving Σᵢ (−1)ⁱ C(n, i)(n − i)ᵐ. Equivalently n! S(m, n), where S(m, n) partitions the m inputs into n nonempty unlabelled fibres and n! matches those blocks to the n outputs.
- **Neither / exactly one property:** count directly or use total minus the union of cases; drawing a two-circle picture with “collisions” and “missed outputs” prevents double subtraction.

### Composition

For f : A → B and g : B → C, (g ∘ f)(x) = g(f(x)). Composition is associative. The basic implications run in one direction:

- If g ∘ f is injective, then f is injective (if f(x) = f(y), applying g gives g(f(x)) = g(f(y)), so x = y). It does **not** force g to be injective — g may collide on outputs that f never uses.
- If g ∘ f is surjective, then g is surjective (every c ∈ C is hit as g(f(a)); b = f(a) witnesses it). It does **not** force f to be surjective.
- If f and g are both injective, then g ∘ f is injective; if both are surjective, then g ∘ f is surjective. The converses of the first two bullets fail: f(x) = x on {1} and g constant on {1, 2} gives a constant (therefore non-injective) composition; swapping roles with non-surjective pieces shows the other trap.

**Try it — watch collisions and missed outputs.** With 4 inputs and 3 outputs, click “constant” to see a function with three missed outputs; click “collide” for extra collisions; then cycle inputs to try to remove collisions. The counters show all functions 3⁴ = 81, injections P(3, 4) = 0 (too many inputs), surjections 36, bijections 0. Switch the codomain to 4: injections become 24, surjections 24 and bijections 24 — all three coincide for equal finite sizes. Switch domain to 3 and codomain 4 to see injections 24 but surjections 0.

\`\`\`widget
{"kind":"function","m":4,"n":3}
\`\`\`

**Quick self-check.** Let f : {1, 2, 3} → {a, b} be f(1) = a, f(2) = a, f(3) = b. Is f injective? No (1 and 2 collide). Surjective? Yes (both a and b are hit). How many functions from a 5-element set to a 2-element set? 2⁵ = 32. How many are surjective? All except the two constant functions, 32 − 2 = 30; the inclusion–exclusion formula gives 2⁵ − C(2,1)·1⁵ = 32 − 2 = 30. Can a composition g ∘ f be surjective while f is not? Yes: f : {1, 2} → {1, 2, 3} with f(1) = 1, f(2) = 2, then g : {1, 2, 3} → {1, 2} with g(1) = 1, g(2) = 2, g(3) = 1; g ∘ f is surjective even though f misses 3.`,
      },
      {
        title: "Groups, monoids, subgroups and Lagrange's theorem",
        body: `A **binary operation** ∗ on a non-empty set G assigns to every ordered pair (a, b) an element a ∗ b ∈ G. Closure is part of saying ∗ is an operation. The axioms then arrive in layers:

| Structure | Axioms | Missing ingredient |
|---|---|---|
| **Semigroup** | closure, associativity: (a ∗ b) ∗ c = a ∗ (b ∗ c) | no identity required |
| **Monoid** | semigroup + identity e with e ∗ a = a ∗ e = a | inverses may be missing |
| **Group** | monoid + for every a there is b with a ∗ b = b ∗ a = e | — |
| **Abelian group** | group + commutativity a ∗ b = b ∗ a | — |

A **left identity** satisfies e ∗ a = a for all a; a right identity satisfies a ∗ e = a. If an identity exists and is two-sided it is unique: if e and e′ are both identities, e = e ∗ e′ = e′. Inverses in a group are unique, and cancellation holds: a ∗ b = a ∗ c implies b = c; b ∗ a = c ∗ a implies b = c. Order matters in non-abelian groups: (a ∗ b)⁻¹ = b⁻¹ ∗ a⁻¹, not a⁻¹ ∗ b⁻¹.

### Examples that separate the axioms

- **(ℤ, +)** is an abelian group: identity 0, inverse −a. **(ℕ, +)** is only a monoid if 0 ∈ ℕ (identity 0, no additive inverses for positive integers); it is not a group.
- **(ℤₙ, + mod n)** is an abelian group with identity 0; inverse of a is n − a (mod n).
- **(ℤₚ*, × mod p)** for prime p is an abelian group with identity 1; every non-zero residue has an inverse because p is prime (found by extended Euclid / Fermat). For **composite** n, the non-zero residues mod n are not closed under inverse: in **ℤ₈ under ×**, 2 has no inverse because 2b mod 8 is always even, never 1. It is a monoid (identity 1, associative) but not a group.
- **(S₃, ∘)**, the six permutations of {1, 2, 3} under composition, is a group of order 6 but **not abelian**: the transposition (12) followed by the cycle (123) differs from the reverse order. Any permutation group is non-abelian once n ≥ 3.
- **V₄ = {1, 3, 5, 7} under multiplication mod 8** is an abelian group of order 4 in which every element squares to 1. It is not cyclic because no single element generates all four; it is isomorphic to ℤ₂ × ℤ₂.
- **Sets under union** form a monoid with identity ∅ (no inverses except ∅); sets under symmetric difference form an abelian group with identity ∅ where every element is its own inverse. Same underlying set, different operations, different structures.
- **Strings over an alphabet under concatenation** form a monoid with identity the empty string; it is not commutative (ab ≠ ba).

### Order, subgroups, cyclic groups and Lagrange

The **order of a group** |G| is its number of elements. The **order of an element** a ∈ G is the smallest positive integer k with aᵏ = e (if none exists the element has infinite order). In any finite group every element has finite order: the powers a, a², a³, … repeat, and cancellation yields aᵏ = e for some k ≤ |G|.

A non-empty subset H ⊆ G is a **subgroup**, written H ≤ G, if H is a group under the same operation. Criterion: H is a subgroup iff H is nonempty and closed under the operation and inverses (h, k ∈ H ⇒ hk ∈ H and h⁻¹ ∈ H). Equivalently for finite G, a nonempty subset closed under the operation is already a subgroup. Every group has the trivial subgroups {e} and G itself. Examples in ℤ₆: {0, 3} and {0, 2, 4} are subgroups of sizes 2 and 3.

A group is **cyclic** if some element g generates it: G = ⟨g⟩ = {gᵏ : k ∈ ℤ}. The generated subgroup ⟨g⟩ consists of powers of g; if g has order m, then |⟨g⟩| = m and ⟨g⟩ = {e, g, g², …, gᵐ⁻¹}. ℤ₆ is cyclic (1 and 5 each generate it; 2 has order 3, 3 has order 2). ℤ₅* is cyclic of order 4 generated by 2: 2, 4, 3, 1. V₄ and S₃ are not cyclic. Every cyclic group is abelian, but the converse fails (V₄ is abelian, not cyclic).

**Lagrange's theorem:** if G is a finite group and H ≤ G, then |H| divides |G|. The proof partitions G into left cosets aH = {a ∗ h : h ∈ H}, one for each coset representative; distinct cosets are either equal or disjoint (if aH and bH share an element, b⁻¹a ∈ H and then aH = bH), and each coset has exactly |H| elements because left multiplication by a is a bijection. So |G| = [G : H]·|H|, where the index [G : H] is the number of cosets. Immediate corollaries: the order of every element divides |G|; a group of prime order has only {e} and G as subgroups and is cyclic; if H has order |G|/2 it is normal (two cosets). One caution: the converse of Lagrange fails in general — a group whose order is divisible by d need not have a subgroup of order d.

**Homomorphisms in one paragraph.** A map φ : G → H between groups is a homomorphism if φ(a ∗ b) = φ(a) ∘ φ(b). Then φ(e_G) = e_H and φ(a⁻¹) = φ(a)⁻¹ automatically; the kernel {g : φ(g) = e_H} is a subgroup of G and the image φ(G) is a subgroup of H. A bijective homomorphism is an isomorphism. Kernels are normal subgroups, and quotient groups G/N exist when N is normal (gNg⁻¹ = N for all g).

**Try it — classify an operation from its full table.** The lab starts with (ℤ₆, +). Guess its class before revealing anything, then inspect the table, element orders, inverses and subgroups. Switch to ℤ₈ under multiplication and watch the checker report “monoid” because 0, 2, 4, 6 lack inverses. Try S₃ and find non-commuting pairs. Try V₄ and verify every non-identity element has order 2 so no element generates the group, and ℤ₅* to see a cyclic multiplicative group.

\`\`\`widget
{"kind":"group","preset":"z6"}
\`\`\`

**Quick self-check.** Is ({1, 2, 3, 4}, × mod 5) a group? Yes — non-zero residues mod 5, order 4, cyclic generated by 2. Is ({0, 1, 2, 3}, × mod 4) a group? No: 2 has no inverse (2·0=0, 2·1=2, 2·2=0, 2·3=2 mod 4). Can a group of order 6 have an element of order 4? No — Lagrange says element order divides 6. Can a monoid fail commutativity but still be a group? Yes, S₃ is associative, has identity, has inverses, but is not commutative. Which axiom fails for strings under concatenation if you delete the empty string? Identity (and inverses already fail), so it becomes only a semigroup.`,
      },
      {
        title: "Permutations and combinations",
        body: `Before choosing any formula, answer four questions: **Are we choosing or arranging? Is order part of the outcome? Is repetition allowed? Are the objects distinct or of identical types?** Every counting mistake is usually a misread word in one of those questions, not an algebra error.

### Two basic rules

The **product rule** applies when a task splits into sequential stages: if stage 1 has r₁ outcomes and stage 2 has r₂ outcomes for each of those, the pair of stages has r₁r₂ outcomes. A 4-character PIN from digits has 10⁴ outcomes because each position independently contributes 10. The **sum rule** applies when the possibilities split into disjoint cases: if case 1 has r₁ outcomes and case 2 has r₂ outcomes and no outcome is in both, the total is r₁ + r₂. A word starting with A and a word starting with E are disjoint cases.

**Complement counting** counts the opposite and subtracts: number of valid outcomes = total − invalid, provided “invalid” is one well-defined event. “At least one” statements are almost always faster as total − none. Be careful when combining overlapping bad events: subtracting each bad count separately double-subtracts overlaps, which is where inclusion–exclusion enters.

### Permutations and arrangements

An **arrangement** treats order as part of the identity: ABC and CBA are different. For n distinct objects arranged in a row, there are **n!** orders. Choosing and arranging only r of them gives the **r-permutation**

**P(n, r) = n!/(n − r)! = n(n − 1)⋯(n − r + 1).**

When each position may independently repeat any of n symbols, there are **nʳ** strings of length r (a function from r positions to n symbols). When some objects are identical, divide by the factorials of the identical counts: the number of distinct arrangements of a multiset with n₁ copies of type 1, …, nₖ copies of type k is **n!/(n₁!n₂!⋯nₖ!)**. Example: BALLOON has 7 letters with L repeated twice and O repeated twice, so it has 7!/(2!·2!) = 5040/4 = 1260 distinct strings.

For **circular arrangements** of n distinct objects up to rotation, fix one object to kill rotational symmetry and arrange the remaining n − 1 around it: **(n − 1)!**. If reflections also count as the same (seating around an unoriented circle / bracelets of rotatable beads?), one usually divides by 2 when no arrangement is fixed by a reflection and n ≥ 3, giving (n − 1)!/2; for asymmetric decorations that is fine, but symmetric patterns require Burnside's lemma, so rely on the direct fix-one-object method unless reflections are explicitly identified.

**Blocks and gaps.** When certain items must be adjacent, tie them into one block, arrange the block with the others, then multiply by the internal arrangements of the block. Six people in a circle with A and B adjacent: treat (AB) as one unit with the other four people — five units in a circle give (5 − 1)! = 24 arrangements, and A, B can swap inside the block in 2 ways, so 48. When items must not be adjacent, first arrange the others, then choose gaps for the restricted items.

### Combinations and selections

A **combination** ignores order: choosing an r-element subset from n distinct objects gives the binomial coefficient

**C(n, r) = n!/(r!(n − r)!) = P(n, r)/r!.**

Why divide by r!? Start with ordered r-tuples, P(n, r); each unordered set has r! different orderings, all counted as separate tuples, so divide by r!. Key identities: C(n, r) = C(n, n − r) (choosing r is the same as leaving out n − r); C(n, 0) = C(n, n) = 1; Pascal's rule C(n, r) = C(n − 1, r − 1) + C(n − 1, r) (the chosen subset either contains a fixed element or it does not); Vandermonde Σᵢ C(m, i)C(n, r − i) = C(m + n, r) (choose r from two groups by splitting how many come from the first). Choosing r objects from n types with repetition allowed is **C(n + r − 1, r)**, derived next with stars and bars.

**Arrangements with restrictions: decide the case split first.** How many committees of 3 from 7 people? C(7, 3) = 35. With 5 women and 4 men, how many committees of 4 have at least one woman? Total C(9, 4) − all-men C(4, 4) = 126 − 1 = 125. How many 4-letter strings from the letters of BALLOON with no repeated letter? Choose 4 distinct letters from the 5 types and arrange: P(5, 4) = 120. The same phrase “4-letter strings” with repeats allowed would be 5⁴ unless the available multiplicity binds, so read carefully.

**Try it — predict the count under each switch.** Start with n = 7 kinds, r = 3, selections where order is ignored and repetition is forbidden: 35 committees, matching C(7, 3). Enter your guess first. Then switch **order matters** on: every unordered set splits into 3! = 6 orderings, so the count jumps to P(7, 3) = 210. Turn **repetition allowed** on while order is ignored: combinations with repetition C(7 + 3 − 1, 3) = C(9, 3) = 84. Turn order back on: 7³ = 343. Look at the first outcomes listed before revealing — the widget is literally listing what each formula counts.

\`\`\`widget
{"kind":"counting","n":7,"r":3,"ordered":false,"repeat":false}
\`\`\`

**Quick self-check.** In a race with 8 distinct runners, how many ways can the gold, silver and bronze medals be awarded? P(8, 3) = 8·7·6 = 336 (ordered). How many ways to choose a 3-person podium committee (no order)? C(8, 3) = 56. How many distinct strings can be formed from MISSISSIPPI (11 letters: M×1, I×4, S×4, P×2)? 11!/(1!·4!·4!·2!) = 34650. How many ways to seat 5 people around a round table? (5 − 1)! = 24. How many 5-letter strings using A, B, C with exactly two As? Choose positions for A: C(5, 2) = 10; fill the remaining 3 positions with B or C: 2³ = 8; total 80.`,
      },
      {
        title: "Stars and bars and the pigeonhole principle",
        body: `Suppose you distribute r identical candies among n distinct children. Only the counts (x₁, …, xₙ) matter, where xᵢ ≥ 0 and x₁ + ⋯ + xₙ = r. This is the equation form of **stars and bars**: represent the candies as r stars and separate the n children with n − 1 bars. A string with r stars and n − 1 bars, such as ★★|★||★★★, encodes x₁ = 2, x₂ = 1, x₃ = 0, x₄ = 3. The number of such strings is the number of ways to choose which r of the r + n − 1 positions hold stars:

**x₁ + ⋯ + xₙ = r with xᵢ ≥ 0 has C(r + n − 1, r) = C(r + n − 1, n − 1) solutions.**

Three variations cover almost every exam version:

- **Every box nonempty (xᵢ ≥ 1):** give each child one star first, leaving r − n stars to distribute freely; count **C(r − 1, n − 1)** if r ≥ n, else 0. Equivalently set yᵢ = xᵢ − 1 ≥ 0 and use the basic formula on r − n.
- **Choosing r items from n types with repetition:** each selection is a count vector (x₁, …, xₙ) of how many of each type are chosen, x₁ + ⋯ + xₙ = r, so the count is **C(n + r − 1, r)**. This is why C(7 + 3 − 1, 3) = 84 appears for 3 scoops from 7 flavours when repeats are allowed and order of scoops does not matter.
- **Upper bounds:** to impose xᵢ ≤ c for some boxes, subtract the solutions where a chosen box is at least c + 1: set xᵢ′ = xᵢ − (c + 1) and apply stars and bars to the reduced total. With several boxes exceeding bounds, use inclusion–exclusion over the boxes that violate. Example: x₁ + x₂ + x₃ = 10, xᵢ ≥ 0, x₁ ≤ 3. Total C(12, 2) = 66; bad x₁ ≥ 4 gives set y₁ = x₁ − 4, y₁ + x₂ + x₃ = 6 → C(8, 2) = 28; valid 66 − 28 = 38.

Stars and bars applies when the **stars are identical** and the **boxes are distinct/labelled**. If the boxes are identical, the counts become integer partitions or set partitions (if the stars are distinct labelled objects); if the objects are distinct and boxes distinct, each object independently picks a box, giving nʳ assignments. Reading whether objects and boxes are labelled is the whole game.

### The pigeonhole principle

**Basic form:** if N objects are placed into k boxes and N > k, at least one box contains at least two objects. **Generalised form:** if N objects go into k boxes, some box contains at least **⌈N/k⌉** objects. Why? If every box held at most ⌈N/k⌉ − 1, the total would be at most k(⌈N/k⌉ − 1) < N, impossible. Equivalently, the largest number of objects you can place while keeping every box below t is **k(t − 1)**, so the minimum number that forces at least t objects in some box is **k(t − 1) + 1**.

This tiny principle proves surprisingly strong statements:

- Among 13 people, two share a birth month (13 > 12 boxes); among 367 people, two share a birthday (367 > 366 possible dates).
- Among any n + 1 integers chosen from {1, 2, …, 2n}, two are consecutive: group the 2n numbers into n pairs {1, 2}, {3, 4}, …, {2n − 1, 2n}; choosing n + 1 numbers forces two from the same pair.
- Among any n + 1 integers from {1, …, 2n}, one divides another: write each integer as 2ᵏ·q with q odd. There are only n possible odd parts q in {1, …, 2n}, so two chosen numbers share the same odd part q, and the one with the smaller exponent of 2 divides the other.
- Any 5 points placed in a unit square: split the square into four quarter-squares of side 1/2; two points lie in the same quarter, so their distance is at most the diagonal (√2)/2 < 1.
- In any sequence of n distinct? — among n + 1 distinct numbers from {1, …, 2n}, two are consecutive is the pairing proof; among n + 1 integers (repeats allowed) from {1, …, 2n}, either two are equal or two are consecutive, and either way two differ by at most 1.

Pigeonhole gives existence, never the location: it says some box has t, not which one. That is fine for GATE questions asking for the minimum N forcing a collision, or for proving that an injection from a larger set to a smaller set cannot exist. For “at least two in the same category”, N = k + 1 for k categories; for “at least t in one category”, N = k(t − 1) + 1. Read “some box has at least t” carefully — it is not “every box has t”.

**Try it — both faces of the principle.** In the distribute tab, 5 identical stars sit in 3 distinct boxes: move stars and watch the encoding ★★|★|★★ and the count C(7, 2) = 21. Turn on “positive” to require at least one per box and see the count drop to C(4, 2) = 6. Then switch to the Pigeonhole tab: with 4 boxes and target 3, press “jump to worst” to load 2 in every box (8 pigeons, still safe). Add one more pigeon — the 9th must complete a box of 3, matching 4(3 − 1) + 1 = 9.

\`\`\`widget
{"kind":"starsbars"}
\`\`\`

**Quick self-check.** How many non-negative integer solutions does x₁ + x₂ + x₃ + x₄ = 12 have? C(12 + 4 − 1, 3) = C(15, 3) = 455. How many positive solutions? C(12 − 1, 4 − 1) = C(11, 3) = 165. A drawer has 10 red, 10 blue and 10 green socks; how many socks must you pull (without looking) to guarantee 3 of the same colour? 3(3 − 1) + 1 = 7. To guarantee at least 4 of some colour: 3(4 − 1) + 1 = 10. How many solutions of x₁ + x₂ + x₃ = 10 with x₁ ≤ 3? 66 − 28 = 38 as computed above. Distinguish “identical candies in distinct boxes” (stars and bars) from “distinct candies in distinct boxes” (nʳ) before applying any formula.`,
      },
      {
        title: "Inclusion–exclusion, Stirling numbers, Bell numbers and derangements",
        body: `**Inclusion–exclusion** turns “count what avoids all of these bad properties” into alternating sums of counts that are easy. For finite sets A₁, …, Aₙ inside a universe U:

|A₁ ∪ ⋯ ∪ Aₙ| = Σᵢ |Aᵢ| − Σᵢ<ⱼ |Aᵢ ∩ Aⱼ| + Σᵢ<ⱼ<ₖ |Aᵢ ∩ Aⱼ ∩ Aₖ| − ⋯ + (−1)ⁿ⁺¹|A₁ ∩ ⋯ ∩ Aₙ|,

and the number avoiding every Aᵢ is |U| minus that union, i.e. start with |U|, subtract singleton properties, add pairwise overlaps, subtract triples, and so on. The alternating signs correct double-counting: an element belonging to r of the sets is added C(r, 1) times, subtracted C(r, 2), added C(r, 3), …; the binomial identity Σₖ (−1)ᵏ C(r, k) is 0 for r ≥ 1 and 1 for r = 0, so surviving elements are exactly those in none of the sets.

### Derangements

A **derangement** is a permutation with no fixed point: n letters placed into n addressed envelopes with none in its own envelope. Let Aᵢ be the set of permutations that fix element i. Then |Aᵢ| = (n − 1)!, |Aᵢ ∩ Aⱼ| = (n − 2)!, and in general k specified elements fixed leaves (n − k)! permutations; there are C(n, k) choices of the k fixed elements. Inclusion–exclusion on the union of the Aᵢ gives

**Dₙ = n! − C(n, 1)(n − 1)! + C(n, 2)(n − 2)! − ⋯ + (−1)ⁿ C(n, n)·0!**
**Dₙ = n! · Σₖ₌₀ⁿ (−1)ᵏ / k!.**

The alternation starts with + on k = 0 (the full n!), so D₀ = 1, D₁ = 0, D₂ = 1, D₃ = 2, D₄ = 9, D₅ = 44, D₆ = 265. Two recurrences are handy: **Dₙ = (n − 1)(Dₙ₋₁ + Dₙ₋₂)** for n ≥ 2, and **Dₙ = n·Dₙ₋₁ + (−1)ⁿ**. For the first, look at where element 1 goes, say 1 → j (n − 1 choices); either j → 1 and the remaining n − 2 elements derange (Dₙ₋₂ ways), or j does not map to 1, in which case merging 1 and j reduces to a derangement of n − 1 objects (Dₙ₋₁ ways). For large n, Dₙ is the nearest integer to n!/e (probability ≈ e⁻¹ that a random permutation has no fixed point).

### Partitions, Stirling numbers and Bell numbers

A **set partition** of an n-element labelled set is a collection of nonempty, pairwise disjoint blocks whose union is the whole set; blocks are **unlabelled**, so {{1, 2}, {3}} and {{3}, {1, 2}} are the same partition. The **Stirling number of the second kind** S(n, k) counts partitions of an n-element set into exactly k nonempty blocks. Condition on the element n:

- it joins one of the k existing blocks in a partition of n − 1 elements into k blocks: k·S(n − 1, k) ways;
- or it forms its own singleton block, leaving a partition of n − 1 elements into k − 1 blocks: S(n − 1, k − 1) ways.

Therefore **S(n, k) = k·S(n − 1, k) + S(n − 1, k − 1)**, with boundaries S(0, 0) = 1, S(n, 0) = 0 for n > 0, S(n, k) = 0 for k > n, S(n, 1) = 1, S(n, n) = 1, and S(n, n − 1) = C(n, 2) (pick the pair that shares a block). Small table:

| n \\ k | 0 | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|---|
| 0 | 1 | 0 | 0 | 0 | 0 | 0 |
| 1 | 0 | 1 | 0 | 0 | 0 | 0 |
| 2 | 0 | 1 | 1 | 0 | 0 | 0 |
| 3 | 0 | 1 | 3 | 1 | 0 | 0 |
| 4 | 0 | 1 | 7 | 6 | 1 | 0 |
| 5 | 0 | 1 | 15 | 25 | 10 | 1 |

The **Bell number** Bₙ counts all partitions of n labelled elements into any number of blocks: **Bₙ = Σₖ S(n, k)**. Values: B₀ = 1, B₁ = 1, B₂ = 2, B₃ = 5, B₄ = 15, B₅ = 52. Note that each set partition into k blocks can be turned into an ordered partition into k labelled blocks by assigning the k blocks to k labels in k! ways (or by mapping elements to k labels so every label is used). Therefore **number of surjections from an n-set onto a k-set = k!·S(n, k)**, matching the inclusion–exclusion formula Σᵢ (−1)ⁱ C(k, i)(k − i)ⁿ. Check n = 4, k = 3: S(4, 3) = 6, so surjections = 6·6 = 36; inclusion–exclusion gives 3⁴ − 3·2⁴ + 3·1⁴ = 81 − 48 + 3 = 36.

Do not confuse **set partitions** with **integer partitions**: an integer partition writes N as an unordered sum of positive integers (4 = 3 + 1 = 2 + 2 = 2 + 1 + 1 = 1 + 1 + 1 + 1, so p(4) = 5), while an ordered sum is a **composition** and there are 2^{N−1} of those. Stirling numbers count partitions of labelled elements, not sums of integers.

**Try it — build unlabelled blocks and break fixed points.** In the Stirling tab, set n = 4 and k = 2. Assign each of the four elements to a block using the buttons: because blocks are unlabelled, choosing block names in a different order does not create a new partition, and the widget banks each canonical partition once. Try to find all S(4, 2) = 7 partitions — there are 4 of shape 3 + 1 and 3 of shape 2 + 2. Switch to the Derangements tab and set n = 5: find permutations with no element in its original position, or reveal all D₅ = 44. Use the recurrence D₅ = 4(D₄ + D₃) = 4(9 + 2) = 44 to check the total without listing.

\`\`\`widget
{"kind":"partition"}
\`\`\`

**Quick self-check.** How many partitions of {1, 2, 3, 4, 5} have exactly 2 blocks? S(5, 2) = 15 (shapes 4 + 1: 5 ways; 3 + 2: C(5, 3) = 10 ways). How many surjections from a 5-element set to a 2-element set? 2!·S(5, 2) = 30; by inclusion–exclusion 2⁵ − 2 = 30. What is D₄? 4!(1 − 1 + 1/2 − 1/6 + 1/24) = 24 − 24 + 12 − 4 + 1 = 9. How many permutations of 5 elements have at least one fixed point? 5! − D₅ = 120 − 44 = 76 — the complement question is often easier than direct counting.`,
      },
      {
        title: "Recurrence relations, forcing terms and resonance",
        body: `A **recurrence relation** defines a sequence by expressing its nth term through earlier terms, together with **initial conditions** that pin down the starting values. The order is the gap between the earliest and latest term used. The two central skills are setting up the recurrence from a combinatorial story and solving it in closed form.

### Setting one up: split by the last move

Good recurrences come from a **disjoint, exhaustive case split** on the final step or the element with a special role. If a valid object of size n either ends in one way that removes 1 and leaves any valid object of size n − 1, or ends in another way that removes 2 and leaves any valid object of size n − 2, then aₙ = aₙ₋₁ + aₙ₋₂ once the base values are known.

- **Binary strings with no adjacent 1s.** Let aₙ be the number of length-n binary strings with no “11”. A valid string ending in 0 comes from any valid length-(n − 1) string by appending 0: aₙ₋₁. A valid string ending in 1 must end in “01” (since a single 1 also works for n = 1); strip the last “01” and any valid length-(n − 2) string remains: aₙ₋₂. So aₙ = aₙ₋₁ + aₙ₋₂ with a₀ = 1 (empty string) and a₁ = 2 (“0”, “1”). Sequence: 1, 2, 3, 5, 8, 13, … = Fₙ₊₂.
- **Tilings.** A 1 × n strip tiled by 1 × 1 monomers and 1 × 2 dominoes: look at the last tile; monomer + tiling of length n − 1, or domino + tiling of length n − 2. Same recurrence with t₀ = 1, t₁ = 1.
- **Tower of Hanoi.** To move n disks, move n − 1 off the source (Hₙ₋₁), move the largest disk once, move n − 1 onto it (Hₙ₋₁): Hₙ = 2Hₙ₋₁ + 1 with H₀ = 0, so Hₙ = 2ⁿ − 1.
- **Catalan numbers** (next concept) have a convolution recurrence Cₙ = Σᵢ CᵢCₙ₋₁₋ᵢ, which is not linear; different tools apply.

Always compute the first few terms from the recurrence as a sanity check, and make sure the base case covers every early index before the recurrence starts.

### First-order linear recurrences

A recurrence of the form aₙ = r·aₙ₋₁ with a₀ given has solution **aₙ = a₀rⁿ**. If aₙ = aₙ₋₁ + d, then **aₙ = a₀ + nd**. For the general first-order affine recurrence aₙ = r·aₙ₋₁ + c with r ≠ 1, one particular constant solution is a* = c/(1 − r) (substitute a* = ra* + c and solve). Then bₙ = aₙ − a* satisfies bₙ = rbₙ₋₁, so

**aₙ = rⁿ(a₀ − c/(1 − r)) + c/(1 − r).**

The case r = 1 is the arithmetic progression above. This “shift to a fixed point” idea is the same homogeneous-plus-particular strategy used for higher order.

### Homogeneous linear constant-coefficient recurrences

A recurrence aₙ = c₁aₙ₋₁ + c₂aₙ₋₂ + ⋯ + cₖaₙ₋ₖ is homogeneous linear with constant coefficients. Try aₙ = rⁿ; substitution gives the **characteristic equation**

**rᵏ − c₁rᵏ⁻¹ − c₂rᵏ⁻² − ⋯ − cₖ = 0.**

- If the k roots r₁, …, rₖ are distinct, the general solution is **aₙ = A₁r₁ⁿ + A₂r₂ⁿ + ⋯ + Aₖrₖⁿ**.
- If a root r repeats m times, that root contributes **(A₀ + A₁n + ⋯ + Aₘ₋₁nᵐ⁻¹)rⁿ**; repeated roots need polynomial factors because rⁿ alone does not supply enough independent solutions.
- Complex roots ρe^{±iθ} contribute ρⁿ(B cos nθ + C sin nθ); real sequences are recovered by fitting constants.
- Fit the k constants from k initial conditions.

Example, Fibonacci Fₙ = Fₙ₋₁ + Fₙ₋₂, F₀ = 0, F₁ = 1: r² − r − 1 = 0 gives roots φ = (1 + √5)/2 and ψ = (1 − √5)/2. Fitting F₀ = 0 gives B = −A, and F₁ = 1 gives A(φ − ψ) = A√5 = 1, so **Fₙ = (φⁿ − ψⁿ)/√5** (Binet's formula). Even though φ and ψ are irrational, the combination is always an integer. Repeated-root example: aₙ = 4aₙ₋₁ − 4aₙ₋₂ has r² − 4r + 4 = (r − 2)², so aₙ = (A + Bn)2ⁿ.

### Nonhomogeneous recurrences and resonance

For aₙ = c₁aₙ₋₁ + ⋯ + cₖaₙ₋ₖ + f(n), the general solution is **aₙ = (homogeneous solution) + (one particular solution)**. The difference of any two solutions of the full recurrence solves the homogeneous equation, so finding one particular solution plus all homogeneous solutions covers everything. Guess a particular solution of the same shape as f(n):

- If f(n) is a polynomial of degree d, guess a polynomial of degree d.
- If f(n) = P(n)·bⁿ with b ≠ 0, guess Q(n)·bⁿ of the same degree.
- **Resonance:** if b is a root of the characteristic equation with multiplicity m, multiply the guess by nᵐ. Without that factor the guess would solve the homogeneous equation and substitution would produce zero on the left, never matching f(n).
- If f(n) is a sum of such terms (or a polynomial times bⁿ), handle each shape separately and add particular solutions.

Worked forcing example: aₙ − 3aₙ₋₁ = 2ⁿ, a₀ = 1. Homogeneous: A·3ⁿ. Particular for b = 2 (not a root): try D·2ⁿ. Substitute D·2ⁿ − 3D·2ⁿ⁻¹ = D·2ⁿ⁻¹(2 − 3) = −D·2ⁿ⁻¹ = 2ⁿ = 2·2ⁿ⁻¹, so −D = 2, D = −2. Thus aₙ = A·3ⁿ − 2·2ⁿ. The condition a₀ = 1 gives A − 2 = 1, so A = 3 and **aₙ = 3ⁿ⁺¹ − 2ⁿ⁺¹**. Check n = 1: 9 − 4 = 5, and 3·1 + 2 = 5.

Resonance example: aₙ − 3aₙ₋₁ = 3ⁿ, a₀ = 1. Here b = 3 equals the homogeneous root, so guess Dn·3ⁿ. Substituting: Dn3ⁿ − 3D(n − 1)3ⁿ⁻¹ = Dn3ⁿ − D(n − 1)3ⁿ = D·3ⁿ = 3ⁿ gives D = 1. Then aₙ = A·3ⁿ + n3ⁿ and a₀ = 1 gives A = 1, so **aₙ = (n + 1)3ⁿ**. Trying D·3ⁿ would fail precisely because it is homogeneous.

**Try it — scrub through forcing and resonance.** The lab starts with aₙ = 3aₙ₋₁ + 2ⁿ, a₀ = 1, the forcing example solved above. Drag n and compare the step-by-step values with the closed form 3ⁿ⁺¹ − 2ⁿ⁺¹. The characteristic line explains the homogeneous root 3 and why 2ⁿ is a safe particular guess. Then switch to the **Resonant 3ⁿ** preset and watch the extra factor n appear; switch to **2aₙ₋₁ + 1** to see Tower of Hanoi (2ⁿ − 1); switch to **Catalan** to see a recurrence that is not linear, so no characteristic equation applies — it needs a generating function.

\`\`\`widget
{"kind":"recurrence","preset":"forcing"}
\`\`\`

**Quick self-check.** Solve aₙ = 2aₙ₋₁ + 1, a₀ = 0: fixed point −1 gives aₙ + 1 = 2(aₙ₋₁ + 1), so aₙ + 1 = 2ⁿ(a₀ + 1) = 2ⁿ, aₙ = 2ⁿ − 1. Solve aₙ = 3aₙ₋₁ − 2aₙ₋₂ with a₀ = 1, a₁ = 3: characteristic r² − 3r + 2 = (r − 1)(r − 2), so aₙ = A + B2ⁿ; A + B = 1, A + 2B = 3 gives B = 2, A = −1, so aₙ = 2ⁿ⁺¹ − 1. For aₙ − 5aₙ₋₁ + 6aₙ₋₂ = 2ⁿ, roots are 2 and 3, and b = 2 is already a root, so the particular guess must be Dn2ⁿ, not D2ⁿ. This single sentence is the most frequently missed mark in recurrence questions.`,
      },
      {
        title: "Generating functions and convolution",
        body: `A **generating function** encodes an entire infinite sequence a₀, a₁, a₂, … as the coefficients of one formal power series

**A(x) = Σₙ≥₀ aₙxⁿ = a₀ + a₁x + a₂x² + ⋯.**

We write [xⁿ]A(x) = aₙ for the nth coefficient. The series is formal here: we manipulate algebraically without convergence worries (in combinatorics x marks a size slot). Sequence problems become algebra on polynomials or rational functions, and a recurrence becomes an algebraic equation for the whole series at once.

### The small dictionary of generating functions

Every entry follows from the geometric series 1/(1 − x) = 1 + x + x² + ⋯:

| Sequence aₙ (n ≥ 0) | Generating function A(x) |
|---|---|
| 1, 1, 1, 1, … | 1/(1 − x) |
| cⁿ (c constant) | 1/(1 − cx) |
| 0, 1, 1, 1, … (n ≥ 1) | x/(1 − x) |
| n + 1 (1, 2, 3, 4, …) | 1/(1 − x)² |
| n (0, 1, 2, 3, …) | x/(1 − x)² |
| C(n + k − 1, k − 1) for fixed k ≥ 1 | 1/(1 − x)ᵏ |

More generally the negative binomial / generalized binomial expansion gives (1 − x)⁻ᵏ = Σₙ≥₀ C(n + k − 1, k − 1)xⁿ, while (1 + x)ᵏ = Σᵢ C(k, i)xⁱ for a positive integer k. The Fibonacci generating function is F(x) = x/(1 − x − x²), with coefficients 0, 1, 1, 2, 3, 5, 8, ….

### Operations, shifts and convolution

- **Linearity:** αA(x) + βB(x) is coefficientwise αaₙ + βbₙ.
- **Multiply by xᵏ (right shift):** xᵏA(x) has coefficient 0 at indices below k and aₙ₋ₖ at index n ≥ k. It inserts k zero terms at the start.
- **Divide by x (left shift after removing a₀):** (A(x) − a₀)/x has coefficients a₁, a₂, ….
- **Differentiate:** A′(x) = Σ n aₙ xⁿ⁻¹; so xA′(x) = Σ n aₙ xⁿ has coefficient n·aₙ, and A′(x) has coefficient (n + 1)aₙ₊₁ at xⁿ. Differentiating 1/(1 − x) gives 1/(1 − x)², which is where n + 1 comes from.
- **Multiply series (convolution):** if C(x) = A(x)B(x), then **[xⁿ]C(x) = Σᵢ₌₀ⁿ aᵢ bₙ₋ᵢ**. This is the algebraic form of a disjoint case split: an object of size n is split into a first piece of size i and a second of size n − i. Example: 1/(1 − x)² = 1/(1 − x) · 1/(1 − x) gives coefficients 1 + 1 + ⋯ + 1 = n + 1 (split n into i and n − i in n + 1 ways).

For rational generating functions, **partial fractions** then the standard table extracts coefficients. Every linear recurrence with constant coefficients produces a rational generating function whose denominator is the characteristic polynomial reversed.

### Solving a recurrence with a generating function

Take aₙ = 2aₙ₋₁ + 1 for n ≥ 1 with a₀ = 1 (sequence 1, 3, 7, 15, …). Let A(x) = Σₙ≥₀ aₙxⁿ. Sum the recurrence multiplied by xⁿ over n ≥ 1:

- Right side: Σₙ≥₁ 2aₙ₋₁xⁿ = 2x Σₘ≥₀ aₘxᵐ = 2xA(x).
- Forcing: Σₙ≥₁ xⁿ = x/(1 − x).
- Left side: Σₙ≥₁ aₙxⁿ = A(x) − a₀ = A(x) − 1.

So A(x) − 1 = 2xA(x) + x/(1 − x). Rearranging: A(x)(1 − 2x) = 1 + x/(1 − x) = 1/(1 − x), hence

**A(x) = 1/((1 − x)(1 − 2x)) = −1/(1 − x) + 2/(1 − 2x).**

The partial fractions check: −1/(1 − x) + 2/(1 − 2x) = (−(1 − 2x) + 2(1 − x))/((1 − x)(1 − 2x)) = 1/denominator. Extracting coefficients gives **aₙ = −1 + 2·2ⁿ = 2ⁿ⁺¹ − 1**, matching the recurrence. This method also handles nonhomogeneous recurrences automatically because the forcing series enters the equation.

Fibonacci by generating functions: F(x) = Σ Fₙxⁿ, with Fₙ = Fₙ₋₁ + Fₙ₋₂ for n ≥ 2, F₀ = 0, F₁ = 1. Summing for n ≥ 2 gives F(x) − x = x(F(x) − F₀) + x²F(x) = xF(x) + x²F(x), so F(x) = x/(1 − x − x²). Factoring 1 − x − x² = (1 − φx)(1 − ψx) and using partial fractions recovers Binet's formula.

### Generating functions that count

Generating functions are also a counting device. If a single choice can have any size n ≥ 0 in exactly one way, its factor is 1/(1 − x); if an object is an ordered pair of independent choices, their generating functions multiply; if there are n types available and we pick a multiset of total size r, the generating function is (1 − x)⁻ⁿ and the coefficient of xʳ is C(n + r − 1, r) — stars and bars appears as a coefficient of a product of geometric series. The coefficient of xᵏ in (1 + x)ⁿ is C(n, k), counting subsets of size k. This dictionary between combinatorial constructions and algebraic operations is the heart of analytic combinatorics.

**Try it — read coefficients and watch a convolution assemble.** In the series explorer, pick 1/(1 − x)², drag n and verify the coefficient is n + 1 (the number of pairs i + j = n). Pick 1/(1 − x − x²) and see the Fibonacci numbers, or 1/(1 − x)³ for C(n + 2, 2) stars-and-bars counts. Then switch to the Convolution tab: with 3 types and 4 stars, the coefficient of x⁴ in (1 − x)⁻³ is C(4 + 2, 2) = 15, assembled as 5 + 4 + 3 + 2 + 1 from splitting the first type's count i = 0, 1, 2, 3, 4. Open “Show factor reading” to see the product story.

\`\`\`widget
{"kind":"generating"}
\`\`\`

**Quick self-check.** What is the coefficient of x⁵ in 1/(1 − 3x)? 3⁵ = 243. In 1/(1 − x)²? 5 + 1 = 6. In x²/(1 − x)³? Shift by 2: coefficient of x³ in 1/(1 − x)³ is C(3 + 2, 2) = C(5, 2) = 10. What recurrence does 1/(1 − 3x + 2x²) encode? Denominator 1 − 3x + 2x² corresponds to aₙ = 3aₙ₋₁ − 2aₙ₋₂, with a₀ = 1 and a₁ = 3, so aₙ = 2ⁿ⁺¹ − 1. Does every generating function have a closed-form coefficient? No — 1/(1 − x − x²) gives Fibonacci, which has Binet's closed form only because its denominator factors; more complicated series may need recurrences, partial fractions over complex roots, or remain as coefficients.`,
      },
      {
        title: "Catalan numbers and balanced structures",
        body: `The **Catalan numbers** are the sequence 1, 1, 2, 5, 14, 42, 132, 429, … starting at C₀ = 1. They count balanced structures that split recursively into two independent balanced pieces. Five famous interpretations all share the same sequence:

- **Dyck paths:** paths from (0, 0) to (n, n) using Right (1, 0) and Up (0, 1) steps that never rise above the diagonal y = x (at every prefix, #Up ≤ #Right).
- **Balanced parenthesis strings** with n pairs of parentheses, where every prefix has at least as many “(” as “)”, and total opens equal closes.
- **Full binary trees** with n internal nodes (each internal node has exactly two children, with n + 1 leaves), counted up to ordered left/right children.
- **Triangulations** of a convex polygon with n + 2 vertices by non-crossing diagonals.
- **Binary search trees / ordered binary tree shapes** on n nodes, and stack-sortable permutations of length n (Catalan combinatorics), though the first four are the standard exam examples.

### The convolution recurrence

Let Cₙ count Dyck paths of semilength n. For n ≥ 1 every such path starts with a Right step and eventually returns to the diagonal for the first time. Suppose that first return happens after 2k steps, at (k, k). The step just before that return is Up, and the piece between the initial Right and this Up lies strictly below the diagonal; after shifting it is a Dyck path of semilength k − 1, contributing C_{k−1}. The rest of the path after (k, k) is an independent Dyck path of semilength n − k, contributing C_{n−k}. Summing over k = 1, …, n gives

**Cₙ = Σᵢ₌₀ⁿ⁻¹ Cᵢ Cₙ₋₁₋ᵢ, with C₀ = 1.**

Check: C₁ = C₀C₀ = 1; C₂ = C₀C₁ + C₁C₀ = 2; C₃ = C₀C₂ + C₁C₁ + C₂C₀ = 2 + 1 + 2 = 5; C₄ = 5 + 2 + 2 + 5 = 14. The same first-return/root-split reasoning explains why all four interpretations have the same recurrence: pick the root, the first returning point, or the diagonal from the first vertex, and the structure becomes an ordered pair of smaller structures.

### Closed form and generating function

The recurrence is a convolution, which is exactly what multiplying series does. Let C(x) = Σₙ≥₀ Cₙxⁿ. The sum Σₙ≥₁ (Σᵢ CᵢCₙ₋₁₋ᵢ) xⁿ is x·C(x)², so

**C(x) = 1 + x·C(x)².**

Solving the quadratic xC² − C + 1 = 0 for the branch with C(0) = 1 gives

**C(x) = (1 − √(1 − 4x))/(2x).**

Expanding √(1 − 4x) with the binomial series and simplifying yields the closed form

**Cₙ = (1/(n + 1)) · C(2n, n) = C(2n, n) − C(2n, n + 1).**

A direct counting proof uses the **reflection principle**. The total number of monotone paths from (0, 0) to (n, n) is C(2n, n). Bad paths touch the line y = x + 1; reflect the prefix up to the first such touch across that line, producing a bijection with all monotone paths to a shifted endpoint, counted by C(2n, n − 1) = C(2n, n + 1). Therefore good paths = C(2n, n) − C(2n, n − 1) = C(2n, n)(1 − n/(n + 1)) = C(2n, n)/(n + 1).

The numbers grow exponentially fast: Cₙ is asymptotic to 4ⁿ/(n^{3/2}√π), and the ratio Cₙ₊₁/Cₙ = 2(2n + 1)/(n + 2) is handy for quick checks. Do not confuse Cₙ with the central binomial coefficient C(2n, n): Catalan divides it by n + 1, which is why C₅ = C(10, 5)/6 = 252/6 = 42 rather than 252.

### Recognising a Catalan count

Ask whether the objects split at a distinguished point into **two ordered independent pieces of the same type**. A balanced parenthesis string decomposes uniquely as “(” + A + “)” + B where A and B are balanced strings (the matching close of the first parenthesis locates the split): that is Cₙ = Σ CᵢCₙ₋₁₋ᵢ. A full binary tree = root + left subtree + right subtree. A triangulation = pick the edge (1, (n+2)) and the unique triangle on it, splitting the polygon into two smaller polygons. A Dyck path = first-return decomposition above. In contrast, the number of **all** balanced strings with arbitrary bracketings, or the number of permutations, is not Catalan.

**Try it — count legal paths below the diagonal.** The widget draws an n × n grid with the forbidden region above the diagonal hatched. Start at (0, 0) and press Right or Up to build a path to (n, n) while never letting Up exceed Right. For n = 4, try to find all 14 legal paths; the counter tracks how many distinct paths you have banked, and “reveal all” lists the remainder. The total unrestricted monotone paths are C(8, 4) = 70, so the forbidden ones are 56, leaving C₄ = 70/5 = 14. Switch to n = 3: the total is C(6, 3) = 20, legal C₃ = 5. Notice also the recursive split at the first return to the diagonal in the paths you find.

\`\`\`widget
{"kind":"catalan","n":4}
\`\`\`

**Quick self-check.** How many balanced parenthesis strings use 5 pairs? C₅ = 42. How many full binary trees have 4 internal nodes? C₄ = 14 (and 5 leaves). How many triangulations does a convex hexagon (n + 2 = 6, n = 4) have? C₄ = 14. Compute C₄ from the closed form: C(8, 4)/(4 + 1) = 70/5 = 14. Compute C₅ from the recurrence using C₀ = 1, C₁ = 1, C₂ = 2, C₃ = 5, C₄ = 14: C₅ = C₀C₄ + C₁C₃ + C₂C₂ + C₃C₁ + C₄C₀ = 14 + 5 + 4 + 5 + 14 = 42. If a counting problem yields 1, 1, 2, 5, 14, …, suspect Catalan; if it yields 1, 2, 3, 5, 8, …, suspect Fibonacci — check whether a single split removes one item or splits into two recursive pieces.`,
      },
      {
        title: "Graph basics, Euler trails and bipartite graphs",
        body: `A **graph** G = (V, E) is a set of **vertices** (dots) and a set of **edges** (links, each joining two vertices). Streets and junctions, friendships, web pages and links, course prerequisites, and states with transitions all become graphs once you name the dots and links. Unless a question says otherwise, graphs in this chapter are finite, **simple** (no loops and at most one edge between a pair), and **undirected**. Directed graphs (digraphs) have ordered pairs with arrows; a multigraph allows parallel edges; a weighted graph attaches numbers. Read the adjectives first, because almost every theorem needs them.

The **degree** deg(v) is the number of edges touching v. A loop would add 2 to degree, which is why loops matter when counting. The **handshake lemma** says the sum of all degrees is twice the number of edges:

**Σᵥ deg(v) = 2|E|.**

Each edge contributes 1 to each of its two endpoints, so it is counted exactly twice. A direct corollary: in every graph, the number of odd-degree vertices is **even**. Pair up odd contributions on the right side of 2|E|, which is even. A simple graph on n vertices has at most **C(n, 2)** edges, reached only by the complete graph Kₙ, where every degree is n − 1.

### Walks, paths, cycles and connectivity

These four words differ only by what may repeat:

| Object | Repeats allowed? | Note |
|---|---|---|
| Walk | vertices and edges | any route following edges |
| Trail | edges no; vertices yes | an edge-simple route |
| Path | neither vertices nor edges | a route through distinct vertices |
| Cycle | starts and ends at the same vertex; all other vertices distinct, length ≥ 3 in a simple graph | a closed path |

A **closed walk** starts and ends at the same vertex; a **circuit** is a closed trail. A graph is **connected** when every pair of vertices has a path between them. A **connected component** is a maximal connected piece. Removing a **cut vertex** (or **cut edge**, also called a **bridge**) disconnects the graph or increases its component count. A graph's **girth** is the length of its shortest cycle.

### Bipartite graphs

A graph is **bipartite** if V splits into two parts X and Y so that every edge runs between X and Y; colour X blue and Y red and every edge joins unlike colours. Equivalently, the graph is **2-colourable**. A single all-important test:

**A graph is bipartite if and only if it contains no odd cycle.**

Why? Around any cycle colours must alternate, so a cycle can close consistently only after an even number of edges. Conversely, if no odd cycle exists, pick any vertex in a connected component, colour it blue, and colour each vertex by the parity of the length of a path from the start; if a vertex could be reached by both an even and an odd path, the two paths would combine into an odd closed walk and hence contain an odd cycle, contradiction. So every vertex has one well-defined parity colour, and adjacent vertices always differ. Kₘ,ₙ is bipartite by construction; C₄, C₆, … are bipartite; C₃, C₅, C₇, … and every odd cycle are not. A tree has no cycles at all, so every tree is bipartite.

### Euler trails and circuits: use every edge exactly once

An **Euler circuit** is a closed trail that uses every edge of the graph exactly once (vertices may repeat). An **Euler trail** (or path) is a trail that uses every edge exactly once and need not close. Think of a postman who must walk every street once and never walk a street twice. The complete rule for an undirected graph with at least one edge and all non-isolated vertices in one connected component is:

- An **Euler circuit** exists **iff every vertex has even degree**.
- An **Euler trail** that is not closed exists **iff exactly two vertices have odd degree**; the trail starts at one odd vertex and ends at the other.
- If the number of odd-degree vertices is anything other than 0 or 2, or if edges lie in more than one component, **no** Euler trail exists.

Why is even degree necessary? Every time the walk enters a vertex it must leave again, except at the start and end; middle visits pair up incident edges. In a closed circuit every visit pairs up, so degrees are even. For a trail, the start and end each use one unpaired edge, giving exactly two odd vertices. Sufficiency is constructive: start anywhere and keep following unused edges until you get stuck. You can only get stuck at your starting point in the even case (every other arrival still has an unused exit edge). If unused edges remain, splice in another closed trail at a vertex already on your walk; repeat. That is **Hierholzer's algorithm**. For a directed graph the matching condition is indegree = outdegree at every vertex for a circuit, or one vertex with outdegree = indegree + 1 and one with indegree = outdegree + 1 for a trail (plus connectivity of underlying nonzero-degree vertices).

Euler's rule says nothing about visiting each **vertex** exactly once: that is the Hamiltonian question, which has no such simple degree test. Notice also that an Euler circuit exists **iff every edge lies on some cycle** and the nonzero-degree part is connected: if every vertex has even degree, no bridge can exist on a walk component (a bridge would force an odd count on its side).

**Try it — build a graph and let the invariants respond.** Start on the C₅ preset: every degree is 2, so the panel reports an Euler circuit and a Hamiltonian cycle, and it is not bipartite because 5 is odd. Delete the edge A–B (click A then B). Now A and B have degree 1 and the other three keep degree 2, so exactly two vertices are odd and an Euler *trail* survives. Delete one more rim edge and you get four odd vertices, killing Euler entirely. Then click Empty graph, build a triangle by clicking A–B, B–C, C–A and add a pendant D–A: the panel flags an odd cycle, a cut vertex A and three odd vertices (A, C, D), so no Euler trail. Finally switch to BFS and DFS on W₅ from A and watch the layers: BFS explores the hub and rim in rings, DFS dives around in a single chain.

\`\`\`widget
{"kind":"graph","preset":"c5"}
\`\`\`

**Quick self-check.** A connected graph has degrees 4, 4, 2, 2, 2, 2: all even, so it has an Euler circuit. The sum is 16, so it has 8 edges. Can a connected graph with exactly 3 odd-degree vertices exist? No — odd-degree vertices come in even numbers. A graph has 10 vertices and 20 edges; what is the average degree? 2E/V = 40/10 = 4. Is a graph with two triangles sharing one vertex bipartite? No, each triangle is an odd cycle. Does the handshake lemma hold for directed graphs if degree means indegree + outdegree? Yes: each arc adds 1 to one outdegree and 1 to one indegree, total 2|A|.`,
      },
      {
        title: "Trees, bridges, Cayley's formula and Prüfer codes",
        body: `A **tree** is a connected graph with no cycles. A graph with no cycles is a **forest** (each component is a tree). Trees are the minimum network that still links everything: they are what you get when you want every pair of vertices connected and refuse to pay for a single redundant edge. A tree on n vertices has exactly **n − 1 edges**, and the following conditions are all equivalent for a graph G on n vertices:

- G is connected and acyclic (the definition).
- G is connected and has n − 1 edges.
- G is acyclic and has n − 1 edges.
- G has exactly one simple path between every pair of vertices.
- G is connected and **every edge is a bridge**; removing any edge disconnects G.
- Adding any new edge between two non-adjacent vertices creates exactly one cycle.

Why n − 1? Start from one vertex and grow a spanning tree by repeatedly attaching a new vertex through one edge: each step adds one vertex and one edge, so after n − 1 steps you have n vertices and n − 1 edges; no smaller edge count can connect n vertices. Uniqueness of paths: if two distinct simple paths joined the same pair, their union would contain a cycle. Every edge of a tree is a bridge: delete it and the two endpoints have no remaining path, because a second path plus that edge would form a cycle. This is why a graph has a spanning tree if and only if it is connected.

A **rooted tree** designates one vertex as the root, giving parent/child relations, depth and height. In a **binary tree** each node has at most two children; in a **full binary tree** each internal node has exactly two children. If a full binary tree has i internal nodes, it has **i + 1 leaves** and 2i + 1 total nodes (count edges by parents: each internal node has 2 child-edges, so 2i total child edges = total nodes − 1, giving nodes = 2i + 1 and leaves = i + 1). In a **m-ary** tree with i internal nodes of m children each, classification by division: leaves L = (m − 1)i + 1.

### Spanning trees and Cayley's formula

A **spanning tree** of a connected graph G is a subgraph that is a tree containing all vertices of G (so it has |V| − 1 edges). For a connected graph built from cycles, removing one edge from each cycle (and breaking ties) gives spanning trees. Counting them: for a complete graph Kₙ, **Cayley's formula** gives

**τ(Kₙ) = n^(n − 2)** labelled spanning trees.

For each n: n = 2 gives 1, n = 3 gives 3, n = 4 gives 16, n = 5 gives 125. The word **labelled** matters: the vertices are distinguishable, so 1–2–3 and 2–1–3 count differently. The number of **unlabelled** trees on n vertices (different shapes) is much smaller: 1, 1, 1, 2, 3, 6, 11, … for n = 1, 2, 3, 4, 5, 6, 7; this is a different question and far beyond a closed formula needed here. For a general graph, the Matrix-Tree Theorem counts spanning trees as any cofactor of the Laplacian L = D − A, but for a complete graph or complete bipartite graph Kₘ,ₙ the named formula is Kₘ,ₙ has **m^(n − 1)·n^(m − 1)** spanning trees.

### Prüfer codes: a terse proof of Cayley's formula

A **Prüfer sequence** of a labelled tree on vertices {1, 2, …, n} is a sequence of length n − 2 built by repeatedly deleting the smallest leaf: write down the label of its unique neighbour, remove the leaf, and repeat until two vertices remain. Because there are n^(n − 2) sequences of length n − 2 over n labels, and the encoding is reversible, there are exactly n^(n − 2) labelled trees.

To **decode** a sequence s₁, s₂, …, sₙ₋₂: for i = 1, …, n − 2, let x be the smallest label not appearing in the remaining suffix sᵢ, …, sₙ₋₂; add the edge x–sᵢ and delete sᵢ from the sequence. Finally join the two labels left. Two facts make Prüfer questions quick:

- **Degree formula:** deg(v) = 1 + (number of times v occurs in the Prüfer sequence).
- **Leaves** are exactly the labels that do not appear in the sequence.

So a tree's Prüfer code has length n − 2, a vertex appears (degree − 1) times, and a star has one label repeated n − 2 times while a path has an appropriate non-repeating sequence. Number of trees with a given degree sequence d₁, …, dₙ (sum = 2(n − 1)): by the multinomial count of sequences where label i occurs dᵢ − 1 times, it is **(n − 2)! / ((d₁ − 1)! (d₂ − 1)! ⋯ (dₙ − 1)!)**. Edge case: n = 2 has a code of length 0 and exactly one tree, consistent with 2⁰ = 1.

**Try it — encode and decode a tree.** With n = 4, press **Path code** and then **Decode next edge** three times (n − 1 = 3 edges): the widget walks through the smallest-absent-label rule, showing the edge created at each step and the log line. Check the degree chips: each label's chip shows deg = 1 + occurrences. Then press **Star code** and decode: label 1 repeats and becomes the hub. Finally type your own code, say 2, 2 for n = 4: both 2s mean vertex 2 has degree 3, so the decoded tree must be a star centred at 2 — decode to confirm. Change n to 5 and compare the header count 5³ = 125 labelled trees.

\`\`\`widget
{"kind":"prufer","n":4}
\`\`\`

**Quick self-check.** How many edges does a tree on 15 vertices have? 14. How many labelled trees on 5 vertices? 5³ = 125. A tree on 6 vertices has Prüfer code (2, 3, 2, 3): which vertices are the leaves? The labels absent from the code: 1, 4, 5, 6. What are the degrees of 2 and 3? 1 + 2 = 3 each. Does every tree have a spanning tree? Every connected graph does, and a tree is its own unique spanning tree. How many spanning trees does a cycle Cₙ have? Deleting any one of its n edges leaves a spanning tree, so n.`,
      },
      {
        title: "Matchings, Hall's theorem and König's theorem",
        body: `A **matching** M in a graph is a set of edges with no shared endpoints: each vertex is matched at most once. Matching models pairings that cannot be reused — assigning students to projects, workers to jobs, pairs in a tournament round, compatible organ donations. A matching is **maximal** if no edge can be added to it; it is **maximum** if it has the largest possible size. Every maximum matching is maximal, but the converse fails: in the path a–b–c–d, the single middle edge {b–c} is maximal (no edge can join it without sharing b or c), yet the matching {a–b, c–d} has size 2 and is maximum. Greedy can leave you maximal but not maximum, which is why augmenting matters.

A **perfect matching** matches every vertex (possible only when |V| is even). A **near-perfect matching** leaves exactly one vertex unmatched. For bipartite graphs with parts X and Y, a matching **saturates X** if every x ∈ X is matched, and saturates Y similarly; a matching saturating both is perfect. A **maximum matching** in a bipartite graph can be found by the augmenting-path algorithm (Kuhn's/Hopcroft–Karp). The key fact (**Berge's theorem**): a matching is maximum **if and only if** there is no **augmenting path**, a path whose edges alternate between unmatched (outside M) and matched (in M), beginning and ending at unmatched vertices. Flipping matched/unmatched status along an augmenting path raises |M| by 1.

### Hall's marriage theorem

When can every student in X be assigned a distinct project in Y? Let **N(S)** be the set of all neighbours of vertices in S (the union of all projects any student in S is willing to take). **Hall's condition** says

**A matching saturating X exists ⟺ |N(S)| ≥ |S| for every subset S ⊆ X.**

Necessity is instant: the |S| students must be matched to |S| distinct projects, all sitting inside N(S). Sufficiency is proved by taking a maximum matching and showing that if some x ∈ X is unmatched, the set S of left vertices reachable from x by alternating paths violates the condition: none of their neighbours can be unmatched (else an augmenting path exists), and each matched neighbour leads back to another member of S, so the matching gives an injection from N(S) into S, forcing |N(S)| ≤ |S| − 1.

For a **perfect** matching in a bipartite graph with |X| = |Y|, Hall's condition for X is already enough (a matching saturating X then also uses |X| = |Y| right vertices, saturating them all). The **defect form** is useful for maximum-match size questions: the maximum matching size in a bipartite graph with parts X, Y is

**|X| − max_{S ⊆ X} (|S| − |N(S)|)** when |X| ≤ |Y|,

or by symmetry |Y| − max_{S ⊆ Y}(|S| − |N(S)|); a single bad set S is a **Hall violator** and gives a **certificate** that no larger matching exists. For example, three students all willing to take only project 1 have S of size 3 and N(S) of size 1, a shortfall of 2.

### König's theorem and covers

A **vertex cover** is a set of vertices touching every edge at least once; its size is at least the size of any matching, because the edges of a matching are disjoint and each needs a distinct cover vertex. In general graphs equality can fail (in C₅, maximum matching size 2 but minimum vertex cover 3). For **bipartite** graphs, **König's theorem** says equality always holds:

**maximum matching size = minimum vertex cover size** (bipartite graphs).

The construction is a by-product of the augmenting algorithm: start BFS/DFS from all unmatched left vertices using alternating paths (unmatched edges left-to-right, matched edges right-to-left). Let Z be all vertices reached. Then the minimum cover is **(X − Z) ∪ (Y ∩ Z)**: every edge has at least one endpoint in it, and its size equals |M|. Related: in a bipartite graph with no isolated vertices, minimum **edge cover** size = |V| − maximum matching size, and by König this equals |V| − minimum vertex cover; an edge cover chooses edges so every vertex is incident to one. Also, a maximum independent set in a bipartite graph has size |V| − maximum matching size (complement of a minimum vertex cover is a maximum independent set in any graph).

### Counting matchings in paths and small graphs

This is a common GATE NAT twist. Let M(n) be the number of matchings in the path Pₙ, **including the empty matching**. Look at an endpoint: either it is unmatched (any matching of Pₙ₋₁ on the rest), or it is matched to its only neighbour, forcing that edge and leaving Pₙ₋₂. Hence

**M(n) = M(n − 1) + M(n − 2), M(1) = 1, M(2) = 2.**

The sequence is 1, 2, 3, 5, 8, 13, 21, 34, … = Fₙ₊₁ with F₁ = 1, F₂ = 1. For P₈, M(8) = 34. Counting only non-empty matchings gives 33 — read whether the empty matching is included. (The perfect matching of P with an even number of vertices is unique if it exists: endpoints are forced.) For a cycle Cₙ the recurrence reads M(Cₙ) = M(Pₙ) + M(Pₙ₋₂): either a fixed edge is not used (leaving a path on all n vertices) or it is used (removing its two endpoints leaves Pₙ₋₂). This gives 4, 7, 11, 18, 29, … for n = 3, 4, 5, 6, 7 (C₄: P₄ has 5 matchings, P₂ has 2).

**Try it — find the bottleneck, then watch König balance the books.** The lab shows four students A–D on the left and four projects 1–4 on the right; edges are choices. Start on **Bottleneck**: every student except D can only take project 1, so pick S = {A, B, C} with the S toggles and watch the Hall panel report shortfall 2 and the formula card give maximum matching 4 − 2 = 2. Now switch to **Tight Hall**: A, B, C only connect to projects 1 and 2, while D reaches 3 and 4. Pick S = {A, B, C}: |S| = 3, |N(S)| = 2, shortfall 1, so maximum matching is 3 and no perfect matching exists even though every individual student has at least one choice. Step the **Augmenting-path stages** with the +1 button to see matching size climb 0 → 1 → 2 → 3 and stall. Check the König cards: matching size 3 = vertex cover size 3. Switch to **Perfect** and confirm the matching reaches 4 = cover 4, and note the revealed cover from alternating reachability. Try toggling one edge off in Tight Hall or adding it in Bottleneck and predict the new shortfall before the panel updates.

\`\`\`widget
{"kind":"matching","preset":"bottleneck"}
\`\`\`

**Quick self-check.** Does the graph with edges {A–1, A–2, B–1, B–2, C–1, C–2} (3 students, 2 projects) have a matching saturating all three students? No: S = {A, B, C} has |N(S)| = 2 < 3. What is the maximum matching size and minimum vertex cover size? 2 and 2. In K₄,₄, what is the maximum matching size? 4 (perfect), and the minimum vertex cover size is 4 (all of one side). What is the maximum matching in P₆? 3 edges cover all 6 vertices, a perfect matching. How many matchings does P₅ have? M(5) = 8. Is every maximal matching maximum? No; a single middle edge of P₄ is maximal of size 1 while size 2 is achievable.`,
      },
      {
        title: "Graph colouring, chromatic number and Brooks' theorem",
        body: `A **proper vertex colouring** of a graph assigns colours to vertices so that adjacent vertices get different colours. The **chromatic number** χ(G) is the minimum number of colours needed. Think of splitting a conflict graph into independent sets: each colour class is an **independent set** (no two adjacent vertices), so χ(G) is the minimum number of independent sets that partition V. Equivalently, χ(G) is the smallest k such that G is **k-partite**; χ = 1 exactly when there are no edges; χ = 2 exactly when the graph is bipartite (and has at least one edge); an **odd cycle C₂ₖ₊₁ has χ = 3** for every k ≥ 1; an even cycle has χ = 2.

### Lower bounds and upper bounds

Two simple bounds sandwich χ, and exam questions often rely on the gap between them:

- **Clique lower bound:** if G contains Kₜ (a set of t vertices all pairwise adjacent), those t vertices need t different colours, so **ω(G) ≤ χ(G)**, where ω is the clique number. But the inequality can be strict: for C₅, ω = 2 while χ = 3; for a wheel W₅ (odd rim of 5 plus a hub), the largest clique is a triangle (ω = 3), yet the rim C₅ needs 3 colours and uses all three, so the hub touching every rim vertex needs a fourth: **χ(W₅) = 4**. This is the standard counterexample to “χ always equals ω”.
- **Greedy upper bound:** colour vertices in any order, each time giving the first unused colour among its already-coloured neighbours. A vertex has at most Δ neighbours, so greedily it can need at most Δ + 1 colours, giving **χ(G) ≤ Δ(G) + 1**. Greedy can overuse colours depending on order (a bad order on a bipartite path may use 3 colours when 2 suffice), so Δ + 1 is an upper bound, not the answer.
- **Brooks' theorem:** for a connected graph that is neither complete Kₙ nor an odd cycle, **χ(G) ≤ Δ(G)** (except small trivial cases). So the only connected graphs with χ = Δ + 1 are complete graphs and odd cycles.

The **Four Colour Theorem** says every **planar** graph has χ ≤ 4. It is tight: K₄ is planar and needs 4. (Any map colouring problem is a planar graph colouring problem by taking countries as vertices and shared borders as edges.) GATE uses this as a fact, usually paired with planarity or wheel examples — not for proof.

### Counting colourings: a useful extra tool

The number of proper k-colourings is a polynomial in k called the **chromatic polynomial** P(G, k). Two facts make small questions routine:

- By **deletion–contraction**, for any edge e: P(G, k) = P(G − e, k) − P(G / e, k), where G − e deletes the edge and G / e contracts it. Intuition: colourings of G − e either give the endpoints different colours (exactly the colourings of G) or the same colour (which correspond to colouring the contracted graph G / e).
- For a **tree** T on n vertices: **P(T, k) = k(k − 1)^(n − 1)**. Colour the root in k ways, and each of the n − 1 remaining vertices has k − 1 choices different from its parent; no other constraint exists because there are no cycles. In particular χ(T) = 2 for n ≥ 2.

For a cycle Cₙ, deletion–contraction gives P(Cₙ, k) = (k − 1)ⁿ + (−1)ⁿ(k − 1), which is 0 at k = 2 when n is odd (confirming χ(Cₙ) = 3 for odd n) and positive at k = 2 for even n. A triangle K₃ has P(k) = k(k − 1)(k − 2); Kₙ has P(k) = k(k − 1)⋯(k − n + 1).

### Recognising the answer quickly

- A graph with an edge and a triangle has χ ≥ 3; one with an odd cycle has χ ≥ 3.
- Bipartite (no odd cycle) with at least one edge → χ = 2.
- Trees and even cycles: χ = 2.
- Odd cycle: χ = 3.
- Odd wheel: χ = 4; even wheel (rim even cycle has a 2-colouring, hub gets a third) → χ = 3.
- A graph with K₄ → χ ≥ 4; planar graphs never need more than 4.
- If a graph contains an odd cycle, any 3-colouring of it is forced to use all 3 colours, so a vertex adjacent to every vertex of the odd cycle forces a fourth (this is exactly the odd wheel argument).

**Try it — break an odd ring with two colours, then repair it.** Start on C₅. Select colour 1 and paint A, then alternate colours 1, 2 around the rim (B = 2, C = 1, D = 2). When you reach E, its neighbours D and A have colours 2 and 1, so E cannot take either colour and the incident edges glow red until you give E colour 3. The sandwich card shows ω = 2 ≤ χ = 3 ≤ Δ + 1 = 3. Now switch to **Wheel W₅**: paint the rim with 3 colours, then try the hub F — it is adjacent to all five rim vertices, so it sees all three colours and needs colour 4; notice ω = 3 but χ = 4. Compare the **prism** (two triangles joined by a matching): paint each triangle with colours 1, 2, 3 and repeat the same pattern on the opposite triangle, getting χ = 3 even though there are many triangles. Finally switch to **C₆** and find a 2-colouring, then press **Run greedy** on each preset to see how greedy in alphabetical order sometimes uses more colours than optimal.

\`\`\`widget
{"kind":"coloring","preset":"c5"}
\`\`\`

**Quick self-check.** What is χ(K₅)? 5 (not planar anyway; clique = all 5). χ(K₃,₃)? 2 — it is bipartite. χ(C₇)? 3. χ of a tree on 100 vertices? 2. A graph has Δ = 4 and is neither K₅ nor an odd cycle; what is the best general upper bound? χ ≤ 4 by Brooks. How many proper 3-colourings does a path on 4 vertices have? 3·2³ = 24. Is a graph with χ = 3 necessarily containing a triangle? No — C₅ has χ = 3 and no triangle.`,
      },
      {
        title: "Planarity, Euler bounds and Kuratowski's theorem",
        body: `A graph is **planar** if it can be drawn in the plane without edge crossings. The drawing itself is a **plane graph** (a planar embedding): edges meet only at shared endpoints. Curved edges are allowed, and you may redraw freely; planarity is about whether **some** crossing-free drawing exists, not whether your first picture has a crossing. K₄ is planar (a triangle with a vertex in the middle), even though the usual four-dots-in-a-square drawing has crossings. Planar graphs model circuit boards and maps; nonplanarity forces expensive layer-crossings or vias.

### Euler's formula and the face-counting bound

A crossing-free connected graph divides the plane into regions called **faces**, counting the unbounded outer face too. For a connected plane graph with V ≥ 1 vertices, E edges and F faces:

**V − E + F = 2.** (Equivalently F = E − V + 2.)

For a **disconnected** plane graph with c components the formula becomes **V − E + F = 1 + c**. For a forest, F = 1 (only the outer face), and indeed V − (V − 1) + 1 = 2 for a connected tree.

Each edge has two sides and therefore borders two faces (possibly the same face on both sides for a bridge), so the sum of the lengths of all face boundaries is **2E**. In a simple graph with V ≥ 3 every face boundary has length at least 3 (no loops or parallel edges to make a 2-sided face), hence **3F ≤ 2E**. Substituting F = E − V + 2:

3(E − V + 2) ≤ 2E ⟹ **E ≤ 3V − 6** (simple planar, V ≥ 3).

If the graph is also **triangle-free** (in particular bipartite), every face has length at least 4, so 4F ≤ 2E and

**E ≤ 2V − 4** (simple planar triangle-free / bipartite, V ≥ 3).

Consequences to memorise together:

- **K₅ is nonplanar:** V = 5, E = 10 > 3·5 − 6 = 9.
- **K₃,₃ is nonplanar:** it is bipartite (triangle-free) with V = 6, E = 9 > 2·6 − 4 = 8. (The general bound 3V − 6 = 12 would not catch it, which is why the triangle-free refinement matters.)
- **K₄ is planar and extremal:** E = 6 = 3·4 − 6. In general, a planar graph with 3V − 6 edges is a **triangulation**: every face, including the outer one, is a triangle. Such maximal planar graphs exist for every V ≥ 3.
- Every planar simple graph has at least one vertex of degree **≤ 5** (average degree < 6). In a simple planar bipartite graph some vertex has degree **≤ 3** (average degree < 4). This is the starting point for five-colour and four-colour proofs.

**Critical warning.** The inequalities are **necessary, not sufficient**. Passing E ≤ 3V − 6 does not make a graph planar. Subdivide one edge of K₅: V = 6, E = 11 ≤ 12 passes the count, yet the graph is still nonplanar because subdivision does not cure planarity — the K₅ structure is still hidden inside. So in a proof: violating E ≤ 3V − 6 (or E ≤ 2V − 4 when triangle-free) **certifies nonplanarity**, but satisfying it proves nothing until you either draw the graph without crossings or check the forbidden-minor criterion.

### Kuratowski's theorem and Wagner's theorem

A **subdivision** of a graph is obtained by inserting degree-2 vertices along edges. **Kuratowski's theorem:** a graph is planar **if and only if** it contains no subgraph that is a subdivision of K₅ or K₃,₃. Equivalently, the minimal nonplanar graphs are exactly the subdivisions of K₅ and K₃,₃: every nonplanar graph contains one on a subset of its edges (as a **topological minor**). **Wagner's theorem** gives the same obstruction with **minors**: a graph is planar iff it has no K₅ minor and no K₃,₃ minor. (A minor allows deleting edges/vertices and **contracting** edges; the two statements are equivalent for planarity though the edge-contraction closure makes Wagner useful in algorithm talks.) Both graphs are the two **forbidden Kuratowski graphs**; adding edges, subdividing edges or contracting edges inside a piece of them never restores planarity, and deleting edges/vertices can. Planarity is also closed under taking subgraphs and subdivisions (subdividing an edge preserves planarity).

### Useful consequences and edge cases

- **Every tree and forest is planar**; **every outerplanar graph** (drawable with all vertices on the outer face) satisfies E ≤ 2V − 3 for V ≥ 2, but that is a separate, stronger bound, not the 3V − 6 planar bound.
- Every planar graph is 4-colourable (Four Colour Theorem); every planar triangle-free graph is 3-colourable by Grötzsch's theorem — nice facts, not a replacement for face-counting arguments.
- Removing one edge from a planarity bound: a simple planar graph always has a vertex of degree at most 5 and is 5-degenerate; for the triangle-free case degree at most 3 (bipartite planar, 3-degenerate).
- A plane graph is **self-dual** if its faces/vertices graph is isomorphic to itself; the tetrahedron K₄ is the classic example. Duals convert face colouring into vertex colouring, which is why the Four Colour Theorem is about planar graphs.
- With multiple components, add each component's Euler contribution; with multiple edges or loops the face-length lower bounds fail (parallel edges bound a 2-sided face, loops a 1-sided face).

**Try it — from bound to witness.** Start on the **K₅** preset: V = 5, E = 10, the non-triangle-free bound is 3·5 − 6 = 9 and the bar shows 10 over by 1, so the verdict forces nonplanarity. Switch to **K₃,₃** and flip the triangle-free switch on: the bound drops from 12 to 2·6 − 4 = 8, and 9 now violates it (with the switch off it would have passed — that is why the refinement is essential). Try **Wheel W₅**: V = 6, E = 10 ≤ 12 and F = 6 faces; it is planar. Now choose **Subdivided K₅**: V = 6, E = 11 ≤ 12, the edge count passes, yet the verdict still says nonplanar — a Kuratowski witness. Change V to 7 while leaving E around 11–12 and see the bound rise to 15; passing a bound never proves planarity. Finally take **Cube Q₃**: triangle-free, V = 8, E = 12 = 2·8 − 4 exactly, F = 6 squares, 8 − 12 + 6 = 2.

\`\`\`widget
{"kind":"planarity","preset":"k33"}
\`\`\`

**Quick self-check.** Can a simple planar graph on 7 vertices have 16 edges? No: 3·7 − 6 = 15 is the maximum. Can a bipartite planar simple graph on 7 vertices have 11 edges? No: 2·7 − 4 = 10. Is a graph with 6 vertices and 11 edges necessarily planar? No: subdivided K₅ has 6 vertices and 11 edges and is nonplanar. Does a planar graph with 6 vertices and 12 edges exist? Yes, an octahedron: 3·6 − 6 = 12 and all 8 faces are triangles (check 6 − 12 + 8 = 2). Is K₃,₃ a subdivision of K₅? No — Kuratowski has two separate obstructions: K₃,₃ is itself the second type.`,
      },
      {
        title: "Hamiltonian cycles, Dirac and Ore",
        body: `A **Hamiltonian cycle** is a simple cycle that visits **every vertex** exactly once and returns to its start. A **Hamiltonian path** visits every vertex exactly once but need not return; a graph containing a Hamiltonian cycle is called **Hamiltonian**. The contrast with Euler is the classic exam distinction: an **Euler** circuit uses every **edge** exactly once and has a simple degree test; a **Hamiltonian** cycle uses every **vertex** exactly once and deciding whether one exists is NP-complete in general. The same graph can pass one test and fail the other: the triangular prism has a Hamiltonian cycle but every degree is 3, so it has no Euler trail; along a path Pₙ there is an Euler trail using every edge once, yet no cycle at all. Wheel graphs with a hub and a rim cycle are Hamiltonian: walk around the rim, and splice the hub into any rim edge u–v by replacing u–v with u–hub–v. A tree on n ≥ 3 is never Hamiltonian, and a tree has a Hamiltonian path **iff** it is itself a path Pₙ (a vertex of degree ≥ 3 cannot be entered and left twice by one simple path).

### Necessary conditions: quick ways to prove non-Hamiltonian

- **Minimum degree ≥ 2** is necessary for a Hamiltonian cycle; a degree-1 vertex kills every cycle idea immediately. For a Hamiltonian path, at most two vertices may have degree 1, and no tree with a branching vertex can work.
- **No cut vertex** (2-connectedness) for n ≥ 3. If removing one vertex leaves two or more components, the cycle minus that vertex must still connect everything as one path, impossible. More generally, a Hamiltonian graph is **1-tough**: deleting any nonempty set S of vertices leaves at most **|S| components**, because the cycle minus |S| vertices breaks into at most |S| path pieces. More than |S| components in G − S is a certificate of non-Hamiltonicity.
- **Independence bound:** in a Hamiltonian graph, an independent set cannot have more than ⌊n/2⌋ vertices, since independent vertices must be separated by non-independent vertices around the cycle. Equivalently **α(G) ≤ n/2**.
- **Bipartite balance:** in a bipartite graph with parts X and Y, a Hamiltonian cycle must alternate between parts, so **|X| = |Y|** is necessary; a Hamiltonian path needs **| |X| − |Y| | ≤ 1**. This explains why K₃,₃ (3 and 3) is Hamiltonian while K₂,₃ has no Hamiltonian cycle.

### Sufficient conditions: guaranteed Hamiltonian

These are theorems giving existence from degree information alone; they are sufficient, never necessary.

- **Dirac's theorem:** if G is a simple graph with n ≥ 3 and every vertex has degree at least n/2, then G is Hamiltonian.
- **Ore's theorem:** if G is a simple graph with n ≥ 3 and **deg(u) + deg(v) ≥ n for every pair of non-adjacent vertices u, v**, then G is Hamiltonian. Dirac follows immediately because if δ ≥ n/2, every pair of non-adjacent vertices has degree sum ≥ n.
- **Bondy–Chvátal closure (optional refinement):** repeatedly add an edge uv between non-adjacent u and v whenever deg(u) + deg(v) ≥ n. The graph is Hamiltonian iff the resulting closure is; Ore is the special case where the original graph already equals its closure.

Dirac's bound cannot be lowered: take two copies of K_{m+1} sharing a single vertex. The graph has n = 2m + 1 vertices, min degree m = (n − 1)/2 < n/2, and the shared vertex is a cut vertex, so it is non-Hamiltonian. High degree helps, but the conditions are not necessary: every cycle Cₙ (n ≥ 5) is Hamiltonian while δ = 2 < n/2. The **Petersen graph** (10 vertices, 3-regular, 3-connected) is the famous non-Hamiltonian graph showing that degree and connectivity alone never force a Hamiltonian cycle (it does have a Hamiltonian path — it is hypohamiltonian: deleting any vertex makes it Hamiltonian).

### Counting Hamiltonian cycles

- In **Kₙ** (n ≥ 3), fix a starting vertex, arrange the remaining n − 1 vertices in order: (n − 1)! directed cycles; each undirected cycle was counted twice (two directions), so the number is **(n − 1)!/2**. Check n = 4: 3!/2 = 3 cycles.
- In **K_{n,n}**, a cycle alternates sides. Starting at a fixed X-vertex, arrange the other X-vertices in (n − 1)! ways and the Y-vertices in n! ways, then divide by 2 for direction: **n!(n − 1)!/2** undirected Hamiltonian cycles. Check n = 2: 2!·1!/2 = 1 (the single C₄).
- A Hamiltonian cycle of minimum total weight in a weighted complete graph is the **Travelling Salesman Problem**, whose combinatorial core is Hamiltonian cycles; the decision version being NP-complete is why no simple Euler-style degree test exists.

**Try it — find the hidden cycle, then break it.** Open the lab on the **Triangular prism**: the live panel reports Hamiltonian cycle = Yes but no Euler trail (all six degrees are 3). Try to trace a Hamiltonian cycle yourself before looking: A–B–E–D–F–C–A uses six vertices and closes. Now toggle off the spoke A–D (click A then D): degrees drop to 2 at A and D, and a Hamiltonian cycle still exists: A–B–E–D–F–C–A. Toggle off a second matching spoke B–E as well: the only remaining spoke between the two triangles is C–F, which becomes a bridge, and the Hamiltonian verdict flips to No — removing vertices C or F disconnects the graph, matching the toughness obstruction. Switch to **W₅**: note the Hamiltonian verdict stays Yes even though the panel still reports no Euler trail (all degrees odd). Switch to **K₃,₃**: bipartite with equal parts 3 and 3, so Hamiltonian = Yes; then switch to **Path P₆** to see Euler trail = Yes while Hamiltonian cycle = No. Finally press Empty graph and build K₄ by adding all six edges: watch Hamiltonian turn Yes and bipartite stay No.

\`\`\`widget
{"kind":"graph","preset":"prism"}
\`\`\`

**Quick self-check.** Is the complete bipartite graph K₂,₄ Hamiltonian? No — bipartition sizes 2 and 4 differ by more than 1, so not even a Hamiltonian path exists. Is K₅,₅ Hamiltonian? Yes, equal parts and all edges across, so alternating works. A graph has n = 6 and every vertex degree at least 3; does Dirac guarantee a Hamiltonian cycle? Yes, 3 = 6/2, so Dirac applies. Does a non-Hamiltonian graph on 8 vertices with degree sum of every non-adjacent pair ≥ 8 exist? No — Ore's theorem would force it to be Hamiltonian. How many undirected Hamiltonian cycles does K₅ have? 4!/2 = 12. Does a graph with a Hamiltonian path necessarily have a Hamiltonian cycle? No: P₄ has a Hamiltonian path but no cycle. Does every Hamiltonian graph have an even number of vertices? No: C₃ and K₃ are Hamiltonian.`,
      },
    ],
    worked: [
      {
        title: "Reading a policy promise as an implication",
        body: `A policy says: **“If a pull request passes all CI checks, it can be merged.”** Four situations are possible for one pull request:

| CI passes? p | Merge allowed? q | Does p → q hold? |
|---|---|---|
| True | True | True — the promise was kept |
| True | False | **False** — the only violation |
| False | True | True — the antecedent never happened, so the rule is not broken |
| False | False | True — again, the rule was never triggered |

Step 1: identify the hypothesis and conclusion to write the implication p → q. Step 2: translate the promise into the equivalent OR form: **p → q ≡ ¬p ∨ q**. Row by row, “not p or q” is false only when p is true and q is false, exactly matching the table.

Step 3: write its relatives precisely:

- **Converse:** q → p: “If a pull request can be merged, it passed all CI checks.” This is **not** equivalent to the policy. A manager could merge with CI failing in the row p = False, q = True: the original p → q is true (never triggered) while the converse is false.
- **Inverse:** ¬p → ¬q: “If it does not pass CI, it cannot be merged.” Also not equivalent: same row p = False, q = True makes the inverse false while p → q stays true.
- **Contrapositive:** ¬q → ¬p: “If it cannot be merged, it did not pass CI.” This **is** equivalent to p → q. If the merge is forbidden, the CI exception (the only way the policy is broken) cannot be a pass, so CI must have failed.

Step 4: use this to answer equivalence questions cleanly. A formula equivalent to p → q must agree on all four rows. Equivalent forms include **¬q → ¬p** (contrapositive), **¬p ∨ q** (expansion), and **¬(p ∧ ¬q)** (negation of the unique bad case). The converse q → p and inverse ¬p → ¬q are equivalent to each other but not to p → q. Many exam distractors are just the inverse written in a different order — check by rewriting each option into ¬p ∨ q shape or by testing the single row p = False, q = True (for converse/inverse traps) or p = True, q = False (for the original).

Step 5: watch the word “unless”. “It can be merged unless CI fails” means ¬(CI fails) → merged, i.e. p → q if p means CI passes. “p only if q” also means p → q: q is necessary for p. “p if q” means q → p. One necessary row test or the contrapositive catches all three.`,
      },
      {
        title: "Rewriting a formula into CNF and refuting by resolution",
        body: `**Part (a): rewrite F = (p → q) → r into CNF.** Work algebraically, remembering that the outer arrow has the whole implication as its antecedent.

1. Eliminate the two implications: p → q ≡ ¬p ∨ q, so F ≡ ¬(¬p ∨ q) ∨ r.
2. Push the negation inward with De Morgan: ¬(¬p ∨ q) ≡ p ∧ ¬q. Hence F ≡ (p ∧ ¬q) ∨ r.
3. Distribute OR over AND to reach a conjunction of clauses: (p ∧ ¬q) ∨ r ≡ **(p ∨ r) ∧ (¬q ∨ r)**. That is CNF, and in fact there are two clauses. It is also easy to read: F is true unless r is false and simultaneously p is false or q is true.

**Part (b): use resolution to prove the conclusion.** Rules given:

- R1: If the server is up, the database is reachable: U → D.
- R2: If the database is reachable, backups finish: D → B.
- R3: Backups do not finish: ¬B.
- Claim: therefore the server is not up, ¬U.

Convert to clauses: R1 gives {¬U, D}; R2 gives {¬D, B}; R3 is the unit clause {¬B}. To prove ¬U, add the negation of the conclusion as a clause: ¬(¬U) is U, so add {U}.

Resolve in order:

1. {U} and {¬U, D} on U give {D}.
2. {D} and {¬D, B} on D give {B}.
3. {B} and {¬B} on B give the empty clause □.

The empty clause means no truth assignment satisfies all premises together with ¬(¬U) = U. Therefore every assignment making the premises true has ¬U true, so the premises entail the server is not up.

**Why this is airtight.** Resolution only produces logical consequences of the clauses it uses: (A ∨ x) ∧ (B ∨ ¬x) entails A ∨ B because x is either false (then A must be true) or true (then B must be true). The empty clause is unsatisfiable, so deriving it from premises plus the negated goal is a proof by contradiction in CNF form. Soundness: any model of the premises extending to a model with the derived clause would satisfy the empty clause, impossible. Completeness: for propositional logic, if the clause set is unsatisfiable, some resolution sequence exists (though not every blind strategy finds it quickly). Notice the third premise is needed: without ¬B, the clauses {¬U, D}, {¬D, B}, {U} are satisfied by U = D = B = True, consistent with the server being up.`,
      },
      {
        title: "Translating university statements into nested quantifiers",
        body: `Let the domain be all students and all exams at a university, with **Pass(s, e)** meaning student s passed exam e.

**Example 1: “Every student passed some exam.”** The word order is ∀ student followed by ∃ exam: **∀s ∃e Pass(s, e)**. The witness exam may depend on the student — one student might pass only Algorithms while another passes only Databases. If the domain is nonempty, this implies that at least one pass happened: pick any s, get an e with Pass(s, e), so ∃s∃e Pass(s, e). It does **not** imply “some student passed every exam”.

**Example 2: “Some student passed every exam.”** This is **∃s ∀e Pass(s, e)**: one fixed student works for all exams. This is strictly stronger than Example 1 when there is more than one student. To refute Example 1, you would need a student who failed every exam; to refute Example 2, for each student you only need to name one exam they failed.

**Negations — swap ∀ and ∃ and negate the body.**

- ¬(∀s∃e Pass(s, e)) ≡ **∃s∀e ¬Pass(s, e)**: “some student failed every exam.” A single repeated failure certificate.
- ¬(∃s∀e Pass(s, e)) ≡ **∀s∃e ¬Pass(s, e)**: “every student failed at least one exam.” These two negations differ; do not collapse them.

**Trap: “Not every student passed every exam.”** The sentence is ¬(∀s ∀e Pass(s, e)). Pushing the negation through both universal quantifiers gives **∃s ∃e ¬Pass(s, e)**: “some student failed some exam.” It is **not** ∀s ∃e ¬Pass(s, e) (“every student failed at least one exam”), which is much stronger and would be false if one student aced everything.

**What is implied by ∀s ∃e Pass(s, e)?** Consider the four candidate statements in a typical GATE pattern.

1. ∃e ∀s Pass(s, e): a single exam everyone passed. **Not implied.** Domain {s₁, s₂}, exams {e₁, e₂}, only s₁–e₁ and s₂–e₂ passed. The premise holds, the candidate fails.
2. ∃e ∃s Pass(s, e): some exam was passed by someone. **Implied** for a nonempty domain: take any student and their witness.
3. ∀e ∃s Pass(s, e): every exam was passed by someone. **Not implied** (add an exam nobody took in the same model).
4. ¬∃s ∀e ¬Pass(s, e): nobody failed every exam. Rewrite ∃s∀e¬Pass ≡ “some student failed all exams”; its negation is exactly ∀s∃e Pass(s, e) after swapping quantifiers. **Implied** — it is literally the premise up to notation.

The recurring error is treating “for every x there exists y” as “there exists one y for every x”. A two-element model with the equality relation is the standard counterexample: ∀x∃y (x = y) is true (pick y = x), but ∃y∀x (x = y) is false, because no single element equals both.`,
      },
      {
        title: "Contrapositive, contradiction and induction in action",
        body: `**Problem 1: If n² is even, then n is even.** Direct proof is possible by factoring n = 2k or 2k + 1 after splitting on parity, but the **contrapositive** is cleaner: prove “if n is odd, then n² is odd.” Write n = 2k + 1 for an integer k. Then

n² = (2k + 1)² = 4k² + 4k + 1 = 2(2k² + 2k) + 1,

which is twice an integer plus 1, hence odd. Since p → q is logically equivalent to ¬q → ¬p, the original statement follows. Notice we never assumed n² was even here — we used the negation of the conclusion only.

**Problem 2: For every integer n ≥ 5, 2ⁿ > n².** Use **mathematical induction** with base case n₀ = 5.

- Base: 2⁵ = 32 > 25 = 5². True.
- Inductive step: assume for some k ≥ 5 that 2ᵏ > k² (the inductive hypothesis). Then 2ᵏ⁺¹ = 2·2ᵏ > 2k². To reach (k + 1)², compare:

2k² − (k + 1)² = k² − 2k − 1 = (k − 1)² − 2.

For k ≥ 5, (k − 1)² − 2 ≥ 16 − 2 = 14 > 0, so 2k² > (k + 1)². Chaining the inequalities gives 2ᵏ⁺¹ > 2k² > (k + 1)², completing the step.

By induction, the inequality holds for all n ≥ 5. Why start at 5? At n = 4, 2⁴ = 16 equals 4², so strict inequality fails, and at n = 3, 8 < 9. The inductive step inequality 2k² > (k + 1)² holds for k ≥ 4, so the base case is exactly what forces the starting point n₀ = 5. Starting the induction at a valid base is mandatory; a base case that does not satisfy the claim breaks the whole chain.

**Problem 3: Disprove “every prime is odd.”** A single counterexample is a complete disproof of a universal statement: 2 is prime and even. No number of failed searches for a counterexample is a proof; a proof must cover an arbitrary element.

**Problem 4: There are infinitely many primes.** Proceed by **contradiction**. Suppose only finitely many primes exist, list them as p₁, p₂, …, pₖ, and form N = p₁p₂⋯pₖ + 1. N > 1 has a prime divisor q by the fundamental theorem of arithmetic. Since the list contains all primes, q = pⱼ for some j. But pⱼ divides p₁⋯pₖ, so pⱼ divides N − p₁⋯pₖ = 1, impossible for a prime pⱼ ≥ 2. This contradicts the assumption that the list was complete, so no finite list exists. Note that we do not claim N is prime (it need not be); we only use that N has some prime factor not on the list. The contradiction is with the assumption “the list contains all primes”, not with arithmetic itself.

**Problem 5: “If a graph has a vertex of odd degree, it has at least two odd-degree vertices.”** A direct proof uses the handshake lemma: Σ deg(v) = 2|E| is even. If exactly one vertex had odd degree, the sum would be odd plus even values, an odd number, contradicting that the sum is even. Hence odd-degree vertices come in pairs. This is also a neat example of why proving a universal fact can be quicker from an invariant than from case analysis.

**Choosing the method.** Use direct proof when the conclusion follows naturally from unpacking the definitions; use contrapositive when assuming ¬q gives cleaner algebra; use contradiction when the statement is naturally negative or global (“no largest prime”, “√2 is irrational”) or when you need both the hypothesis and the negated conclusion together; use induction for statements indexed by n where the truth at k feeds the truth at k + 1.`,
      },
      {
        title: "Three-exam inclusion–exclusion with a Venn check",
        body: `In a batch of **100 students**, 60 passed C, 50 passed M, 40 passed P. Also 25 passed C and M, 20 passed C and P, 15 passed M and P, and 10 passed all three. Find how many passed at least one, exactly one, exactly two, and none.

**Step 1: draw the three sets and name every region.** Let c = |C|, m = |M|, p = |P|. Put the innermost overlap (all three) in first: **10**. Then peel outward:

- C and M only = 25 − 10 = 15; C and P only = 20 − 10 = 10; M and P only = 15 − 10 = 5. So **exactly two = 15 + 10 + 5 = 30**.
- C only = 60 − 15 − 10 − 10 = 25; M only = 50 − 15 − 5 − 10 = 20; P only = 40 − 10 − 5 − 10 = 15. So **exactly one = 25 + 20 + 15 = 60**.

**Step 2: union by inclusion–exclusion and cross-check.** |C ∪ M ∪ P| = 60 + 50 + 40 − 25 − 20 − 15 + 10 = 150 − 60 + 10 = **100**. Check from regions: 60 + 30 + 10 = 100. Since the union already contains all 100 students, **none = 100 − 100 = 0**.

**Step 3: why the signs alternate.** An element lying in exactly r of the sets appears in C(r, 1) single sets, C(r, 2) pairwise intersections, C(r, 3) triple intersections, and so on. Its net contribution to the alternating formula is

C(r, 1) − C(r, 2) + C(r, 3) − ⋯ + (−1)ʳ⁺¹ C(r, r).

For r = 1 this is 1; for r = 2 it is 2 − 1 = 1; for r = 3 it is 3 − 3 + 1 = 1; for r = 0 it is 0. Every element in the union therefore survives with weight exactly 1, and every element outside all sets survives with weight 0 — the formula counts |C ∪ M ∪ P| with no over- or under-count.

**Step 4: complement question.** “How many passed none?” is |U| − |C ∪ M ∪ P| = 0 here. “How many passed exactly one?” is **not** obtained by inclusion–exclusion on the union alone; it needs the region-by-region subtraction above. A handy check from the raw data: sum of singles − 2·(exactly two) − 3·(all three) = 150 − 2·30 − 3·10 = 60, because a student in exactly one set was counted once, one in exactly two was counted twice and must be removed twice, and one in all three was counted three times. That reproduces exactly one without listing regions.

**Try it on the Venn lab.** Set the target expression to **A ∩ B ∩ C** and shade only the central region, then check; switch to **(A ∪ B ∪ C)′** and verify that only the outside region qualifies, matching the complement step.

\`\`\`widget
{"kind":"venn","expr":"triple"}
\`\`\`

**Trap to avoid.** A frequent error is subtracting pairwise overlaps twice, as if each overlap were independent. Inclusion–exclusion pairs each r-set with the full alternating sum: triple membership contributes 3 − 3 + 1 = 1, not 3 − 3 = 0. Region-first bookkeeping makes the formula impossible to misremember.`,
      },
      {
        title: "Closures, parity classes and congruence",
        body: `**Part (a): verify an equivalence relation from its pairs.** On A = {1, 2, 3, 4}, define a R b when a and b have the same parity (both odd or both even). List the ordered pairs:

R = {(1,1), (1,3), (3,1), (3,3), (2,2), (2,4), (4,2), (4,4)}.

- **Reflexive:** every a relates to itself: (1,1), (2,2), (3,3), (4,4) are all present.
- **Symmetric:** each off-diagonal pair comes with its reverse: (1,3) and (3,1); (2,4) and (4,2).
- **Transitive:** if a and b have equal parity and b and c have equal parity, then a and c have equal parity. In pairs: (1,3) and (3,1) give (1,1), already present; the relation is a union of two complete 2×2 blocks so every chain stays inside its block.

So R is an equivalence relation. Its equivalence classes are [1] = [3] = {1, 3} and [2] = [4] = {2, 4}. They are disjoint, nonempty, and cover A: the partition is **{1, 3} | {2, 4}**. The number of ordered pairs is 8 = 2² + 2², the sum of squared class sizes. (The matrix is block diagonal with two 2×2 all-1 blocks.)

**Part (b): compute closures of a directed relation.** On {1, 2, 3, 4}, let S = {(1,2), (2,3), (3,1), (3,4)}. Think of the pairs as arrows.

- **Reflexive closure** S ∪ {(a,a)}: add (1,1), (2,2), (3,3), (4,4) — 4 new pairs (8 total).
- **Symmetric closure** S ∪ S⁻¹: add (2,1), (3,2), (1,3), (4,3) — 4 new pairs (8 total).
- **Transitive closure** S⁺: add (a, c) whenever a reaches c by a nonempty directed path. The cycle 1 → 2 → 3 → 1 makes every ordered pair among {1, 2, 3} reachable: (1,2), (2,3), (3,1) are given; (1,3) via 1→2→3, (2,1) via 2→3→1, (3,2) via 3→1→2; and the three loops (1,1), (2,2), (3,3) via going around the cycle. From any of 1, 2, 3 we can continue through 3 → 4, giving (1,4), (2,4), (3,4). Vertex 4 has no outgoing arrow, so nothing starting at 4 is added. **Total 12 pairs:** all 9 pairs on {1,2,3} plus (1,4), (2,4), (3,4).
- **Reflexive–transitive closure** S*: also allows length-0 paths, i.e. all (a,a). Three of (1,1), (2,2), (3,3) are already in S⁺, so only (4,4) is added, giving **13 pairs**.

**Part (c): boundary cases.** On a non-empty set, the empty relation ∅ is irreflexive, symmetric, antisymmetric and transitive, so it is **not** an equivalence relation (reflexivity fails). The universal relation A × A is an equivalence relation with one class; equality is an equivalence relation with singleton classes. An antisymmetric relation can also be symmetric only if it is a subset of equality.

**Part (d): count equivalence relations on a 3-element set.** By the equivalence–partition correspondence, count partitions of {1, 2, 3}: one block {123}; two blocks of sizes {12}|{3}, {13}|{2}, {23}|{1} (3 of these); three singleton blocks {1}|{2}|{3}. Total 1 + 3 + 1 = **5** = B₃. Each partition yields exactly one equivalence relation (put (a,b) in R when a and b lie in the same block), so there are 5 equivalence relations.`,
      },
      {
        title: "Meet, join and the divisor lattice of 18",
        body: `Consider the positive divisors of **18** ordered by divisibility: D₁₈ = {1, 2, 3, 6, 9, 18}. Write a ≼ b when a divides b.

**Step 1: verify it is a partial order.** a | a (reflexive). If a | b and b | a for positive integers then a = b (antisymmetric). If a | b and b | c then a | c (transitive). So (D₁₈, |) is a poset. It is **not** a total order: 2 and 9 are incomparable (neither divides the other), and so are 3 and 2.

**Step 2: draw the Hasse diagram with covers only.** x ⋖ y means x | y and no divisor z of y lies strictly between. Covers here:

- 1 covers nothing below; 2 and 3 cover 1 (both prime).
- 6 is divisible by 2 and 3 with no intermediate divisor, so 2 ⋖ 6 and 3 ⋖ 6.
- 9 has the chain 1 < 3 < 9, so 3 ⋖ 9; 1 is not connected directly to 9 in the diagram because the path through 3 already encodes it.
- 18 has divisors 1, 2, 3, 6, 9, 18; the maximal proper divisors are 6 and 9, so 6 ⋖ 18 and 9 ⋖ 18.

Levels: 1 at bottom; 2 and 3 above 1; 6 above both 2 and 3; 9 above 3; and 18 above 6 and 9. The unique minimal element and least element is **1** (divides everything); the unique maximal and greatest element is **18** (divisible by everything). **Atoms** (elements covering 1) are 2 and 3.

**Step 3: meet and join.** For divisors of 18, the **greatest lower bound** of a and b is gcd(a, b) (it divides both and every common divisor divides it); the **least upper bound** is lcm(a, b) (which is a divisor of 18 because both divide 18). Every pair has both, so D₁₈ is a **lattice**. Examples:

- meet(6, 9) = gcd(6, 9) = 3; join(6, 9) = lcm(6, 9) = 18.
- meet(2, 3) = 1; join(2, 3) = 6.
- meet(9, 2) = 1; join(9, 2) = 18.

**Step 4: is it Boolean?** A finite lattice is a **Boolean algebra** exactly when it is distributive, has 0 (bottom, here 1) and 1 (top, here 18), and every element a has a complement a′ with meet(a, a′) = 0 and join(a, a′) = 1. In D₁₈ meet = gcd, join = lcm, so a complement of 3 would need gcd(3, x) = 1 (so x is not divisible by 3: x ∈ {1, 2}) and lcm(3, x) = 18. But lcm(3, 1) = 3 and lcm(3, 2) = 6, never 18. **3 has no complement**, so D₁₈ is not Boolean. (Its size 6 is also not a power of 2, whereas every finite Boolean algebra has 2ᵏ elements.)

**Step 5: contrast D₃₀ and D₂₄.** D₃₀ has divisors {1, 2, 3, 5, 6, 10, 15, 30}: 30 = 2·3·5 is squarefree, and mapping each divisor to its set of prime factors turns gcd into intersection and lcm into union. Thus D₃₀ ≅ (P({2, 3, 5}), ⊆), a Boolean algebra with 8 = 2³ elements. **D₂₄** = {1, 2, 3, 4, 6, 8, 12, 24} also has 8 = 2³ elements, which tempts students to call it Boolean, but 24 = 2³·3 is not squarefree: the chain 1 < 2 < 4 < 8 has length 4 and 2 has no complement (gcd(2, x) = 1 forces x odd in {1, 3}, whose lcms with 2 are at most 6). D₂₄ is a distributive lattice but not Boolean. In general **the divisor lattice Dₙ is a Boolean algebra iff n is squarefree**; its size is 2^(number of distinct primes) exactly then.

**Try it — click 6 and 9 in the lattice lab.** With n = 18, click 6 and 9: the widget highlights meet 3 and join 18 along the diagram. Now inspect the complement of 3 and the Boolean badge. Switch n to 30: every element gets a unique complement (for instance 6′ = 5 because gcd(6,5) = 1 and lcm(6,5) = 30) and the lattice becomes Boolean. Switch n to 12 and click 2: no complement again, because 12 is not squarefree.

\`\`\`widget
{"kind":"lattice","n":18}
\`\`\`

**Quick check.** In D₁₈, what are meet(2, 9) and join(2, 9)? gcd = 1 and lcm = 18 — both lie in D₁₈, as a lattice requires. Does the Hasse diagram draw an edge straight from 1 to 6? No: 1 < 2 < 6, so 1 ⋖ 6 is false and the transitive edge is omitted; the path 1 → 2 → 6 encodes the relation.`,
      },
      {
        title: "Counting functions between small finite sets",
        body: `Let A = {1, 2, 3, 4} (|A| = 4) and B = {x, y, z} (|B| = 3). A function f : A → B chooses one of 3 outputs for each of 4 inputs, so there are **3⁴ = 81** functions in total.

**Step 1: injective functions.** An injection would need four distinct outputs in a set of size 3. Impossible by the pigeonhole principle: m > n forces two inputs to share an output. Count: **0**. Formula P(3, 4) = 3·2·1·0 = 0, consistent.

**Step 2: surjective functions by inclusion–exclusion.** Let B = {x, y, z}, and let Eₓ be the set of functions missing x, E_y miss y, E_z miss z. A function is surjective iff it lies in none of these sets. Each |E_c| = 2⁴ = 16 (only two outputs available). Each pairwise intersection, like Eₓ ∩ E_y, forces all four inputs to z: 1⁴ = 1 function; there are C(3, 2) = 3 such pairs. The triple intersection is empty (no outputs allowed). Inclusion–exclusion on the union of misses:

|Eₓ ∪ E_y ∪ E_z| = 3·16 − 3·1 + 0 = 48 − 3 = 45.

So surjective functions = 81 − 45 = **36**. Equivalently direct inclusion–exclusion from all functions: 3⁴ − C(3,1)·2⁴ + C(3,2)·1⁴ = 81 − 48 + 3 = **36**. Check by Stirling numbers: surjections = 3!·S(4, 3). S(4, 3) = 3·S(3, 3) + S(3, 2) = 3·1 + 3 = 6 (shapes 2 + 1 + 1: pick the pair, C(4, 2) = 6). So 6·6 = 36. ✓

**Step 3: bijections and “neither”.** Since |A| ≠ |B|, bijections = **0** (bijection needs m = n). The set of injective-or-surjective functions is just the surjective set (injective is empty), size 36. Hence “neither injective nor surjective” = 81 − 36 = **45**. If the question instead asks “exactly one of injective, surjective”, that is 36 − 0 = 36.

**Step 4: what changes when m = n = 4?** Total functions = 4⁴ = 256. Injective = P(4, 4) = 4! = 24; surjective = 4⁴ − C(4,1)3⁴ + C(4,2)2⁴ − C(4,3)1⁴ = 256 − 324 + 96 − 4 = 24; bijective = 24. All three counts coincide because for finite equal-size sets injective ⇔ surjective ⇔ bijective. This equivalence fails for infinite sets: f(n) = 2n on ℕ is injective but not surjective; g(n) = ⌊n/2⌋ is surjective but not injective.

**Step 5: composition logic.** Let f : A → B and g : B → C. If g ∘ f is injective, then f must be injective: f(a₁) = f(a₂) ⟹ g(f(a₁)) = g(f(a₂)) ⟹ a₁ = a₂ by injectivity of g ∘ f. But g need not be injective: let A = {1}, B = {1, 2}, C = {7}; f(1) = 1, and g(1) = g(2) = 7. Then g ∘ f is a map from a singleton, hence injective, while g is constant and not injective. Dually, if g ∘ f is surjective, then g must be surjective (every c = g(f(a)) is hit by g), but f need not be surjective.

**Step 6: counting surjections on a small check.** From a 3-element set to a 2-element set: 2³ − C(2,1)·1³ = 8 − 2 = 6 surjections (all functions except the two constant ones), which equals 2!·S(3, 2) = 2·3 = 6. From a 5-element set to a 2-element set: 2⁵ − 2 = 30 = 2!·S(5, 2) = 2·15.`,
      },
      {
        title: "A failure of inverses and three small groups",
        body: `**Part (a): is (ℤ₈, × mod 8) a group?** Elements are 0, 1, 2, …, 7 with operation multiplication reduced mod 8. Multiplication is closed and associative, and 1 is a two-sided identity. Check inverses:

- 0 · x = 0 ≠ 1 for every x; 0 has no inverse.
- 2 · 0 = 0, 2 · 1 = 2, 2 · 2 = 4, 2 · 3 = 6, 2 · 4 = 0, 2 · 5 = 2, 2 · 6 = 4, 2 · 7 = 6 — all even, never 1. So 2 has no inverse; similarly 4 and 6 fail.
- The units are {1, 3, 5, 7}: 1⁻¹ = 1, 3⁻¹ = 3 (3·3 = 9 ≡ 1), 5⁻¹ = 5, 7⁻¹ = 7.

So (ℤ₈, ×) is a commutative **monoid** but not a group. Compare (ℤ₈, + mod 8), which is a cyclic group of order 8 generated by 1.

**Part (b): (ℤ₇*, × mod 7).** Nonzero residues are {1, 2, 3, 4, 5, 6}. Since 7 is prime, every nonzero residue is invertible (by extended Euclid or Fermat: a⁶ ≡ 1 mod 7), so this is an abelian group of order 6. Is it cyclic? Powers of 3:

3¹ ≡ 3, 3² ≡ 2, 3³ ≡ 6, 3⁴ ≡ 4, 3⁵ ≡ 5, 3⁶ ≡ 1.

All six residues appear before returning to 1, so **3 has order 6** and generates ℤ₇*. Thus ℤ₇* ≅ ℤ₆, cyclic. Element orders: 1 has order 1; 6 has order 2 (6² ≡ 1); 2 has order 3 (2³ = 8 ≡ 1); 3 and 5 have order 6; 4 has order 3 (4² = 2, 4³ ≡ 1). By Lagrange, every element order must divide 6 — check: 1, 2, 3, 6 only. Subgroups of ℤ₇*: {1} (order 1), {1, 6} (order 2), {1, 2, 4} (order 3), and all six (order 6). One subgroup of each divisor of 6, as expected for a cyclic group.

**Part (c): S₃.** The six permutations of {1, 2, 3} form a group under composition, order 6. It is **not abelian**: take transpositions a = (12) and b = (23) (cycle notation: map 1→2, 2→1, 3→3; and 1→1, 2→3, 3→2). Composing right-to-left:

- a ∘ b sends 1 → b(1)=1 → a(1)=2; 2 → b(2)=3 → a(3)=3; 3 → b(3)=2 → a(2)=1, so a ∘ b = (1 2 3).
- b ∘ a sends 1 → 2 → 3; 2 → 1 → 1; 3 → 3 → 2, so b ∘ a = (1 3 2) = (1 2 3)⁻¹.

Different, so S₃ is non-abelian of order 6 (the smallest non-abelian group). Its element orders are 1 (identity), 2 (three transpositions: (12), (13), (23)), 3 (two 3-cycles: (123), (132)). Lagrange allows subgroup orders dividing 6, i.e. 1, 2, 3, 6, and all four occur: {e}, ⟨(12)⟩, A₃ = ⟨(123)⟩, and S₃ itself. Note S₃ cannot be generated by one element (no element has order 6), so it is not cyclic.

**Part (d): V₄ = {1, 3, 5, 7} under × mod 8.** Products: 3² ≡ 1, 5² ≡ 1, 7² ≡ 1, 3·5 = 15 ≡ 7, 3·7 = 21 ≡ 5, 5·7 = 35 ≡ 3. Closed, associative, identity 1, every element is its own inverse, so V₄ is an abelian group of order 4. Every non-identity element has order 2, so no element generates all four elements: **V₄ is not cyclic**, though it is abelian; it is isomorphic to ℤ₂ × ℤ₂. This is also the standard counterexample to “union of two subgroups is a subgroup”: {1, 3} and {1, 5} are subgroups, but their union misses 7, which is 3·5, so it is not closed.

**Part (e): Lagrange converse warning.** Lagrange says |H| divides |G| for every subgroup H, so in a group of order 12 subgroup sizes can only be 1, 2, 3, 4, 6, 12. But divisibility is necessary, not sufficient: the alternating group A₄ has order 12 and **no subgroup of order 6**. Never conclude a subgroup of every divisor exists unless the group is cyclic (where it does).

**Try it — interrogate the operation tables.** Open the lab on **ℤ₈ under ×**. Click element 2 in the table headers: the element inspector shows no inverse — the checker says monoid, not group. Now switch to **V₄**: every element is self-inverse, the group is abelian, but no element generates the whole group (not cyclic). Switch to **S₃** and compare the (12)(23) entry with the (23)(12) entry in the table to see non-commutativity directly. Finally check **ℤ₅***: element 2 generates all four elements.

\`\`\`widget
{"kind":"group","preset":"z8mul"}
\`\`\`

**Quick self-check.** Can a group of order 10 have an element of order 4? No: 4 ∤ 10 by Lagrange. Is every abelian group cyclic? No: V₄ is abelian, order 4, not cyclic. Is every group of prime order cyclic? Yes: its only subgroup orders are 1 and p, and any non-identity element generates a subgroup of order p.`,
      },
      {
        title: "Words, committees, gaps and circular seating",
        body: `**Part (a): a word with repeated letters.** Count the distinct arrangements of **COMMITTEE** (9 letters: C×1, O×1, M×2, I×1, T×2, E×2). Start with 9! orderings of 9 labelled tiles. Swapping the two identical M tiles produces the same visible word, so divide by 2!; similarly divide by 2! for the T tiles and 2! for the E tiles:

9!/(2!·2!·2!) = 362880/8 = **45,360**.

The single letters contribute 1! = 1 and change nothing. Each visible word is counted exactly 2·2·2 = 8 times among the 9! labellings, so the division is exact.

**Part (b): non-adjacent women in a row.** Five men and four women sit in a row, no two women adjacent. Rather than subtracting bad cases, build good ones by ordering the constrained free items and using gaps.

1. Arrange the 5 men: 5! = 120 ways. This creates 6 gaps: before the first man, four gaps between men, after the last man: _ M _ M _ M _ M _ M _ .
2. Choose 4 of the 6 gaps for the 4 women: C(6, 4) = 15 ways (at most one woman per gap guarantees separation).
3. Arrange the 4 women in those chosen gaps: 4! = 24 ways.

Total: 120 × 15 × 24 = **43,200**. Why gaps instead of subtraction? Subtracting “two women adjacent” is a messy inclusion–exclusion over overlapping adjacency; the gap method splits into disjoint, exhaustive cases directly.

**Part (c): circular seating with a forced adjacency.** Six people A, B, C, D, E, F sit around a round table (rotations are the same, reflections are different). Total circular orders: fix A to kill rotation, arrange the other five around: (6 − 1)! = 5! = **120**.

How many have A and B adjacent? Glue A and B into one block: there are now 5 units in a circle, which have (5 − 1)! = 24 circular arrangements; inside the block A, B can appear in 2 orders: 2 × 24 = **48**. Hence those with A and B **not** adjacent: 120 − 48 = **72**. The complement here is clean because the “bad” event is one forced adjacency.

**Part (d): alternating men and women around a circle.** Three men and three women around a circular table, genders alternating. First seat the three women around the circle: fix one woman, arrange the other two: (3 − 1)! = 2. The women create 3 distinct gaps, and the three men must occupy all 3 gaps in some order: 3! = 6. Total = 2 × 6 = **12** circular arrangements. If instead we had counted all orders first and divided by 2? Doing it linearly would overcount; fixing a woman first is safer. Notice the alternating condition is exactly a proper 2-colouring of the cycle of seats, possible because the 6-seat cycle is even.

**Part (e): arrangement from a letter pool with a positional restriction.** How many 4-letter strings can be made from the letters of **EXAMINE** (E×2, X, A, M, I, N; 7 letters) using each letter as many times as available? Split by whether E is repeated:

- 4 distinct letters: choose and arrange 4 of the 6 distinct types: P(6, 4) = 6·5·4·3 = **360**.
- Exactly two E's and two distinct non-E letters: choose the 2 positions for E: C(4, 2) = 6; fill the remaining two ordered slots from the 5 non-E types without repetition: P(5, 2) = 20; total 6 × 20 = **120**.

Grand total **480**. Cases are disjoint and cover every valid string: either E appears zero or one time (already inside the first case) or exactly twice (second case); E cannot appear three times. Splitting by the multiplicity of the repeated letter prevents both overcounting and omission.

**Quick sanity check.** A common wrong answer for part (a) is 9! = 362880 (ignoring repeats) or 9!/(2!+2!+2!) (dividing by the sum rather than by the product). Part (b)'s pattern is “arrange the unconstrained objects, then place the constrained ones into gaps”; part (c)'s pattern is “glue forced-adjacent objects into a block, then account for the block's internal order”. Both are controlled case splits, one for separation and one for adjacency.`,
      },
      {
        title: "Bounded stars and bars and forced pigeons",
        body: `**Part (a): count bounded solutions.** Find the number of integer solutions to

x₁ + x₂ + x₃ + x₄ = 15, 0 ≤ xᵢ ≤ 5 for each i.

Unrestricted non-negative solutions: stars and bars with 15 stars and 3 bars gives C(15 + 3, 3) = C(18, 3) = 816. Subtract solutions where some variable is at least 6.

- Single violation, say x₁ ≥ 6: put x₁′ = x₁ − 6 ≥ 0, giving x₁′ + x₂ + x₃ + x₄ = 9, which has C(9 + 3, 3) = C(12, 3) = 220 solutions. There are 4 choices of the violating variable, so subtract 4 × 220 = 880.
- Overlap of two violations, say x₁ ≥ 6 and x₂ ≥ 6: subtract 12, giving sum 3 among 4 variables, C(3 + 3, 3) = C(6, 3) = 20 solutions. Choose the two variables in C(4, 2) = 6 ways, so add back 6 × 20 = 120.
- Three variables at least 6 would require sum ≥ 18 > 15: zero solutions.

By inclusion–exclusion the answer is **816 − 880 + 120 = 56**.

**Shortcut via symmetry (and why it works).** Each xᵢ ∈ {0, …, 5}; set yᵢ = 5 − xᵢ. Then each yᵢ ≥ 0 and automatically yᵢ ≤ 5, and

y₁ + y₂ + y₃ + y₄ = 20 − 15 = 5.

Every non-negative solution of this sum automatically satisfies yᵢ ≤ 5 (a single yᵢ cannot exceed the total 5), so there are C(5 + 3, 3) = **C(8, 3) = 56** solutions. The two methods agree. Use inclusion–exclusion when the target is near the middle of the range or bounds differ; use complement symmetry when the upper bound is uniform and the total is close to the maximum possible.

**Part (b): pigeonhole with colours.** A drawer contains socks of 4 colours. How many socks must you pull out without looking to guarantee **5 socks of one colour**? The worst luck is to pull 4 of each colour and avoid any box reaching 5: 4 × (5 − 1) = 16 socks still can fail. The next sock, the 17th, must enter a colour already holding 4, making 5. Answer: **17**. The formula is k(t − 1) + 1 for k boxes and target t. Note this is the worst-case guarantee; you might get 5 much sooner, and the principle never says which colour.

**Part (c): sum-to-11 pairs.** Show that among any 6 distinct integers chosen from {1, 2, …, 10}, two sum to 11. Partition the 10 numbers into the 5 pairs {1, 10}, {2, 9}, {3, 8}, {4, 7}, {5, 6}. Each pair sums to 11. By the pigeonhole principle, 6 chosen numbers among 5 boxes force two to lie in the same pair, and any two distinct members of one pair sum to 11. The same pairing argument proves that among n + 1 integers from {1, …, 2n}, two are consecutive (use pairs {1, 2}, {3, 4}, …, {2n − 1, 2n}, whose members differ by 1).

**Try it — see both forms of the principle.** In the **Stars & bars** tab set boxes b = 4, identical stars k = 6 with “empty ok”: the encoding shows e.g. ★★ | ★ | | ★★★ for (2, 1, 0, 3), and the count is C(6 + 3, 3) = C(9, 3) = 84. Turn on “Each box ≥ 1”: now C(6 − 1, 4 − 1) = C(5, 3) = 10. Switch to the **Pigeonhole** tab, set holes to 4 and target to 5, press **jump to worst** to load 4 in each box (16 pigeons safely), then add one more: the 17th forces a box to reach 5.

\`\`\`widget
{"kind":"starsbars"}
\`\`\`

**Quick check.** How many solutions to x₁ + x₂ + x₃ = 12 with xᵢ ≥ 0? C(14, 2) = 91. Positive? C(11, 2) = 55. How many 3-scoop bowls from 5 flavours with repetition allowed, order ignored? C(5 + 3 − 1, 3) = C(7, 3) = 35. “Distinct scoops in a bowl” would be C(5, 3) = 10; “three scoops in a cone (order matters) with repeats” would be 5³ = 125. Always read whether stars are identical and whether boxes are labelled.`,
      },
      {
        title: "Derangements, partitions and Bell numbers",
        body: `**Part (a): derangements of 5 elements.** A derangement is a permutation with no fixed point. Let Aᵢ be the set of permutations fixing element i. For any k specified elements to be fixed, the remaining 5 − k elements can be permuted arbitrarily: (5 − k)! permutations, and there are C(5, k) choices of the k fixed positions. Inclusion–exclusion on the union of the Aᵢ:

| k | C(5,k) | (5−k)! | term |
|---|---|---|---|
| 0 | 1 | 120 | +120 |
| 1 | 5 | 24 | −120 |
| 2 | 10 | 6 | +60 |
| 3 | 10 | 2 | −20 |
| 4 | 5 | 1 | +5 |
| 5 | 1 | 1 | −1 |

Sum: 120 − 120 + 60 − 20 + 5 − 1 = **44**. So D₅ = 44. Check with the recurrence Dₙ = (n − 1)(Dₙ₋₁ + Dₙ₋₂): D₂ = 1, D₃ = 2, D₄ = 3(2 + 1) = 9, D₅ = 4(9 + 2) = 44. ✓

Useful derived counts for 5 elements: permutations with **at least one** fixed point = 5! − D₅ = 120 − 44 = **76**. Exactly r fixed points = C(5, r)·D_{5−r}. So exactly one fixed point: 5·D₄ = 5·9 = 45; exactly two: 10·D₃ = 20; exactly three: 10·D₂ = 10; exactly four: 5·D₁ = 0 (fixing four forces the fifth); all five: 1. Total 45 + 20 + 10 + 0 + 1 = 76. ✓ The “exactly four is zero” sanity check catches many wrong answers.

**Part (b): partitions of a 5-element set into 3 blocks.** Count S(5, 3) by block shapes. The integer shapes of 5 into 3 positive parts are 3 + 1 + 1 and 2 + 2 + 1.

- **Shape 3 + 1 + 1:** choose the 3 elements of the triple: C(5, 3) = 10; the two leftover singletons are forced. 10 partitions.
- **Shape 2 + 2 + 1:** choose the singleton: 5 ways; partition the remaining 4 elements into two unordered pairs: 3 ways ({ab|cd}, {ac|bd}, {ad|bc}); total 5 × 3 = 15 partitions.

Total **S(5, 3) = 25**. Recurrence check: S(5, 3) = 3·S(4, 3) + S(4, 2) = 3·6 + 7 = 25. ✓ Blocks are unlabelled, so {1,2,3}|{4}|{5} and {4}|{1,2,3}|{5} are the same partition and counted once.

**Part (c): Bell number B₅.** Sum Stirling numbers over the number of blocks: S(5, 1) = 1, S(5, 2) = 15, S(5, 3) = 25, S(5, 4) = 10, S(5, 5) = 1. Hence **B₅ = 1 + 15 + 25 + 10 + 1 = 52**. B₀ = 1 by convention so the empty partition counts; B₄ = 1 + 7 + 6 + 1 = 15, B₃ = 5.

**Part (d): surjections from a 5-set onto a 3-set.** A surjection groups the 5 domain elements by which of the 3 codomain elements they map to: a partition into 3 nonempty **labelled** blocks. Take a partition into 3 unlabelled blocks (S(5, 3) = 25) and assign the 3 labels to the blocks in 3! = 6 ways: **150 surjections**. Check by inclusion–exclusion: 3⁵ − C(3,1)·2⁵ + C(3,2)·1⁵ = 243 − 96 + 3 = **150**. ✓ The factor k! between unlabelled partitions and onto maps is the single most important distinction in this section.

**Part (e): a constrained partition.** How many partitions of {1, 2, 3, 4, 5} into exactly 2 blocks have 1 and 2 in the same block? Treat {1, 2} as one super-element; then partition the 4 objects {12}, 3, 4, 5 into 2 blocks: S(4, 2) = 7. Direct check: either the block containing {1,2} is exactly {1,2} (giving {1,2}|{3,4,5}, 1 way), or it adds a nonempty proper subset of {3,4,5} (2³ − 2 = 6 ways); total 7. ✓

**Try it — bank partitions and break fixed points.** Open the **Stirling & Bell** tab, set n = 5 and k = 3, and assign elements 1–5 to blocks. Notice that assigning 1,2,3 to block 1 and 4,5 to blocks 2 and 3, then relabelling blocks, does not create a new partition — the widget canonicalises and only banks genuinely new ones. Keep going to collect all 25. Then switch to **Derangements**, set n = 5, and swap slots until you find derangements; try to bank at least five before revealing the count 44. Use the recurrence D₅ = 4(D₄ + D₃) to predict the total before revealing.

\`\`\`widget
{"kind":"partition"}
\`\`\`

**Quick self-check.** S(4, 2) = 7; S(6, 2) = 2⁵ − 1 = 31; D₆ = 6!·Σₖ₌₀⁶ (−1)ᵏ/k! = 265. How many partitions of 4 elements into 3 blocks? S(4, 3) = C(4, 2) = 6. How many onto functions from a 4-set to a 3-set? 3!·S(4, 3) = 36. How many permutations of 4 elements are derangements? 9.`,
      },
      {
        title: "Forcing terms and repeated roots",
        body: `**Part (a): a resonant forcing term with a repeated root.** Solve

aₙ − 4aₙ₋₁ + 4aₙ₋₂ = 2ⁿ, with a₀ = 0, a₁ = 1.

**Step 1: solve the homogeneous equation.** Try aₙ = rⁿ: r² − 4r + 4 = (r − 2)² = 0, a **double root** r = 2. A double root contributes two independent solutions 2ⁿ and n·2ⁿ, so the homogeneous solution is (A + Bn)2ⁿ. (Using only A·2ⁿ would miss half the solutions and could never fit two initial conditions.)

**Step 2: particular solution and resonance.** The forcing term is 2ⁿ, whose base 2 equals the homogeneous root with multiplicity 2. Guessing D·2ⁿ or even Dn·2ⁿ fails: the recurrence operator (E − 2)² annihilates both 2ⁿ and n2ⁿ, giving 0 on the left, never 2ⁿ. The correct guess is **C n² 2ⁿ**. Substitute:

LHS = C n²2ⁿ − 4C(n − 1)²2ⁿ⁻¹ + 4C(n − 2)²2ⁿ⁻²
= C2ⁿ [n² − 2(n − 1)² + (n − 2)²]
= C2ⁿ [n² − 2(n² − 2n + 1) + (n² − 4n + 4)]
= C2ⁿ · 2.

Setting this equal to 2ⁿ gives 2C = 1, so **C = 1/2**. The general solution is

aₙ = (A + Bn)2ⁿ + (1/2)n²2ⁿ = (A + Bn + n²/2)2ⁿ.

**Step 3: fit the initial conditions.** a₀ = 0 gives A = 0. a₁ = 1 gives (B + 1/2)·2 = 1, so 2B + 1 = 1 and B = 0. Therefore

**aₙ = (n²/2)·2ⁿ = n²·2ⁿ⁻¹.**

Check n = 2: formula 4·2 = 8; recurrence gives 4a₁ − 4a₀ + 2² = 4 − 0 + 4 = 8. ✓ Check n = 3: formula 9·4 = 36; recurrence 4·8 − 4·1 + 2³ = 32 − 4 + 8 = 36. ✓

**Part (b): distinct roots.** Solve aₙ = 5aₙ₋₁ − 6aₙ₋₂ with a₀ = 1, a₁ = 4. Characteristic: r² − 5r + 6 = (r − 2)(r − 3), distinct roots 2 and 3. General solution aₙ = A·2ⁿ + B·3ⁿ. Conditions:

- n = 0: A + B = 1.
- n = 1: 2A + 3B = 4.

Subtract twice the first from the second: B = 2, then A = −1. So **aₙ = 2·3ⁿ − 2ⁿ**. Check a₂ = 2·9 − 4 = 14; recurrence 5·4 − 6·1 = 14. ✓

**Part (c): first-order affine recurrence.** Solve hₙ = 2hₙ₋₁ + 1, h₀ = 0. Particular constant c satisfies c = 2c + 1, so c = −1. Thus hₙ − (−1) = 2(hₙ₋₁ + 1), i.e. bₙ = hₙ + 1 is geometric with b₀ = 1: bₙ = 2ⁿ, so **hₙ = 2ⁿ − 1**. This is the Tower of Hanoi move count (and number of nodes in a perfect binary tree of height n). Check h₂ = 3 moves: move disk 1 to spare, disk 2 to target, disk 1 onto disk 2. ✓

**Pitfalls to remember.** (1) When f(n) = P(n)bⁿ and b is a root of multiplicity m, multiply the particular guess by nᵐ. (2) Fit constants only after writing the general solution with the correct repeated-root form. (3) Recurrences with convolution terms such as Cₙ = Σ CᵢCₙ₋₁₋ᵢ are not constant-coefficient linear, so characteristic roots do not apply; use generating functions.

**Try it — watch resonance appear.** The recurrence lab’s **Resonant 3ⁿ** preset solves aₙ = 3aₙ₋₁ + 3ⁿ with a₀ = 1: here the forcing base equals the single homogeneous root 3, so the particular guess is Dn·3ⁿ (not D·3ⁿ), and aₙ = (n + 1)3ⁿ. Predict a₃, a₄ before moving the slider. Compare with **Forced 2ⁿ** (base 2 ≠ root 3, so D·2ⁿ works) and **Fibonacci** (two distinct roots φ, ψ). Notice why our repeated-root example in Part (a) needed n² rather than n: multiplicity 2 means two collisions with the homogeneous solution.

\`\`\`widget
{"kind":"recurrence","preset":"resonance"}
\`\`\`

**Quick self-check.** For aₙ = 6aₙ₋₁ − 9aₙ₋₂, the characteristic polynomial is (r − 3)², so the general solution is (A + Bn)3ⁿ. If forcing 3ⁿ were added, the particular guess would be C n² 3ⁿ — two factors of n, not one.`,
      },
      {
        title: "Extracting coefficients and counting with Catalan generating functions",
        body: `**Part (a): extract a coefficient.** Find [x⁵] of A(x) = (1 + x²)/((1 − x)(1 − 2x)).

*Route 1: partial fractions.* Write (1 + x²)/((1 − x)(1 − 2x)) = P/(1 − x) + Q/(1 − 2x). Clearing denominators:

1 + x² = P(1 − 2x) + Q(1 − x).

At x = 1: 1 + 1 = P(1 − 2) = −P, so P = −2. At x = 1/2: 1 + 1/4 = Q(1 − 1/2) = Q/2, so Q = 5/2. Hence the coefficient of xⁿ is P·1ⁿ + Q·2ⁿ = **5·2ⁿ⁻¹ − 2** for n ≥ 0. At n = 5: 5·16 − 2 = **78**.

*Route 2: convolution with a shift.* First simplify the denominator: 1/((1 − x)(1 − 2x)) = −1/(1 − x) + 2/(1 − 2x), whose coefficients are cₙ = 2^{n+1} − 1. Multiplying by (1 + x²) shifts coefficients by 0 and 2:

[x⁵] (1 + x²)·Σ cₙxⁿ = c₅ + c₃ = (2⁶ − 1) + (2⁴ − 1) = 63 + 15 = **78**. ✓

The shift rule [x^n](x²A(x)) = a_{n−2} is why numerator terms are so easy to handle: they do not create new denominators, they just read off earlier coefficients.

**Part (b): solve a nonhomogeneous recurrence with generating functions.** Solve

aₙ = 2aₙ₋₁ + n for n ≥ 1, with a₀ = 0.

Let A(x) = Σ_{n≥0} aₙxⁿ. Multiply the recurrence by xⁿ and sum over n ≥ 1:

Σ_{n≥1} aₙxⁿ = 2x Σ_{n≥1} aₙ₋₁x^{n−1} + Σ_{n≥1} n xⁿ.

The left side is A(x) − a₀ = A(x); the first right sum is 2x A(x); the forcing sum is x/(1 − x)² (differentiate 1/(1 − x) = Σ xⁿ to get 1/(1 − x)² = Σ (n + 1)xⁿ, then subtract Σ xⁿ and adjust). So

A(x)(1 − 2x) = x/(1 − x)², hence A(x) = x / ((1 − x)²(1 − 2x)).

Decompose: x/((1 − x)²(1 − 2x)) = P/(1 − x) + Q/(1 − x)² + R/(1 − 2x). Clearing denominators gives

x = P(1 − x)(1 − 2x) + Q(1 − 2x) + R(1 − x)².

- x = 1: 1 = Q(−1) ⟹ Q = −1.
- x = 1/2: 1/2 = R(1/2)² = R/4 ⟹ R = 2.
- coefficient of x²: 0 = 2P + R ⟹ P = −1.

Thus A(x) = −1/(1 − x) − 1/(1 − x)² + 2/(1 − 2x). Extract coefficients using 1/(1−x) → 1, 1/(1−x)² → n + 1, 1/(1−2x) → 2ⁿ:

**aₙ = −1 − (n + 1) + 2·2ⁿ = 2ⁿ⁺¹ − n − 2.**

Check: a₀ = 2 − 0 − 2 = 0 ✓; a₁ = 4 − 1 − 2 = 1 ✓; a₂ = 8 − 2 − 2 = 4, and recurrence gives 2·1 + 2 = 4 ✓; a₃ = 16 − 3 − 2 = 11, recurrence 2·4 + 3 = 11 ✓.

**Part (c): Catalan structures.** The Catalan recurrence Cₙ = Σᵢ₌₀ⁿ⁻¹ CᵢCₙ₋₁₋ᵢ with C₀ = 1 has generating function C(x) = Σ Cₙxⁿ satisfying **C(x) = 1 + x C(x)²** — the OR of the empty structure and the root split into two independent smaller structures. Solving the quadratic (taking the branch finite at 0) gives C(x) = (1 − √(1 − 4x))/(2x). The closed form is

**Cₙ = C(2n, n)/(n + 1).**

For n = 5: C(10, 5)/6 = 252/6 = **42**. For n = 4: C(8, 4)/5 = 70/5 = **14**. Derivation via Dyck paths and the reflection principle: all monotone paths from (0, 0) to (n, n) number C(2n, n); bad paths that ever touch y = x + 1 reflect to paths ending at (n − 1, n + 1), counted by C(2n, n + 1) = C(2n, n − 1). Therefore good paths = C(2n, n) − C(2n, n − 1) = C(2n, n)/(n + 1). For n = 3: 20 − 15 = 5 ✓.

**Meaning of the counts.** With 5 pairs of parentheses, balanced strings number C₅ = **42**. Triangulations of a convex 7-gon: n + 2 = 7, so n = 5, again **42**. Full binary trees with 5 internal nodes: C₅ = **42**. Dyck paths of semilength 4: C₄ = **14**.

**Try it — build Dyck paths and see the reflection gap.** In the Catalan lab with n = 4, drag Right and Up to trace paths from (0, 0) to (4, 4) that never rise above y = x. The total monotone paths are C(8, 4) = 70; reflected bad paths are C(8, 3) = 56; legal paths are 70 − 56 = 14 = C₄. Try to bank all 14 or reveal them, and switch to n = 3 to see 20 − 15 = 5.

\`\`\`widget
{"kind":"catalan","n":4}
\`\`\`

**Quick self-check.** [x⁶] of 1/(1 − 3x) is 3⁶ = 729. [x⁴] of 1/(1 − x)³ is C(4 + 2, 2) = 15. Is the generating function for aₙ = 2aₙ₋₁ + 1 with a₀ = 0 rational? Yes: summing aₙ = 2aₙ₋₁ + 1 over n ≥ 1 gives A − 2xA = x/(1 − x), so A(x) = x/((1 − x)(1 − 2x)) = −1/(1 − x) + 1/(1 − 2x), whose coefficient is 2ⁿ − 1, matching Part (c) of the previous example.`,
      },
      {
        title: "Six questions about a graph with a bridge",
        body: `Let G have vertices {A, B, C, D, E, F} and edges **AB, BC, CA, DE, EF, FD, and CD**: two triangles ABC and DEF joined by the single edge CD. Answer six standard questions about G.

**1. Degrees and handshake check.** deg(A) = 2, deg(B) = 2, deg(C) = 3 (A, B, D), deg(D) = 3 (C, E, F), deg(E) = 2, deg(F) = 2. Sum = 2 + 2 + 3 + 3 + 2 + 2 = 14 = 2·7, so there are 7 edges ✓. The odd-degree vertices are C and D, exactly two of them.

**2. Euler trail.** G is connected, and exactly two vertices (C and D) have odd degree, so an **Euler trail exists** and must start at one of C, D and end at the other. One explicit trail: **C → A → B → C → D → F → E → D**. Check it uses CA, AB, BC, CD, DF, FE, ED — all 7 edges exactly once. An Euler *circuit* does not exist because C and D are odd. Notice how the trail traverses the first triangle, crosses the bridge CD once, then traverses the second triangle, ending at D.

**3. Bipartite?** No: ABC is a triangle (C₃, an odd cycle), and a bipartite graph has no odd cycle. We do not need to fail at 2-colouring by trial; exhibiting C₃ settles it. (It follows χ(G) ≥ 3, and 3 colours suffice since each triangle uses 3 and the bridge adds no conflict: colour C and D different or same as long as their neighbours differ — e.g. A = 1, B = 2, C = 3, D = 1? Check D adjacent C=3, E,F; set D = 1, E = 2, F = 3; edge C–D is 3–1 fine. So χ = 3.)

**4. Spanning trees.** A spanning tree must connect the two triangles, and CD is the only edge between them, so CD is **forced**. Inside triangle ABC we need exactly 2 of its 3 edges to span A, B, C without a cycle: C(3, 2) = 3 choices. Independently, triangle DEF needs 2 of its 3 edges: 3 choices. Total spanning trees = 3 × 3 = **9**. Equivalently, every spanning tree has 6 − 1 = 5 edges: the forced bridge plus 2 + 2.

**5. Hamiltonian cycle or path?** No **Hamiltonian cycle** exists. Edge CD is a **bridge**: every cycle stays inside one block of a graph separated by a bridge, so no cycle can contain vertices from both triangles. If a Hamiltonian cycle existed, it would have to visit vertices on both sides and cross CD twice, impossible since a cycle uses each edge at most once and CD is the only crossing. However, a **Hamiltonian path exists**: A → B → C → D → E → F visits every vertex once (edges AB, BC, CD, DE, EF). So the graph is traceable but not Hamiltonian. This is a clean reminder that Hamiltonian path and Hamiltonian cycle are different questions, and that a bridge is an immediate certificate against a Hamiltonian cycle.

**6. Perfect matching.** The only edge between the two 3-vertex sets is CD. If a perfect matching did not use CD, each triangle's 3 vertices would have to be matched internally, impossible for an odd number of vertices. So CD is forced; then A must pair with B and E with F. Thus there is exactly **one perfect matching: {AB, CD, EF}**, of size 3 = |V|/2. A bridge does not prevent a perfect matching the way it prevents a Hamiltonian cycle.

**Try it — build G and inspect the live checks.** Open the lab on the **Triangular prism** preset, press **Empty graph** (six isolated vertices remain), then click pairs to add AB, BC, CA, DE, EF, FD, and CD. Read the panel: Euler trail? “Trail · 2 odd” (C and D); Bipartite? No (odd cycle); Tree? No (has cycles); Hamiltonian cycle? “None found” — while you can verify the Hamiltonian path A–B–C–D–E–F by hand. Now delete CD: the graph splits into two components, Euler trail becomes No (disconnected), and Hamiltonian path disappears too. Add back CD and toggle AD as well: the odd-degree pair switches from C and D to A and C; the panel updates, and you can confirm by hand that the Hamiltonian cycle is still absent even though the bridge is gone.

\`\`\`widget
{"kind":"graph","preset":"prism"}
\`\`\`

**Quick self-check.** Add one extra edge AD to G. The degrees become deg(A) = 3, deg(B) = 2, deg(C) = 3, deg(D) = 4, deg(E) = 2, deg(F) = 2, so the odd vertices are still just A and C (two of them) and an Euler trail exists from A to C. Is there now a Hamiltonian cycle? No: B has degree 2 and must use both AB and BC; A cannot also use AC (that would close triangle ABC early), so A must use AD; similarly C must use CD; then D already has its two cycle edges AD and CD and cannot connect to E or F, leaving E and F stranded. So removing the bridge was necessary but not sufficient — always re-check the whole structure. Perfect matchings, however, increase: {AB, CD, EF} and {AD, BC, EF}, so there are now 2. For the original G, every answer follows from the two triangles plus one bridge.`,
      },
      {
        title: "Prüfer decoding, degree sequences and Cayley's formula",
        body: `**Part (a): count trees with a prescribed degree sequence.** Let n = 6 vertices be labelled 1, …, 6, and ask for trees with degrees (d₁, …, d₆) = (3, 2, 2, 1, 1, 1).

- Sanity check: Σdᵢ = 3 + 2 + 2 + 1 + 1 + 1 = 10 = 2(n − 1) = 2·5, necessary for any tree.
- A Prüfer code of length n − 2 = 4 has label i appearing dᵢ − 1 times: label 1 appears 3 − 1 = 2 times, labels 2 and 3 appear once each, and labels 4, 5, 6 never appear.
- The number of sequences of length 4 with these multiplicities is the multinomial

(6 − 2)! / ((3 − 1)! (2 − 1)! (2 − 1)! 0! 0! 0!) = 4! / 2! = 24/2 = **12**.

Since Prüfer codes are a bijection with labelled trees, exactly 12 labelled trees on 6 vertices have this degree sequence. (Note: the labels with degree 1 are the leaves — here 4, 5, 6.)

**Part (b): decode the Prüfer code (2, 4, 2, 4) with n = 6.** Recall the degree of a label = 1 + its count in the code. Counts: 2 appears twice → deg 3; 4 appears twice → deg 3; labels 1, 3, 5, 6 → deg 1 each.

| Step | Remaining code | Smallest label of degree 1 | Edge added | Decrements |
|---|---|---|---|---|
| 1 | (2, 4, 2, 4) | 1 (not in code) | 1–2 | deg 2: 3 → 2 |
| 2 | (4, 2, 4) | 3 | 3–4 | deg 4: 3 → 2 |
| 3 | (2, 4) | 5 | 5–2 | deg 2: 2 → 1 |
| 4 | (4) | 2 | 2–4 | deg 4: 2 → 1 |
| End | empty | two degree-1 labels remain: 4 and 6 | 4–6 | done |

Edges: **1–2, 3–4, 5–2, 2–4, 4–6**. Check degrees: vertex 2 touches 1, 5, 4 (degree 3 ✓); vertex 4 touches 3, 2, 6 (degree 3 ✓); leaves 1, 3, 5, 6 ✓. The graph is connected with 5 edges on 6 vertices and acyclic, so it is a tree. ✓ Note the edge 2–4 is actually added in Step 4? Row 4 adds 2–4, and the final row adds 4–6. Good.

**Part (c): Cayley's formula and structured counting.** Total labelled trees on 6 vertices: 6⁶⁻² = 6⁴ = **1296**. On 5 vertices: 5³ = **125**. How many of the 1296 trees on 6 vertices are **paths** (i.e. have exactly 2 leaves)? A tree has exactly 2 leaves iff it is a path. Two ways to count:

- Direct: arrange the 6 labels along a line, then identify a sequence with its reverse: 6!/2 = 720/2 = **360**.
- Via Prüfer: a tree has exactly 2 leaves iff exactly 4 labels appear in its length-4 code, i.e. every entry is distinct. Choose the 4 labels: C(6, 4) = 15; arrange them in 4! = 24 orders; total 15·24 = **360**. ✓

**Part (d): spanning trees of a complete bipartite graph.** K_{2,3} has spanning-tree count m^{n−1} n^{m−1} for K_{m,n}: here 2^{3−1} · 3^{2−1} = 4 · 3 = **12**. (For K₄, Cayley gives 4² = 16; for a 5-cycle C₅, deleting any one edge gives a spanning tree, so 5.)

**Part (e): recognition cautions.** A tree on n vertices always has n − 1 edges, but “6 vertices and 5 edges” is not by itself a tree. Counterexample: a triangle on 3 vertices plus a path on the other 3 vertices (2 edges) has 6 vertices, 5 edges, a cycle and two components. Neither condition can be dropped: connected + n − 1 edges forces acyclic, and acyclic + n − 1 edges forces connected. Recall from the previous worked example that the two-triangles-plus-bridge graph had 9 spanning trees because each triangle independently offered 3 spanning trees of its 3 vertices while the bridge was forced.

**Try it — decode (2, 4, 2, 4) yourself.** In the Prüfer lab set n = 6 vertices, click 2, 4, 2, 4 to fill the code slots, then press **Decode next edge** five times: the decoder should reproduce the table above (smallest absent label first). Check the degree chips: they show occurrence counts and deg = 1 + count. Then press **Star code** (all 1s for n = 6: five? n − 2 = 4 ones) to build the star centred at 1 and verify label 1 has degree 5. Press **Path code** to see 1, 2, 3, 4 produce a path. Finally switch n to 5 and compare the header count 5³ = 125.

\`\`\`widget
{"kind":"prufer","n":6}
\`\`\`

**Quick self-check.** A Prüfer code on 7 labels contains 3 three times and 5 once. Which labels are leaves, and what are deg(3) and deg(5)? Leaves are the absent labels {1, 2, 4, 6, 7}; deg(3) = 1 + 3 = 4; deg(5) = 1 + 1 = 2. How many labelled spanning trees does K_{3,3} have? m = n = 3: 3^{2}·3^{2} = 81 (formula m^{n−1}n^{m−1} = 3²·3² = 81). How many edges does a spanning tree of a connected 10-vertex graph have? 9.`,
      },
      {
        title: "Applicants, projects, Hall witnesses and König covers",
        body: `Five applicants A, B, C, D, E apply to projects 1, 2, 3, 4, 5 with these acceptable sets:

- A: {1, 2}
- B: {1, 2}
- C: {2, 3}
- D: {3, 4, 5}
- E: {1, 2}

**Step 1: test Hall's condition.** For a matching saturating all five applicants, every subset S of applicants must satisfy |N(S)| ≥ |S|. Try S = {A, B, E}: their combined acceptable projects are N(S) = {1, 2}, of size 2, while |S| = 3. **Hall fails**; no injection from applicants to projects exists, so no perfect matching exists and at most 4 applicants can be matched. Check a larger tight set: S = {A, B, C, E} has N(S) = {1, 2, 3}, size 3 < 4, also short by 1. The worst shortfall max_S(|S| − |N(S)|) is 1 (S of all five applicants has N = all five projects, shortfall 0; D alone has |N| = 3 ≥ 1). Hence the **maximum matching size = |X| − max shortfall = 5 − 1 = 4**.

**Step 2: exhibit a matching of size 4.** A → 1, B → 2, C → 3, D → 4 leaves E unmatched. That matches four applicants, agreeing with the defect bound. Could D instead take 5? Then C still needs 2 or 3; plenty of choices, but always one of A, B, E is left out because they only compete for 1 and 2. The obstruction is not that any single applicant lacks a project — every applicant has at least one choice — but that the group {A, B, E} collectively has only two projects.

**Step 3: König's theorem gives the minimum vertex cover.** The maximum matching has size 4, so every vertex cover has size at least 4 (matching edges are disjoint so each needs its own cover vertex), and by König's theorem in a bipartite graph the minimum cover has size exactly 4. Find one explicitly: **{C, D, 1, 2}**. Check every edge has an endpoint in this set:

- A's edges A–1 and A–2 are covered by projects 1, 2.
- B and E likewise only touch 1, 2.
- C–2 is covered by 2, and C–3 is covered by C.
- D–3, D–4, D–5 are all covered by D.

Size 4 = maximum matching size. ✓ This equality is special to bipartite graphs; in C₅ the maximum matching has size 2 but the minimum vertex cover has size 3.

**Step 4: augmenting paths and the reachability certificate.** Starting from matching {A–1, B–2, C–3, D–4}, run alternating reachability from the unmatched left vertex E: from E follow unmatched edges to projects 1 and 2 (reached); from project 1 the matched edge goes to A; from project 2 the matched edge goes to B; from A and B every edge returns to 1 or 2. No unmatched project is reachable, so no augmenting path exists — Berge's theorem confirms the matching is maximum. The reached left set is {E, A, B} and reached right set {1, 2}; the König cover (L minus reached left) ∪ (reached right) = {C, D} ∪ {1, 2} = {C, D, 1, 2}, exactly the cover found above.

**Step 5: counting matchings in paths.** For Pₙ let M(n) include the empty matching. Either the last vertex is unmatched, leaving Pₙ₋₁ (M(n − 1) ways), or it is matched to its only neighbour, forcing that edge and leaving Pₙ₋₂ (M(n − 2) ways). With M(1) = 1, M(2) = 2: M(3) = 3, M(4) = 5, M(5) = 8, M(6) = **13**, M(7) = 21, M(8) = **34**. For P₆ the perfect matching is unique (endpoints force their incident edges), though there are 13 matchings in total.

**Try it — isolate the Hall violator.** In the matching lab start on the **Bottleneck** preset: A, B, C connect only to project 1, so S = {A, B, C} (toggle S choices A, B, C and remove D) shows |S| = 3, |N(S)| = 1, shortfall 2, maximum matching 2. Switch to **Tight Hall**: A, B, C see only {1, 2}; pick S = {A, B, C} to see |N(S)| = 2, shortfall 1, and the formula card says 4 − 1 = 3. Press **Show maximum** and step augmenting-path stages; note the matching can reach size 3 (D takes 3 or 4) but never 4. Toggle one project-3 edge to A and watch the shortfall change.

\`\`\`widget
{"kind":"matching","preset":"tight"}
\`\`\`

**Quick self-check.** A bipartite graph with |L| = 6, |R| = 6 has a subset S with |N(S)| = 4 and |S| = 5; what is the max matching size at most? At most 6 − 1 = 5; if no worse set exists, exactly 5. If four students all accept only one common project and there are no other students, what is max matching and min vertex cover? 1 and 1. Does a graph with equal bipartition sizes and Hall's condition for one side have a perfect matching? Yes: a matching saturating that side also saturates the other because the sizes are equal.`,
      },
      {
        title: "Countable versus uncountable infinities",
        body: `**Part (a): a proper subset with the same cardinality.** Let E = {0, 2, 4, 6, …} be the even natural numbers and ℕ = {0, 1, 2, …}. The map f(n) = 2n is a bijection ℕ → E: different inputs give different doubles, and every even number 2n is hit by its half n. Hence |E| = |ℕ| even though E is a proper subset of ℕ. This is the characteristic feature of infinite sets — no finite set is in bijection with a proper subset of itself — and it is why "same cardinality" must be defined by bijection rather than by counting.

Similarly, ℤ is countable even though it runs in both directions. The explicit bijection f : ℕ → ℤ is

- f(0) = 0,
- f(2k − 1) = k for k ≥ 1 (the positive integers),
- f(2k) = −k for k ≥ 1 (the negative integers),

which lists 0, 1, −1, 2, −2, 3, −3, … and reaches every integer in finitely many steps. So |ℤ| = |ℕ| = ℵ₀.

**Part (b): ℚ is countable even though it is dense.** Every nonnegative rational has at least one representation p/q with p ∈ ℕ and q ≥ 1. The pairs (p, q) form a grid; shift q down by 1 to see ℕ × ℕ. Enumerate ℕ × ℕ by increasing sum i + j: diagonal 0 is (0, 0); diagonal 1 is (1, 0), (0, 1); diagonal 2 is (2, 0), (1, 1), (0, 2); and so on. Every pair lies on a finite diagonal, so this lists every pair. Map each pair (i, j) to the rational i/(j + 1). This map is onto ℚ≥0 (some rationals appear more than once, which is harmless), so deleting repeated values and listing each rational at its first appearance enumerates ℚ≥0. Negative rationals are enumerated by negating the same list; interleaving the two lists enumerates all of ℚ. Therefore ℚ is countably infinite.

Density is simply not the right measure of size. Between any two rationals there is another rational, and between any two reals there is another real, yet there are only countably many rationals and uncountably many reals.

**Part (c): finite subsets versus power set — the decisive split.**

- **Finite subsets of ℕ are countable.** For a finite S ⊆ ℕ, encode S by a finite binary string that records membership in positions 0, 1, …, max(S) (send ∅ to the empty string). This encoding is injective. Finite binary strings are countable: list the empty string, then the 2 strings of length 1, then the 4 strings of length 2, and so on; each length block is finite and the concatenation of blocks is one listing. Thus the collection of finite subsets of ℕ is countable.
- **All subsets of ℕ are uncountable.** A subset A ⊆ ℕ corresponds to the infinite binary sequence whose n-th bit is 1 exactly when n ∈ A. Suppose all subsets could be listed as A₀, A₁, A₂, …. Build the diagonal subset D = {n ∈ ℕ : n ∉ Aₙ}. For every n, D and Aₙ disagree about n, so D ≠ Aₙ for every n. The list missed D — contradiction. Hence P(ℕ) is uncountable, and so is the set of all infinite binary sequences.

That finite-versus-infinite string boundary is the single most testable distinction in this section: finite binary strings are countable, infinite binary strings are not. More generally, **Cantor's theorem** says |P(X)| > |X| for every set X: if f : X → P(X) were onto, the diagonal set D = {x ∈ X : x ∉ f(x)} would equal f(d) for some d, and then d ∈ D iff d ∉ f(d) = D, impossible. For infinite ℕ, |P(ℕ)| = 2^{ℵ₀} = |ℝ| = c.

**Part (d): finite programs and algebraic numbers are countable.** A program is a finite string over a finite alphabet (the ASCII characters, say). Finite strings over a finite alphabet are countable by the length-by-length listing used above, so the set of all Python or Java programs is countable. In particular there are only countably many computable functions ℕ → ℕ. The set of **all** functions ℕ → ℕ is uncountable, because it contains an injection from P(ℕ): send a subset A to its characteristic function (returning 1 on A and 0 outside A). A countable set cannot contain an uncountable subset, so the function set is uncountable.

An **algebraic number** is a real root of a nonzero polynomial with integer coefficients. To count them, group polynomials by (degree d, coefficient size B): for each d and B there are only finitely many polynomials a_d x^d + ⋯ + a_0 with a_d ≠ 0 and |a_i| ≤ B, and each polynomial has at most d real roots. Listing all (d, B) pairs gives a countable union of finite sets, which is countable. So algebraic numbers are countable. Every rational is algebraic (q x − p = 0), and √2 is algebraic (x² − 2 = 0), while e and π are not. Since the algebraic reals are countable and ℝ is uncountable, transcendental numbers form an uncountable set.

**Part (e): closed facts and quick classification.**

- **Countable union of countable sets is countable.** Arrange each list as a row Aᵢ = aᵢ₀, aᵢ₁, aᵢ₂, …; the pairs (i, j) form a grid enumerated by diagonals, so the union appears in one list (delete duplicates). Similarly a finite or countable Cartesian product of countable sets is countable; ℕ × ℕ is the model.
- **Subsets and injections.** Every subset of a countable set is countable. A set is countable exactly when it is finite or in bijection with ℕ. The Cantor–Schröder–Bernstein theorem says mutual injections A → B and B → A imply a bijection, so either direction suffices to compare infinite sizes. For example (0, 1) injects into ℝ by inclusion and ℝ injects into (0, 1) via x ↦ 1/(1 + eˣ) (or via an arctangent scaling), so |(0, 1)| = |ℝ| = c.
- **Countable:** ℕ, ℤ, ℚ, ℕ × ℕ, finite binary strings, finite subsets of ℕ, algebraic numbers, rational intervals, all finite programs.
- **Uncountable:** ℝ, every non-degenerate interval, the irrationals, the transcendental numbers, P(ℕ), infinite binary sequences, the set of all functions ℕ → ℕ.
- **Trap check.** "Uncountable" does not mean "contains an interval" and not all uncountable sets have the same cardinality: P(ℝ) is strictly larger than ℝ. "Countable" includes finite sets; "countably infinite" specifically means bijection with ℕ. A surjection ℕ → X is enough to show X is at most countable, because choosing each element's first occurrence in the list gives a bijection from a subset of ℕ.

**Quick self-check.** Is the set of all finite subsets of ℚ countable? Yes: ℚ is countable, and finite subsets of any countable set are countable (encode a finite subset as a finite string over an infinite countable alphabet, or use an injection into ℚ^k for suitable k). Is the set of all subsets of ℚ countable? No: an uncountable set (ℚ is countably infinite, so P(ℚ) is uncountable) has uncountable power set. Are the rational numbers in (0, 1) countable? Yes — subset of ℚ. Are the real numbers in (0, 1) countable? No — same cardinality as ℝ.`,
      },
      {
        title: "Colouring odd cycles, wheels and a triangular prism",
        body: `**Part (a): the 7-cycle C₇.** Label the rim A–B–C–D–E–F–G–A. A two-colouring would have to alternate 1, 2, 1, 2, … around the ring; after seven steps the closing edge G–A joins two vertices that received the same colour. So C₇ is not bipartite and **χ(C₇) ≥ 3**. Three colours suffice: A = 1, B = 2, C = 1, D = 2, E = 1, F = 2, and G = 3 (its neighbours F = 2 and A = 1 already use the first two colours). Hence **χ(C₇) = 3**.

The largest clique is only an edge: C₇ has no triangle, so **ω(C₇) = 2**. This is the cleanest case of ω < χ — the clique bound is real but not tight, and the odd cycle is the extra obstruction.

**Part (b): the odd wheel W₅ — rim C₅ plus a hub.** Let the rim be A–B–C–D–E–A and the hub F joined to every rim vertex. The 5-cycle rim cannot be coloured with two colours, so it uses at least three; in any 3-colouring of the rim, all three colours appear. Since F is adjacent to every rim vertex, F sees all three colours and needs a fourth. Thus **χ(W₅) ≥ 4**, and four colours suffice (rim 1, 2, 1, 2, 3; hub 4), so **χ(W₅) = 4**.

What is the largest clique? Every hub-plus-edge triangle F–A–B, F–B–C, … is present, so **ω(W₅) ≥ 3**. There is no K₄: among three rim vertices, two non-adjacent vertices must appear because the rim C₅ has no triangle, so a clique can contain at most two rim vertices plus the hub. Therefore **ω(W₅) = 3 < 4 = χ(W₅)**. The naive "largest clique = colours" rule fails again. Since Δ(W₅) = 5, Brooks gives only χ ≤ 5 and greedy gives χ ≤ 6; the structural hub argument is what proves the exact value.

**Part (c): four standard families.**

- **Complete graph K₄:** every two vertices are adjacent, so all four need different colours: **ω = χ = 4**. Three colours cannot work, and four clearly do.
- **Complete bipartite K₃,₄:** assign colour 1 to all three vertices on one side and colour 2 to all four on the other. Every edge crosses sides, so this is proper and, because the graph has an edge, one colour is impossible: **χ = 2**. There are no triangles, so **ω = 2**.
- **Any tree with n ≥ 2 vertices:** root it anywhere, colour all even levels 1 and odd levels 2 (or greedily alternate). It is bipartite with at least one edge, so **χ = ω = 2**.
- **Even cycle C₆:** alternate 1, 2 around the ring; the closing edge joins 2 to 1, so **χ = 2**, and **ω = 2**.
- **Edgeless graph on at least one vertex:** no edge constrains anything, so **χ = 1** (and ω = 1). Note the edge case: saying "bipartite means χ = 2" is wrong for an edgeless graph; bipartite with at least one edge means χ = 2, while an edgeless nonempty graph is 1-colourable.

**Part (d): greedy order can overshoot.** Let P₄ be the path A–B–C–D. Its maximum degree is Δ = 2, so any greedy colouring uses at most Δ + 1 = 3 colours. Colour in the order A, B, D, C:

- A has no coloured neighbour → colour 1.
- B is adjacent to A = 1 → colour 2.
- D is adjacent only to C, which is still uncoloured → colour 1.
- C is adjacent to B = 2 and D = 1 → it sees both colours and must take colour 3.

Greedy used 3 colours, yet **χ(P₄) = 2**: colour A = 1, B = 2, C = 1, D = 2. So a greedy run does not prove a lower bound, and changing the order can cut the count. Brooks' theorem explains the optimal bound here: a connected path is neither complete nor an odd cycle and has Δ = 2, so **χ ≤ Δ = 2**.

**Part (e): counting proper colourings with a chromatic polynomial.** Let P(G, k) be the number of proper colourings using a palette of k named colours (colours are labelled; permutations of the palette count separately).

- For a **tree T on n vertices**, colour a root in k ways; each of the remaining n − 1 vertices has a parent and can take any of the k − 1 colours different from the parent. There are no other edges, so every choice is independent:
  **P(T, k) = k(k − 1)ⁿ⁻¹.**
  For P₄ (n = 4): P(P₄, k) = k(k − 1)³. At k = 2 this is 2·1³ = 2, the two alternating colourings; at k = 3 it is 3·2³ = **24**.
- For a **cycle Cₙ**, deletion–contraction gives **P(Cₙ, k) = (k − 1)ⁿ + (−1)ⁿ(k − 1)**. Check K₃ = C₃: (k − 1)³ − (k − 1) = k(k − 1)(k − 2), which vanishes at k = 2 and gives 6 at k = 3. At k = 2, every odd cycle gives (1) + (−1) = 0 (confirming χ = 3) and every even cycle gives 1 + 1 = 2 (the two alternating colourings).
- **Direct check for C₄ with k = 3.** Label A–B–C–D–A. Choose A in 3 ways. If C = A (1 choice for C), then B and D each choose among the 2 colours other than A independently: 3 · 1 · 2 · 2 = 12. If C ≠ A (2 choices for C), then B must avoid both A and C (1 choice), and D must also avoid both A and C (1 choice): 3 · 2 · 1 · 1 = 6. Total **18**, matching the formula (3 − 1)⁴ + (3 − 1) = 16 + 2 = 18.
- **Minimal k.** By definition, χ(G) is the smallest integer k with P(G, k) > 0. Treating k as a variable and solving P(G, k) = 0 is a check, but computing the polynomial for a general graph is harder than the structural tests.

**Part (f): recognition checks and traps.**

- **Petersen graph:** connected, 3-regular (Δ = 3), not complete and not an odd cycle, so Brooks gives χ ≤ 3. It contains a 5-cycle, so it is not bipartite and χ ≥ 3; hence **χ = 3**. High degree and high connectivity do not force high chromatic number.
- **Planar bound:** every planar graph has **χ ≤ 4** by the Four Colour Theorem, and K₄ is a planar graph needing 4, so the bound is tight. W₅ is planar too and also needs 4 colours.
- **Triangle-free does not mean 2-colourable:** C₅ and C₇ are triangle-free with χ = 3. "Triangle-free planar" graphs have χ ≤ 3 (Grötzsch), but that theorem is extra knowledge, not a consequence of the clique bound.
- **Common false rules:** "χ = ω always" (false: C₅, W₅); "χ = Δ + 1 always" (false: P₄ has Δ = 2, χ = 2; Brooks gives χ ≤ Δ except Kₙ and odd cycles); "greedy order is optimal" (false: the P₄ order above used 3); "bipartite means χ = 2" (false only for edgeless graphs, where χ = 1); "χ ≤ 4 for every graph" (false: K₅ has χ = 5; the bound is for planar graphs).

**Try it — prove the 4-colour wheel on the canvas.** Open the colouring studio on **Wheel W₅**. Pick colour 1 and paint A, colour 2 paint B, colour 1 paint C, colour 2 paint D, colour 3 paint E. The rim is conflict-free; now try painting hub F with colours 1, 2 or 3 — each attempt creates red conflict edges because F is adjacent to all five rim vertices. Give F colour 4 and check the status says optimal with χ = 4, while the sandwich card displays ω = 3 ≤ χ = 4 ≤ Δ + 1 = 6. Press **Show optimal χ colouring** to compare, then switch to **C₅**: 2-colour attempt and optimal view show ω = 2 < χ = 3. Finally switch to **Triangular prism**, press **Run greedy**, and note that optimal χ = 3; rerun your own 3-colouring by permuting the second triangle's colours so matching spoke endpoints differ.

\`\`\`widget
{"kind":"coloring","preset":"wheel"}
\`\`\`

**Quick self-check.** What is χ(K₅)? 5 (all pairs adjacent). χ(K₃,₃)? 2 (bipartite with edges). χ(W₄) for an even 4-rim plus hub? 3 — alternate the rim with 2 colours, the hub needs the third, and triangles force at least 3. Which graph has ω = 2 but χ = 3? Any odd cycle (C₅, C₇, …). How many proper 2-colourings does a tree on 5 vertices have? 2 (choose the root colour, everything else forced). How many proper 3-colourings does a path P₃ have? 3·2·2 = 12.`,
      },
      {
        title: "Faces, edge bounds and subdivided K₅",
        body: `**Part (a): K₄ is planar and hits the edge bound.** Draw triangle ABC and place D in its interior, joining D to A, B and C. No edges cross: the three inner regions ABD, BCD, CAD and the outer region ABC are the four faces. Here V = 4, E = 6, F = 4, and

V − E + F = 4 − 6 + 4 = 2. ✓

The general bound gives 3V − 6 = 3·4 − 6 = 6 = E, so K₄ is a small triangulation and shows the bound can be attained. A complete graph on 5 vertices would demand 10 edges against a limit of 9, which is the next part.

**Part (b): the cube Q₃ is planar and tight for triangle-free graphs.** Draw a square A–B–C–D–A outside and a smaller square E–F–G–H–E inside, with four spokes A–E, B–F, C–G, D–H. The faces are the inner square, four side quadrilaterals, and the unbounded outer region: six faces in total. Thus V = 8, E = 12, F = 6, and

8 − 12 + 6 = 2. ✓

The cube has no triangle (it is bipartite), so every face has at least 4 edges. The refined bound gives 2V − 4 = 2·8 − 4 = 12 = E, tight. Notice the general bound 3·8 − 6 = 18 would have been far weaker.

**Part (c): K₅ and K₃,₃ fail the Euler bounds.**

- **K₅:** V = 5, E = 10. Every simple planar graph with V ≥ 3 satisfies E ≤ 3V − 6 = 9, but 10 > 9. Therefore **K₅ is nonplanar**.
- **K₃,₃:** V = 6, E = 9. It is bipartite, hence triangle-free; every face in a planar drawing would have at least 4 edges, giving E ≤ 2V − 4 = 8. Since 9 > 8, **K₃,₃ is nonplanar**. The unrefined bound 3V − 6 = 12 would not have caught it at all — the triangle-free refinement is essential.

These are the two forbidden Kuratowski graphs: every nonplanar graph hides a subdivision of one of them.

**Part (d): passing the bound does not prove planarity — subdivided K₅.** Subdivide one edge uv of K₅ by inserting a new degree-2 vertex w on it, replacing uv with u–w–v. Now V = 6 and E = 11. The general bound allows 3·6 − 6 = 12, so 11 ≤ 12 passes; the graph still contains triangles, so the triangle-free bound does not apply. Is it planar? **No.** If a crossing-free drawing existed, replace the two-edge path u–w–v by the single edge uv (since w has degree 2, the path is an arc from u to v) to obtain a crossing-free drawing of K₅, impossible. Equivalently, it contains a subdivision of K₅, so Kuratowski's theorem certifies nonplanarity. This is the standard counterexample against "E ≤ 3V − 6 therefore planar": the inequality is necessary, not sufficient.

**Part (e): the wheel W₅ and faces.** Draw a 5-cycle rim and place the hub F in its interior, joining F to all five rim vertices. The drawing is crossing-free with V = 6, E = 10 and five triangular inner faces plus the outer pentagonal face: F = 6. Check:

6 − 10 + 6 = 2. ✓

The bound 3·6 − 6 = 12 passes with room to spare. Also note each rim edge borders one inner triangle and the outer face, while each spoke borders two inner triangles; double-counting face sides gives 2E = 2·10 = 20 = 3·5 (triangles) + 5 (outer pentagon). ✓

**Part (f): disconnected drawings and forests.** For a plane graph with c connected components, Euler's formula becomes

**V − E + F = 1 + c.**

Take two disjoint triangles drawn apart: V = 6, E = 6, c = 2. There are three faces — the interior of each triangle and the single shared outer face — so

6 − 6 + 3 = 3 = 1 + 2. ✓

Applying the connected formula would wrongly predict F = 2. For a forest with c components on V vertices, E = V − c and only the outer face exists (F = 1), so V − (V − c) + 1 = 1 + c again.

**Part (g): face-length counting and the general inequalities.** In any connected plane graph, walk around every face boundary and sum the lengths: each edge contributes 2 (one side to each incident face; a bridge has the same face on both sides and is counted twice). Hence Σ face lengths = 2E.

- A **simple** graph with V ≥ 3 has no loops or parallel edges, so each face has boundary length at least 3: 3F ≤ 2E. Substituting F = 2 − V + E from Euler gives 3(2 − V + E) ≤ 2E, i.e. **E ≤ 3V − 6**.
- If additionally the graph is **triangle-free** (in particular bipartite), no face length can be 3, so every face has length at least 4: 4F ≤ 2E, giving **E ≤ 2V − 4**.
- A simple planar graph on V ≥ 3 has average degree 2E/V ≤ (6V − 12)/V < 6, so some vertex has degree at most 5. If it is triangle-free, average degree < 4, so some vertex has degree at most 3.
- Edge counts at small V: V = 5 → at most 9 edges (K₅ minus one edge is planar and attains 9); V = 6 → at most 12 (the octahedron attains 12); if V = 6 and triangle-free → at most 8 (K₂,₄ attains 8; K₃,₃ is excluded because 9 > 8).
- **Edge cases to state:** the bounds need simplicity and V ≥ 3. A graph with two vertices joined by three parallel edges is planar but violates E ≤ 3V − 6; loops make face length 1; and outerplanar graphs obey the stronger E ≤ 2V − 3, which is not the same as the bipartite planar bound 2V − 4.

**Part (h): Kuratowski and Wagner.** A **subdivision** of a graph inserts degree-2 vertices along edges. **Kuratowski's theorem:** a graph is planar iff it contains no subgraph that is a subdivision of K₅ or K₃,₃. **Wagner's theorem:** a graph is planar iff neither K₅ nor K₃,₃ is a **minor** (obtained by deleting vertices or edges and contracting edges). Consequences:

- Every subgraph of a planar graph is planar; deleting edges or vertices cannot destroy planarity.
- Subdividing an edge preserves planarity (smooth a degree-2 vertex back), and contracting an edge of a planar graph preserves planarity. So every minor of a planar graph is planar.
- Adding edges can destroy planarity but never create it; K₅ and K₃,₃ are minimal obstructions of the two types, and they are genuinely different: K₃,₃ is not a subdivision of K₅.
- A nonplanar graph stays nonplanar after subdividing edges or adding edges; deleting enough edges or vertices can make it planar.

**Part (i): exam checklist for planarity.**

1. If V ≤ 4 every simple graph is planar (K₄ is the largest at 6 edges).
2. Count V, E and check the hypotheses. If V ≥ 3, simple and E > 3V − 6 → nonplanar.
3. If triangle-free (or bipartite) and E > 2V − 4 → nonplanar. Forgetting this refinement misses K₃,₃.
4. If a bound is satisfied, do not conclude planar. Try to draw it, or find a K₅/K₃,₃ subdivision or minor. Subdivided K₅ has V = 6, E = 11 and is still nonplanar.
5. To count faces after planarity is established, use F = 2 − V + E for connected graphs (or V − E + F = 1 + c in general). For trees F = 1; for a cycle Cₙ, F = 2 (inside and outside).

**Try it — let the lab show "passes yet nonplanar".** Open the planarity lab on **Subdivided K₅**: V = 6, E = 11 sits under the bound 12, yet the verdict says nonplanar because of the Kuratowski witness. Press **Hide Kuratowski witness**: the verdict changes to "Bound passes — inconclusive", showing that arithmetic alone cannot settle it. Now click **K₃,₃** and watch the triangle-free bound switch on: 4F ≤ 2E gives 2·6 − 4 = 8, and E = 9 violates it. Try **K₅ — 10 > 9**; **Wheel W₅** — V = 6, E = 10, F = 6, 6 − 10 + 6 = 2; **Cube Q₃** — V = 8, E = 12, triangle-free bound 12 is tight. Then use the V and E steppers with triangle-free off and on to see when the bound becomes a verdict and when it stays "inconclusive".

\`\`\`widget
{"kind":"planarity","preset":"subdiv"}
\`\`\`

**Quick self-check.** Can a simple planar graph on 12 vertices have 31 edges? 3·12 − 6 = 30, so 31 > 30: nonplanar. Can a simple bipartite planar graph on 9 vertices have 15 edges? 2·9 − 4 = 14, so 15 > 14: nonplanar. A simple planar graph has 7 vertices and is triangle-free; what is the maximum number of edges? 2·7 − 4 = 10. Does a graph with V = 8 and E = 17 have to be nonplanar? 3·8 − 6 = 18, so it could be planar (bound passes); the edge count alone is inconclusive. How many faces does a connected planar graph with V = 10, E = 15 have? F = 2 − 10 + 15 = 7.`,
      },
      {
        title: "Hamiltonian cycles, Ore's theorem and counting Kₙ cycles",
        body: `**Part (a): deciding existence on small families.**

- **Cycle Cₙ (n ≥ 3):** the cycle itself visits every vertex once and returns, so Cₙ is Hamiltonian. Indeed every vertex has degree 2, so Cₙ also has an Euler circuit — both notions hold here.
- **Path Pₙ (n ≥ 2):** the path visits every vertex once, so it has a Hamiltonian path, but it has no cycle at all, so no Hamiltonian cycle. It also has an Euler trail (the two endpoints have odd degree). This is the simplest graph separating Hamiltonian path from Hamiltonian cycle.
- **Complete graph Kₙ (n ≥ 3):** Hamiltonian; in fact it has many cycles (counted in Part (d)).
- **Complete bipartite K_{m,n}:** every cycle in a bipartite graph alternates between the two parts, so a Hamiltonian cycle requires **m = n ≥ 2**. For m = n, alternate sides to build one: K₃,₃ has the cycle A–D–B–E–C–F–A. A Hamiltonian path alternates sides as well, so it requires **|m − n| ≤ 1**; hence K₂,₃ has a Hamiltonian path but no Hamiltonian cycle, and K₂,₄ (difference 2) has neither. Notice K₃,₃: all six vertices have degree 3 (all odd), so it has **no Euler trail**, yet it is Hamiltonian — Euler and Hamiltonian are independent tests.
- **Separated graphs:** a graph with two or more components containing vertices has no Hamiltonian path or cycle, because any single path/cycle stays inside one component.

**Part (b): necessary conditions as non-Hamiltonian certificates.** A Hamiltonian cycle is 2-regular on the vertices (each vertex has two cycle-neighbours) and is 2-connected. Therefore:

1. **Minimum degree at least 2.** A vertex of degree 0 or 1 cannot have two distinct neighbours on a cycle. (For a Hamiltonian path, at most two vertices can have degree 1, and those would be the endpoints; a degree-0 vertex kills even a path.)
2. **No cut vertex.** If removing a vertex v separates G into two or more components, a Hamiltonian cycle minus v would be a single path through all remaining vertices, which cannot cross between the disconnected components. More generally a Hamiltonian graph is **1-tough**: for every nonempty S, the number of components of G − S is at most |S| (a cycle minus |S| vertices breaks into at most |S| path pieces). The bowtie — two triangles sharing the single vertex A — has G − A equal to two disjoint edges, so 2 components > |A| = 1: it is not Hamiltonian. Yet every bowtie degree is even (A has degree 4, the others degree 2), so it **does** have an Euler circuit. Nice reversal: Eulerian does not imply Hamiltonian.
3. **Independence bound.** If α(G) is the largest number of pairwise non-adjacent vertices, then in a Hamiltonian graph α(G) ≤ ⌊n/2⌋, because independent vertices cannot sit consecutively around the cycle, so at most every other vertex can belong to one independent set. A star K₁,₅ (n = 6) has α = 5 > 3, so it is not Hamiltonian.
4. **Bipartite balance.** In a bipartite graph with parts X and Y, a Hamiltonian cycle alternates sides, so |X| = |Y| is necessary; a Hamiltonian path needs ||X| − |Y|| ≤ 1. K₂,₄ fails both; K₂,₃ fails the cycle test but passes the path test.

Every condition above is **necessary only**. Passing all of them does not guarantee a Hamiltonian cycle (the Petersen graph is 3-regular, 3-connected, has α = 4 = n/2 for n = 10, and is famously non-Hamiltonian).

**Part (c): sufficient conditions guarantee a cycle — but are not necessary.**

- **Dirac's theorem:** if G is simple, n ≥ 3, and every vertex has degree at least n/2, then G is Hamiltonian. (For odd n, the integer degree condition is δ ≥ ⌈n/2⌉.)
- **Ore's theorem:** if G is simple, n ≥ 3, and **every pair of non-adjacent vertices u, v satisfies deg(u) + deg(v) ≥ n**, then G is Hamiltonian. Dirac implies Ore: if both degrees are at least n/2, their sum is at least n.
- **Ore is strictly stronger than Dirac.** Let G be K₅ on vertices {b, c, d, e, f}, and add a sixth vertex v adjacent only to b and c. Then n = 6, deg(v) = 2 < 3 = n/2, so Dirac does **not** apply. The non-neighbours of v are d, e, f, each of degree 4 in K₅, so deg(v) + deg(d) = 2 + 4 = 6 ≥ n; all other non-adjacent pairs involve v, and pairs inside K₅ are adjacent. Ore's condition holds, so G is Hamiltonian; explicitly v–b–d–e–f–c–v visits all six vertices. Thus Ore settles graphs Dirac cannot.
- **The conditions are not necessary.** The 5-cycle C₅ is Hamiltonian, yet δ = 2 < 2.5 and every non-adjacent pair has degree sum 2 + 2 = 4 < 5, so neither Dirac nor Ore applies. Failing Dirac or Ore proves nothing.
- **Dirac's threshold cannot simply be lowered.** Take two copies of K₃ sharing one vertex (a bowtie). It has n = 5, minimum degree 2 = (n − 1)/2 < n/2, and the shared vertex is a cut vertex, so no Hamiltonian cycle. Likewise the Petersen graph shows that 3-regularity and 3-connectivity alone never force Hamiltonicity.
- **Certifying positively without theorems:** exhibit a cycle. For the triangular prism with triangles A–B–C and D–E–F and spokes A–D, B–E, C–F, the cycle A–B–C–F–E–D–A uses real edges and visits all six vertices; every degree is 3 so no Euler trail exists. This is the opposite contrast to the bowtie.

**Part (d): counting Hamiltonian cycles.**

- **In Kₙ (n ≥ 3):** fix a starting vertex to remove rotational duplication. Arrange the remaining n − 1 vertices in the n − 1 slots after it: (n − 1)! directed cycles. Each undirected cycle is produced twice, once in each direction, so the number is **(n − 1)! / 2**. Check n = 3: 2!/2 = 1 (K₃ itself); n = 4: 3!/2 = 3; n = 5: 4!/2 = 12; n = 6: 5!/2 = 60. Here a "cycle" means an undirected edge set up to rotation and reversal, matching the usual GATE convention unless directed cycles are requested.
- **In K_{n,n} (n ≥ 2):** fix one vertex x₁ on the X side as the start. A Hamiltonian cycle alternates X, Y, X, Y, …; arrange the remaining n − 1 X-side vertices in the n − 1 X slots in (n − 1)! ways and the n Y-side vertices in the n Y slots in n! ways. Divide by 2 for the two directions: **n! (n − 1)! / 2**. Check K₂,₂ = C₄: 2!·1!/2 = 1; K₃,₃: 3!·2!/2 = 6; K₄,₄: 4!·3!/2 = 72.
- **Do not confuse with spanning trees or Euler tours.** Kₙ has nⁿ⁻² spanning trees and (n − 1)!/2 Hamiltonian cycles; the formulas look different because the objects differ.

**Part (e): exam checklist and contrast table.**

1. Read whether the question asks for a **cycle** or a **path**. A Hamiltonian cycle needs n ≥ 3 and all degrees ≥ 2; a path can exist in trees (only when the tree is itself a path).
2. First try quick obstructions: disconnected, degree 0/1, cut vertex or bridge, Hall-type alternating-side imbalance, bipartite unequal parts, independent set larger than ⌊n/2⌋.
3. To prove existence for general n, try a construction or quote Dirac/Ore after checking every hypothesis; to show non-Hamiltonian, a single structural certificate (cut vertex, unequal bipartition, etc.) suffices. Failing a sufficient condition is never a disproof.
4. Count cycles only in structured graphs: Kₙ gives (n − 1)!/2, K_{n,n} gives n!(n − 1)!/2. Check small cases (K₄ → 3, K₃,₃ → 6) to catch factorial or division slips.
5. Keep Euler separate: Euler is about **edges** (connected non-isolated part with 0 or 2 odd-degree vertices); Hamiltonian is about **vertices** and has no simple degree-count test.

| Graph | Euler trail/circuit? | Hamiltonian cycle? |
|---|---|---|
| C₅ | Circuit (all degree 2) | Yes |
| Triangular prism | No (six odd degrees) | Yes |
| K₃,₃ | No (six odd degrees) | Yes |
| P₆ | Trail (two odd endpoints) | No cycle, yes path |
| Bowtie (two triangles sharing a vertex) | Circuit (all even) | No (cut vertex) |
| Wheel W₅ (5-rim + hub) | No (all degrees odd) | Yes |
| Star K₁,₅ | No (six odd? center 5, leaves 1 all odd) | No (α = 5 > 3) |

**Try it — turn a 5-cycle into a bowtie and watch Euler survive while Hamiltonicity dies.** Open the graph lab on **C₅** (vertices A–B–C–D–E–A). In Edit mode click C then D to remove edge C–D, then click A then C to add A–C, and A then D to add A–D. The graph is now two triangles ABC and ADE sharing A. Check the live panel: connected Yes; bipartite No · odd cycle; Euler trail reads "Circuit · 0 odd"; Hamiltonian cycle reads "None found". Remove the cut vertex A mentally: the graph falls into edges B–C and D–E, two components, confirming the toughness obstruction. Now switch presets: **Path P₆** shows Euler trail Yes but Hamiltonian cycle None found; **K₃,₃** shows Euler trail No · 6 odd but Hamiltonian cycle Yes; **Triangular prism** shows the same Euler No / Hamiltonian Yes split. Finally switch to **Wheel W₅** and confirm both Euler trail No and Hamiltonian cycle Yes.

\`\`\`widget
{"kind":"graph","preset":"c5"}
\`\`\`

**Quick self-check.** Is K₂,₃ Hamiltonian? No cycle (parts 2 and 3 unequal), but yes Hamiltonian path (difference 1). Does Dirac apply to a 6-vertex graph where every degree is at least 3? Yes (3 = 6/2), so it is Hamiltonian. If a graph on 8 vertices has every non-adjacent pair with degree sum at least 8, what follows? Ore guarantees a Hamiltonian cycle. How many undirected Hamiltonian cycles does K₅ have? 4!/2 = 12. Does a graph with a Hamiltonian path have to contain a Hamiltonian cycle? No: P₄ is the counterexample. Can a graph with an Euler circuit fail to be Hamiltonian? Yes: the bowtie and the star K₁,₂? Star K_{1,2} is path P3: degrees 1,2,1 not all even so no circuit; use bowtie, whose degrees are all even and has no Hamiltonian cycle. Can a graph be Hamiltonian without an Euler trail? Yes: the triangular prism and K₃,₃ have all degrees odd.`,
      },
    ],
    exam: [
      {
        question: `PYQ — GATE CSE 2017, Session 1, Q11 (1-mark MCQ). Which of the following statements are equivalent to (¬p) → (¬q)?

I. p → q
II. q → p
III. p ∨ ¬q
IV. (¬p) ∨ q

(A) I and IV only
(B) I and II only
(C) II and IV only
(D) II and III only`,
        answer: `The correct choice is **(D): II and III only**.

Expand the given implication: (¬p) → (¬q) ≡ ¬(¬p) ∨ (¬q) ≡ p ∨ ¬q. That is statement **III** exactly (OR is commutative). Now take the contrapositive: the contrapositive of A → B is ¬B → ¬A, so the contrapositive of (¬p) → (¬q) is ¬(¬q) → ¬(¬p), i.e. q → p. That is statement **II**. Equivalence to the contrapositive is a theorem, so II is also equivalent.

Why I and IV fail: p → q ≡ ¬p ∨ q, which is statement **IV**. Both p → q (I) and (¬p) ∨ q (IV) are equivalent to each other; they form the converse/inverse shape of the original rather than the original itself. Plug in p = False, q = True: the original becomes True → False, which is **False**, while p → q becomes False → True and (¬p) ∨ q becomes True ∨ True, both **True**. So I and IV disagree with the given formula on that row.

Trap summary: the two statements equivalent to (¬p) → (¬q) are its expansion p ∨ ¬q (III) and its contrapositive q → p (II). The converse ¬q → ¬p and the inverse p → q both simplify to p → q, not to p ∨ ¬q. Do not confuse the contrapositive with the converse. In a 1-mark MCQ, substituting the single row p = False, q = True separates the choices immediately.`,
      },
      {
        question: `PYQ — GATE CSE 2017, Session 1, Q12 (1-mark MCQ). Let F = ∀x ∃y R(x, y) over a non-empty domain. Which of the following statements are implied by F?

I. ∃y ∃x R(x, y)
II. ∃y ∀x R(x, y)
III. ∀y ∃x R(x, y)
IV. ¬∃x ∀y ¬R(x, y)

(A) I and II only
(B) I and IV only
(C) II and III only
(D) III and IV only`,
        answer: `The correct choice is **(B): I and IV only**.

F says: for each x, there is at least one y (possibly depending on x) with R(x, y).

- **I is implied.** Pick any x in the non-empty domain; F supplies a y with R(x, y). Existential quantifiers commute, so ∃x ∃y R(x, y), equivalently ∃y ∃x R(x, y), holds.
- **IV is implied** because IV is literally F rewritten. Push the negation inward: ¬∃x ∀y ¬R(x, y) ≡ ∀x ¬∀y ¬R(x, y) ≡ ∀x ∃y ¬¬R(x, y) ≡ ∀x ∃y R(x, y) = F.
- **II is not implied.** On domain {1, 2}, let R(x, y) mean x = y. Then F is true (take y = x), but II asks for one y that satisfies R(x, y) for every x: y = 1 fails for x = 2, and y = 2 fails for x = 1. So II promotes a per-x witness into a single shared witness.
- **III is not implied.** On the same domain {1, 2}, let R(x, y) mean y = 1. For each x, y = 1 works, so F is true. For III, take y = 2: there is no x with R(x, 2), so III is false.

Thus only I and IV are implied. Trap: option D includes III, which swaps the roles of x and y; option C keeps the false II. Whenever order of quantifiers is tested, a two-element domain with equality or a constant predicate refutes the wrong direction.`,
      },
      {
        question: `PYQ — GATE CSE 2026, Session 1 (CS1), Q57 (2-mark NAT). An undirected path graph has eight vertices in a line. How many matchings does it have? Count the empty matching as a matching.`,
        answer: `The answer is **34**.

Let M(n) be the number of matchings in the path P_n on n vertices, including the empty matching. Look at the last vertex v_n:

1. **v_n is unmatched.** Any matching of the remaining path P_{n−1} on vertices v_1, …, v_{n−1} is allowed: M(n−1) possibilities.
2. **v_n is matched.** Its only neighbour is v_{n−1}, so edge v_{n−1}v_n is forced. Neither endpoint can be used again; delete both vertices and choose any matching on v_1, …, v_{n−2}: M(n−2) possibilities.

The two cases are disjoint and exhaustive, so M(n) = M(n−1) + M(n−2). Base cases: M(0) = 1 (empty graph has just the empty matching) and M(1) = 1 (empty matching only). Compute:
M(2) = 2, M(3) = 3, M(4) = 5, M(5) = 8, M(6) = 13, M(7) = 21, M(8) = 34.

So P₈ has **34** matchings. Check the small values by hand: P₂ has ∅ and the single edge (2); P₃ has ∅, edge 1–2, edge 2–3 (3). A common off-by-one is counting only non-empty matchings, which gives 33; the question explicitly includes the empty matching. Another mistake is treating the path as P₇ due to an edge count of 7, giving 21.`,
      },
      {
        question: `Practice — GATE-style MCQ (1 mark). Let p, q, r be propositions and consider
F = [(p → q) ∧ (q → r)] → (p → r).
Which option is correct?

(A) F is a tautology, and its converse [(p → r) → ((p → q) ∧ (q → r))] is also a tautology.
(B) F is a tautology, but its converse is not: taking p = True, q = False, r = True makes the converse false.
(C) F is a contradiction, because p → q and q → r can both be true while p → r is false.
(D) F is contingent: it is false when p = q = r = True.`,
        answer: `The correct choice is **(B)**.

F expresses transitivity of implication (hypothetical syllogism): if p → q and q → r, then p → r. To see why F cannot be false, suppose its conclusion p → r were false. Then p = True and r = False. Now examine q: if q = True, then p → q is True but q → r is False; if q = False, then p → q is False while q → r is True. In either case (p → q) ∧ (q → r) is false, so the implication F is true. Hence F is a tautology.

The converse is [(p → r) → ((p → q) ∧ (q → r))]. At p = True, q = False, r = True: p → r is True → True = True, but p → q is True → False = False and q → r is False → True = True, so the conjunction is False. Thus the converse evaluates True → False = False and is not a tautology. That makes B true and A false.

C is false because whenever the premise (p → q) ∧ (q → r) is true, the conclusion p → r is forced to be true, as proved above; no assignment can make F false. D is false because when p = q = r = True, both inner implications are True and p → r is True, so F is True.

Trap: the converse of the whole formula is not the same as reversing each inner implication. Implication is transitive from left to right, but not reversible; find an explicit row to refute a converse claim.`,
      },
      {
        question: `Practice — GATE-style MCQ (1 mark). Over the domain D = {0, 1, 2, 3}, let R(x, y) mean "x + y is even". Consider:
(i) ∀x ∃y R(x, y)
(ii) ∃y ∀x R(x, y)
(iii) ∀y ∃x R(x, y)
(iv) ¬∃x ∀y ¬R(x, y)
Which option lists exactly the true statements?

(A) (i) and (ii) only
(B) (i), (iii) and (iv) only
(C) (ii) only
(D) All four`,
        answer: `The correct choice is **(B)**.

Notice that R(x, y) holds exactly when x and y have the same parity, so each x has two partners of its own parity.

- **(i) true.** Given x, choose y = x (or any number of the same parity). Then x + y = 2x is even.
- **(ii) false.** A single y would have to make x + y even for every x. If y is even, x = 1 gives an odd sum; if y is odd, x = 0 gives an odd sum. There is no shared witness for all four x.
- **(iii) true.** For each y, choose x = y; then x + y = 2y is even, so R(y, y) holds. (The general statements ∀x∃y R(x, y) and ∀y∃x R(x, y) are not logically equivalent for an arbitrary relation; symmetry of this R makes both directions true here.)
- **(iv) true.** Push the negation: ¬∃x ∀y ¬R(x, y) ≡ ∀x ¬∀y ¬R(x, y) ≡ ∀x ∃y ¬¬R(x, y) ≡ ∀x ∃y R(x, y), which is exactly (i).

Therefore (i), (iii), and (iv) are true, matching (B). Trap: (ii) looks similar to (i) but reverses the quantifier order; it claims one fixed y works for every x. Also note that (iii) is not the same as (ii): (iii) says every y has some x, while (ii) puts the universal quantifier inside the existential.`,
      },
      {
        question: `Practice — GATE-style 2-mark written question.
(a) Prove or disprove: for every integer n, if n² is even then n is even.
(b) Prove by induction that 1 + 3 + 5 + ⋯ + (2n − 1) = n² for every positive integer n.
(c) A student argues: "If x² = 4 then x = 2. Proof: assume x = 2; then x² = 4." Is the argument valid? Justify.`,
        answer: `**(a) The statement is true; use the contrapositive.** The contrapositive of "n² even ⇒ n even" is "n odd ⇒ n² odd". Assume n is odd, so n = 2k + 1 for some integer k. Then
n² = (2k + 1)² = 4k² + 4k + 1 = 2(2k² + 2k) + 1,
which is odd. Since the contrapositive is proved, the original implication holds. A direct proof can also split into n even or odd cases and eliminate the odd case, but the contrapositive is cleaner. Do not assume the conclusion n = 2k to prove it — that is circular.

**(b) Induction.** Base case n = 1: the left side is 1 and the right side is 1² = 1, true. Inductive hypothesis: assume for some n ≥ 1 that 1 + 3 + ⋯ + (2n − 1) = n². For n + 1, the sum adds the next odd number 2(n + 1) − 1 = 2n + 1:
1 + 3 + ⋯ + (2n − 1) + (2n + 1) = n² + 2n + 1 = (n + 1)².
The base case holds and the induction step preserves truth, so the identity holds for every positive integer n by mathematical induction.

**(c) The argument is invalid.** Assuming x = 2 and deriving x² = 4 proves the implication x = 2 ⇒ x² = 4, which is the converse of what was claimed. It affirms the consequent; proving the converse (or a special case) never proves the original implication. The claim itself is false: x = −2 gives x² = 4 but x ≠ 2. The correct statement is x² = 4 ⇒ x = 2 or x = −2, for example by factoring x² − 4 = (x − 2)(x + 2) = 0.`,
      },
      {
        question: `Practice — GATE-style 2-mark written question. Let A = {1, 2, 3, 4} and R = {(1,2), (2,1), (2,3), (3,4)}.
(a) Find the reflexive closure, the symmetric closure, and the transitive closure of R.
(b) Let ρ be the relation on ℤ defined by a ρ b iff a ≡ b (mod 5). How many equivalence classes are there, and what are they?
(c) True or false with justification: every symmetric and transitive relation is reflexive.`,
        answer: `**(a) Closures.**
- **Reflexive closure:** add all diagonal pairs (1,1), (2,2), (3,3), (4,4):
  R_r = {(1,1), (2,2), (3,3), (4,4), (1,2), (2,1), (2,3), (3,4)}.
- **Symmetric closure:** add the reverse of every pair; (2,1) is already present, so add (3,2) and (4,3) (and (1,2) is already paired with (2,1)):
  R_s = {(1,2), (2,1), (2,3), (3,2), (3,4), (4,3)}.
- **Transitive closure:** include (a, b) whenever there is a directed path of length at least 1 from a to b, not merely a direct edge. The paths give: 1 reaches 2, then 1, 3, and 4 (1→2→1, 1→2→3, 1→2→3→4); 2 reaches 1, 2, 3, and 4 (2→1, 2→1→2, 2→3→4); 3 reaches only 4; 4 reaches nothing. Hence
  R^+ = {(1,1), (1,2), (1,3), (1,4), (2,1), (2,2), (2,3), (2,4), (3,4)},
  a set of 9 pairs. Note that (3,3) and (4,4) are absent because no non-empty path leads from 3 to 3 or from 4 to 4; reflexivity is not automatic. If a reflexive-transitive closure R* is wanted, add the diagonal.

**(b) Congruence modulo 5.** Two integers are related exactly when their difference is divisible by 5, so the classes are the residue classes
[0] = {…, −10, −5, 0, 5, 10, …}, [1] = {…, −9, −4, 1, 6, 11, …}, [2], [3], [4].
There are **5** equivalence classes. They partition ℤ (every integer has exactly one remainder 0–4 when divided by 5).

**(c) False.** Take A = {1, 2} and R = {(1,1)}. It is symmetric (the only pair is its own reverse) and transitive (there is nothing new to chain beyond (1,1)), but not reflexive on A because (2,2) is missing. Reflexivity is an independent axiom; symmetry and transitivity alone do not produce the diagonal. An equivalence relation needs all three: reflexive, symmetric, and transitive.`,
      },
      {
        question: `Practice — GATE-style MCQ (1 mark). Let D₃₀ = {d ∈ ℤ⁺ : d divides 30}, ordered by divisibility, with meet = gcd and join = lcm. Which statement is true?

(A) D₃₀ has 8 elements and is a Boolean algebra whose join operation is gcd.
(B) D₃₀ has 8 elements and is a Boolean algebra; the complement of 30 is 1.
(C) D₃₀ is a total order because every two divisors are comparable by divisibility.
(D) D₃₀ is not a lattice because 6 and 10 have no least upper bound.`,
        answer: `The correct choice is **(B)**.

Since 30 = 2 · 3 · 5 is squarefree with three distinct prime factors, each divisor is determined by choosing whether each of 2, 3, 5 appears, so |D₃₀| = 2³ = 8. Sending a divisor to the subset of {2, 3, 5} of primes dividing it is an isomorphism from (D₃₀, gcd, lcm) to the power set Boolean algebra (P({2, 3, 5}), ∩, ∪). Hence D₃₀ is a Boolean algebra with meet gcd and **join lcm** (so A is wrong about join = gcd). The complement of d is 30/d, because gcd(d, 30/d) = 1 and lcm(d, 30/d) = 30; in particular the complement of 30 is 30/30 = **1**. So B is true.

C is false: 2 and 3 are both divisors of 30, but neither divides the other, so they are incomparable. Divisibility is not a total order on D₃₀.

D is false: every pair of positive divisors has a gcd and an lcm that are also divisors of 30 (lattice of divisors). For 6 and 10, lcm(6, 10) = 30 is the least upper bound and gcd(6, 10) = 2 is the greatest lower bound.

Extra check and trap: D_n is a Boolean algebra exactly when n is squarefree. For example, D₁₂ has 6 elements (not 2^k) and 2 has no complement; having 0/1 or being a lattice is not enough. A Boolean algebra needs distributivity and a complement for every element.`,
      },
      {
        question: `Practice — GATE-style 2-mark written question. Let A = {1, 2, 3, 4, 5} and B = {a, b, c}.
(a) How many functions f : A → B are there?
(b) How many of them are onto?
(c) How many are one-to-one?
(d) Let g : B → C with |C| = 2. Can the composition g ∘ f : A → C be injective? Can it be surjective? Justify.`,
        answer: `**(a)** A function chooses one of |B| = 3 outputs for each of |A| = 5 inputs independently, so there are
3⁵ = **243** functions.

**(b) Onto functions.** Count surjections by inclusion–exclusion on the codomain: total 3⁵, subtract functions missing a fixed codomain element (2⁵ each, 3 choices of missing element), add back functions missing two codomain elements (1⁵ each, C(3,2) = 3 choices):
3⁵ − 3 · 2⁵ + 3 · 1⁵ = 243 − 96 + 3 = **150**.
Equivalently, onto functions correspond to an unlabelled partition of A into 3 nonempty blocks (S(5,3) = 25) followed by assigning the 3 blocks to the 3 labelled elements of B (3! ways): 3! · 25 = 150.

**(c) One-to-one functions.** An injection requires distinct outputs for the 5 distinct inputs, but B has only 3 elements. By the pigeonhole principle, at least two inputs share an output, so there are **0** one-to-one functions.

**(d) Composition.** Write h = g ∘ f : A → C with |A| = 5 and |C| = 2.
- **Injective? No.** An injection from a 5-element set into a 2-element set is impossible by pigeonhole. (Also any injection g ∘ f would force f to be injective, and f cannot be injective since 5 > 3.)
- **Surjective? Yes, possible.** Let C = {0, 1}; define f(1) = a, f(2) = a, f(3) = b, f(4) = b, f(5) = a, and g(a) = 0, g(b) = 1, g(c) = 0. Then (g ∘ f)(A) contains both 0 (from 1) and 1 (from 3), so h is onto C, even though f is not onto B (it misses c). Surjectivity of h forces g to be onto C (range(g ∘ f) ⊆ range(g)), but does not force f to be onto B or injective.

Trap: |B|^{|A|} counts all functions; injections use falling factorial P(|B|, |A|) if |A| ≤ |B|; surjections use k! S(n, k) when |A| ≥ |B|.`,
      },
      {
        question: `Practice — GATE-style MCQ (1 mark). Let G = {1, 2, 3, 4, 5, 6} with the operation x ∗ y = (x · y) mod 7, where the result is taken in {1, …, 6}. Which statement is true?

(A) (G, ∗) is not a group because multiplication modulo 7 is not associative.
(B) (G, ∗) is a cyclic group of order 6 generated by 3, and every element satisfies a⁶ = 1.
(C) (G, ∗) is a group of order 6 in which every non-identity element has order 2.
(D) (G, ∗) is a monoid but not a group because 0 is missing.`,
        answer: `The correct choice is **(B)**.

- **Associativity** holds because (xy)z mod 7 = x(yz) mod 7; A is false.
- **Identity** is 1: 1 · x ≡ x (mod 7).
- **Inverses** exist because 7 is prime and no element 1–6 is divisible by 7. Explicitly: 1⁻¹ = 1, 2⁻¹ = 4 (2·4 = 8 ≡ 1), 3⁻¹ = 5 (15 ≡ 1), 4⁻¹ = 2, 5⁻¹ = 3, 6⁻¹ = 6 (36 ≡ 1). Thus G is a group of order 6. D is false: omitting 0 does not stop the nonzero residues from forming a group; indeed the nonzero residues modulo a prime form a cyclic group under multiplication.
- **Cyclic generator:** powers of 3 modulo 7 are 3¹ = 3, 3² = 2, 3³ = 6, 3⁴ = 4, 3⁵ = 5, 3⁶ = 1, which list all six elements. So 3 generates G and G is cyclic of order 6. (In fact G ≅ ℤ₆ under multiplication, while under addition the six elements would be a different group; do not confuse operations.)
- **Element orders:** by Lagrange's theorem, the order of every element divides 6. Since the group is abelian, a⁶ = 1 for every a (also Fermat's little theorem). Element orders are 1 (for 1), 2 (for 6), 3 (for 2 and 4), and 6 (for 3 and 5). In particular not every non-identity element has order 2, so C is false; the Klein four-group V₄ has that property, not this cyclic group of order 6.

Trap: A group does not need an element called 0; it needs a closed associative operation, an identity element, and inverses for every element. Also remember ℤ_n under addition has order n, while the multiplicative units mod n have order φ(n): here n = 7 prime gives φ(7) = 6.`,
      },
      {
        question: `Practice — GATE-style 2-mark written question.
(a) How many distinct arrangements are there of the letters of BALLOON?
(b) How many of those arrangements have the two L's adjacent?
(c) In how many ways can 4 students be chosen from a group of 6 and seated in a row?
(d) In how many ways can 5 distinct people sit around a circular table if two particular people must sit adjacent to each other? (Arrangements that differ only by rotation are the same; reflections are distinct.)`,
        answer: `**(a) BALLOON has 7 letters:** B, A, L, L, O, O, N. The multiplicities are L×2 and O×2, so start with 7! permutations of the labelled positions and divide by 2! for the two indistinguishable L's and by 2! for the two indistinguishable O's:
7! / (2! · 2!) = 5040 / 4 = **1260**.
Dividing by 2! twice is essential; forgetting one gives 2520.

**(b) Two L's adjacent.** Glue the two L's into one block [LL]. Now there are 6 objects: B, A, N, O, O, [LL]. The two O's are still identical, so the number of arrangements is
6! / 2! = 720 / 2 = **360**.
Do not divide by 2! for the L's again — the block is treated as one object, and its internal order LL is fixed. (If the L's were distinguishable there would be 2 ways inside the block; they are identical here.)

**(c) Choose 4 from 6 and seat them in a row.** Choose the 4 students first, then order them: C(6, 4) · 4! = 15 · 24 = **360**. Equivalently P(6, 4) = 6! / 2! = 360. Choosing and arranging are different operations; C(6,4) alone would leave the 4 chosen students unordered.

**(d) Circular seating with A and B adjacent.** Fix one person, say A, at the top seat to remove rotational duplicates; reflections are not identified, so clockwise and counter-clockwise orders count separately. For A and B to be adjacent, B can sit immediately to A's left or immediately to A's right: 2 choices. The remaining 3 distinct people fill the remaining 3 seats in 3! = 6 ways. Total:
2 · 3! = **12**.
Equivalent block method: treat [AB] as one super-person (2 internal orders, AB or BA); arrange 4 distinct units around a circle in (4 − 1)! = 6 ways, giving 2 · 6 = 12. Trap: for a circle of n distinct people up to rotation, the count is (n − 1)!, not n!; if reflections were also considered the same, you would need Burnside's lemma rather than simply dividing by 2 in every case.`,
      },
      {
        question: `Practice — GATE-style 2-mark written question.
(a) How many non-negative integer solutions are there to x₁ + x₂ + x₃ + x₄ + x₅ = 12?
(b) How many positive integer solutions are there to the same equation?
(c) How many solutions in (a) satisfy x_i ≤ 4 for every i = 1, …, 5?
(d) What is the minimum number of people needed to guarantee that at least 3 people share the same birth month? (Assume 12 equally likely months and worst-case distribution.)`,
        answer: `**(a) Non-negative solutions.** Stars-and-bars: write 12 ones (stars) and separate 5 variables with 4 bars; each arrangement of 12 stars and 4 bars corresponds to one solution. There are
C(12 + 5 − 1, 5 − 1) = C(16, 4) = **1820**
solutions.

**(b) Positive solutions.** Set y_i = x_i − 1 ≥ 0; then y₁ + ⋯ + y₅ = 12 − 5 = 7. Stars-and-bars gives
C(7 + 5 − 1, 5 − 1) = C(11, 4) = **330**
solutions. Equivalently C(12 − 1, 5 − 1) = C(11, 4).

**(c) Upper bounds x_i ≤ 4.** Use inclusion–exclusion on the bad events A_i : x_i ≥ 5. Start with all 1820 solutions.
- For a fixed i, set y_i = x_i − 5 ≥ 0; then y_i plus the other four variables sums to 12 − 5 = 7, giving C(7 + 5 − 1, 4) = C(11, 4) = 330 solutions. Across 5 variables: 5 · 330 = 1650.
- For two distinct variables, subtract 5 from each: remaining total 12 − 10 = 2 over 5 non-negative variables, C(2 + 4, 4) = C(6, 4) = 15 per pair. There are C(5, 2) = 10 pairs: 10 · 15 = 150.
- Three variables each at least 5 would need sum ≥ 15 > 12, so triple intersections are empty.
By inclusion–exclusion:
1820 − 1650 + 150 = **320** solutions.
(A quick generating-function check: coefficient of x¹² in (1 + x + x² + x³ + x⁴)⁵ is 320.)

**(d) Pigeonhole principle.** In the worst case, each of the 12 months gets at most 2 people: that accounts for 12 · 2 = 24 people without forcing 3 in one month. The 25th person must land in some month that already has 2, giving 3 in that month. So the minimum is **25** people. Formula: to force at least m in one of k boxes, need N > k(m − 1), i.e. N ≥ k(m − 1) + 1; here 12 · 2 + 1 = 25.

Trap: “at least 3 share a month” is not 12 · 3 = 36; that would be the threshold for exceeding 3 or for two distinct things. Also remember to add 1 after the worst-case capacity k(m − 1).`,
      },
      {
        question: `Practice — GATE-style 2-mark written question.
(a) Find the Stirling number S(5, 3).
(b) How many surjections are there from a 5-element set onto a 3-element set?
(c) Find the derangement number D₄.
(d) Find the Bell number B₄.`,
        answer: `**(a) S(5, 3).** S(n, k) counts partitions of an n-element labelled set into k nonempty unlabelled blocks. Focus on element 5: either it forms a singleton block, leaving a partition of {1,2,3,4} into 2 blocks (S(4,2) = 7 ways), or it joins one of the 3 blocks of a partition of {1,2,3,4} into 3 blocks (3 · S(4,3) = 3 · 6 = 18 ways). Thus
S(5, 3) = S(4, 2) + 3 · S(4, 3) = 7 + 18 = **25**.
Check by block-size types: 3 + 1 + 1 gives C(5,3) = 10, and 2 + 2 + 1 gives C(5,2) C(3,2) / 2! = 15; total 25.

**(b) Surjections onto a labelled 3-element set.** An onto function partitions the 5 inputs into 3 nonempty fibres (S(5,3) = 25 unlabelled partitions), and then assigns the 3 fibres bijectively to the 3 labelled outputs in 3! = 6 ways. So the number is
3! · S(5, 3) = 6 · 25 = **150**.
Inclusion–exclusion agrees: 3⁵ − C(3,1)2⁵ + C(3,2)1⁵ = 243 − 96 + 3 = 150. Trap: 25 counts unlabelled blocks; 150 counts functions to a specific labelled codomain. Multiplying by 3! is required for onto functions, not for set partitions.

**(c) Derangements of 4.** Use inclusion–exclusion over the four events A_i that permutation i is fixed:
D₄ = 4! − C(4,1)·3! + C(4,2)·2! − C(4,3)·1! + C(4,4)·0!
= 24 − 4·6 + 6·2 − 4·1 + 1
= 24 − 24 + 12 − 4 + 1 = **9**.
Equivalently D_n = n! Σ_{k=0}^n (−1)^k / k!, or the recurrence D_n = (n − 1)(D_{n−1} + D_{n−2}) with D₁ = 0, D₂ = 1.

**(d) Bell number B₄.** B_n is the total number of partitions of an n-element set, summing Stirling numbers over all block counts:
B₄ = S(4,1) + S(4,2) + S(4,3) + S(4,4) = 1 + 7 + 6 + 1 = **15**.
Check block types: one block (1), 3 + 1 (4), 2 + 2 (3), 2 + 1 + 1 (6), 1 + 1 + 1 + 1 (1): total 15.

Trap: S(5,3) = 25 while B₄ = 15; do not conflate Bell numbers with individual Stirling numbers. S(n,k) is for a fixed block count k; Bell sums over k.`,
      },
      {
        question: `Practice — GATE-style 2-mark written question.
(a) Solve the recurrence a_n = 5a_{n−1} − 6a_{n−2} for n ≥ 2, with a₀ = 2 and a₁ = 5.
(b) For the non-homogeneous recurrence a_n − 4a_{n−1} + 4a_{n−2} = 3 · 2ⁿ, write the form of a particular solution and find its coefficient.`,
        answer: `**(a)** The recurrence is linear and homogeneous. Try a_n = rⁿ: r² = 5r − 6, so
r² − 5r + 6 = (r − 2)(r − 3) = 0,
giving distinct roots r = 2 and r = 3. The general solution is
a_n = A · 2ⁿ + B · 3ⁿ.
Use the initial values:
a₀ = A + B = 2,
a₁ = 2A + 3B = 5.
Subtracting 2 times the first equation from the second gives B = 1, hence A = 1. Therefore
a_n = 2ⁿ + 3ⁿ.
Check: a₂ = 4 + 9 = 13, and 5a₁ − 6a₀ = 25 − 12 = 13. ✓

**(b)** The homogeneous part is
a_n − 4a_{n−1} + 4a_{n−2} = 0,
with characteristic equation r² − 4r + 4 = (r − 2)² = 0. There is a repeated root r = 2, so the homogeneous solution is (A + Bn)2ⁿ. The forcing term 3 · 2ⁿ has base 2, which is already a root of multiplicity 2. The usual non-resonant guess C · 2ⁿ and even the one-resonance guess Cn2ⁿ fail; resonance requires multiplying by n²:
a_n^(p) = C n² 2ⁿ.
Substitute:
a_n^(p) − 4a_{n−1}^(p) + 4a_{n−2}^(p)
= C n² 2ⁿ − 4C(n−1)² 2^{n−1} + 4C(n−2)² 2^{n−2}
= C 2ⁿ [n² − 2(n−1)² + (n−2)²].
The bracket expands to n² − 2(n² − 2n + 1) + (n² − 4n + 4) = 2. Hence the left side is 2C · 2ⁿ. Setting it equal to 3 · 2ⁿ gives 2C = 3, so C = 3/2. A particular solution is
a_n^(p) = (3/2) n² 2ⁿ = 3n² 2^{n−1}.
The general solution of the non-homogeneous recurrence is therefore
a_n = (A + Bn)2ⁿ + (3/2)n²2ⁿ.

Trap: Forcing term 2ⁿ when 2 is a simple root needs n·C2ⁿ; when 2 is a double root it needs n²·C2ⁿ. Also check the particular solution in the original recurrence — resonance changes the constant from C to 2C in this problem.`,
      },
      {
        question: `Practice — GATE-style 2-mark written question.
(a) Find [x⁴] of (1 + x)/(1 − 3x).
(b) Find [x⁵] of 1/(1 − x − x²).
(c) Let C(x) = (1 − √(1 − 4x))/(2x) be the Catalan generating function. Find [x⁶] C(x) and state the functional equation C(x) satisfies.`,
        answer: `**(a)** Use 1/(1 − 3x) = Σ_{n≥0} 3ⁿ xⁿ. Then
(1 + x)/(1 − 3x) = 1/(1 − 3x) + x/(1 − 3x).
The coefficient of x⁴ is 3⁴ + 3³ = 81 + 27 = **108**.
(Trap: multiplying by (1 + x) shifts a copy, so add 3³; forgetting the x-term gives only 81.)

**(b)** Let c_n = [xⁿ] 1/(1 − x − x²). Since (1 − x − x²) Σ c_n xⁿ = 1, comparing coefficients gives c₀ = 1 and for n ≥ 2, c_n = c_{n−1} + c_{n−2}, and c₁ = c₀ = 1. The series begins
1 + x + 2x² + 3x³ + 5x⁴ + 8x⁵ + ⋯,
so [x⁵] = **8**. These are Fibonacci numbers shifted: c_n = F_{n+1}, with F₀ = 0, F₁ = 1. A direct check multiplies (1 − x − x²) by the series and confirms all intermediate coefficients cancel.

**(c)** The coefficients of C(x) are the Catalan numbers C_n = (1/(n+1)) C(2n, n). Thus
[x⁶] C(x) = C₆ = (1/7) C(12, 6) = 924 / 7 = **132**.
The functional equation is
C(x) = 1 + x C(x)²,
which follows from the quadratic formula (or by splitting a balanced structure at its first return into an outer pair and two independent Catalan structures). Its coefficients begin 1, 1, 2, 5, 14, 42, 132, …. Trap: the binomial C(2n,n) alone counts all sequences of n steps and n steps; dividing by n + 1 enforces the ballot/never-going-negative condition. For n = 6, C(12,6) = 924, not 132.`,
      },
      {
        question: `Practice — GATE-style 2-mark written question. Let G be the graph on 6 vertices {A, B, C, D, E, F} with edges AB, BC, CD, DE, EA, and AF (a 5-cycle A–B–C–D–E–A with a pendant edge AF attached at A).
(a) Find the degree of every vertex and the number of edges.
(b) Does G have an Euler trail? An Euler circuit?
(c) Is G bipartite?
(d) What is the minimum number of edges to add (keeping the graph simple) so that the resulting graph has an Euler circuit?`,
        answer: `**(a)** The five edges AB, BC, CD, DE, EA form a 5-cycle, and AF is a sixth edge. Degrees: deg(A) = 3 (neighbours B, E, F); deg(F) = 1 (neighbour A); deg(B) = deg(C) = deg(D) = deg(E) = 2. There are **6** edges. Check the handshake lemma: sum of degrees = 3 + 1 + 2 + 2 + 2 + 2 = 12 = 2 · 6. ✓

**(b) Euler trail/circuit.** G is connected (the cycle links A–E, and F is attached to A). The odd-degree vertices are exactly A (degree 3) and F (degree 1): there are exactly **two** odd-degree vertices. Therefore G has an **Euler trail** starting at one of A, F and ending at the other, but **no Euler circuit**, because an Euler circuit requires every vertex to have even degree. (For example, F–A–B–C–D–E–A uses all six edges exactly once, starting at F and ending at A.)

**(c) Bipartite?** No. G contains the 5-cycle A–B–C–D–E–A of odd length. A bipartite graph has no odd cycles: alternating between the two parts around an odd cycle would return to the start part and force the closing edge to join two vertices in the same part. So G is not bipartite. (Equivalently, a proper 2-colouring of the 5-cycle is impossible.)

**(d) Minimum edges to add for an Euler circuit.** An Euler circuit requires connected + all degrees even. Initially only A and F are odd. Adding one new edge toggles the parity of its two endpoints. To fix exactly A and F with one edge, we would have to add the edge AF — but AF is already present, and the graph must stay simple (no parallel edges). So one edge is not enough. Two edges suffice: add A–C and F–C (both are currently missing). Then deg(A) = 4, deg(F) = 2, deg(C) = 4, and B, D, E remain degree 2; all degrees are even and the graph stays connected, so an Euler circuit exists. Minimum = **2** edges.

Trap: A graph with exactly two odd vertices has an Euler trail but not an Euler circuit. If parallel edges were allowed, a single extra edge between A and F would control the parity and give an Euler circuit; the word simple rules that out. Also adding edges never disconnects but adding an edge between the wrong pair can leave odd vertices unresolved.`,
      },
      {
        question: `Practice — GATE-style 2-mark written question.
(a) How many labelled trees are there on 6 vertices?
(b) How many labelled trees on vertices {1, 2, 3, 4, 5, 6} have deg(1) = 2 and deg(2) = 3?
(c) Decode the Prüfer sequence (2, 1, 2) for a tree on {1, 2, 3, 4, 5}. List its edges and degrees.`,
        answer: `**(a) Cayley's formula.** The number of labelled trees on n vertices is n^{n−2}, so for n = 6:
6^{6−2} = 6⁴ = **1296**.

**(b) Degree-constrained trees.** A labelled tree on n vertices corresponds bijectively to a Prüfer sequence of length n − 2 = 4 over {1, …, 6}, and the degree of a vertex equals 1 + the number of times it appears in the sequence. Conditions deg(1) = 2 and deg(2) = 3 mean vertex 1 appears exactly once and vertex 2 appears exactly twice. The fourth (remaining) entry must be one of 3, 4, 5, 6 (it cannot be 1 or 2, or their counts change): 4 choices. For each choice, the multiset of four entries has multiplicities 1 once, 2 twice, and that other label once, so it has
4! / (1! · 2! · 1!) = 24 / 2 = 12
orderings. Total = 4 · 12 = **48** trees.
Trap: 4 alone counts the choice of the extra label but forgets that Prüfer sequences are ordered; 12 alone forgets the 4 choices.

**(c) Prüfer decoding.** The sequence has length 3, so n = 5. Initial degrees = 1 + occurrence counts: deg(1) = 2, deg(2) = 3, deg(3) = deg(4) = deg(5) = 1. Read the sequence from left to right; at each step take the smallest label with current degree 1, join it to the next sequence entry, and decrement both degrees.

1. First entry 2; leaves are 3, 4, 5, so smallest leaf is 3: add edge 3–2. Degrees become deg(2) = 2, deg(3) = 0.
2. Next entry 1; current leaves are 4 and 5, so smallest leaf is 4: add edge 4–1. Degrees become deg(1) = 1, deg(4) = 0.
3. Next entry 2; current leaves are 1 and 5, so smallest leaf is 1: add edge 1–2. Degrees become deg(2) = 1, deg(1) = 0.
4. Sequence exhausted; join the two remaining degree-1 vertices 2 and 5: add edge 2–5.

Edges: **{3–2, 4–1, 1–2, 2–5}**. Degrees: deg(1) = 2, deg(2) = 3, deg(3) = 1, deg(4) = 1, deg(5) = 1. Check: occurrences in (2,1,2) are 1 once and 2 twice, matching deg(1) − 1 = 1 and deg(2) − 1 = 2. The tree is connected with 4 edges on 5 vertices and no cycle, as required.`,
      },
      {
        question: `Practice — GATE-style MCQ (1 mark). Four tasks t₁, t₂, t₃, t₄ must be assigned to distinct workers chosen from {w₁, w₂, w₃, w₄}. Each of t₁, t₂, t₃ can be done by w₁ or w₂, while t₄ can be done by w₃ or w₄. Which statement is correct?

(A) The maximum matching has size 2, because t₄ has only two possible workers.
(B) The maximum matching has size 3; Hall's condition fails on {t₁, t₂, t₃} whose neighbourhood is {w₁, w₂}, and König's theorem gives a minimum vertex cover of size 3.
(C) A perfect matching of size 4 exists because every worker can do at least one task.
(D) The maximum matching has size 3, and every minimum vertex cover must contain all four tasks.`,
        answer: `The correct choice is **(B)**.

Model the situation as a bipartite graph with left side tasks T = {t₁, t₂, t₃, t₄} and right side workers W = {w₁, w₂, w₃, w₄}. Edges: t₁, t₂, t₃ are each joined to w₁ and w₂; t₄ is joined to w₃ and w₄.

**Hall obstruction:** For S = {t₁, t₂, t₃}, the neighbourhood N(S) = {w₁, w₂} has size 2 < |S| = 3. Hall's marriage theorem says a matching that saturates T (here a perfect matching of size 4) exists iff |N(S)| ≥ |S| for every S ⊆ T. So no perfect matching exists, ruling out C.

**Maximum matching size 3:** At most two of {t₁, t₂, t₃} can be matched because they only connect to the two workers w₁, w₂, and t₄ adds at most one more edge. Hence maximum ≤ 2 + 1 = 3. A matching of size 3 is easy to exhibit: t₁–w₁, t₂–w₂, t₄–w₃. So the maximum matching size is exactly 3, ruling out A.

**König's theorem:** In a bipartite graph, the size of a maximum matching equals the size of a minimum vertex cover. Therefore the minimum vertex cover has size 3. An explicit cover is {w₁, w₂, t₄}: w₁ and w₂ cover all edges incident to t₁, t₂, t₃, and t₄ covers the edges from t₄ to w₃, w₄. So D is false (a cover of size 3 does not need all four tasks).

(On the worker side there is a corresponding Hall violation: {w₃, w₄} has neighbourhood {t₄}, of size 1 < 2; Hall can fail on either side.)

Trap: König's equality max matching = min vertex cover holds for bipartite graphs; do not apply it to non-bipartite graphs. Also, maximum matching size 3 does not mean workers w₁, w₂ can cover tasks t₁, t₂, t₃; at most two of those three tasks can be matched.`,
      },
      {
        question: `Practice — GATE-style MCQ (1 mark). Let W₅ be the wheel graph formed by a 5-cycle rim A–B–C–D–E–A plus a hub F adjacent to every rim vertex. Which statement is TRUE?

(A) ω(W₅) = 3 = χ(W₅), so the clique number always determines the chromatic number.
(B) χ(W₅) = 4 and ω(W₅) = 3; Brooks' theorem gives the upper bound χ(W₅) ≤ Δ(W₅) = 5, while the hub forces a fourth colour beyond the rim's three.
(C) χ(W₅) = 3 because the rim uses three colours and the hub can reuse one of them.
(D) χ(W₅) = 5 because the hub has degree 5.`,
        answer: `The correct choice is **(B)**.

**Chromatic number:** The rim is C₅, an odd cycle, so χ(C₅) = 3 (alternating two colours fails when the cycle closes; three suffice). Thus every proper colouring of the rim uses all three colours at least once. The hub F is adjacent to every rim vertex, so F sees all three colours used on the rim and cannot reuse any of them. Therefore χ(W₅) ≥ 3 + 1 = 4. Four colours suffice: rim A, B, C, D, E = 1, 2, 1, 2, 3 and hub F = 4. Hence χ(W₅) = **4**.

**Clique number:** W₅ contains triangles (hub plus each rim edge), so ω ≥ 3. It has no K₄: any 4-clique containing F would need 3 pairwise adjacent rim vertices, but a 5-cycle has no triangle (among any 3 rim vertices some two are non-adjacent); and without F the rim itself has clique size 2. Thus ω(W₅) = **3** < χ(W₅) = 4. This disproves A, and also disproves the general claim χ = ω.

**Why C and D fail:** C ignores that the hub is adjacent to every rim vertex, so it cannot reuse any rim colour. D confuses maximum degree with chromatic number; a high-degree vertex does not automatically need that many colours, and the four-colouring above shows 4 suffice.

**Brooks' theorem:** W₅ is connected, is neither a complete graph nor an odd cycle, and has Δ = 5 (the hub). Brooks says χ ≤ Δ = 5, which is valid but not tight; the structural hub argument is what pins χ down to 4. Also, W₅ is planar and the Four Colour Theorem guarantees χ ≤ 4, so χ = 4 is the worst case for planar graphs.

Trap: ω ≤ χ always, but equality can fail (odd cycles, wheels with odd rims). Greedy colouring uses at most Δ + 1 = 6 here, which is even looser. Do not confuse χ ≤ Δ + 1, Brooks χ ≤ Δ for non-complete non-odd-cycle connected graphs, and the planar bound χ ≤ 4.`,
      },
      {
        question: `Practice — GATE-style 2-mark written question.
(a) A simple planar graph has V = 9 vertices and E = 21 edges. Is this possible? Justify.
(b) A simple triangle-free planar graph has V = 9 vertices. What is the maximum possible number of edges?
(c) A simple graph has V = 7 vertices and E = 16 edges. Is it planar? Justify.
(d) True or false: every simple graph satisfying E ≤ 3V − 6 is planar. Justify.`,
        answer: `**(a) Possible.** For a simple planar graph with V ≥ 3, Euler's formula gives the bound E ≤ 3V − 6. Here 3 · 9 − 6 = 21, so E = 21 exactly meets the bound and does not violate it. The bound is attainable: start with K₄ (4 vertices, 6 edges, all faces triangles) and repeatedly insert a new vertex inside a triangular face, joining it to the three corners of that face. Each step adds 1 vertex and 3 edges while preserving simplicity and planarity. After 5 insertions, V = 4 + 5 = 9 and E = 6 + 3 · 5 = 21. So such a planar graph exists (a triangulation on 9 vertices).

**(b) Maximum edges for triangle-free planar V = 9.** In a triangle-free plane graph every face has boundary length at least 4, so 4F ≤ 2E. With Euler V − E + F = 2, substitute F = 2 − V + E:
4(2 − V + E) ≤ 2E ⇒ 8 − 4V + 4E ≤ 2E ⇒ 2E ≤ 4V − 8 ⇒ E ≤ 2V − 4.
For V = 9, E ≤ 2 · 9 − 4 = **14**. This is attainable by K_{2,7}, which is bipartite, planar, triangle-free, and has 2 · 7 = 14 edges. (The unrefined bound 3V − 6 = 21 would be far too weak; failing to use triangle-freeness is the standard trap.)

**(c) V = 7, E = 16.** The simple planar bound is E ≤ 3V − 6 = 3 · 7 − 6 = 15. Since 16 > 15, the graph **cannot be planar** (contrapositive of the necessary bound). This uses only V and E; no drawing is needed.

**(d) False.** The inequality E ≤ 3V − 6 is necessary for a simple planar graph with V ≥ 3, but not sufficient. Counterexample: subdivide one edge of K₅ by inserting a new degree-2 vertex. It has V = 6, E = 11, and 3V − 6 = 12, so 11 ≤ 12 passes the bound; nevertheless it is nonplanar (it contains a subdivision of K₅, or smoothing the degree-2 vertex would produce a planar drawing of K₅). Another classic passing example is K₃,₃: V = 6, E = 9 ≤ 12, yet it violates the triangle-free bound 2V − 4 = 8 and is nonplanar by Kuratowski's theorem.

Trap: failing a bound proves nonplanarity; passing a bound proves nothing. Check simplicity and V ≥ 3 before using 3V − 6, and use 2V − 4 when the graph is triangle-free (in particular bipartite). Kuratowski's theorem certifies the exact obstruction: a subdivision of K₅ or K₃,₃.`,
      },
      {
        question: `Practice — GATE-style 2-mark written question.
(a) How many undirected Hamiltonian cycles does K₆ have?
(b) How many undirected Hamiltonian cycles does K₃,₃ have?
(c) The Petersen graph is 3-regular, 3-connected, has 10 vertices and independence number α = 4. Does Dirac's theorem guarantee a Hamiltonian cycle in it? Is the Petersen graph Hamiltonian?
(d) A simple graph G on 8 vertices satisfies deg(u) + deg(v) ≥ 8 for every pair of non-adjacent vertices u, v. What does Ore's theorem imply, and is its condition necessary for having a Hamiltonian cycle?`,
        answer: `**(a) Hamiltonian cycles in K₆.** A Hamiltonian cycle is an undirected cycle through all 6 vertices. Fix vertex 1 as the start to remove rotational duplication. The remaining 5 vertices can be ordered in 5! ways, but each undirected cycle is produced twice, once in each direction (clockwise and counter-clockwise). Hence the number is
(6 − 1)! / 2 = 5! / 2 = 120 / 2 = **60**.

**(b) Hamiltonian cycles in K₃,₃.** Every cycle in a bipartite graph alternates between the two parts. Label parts X = {x₁, x₂, x₃} and Y = {y₁, y₂, y₃}. Fix x₁ as the start; a Hamiltonian cycle has the form x₁, y_{σ(1)}, x_{τ(2)}, y_{σ(2)}, x_{τ(3)}, y_{σ(3)}, x₁, where the remaining two X vertices and three Y vertices are permuted. There are 2! ways to order the remaining X side and 3! ways to order the Y side, and divide by 2 for direction:
(2! · 3!) / 2 = 12 / 2 = **6**.
General formula: K_{n,n} has n!(n − 1)! / 2 undirected Hamiltonian cycles. Trap: do not use the K_n formula for bipartite graphs, and do not forget the division by 2 for orientation.

**(c) Petersen graph.** Here n = 10. Dirac's theorem requires every vertex to have degree at least n/2 = 5. The Petersen graph is 3-regular, so δ = 3 < 5; the hypothesis of Dirac's theorem fails, so Dirac does **not** guarantee a Hamiltonian cycle (and its failure proves nothing either way). In fact the **Petersen graph is not Hamiltonian**. It is the standard counterexample showing that being 3-regular, 3-connected, and satisfying the independence bound α ≤ ⌊n/2⌋ (here 4 ≤ 5) is still not enough. The obstruction requires a separate argument (case analysis on how many of the five "spokes" a putative 10-cycle would use). So the answer is: no guarantee from Dirac, and no Hamiltonian cycle exists.

**(d) Ore's theorem.** G is simple, n = 8 ≥ 3, and for every pair of non-adjacent vertices u, v, deg(u) + deg(v) ≥ 8 = n. These are exactly the hypotheses of Ore's theorem (which also implies Dirac's theorem when both degrees are at least n/2). Therefore G **is Hamiltonian**: it contains a Hamiltonian cycle.

The condition is **not necessary**. Example: the cycle C₈ itself is Hamiltonian, but two non-adjacent vertices at distance 2 (for instance vertices 1 and 3) each have degree 2, so their degree sum is 4 < 8; Ore's condition fails even though C₈ is Hamiltonian. Similarly C₅ fails Dirac and Ore but is Hamiltonian.

Trap: sufficient conditions give existence when they apply; failing them never proves non-Hamiltonicity. To show a graph is non-Hamiltonian, use a structural obstruction (degree 0 or 1, cut vertex, bipartite imbalance, toughness violation, or an explicit argument like Petersen).`,
      },
    ],
    cheat: [
      `Implication: p → q ≡ ¬p ∨ q ≡ ¬q → ¬p; the contrapositive is equivalent, but the converse q → p and the inverse ¬p → ¬q are not. Biconditional p ↔ q ≡ (p → q) ∧ (q → p). Precedence: ¬, then ∧, then ∨, then →, then ↔.`,
      `Implication is false only on True → False; a biconditional is true exactly when both sides have the same truth value. A tautology is true on every row, a contradiction false on every row, and a contingency has both true and false rows.`,
      `CNF is an AND of OR-clauses; DNF is an OR of AND-terms. Read DNF from the true rows (negate false variables) and CNF from the false rows (negate true variables). Resolution resolves a variable and its negation; refutation succeeds when the empty clause □ is derived, and a satisfiable clause set can never derive □.`,
      `Quantifiers: ¬∀x P ≡ ∃x ¬P and ¬∃x P ≡ ∀x ¬P; moving ¬ inward swaps ∀ and ∃. ∀x∃y lets the witness y depend on x; ∃y∀x demands one shared witness. Counterexamples on a two-element domain quickly separate the two orders.`,
      `Proof toolkit: direct (assume P, derive Q), contrapositive (assume ¬Q, derive ¬P), contradiction (assume P and ¬Q, derive a contradiction), induction (base case plus step from n to n + 1), strong induction (use all smaller cases), and counterexample (disprove a universal claim). Proving the converse proves the wrong direction.`,
      `Sets: A ⊆ B iff A ∩ B = A iff A ∪ B = B; complement reverses inclusions; De Morgan (A ∪ B)^c = A^c ∩ B^c and (A ∩ B)^c = A^c ∪ B^c; |A ∪ B| = |A| + |B| − |A ∩ B|; |P(A)| = 2^|A|; |A × B| = |A| · |B|.`,
      `Cardinality: |A| = |B| iff a bijection exists. A set is countable if finite or in bijection with ℕ; ℕ, ℤ, ℚ, finite binary strings, finite subsets of ℕ, algebraic numbers, and finite programs are countable. ℝ, non-degenerate intervals, irrationals, P(ℕ), infinite binary sequences, and all functions ℕ → ℕ are uncountable (Cantor diagonalisation).`,
      `Relations: reflexive (aRa for all a), symmetric (aRb ⇒ bRa), antisymmetric (aRb and bRa ⇒ a = b), transitive (aRb and bRc ⇒ aRc). Equivalence = reflexive + symmetric + transitive, and its equivalence classes partition the set. Partial order = reflexive + antisymmetric + transitive; a total order also makes every pair comparable.`,
      `Closures: reflexive closure adds (a, a); symmetric closure adds every reverse pair; transitive closure adds (a, c) whenever a directed path from a to c exists. A relation on an n-element set is one of 2^{n²} subsets of A × A. Maximal means no larger element above it; maximum means greater than or equal to every element — a maximum is unique, maximal elements need not be.`,
      `Lattices: every pair has a unique meet (greatest lower bound) and join (least upper bound). Boolean algebra = complemented distributive lattice with 0 and 1. For divisibility on D_n, meet = gcd, join = lcm, and D_n is Boolean iff n is squarefree; complements are d ↦ n/d. For subsets, meet = ∩, join = ∪, complement = A^c.`,
      `Functions: f : A → B assigns exactly one output to every input. Injective = distinct inputs have distinct outputs; surjective = every codomain element is hit; bijective = both (invertible). Counts: |B|^{|A|} total functions, P(|B|, |A|) injections, |B|! · S(|A|, |B|) surjections. Composition is associative; g ∘ f injective ⇒ f injective; g ∘ f surjective ⇒ g surjective; (g ∘ f)⁻¹ = f⁻¹ ∘ g⁻¹ for bijections.`,
      `Groups: a monoid is closed and associative with an identity; a group also has inverses. In a group (ab)⁻¹ = b⁻¹a⁻¹, cancellation holds, and Lagrange's theorem makes the order of every element and every subgroup divide |G|. Cyclic means generated by one element, whose order equals |G|. The nonzero residues modulo a prime p form a cyclic group of order p − 1; ℤ₈ under multiplication is only a monoid since 2 has no inverse; V₄ has all non-identity elements of order 2.`,
      `Counting: n! permutations of n distinct objects; C(n, r) = n! / (r!(n − r)!) unordered choices; P(n, r) = n! / (n − r)! ordered choices of r distinct objects; n^r ordered r-tuples with repetition; C(n + r − 1, r) unordered selections with repetition. Circular arrangements of n distinct people up to rotation: (n − 1)!. Repeated symbols: divide n! by the factorial of each multiplicity.`,
      `Stars and bars: x₁ + ⋯ + x_n = r with x_i ≥ 0 has C(r + n − 1, n − 1) solutions; with x_i ≥ 1 it has C(r − 1, n − 1) solutions; upper bounds are handled by inclusion–exclusion on variables exceeding the bound. Pigeonhole: N objects in k boxes force some box to contain at least ⌈N/k⌉; to force m in one box the minimum is k(m − 1) + 1. If N > k(m − 1), some box has at least m.`,
      `Inclusion–exclusion: |A₁ ∪ ⋯ ∪ A_n| = Σ|A_i| − Σ|A_i ∩ A_j| + Σ|A_i ∩ A_j ∩ A_k| − ⋯. Derangements: D_n = n! Σ_{k=0}^n (−1)^k / k!, giving D₀ = 1, D₁ = 0, D₂ = 1, D₃ = 2, D₄ = 9, D₅ = 44. Stirling numbers of the second kind: S(n, k) = k·S(n − 1, k) + S(n − 1, k − 1), S(0, 0) = 1; Bell numbers B_n = Σ_k S(n, k) (1, 1, 2, 5, 15, 52, …); surjections onto a k-element set = k! · S(n, k).`,
      `Linear homogeneous recurrences: write a_n = c₁a_{n−1} + ⋯ + c_k a_{n−k} and form the characteristic polynomial r^k − c₁r^{k−1} − ⋯ − c_k = 0. Distinct roots r_i give Σ A_i r_i^n; a root r of multiplicity m contributes (A₀ + A₁n + ⋯ + A_{m−1}n^{m−1})r^n. For a forcing term, use the usual trial form unless its base is already a root; then multiply by n^s, where s is the root multiplicity. Initial conditions determine the constants.`,
      `Generating functions: A(x) = Σ a_n x^n encodes the whole sequence; [xⁿ] 1/(1 − x) = 1, [xⁿ] 1/(1 − x)² = n + 1, [xⁿ] 1/(1 − ax) = aⁿ, [xⁿ] 1/(1 − x − x²) = F_{n+1}, and [xⁿ] 1/(1 − cx)^m = C(n + m − 1, m − 1) cⁿ. Products give convolution: [xⁿ] A(x)B(x) = Σ a_k b_{n−k}. Catalan numbers satisfy C(x) = 1 + x C(x)² and C_n = C(2n, n)/(n + 1) = 1, 1, 2, 5, 14, 42, 132, …`,
      `Graphs: handshake lemma Σ deg(v) = 2|E|, so the number of odd-degree vertices is even; a simple graph on V vertices has at most C(V, 2) edges. A tree on n vertices is connected and acyclic, has n − 1 edges, a unique path between any two vertices, and every edge is a bridge; a forest with c components on n vertices has n − c edges. Cayley: n^{n−2} labelled trees on n vertices. Prüfer sequences have length n − 2, deg(v) = 1 + occurrences of v, and decode by repeatedly joining the smallest current leaf to the next entry.`,
      `Euler and bipartite: an Euler circuit exists iff every vertex with nonzero degree lies in one connected component and all degrees are even; an Euler trail iff connected on edges and exactly 0 or 2 vertices have odd degree. A graph is bipartite iff it has no odd cycle iff it is 2-colourable; bipartite with at least one edge has χ = 2, while an edgeless nonempty graph has χ = 1.`,
      `Matching, Hall, König: a matching is a set of edges with no shared endpoints; a maximum matching has largest size. In a bipartite graph with sides L and R, a matching saturating L exists iff Hall's condition holds: |N(S)| ≥ |S| for every S ⊆ L; a perfect matching requires both sides equal and Hall for one side (then both). König (bipartite only): size of maximum matching = size of minimum vertex cover. Number of matchings in path P_n: M(n) = M(n − 1) + M(n − 2) with M(0) = M(1) = 1, so P₈ has 34.`,
      `Colouring: a proper colouring gives adjacent vertices different colours; χ(G) is the minimum number of colours, ω(G) the largest clique. Always ω ≤ χ; greedy uses at most Δ + 1 colours. Brooks: a connected graph that is neither complete nor an odd cycle has χ ≤ Δ. χ(C_n) = 2 for even n and 3 for odd n; planar graphs need at most 4 colours (tight at K₄ and W₅). Chromatic polynomial: a tree with n vertices has P(T, k) = k(k − 1)^{n−1}; a cycle has P(C_n, k) = (k − 1)ⁿ + (−1)ⁿ(k − 1).`,
      `Planarity: for a connected plane graph V − E + F = 2; in general V − E + F = 1 + c. A simple planar graph with V ≥ 3 has E ≤ 3V − 6; if also triangle-free (in particular bipartite), E ≤ 2V − 4. Hence every simple planar graph has a vertex of degree at most 5 (at most 3 if triangle-free). Both bounds are necessary, not sufficient: passing them does not prove planarity (subdivided K₅ has V = 6, E = 11 ≤ 12 yet is nonplanar). Kuratowski: planar iff no subgraph is a subdivision of K₅ or K₃,₃; Wagner: planar iff K₅ or K₃,₃ is not a minor. The sum of all face boundary lengths is 2E.`,
      `Hamiltonian: a Hamiltonian cycle visits every vertex exactly once and returns; a Hamiltonian path visits every vertex once. Necessary conditions: connected, every vertex degree ≥ 2, no cut vertex, α(G) ≤ ⌊n/2⌋, and bipartite parts equal for a cycle (difference ≤ 1 for a path). Sufficient but not necessary: Dirac (δ ≥ n/2) and Ore (deg(u) + deg(v) ≥ n for every non-adjacent pair u, v). Counting: K_n has (n − 1)! / 2 undirected Hamiltonian cycles; K_{n,n} has n!(n − 1)! / 2. Euler and Hamiltonian are independent: K₃,₃ and the triangular prism are Hamiltonian but have no Euler trail (all degrees odd); the bowtie has an Euler circuit but no Hamiltonian cycle (cut vertex).`,
    ],
    recap: `Discrete mathematics gives you a compact set of languages for reasoning about separate objects, and the deepest lesson is how often the same idea returns in a new costume. Logic turns sentences into truth values and rules of inference; its two great simplifications are normal forms, which turn any formula into structured clauses, and the implication-contrapositive bridge, which lets you choose the easier direction of a proof. Quantifiers add the crucial distinction between a witness that may depend on the input and one witness shared by all inputs. Sets, relations, functions, and cardinality then supply the vocabulary for structure: equivalence relations partition, partial orders rank, lattices combine, and bijections measure size even when counting is impossible.

Counting is where structure pays off. Before computing anything, fix whether order matters and whether repetition is allowed; then choose among permutations, combinations, stars and bars, inclusion–exclusion, or a recurrence. Partitions and derangements are inclusion–exclusion with a story, Stirling and Bell numbers count unlabelled blocks, and generating functions compress an entire sequence into one polynomial whose products perform convolutions. Linear recurrences are solved by characteristic roots, with resonance explaining why a forcing term matching a root needs an extra power of n; Catalan numbers recur as the grammar of balanced objects.

Graphs tie these ideas together. Degree counting and parity give Euler trails; trees minimise connectivity; Prüfer sequences turn labelled trees into plain words; Hall's condition and König's theorem convert matching problems into neighbourhood inequalities; colouring connects clique number, greedy order, and Brooks' theorem; Euler's formula and Kuratowski's theorem decide planarity; and Hamiltonian cycles show that local degree conditions can be sufficient (Dirac, Ore) without being necessary. Across every topic the same discipline works: write the definition precisely, test a tiny example or a two-element counterexample, split into disjoint exhaustive cases, and keep necessary, sufficient, and equivalent conditions clearly separated.`,
    code: {
      title: "Enumeration checks for logic, counting, recurrences and graphs",
      language: "python",
      code: `from fractions import Fraction
from itertools import product
from math import comb, factorial

# 1. Implication: expansion and contrapositive agree, converse does not.
def implies(p, q):
    return (not p) or q

rows = [(p, q) for p in (False, True) for q in (False, True)]
assert all(implies(not p, not q) == (p or not q) == implies(q, p) for p, q in rows)
assert any(implies(not p, not q) != implies(p, q) for p, q in rows)
print("1 implication: (not p)->(not q) == p or not q == q->p; converse differs")

# 2. Quantifiers over a finite domain: order changes the meaning.
D = range(4)
R = lambda x, y: (x + y) % 2 == 0
forall_exists = all(any(R(x, y) for y in D) for x in D)
exists_forall = any(all(R(x, y) for x in D) for y in D)
assert forall_exists and not exists_forall
print("2 quantifiers: forall x exists y is True; exists y forall x is False")

# 3. Transitive closure of a small relation, and mod-3 equivalence classes.
A = [1, 2, 3, 4]
reach = {(1, 2), (2, 1), (2, 3), (3, 4)}
while True:
    extra = {(a, d) for (a, b) in reach for (c, d) in reach if b == c}
    if extra <= reach:
        break
    reach |= extra
assert len(reach) == 9 and (1, 4) in reach and (3, 1) not in reach and (4, 4) not in reach
classes = {}
for x in range(9):
    classes.setdefault(x % 3, []).append(x)
assert len(classes) == 3 and classes[1] == [1, 4, 7]
print(f"3 relations: transitive closure has {len(reach)} pairs; mod 3 gives {len(classes)} classes")

# 4. Functions counted by brute force and inclusion-exclusion.
total = sum(1 for f in product(range(3), repeat=5))
onto = sum(1 for f in product(range(3), repeat=5) if len(set(f)) == 3)
assert total == 3**5 == 243
assert onto == 3**5 - 3 * 2**5 + 3 == 150
assert onto == factorial(3) * 25  # 3! * S(5, 3)
assert sum(1 for f in product(range(4), repeat=4) if len(set(f)) == 4) == 24
print(f"4 functions: 5->3 total={total}, onto={onto}; bijections 4->4={factorial(4)}")

# 5. Stirling numbers, Bell numbers, and derangements by dynamic programming.
def stirling(nmax):
    S = [[0] * (nmax + 1) for _ in range(nmax + 1)]
    S[0][0] = 1
    for n in range(1, nmax + 1):
        for k in range(1, n + 1):
            S[n][k] = k * S[n - 1][k] + S[n - 1][k - 1]
    return S

S = stirling(6)
bell4 = sum(S[4][k] for k in range(1, 5))
D = [1, 0]
for n in range(2, 7):
    D.append((n - 1) * (D[-1] + D[-2]))
assert S[5][3] == 25 and bell4 == 15 and sum(S[6][k] for k in range(1, 7)) == 203
assert D[4] == 9 and D[5] == 44
print(f"5 partitions: S(5,3)={S[5][3]}, Bell(4)={bell4}, derangements D4={D[4]}, D5={D[5]}")

# 6. Recurrences: homogeneous solution and a resonant particular solution.
a = [2, 5]
for n in range(2, 9):
    a.append(5 * a[n - 1] - 6 * a[n - 2])
assert all(a[n] == 2**n + 3**n for n in range(9))
for n in range(2, 9):
    part = Fraction(3, 2) * n * n * 2**n
    prev1 = Fraction(3, 2) * (n - 1) * (n - 1) * 2 ** (n - 1)
    prev2 = Fraction(3, 2) * (n - 2) * (n - 2) * 2 ** (n - 2)
    assert part - 4 * prev1 + 4 * prev2 == 3 * 2**n
print("6 recurrences: a_n = 2^n + 3^n; particular (3/2)n^2 2^n solves the resonant case")

# 7. Generating functions: power series coefficients and Catalan numbers.
def mul_series(p, q, nmax):
    out = [0] * (nmax + 1)
    for i, x in enumerate(p):
        for j, y in enumerate(q):
            if i + j <= nmax:
                out[i + j] += x * y
    return out

# (1 + x) / (1 - 3x) has coefficients 3^n + 3^(n-1)
geom = [3**n for n in range(6)]
assert mul_series([1, 1], geom, 5)[4] == 108
# 1 / (1 - x - x^2) = 1, 1, 2, 3, 5, 8, ... (F_{n+1})
fibgf = [1, 1, 2, 3, 5, 8, 13]
prodcheck = mul_series([1, -1, -1], fibgf, 5)
assert prodcheck[:6] == [1, 0, 0, 0, 0, 0]
catalan = [comb(2 * n, n) // (n + 1) for n in range(7)]
assert catalan == [1, 1, 2, 5, 14, 42, 132]
c2 = mul_series(catalan[:6], catalan[:6], 4)
assert [1] + c2[:4] == catalan[:5]
print(f"7 generating functions: [x^4](1+x)/(1-3x)=108; [x^5]FibGF={fibgf[5]}; C6={catalan[6]}")

# 8. Graph invariants: handshake, matchings of P8, coloring, Prüfer, Hall.
prism_edges = [(0, 1), (1, 2), (2, 0), (3, 4), (4, 5), (5, 3), (0, 3), (1, 4), (2, 5)]
deg = [0] * 6
for u, v in prism_edges:
    deg[u] += 1
    deg[v] += 1
assert deg == [3] * 6 and sum(deg) == 2 * len(prism_edges)

matching_counts = [1, 1]  # M(0), M(1) for paths
for n in range(2, 9):
    matching_counts.append(matching_counts[-1] + matching_counts[-2])
assert matching_counts[8] == 34 and matching_counts[3] == 3

def chromatic(n, edges):
    adj = [set() for _ in range(n)]
    for u, v in edges:
        adj[u].add(v)
        adj[v].add(u)
    def colorable(k):
        colors = [-1] * n
        def go(v):
            if v == n:
                return True
            for c in range(k):
                if all(colors[u] != c for u in adj[v]):
                    colors[v] = c
                    if go(v + 1):
                        return True
                    colors[v] = -1
            return False
        return go(0)
    return next(k for k in range(1, n + 1) if colorable(k))

c5 = [(i, (i + 1) % 5) for i in range(5)]
assert chromatic(5, c5) == 3 and chromatic(6, prism_edges) == 3

def prufer_decode(seq, n):
    deg = [1] * (n + 1)
    for x in seq:
        deg[x] += 1
    edges = set()
    for x in seq:
        leaf = min(v for v in range(1, n + 1) if deg[v] == 1)
        edges.add(tuple(sorted((leaf, x))))
        deg[leaf] -= 1
        deg[x] -= 1
    left = [v for v in range(1, n + 1) if deg[v] == 1]
    edges.add(tuple(sorted(left)))
    return edges

assert prufer_decode([2, 1, 2], 5) == {(1, 2), (1, 4), (2, 3), (2, 5)}
trees_deg = sum(
    1
    for seq in product(range(1, 7), repeat=4)
    if seq.count(1) == 1 and seq.count(2) == 2
)
assert trees_deg == 48 and 6 ** 4 == 1296
print(f"8 graphs: P8 matchings={matching_counts[8]}; chi(C5)={chromatic(5, c5)}; "
      f"chi(prism)={chromatic(6, prism_edges)}; constrained trees={trees_deg}")

# 9. Bipartite maximum matching by augmenting paths, then Hall witness.
def max_matching(left_size, right_size, edges):
    adj = [[] for _ in range(left_size)]
    for u, v in edges:
        adj[u].append(v)
    match_r = [-1] * right_size
    def augment(u, seen):
        for v in adj[u]:
            if v in seen:
                continue
            seen.add(v)
            if match_r[v] == -1 or augment(match_r[v], seen):
                match_r[v] = u
                return True
        return False
    size = 0
    for u in range(left_size):
        if augment(u, set()):
            size += 1
    return size

tasks = range(4)
edges = [(0, 0), (0, 1), (1, 0), (1, 1), (2, 0), (2, 1), (3, 2), (3, 3)]
assert max_matching(4, 4, edges) == 3
assert len({v for u, v in edges if u in {0, 1, 2}}) == 2 < 3
print("9 matching: maximum matching = 3, and tasks {t1,t2,t3} have only two neighbors")
print("All assertions passed.")
`,
      explanation: `This script turns the chapter's formulas into executable checks. It enumerates truth tables to confirm implication equivalences, tests quantifier order on a tiny domain, computes a transitive closure and congruence classes, brute-forces function counts, builds Stirling, Bell and derangement numbers, verifies a recurrence and its resonant particular solution, checks generating-function coefficients and Catalan numbers, counts matchings of P₈ by dynamic programming, computes chromatic numbers of C₅ and the triangular prism, decodes a Prüfer sequence, and finds a Hall obstruction with an augmenting-path matching. Run it after reading the chapter: a failed assertion usually points to the exact off-by-one, quantifier swap, or root-multiplicity mistake you want to catch before the exam.`,
    },
    diagram: {
      title: "Choosing a discrete model",
      caption: "Read what the question asks for first; then follow the branch to the right tool.",
      mermaid: `flowchart TD
S[Read the statement or structure] --> Q{What is being asked?}
Q --> L[Logic and proofs]
Q --> C[Counting]
Q --> A[Algebraic structures]
Q --> G[Graphs and networks]
L --> L1[Translate connectives and quantifiers]
L1 --> L2[Truth table, resolution or counterexample]
C --> C1{Order and repetition matter?}
C1 --> C2[Permutations and combinations]
C1 --> C3[Stars and bars and pigeonhole]
C1 --> C4[Inclusion-exclusion, Stirling and Catalan]
C4 --> C5[Recurrence and generating function]
A --> A1[Relations, closures and equivalence classes]
A1 --> A2[Posets, lattices and Boolean algebras]
A --> A3[Functions, cardinality and groups]
G --> G1[Euler and bipartite tests]
G1 --> G2[Trees, matching and Hall]
G --> G3[Colouring and planarity]
G3 --> G4[Hamiltonian cycles and Ore]`,
    },
  },
  "gate-cs-engineering-mathematics-linear-algebra-matrices-systems-rank-eigenvalues-lu": {
    intro: `Linear algebra is the study of the simplest possible functions: those that take an input vector, scale and combine its coordinates, and return another vector. A matrix is nothing more than the table of numbers that records such a rule. Doubling (2, 3) to (4, 6), rotating a map, projecting a shadow, or solving three equations in three unknowns are all the same story told at different sizes.

The subject becomes powerful because one object carries three meanings at once. A matrix is a **table of numbers** you can add, multiply and invert; a **linear transformation** that moves space while keeping grid lines parallel and evenly spaced; and a **system of equations**, because each row of $Ax = b$ is one equation. GATE CSE tests all three readings, and most mistakes come from using the wrong one: computing a determinant when the question asked for rank, or counting pivots when it asked about solutions.

This chapter builds the ideas in the order they depend on each other. First come vectors, span, independence and dimension, the vocabulary for "how many directions". Then matrices as maps and as tables, with the row reduction that solves systems and exposes rank. Determinants measure whether a transformation preserves or destroys area, and eigenvalues find the special directions that are merely stretched. From there we cover the computational tools GATE names explicitly: LU decomposition, projections and least squares, conditioning and iterative methods, power iteration and Markov chains, and the singular value decomposition that generalises eigenvalues to every matrix. Every idea is illustrated by an interactive lab you can manipulate, and every section ends with something to try yourself.`,
    prereq: `This chapter assumes only school algebra plus a willingness to read notation carefully. Every specialised tool is either recalled below or built from scratch later. Treat this bridge as a five-minute diagnostic: if a row feels unfamiliar, the repair is written next to it.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Solving two equations | Eliminate one variable and find the other | Multiply one equation and subtract; or substitute from $x = (e - by)/a$ |
| Signed numbers and fractions | Add, multiply and simplify $-\\tfrac{2}{3}$, $\\tfrac{1}{2} - \\tfrac{1}{3}$ | Common denominator: $\\tfrac{3-2}{6} = \\tfrac{1}{6}$; keep one minus sign in front |
| Summation notation | Read $\\sum_{k=1}^{n} c_k x_k$ as $c_1x_1 + \\dots + c_nx_n$ | Expand the first and last terms; the index is a dummy name |
| Coordinates in the plane | Plot $(x, y)$, recognise $y = mx + c$ as a line | Horizontal axis first, vertical second; slope = rise over run |
| Polynomials and roots | Solve $x^2 - 5x + 6 = 0$ by factoring or the quadratic formula | $(x-2)(x-3)$; or $x = \\frac{5 \\pm \\sqrt{25-24}}{2}$ |
| Complex numbers | Know $i^2 = -1$ and add/multiply $a + bi$ | $(1+2i)(1-2i) = 1 + 4 = 5$ |
| Function notation | Read $T(v)$ as "the output of $T$ on input $v$" | A function is a rule: one output per input |
| Logical quantifiers | Distinguish "for all" from "there exists" | A single counterexample kills a "for all" claim |

A quick warm-up that uses the same objects as the chapter: two lines, two unknowns. Move the coefficients and watch when the lines meet once, never, or everywhere.

\`\`\`widget
{"kind":"system"}
\`\`\`

**Try it.** Set both equations to $x + y = 2$ and $x + y = 4$: the lines are parallel and the system has no solution. Change the right side of the second equation to 2 and the two lines coincide, so every point on the line solves both.`,
    foundations: `Throughout, scalars are real numbers unless stated otherwise, and a vector in $\\mathbb{R}^n$ is a column of $n$ numbers. Matrices are written $A = (a_{ij})$, where $a_{ij}$ is the entry in row $i$ and column $j$; the size is $m \\times n$.

- **Vector operations.** $(u_1, \\dots, u_n) + (v_1, \\dots, v_n) = (u_1 + v_1, \\dots, u_n + v_n)$ and $c\\,(v_1, \\dots, v_n) = (cv_1, \\dots, cv_n)$. The **dot product** is $u \\cdot v = \\sum_i u_i v_i$, and the Euclidean norm is $\\lVert v \\rVert = \\sqrt{v \\cdot v}$.
- **Matrix–vector product.** $(Ax)_i = \\sum_{j=1}^{n} a_{ij}x_j$: row $i$ of $A$ dotted with $x$. Equivalently, $Ax$ is the linear combination of the columns of $A$ with weights $x_1, \\dots, x_n$.
- **Matrix product.** $(AB)_{ij} = \\sum_{k} a_{ik}b_{kj}$. The product is defined only when the number of columns of $A$ equals the number of rows of $B$, and $AB$ usually differs from $BA$.
- **Transpose and inverse.** $(A^{T})_{ij} = a_{ji}$, $(AB)^{T} = B^{T}A^{T}$. $A$ is **invertible** when some $A^{-1}$ satisfies $AA^{-1} = A^{-1}A = I$; then $(AB)^{-1} = B^{-1}A^{-1}$.
- **Special matrices.** $I_n$ (identity), $0$ (zero), diagonal (only $a_{ii}$ can be nonzero), upper/lower triangular (zeros below/above the diagonal), symmetric ($A^{T} = A$).
- **Systems and elimination.** $Ax = b$ is solved by row operations on the **augmented matrix** $[A \\mid b]$. Pivots are leading nonzero entries of the echelon form; **rank** is the number of pivots; the **null space** is $\\{x : Ax = 0\\}$.
- **Determinant.** For $2 \\times 2$, $\\det\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} = ad - bc$. It is zero exactly when the columns are dependent, and $\\det(AB) = \\det A \\det B$.
- **Eigenvalues.** $\\lambda$ is an eigenvalue of a square $A$ when $Av = \\lambda v$ for some nonzero $v$. Equivalently $\\det(A - \\lambda I) = 0$, the **characteristic equation**.
- **Complex numbers.** $\\mathbb{C}$ extends $\\mathbb{R}$ with $i^2 = -1$; a real matrix may still have complex eigenvalues, but they occur in conjugate pairs.

Two conventions worth fixing now: a *solution* of $Ax = b$ is a vector $x$, while the *set* of solutions is written $x_p + \\text{null}(A)$ (one particular solution plus every null vector). And "rank" always means the dimension of the column space, which equals the number of pivots and the dimension of the row space.`,
    concepts: [
      {
        title: "Vectors, linear combinations and span",
        body: `A vector is a list of numbers, but the useful picture is an arrow from the origin. Adding two arrows puts them tip to tail; multiplying by a scalar stretches or flips the arrow. The set of everything you can build from a few arrows by adding and scaling them is their **span**.

### Linear combinations

A **linear combination** of $v_1, \\dots, v_k$ is any sum $c_1v_1 + \\dots + c_kv_k$. In $\\mathbb{R}^2$, a single nonzero vector spans a line, two non-parallel vectors span the whole plane, and three vectors can never span more than the plane because there are only two coordinates to fill.

The equation $Ax = b$ is a span question in disguise: $Ax = x_1(\\text{column 1 of } A) + \\dots + x_n(\\text{column } n)$. So $Ax = b$ is solvable exactly when $b$ lies in the span of the columns of $A$. This is the **column picture**, and it explains consistency without any algebra: if $b$ sticks out of the plane spanned by the columns, no weights can reach it.

### Checking a span in practice

To decide whether $b$ is in the span of the columns, form $[A \\mid b]$ and reduce. A pivot in the last column means $b$ is not reachable; no pivot there means it is. In $\\mathbb{R}^3$, three vectors span everything exactly when the matrix formed from them has rank 3.

### Why span matters

Span is the first half of "how many directions do I need". The second half is independence: a spanning set may contain redundant vectors. Removing the redundancies leaves a basis, and the size of a basis is the dimension. GATE questions often give a few vectors and ask for the dimension of their span, which is exactly the rank of the matrix whose columns they are.

> **Common trap.** "The vectors are in $\\mathbb{R}^3$, so they span $\\mathbb{R}^3$" is false by itself. Three vectors in $\\mathbb{R}^3$ span only if they are independent; $(1,0,0), (2,0,0), (3,0,0)$ span just the x-axis.

**Quick self-check.** Do $(1,1,0)$ and $(0,1,1)$ and $(1,2,1)$ span $\\mathbb{R}^3$? Form the matrix with these as columns; the third column is the sum of the first two, so the rank is 2, not 3, and they span only a plane.`,
      },
      {
        title: "Linear independence, basis and dimension",
        body: `Vectors are **linearly independent** when no nontrivial combination of them is zero: $c_1v_1 + \\dots + c_kv_k = 0$ forces every $c_i = 0$. Equivalently, none of them is a combination of the others: each vector carries a direction the rest cannot produce.

### Testing independence

Put the vectors as columns of $A$ and solve $Ax = 0$ by elimination.

- A pivot in every column (rank = number of vectors) means independence: the only solution is $x = 0$.
- A free column means dependence: choose a nonzero value for the free variable and solve for the rest.

For square $n \\times n$ matrices this is the same as $\\det A \\neq 0$. In $\\mathbb{R}^n$, more than $n$ vectors are automatically dependent; fewer than $n$ are automatically not spanning. The useful mental rule: **at most one vector per independent direction**.

### Basis and dimension

A **basis** of a vector space (or subspace) is an independent spanning set. Every vector has exactly one representation in a basis, which is why bases are the coordinate systems of linear algebra. The **dimension** is the number of vectors in any basis; the count does not depend on which basis you choose (the exchange argument swaps one vector at a time without changing the size).

Standard bases: $e_1, \\dots, e_n$ for $\\mathbb{R}^n$; the $n \\times n$ matrices have dimension $n^2$; polynomials of degree at most $d$ have dimension $d + 1$ with basis $1, x, \\dots, x^d$.

### Subspaces

A **subspace** is a subset closed under addition and scalar multiplication, and it must contain the zero vector. Spans, null spaces, column spaces and eigenspaces are subspaces. To prove a subset $W$ is a subspace: show $0 \\in W$, then show $u, v \\in W \\Rightarrow u + v \\in W$ and $cu \\in W$. The union of two subspaces is usually not a subspace (the sum of two vectors from different lines leaves both); the intersection always is.

> **Exam habit.** "Find a basis of the subspace" almost always means: write the constraints, solve them to get free variables, and read off the vectors that arise when each free variable is set to 1 and the others 0. The number of free variables is the dimension.

**Quick self-check.** In $\\mathbb{R}^3$, is $W = \\{(x, y, z) : x + y + z = 0\\}$ a subspace? Yes: it is the null space of the $1 \\times 3$ matrix $(1,1,1)$, nonempty (contains 0), and closed under addition and scaling. A basis is $(1,-1,0)$ and $(1,0,-1)$, so $\\dim W = 2$.`,
      },
      {
        title: "Matrices as linear maps and matrix multiplication",
        body: `A matrix is best read as a function on vectors. The $2 \\times 2$ matrix $A = \\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}$ sends $v = (x, y)$ to $Av = (ax + by,\\ cx + dy)$. It is **linear**: $A(u + v) = Au + Av$ and $A(cv) = cAv$, so it keeps the origin fixed, keeps lines straight, and keeps parallel lines parallel. Every linear map from $\\mathbb{R}^n$ to $\\mathbb{R}^m$ is multiplication by some matrix, and the columns of that matrix are the images of the standard basis vectors.

Geometrically the unit square is sent to the parallelogram whose sides are the two columns. A rotation spins it, a shear slants it, a reflection flips it, and a projection flattens it onto a line.

\`\`\`widget
{"kind":"matrix"}
\`\`\`

**Try it.** Choose "Project" and watch the square collapse to a segment: that is rank 1, determinant 0. Then choose "Rotate 90°": the square keeps its area (determinant 1) but no direction survives unchanged except through a half-turn.

### Composition is matrix multiplication

If $B$ acts first and then $A$, the combined map is $A(Bx) = (AB)x$. So $AB$ means "do $B$, then $A$", and multiplication is defined by composition. Since order matters for actions in the plane, $AB$ usually differs from $BA$: a rotation then a shear is not the same as a shear then a rotation.

Special maps worth naming: the identity $I$ does nothing, the zero matrix sends everything to the origin, a diagonal matrix scales each axis separately, and a rotation matrix has the form $\\begin{pmatrix} \\cos\\theta & -\\sin\\theta \\\\ \\sin\\theta & \\cos\\theta \\end{pmatrix}$.

> **Common trap.** $AB = 0$ does not imply $A = 0$ or $B = 0$. Take $A$ projecting onto the x-axis and $B$ projecting onto the y-axis: $AB = 0$ even though both are nonzero. Also $AB = AC$ does not let you cancel $A$ unless $A$ is invertible.

**Quick self-check.** For $A = \\begin{pmatrix} 1 & 1 \\\\ 0 & 1 \\end{pmatrix}$ (shear) and $B = \\begin{pmatrix} 0 & -1 \\\\ 1 & 0 \\end{pmatrix}$ (quarter turn), compute $AB$ and $BA$ and notice they differ; then check $(AB)^{T} = B^{T}A^{T}$.`,
      },
      {
        title: "Matrix algebra: transpose, inverse and special matrices",
        body: `Matrices form a ring-like algebra of their own. Addition is entrywise and commutative; multiplication is associative and distributive but **not** commutative. The transpose turns rows into columns and reverses products: $(AB)^{T} = B^{T}A^{T}$.

### The inverse, carefully

$A$ is invertible when there is a matrix $A^{-1}$ with $AA^{-1} = A^{-1}A = I$. For a $2 \\times 2$ matrix,
$A^{-1} = \\frac{1}{ad - bc}\\begin{pmatrix} d & -b \\\\ -c & a \\end{pmatrix}$,
which exists exactly when $\\det A = ad - bc \\neq 0$. For larger matrices, invert using $[A \\mid I] \\to [I \\mid A^{-1}]$ by row operations, or via adjugate: $A^{-1} = \\operatorname{adj}(A)/\\det A$.

Useful identities: $(A^{-1})^{-1} = A$, $(AB)^{-1} = B^{-1}A^{-1}$, $(A^{T})^{-1} = (A^{-1})^{T}$, and $\\det(A^{-1}) = 1/\\det A$. A square matrix that is not invertible is called **singular**.

### Elementary matrices

Each row operation equals multiplication on the left by an elementary matrix. Swapping rows is a permutation matrix; adding a multiple of one row to another is a unit triangular matrix. This is why elimination can be written as $E_k \\cdots E_1 A = U$, and it is exactly where LU comes from: the product of the inverses of those elementary matrices is $L$.

### Special classes

- **Symmetric:** $A^{T} = A$. Real symmetric matrices have real eigenvalues and orthogonal eigenvectors.
- **Orthogonal:** $Q^{T}Q = I$, so $Q^{-1} = Q^{T}$. These are rotations and reflections; they preserve lengths and angles, and $|\\det Q| = 1$.
- **Idempotent:** $A^2 = A$ (projections).
- **Nilpotent:** $A^k = 0$ for some $k$ (strictly triangular matrices, for example).
- **Positive definite:** $x^{T}Ax > 0$ for every $x \\neq 0$; equivalently all eigenvalues are positive.

> **Common trap.** $(A + B)^{-1} \\neq A^{-1} + B^{-1}$ in general, and $(AB)^{T} \\neq A^{T}B^{T}$ unless $A$ and $B$ happen to commute. Also $\\det(A + B) \\neq \\det A + \\det B$.

**Quick self-check.** Invert $\\begin{pmatrix} 2 & 1 \\\\ 1 & 1 \\end{pmatrix}$. The determinant is 1, so the inverse is $\\begin{pmatrix} 1 & -1 \\\\ -1 & 2 \\end{pmatrix}$; multiply them to confirm the identity.`,
      },
      {
        title: "Gaussian elimination and reduced row echelon form",
        body: `Gaussian elimination is the workhorse: it solves systems, computes rank, finds inverses, evaluates determinants (up to sign and product of pivots), and reveals null spaces. The algorithm is simple, but doing it in the right order with the right bookkeeping is the exam skill.

### The algorithm

Work left to right. In the current column, pick a nonzero entry at or below the current row (a row swap is allowed), use it to clear the entries below it, and move down. The result is **row echelon form (REF)**: nonzero rows on top, pivots moving right. Continuing to clear above each pivot and dividing each pivot row by its pivot gives **reduced row echelon form (RREF)**, which is unique for a given matrix.

\`\`\`widget
{"kind":"rref"}
\`\`\`

**Try it.** Load "Augmented" and step through. A pivot in the last column is the signal that $Ax = b$ has no solution; if the last column has no pivot, the system is consistent. Then load "Rank 1" and watch how quickly a whole column of pivots disappears.

### Reading the echelon form

From REF you can read everything at once:

- **rank** = number of pivots;
- **nullity** = number of free columns = $n - \\text{rank}$;
- **consistency** of $Ax = b$: no pivot in the augmented column;
- **unique solution**: consistent and rank = number of unknowns;
- **infinitely many**: consistent and rank < number of unknowns.

For the homogeneous system $Ax = 0$ there is always at least the zero solution, so it is either unique ($x = 0$) or infinite.

### Pivoting and numerical caution

Exchanging rows to bring the largest available pivot to the top (partial pivoting) is what real software does; it controls floating-point error. Mathematically any nonzero pivot works, but in finite precision a tiny pivot can blow up the multipliers and destroy accuracy. GATE questions occasionally ask why pivoting is used: the answer is numerical stability, not a change in the solution set.

> **Common trap.** Row operations preserve the solution set but **do not** preserve eigenvalues, determinants or column space (they do preserve rank, null space, and row space). Never compute eigenvalues after elimination.

**Quick self-check.** Reduce $\\begin{pmatrix} 1 & 2 & 1 \\\\ 2 & 4 & 3 \\end{pmatrix}$. The second column is dependent on the first; after $R_2 \\leftarrow R_2 - 2R_1$ you get $\\begin{pmatrix} 1 & 2 & 1 \\\\ 0 & 0 & 1 \\end{pmatrix}$: rank 2, nullity 1.`,
      },
      {
        title: "Solving Ax = b: consistency, free variables and geometry",
        body: `The system $Ax = b$ can be drawn two ways. The **row picture** draws one line (or plane) per equation and looks for their common intersection. The **column picture** asks for the weights $x$ that combine the columns of $A$ into $b$. Both pictures describe the same solution set, and switching between them is often the fastest way to see whether a solution exists.

\`\`\`widget
{"kind":"system"}
\`\`\`

**Try it.** Start on "Unique" (the lines cross once), switch to "Parallel" (no intersection), then "Coincident" (the same line twice). Watch the ranks in the panel: the classification never needs the picture, only $\\operatorname{rank} A$ versus $\\operatorname{rank}[A \\mid b]$.

### The three cases

For an $m \\times n$ system:

- **No solution** when $\\operatorname{rank}[A \\mid b] > \\operatorname{rank} A$ (a pivot in the augmented column).
- **Exactly one solution** when both ranks equal $n$ (the number of unknowns).
- **Infinitely many solutions** when both ranks are equal but less than $n$; the solution set is $x_p + \\text{null}(A)$, an affine copy of the null space with $n - \\operatorname{rank} A$ free parameters.

Overdetermined systems ($m > n$) usually have no solution, which is exactly why least squares exists; underdetermined systems ($m < n$) usually have infinitely many.

### Homogeneous versus nonhomogeneous

$Ax = 0$ always has $x = 0$; its solutions form a subspace. If $x_p$ solves $Ax = b$ and $x_h$ solves $Ax = 0$, then $x_p + x_h$ also solves $Ax = b$, and every solution has this form. This "particular plus homogeneous" structure is the single most tested idea in the topic.

> **Exam habit.** To count solutions, compute rank and the number of unknowns; do not try to eyeball the equations. One pivot in the augmented column settles inconsistency immediately.

**Quick self-check.** $x + y = 2$, $2x + 2y = 4$: the second row is twice the first, so rank $A = \\operatorname{rank}[A \\mid b] = 1 < 2$; infinitely many solutions, $(x, y) = (2, 0) + t(-1, 1)$.`,
      },
      {
        title: "Rank, nullity and the four fundamental subspaces",
        body: `Rank is the number of independent directions in a matrix. It has four equivalent readings, all worth knowing: the number of pivots in elimination, the dimension of the column space, the dimension of the row space, and the size of the largest invertible square submatrix (largest nonzero minor).

### The four fundamental subspaces

For $A$ of size $m \\times n$:

- **Column space** $C(A) \\subseteq \\mathbb{R}^m$, spanned by the columns; dimension = rank $r$.
- **Null space** $N(A) \\subseteq \\mathbb{R}^n$, solutions of $Ax = 0$; dimension = $n - r$.
- **Row space** $C(A^{T}) \\subseteq \\mathbb{R}^n$, spanned by the rows; dimension = $r$.
- **Left null space** $N(A^{T}) \\subseteq \\mathbb{R}^m$, solutions of $A^{T}y = 0$; dimension = $m - r$.

These four fit together in two pairs of orthogonal complements: in $\\mathbb{R}^n$, the row space is orthogonal to the null space; in $\\mathbb{R}^m$, the column space is orthogonal to the left null space. Their dimensions add up correctly in each ambient space.

### Rank–nullity

The theorem is $\\operatorname{rank} A + \\operatorname{nullity} A = n$ (number of columns), sometimes stated as $\\dim C(A) + \\dim N(A) = n$. The reason is visible in RREF: each pivot column contributes one to rank, each free column contributes one to nullity, and every column is exactly one or the other. For the transpose, $\\operatorname{rank} A + \\dim N(A^{T}) = m$.

Consequences: if $m < n$, then $N(A)$ is nonzero (more unknowns than equations). If rank $A = n$, then $N(A) = \\{0\\}$. Rank never exceeds $\\min(m, n)$.

> **Common trap.** Rank is not the number of nonzero entries, and it does not change when you transpose (so row rank = column rank). Also the column space of $A$ and of its RREF are generally different spaces; the pivots tell you which original columns form a basis.

**Quick self-check.** $A = \\begin{pmatrix} 1 & 2 & 0 & 1 \\\\ 0 & 0 & 1 & 3 \\end{pmatrix}$ has rank 2 and $n = 4$, so nullity is 2. A basis of $C(A)$ is the first and third columns; a basis of $N(A)$ comes from the free variables $x_2$ and $x_4$.`,
      },
      {
        title: "Determinants: volume, properties and computation",
        body: `The determinant is the signed area (or volume) scale factor of a linear map. The unit square is sent to a parallelogram whose area is $|\\det A|$; a negative determinant means the transformation flips orientation, and $\\det A = 0$ means the image has lower dimension: the map collapses something.

### Computing it

- $2 \\times 2$: $\\det\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix} = ad - bc$.
- $3 \\times 3$: expansion along the first row,
  $\\det A = a_{11}(a_{22}a_{33} - a_{23}a_{32}) - a_{12}(a_{21}a_{33} - a_{23}a_{31}) + a_{13}(a_{21}a_{32} - a_{22}a_{31})$.
- General: cofactor expansion, or eliminate to triangular form and multiply the pivots (tracking row swaps: each swap flips the sign).

### Properties that GATE loves

- $\\det(AB) = \\det A \\det B$; $\\det(A^{T}) = \\det A$.
- $\\det(cA) = c^{n}\\det A$ for an $n \\times n$ matrix (each of the $n$ rows is scaled).
- $\\det(A^{-1}) = 1/\\det A$; $\\det(A^{k}) = (\\det A)^{k}$.
- Swapping two rows changes the sign; adding a multiple of one row to another changes nothing; multiplying a row by $c$ multiplies the determinant by $c$.
- Triangular (including diagonal) matrices have determinant equal to the product of the diagonal entries.
- $\\det A = \\prod_i \\lambda_i$ (product of eigenvalues) and $\\operatorname{tr} A = \\sum_i \\lambda_i$ (sum of eigenvalues), both counted with multiplicity.

### What it detects

$\\det A \\neq 0$ exactly when $A$ is invertible, when the columns are independent, when rank is full, when $Ax = 0$ has only $x = 0$, and when $Ax = b$ has a unique solution for every $b$. Each of these is the same statement in different clothes.

> **Common trap.** $\\det(A + B) \\neq \\det A + \\det B$. Also, in a $3 \\times 3$ matrix, $\\det(2A) = 8\\det A$, not $2\\det A$; the factor is $2^3$.

**Quick self-check.** If $A$ is $3 \\times 3$ with $\\det A = 2$, then $\\det(2A) = 2^{3} \\cdot 2 = 16$, $\\det(A^{-1}) = 1/2$, and $\\det(A^{2}) = 4$.`,
      },
      {
        title: "The invertibility equivalence web",
        body: `For a square $n \\times n$ matrix, many statements that look different are all equivalent to "A is invertible". In GATE MCQs you are often given one condition and asked which others follow; knowing the full list is worth more than any single computation.

### The equivalence web (A is n × n)

The following are all equivalent:

- $A^{-1}$ exists;
- $\\det A \\neq 0$;
- $\\operatorname{rank} A = n$ (full rank);
- the columns (and the rows) are linearly independent;
- $Ax = 0$ has only the solution $x = 0$ ($\\text{nullity} = 0$);
- $Ax = b$ has exactly one solution for every $b \\in \\mathbb{R}^n$;
- the columns of $A$ span $\\mathbb{R}^n$;
- 0 is not an eigenvalue of $A$;
- the RREF of $A$ is $I_n$;
- the rows form a basis of $\\mathbb{R}^n$.

### For non-square matrices

For an $m \\times n$ matrix with $m \\neq n$ nothing is invertible, but the cousins survive: full column rank ($m \\ge n$, rank $n$) makes $A^{T}A$ invertible and $Ax = b$ have at most one solution; full row rank ($m \\le n$) makes $AA^{T}$ invertible and $Ax = b$ solvable for every $b$.

### Using the web

If the question says $\\det A = 0$, you may immediately use: singular, rank $< n$, dependent columns, null space nontrivial, 0 is an eigenvalue, $Ax = b$ either has no solution or infinitely many. If it says $Ax = 0$ has only the zero solution, you get invertibility and every other item for free.

> **Common trap.** "Ax = b has a solution for some b" does not imply invertibility; only "for every b" does. And a square matrix with a zero eigenvalue is singular, so if $\\lambda = 0$ appears, the whole invertibility column collapses.

**Quick self-check.** $A = \\begin{pmatrix} 1 & 2 \\\\ 2 & 4 \\end{pmatrix}$: the second column is twice the first, so rank 1, determinant 0, eigenvalues 5 and 0, and $Ax = (1, 2)$ has infinitely many solutions while $Ax = (1, 3)$ has none.`,
      },
      {
        title: "Eigenvalues and eigenvectors",
        body: `An **eigenvector** of a square matrix $A$ is a nonzero vector $v$ that the matrix does not turn: $Av = \\lambda v$ for some scalar $\\lambda$, the **eigenvalue**. The matrix only stretches ($|\\lambda| > 1$), shrinks ($|\\lambda| < 1$), keeps ($\\lambda = 1$), flips ($\\lambda < 0$) or kills ($\\lambda = 0$) that direction.

\`\`\`widget
{"kind":"eigen"}
\`\`\`

**Try it.** Load "Symmetric" and sweep the probe until it locks onto (1, 1) or (1, −1). Then load "Rotation" and notice that nothing ever locks: a 90° rotation has eigenvalues $\\pm i$, with no real eigenvector. Finally load "Shear": eigenvalue 1 is repeated but only one eigenvector exists, which is the defective case.

### Finding eigenvalues

Solve the characteristic equation $\\det(A - \\lambda I) = 0$, a polynomial of degree $n$ in $\\lambda$. For $2 \\times 2$ matrices it is $\\lambda^{2} - (\\operatorname{tr} A)\\lambda + \\det A = 0$, so:

- $\\lambda_1 + \\lambda_2 = \\operatorname{tr} A = a_{11} + a_{22}$;
- $\\lambda_1\\lambda_2 = \\det A$.

These two checks catch most arithmetic slips. Triangular and diagonal matrices expose their eigenvalues on the diagonal. For any matrix, $A$ and $A^{T}$ have the same eigenvalues, similar matrices have the same eigenvalues, $\\lambda$ of $A$ implies $\\lambda^{k}$ for $A^{k}$, $1/\\lambda$ for $A^{-1}$ (if $\\lambda \\neq 0$), and $p(\\lambda)$ for $p(A)$.

### Finding eigenvectors

For each $\\lambda$, solve $(A - \\lambda I)v = 0$: the null space of $A - \\lambda I$ is the **eigenspace** $E_\\lambda$. Its dimension is the **geometric multiplicity**, at least 1 and at most the **algebraic multiplicity** (how many times $\\lambda$ is a root of the characteristic polynomial).

If $\\lambda = 0$ is an eigenvalue, $A$ is singular, since $Av = 0$ with $v \\neq 0$. The product of the eigenvalues is $\\det A$, so a zero eigenvalue always collapses the determinant.

> **Common trap.** Eigenvalues are **not** preserved by row operations. Reducing a matrix before computing eigenvalues is a classic exam error. Also, the sum of two eigenvectors for the same eigenvalue is an eigenvector, but the sum of eigenvectors for different eigenvalues is generally not.

**Quick self-check.** $A = \\begin{pmatrix} 4 & 1 \\\\ 2 & 3 \\end{pmatrix}$: trace 7, determinant 10, so $\\lambda^{2} - 7\\lambda + 10 = 0$ gives 5 and 2. For $\\lambda = 5$, $(A - 5I)v = 0$ gives $v = (1, 1)$; for $\\lambda = 2$, $v = (1, -2)$.`,
      },
      {
        title: "Diagonalisation and multiplicities",
        body: `A matrix is **diagonalisable** when it is similar to a diagonal matrix: $A = PDP^{-1}$ with $D$ diagonal. Reading the factors, $P$ collects eigenvectors as columns and $D$ collects the matching eigenvalues, so diagonalisability is exactly "there is a basis of eigenvectors".

### The test

$A$ ($n \\times n$) is diagonalisable over $\\mathbb{R}$ iff it has $n$ linearly independent eigenvectors. Equivalent tests:

- All $n$ eigenvalues are distinct (sufficient, not necessary).
- For every eigenvalue, geometric multiplicity = algebraic multiplicity.
- The minimal polynomial has no repeated roots.

If some eigenvalue has geometric multiplicity < algebraic multiplicity, the matrix is **defective** and not diagonalisable. The standard defective example is the shear $\\begin{pmatrix} 1 & 1 \\\\ 0 & 1 \\end{pmatrix}$: eigenvalue 1 twice, but only one eigenvector.

### Why diagonalisation is powerful

If $A = PDP^{-1}$ then $A^{k} = PD^{k}P^{-1}$, and $D^{k}$ just powers each eigenvalue. This turns repeated multiplication into cheap scalar arithmetic, the key to Fibonacci closed forms, Markov chains and stability analysis. The entries of $D$ also reveal behaviour: $|\\lambda| > 1$ grows, $|\\lambda| < 1$ decays, $|\\lambda| = 1$ oscillates or persists.

Two matrices are **similar** when $B = P^{-1}AP$; they represent the same linear map in different bases and share eigenvalues, determinant, trace, rank and characteristic polynomial. They need not share eigenvectors or column spaces.

> **Common trap.** "It has $n$ eigenvalues counting multiplicity, so it is diagonalisable" is false: counting multiplicity ignores the geometric side. Also, a matrix with repeated eigenvalues can still be diagonalisable: $\\begin{pmatrix} 2 & 0 \\\\ 0 & 2 \\end{pmatrix}$ is already diagonal.

**Quick self-check.** $A = \\begin{pmatrix} 2 & 1 \\\\ 1 & 2 \\end{pmatrix}$ has eigenvalues 3 and 1 with eigenvectors $(1,1)$ and $(1,-1)$; with $P = \\begin{pmatrix} 1 & 1 \\\\ 1 & -1 \\end{pmatrix}$ and $D = \\operatorname{diag}(3, 1)$, check $AP = PD$.`,
      },
      {
        title: "Symmetric matrices, orthogonal diagonalisation and quadratic forms",
        body: `Real symmetric matrices are the best-behaved matrices in linear algebra. The **spectral theorem** says that if $A = A^{T}$ (real), then:

- every eigenvalue of $A$ is real;
- eigenvectors belonging to distinct eigenvalues are orthogonal;
- there is an orthonormal basis of eigenvectors, so $A = Q\\Lambda Q^{T}$ with $Q$ orthogonal ($Q^{-1} = Q^{T}$) and $\\Lambda$ diagonal.

So symmetric matrices are not merely diagonalisable; they are **orthogonally** diagonalisable. This is why covariance matrices, Hessians and Gram matrices get special treatment.

### Quadratic forms

A quadratic form is $Q(x) = x^{T}Ax$ with $A$ symmetric. In two variables,
$Q(x, y) = \\begin{pmatrix} x & y \\end{pmatrix}\\begin{pmatrix} a & b \\\\ b & c \\end{pmatrix}\\begin{pmatrix} x \\\\ y \\end{pmatrix} = ax^{2} + 2bxy + cy^{2}$.

Its level sets are conic sections: ellipses when $A$ is positive definite, hyperbolas when it is indefinite, and degenerate lines or points when it is semidefinite. In the eigenbasis the form is just $Q = \\lambda_1 u_1^{2} + \\lambda_2 u_2^{2}$, so the level set $Q = 1$ is an ellipse with semi-axis lengths $1/\\sqrt{\\lambda_i}$ (when both eigenvalues are positive).

### Definiteness

- **Positive definite:** $x^{T}Ax > 0$ for all $x \\neq 0$; equivalently all eigenvalues $> 0$, or all leading principal minors $> 0$ (Sylvester's criterion).
- **Positive semidefinite:** $x^{T}Ax \\ge 0$; eigenvalues $\\ge 0$.
- **Negative definite:** eigenvalues $< 0$.
- **Indefinite:** eigenvalues of both signs.

The Rayleigh quotient $R(x) = \\frac{x^{T}Ax}{x^{T}x}$ lies between the smallest and largest eigenvalues, and attains them at the corresponding eigenvectors; this is the variational meaning of eigenvalues and the basis of PCA.

> **Common trap.** A matrix with positive diagonal entries is not necessarily positive definite: $\\begin{pmatrix} 1 & 3 \\\\ 3 & 1 \\end{pmatrix}$ has eigenvalues 4 and −2. Use eigenvalues or the leading-minor test.

**Quick self-check.** $A = \\begin{pmatrix} 2 & 1 \\\\ 1 & 2 \\end{pmatrix}$ has eigenvalues 3 and 1, both positive, so it is positive definite: $2x^{2} + 2xy + 2y^{2} > 0$ unless $(x,y) = (0,0)$.`,
      },
      {
        title: "LU decomposition",
        body: `LU decomposition factors a square matrix into $A = LU$: $L$ is unit lower triangular (ones on the diagonal, multipliers below) and $U$ is upper triangular. It is Gaussian elimination with the multipliers kept instead of discarded. With row exchanges it becomes $PA = LU$.

\`\`\`widget
{"kind":"lu"}
\`\`\`

**Try it.** Load "Classic 3×3" and step through: each multiplier you subtract is stored in $L$. Then switch on "Partial pivoting" and load "Needs a swap": the first pivot is zero, so elimination cannot start without exchanging rows, and $P$ records the exchange.

### Why it is useful

Once the factors exist, each new right-hand side costs only $O(n^{2})$: solve $Ly = Pb$ by forward substitution, then $Ux = y$ by back substitution. Factorising costs about $n^{3}/3$ operations, so LU wins whenever the same $A$ is used with many $b$: circuit simulation, finite elements, repeated regression designs.

It also gives the determinant cheaply: $\\det A = \\pm\\prod_i u_{ii}$, with the sign given by the number of row swaps. And it exposes singularity: if any pivot $u_{ii} = 0$, the matrix is singular (with pivoting, a zero column means no pivot is available).

### Existence and variants

Without pivoting, $A = LU$ exists whenever all leading principal minors are nonzero. With partial pivoting, $PA = LU$ exists for every invertible $A$. Related factorisations: $LDL^{T}$ for symmetric matrices, Cholesky $A = LL^{T}$ for symmetric positive definite $A$, and QR for least squares.

> **Common trap.** LU is not unique: you can rescale rows of $U$ and columns of $L$, which is why "unit diagonal $L$" is part of the definition. Also do not confuse $PA = LU$ with $A = PLU$; the permutation acts on the rows of $A$ first.

**Quick self-check.** $A = \\begin{pmatrix} 2 & 1 \\\\ 4 & 3 \\end{pmatrix}$ gives multiplier 2, so $L = \\begin{pmatrix} 1 & 0 \\\\ 2 & 1 \\end{pmatrix}$ and $U = \\begin{pmatrix} 2 & 1 \\\\ 0 & 1 \\end{pmatrix}$. Multiply back: $LU = A$. Then $\\det A = 2 \\cdot 1 = 2$.`,
      },
      {
        title: "Projections, least squares and the normal equations",
        body: `Projection answers the question "which point of a subspace is closest to $v$?". For a line spanned by $u$, the closest point is
$\\operatorname{proj}_u(v) = \\frac{u \\cdot v}{u \\cdot u}\\,u$,
and the error $v - \\operatorname{proj}_u(v)$ is perpendicular to $u$. For a subspace with orthonormal basis columns $Q$, the projection matrix is $P = QQ^{T}$; it is symmetric and idempotent ($P^{2} = P$). For general independent columns $A$, $P = A(A^{T}A)^{-1}A^{T}$.

### Least squares

When $Ax = b$ has no solution (usually because there are more equations than unknowns), the best we can do is minimise the residual norm $\\lVert Ax - b \\rVert$. The minimiser is characterised by the residual being orthogonal to the column space, which gives the **normal equations**:

$A^{T}A\\,x = A^{T}b$.

If $A$ has full column rank, $A^{T}A$ is invertible and the solution is unique: $\\hat{x} = (A^{T}A)^{-1}A^{T}b$. The fitted values are $A\\hat{x} = Pb$, the projection of $b$ onto $C(A)$.

### Fitting a line

For data $(x_i, y_i)$ and the model $y = a + bx$, the design matrix has rows $(1, x_i)$, and the normal equations are the familiar
$\\begin{pmatrix} n & \\sum x_i \\\\ \\sum x_i & \\sum x_i^{2} \\end{pmatrix}\\begin{pmatrix} a \\\\ b \\end{pmatrix} = \\begin{pmatrix} \\sum y_i \\\\ \\sum x_iy_i \\end{pmatrix}$.

For $(0,1), (1,2), (2,2)$: $3a + 3b = 5$, $3a + 5b = 6$, so $b = 1/2$, $a = 7/6$, and the fit is $y = 7/6 + x/2$.

### What can go wrong

- If the columns of $A$ are dependent, $A^{T}A$ is singular and the least-squares solution is not unique (infinitely many minimisers); use the pseudoinverse.
- Normal equations square the condition number, so forming $A^{T}A$ numerically is riskier than a QR-based solve. This is why real software prefers QR.
- The residual is orthogonal to the column space, not to $x$ or to $b$.

> **Common trap.** Least squares minimises the sum of squared **vertical** distances, not perpendicular distances to the line, unless the model is formulated that way.

**Quick self-check.** Project $v = (3,4)$ onto the line spanned by $u = (1,0)$: the projection is $(3,0)$ and the residual $(0,4)$ is perpendicular to $u$, as required.`,
      },
      {
        title: "Norms, conditioning and iterative methods",
        body: `Floating-point arithmetic is not exact, and linear algebra is where that matters most. The right question is not "is the answer wrong?" but "how much can the answer move when the data moves a little?". The **condition number** answers that.

### Norms

For a vector: $\\lVert x \\rVert_1 = \\sum |x_i|$, $\\lVert x \\rVert_2 = \\sqrt{\\sum x_i^{2}}$, $\\lVert x \\rVert_\\infty = \\max |x_i|$. For a matrix, the induced 2-norm is the largest singular value: $\\lVert A \\rVert_2 = \\sigma_{\\max}(A)$.

### Conditioning

$\\kappa(A) = \\lVert A \\rVert \\cdot \\lVert A^{-1} \\rVert$ (in the 2-norm, $\\sigma_{\\max}/\\sigma_{\\min}$). For $Ax = b$, a relative error in $b$ can be amplified by up to $\\kappa(A)$ in $x$; an error in $A$ can be amplified by roughly $\\kappa(A)$ as well. Rules of thumb: $\\kappa \\approx 1$ is excellent, $\\kappa \\approx 10^{k}$ loses about $k$ digits, and anything near $10^{16}$ is numerically singular in double precision. The determinant is a poor conditioning measure: it can be tiny while the matrix is well-conditioned after scaling (or huge while ill-conditioned).

A classic ill-conditioned matrix is nearly equal rows, such as $\\begin{pmatrix} 1 & 1 \\\\ 1 & 1.0001 \\end{pmatrix}$: the determinant is small and the intersection of the almost-parallel lines is extremely sensitive.

### Iterative methods

For large sparse systems, direct elimination is too expensive, so we iterate. Write $A = D - L - U$ (diagonal, strictly lower, strictly upper):

- **Jacobi:** $x^{(k+1)} = D^{-1}(b + (L + U)x^{(k)})$;
- **Gauss-Seidel:** $x^{(k+1)} = (D - L)^{-1}(b + Ux^{(k)})$, which uses each freshly updated value immediately;
- **SOR** adds an over-relaxation factor $\\omega$ to speed up Gauss-Seidel for $0 < \\omega < 2$.

Both converge for every starting vector iff the spectral radius of the iteration matrix is less than 1. A practical sufficient condition: $A$ is strictly diagonally dominant ($|a_{ii}| > \\sum_{j \\neq i} |a_{ij}|$ for every $i$), or symmetric positive definite (for Gauss-Seidel and SOR with $0 < \\omega < 2$). Diagonal dominance is sufficient, not necessary.

> **Common trap.** Convergence depends on $A$ and the splitting, not on the right-hand side $b$ or the starting guess. And Gauss-Seidel usually (not always) beats Jacobi; there are matrices where Jacobi converges and Gauss-Seidel does not.

**Quick self-check.** $\\begin{pmatrix} 4 & 1 \\\\ 1 & 3 \\end{pmatrix}$ is strictly diagonally dominant ($4 > 1$, $3 > 1$), so both Jacobi and Gauss-Seidel converge for any $b$.`,
      },
      {
        title: "Power iteration and Markov chains",
        body: `Repeated multiplication by a matrix is one of the most useful processes in computer science: it powers graphs, hidden Markov models, PageRank and the analysis of algorithms. Two tools make it tractable: power iteration to find the dominant eigenvalue, and the Perron–Frobenius theory of positive matrices for Markov chains.

\`\`\`widget
{"kind":"markov"}
\`\`\`

**Try it.** Load "Weather" and press Step ten times: the distribution settles. Then load "Absorbing" (a = b = 0): nothing moves and every distribution is stationary. Finally drag the sliders to a = 0, b = 0.5 and watch the chain drift into state 0 and stay there.

### Power iteration

If $A$ has a dominant eigenvalue $|\\lambda_1| > |\\lambda_2| \\ge \\dots$ and the start vector has a nonzero component along its eigenvector, then
$x_{k+1} = \\frac{Ax_k}{\\lVert Ax_k \\rVert}$
converges to the dominant eigenvector. The ratio $\\lambda_1 \\approx \\frac{x_k^{T}Ax_k}{x_k^{T}x_k}$ (Rayleigh quotient) converges to the dominant eigenvalue, with error shrinking like $|\\lambda_2/\\lambda_1|^{k}$. This is why the convergence is fast when the top eigenvalues are separated and slow when they are close.

### Markov chains

A **stochastic matrix** has nonnegative entries and columns summing to 1; a probability vector stays a probability vector under multiplication. A vector $\\pi$ with $P\\pi = \\pi$ is a **stationary distribution** (eigenvector for eigenvalue 1). For a regular chain (some power $P^{k}$ has all positive entries, guaranteed if $P$ itself is positive), Perron–Frobenius gives:

- eigenvalue 1 is simple and all other eigenvalues satisfy $|\\lambda| < 1$;
- $P^{k}$ converges to the rank-one matrix whose columns are all $\\pi$;
- the convergence rate is $|\\lambda_2|^{k}$.

For a 2-state chain with $P = \\begin{pmatrix} 1-a & b \\\\ a & 1-b \\end{pmatrix}$, the stationary vector is $\\pi = \\frac{1}{a+b}(b, a)$ when $a + b > 0$, and the second eigenvalue is $1 - a - b$. If $a + b = 0$ the chain is the identity and has no unique limit.

> **Common trap.** A chain can have a stationary distribution without convergence (periodic or reducible chains, for example $P = \\begin{pmatrix} 0 & 1 \\\\ 1 & 0 \\end{pmatrix}$). Stationarity is an eigenvector fact; convergence needs regularity. Also do not mix up row-stochastic and column-stochastic conventions; check which one the question uses.

**Quick self-check.** For $P = \\begin{pmatrix} 0.9 & 0.2 \\\\ 0.1 & 0.8 \\end{pmatrix}$, $a = 0.1$, $b = 0.2$, so $\\pi = (2/3, 1/3)$ and the second eigenvalue is $0.7$: the error decays like $0.7^{k}$.`,
      },
      {
        title: "Singular value decomposition and low-rank approximation",
        body: `Eigenvalues exist only for square matrices and can be complex. The **singular value decomposition** (SVD) fixes both limitations: every real $m \\times n$ matrix factors as
$A = U\\Sigma V^{T}$,
where $U$ ($m \\times m$) and $V$ ($n \\times n$) are orthogonal and $\\Sigma$ is $m \\times n$ with nonnegative diagonal entries $\\sigma_1 \\ge \\sigma_2 \\ge \\dots \\ge 0$.

### How it is built

The singular values are the square roots of the eigenvalues of $A^{T}A$ (equivalently of $AA^{T}$): $\\sigma_i = \\sqrt{\\lambda_i(A^{T}A)}$. The columns of $V$ are an orthonormal eigenbasis of $A^{T}A$; the columns of $U$ are $Av_i/\\sigma_i$ for $\\sigma_i > 0$, extended to an orthonormal basis when there are fewer nonzero singular values. Geometrically, the unit circle is mapped to an ellipse whose semi-axes are $\\sigma_1, \\sigma_2$, rotated by $U$ and $V$: every linear map is "rotate, stretch, rotate".

\`\`\`widget
{"kind":"svd"}
\`\`\`

**Try it.** Start on "Symmetric": the ellipse's axes line up with the eigenvectors and the singular values are $3$ and $1$. Switch to "Singular": $\\sigma_2 = 0$, the ellipse collapses to a segment, and $\\kappa_2$ reads $\\infty$. Then toggle "U + pre-images V" and check that $v_1, v_2$ are the pre-images of the axes $\\sigma_1u_1, \\sigma_2u_2$.

### What the SVD tells you

- $\\operatorname{rank} A$ = number of nonzero singular values;
- $\\lVert A \\rVert_2 = \\sigma_1$, $\\lVert A \\rVert_F = \\sqrt{\\sum \\sigma_i^{2}}$;
- $\\kappa_2(A) = \\sigma_1/\\sigma_{\\min}$ for invertible square $A$;
- the pseudoinverse is $A^{+} = V\\Sigma^{+}U^{T}$, and $A^{+}b$ is the least-squares solution of minimum norm;
- by **Eckart–Young**, truncating after $k$ singular values gives the best rank-$k$ approximation in both the 2-norm and the Frobenius norm: $A_k = \\sum_{i \\le k}\\sigma_i u_iv_i^{T}$.

That last property is why SVD drives image compression, latent semantic analysis, recommender systems and PCA: most data matrices have a few large singular values, and the rest is noise.

> **Common trap.** Singular values are not eigenvalues: they are nonnegative, they exist for rectangular matrices, and their squares are eigenvalues of $A^{T}A$. Do not sort eigenvalues by absolute value and call them singular values. Also count the zero singular values for rank, and remember $U$ and $V$ are different spaces when $m \\neq n$.

**Quick self-check.** $A = \\begin{pmatrix} 3 & 0 \\\\ 0 & 2 \\end{pmatrix}$ has singular values 3 and 2. $B = \\begin{pmatrix} 2 & 1 \\\\ 1 & 2 \\end{pmatrix}$ has $B^{T}B = \\begin{pmatrix} 5 & 4 \\\\ 4 & 5 \\end{pmatrix}$ with eigenvalues 9 and 1, so the singular values are 3 and 1, while its eigenvalues were also 3 and 1 (symmetric matrices are special: singular values are absolute eigenvalues).`,
      },
    ],
    worked: [
      {
        title: "Span, independence and a parameterised determinant",
        body: `Take the three vectors $v_1 = (1,1,1)$, $v_2 = (1,2,3)$, $v_3 = (1,4,k)$ and ask when they are independent.

Form the matrix with them as columns and compute its determinant:
$\\det\\begin{pmatrix} 1 & 1 & 1 \\\\ 1 & 2 & 4 \\\\ 1 & 3 & k \\end{pmatrix} = 1(2k-12) - 1(k-4) + 1(3-2) = 2k - 12 - k + 4 + 1 = k - 7$.

So the vectors are independent exactly when $k \\neq 7$, and dependent when $k = 7$. At $k = 7$, solve $c_1v_1 + c_2v_2 + c_3v_3 = 0$: subtracting the first equation from the others gives $c_2 + 3c_3 = 0$ and $2c_2 + 5c_3 = 0$, hence $c_2 = -3c_3$ and $c_1 = 2c_3$. With $c_3 = 1$: $2v_1 - 3v_2 + v_3 = 0$, i.e. $v_3 = 3v_2 - 2v_1 = 3(1,2,3) - 2(1,1,1) = (1,4,7)$. ✓ Notice that the dependence is a *relation*, not just "the determinant vanished": the third vector is redundant.

Now check a span question. Do $(1,1,0), (1,0,1), (0,1,1)$ span $\\mathbb{R}^3$? Their determinant is $-2 \\neq 0$, so they are independent and, being three vectors in $\\mathbb{R}^3$, they form a basis. Express $b = (3,2,1)$: solve $(c_1+c_2,\\ c_1+c_3,\\ c_2+c_3) = (3,2,1)$. Adding the first two equations and using the third: $2c_1 + (c_2+c_3) = 5$, so $2c_1 = 4$, $c_1 = 2$, then $c_2 = 1$, $c_3 = 0$. Indeed $2(1,1,0) + 1(1,0,1) = (3,2,1)$.

**Lesson.** A square matrix's columns are a basis iff its determinant is nonzero; for non-square or parameterised cases, reduce instead of guessing.`,
      },
      {
        title: "Matrix products, transposes and non-commutativity",
        body: `Let $A = \\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}$ and $B = \\begin{pmatrix} 0 & 1 \\\\ 1 & 0 \\end{pmatrix}$ (this $B$ swaps coordinates).

Multiply:
$AB = \\begin{pmatrix} 1\\cdot0+2\\cdot1 & 1\\cdot1+2\\cdot0 \\\\ 3\\cdot0+4\\cdot1 & 3\\cdot1+4\\cdot0 \\end{pmatrix} = \\begin{pmatrix} 2 & 1 \\\\ 4 & 3 \\end{pmatrix}$,
$BA = \\begin{pmatrix} 0\\cdot1+1\\cdot3 & 0\\cdot2+1\\cdot4 \\\\ 1\\cdot1+0\\cdot3 & 1\\cdot2+0\\cdot4 \\end{pmatrix} = \\begin{pmatrix} 3 & 4 \\\\ 1 & 2 \\end{pmatrix}$.

They differ, so $AB \\neq BA$. Meaning: "swap, then apply $A$" is not "apply $A$, then swap" (swapping exchanges the two columns of $A$).

Check the transpose rule $(AB)^{T} = B^{T}A^{T}$: $(AB)^{T} = \\begin{pmatrix} 2 & 4 \\\\ 1 & 3 \\end{pmatrix}$, and $B^{T}A^{T} = \\begin{pmatrix} 0 & 1 \\\\ 1 & 0 \\end{pmatrix}\\begin{pmatrix} 1 & 3 \\\\ 2 & 4 \\end{pmatrix} = \\begin{pmatrix} 2 & 4 \\\\ 1 & 3 \\end{pmatrix}$. ✓

Now try the binomial identity: $(A+B)^{2} = A^{2} + AB + BA + B^{2}$, which equals $A^{2} + 2AB + B^{2}$ only if $AB = BA$. For these matrices, $(A+B)^{2} = \\begin{pmatrix} 1 & 3 \\\\ 4 & 5 \\end{pmatrix}^{2} = \\begin{pmatrix} 13 & 18 \\\\ 24 & 37 \\end{pmatrix}$, while $A^{2} + 2AB + B^{2}$ differs. The familiar expansion from real numbers quietly assumed commutativity.

Finally, $(AB)^{-1} = B^{-1}A^{-1}$: undo the last operation first. With $A$ invertible ($\\det A = -2$), $B^{-1} = B$, so $(AB)^{-1} = B A^{-1}$, not $A^{-1}B$.

**Lesson.** Matrix algebra is associative and distributive but not commutative; treat every product's order as meaningful.`,
      },
      {
        title: "One elimination, two verdicts: free variable versus inconsistency",
        body: `Solve
$x + 2y + z = 4$,
$2x + 4y + 3z = 9$,
$3x + 6y + 4z = 13$.

Augment and eliminate:
$\\left[\\begin{array}{ccc|c} 1 & 2 & 1 & 4 \\\\ 2 & 4 & 3 & 9 \\\\ 3 & 6 & 4 & 13 \\end{array}\\right]$
$R_2 \\leftarrow R_2 - 2R_1$: $[0,0,1 \\mid 1]$;
$R_3 \\leftarrow R_3 - 3R_1$: $[0,0,1 \\mid 1]$;
$R_3 \\leftarrow R_3 - R_2$: $[0,0,0 \\mid 0]$.

The final matrix has pivots in columns 1 and 3, so rank $= 2$, nullity $= 3 - 2 = 1$. Column 2 is free. Back-substitute: $z = 1$, then $x + 2y = 3$, so $x = 3 - 2y$. The solution set is
$(x,y,z) = (3,0,1) + t(-2,1,0)$,
a particular solution plus the null space. Check with $t = 1$: $(1,1,1)$ gives $1+2+1=4$ and $2+4+3=9$ and $3+6+4=13$. ✓

Now change the third right-hand side to 14. Then $R_3 - 3R_1 = [0,0,1 \\mid 2]$ and $R_3 - R_2 = [0,0,0 \\mid 1]$: a pivot in the augmented column. rank $A = 2 < \\operatorname{rank}[A \\mid b] = 3$, so the system is inconsistent; the last row reads $0 = 1$.

**Lesson.** One elimination answers both "is there a solution?" (augmented pivot?) and "how many?" (rank versus number of unknowns). A free column means parameters, not a unique answer.`,
      },
      {
        title: "The four subspaces of a 3 × 4 matrix",
        body: `For $A = \\begin{pmatrix} 1 & 2 & 0 & 1 \\\\ 0 & 0 & 1 & 3 \\\\ 2 & 4 & 1 & 5 \\end{pmatrix}$, note row $3$ = $2\\cdot$ row $1$ + row $2$, so rank is 2. Then $n - r = 4 - 2 = 2$ by rank–nullity, and $m - r = 3 - 2 = 1$.

- **Column space** $C(A)$: basis the pivot columns of the original matrix, $(1,0,2)$ and $(0,1,1)$; dimension 2.
- **Row space** $C(A^{T})$: basis the nonzero rows of the echelon form, $(1,2,0,1)$ and $(0,0,1,3)$; dimension 2.
- **Null space** $N(A)$: solve $x_1 + 2x_2 + x_4 = 0$ and $x_3 + 3x_4 = 0$. With free variables $x_2 = s$, $x_4 = t$: $x = s(-2,1,0,0) + t(-1,0,-3,1)$; dimension 2.
- **Left null space** $N(A^{T})$: solve $A^{T}y = 0$. The equations are $y_1 + 2y_3 = 0$, $y_2 + y_3 = 0$, $y_1 + 3y_2 + 5y_3 = 0$. Taking $y_3 = 1$ gives $y = (-2,-1,1)$; dimension 1.

Two orthogonality checks confirm the theory: every row is orthogonal to every null vector, e.g. $(1,2,0,1)\\cdot(-2,1,0,0) = 0$ and $(0,0,1,3)\\cdot(-1,0,-3,1) = 0$; and every column is orthogonal to the left null vector, $(1,0,2)\\cdot(-2,-1,1) = 0$.

**Lesson.** Rank is one number that fixes all four dimensions ($r$, $r$, $n-r$, $m-r$). The bases come from the *original* matrix for the column space (pivot columns) but from the *reduced* matrix for the row space and null space.`,
      },
      {
        title: "Determinant identities from a single number",
        body: `Let $A$ be $3 \\times 3$ with $\\det A = -3$. Use the rules rather than expanding anything.

- $\\det(2A) = 2^{3}\\det A = 8 \\cdot (-3) = -24$. The factor is $2^{3}$, one 2 per row, not 2.
- $\\det(A^{-1}) = 1/\\det A = -1/3$.
- $\\det(A^{T}A) = \\det A^{T}\\,\\det A = (-3)(-3) = 9$.
- $\\det(A^{2}) = (-3)^{2} = 9$.
- $\\det(\\operatorname{adj} A) = (\\det A)^{n-1} = (-3)^{2} = 9$, using $A\\,\\operatorname{adj}(A) = (\\det A)I$ and taking determinants.
- $\\det(-A) = (-1)^{3}\\det A = 3$: negating all three rows flips the sign three times.

Now a singular contrast: $B = \\begin{pmatrix} 1 & 2 \\\\ 2 & 4 \\end{pmatrix}$ has $\\det B = 0$ because the rows are proportional. Hence $B$ is singular, rank 1, its columns are dependent, and its eigenvalues (trace 5, determinant 0) are 5 and 0. There is no $B^{-1}$, and $Bx = b$ is solvable only for $b$ on the line $y = 2x$.

Finally, for a triangular matrix the determinant is the product of the diagonal: $\\det\\begin{pmatrix} 2 & 9 & -1 \\\\ 0 & 3 & 7 \\\\ 0 & 0 & 5 \\end{pmatrix} = 30$.

**Lesson.** Most GATE determinant questions are property questions in disguise: identify which row operation was applied and count its effect ($c$ for a row multiple, $-1$ per swap, $c^{n}$ for scaling the whole matrix).`,
      },
      {
        title: "Eigenvalues, eigenvectors and powers via diagonalisation",
        body: `Find the eigenvalues and eigenvectors of $A = \\begin{pmatrix} 4 & 1 \\\\ 2 & 3 \\end{pmatrix}$ and use them to compute $A^{2}$.

Characteristic polynomial: $\\lambda^{2} - (\\operatorname{tr} A)\\lambda + \\det A = \\lambda^{2} - 7\\lambda + 10 = (\\lambda - 5)(\\lambda - 2)$. Roots 5 and 2. Check: $5 + 2 = 7 = \\operatorname{tr} A$, $5 \\cdot 2 = 10 = \\det A$. ✓

For $\\lambda = 5$: $A - 5I = \\begin{pmatrix} -1 & 1 \\\\ 2 & -2 \\end{pmatrix}$, whose null space is spanned by $v_1 = (1,1)$.
For $\\lambda = 2$: $A - 2I = \\begin{pmatrix} 2 & 1 \\\\ 2 & 1 \\end{pmatrix}$, spanned by $v_2 = (1,-2)$.

Set $P = \\begin{pmatrix} 1 & 1 \\\\ 1 & -2 \\end{pmatrix}$ and $D = \\begin{pmatrix} 5 & 0 \\\\ 0 & 2 \\end{pmatrix}$. Then $AP = PD$ (check column by column: $Av_1 = 5v_1$, $Av_2 = 2v_2$), and $\\det P = -3 \\neq 0$, so $A = PDP^{-1}$ with $P^{-1} = \\begin{pmatrix} 2/3 & 1/3 \\\\ 1/3 & -1/3 \\end{pmatrix}$.

Therefore $A^{2} = PD^{2}P^{-1}$:
$PD^{2} = \\begin{pmatrix} 1 & 1 \\\\ 1 & -2 \\end{pmatrix}\\begin{pmatrix} 25 & 0 \\\\ 0 & 4 \\end{pmatrix} = \\begin{pmatrix} 25 & 4 \\\\ 25 & -8 \\end{pmatrix}$,
and multiplying by $P^{-1}$ gives $\\begin{pmatrix} 18 & 7 \\\\ 14 & 11 \\end{pmatrix}$. Direct multiplication agrees: $\\begin{pmatrix} 4 & 1 \\\\ 2 & 3 \\end{pmatrix}^{2} = \\begin{pmatrix} 18 & 7 \\\\ 14 & 11 \\end{pmatrix}$. ✓

**Lesson.** Eigenvectors turn a matrix into a diagonal one: powers become ordinary powers of scalars. The same trick gives $A^{k}$ for every $k$ and explains why $|\\lambda| > 1$ grows and $|\\lambda| < 1$ decays.`,
      },
      {
        title: "Orthogonal diagonalisation and a quadratic form",
        body: `Orthogonally diagonalise $A = \\begin{pmatrix} 2 & 1 \\\\ 1 & 2 \\end{pmatrix}$ and classify the quadratic form $Q(x,y) = 2x^{2} + 2xy + 2y^{2}$.

Eigenvalues: $\\lambda^{2} - 4\\lambda + 3 = 0$, so $\\lambda = 3, 1$. Eigenvectors $(1,1)$ for 3 and $(1,-1)$ for 1 are already orthogonal (as the spectral theorem promises for distinct eigenvalues). Normalising, $q_1 = \\frac{1}{\\sqrt2}(1,1)$ and $q_2 = \\frac{1}{\\sqrt2}(1,-1)$, so
$Q = \\frac{1}{\\sqrt2}\\begin{pmatrix} 1 & 1 \\\\ 1 & -1 \\end{pmatrix}$, $\\Lambda = \\begin{pmatrix} 3 & 0 \\\\ 0 & 1 \\end{pmatrix}$, $A = Q\\Lambda Q^{T}$.

In rotated coordinates $u = q_1^{T}\\begin{pmatrix}x\\\\y\\end{pmatrix} = \\frac{x+y}{\\sqrt2}$, $v = q_2^{T}\\begin{pmatrix}x\\\\y\\end{pmatrix} = \\frac{x-y}{\\sqrt2}$, the form becomes simply
$Q = 3u^{2} + v^{2}$.
That is positive definite: a sum of squares with positive coefficients. The level set $Q = 1$ is an ellipse with semi-axes $1/\\sqrt3$ along $q_1$ and $1$ along $q_2$.

Sylvester's criterion agrees: leading principal minors are $2 > 0$ and $\\det A = 3 > 0$. By contrast, $B = \\begin{pmatrix} 1 & 3 \\\\ 3 & 1 \\end{pmatrix}$ has diagonal entries positive but eigenvalues 4 and $-2$, so its form is indefinite: along $(1,-1)$, $x^{T}Bx = -2 < 0$.

**Lesson.** For symmetric matrices, eigenvalues decide the shape of a quadratic form, and the eigenvectors are the axes of that shape. Positive diagonal entries alone prove nothing.`,
      },
      {
        title: "LU factorisation and reusing it for two right-hand sides",
        body: `Factor $A = \\begin{pmatrix} 2 & 1 & 1 \\\\ 4 & 3 & 3 \\\\ 8 & 7 & 9 \\end{pmatrix}$ and solve $Ax = b$ for two right-hand sides.

Elimination: $R_2 \\leftarrow R_2 - 2R_1$ gives $[0,1,1]$ (multiplier 2); $R_3 \\leftarrow R_3 - 4R_1$ gives $[0,3,5]$ (multiplier 4); then $R_3 \\leftarrow R_3 - 3R_2$ gives $[0,0,2]$ (multiplier 3). Hence
$L = \\begin{pmatrix} 1 & 0 & 0 \\\\ 2 & 1 & 0 \\\\ 4 & 3 & 1 \\end{pmatrix}$, $U = \\begin{pmatrix} 2 & 1 & 1 \\\\ 0 & 1 & 1 \\\\ 0 & 0 & 2 \\end{pmatrix}$,
and multiplying back gives $A$. ✓ The determinant is $2 \\cdot 1 \\cdot 2 = 4$, matching a direct expansion.

First solve $Ax = (4, 10, 22)$: forward, $Ly = b$ gives $y_1 = 4$, $y_2 = 10 - 8 = 2$, $y_3 = 22 - 16 - 6 = 0$. Backward, $Ux = y$ gives $2x_3 = 0 \\Rightarrow x_3 = 0$, $x_2 + 0 = 2 \\Rightarrow x_2 = 2$, $2x_1 + 2 + 0 = 4 \\Rightarrow x_1 = 1$. So $x = (1,2,0)$.

Now a second right-hand side $b = (1,3,5)$ reuses the same $L, U$: $y_1 = 1$, $y_2 = 3 - 2 = 1$, $y_3 = 5 - 4 - 3 = -2$; then $x_3 = -1$, $x_2 - 1 = 1 \\Rightarrow x_2 = 2$, $2x_1 + 2 - 1 = 1 \\Rightarrow x_1 = 0$. So $x = (0,2,-1)$. Check: $A x = (0+2-1,\\ 0+6-3,\\ 0+14-9) = (1,3,5)$. ✓

\`\`\`widget
{"kind":"lu"}
\`\`\`

**Try it.** In the lab, switch on partial pivoting and load "Needs a swap": the top-left entry starts at 0, so elimination cannot proceed until rows are exchanged, and $P$ records the swap.

**Lesson.** The factorisation is the expensive part ($O(n^{3})$); each additional right-hand side is only $O(n^{2})$. This is exactly why LU is listed in the GATE syllabus.`,
      },
      {
        title: "Least squares line through three points",
        body: `Fit a line $y = a + bx$ to $(0,1), (1,2), (2,2)$ by least squares.

The model is inconsistent as an exact system:
$a = 1$, $a + b = 2$, $a + 2b = 2$, i.e. $\\begin{pmatrix} 1 & 0 \\\\ 1 & 1 \\\\ 1 & 2 \\end{pmatrix}\\begin{pmatrix} a \\\\ b \\end{pmatrix} = \\begin{pmatrix} 1 \\\\ 2 \\\\ 2 \\end{pmatrix}$.

Normal equations $A^{T}A\\,\\hat{x} = A^{T}b$:
$A^{T}A = \\begin{pmatrix} 3 & 3 \\\\ 3 & 5 \\end{pmatrix}$, $A^{T}b = \\begin{pmatrix} 5 \\\\ 6 \\end{pmatrix}$.
(These are $n$, $\\sum x_i$, $\\sum x_i^{2}$, $\\sum y_i$, $\\sum x_iy_i$: $3, 3, 0+1+4 = 5$, $1+2+2 = 5$, $0+2+4 = 6$.)

Solve: $3a + 3b = 5$, $3a + 5b = 6$; subtract to get $2b = 1$, so $b = 1/2$ and $a = 7/6$. The fit is $y = \\frac{7}{6} + \\frac{1}{2}x$.

Residuals: at $x = 0$, $1 - 7/6 = -1/6$; at $x = 1$, $2 - 5/3 = 1/3$; at $x = 2$, $2 - 13/6 = -1/6$. Sum of squares $= 1/36 + 1/9 + 1/36 = 1/6$. The residual vector $(-1/6, 1/3, -1/6)$ is orthogonal to both columns of $A$: its sum is 0, and $0(-1/6) + 1(1/3) + 2(-1/6) = 0$. ✓

Compare with the naive line $y = x + 1$: residuals $0, 0, -1$, sum of squares $1 > 1/6$. Least squares really is better.

**Lesson.** Least squares = project $b$ onto the column space, and the normal equations are the statement "residual is orthogonal to every column". If the columns are dependent, $A^{T}A$ is singular and the answer is a whole family, not a point.`,
      },
      {
        title: "Conditioning and Gauss–Seidel convergence",
        body: `Solve $\\begin{pmatrix} 4 & 1 \\\\ 1 & 3 \\end{pmatrix}\\begin{pmatrix} x_1 \\\\ x_2 \\end{pmatrix} = \\begin{pmatrix} 1 \\\\ 2 \\end{pmatrix}$ exactly, then by Gauss-Seidel.

Exact: determinant $11$, so $x = \\frac{1}{11}\\begin{pmatrix} 3 & -1 \\\\ -1 & 4 \\end{pmatrix}\\begin{pmatrix} 1 \\\\ 2 \\end{pmatrix} = \\frac{1}{11}(1, 7) \\approx (0.0909, 0.6364)$.

Gauss-Seidel uses each fresh value immediately: $x_1^{(k+1)} = (1 - x_2^{(k)})/4$, then $x_2^{(k+1)} = (2 - x_1^{(k+1)})/3$. Starting from $(0,0)$:

| step | $x_1$ | $x_2$ |
|---|---|---|
| 1 | 0.25 | 0.58333 |
| 2 | 0.10417 | 0.63194 |
| 3 | 0.09201 | 0.63599 |
| 4 | 0.09100 | 0.63633 |

The iterates approach $(0.0909, 0.6364)$. Convergence is guaranteed because $A$ is strictly diagonally dominant: $4 > 1$ and $3 > 1$.

Now a warning about conditioning. For $B = \\begin{pmatrix} 1 & 1 \\\\ 1 & 1.0001 \\end{pmatrix}$ and $b = (2, 2.0001)$, the solution is $x = (1,1)$. Change only the last digit to $b = (2, 2.0002)$ and the solution becomes $(0, 2)$: a relative change of about $5 \\times 10^{-5}$ in the data produced a 100% change in the answer. The condition number is roughly $4 \\times 10^{4}$, so about four digits are lost. The matrix is not singular, but numerically it behaves almost like one: its rows are nearly equal.

**Lesson.** Diagonal dominance buys convergence; the condition number measures how much you should trust the answer. Iterative convergence depends on the matrix, not on $b$.`,
      },
      {
        title: "Markov chain convergence and its rate",
        body: `Track the 2-state chain $P = \\begin{pmatrix} 0.9 & 0.2 \\\\ 0.1 & 0.8 \\end{pmatrix}$ from $x_0 = (1, 0)$.

Iterate: $x_1 = (0.9, 0.1)$, $x_2 = (0.83, 0.17)$, $x_3 = (0.781, 0.219)$, and the mass slowly leaves state 0.

Stationary distribution: solve $P\\pi = \\pi$, i.e. $0.1\\pi_0 = 0.2\\pi_1$, so $\\pi_0 = 2\\pi_1$ and, since $\\pi_0 + \\pi_1 = 1$, $\\pi = (2/3, 1/3)$.

Why the iterates converge: the eigenvalues of $P$ are 1 and $0.9 + 0.8 - 1 = 0.7$. More directly,
$x_k - \\pi = 0.7^{k}(x_0 - \\pi) = 0.7^{k}(1/3, -1/3)$,
so after five steps $x_5 = (2/3, 1/3) + 0.16807(1/3, -1/3) \\approx (0.7227, 0.2773)$. The error shrinks by the factor $0.7$ per step, exactly the second eigenvalue.

\`\`\`widget
{"kind":"markov"}
\`\`\`

**Try it.** In the lab, set the sliders to $a = 0.1$, $b = 0.2$ and press Step; compare the displayed values with the table above. Then try "Absorbing": $P = I$, every vector is stationary, and the limit depends on the starting point.

**Lesson.** For a regular chain the limit is independent of the start: $P^{k} \\to$ a matrix with every column equal to $\\pi$. The rate is the largest eigenvalue below 1 in absolute value.`,
      },
      {
        title: "SVD of a symmetric 2 × 2 matrix and rank-1 approximation",
        body: `Compute the SVD of $A = \\begin{pmatrix} 3 & 1 \\\\ 1 & 3 \\end{pmatrix}$ and its best rank-1 approximation.

$A^{T}A = \\begin{pmatrix} 10 & 6 \\\\ 6 & 10 \\end{pmatrix}$, whose eigenvalues are $16$ and $4$ (trace 20, determinant 64), with eigenvectors $q_1 = \\frac{1}{\\sqrt2}(1,1)$ and $q_2 = \\frac{1}{\\sqrt2}(1,-1)$. Hence $\\sigma_1 = 4$, $\\sigma_2 = 2$, and $V = Q = \\frac{1}{\\sqrt2}\\begin{pmatrix} 1 & 1 \\\\ 1 & -1 \\end{pmatrix}$.

Since $A$ is symmetric, $U = V$ as well ($Av_i = \\sigma_i v_i$ up to sign here), so
$A = Q\\begin{pmatrix} 4 & 0 \\\\ 0 & 2 \\end{pmatrix}Q^{T}$.
Check: $Q\\operatorname{diag}(4,2)Q^{T} = \\begin{pmatrix} 3 & 1 \\\\ 1 & 3 \\end{pmatrix}$. ✓ (For a symmetric matrix, singular values are $|\\lambda_i|$: here $|\\lambda| = 4, 2$.)

Derived quantities: rank 2, $\\lVert A \\rVert_2 = 4$, $\\lVert A \\rVert_F = \\sqrt{16 + 4} = \\sqrt{20}$, $\\kappa_2 = 4/2 = 2$.

Best rank-1 approximation by Eckart–Young: $A_1 = \\sigma_1 u_1v_1^{T} = 4 \\cdot \\frac{1}{2}\\begin{pmatrix} 1 & 1 \\\\ 1 & 1 \\end{pmatrix} = \\begin{pmatrix} 2 & 2 \\\\ 2 & 2 \\end{pmatrix}$.

The error is $A - A_1 = \\begin{pmatrix} 1 & -1 \\\\ -1 & 1 \\end{pmatrix}$, whose 2-norm is 2 $= \\sigma_2$ and whose Frobenius norm is also 2. No rank-1 matrix can do better: the error norm equals the discarded singular value.

**Lesson.** Singular values are nonnegative square roots of eigenvalues of $A^{T}A$; truncation gives the provably best low-rank compression, which is why SVD underlies PCA, compression and latent-factor models.`,
      },
      {
        title: "The invertibility web on a singular 3 × 3 matrix",
        body: `Run the invertibility web on $A = \\begin{pmatrix} 1 & 2 & 3 \\\\ 2 & 4 & 6 \\\\ 1 & 1 & 1 \\end{pmatrix}$.

Row 2 is twice row 1, so the rows are dependent and $\\det A = 0$. Hence: singular, no inverse, rank $< 3$, columns dependent, $0$ is an eigenvalue, $N(A) \\neq \\{0\\}$, and $Ax = b$ cannot be uniquely solvable for every $b$.

Rank: rows 1 and 3 are independent, so $r = 2$ and nullity $= 3 - 2 = 1$. The eigenvalues are $0$ and the roots of $\\lambda^{2} - 6\\lambda - 4 = 0$ (trace 6; the sum of the principal $2 \\times 2$ minors is $0 - 2 - 2 = -4$), namely $3 \\pm \\sqrt{13}$.

Consistency depends on $b$. The column space satisfies the relation "second coordinate = 2 × first coordinate" (because row 2 = 2 row 1, the left null vector is $(2,-1,0)$ dotted with the columns ... concretely every column has $b_2 = 2b_1$). Therefore:

- $b = (1,2,5)$: $2 = 2\\cdot1$, consistent. Solve: $x_1 + 2x_2 + 3x_3 = 1$, $x_1 + x_2 + x_3 = 5$. Subtracting gives $x_2 + 2x_3 = -4$, so $x_2 = -4 - 2x_3$ and $x_1 = 9 + x_3$. Solution set $(9,-4,0) + t(1,-2,1)$: infinitely many.
- $b = (1,0,0)$: $0 \\neq 2 \\cdot 1$, inconsistent; no solution.
- $b = 0$: the null space, a line.

**Lesson.** $\\det A = 0$ settles *uniqueness* but not *existence*: a singular system can have no solution or infinitely many. Rank of $A$ versus rank of $[A \\mid b]$ makes the distinction.`,
      },
      {
        title: "Kernel, image and a non-subspace",
        body: `Let $T(x,y,z) = (x + y - z,\\ 2x - y + z)$. Find the kernel and image, and verify rank–nullity.

The matrix is $M = \\begin{pmatrix} 1 & 1 & -1 \\\\ 2 & -1 & 1 \\end{pmatrix}$.

**Kernel.**
$x + y - z = 0$,
$2x - y + z = 0$.
Adding the equations: $3x = 0$, so $x = 0$; then $y = z$. Hence
$\\ker T = \\{(0,t,t) : t \\in \\mathbb{R}\\} = \\operatorname{span}\\{(0,1,1)\\}$, dimension 1.

**Image.** It is the column space of $M$: spanned by $(1,2)$, $(1,-1)$, $(-1,1)$. The last is the negative of the second, and the first two are independent, so a basis is $\\{(1,2), (1,-1)\\}$, dimension 2. The image is all of $\\mathbb{R}^2$ here.

**Rank–nullity.** $2 + 1 = 3$, the number of input coordinates. ✓

**Why the kernel is a subspace.** $T(0,0,0) = (0,0)$, so $0 \\in \\ker T$. If $T(u) = 0$ and $T(w) = 0$, linearity gives $T(u + w) = T(u) + T(w) = 0$ and $T(cu) = cT(u) = 0$. Closed under addition and scaling, nonempty: a subspace.
(Similarly the image is a subspace: it contains $0$ and is closed under the same operations.)

**Lesson.** Kernel = null space, image = column space. With $n$ inputs: $\\dim\\ker T + \\dim\\operatorname{im} T = n$. A map is injective exactly when its kernel is $\\{0\\}$, and surjective exactly when its rank is the dimension of the codomain.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). Let $A$ be a $4 \\times 6$ matrix with rank 3. What is the dimension of its null space?

(A) 2
(B) 3
(C) 4
(D) 1`,
        answer: `The correct choice is **(B): 3**.

Rank–nullity for an $m \\times n$ matrix: $\\operatorname{rank} A + \\operatorname{nullity} A = n$. Here $n = 6$ columns and rank $= 3$, so nullity $= 6 - 3 = 3$.

What the other numbers mean: the left null space has dimension $m - r = 4 - 3 = 1$, and the row space and column space both have dimension 3. Option (C) 4 is the number of rows, a classic mix-up; option (D) 1 is the left nullity.

Trap: nullity counts free variables (columns without pivots), not rows minus pivots. In elimination, 3 pivot columns leave 3 free columns.`,
      },
      {
        question: `GATE-style MCQ (1 mark). $A$ is a $3 \\times 3$ matrix with $\\det A = 2$. What is $\\det(2A)$?

(A) 4
(B) 6
(C) 16
(D) 12`,
        answer: `The correct choice is **(C): 16**.

Scaling the whole matrix by 2 multiplies each of the 3 rows by 2, and each row scaling multiplies the determinant by 2: $\\det(2A) = 2^{3}\\det A = 8 \\cdot 2 = 16$.

In general $\\det(cA) = c^{n}\\det A$ for an $n \\times n$ matrix. Option (A) forgets the exponent entirely, and (B) 6 is $3 \\cdot 2$, as if only one row were scaled.

Trap: distinguish $\\det(2A)$ from $\\det(2I) \\cdot \\det A$; they happen to agree here because $\\det(2I) = 8$ for $n = 3$, but the row argument is what generalises.`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which of the following matrices is diagonalisable over $\\mathbb{R}$?

(A) $\\begin{pmatrix} 1 & 1 \\\\ 0 & 1 \\end{pmatrix}$
(B) $\\begin{pmatrix} 2 & 1 \\\\ 1 & 2 \\end{pmatrix}$
(C) $\\begin{pmatrix} 0 & -1 \\\\ 1 & 0 \\end{pmatrix}$
(D) $\\begin{pmatrix} 2 & 1 \\\\ 0 & 2 \\end{pmatrix}$`,
        answer: `The correct choice is **(B)**.

- **(A)** has eigenvalue 1 twice, but $A - I = \\begin{pmatrix} 0 & 1 \\\\ 0 & 0 \\end{pmatrix}$ has nullity 1: geometric multiplicity 1 < algebraic 2, so it is defective.
- **(B)** is real symmetric, so by the spectral theorem it is orthogonally diagonalisable: eigenvalues 3 and 1 with perpendicular eigenvectors $(1,1)$ and $(1,-1)$.
- **(C)** is a 90° rotation. Its characteristic polynomial is $\\lambda^{2} + 1$, with eigenvalues $\\pm i$: no real eigenvalues, so not diagonalisable over $\\mathbb{R}$ (it is over $\\mathbb{C}$).
- **(D)** is a shear-type Jordan block with eigenvalue 2 repeated and only one eigenvector: defective.

Trap: "it has 2 eigenvalues counting multiplicity" does not imply diagonalisable. The test is whether there are $n$ independent eigenvectors, i.e. geometric multiplicity equals algebraic multiplicity for every eigenvalue.`,
      },
      {
        question: `GATE-style MCQ (1 mark). $A = \\begin{pmatrix} 0 & 1 \\\\ 1 & 0 \\end{pmatrix}$. Which statement about an $LU$ factorisation with unit lower-triangular $L$ is correct?

(A) $A = LU$ with $L = I$ and $U = A$
(B) $A = LU$ exists because $\\det A \\neq 0$
(C) $A = LU$ without row exchanges fails at the first pivot, but $PA = LU$ works after swapping the two rows
(D) No factorisation is possible because $A$ is singular`,
        answer: `The correct choice is **(C)**.

Without pivoting, elimination needs a nonzero first pivot $a_{11}$, but here $a_{11} = 0$. You cannot produce a unit lower-triangular $L$ and upper-triangular $U$ with $A = LU$ in that order (try it: $u_{11} = 0$ would force the first column of $A$ to be zero).

With a row exchange $P = \\begin{pmatrix} 0 & 1 \\\\ 1 & 0 \\end{pmatrix}$, $PA = \\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\end{pmatrix} = I$, so $L = I$, $U = I$ and $PA = LU$ holds.

(A) is false because $A$ is not upper triangular. (B) is a classic false implication: invertibility does not guarantee an LU without pivoting; it only guarantees $PA = LU$ with partial pivoting. (D) is false: $\\det A = -1 \\neq 0$, so $A$ is invertible.

Trap: LU with pivoting always exists for invertible matrices; plain LU needs nonzero leading principal minors.`,
      },
      {
        question: `GATE-style MCQ (1 mark). $A$ is an $m \\times n$ matrix with $m > n$ and full column rank, and $\\hat{x}$ minimises $\\lVert Ax - b \\rVert_2$. Which statement is TRUE?

(A) The residual $b - A\\hat{x}$ is orthogonal to the column space of $A$, and $A^{T}A\\hat{x} = A^{T}b$
(B) $A^{T}A$ is singular, so $\\hat{x}$ is not unique
(C) $A\\hat{x} = b$ always
(D) $\\hat{x}$ minimises the 1-norm of the residual`,
        answer: `The correct choice is **(A)**.

The least-squares problem is "project $b$ onto the column space $C(A)$". At the minimiser the residual is perpendicular to every column: $A^{T}(b - A\\hat{x}) = 0$, which rearranges to the normal equations $A^{T}A\\hat{x} = A^{T}b$.

Full column rank makes $A^{T}A$ (an $n \\times n$ matrix) invertible, so $\\hat{x} = (A^{T}A)^{-1}A^{T}b$ is unique, and (B) is false. (C) is false whenever $b \\notin C(A)$, which is typical when $m > n$. (D) is false: the method is defined by the 2-norm; the 1-norm minimiser is a different (median-like) estimator.

Trap: the residual is orthogonal to $C(A)$, not to $\\hat{x}$, and it is generally nonzero.`,
      },
      {
        question: `GATE-style MCQ (1 mark). A 2-state Markov chain has transition matrix $P = \\begin{pmatrix} 0.5 & 0.4 \\\\ 0.5 & 0.6 \\end{pmatrix}$ (columns sum to 1). Its stationary distribution $\\pi$ is:

(A) $(0.5, 0.5)$
(B) $(4/9, 5/9)$
(C) $(5/9, 4/9)$
(D) $(0.4, 0.6)$`,
        answer: `The correct choice is **(B): $(4/9, 5/9)$**.

Solve $P\\pi = \\pi$: $0.5\\pi_0 + 0.4\\pi_1 = \\pi_0$, so $0.4\\pi_1 = 0.5\\pi_0$, i.e. $\\pi_0 : \\pi_1 = 4 : 5$. Normalising gives $(4/9, 5/9)$.

Check: $P\\pi = (0.5 \\cdot 4/9 + 0.4 \\cdot 5/9,\\ 0.5 \\cdot 4/9 + 0.6 \\cdot 5/9) = (2/9 + 2/9,\\ 2/9 + 3/9) = (4/9, 5/9)$. ✓

The general 2-state formula for $\\begin{pmatrix} 1-a & b \\\\ a & 1-b \\end{pmatrix}$ is $\\pi = (b, a)/(a+b)$; here $a = 0.5$, $b = 0.4$.

Trap: $(0.5, 0.5)$ is uniform, but $P$ is not symmetric; $(0.4, 0.6)$ is a row of $P$, not its stationary vector. And $(5/9, 4/9)$ swaps the coordinates.`,
      },
      {
        question: `GATE-style MCQ (1 mark). For a real $m \\times n$ matrix $A$, which statement is TRUE?

(A) Its singular values are the absolute values of its eigenvalues
(B) Its singular values are the square roots of the eigenvalues of $A^{T}A$
(C) It can always be diagonalised by an orthogonal matrix
(D) Its rank equals the number of nonzero eigenvalues`,
        answer: `The correct choice is **(B)**.

The singular values of $A$ are defined as $\\sigma_i = \\sqrt{\\lambda_i(A^{T}A)}$ (equivalently of $AA^{T}$), and they are always nonnegative.

Why the others fail:
- **(A)** is true only for normal matrices (symmetric ones in particular). Counterexample: $A = \\begin{pmatrix} 0 & 1 \\\\ 0 & 0 \\end{pmatrix}$ has both eigenvalues 0, but $A^{T}A = \\begin{pmatrix} 0 & 0 \\\\ 0 & 1 \\end{pmatrix}$ has a singular value 1.
- **(C)** is false for non-symmetric matrices: only normal matrices are orthogonally diagonalisable.
- **(D)** is false for rectangular matrices (eigenvalues are not even defined) and for defective matrices: the Jordan block $\\begin{pmatrix} 1 & 1 \\\\ 0 & 1 \\end{pmatrix}$ has one nonzero eigenvalue but rank 2.

Trap: singular values are not eigenvalues, and their squares are eigenvalues of $A^{T}A$, not of $A$.`,
      },
      {
        question: `GATE-style MCQ (1 mark). For which values of $k$ are the vectors $(1,0,1)$, $(0,1,1)$, $(1,1,k)$ linearly independent?

(A) Every real $k$
(B) All $k \\neq 2$
(C) All $k \\neq 0$
(D) Only $k = 2$`,
        answer: `The correct choice is **(B): all $k \\neq 2$**.

Put the vectors as columns of $\\begin{pmatrix} 1 & 0 & 1 \\\\ 0 & 1 & 1 \\\\ 1 & 1 & k \\end{pmatrix}$. Its determinant is
$1(1 \\cdot k - 1 \\cdot 1) - 0 + 1(0 \\cdot 1 - 1 \\cdot 1) = (k - 1) - 1 = k - 2$.
The vectors are independent exactly when the determinant is nonzero, i.e. $k \\neq 2$.

At $k = 2$: the third vector is $(1,1,2) = (1,0,1) + (0,1,1)$, so the set is dependent and spans only a plane.

Trap: independence is about the determinant/rank, not about whether individual entries are zero. $k = 0$ is perfectly independent.`,
      },
      {
        question: `GATE-style written question (2 marks). For which values of $k$ does the system
$x + y + z = 3$,
$x + 2y + 3z = 6$,
$x + 4y + kz = 12$
have (a) a unique solution, (b) no solution, (c) infinitely many solutions? Solve it in each consistent case.`,
        answer: `Eliminate on the augmented matrix:
$\\left[\\begin{array}{ccc|c} 1 & 1 & 1 & 3 \\\\ 1 & 2 & 3 & 6 \\\\ 1 & 4 & k & 12 \\end{array}\\right]$
with $R_2 \\leftarrow R_2 - R_1$ and $R_3 \\leftarrow R_3 - R_1$:
$\\left[\\begin{array}{ccc|c} 1 & 1 & 1 & 3 \\\\ 0 & 1 & 2 & 3 \\\\ 0 & 3 & k-1 & 9 \\end{array}\\right]$,
then $R_3 \\leftarrow R_3 - 3R_2$:
$\\left[\\begin{array}{ccc|c} 1 & 1 & 1 & 3 \\\\ 0 & 1 & 2 & 3 \\\\ 0 & 0 & k-7 & 0 \\end{array}\\right]$.

- **(a) Unique solution:** $k \\neq 7$, three pivots. From the bottom up: $(k-7)z = 0$, so $z = 0$; $y + 2z = 3$, so $y = 3$; $x + y + z = 3$, so $x = 0$. The solution is $(0,3,0)$.
- **(b) No solution:** never in this system: when $k = 7$ the last row is all zeros including the right side ($0 = 0$), not $0 = c$ with $c \\neq 0$.
- **(c) Infinitely many:** $k = 7$, rank $2 < 3$. With $z = t$: $y = 3 - 2t$, $x = 3 - y - t = t$. Solution set $(0,3,0) + t(1,-2,1)$.

Trap: you must reduce the augmented matrix, not just the coefficient matrix; consistency is decided by whether the augmented column gains a pivot.`,
      },
      {
        question: `GATE-style written question (2 marks). For $A = \\begin{pmatrix} 4 & 1 \\\\ 2 & 3 \\end{pmatrix}$, find $A^{5}$ using diagonalisation.`,
        answer: `Eigenvalues: $\\lambda^{2} - 7\\lambda + 10 = (\\lambda - 5)(\\lambda - 2)$, so $\\lambda = 5, 2$.

Eigenvectors: for 5, $(A - 5I) = \\begin{pmatrix} -1 & 1 \\\\ 2 & -2 \\end{pmatrix}$ gives $v_1 = (1,1)$; for 2, $(A - 2I) = \\begin{pmatrix} 2 & 1 \\\\ 2 & 1 \\end{pmatrix}$ gives $v_2 = (1,-2)$.

So $A = PDP^{-1}$ with $P = \\begin{pmatrix} 1 & 1 \\\\ 1 & -2 \\end{pmatrix}$, $D = \\begin{pmatrix} 5 & 0 \\\\ 0 & 2 \\end{pmatrix}$, and $P^{-1} = \\begin{pmatrix} 2/3 & 1/3 \\\\ 1/3 & -1/3 \\end{pmatrix}$ (since $\\det P = -3$).

Then $A^{5} = PD^{5}P^{-1}$ with $5^{5} = 3125$ and $2^{5} = 32$:
$A^{5} = \\frac{1}{3}\\begin{pmatrix} 1 & 1 \\\\ 1 & -2 \\end{pmatrix}\\begin{pmatrix} 2 \\cdot 3125 & 3125 \\\\ 2 \\cdot 32 & -32 \\end{pmatrix}$ ... more directly, multiply $PD^{5} = \\begin{pmatrix} 3125 & 32 \\\\ 3125 & -64 \\end{pmatrix}$ by $P^{-1}$:
row 1: $\\frac{1}{3}(3125 \\cdot 2 + 32 \\cdot 1,\\ 3125 \\cdot 1 - 32 \\cdot 1) = \\frac{1}{3}(6282, 3093) = (2094, 1031)$;
row 2: $\\frac{1}{3}(3125 \\cdot 2 - 64 \\cdot 1,\\ 3125 \\cdot 1 + 64 \\cdot 1) = \\frac{1}{3}(6186, 3189) = (2062, 1063)$.

So $A^{5} = \\begin{pmatrix} 2094 & 1031 \\\\ 2062 & 1063 \\end{pmatrix}$.

Check by repeated multiplication: $A^{2} = \\begin{pmatrix} 18 & 7 \\\\ 14 & 11 \\end{pmatrix}$, $A^{3} = \\begin{pmatrix} 86 & 39 \\\\ 78 & 47 \\end{pmatrix}$, $A^{4} = \\begin{pmatrix} 422 & 203 \\\\ 406 & 219 \\end{pmatrix}$, and $A^{5}$ as above. ✓

Trap: $D^{5}$ powers each eigenvalue, not the matrix; and the eigenvector matrix must be invertible (it is, because the eigenvalues are distinct).`,
      },
      {
        question: `GATE-style written question (2 marks). Let $A = \\begin{pmatrix} 1 & 1 & 1 \\\\ 1 & k & 1 \\\\ 1 & 1 & k \\end{pmatrix}$. Find $\\operatorname{rank} A$ for every real $k$, and state when $Ax = 0$ has a nontrivial solution.`,
        answer: `Compute the determinant:
$\\det A = 1(k^{2} - 1) - 1(k - 1) + 1(1 - k) = k^{2} - 1 - k + 1 + 1 - k = (k - 1)^{2}$.

- If $k \\neq 1$, then $\\det A \\neq 0$, so $A$ is invertible and $\\operatorname{rank} A = 3$. The only solution of $Ax = 0$ is $x = 0$.
- If $k = 1$, all three rows equal $(1,1,1)$, so $\\operatorname{rank} A = 1$ and nullity $= 3 - 1 = 2$. $Ax = 0$ becomes $x + y + z = 0$, with a two-parameter family of nonzero solutions, e.g. $(1,-1,0)$ and $(1,0,-1)$.

So a nontrivial solution exists exactly when $k = 1$.

Check the middle case: for $k = 1$ the determinant is 0, rank 1; for $k \\neq 1$ rank is 3. There is no $k$ giving rank 2: away from $k = 1$ the matrix is invertible, and at $k = 1$ all three rows coincide, so the rank drops all the way to 1.

Trap: rank can drop by more than 1 when a parameter makes several rows coincide; always test the value where the determinant vanishes rather than assuming rank $n - 1$.`,
      },
      {
        question: `GATE-style written question (2 marks).
(a) Find the projection of $v = (3,4)$ onto the line spanned by $u = (1,2)$.
(b) Find the projection of $b = (1,1,1)$ onto the column space of $A = \\begin{pmatrix} 1 & 0 \\\\ 0 & 1 \\\\ 1 & 1 \\end{pmatrix}$.`,
        answer: `**(a)** $\\operatorname{proj}_u(v) = \\frac{u \\cdot v}{u \\cdot u}u = \\frac{3 + 8}{1 + 4}(1,2) = \\frac{11}{5}(1,2) = (11/5, 22/5)$.
The residual is $v - \\operatorname{proj} = (4/5, -2/5)$, and $(4/5, -2/5) \\cdot (1,2) = 0$. ✓

**(b)** Normal equations $A^{T}A\\hat{x} = A^{T}b$:
$A^{T}A = \\begin{pmatrix} 1+1 & 1 \\\\ 1 & 1+1 \\end{pmatrix} = \\begin{pmatrix} 2 & 1 \\\\ 1 & 2 \\end{pmatrix}$, $A^{T}b = \\begin{pmatrix} 1+1 \\\\ 1+1 \\end{pmatrix} = \\begin{pmatrix} 2 \\\\ 2 \\end{pmatrix}$.
By symmetry $\\hat{x} = (2/3, 2/3)$, and the projection is $A\\hat{x} = (2/3, 2/3, 4/3)$.
Residual: $b - A\\hat{x} = (1/3, 1/3, -1/3)$, orthogonal to both columns: $1/3 - 1/3 = 0$ each. ✓

Trap: projection onto a set of columns is not the average of the columns; it requires solving the normal equations (or using an orthonormal basis).`,
      },
      {
        question: `GATE-style written question (2 marks). Find $P$, $L$ and $U$ with $PA = LU$ for $A = \\begin{pmatrix} 0 & 2 & 1 \\\\ 1 & 1 & 0 \\\\ 2 & 0 & 1 \\end{pmatrix}$ using partial pivoting.`,
        answer: `Start with $P = I$ and $L = I$.

**Column 1:** the largest magnitude is 2 in row 3, so swap $R_1 \\leftrightarrow R_3$ (in $A$, $P$ and the already-stored multipliers of $L$, of which there are none yet):
$A = \\begin{pmatrix} 2 & 0 & 1 \\\\ 1 & 1 & 0 \\\\ 0 & 2 & 1 \\end{pmatrix}$, $P = \\begin{pmatrix} 0 & 0 & 1 \\\\ 0 & 1 & 0 \\\\ 1 & 0 & 0 \\end{pmatrix}$.
Eliminate: $m_{21} = 1/2$, $m_{31} = 0$:
$A = \\begin{pmatrix} 2 & 0 & 1 \\\\ 0 & 1 & -1/2 \\\\ 0 & 2 & 1 \\end{pmatrix}$, $L = \\begin{pmatrix} 1 & 0 & 0 \\\\ 1/2 & 1 & 0 \\\\ 0 & 0 & 1 \\end{pmatrix}$.

**Column 2:** largest is 2 in row 3, so swap $R_2 \\leftrightarrow R_3$ in $A$, in $P$, and in the first column of $L$:
$A = \\begin{pmatrix} 2 & 0 & 1 \\\\ 0 & 2 & 1 \\\\ 0 & 1 & -1/2 \\end{pmatrix}$, $P = \\begin{pmatrix} 0 & 0 & 1 \\\\ 1 & 0 & 0 \\\\ 0 & 1 & 0 \\end{pmatrix}$, $L = \\begin{pmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 1/2 & 0 & 1 \\end{pmatrix}$.
Eliminate: $m_{32} = 1/2$:
$A = \\begin{pmatrix} 2 & 0 & 1 \\\\ 0 & 2 & 1 \\\\ 0 & 0 & -1 \\end{pmatrix}$, $L = \\begin{pmatrix} 1 & 0 & 0 \\\\ 0 & 1 & 0 \\\\ 1/2 & 1/2 & 1 \\end{pmatrix}$.

So $U = \\begin{pmatrix} 2 & 0 & 1 \\\\ 0 & 2 & 1 \\\\ 0 & 0 & -1 \\end{pmatrix}$ and $P$, $L$ as above. Verify: $PA$ permutes the rows of $A$ to $(R_3, R_1, R_2) = \\begin{pmatrix} 2 & 0 & 1 \\\\ 0 & 2 & 1 \\\\ 1 & 1 & 0 \\end{pmatrix}$, and $LU$ equals that. ✓ Also $\\det A = \\det P \\cdot \\det L \\cdot \\det U = (-1)(1)(-4) = 4$.

Trap: when swapping rows, you must swap the already-computed multipliers in $L$ as well, and update $P$; forgetting this breaks $PA = LU$.`,
      },
      {
        question: `GATE-style written question (2 marks). Classify each quadratic form as positive definite, positive semidefinite, indefinite or negative definite:
(i) $Q_1(x,y) = x^{2} + 4xy + y^{2}$
(ii) $Q_2(x,y) = 2x^{2} + 2xy + 2y^{2}$
(iii) $Q_3(x,y) = x^{2} + 2xy + y^{2}$`,
        answer: `Write each as $x^{T}Ax$ with $A$ symmetric ($b$ is half the cross coefficient).

**(i)** $A = \\begin{pmatrix} 1 & 2 \\\\ 2 & 1 \\end{pmatrix}$: trace 2, determinant $-3$, eigenvalues 3 and $-1$. **Indefinite.** Witness: $Q_1(1,-1) = 1 - 4 + 1 = -2 < 0$, while $Q_1(1,1) = 6 > 0$.

**(ii)** $A = \\begin{pmatrix} 2 & 1 \\\\ 1 & 2 \\end{pmatrix}$: eigenvalues 3 and 1, both positive. **Positive definite** (leading minors $2 > 0$, $3 > 0$).

**(iii)** $A = \\begin{pmatrix} 1 & 1 \\\\ 1 & 1 \\end{pmatrix}$: eigenvalues 2 and 0, determinant 0. **Positive semidefinite but not definite**: $Q_3 = (x+y)^{2} \\ge 0$, and $Q_3(1,-1) = 0$ with $(1,-1) \\neq 0$.

Trap: positive diagonal entries do not imply positive definite (see (i)); you need eigenvalues or the leading-minor test, and semidefinite allows zero eigenvalues.`,
      },
      {
        question: `GATE-style written question (2 marks). (a) For $A = \\begin{pmatrix} 4 & 1 \\\\ 1 & 3 \\end{pmatrix}$, do Jacobi and Gauss–Seidel converge? (b) For $B = \\begin{pmatrix} 1 & 2 \\\\ 2 & 1 \\end{pmatrix}$, do they? Compute spectral radii where possible.`,
        answer: `**(a)** $A$ is strictly diagonally dominant ($4 > 1$, $3 > 1$), so both methods converge for any start. Check the radii: the Jacobi matrix is $-D^{-1}(L+U) = \\begin{pmatrix} 0 & -1/4 \\\\ -1/3 & 0 \\end{pmatrix}$, with eigenvalues $\\pm 1/\\sqrt{12} \\approx \\pm 0.289$, radius $0.289$ (converges). The Gauss–Seidel matrix has spectral radius $(1/\\sqrt{12})^{2} = 1/12 \\approx 0.083$ (converges faster here).

**(b)** $B$ is not diagonally dominant ($1 < 2$). Jacobi matrix $-D^{-1}(L+U) = \\begin{pmatrix} 0 & -2 \\\\ -2 & 0 \\end{pmatrix}$ has eigenvalues $\\pm 2$, radius $2 > 1$: **diverges**. Gauss–Seidel: $D - L = \\begin{pmatrix} 1 & 0 \\\\ 2 & 1 \\end{pmatrix}$, $U = \\begin{pmatrix} 0 & 2 \\\\ 0 & 0 \\end{pmatrix}$, so $-(D-L)^{-1}U = -\\begin{pmatrix} 1 & 0 \\\\ -2 & 1 \\end{pmatrix}\\begin{pmatrix} 0 & 2 \\\\ 0 & 0 \\end{pmatrix} = \\begin{pmatrix} 0 & -2 \\\\ 0 & 4 \\end{pmatrix}$ with eigenvalues 0 and 4, radius $4 > 1$: **diverges**.

Trap: diagonal dominance is sufficient, not necessary, and it can fail while a method still converges; when it fails you must compute the spectral radius. Also convergence does not depend on the right-hand side.`,
      },
      {
        question: `GATE-style written question (2 marks). Apply power iteration to $A = \\begin{pmatrix} 2 & 1 \\\\ 1 & 2 \\end{pmatrix}$ starting from $x_0 = (1,0)$.
(a) Compute $x_1$ and $x_2$ (normalised).
(b) What is the expected limit and how fast does it converge?
(c) What happens if $x_0 = (1,-1)$ instead?`,
        answer: `**(a)** $Ax_0 = (2,1)$, $\\lVert (2,1) \\rVert = \\sqrt5$, so $x_1 = (2/\\sqrt5, 1/\\sqrt5) \\approx (0.894, 0.447)$.
$Ax_1 = (2 \\cdot 0.894 + 0.447,\\ 0.894 + 2 \\cdot 0.447) = (2.236, 1.789)$, norm $\\approx 2.863$, so $x_2 \\approx (0.781, 0.625)$.

**(b)** Eigenvalues 3 and 1 with eigenvectors $(1,1)$ and $(1,-1)$. Since $|3| > |1|$, power iteration converges to $(1,1)/\\sqrt2$, and the Rayleigh quotient converges to 3. The error shrinks by the ratio $|\\lambda_2/\\lambda_1| = 1/3$ per step, which matches the observed movement from $(0.894, 0.447)$ toward $(0.707, 0.707)$.

**(c)** $(1,-1)$ is exactly the eigenvector for $\\lambda = 1$, so it never changes: $Ax_0 = (1,-1)$. Power iteration converges to the dominant eigenvector only when the starting vector has a nonzero component along it; here that component is zero. In floating point, roundoff would eventually reintroduce a tiny component, and the iterate would slowly drift toward $(1,1)$, but the exact arithmetic stays put.

Trap: the method finds the *dominant* eigenvalue, not the eigenvalue closest to the starting guess, and it fails silently when the start is orthogonal to the dominant eigenspace.`,
      },
      {
        question: `GATE-style written question (2 marks). For $A = \\begin{pmatrix} 1 & 2 \\\\ 2 & 1 \\end{pmatrix}$:
(a) find its eigenvalues and singular values;
(b) compute $\\lVert A \\rVert_2$, $\\lVert A \\rVert_F$ and the condition number;
(c) give the best rank-1 approximation.`,
        answer: `**(a)** Eigenvalues: $\\lambda^{2} - 2\\lambda - 3 = 0$, so $\\lambda = 3, -1$.
Singular values: $A^{T}A = A^{2} = \\begin{pmatrix} 5 & 4 \\\\ 4 & 5 \\end{pmatrix}$ has eigenvalues 9 and 1, so $\\sigma = 3, 1$. For a symmetric matrix the singular values are $|\\lambda|$: $|3| = 3$ and $|-1| = 1$. ✓ (Note the negative eigenvalue becomes positive as a singular value.)

**(b)** $\\lVert A \\rVert_2 = \\sigma_{\\max} = 3$; $\\lVert A \\rVert_F = \\sqrt{9 + 1} = \\sqrt{10}$; $\\kappa_2 = \\sigma_{\\max}/\\sigma_{\\min} = 3$.

**(c)** The top singular pair is $\\sigma_1 = 3$ with $u_1 = v_1 = (1,1)/\\sqrt2$ (eigenvector for 3), so
$A_1 = 3u_1u_1^{T} = \\frac{3}{2}\\begin{pmatrix} 1 & 1 \\\\ 1 & 1 \\end{pmatrix} = \\begin{pmatrix} 1.5 & 1.5 \\\\ 1.5 & 1.5 \\end{pmatrix}$.
The error is $A - A_1 = \\begin{pmatrix} -0.5 & 0.5 \\\\ 0.5 & -0.5 \\end{pmatrix}$, whose 2-norm is $1 = \\sigma_2$, the Eckart–Young bound. ✓

Trap: do not use eigenvalues directly for singular values unless the matrix is normal/symmetric; here $|-1|$ happens to work, but the general recipe is $\\sigma_i = \\sqrt{\\lambda_i(A^{T}A)}$.`,
      },
      {
        question: `GATE-style written question (2 marks). $T(x,y,z) = (x - y,\\ y - z)$.
(a) Find $\\ker T$ and a basis for it.
(b) Find a basis for the image and its dimension.
(c) Verify rank–nullity.
(d) Is $W = \\{(x,y,z) : xyz = 0\\}$ a subspace of $\\mathbb{R}^3$? Justify.`,
        answer: `The matrix of $T$ is $\\begin{pmatrix} 1 & -1 & 0 \\\\ 0 & 1 & -1 \\end{pmatrix}$.

**(a)** Solve $x - y = 0$ and $y - z = 0$: $x = y = z$. So $\\ker T = \\{(t,t,t)\\} = \\operatorname{span}\\{(1,1,1)\\}$, dimension 1.

**(b)** The image is the column space: columns $(1,0)$, $(-1,1)$, $(0,-1)$. The first two are independent and the third is their sum ... check: $(1,0) - (-1,1) = (2,-1) \\neq (0,-1)$; actually $(0,-1) = (1,0) + (-1,1)$? $(1,0) + (-1,1) = (0,1)$, so $(0,-1) = -[(1,0) + (-1,1)]$. Either way, the first two columns are independent, so the image is $\\mathbb{R}^2$ with basis $\\{(1,0),(-1,1)\\}$ and dimension 2.

**(c)** $\\dim\\ker + \\dim\\operatorname{im} = 1 + 2 = 3$, the number of input coordinates. ✓

**(d)** No. $W$ contains $(1,0,0)$ and $(0,1,0)$, but their sum $(1,1,0)$ is in $W$; take instead $(1,0,1) \\in W$ and $(0,1,0) \\in W$: their sum is $(1,1,1) \\notin W$ since $1 \\cdot 1 \\cdot 1 = 1 \\neq 0$. So $W$ is not closed under addition. (It is also not homogeneous in a useful way: $(1,0,1)$ is in $W$ but $2(1,0,1)$ is too; the failure is addition.)

Trap: "contains 0 and looks symmetric" is not enough; check closure explicitly or identify the set as a known null space/span.`,
      },
    ],
    cheat: [
      `Vector space: closed under addition and scalar multiplication and contains 0. Subspace test: 0 ∈ W, and u, v ∈ W ⇒ u + v ∈ W and cu ∈ W. An intersection of subspaces is a subspace; a union usually is not.`,
      `Independence: c₁v₁ + … + cₖvₖ = 0 forces every cᵢ = 0, equivalently the matrix of columns has rank k. n vectors in Rⁿ are a basis iff det ≠ 0. Dimensions: Rⁿ is n, m×n matrices are mn, polynomials of degree ≤ d are d + 1.`,
      `AB means apply B, then A. (AB)ᵀ = BᵀAᵀ, (AB)⁻¹ = B⁻¹A⁻¹. AB ≠ BA in general, and AB = 0 does not imply A = 0 or B = 0.`,
      `2×2 inverse: (1/(ad − bc))·[[d, −b], [−c, a]]. Invertible ⇔ det ≠ 0 ⇔ rank n ⇔ columns independent ⇔ Ax = 0 has only x = 0 ⇔ Ax = b is uniquely solvable for every b ⇔ 0 is not an eigenvalue.`,
      `Elimination reads everything: rank = pivots; nullity = n − rank = free columns; Ax = b is consistent iff there is no pivot in the augmented column; unique iff also rank = n; otherwise the solutions are particular + null space.`,
      `Rank–nullity: rank A + nullity A = n, and rank A + dim N(Aᵀ) = m. rank A = rank Aᵀ = rank AᵀA = rank AAᵀ. Four subspaces C(A), N(A), C(Aᵀ), N(Aᵀ) have dimensions r, n − r, r, m − r; row space ⊥ null space, column space ⊥ left null space.`,
      `Determinants: 2×2 is ad − bc; triangular = product of the diagonal. det(AB) = det A det B, det(Aᵀ) = det A, det(cA) = cⁿ det A, det(A⁻¹) = 1/det A, det(Aᵏ) = (det A)ᵏ, det(adj A) = (det A)ⁿ⁻¹. A row swap flips the sign; adding a multiple of a row changes nothing. det A = Πλᵢ and tr A = Σλᵢ.`,
      `Eigen: Av = λv with v ≠ 0, so det(A − λI) = 0. Triangular matrices expose eigenvalues on the diagonal. A, Aᵀ and similar matrices share eigenvalues. λ of A gives λᵏ for Aᵏ, 1/λ for A⁻¹ (λ ≠ 0) and p(λ) for p(A). Eigenvectors for distinct eigenvalues are independent, and orthogonal when A is symmetric.`,
      `Diagonalisable ⇔ n independent eigenvectors ⇔ A = PDP⁻¹ ⇔ geometric multiplicity = algebraic multiplicity for every λ. Distinct eigenvalues are sufficient. Defective example: [[1,1],[0,1]]. Then Aᵏ = PDᵏP⁻¹.`,
      `Real symmetric: all eigenvalues are real and there is an orthonormal eigenbasis, A = QΛQᵀ. Positive definite ⇔ every λ > 0 ⇔ every leading principal minor > 0. In eigen-coordinates xᵀAx = Σλᵢuᵢ², and the Rayleigh quotient lies between λmin and λmax.`,
      `LU: A = LU with unit lower L; with partial pivoting PA = LU. det A = det P · Πuᵢᵢ. Cost n³/3 once, then O(n²) per new b via forward and back substitution. Cholesky A = LLᵀ for symmetric positive definite A; LDLᵀ for symmetric A.`,
      `Projection onto a line u: (u·v / u·u)u. Onto C(A) with full column rank: P = A(AᵀA)⁻¹Aᵀ. Least squares: AᵀAx = Aᵀb, residual b − Ax ⊥ C(A). Fit y = a + bx with [[n, Σx], [Σx, Σx²]]·[a, b]ᵀ = [Σy, Σxy]ᵀ.`,
      `Norms: ||x||₂ = √Σxᵢ²; induced ||A||₂ = σmax. κ(A) = ||A||·||A⁻¹|| = σmax/σmin bounds the relative error amplification. Nearly equal rows make a matrix ill-conditioned even with a perfectly ordinary determinant.`,
      `Iterative methods with A = D − L − U: Jacobi x₊ = D⁻¹(b + (L+U)x); Gauss–Seidel x₊ = (D−L)⁻¹(b + Ux). They converge from every start iff the spectral radius of the iteration matrix is < 1; strict diagonal dominance is sufficient. Convergence does not depend on b or the start.`,
      `Power iteration x₊ = Ax/||Ax|| converges to the dominant eigenvector when |λ₁| > |λ₂| and the start has a component along it; the rate is |λ₂/λ₁| and the Rayleigh quotient converges to λ₁.`,
      `Markov: nonnegative entries with columns summing to 1. Stationary π = Pπ is the eigenvector for 1. A regular chain has Pᵏ → a matrix with every column π, with rate |λ₂|ᵏ. Two states P = [[1−a, b], [a, 1−b]]: π = (b, a)/(a + b), λ₂ = 1 − a − b. Periodic P = [[0,1],[1,0]] has π but does not converge.`,
      `SVD: A = UΣVᵀ with σᵢ = √λᵢ(AᵀA) ≥ 0. rank = number of nonzero σ; ||A||₂ = σ₁; ||A||F = √Σσᵢ²; κ = σ₁/σmin. The best rank-k approximation truncates the SVD (Eckart–Young). The pseudoinverse A⁺ = VΣ⁺Uᵀ gives the minimum-norm least-squares solution.`,
      `For m×n: rank ≤ min(m, n). If m < n the null space is nonzero (more unknowns than equations). Full column rank makes AᵀA invertible and Ax = b have at most one solution; full row rank makes AAᵀ invertible and Ax = b always solvable.`,
      `Orthogonal Q: QᵀQ = I, Q⁻¹ = Qᵀ, ||Qx|| = ||x||, dot products and angles preserved, |det Q| = 1. Similar matrices P⁻¹AP share determinant, trace, rank, characteristic polynomial and eigenvalues.`,
      `Trace: tr(AB) = tr(BA), tr(A + B) = tr A + tr B, tr(Aᵀ) = tr A, tr(P⁻¹AP) = tr A; eigenvalues sum to the trace. Cayley–Hamilton: the characteristic polynomial kills the matrix, p(A) = 0.`,
      `Quick numbers: eigenvalues of [[a, b], [b, a]] are a ± b; of [[a, 1], [0, a]] just a; a rotation by θ has cos θ ± i sin θ. A 2×2 matrix with proportional rows has det 0, eigenvalues 0 and the trace.`,
      `Exam discipline: decide whether the question is about existence (rank A versus rank [A|b]), uniqueness (rank = n), invariance (what row operations or similarity preserve), or optimisation (least squares, eigenvalues, singular values) before computing anything.`,
    ],
    recap: `Linear algebra is one subject with three languages: tables of numbers, functions on vectors, and systems of equations. The chapter's spine is the translation between them. Span and independence tell you how many directions a set carries; a basis makes that count precise; rank is the same count for a matrix, and rank–nullity splits the n input directions into those that survive (rank) and those that collapse into the null space.

Elimination is the universal computation. It solves systems, exposes rank, produces bases for the four subspaces, and, when you keep the multipliers, gives LU factorisation. Determinants package the square case into one number measuring volume scaling and detecting collapse; the invertibility web then lists a dozen conditions that all say the same thing. Eigenvalues find the directions a map only stretches, diagonalisation turns powers into scalar powers, and symmetric matrices add orthogonality and definite quadratic forms.

The applied half of the chapter is about what to do when things are not exact or not square. Least squares projects onto column spaces and solves the normal equations; condition numbers tell you how much to trust the answer; iterative methods trade exactness for speed and require a spectral-radius check. Markov chains and power iteration study repeated multiplication, and the SVD generalises eigenvalues to every matrix, giving rank, norms, conditioning and optimal low-rank compression from a single factorisation. If you remember one question to ask a matrix, ask which of these structures the problem is really about: directions, solutions, invariants or optimisation.`,
    code: {
      title: "Linear algebra as executable checks",
      language: "python",
      code: `"""Linear algebra of the chapter, run as executable checks.

Pure standard library (fractions + math), so it runs anywhere: exact row
reduction, determinant, LU with pivoting, least squares, eigenvalues of 2x2
matrices, Markov iteration, power iteration and 2x2 singular values.
"""
from fractions import Fraction as F
import math


def rref(rows):
    """Gauss-Jordan over the rationals: returns (reduced matrix, pivot columns)."""
    A = [[F(v) for v in row] for row in rows]
    m, n = len(A), len(A[0])
    pivots, r = [], 0
    for c in range(n):
        p = next((i for i in range(r, m) if A[i][c] != 0), None)
        if p is None:
            continue
        A[r], A[p] = A[p], A[r]
        pivot = A[r][c]
        A[r] = [v / pivot for v in A[r]]
        for i in range(m):
            if i != r and A[i][c] != 0:
                factor = A[i][c]
                A[i] = [v - factor * w for v, w in zip(A[i], A[r])]
        pivots.append(c)
        r += 1
    return A, pivots


def det(rows):
    """Determinant by elimination, tracking row swaps."""
    A = [[F(v) for v in row] for row in rows]
    n, value = len(A), F(1)
    for c in range(n):
        p = next((i for i in range(c, n) if A[i][c] != 0), None)
        if p is None:
            return F(0)
        if p != c:
            A[c], A[p] = A[p], A[c]
            value = -value
        value *= A[c][c]
        for i in range(c + 1, n):
            factor = A[i][c] / A[c][c]
            A[i] = [v - factor * w for v, w in zip(A[i], A[c])]
    return value


def lu(rows):
    """PA = LU with partial pivoting."""
    n = len(rows)
    A = [[F(v) for v in row] for row in rows]
    L = [[F(1) if i == j else F(0) for j in range(n)] for i in range(n)]
    P = [[F(1) if i == j else F(0) for j in range(n)] for i in range(n)]
    for k in range(n - 1):
        p = max(range(k, n), key=lambda i: abs(A[i][k]))
        if p != k:
            A[k], A[p] = A[p], A[k]
            P[k], P[p] = P[p], P[k]
            for j in range(k):
                L[k][j], L[p][j] = L[p][j], L[k][j]
        for i in range(k + 1, n):
            factor = A[i][k] / A[k][k]
            L[i][k] = factor
            A[i] = [v - factor * w for v, w in zip(A[i], A[k])]
    U = [[A[i][j] if j >= i else F(0) for j in range(n)] for i in range(n)]
    return P, L, U


def matmul(X, Y):
    return [[sum(x * y for x, y in zip(row, col)) for col in zip(*Y)] for row in X]


def eig2(a, b, c, d):
    """Real eigenvalues of [[a, b], [c, d]], or None for a complex pair."""
    tr, dt = a + d, a * d - b * c
    disc = tr * tr - 4 * dt
    if disc < 0:
        return None
    root = math.sqrt(disc)
    return ((tr + root) / 2, (tr - root) / 2)


def singular_values2(rows):
    """Singular values of a 2x2 matrix via eigenvalues of A^T A."""
    (a, b), (c, d) = rows
    ata = (a * a + c * c, a * b + c * d, a * b + c * d, b * b + d * d)
    values = eig2(*ata) or (0, 0)
    return tuple(sorted((math.sqrt(max(0.0, v)) for v in values), reverse=True))


def least_squares(points):
    """Slope and intercept of the best line y = a + b x."""
    n = len(points)
    sx = sum(x for x, _ in points)
    sxx = sum(x * x for x, _ in points)
    sy = sum(y for _, y in points)
    sxy = sum(x * y for x, y in points)
    delta = n * sxx - sx * sx
    return F(sy * sxx - sx * sxy, delta), F(n * sxy - sx * sy, delta)


def markov_power(P, x, steps):
    for _ in range(steps):
        x = [sum(P[i][j] * x[j] for j in range(len(x))) for i in range(len(x))]
    return x


def power_iteration(A, x, steps):
    for _ in range(steps):
        y = [sum(row[j] * x[j] for j in range(len(x))) for row in A]
        norm = math.sqrt(sum(v * v for v in y))
        x = [v / norm for v in y]
    return x


# ---------------------------------------------------------------- checks

# Rank, pivots and free columns.
R, pivots = rref([[1, 2, -1], [2, 4, 0], [3, 6, 1]])
assert pivots == [0, 2] and len(pivots) == 2
assert all(v == 0 for v in R[2]), 'dependent row should reduce to zero'

# Determinants: singular matrix, the LU example, triangular.
assert det([[1, 2, 3], [2, 4, 6], [1, 1, 1]]) == 0
assert det([[2, 1, 1], [4, 3, 3], [8, 7, 9]]) == 4
assert det([[2, 9, -1], [0, 3, 7], [0, 0, 5]]) == 30
assert det([[1, 1], [1, 1.0001]]) != 0  # invertible but ill-conditioned

# Eigenvalues of the worked example.
lams = eig2(4, 1, 2, 3)
assert sorted(lams) == [2, 5]
assert eig2(0, -1, 1, 0) is None  # rotation: complex pair
assert sorted(singular_values2([[3, 1], [1, 3]])) == [2, 4]
assert sorted(singular_values2([[1, 2], [2, 1]])) == [1, 3]

# LU: PA = LU on a matrix that needs a swap.
A = [[0, 2, 1], [1, 1, 0], [2, 0, 1]]
P, L, U = lu(A)
assert matmul(P, A) == matmul(L, U)
assert det(A) == det(P) * det(L) * det(U) == -4

# Least squares fit of (0,1), (1,2), (2,2).
a, b = least_squares([(0, 1), (1, 2), (2, 2)])
assert (a, b) == (F(7, 6), F(1, 2))

# Markov chain converges to its stationary distribution.
P2 = [[0.9, 0.2], [0.1, 0.8]]
x = markov_power(P2, [1.0, 0.0], 200)
assert abs(x[0] - 2 / 3) < 1e-9 and abs(x[1] - 1 / 3) < 1e-9

# Power iteration finds the dominant eigenvector of a symmetric matrix.
v = power_iteration([[2, 1], [1, 2]], [1.0, 0.0], 40)
assert abs(v[0] - v[1]) < 1e-9  # points along (1, 1)

print('rank 2 with 2 free columns: nullity =', 4 - 2)
print('det singular = 0; det LU example =', det([[2, 1, 1], [4, 3, 3], [8, 7, 9]]))
print('eigenvalues of [[4,1],[2,3]] =', sorted(eig2(4, 1, 2, 3)))
print('singular values of [[3,1],[1,3]] =', singular_values2([[3, 1], [1, 3]]))
print('PA = LU verified; det =', det(A))
print('least-squares line: y =', a, '+', b, 'x')
print('Markov limit after 200 steps =', [round(t, 6) for t in x])
print('dominant eigenvector ≈', [round(t, 6) for t in v])
print('all linear-algebra checks passed')
`,
      explanation: `This script redoes the chapter's computations exactly with fractions: Gauss-Jordan reduction with pivot columns, determinants by elimination, LU with partial pivoting verified as PA = LU, eigenvalues and singular values of 2x2 matrices, the least-squares line for three points, a Markov chain converging to (2/3, 1/3), and power iteration finding the dominant eigenvector. Each block ends in an assertion, so running it checks the same identities the chapter states; a failure points to the exact step that drifted.`,
    },
    diagram: {
      title: "Choosing a linear algebra tool",
      caption: "Start from the shape of the matrix and the question being asked, then follow the branch.",
      mermaid: `flowchart TD
S[Start with your matrix] --> Q{Square?}
Q -->|Yes| Q2{What is the question?}
Q -->|No| R{More rows than columns?}
Q2 --> D[Determinant or inverse]
Q2 --> E[Eigenvalues and eigenvectors]
Q2 --> L[Repeated Ax = b]
Q2 --> K[Repeated multiplication]
R -->|Yes| LS[Least squares]
R -->|No| FV[Free variables everywhere]
D --> D1{det zero?}
D1 -->|Yes| D2[Singular: rank below n and eigenvalue 0]
D1 -->|No| D3[Invertible: unique solution for every b]
E --> E1{Discriminant}
E1 -->|Positive| E2[Distinct real eigenvalues: diagonalisable]
E1 -->|Zero| E3[Check eigenvectors: defective or scalar]
E1 -->|Negative| E4[Complex pair: not diagonalisable over R]
L --> L1[LU factorisation and reuse]
K --> K1{Stochastic matrix?}
K1 -->|Yes| K2[Stationary distribution and convergence]
K1 -->|No| K3[Power iteration on the dominant eigenvalue]
LS --> LS1[Project b onto the column space]
FV --> FV1[Particular solution plus null space]`,
    },
  },
  "gate-cs-engineering-mathematics-calculus-limits-continuity-differentiability-extrema-integration": {
    intro: `Calculus is the mathematics of change done exactly: instead of measuring an average speed over a trip, it asks what the speedometer reads at one instant; instead of adding up rectangles, it asks what the area becomes when the rectangles get infinitely thin. Two operations carry the subject: the **derivative**, which turns a function into its instantaneous rate of change, and the **integral**, which accumulates a rate back into a total. They are inverse to each other, and that single fact (the fundamental theorem of calculus) is the engine behind almost every formula in this chapter.

For GATE CSE the syllabus is compact but every part is examinable: limits, continuity and differentiability, maxima and minima, the mean value theorem, and integration. These ideas also leak into the rest of computer science. Asymptotic analysis is a limit comparison of growth rates; the analysis of algorithms uses sums and recurrences; machine learning minimises functions by following derivatives; numerical methods approximate roots and areas when formulas fail.

The chapter moves from local behaviour (limits, continuity, derivatives) to global behaviour (extrema, mean value theorems), then to accumulation (integration, series, improper integrals), and finishes with the numerical tools that turn calculus into algorithms. Each section has an interactive lab: approach a limit from both sides, shrink a secant into a tangent, build a Taylor polynomial, and turn rectangles into an integral.`,
    prereq: `This chapter assumes school-level algebra, trigonometry and graphing. Every specialised tool is recalled below or built later; use the table as a five-minute diagnostic.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Functions and graphs | Evaluate $f(x)$, read domain and range, sketch a line or parabola | Substitute carefully; a graph is the set of pairs $(x, f(x))$ |
| Powers and factorials | Simplify $x^{a}x^{b} = x^{a+b}$, know $n! = n(n-1)\\cdots 1$ | $x^{m}/x^{n} = x^{m-n}$; $0! = 1$ by convention |
| Trigonometry | Know $\\sin 0 = 0$, $\\cos 0 = 1$, period $2\\pi$, $\\sin^{2} + \\cos^{2} = 1$ | The unit circle: $(\\cos\\theta, \\sin\\theta)$ |
| Exponentials and logs | Use $e^{0} = 1$, $\\ln 1 = 0$, $\\ln(ab) = \\ln a + \\ln b$ | $\\log$ and $e^{x}$ are inverse functions |
| Factoring | Factor $x^{2} - 1 = (x-1)(x+1)$, $x^{3} - 1 = (x-1)(x^{2}+x+1)$ | Difference of squares and the factor theorem |
| Inequalities and intervals | Read $[a, b]$, $(a, b)$, $|x| < c \\iff -c < x < c$ | Square brackets include endpoints, round brackets exclude |
| Summation | Expand $\\sum_{k=1}^{n} k = n(n+1)/2$ | Test with $n = 3$: $1+2+3 = 6 = 3\\cdot4/2$ |
| Basic combinatorics | Read $\\binom{n}{k}$ in a Taylor coefficient | $\\binom{n}{k} = n!/(k!(n-k)!)$ |

One warm-up uses the chapter's first tool: a function with a hole. Slider the distance to the point and watch both sides of the limit table.

\`\`\`widget
{"kind":"limit","preset":"ratio"}
\`\`\`

**Try it.** Slide $h$ down: both columns head to 2 even though the function has no value at $x = 1$. That "approach without arriving" is the whole idea of a limit.`,
    foundations: `Throughout, $f$, $g$ are real functions defined on intervals, and a point of interest is $a$ (or endpoints $a < b$).

- **Limits.** $\\lim_{x \\to a} f(x) = L$ means $f(x)$ can be made as close to $L$ as desired by taking $x$ close enough to $a$, but not equal to $a$. One-sided versions are $\\lim_{x \\to a^-}$ (from the left) and $\\lim_{x \\to a^+}$ (from the right); the two-sided limit exists exactly when both one-sided limits exist and agree.
- **Continuity.** $f$ is continuous at $a$ when $\\lim_{x \\to a} f(x) = f(a)$: the limit exists, the value exists, and they match.
- **Derivative.** $f'(a) = \\lim_{h \\to 0} \\frac{f(a+h) - f(a)}{h}$, also written $\\frac{df}{dx}$, and read as the slope of the tangent or the instantaneous rate of change.
- **Integral.** $\\int_a^b f(x)\\,dx$ is the signed area: the limit of sums $\\sum_i f(x_i)\\,\\Delta x_i$ as the partition gets finer. The indefinite integral $\\int f(x)\\,dx$ denotes the family of antiderivatives $F + C$.
- **Fundamental theorem.** If $f$ is continuous, $F(x) = \\int_a^x f(t)\\,dt$ satisfies $F' = f$, and $\\int_a^b f = F(b) - F(a)$ for any antiderivative $F$.
- **Standard notation.** $f'(x)$, $f''(x)$ for first and second derivatives; $e = \\lim_{n\\to\\infty}(1 + 1/n)^n \\approx 2.71828$; $\\ln$ is the natural logarithm; $\\binom{n}{k}$ is a binomial coefficient.
- **Series.** $\\sum_{k=0}^{\\infty} a_k$ converges when its partial sums have a finite limit. The geometric series $\\sum r^k$ converges exactly for $|r| < 1$, to $1/(1-r)$.
- **Asymptotics.** $f(n) = O(g(n))$ when $|f(n)| \\le C|g(n)|$ eventually; $f = \\Theta(g)$ when both $f = O(g)$ and $g = O(f)$; $f = o(g)$ when $f/g \\to 0$.

Two conventions: an interval is written $[a, b]$ when endpoints are included, $(a, b)$ when not; and "differentiable on $(a, b)$, continuous on $[a, b]$" is the exact hypothesis pattern of the mean value theorems.`,
    concepts: [
      {
        title: "Limits: approaching without arriving",
        body: `A **limit** describes where a function is heading, not where it is. We write $\\lim_{x \\to a} f(x) = L$ when the values $f(x)$ can be forced arbitrarily close to $L$ by taking $x$ sufficiently close to $a$ (but $x \\neq a$). The value $f(a)$ itself is irrelevant: it may be undefined, may equal $L$, or may be something else entirely.

\`\`\`widget
{"kind":"limit"}
\`\`\`

**Try it.** Load \`sin x / x\`. The function is undefined at 0, yet both columns of the table converge to 1 as $h$ shrinks: the limit exists. Now load \`|x| / x\`: the left column heads to −1 and the right to 1, so the two-sided limit does not exist.

### Limit laws

If $\\lim_{x\\to a} f(x) = L$ and $\\lim_{x\\to a} g(x) = M$, then limits respect the usual operations: the limit of $f + g$ is $L + M$, of $fg$ is $LM$, of $f/g$ is $L/M$ provided $M \\neq 0$, and constants factor out. Polynomials and rational functions are therefore evaluated by substitution wherever the denominator does not vanish.

When substitution produces $\\frac{0}{0}$ (or another **indeterminate form**), the limit may still exist: the expression needs rewriting, not the conclusion "does not exist". Standard repairs are factoring, multiplying by conjugates, using trig identities, or L'Hôpital's rule later in the chapter.

> **Common trap.** $\\frac{0}{0}$ is not a value and not automatically a limit of 0 or "undefined". For $\\lim_{x\\to 1}\\frac{x^2-1}{x-1}$ the quotient is $\\frac{0}{0}$ at 1, but factoring gives $x + 1 \\to 2$.

**Quick self-check.** $\\lim_{x\\to 3}(x^2 - 2x + 1) = 9 - 6 + 1 = 4$ by substitution, and $\\lim_{x\\to 0}(1+x)^{1/x} = e$ is a standard form.`,
      },
      {
        title: "One-sided limits, infinite limits and standard limits",
        body: `The two-sided limit can fail in two different ways, and separating them is the skill.

### One-sided limits

$\\lim_{x\\to a^-} f(x)$ uses only $x < a$; $\\lim_{x\\to a^+}$ uses only $x > a$. The two-sided limit exists iff both one-sided limits exist and are equal. For $f(x) = |x|/x$ at 0: the left limit is −1 and the right is +1, so the two-sided limit does not exist. For a piecewise function, check each side with its own formula.

### Infinite limits

If $f(x)$ grows without bound as $x \\to a$, write $\\lim_{x\\to a} f(x) = +\\infty$ (likewise $-\\infty$). This is shorthand for unbounded growth, not a real number: such a limit is said not to exist as a finite limit, but the notation records the behaviour. For $1/x$: left side $-\\infty$, right side $+\\infty$, so no two-sided limit; for $1/x^2$ both sides are $+\\infty$. The vertical line $x = a$ is a vertical asymptote.

### Limits at infinity

For large $x$, $\\lim_{x\\to\\infty} f(x)$ describes end behaviour and horizontal asymptotes. For a rational function, compare degrees: if numerator degree < denominator degree, the limit is 0; if equal, it is the ratio of leading coefficients; if greater, it is $\\pm\\infty$. For example, $\\frac{3x^2+1}{x^2 - x} \\to 3$.

### Standard limits worth memorising

$\\lim_{x\\to 0}\\frac{\\sin x}{x} = 1$, $\\lim_{x\\to 0}\\frac{1-\\cos x}{x^2} = \\frac12$, $\\lim_{x\\to 0}\\frac{e^x-1}{x} = 1$, $\\lim_{x\\to 0}\\frac{\\ln(1+x)}{x} = 1$, and $\\lim_{x\\to 0}(1+x)^{1/x} = e$ (equivalently $(1+1/n)^n \\to e$).

> **Common trap.** $\\lim_{x\\to 0} \\sin(1/x)$ exists neither as a finite nor an infinite limit: the function oscillates forever between −1 and 1. Unboundedness and oscillation are different failures.

**Quick self-check.** $\\lim_{x\\to 0}\\frac{\\sin 5x}{x} = 5\\lim_{x\\to 0}\\frac{\\sin 5x}{5x} = 5$, using the standard limit with $u = 5x$.`,
      },
      {
        title: "Continuity and its consequences",
        body: `A function is **continuous at** $a$ when three things hold: $f(a)$ is defined, $\\lim_{x\\to a} f(x)$ exists, and the limit equals $f(a)$. Intuitively, the graph has no hole, jump or blow-up at $a$: you can draw it through the point without lifting the pen. On an interval, continuity means continuity at every interior point, with one-sided continuity at included endpoints.

Sums, products, quotients (where the denominator is nonzero) and compositions of continuous functions are continuous. Polynomials, rational functions away from their poles, $\\sin$, $\\cos$, $e^x$ and $\\ln x$ on its domain are continuous.

### Two theorems that power everything else

- **Intermediate value theorem (IVT).** If $f$ is continuous on $[a,b]$ and $N$ lies between $f(a)$ and $f(b)$, then $f(c) = N$ for some $c \\in (a,b)$. The special case "sign change ⇒ root" is exactly what bisection relies on.
- **Extreme value theorem (EVT).** If $f$ is continuous on a closed, bounded interval $[a,b]$, then it attains both a maximum and a minimum there. Both hypotheses matter: $1/x$ on $(0,1]$ is unbounded, and $x$ on $(0,1)$ has no maximum.

### Classifying discontinuities

- **Removable:** the limit exists but differs from the value (a hole), e.g. $\\frac{x^2-4}{x-2}$ at 2.
- **Jump:** left and right limits exist but differ, e.g. a step function.
- **Infinite:** a vertical asymptote, e.g. $1/x$ at 0.
- **Oscillatory:** $\\sin(1/x)$ at 0, where no limit exists at all.

> **Common trap.** Continuity is a pointwise property and can fail at a single point while holding everywhere else. A function can be discontinuous and still have a limit there (a removable discontinuity).

**Quick self-check.** For $f(x) = \\frac{x^2-4}{x-2}$ when $x \\neq 2$ and $f(2) = k$: the limit at 2 is $4$, so $k = 4$ makes $f$ continuous; any other $k$ is a removable discontinuity.`,
      },
      {
        title: "The derivative as an instantaneous rate",
        body: `The **derivative** is the limit of an average rate:

$f'(a) = \\lim_{h \\to 0} \\frac{f(a+h) - f(a)}{h}$,

provided the limit exists. The quotient is the slope of the secant through $(a, f(a))$ and $(a+h, f(a+h))$; as $h \\to 0$ the secant pivots into the tangent. Equivalently, $f'(a)$ is the instantaneous rate of change of $f$ at $a$: speed for a position function, marginal cost for a cost function, sensitivity for an input-output function.

\`\`\`widget
{"kind":"tangent"}
\`\`\`

**Try it.** Load \`x²\` and shrink $h$: the dashed secant settles onto the solid tangent, and the secant slope approaches $f'(a) = 2a$. Then move $a$ to 0 and load \`x³\`: the tangent is horizontal ($f' = 0$) even though the function is strictly increasing there.

The tangent line at $a$ is $y = f(a) + f'(a)(x - a)$, the best linear approximation to $f$ near $a$. Its error is $o(x-a)$, meaning it vanishes faster than the distance from $a$.

Notation: $f'(x)$, $\\frac{df}{dx}$, $\\dot{f}$ for time derivatives; $f''$ for the derivative of the derivative.

> **Common trap.** The derivative at $a$ is a *number*, not the function $f'$. Writing $f'(x)$ and evaluating at $a$ is different from writing the slope of a particular secant. Also, the limit must be two-sided: if the left and right difference quotients disagree, the derivative does not exist.

**Quick self-check.** For $f(x) = x^2$, $\\frac{(a+h)^2 - a^2}{h} = 2a + h \\to 2a$, so $f'(a) = 2a$; the tangent at $a = 1$ is $y = 1 + 2(x - 1) = 2x - 1$.`,
      },
      {
        title: "Differentiation rules and higher derivatives",
        body: `From the limit definition come the rules that make differentiation mechanical.

### Core rules

- **Constant and power:** $(c)' = 0$, $(x^n)' = n x^{n-1}$ for any real exponent $n$ (where defined).
- **Sum and constant multiple:** $(f \\pm g)' = f' \\pm g'$, $(cf)' = cf'$.
- **Product:** $(fg)' = f'g + fg'$; three factors: $(fgh)' = f'gh + fg'h + fgh'$.
- **Quotient:** $(f/g)' = \\frac{f'g - fg'}{g^2}$ when $g \\neq 0$.
- **Chain:** $\\frac{d}{dx} f(g(x)) = f'(g(x))\\,g'(x)$, or in Leibniz form $\\frac{dy}{dx} = \\frac{dy}{du}\\frac{du}{dx}$.
- **Elementary functions:** $(e^x)' = e^x$, $(\\ln x)' = 1/x$, $(\\sin x)' = \\cos x$, $(\\cos x)' = -\\sin x$, $(\\tan x)' = \\sec^2 x$, $(\\arcsin x)' = 1/\\sqrt{1-x^2}$, $(\\arctan x)' = 1/(1+x^2)$.

### Using them

For $y = (x^2 + 1)^5$: chain with $u = x^2 + 1$, $y' = 5u^4 \\cdot 2x = 10x(x^2+1)^4$.
For $y = x e^x$: product, $y' = e^x + x e^x = (1+x)e^x$.
For $y = \\sin(x^2)$: chain, $y' = \\cos(x^2) \\cdot 2x$.
For $y = x^x$ ($x > 0$): take logs first, $\\ln y = x\\ln x$, so $y'/y = \\ln x + 1$ and $y' = x^x(\\ln x + 1)$. This is **logarithmic differentiation**, the standard move when the variable is in both base and exponent.

### Higher derivatives

$f''$ is the derivative of $f'$: the rate of change of the slope, used for concavity and the second-derivative test. $f'''$, $f^{(4)}$, … continue; for $x^n$ the $k$-th derivative is $n(n-1)\\cdots(n-k+1)x^{n-k}$ (zero after $k > n$).

> **Common traps.** $(fg)' \\neq f'g'$; $(f(g(x)))' \\neq f'(g(x))$ alone (missing $g'$); and $\\frac{d}{dx}(f/g)$ is not $f'/g'$. Also $\\ln x$ is only differentiable for $x > 0$, and $\\arcsin$ only on $(-1,1)$.

**Quick self-check.** $\\frac{d}{dx}\\left[(x^2+3x)\\sin x\\right] = (2x+3)\\sin x + (x^2+3x)\\cos x$ by the product rule, and $\\frac{d}{dx} e^{\\sin x} = \\cos x\\,e^{\\sin x}$ by the chain rule.`,
      },
      {
        title: "Differentiability versus continuity",
        body: `Differentiability is stronger than continuity.

**Differentiable ⇒ continuous.** If $f'(a)$ exists then
$f(a+h) - f(a) = h \\cdot \\frac{f(a+h)-f(a)}{h} \\to 0 \\cdot f'(a) = 0$,
so $f$ is continuous at $a$.

**Continuous ⇏ differentiable.** The converse fails in several instructive ways:

- **Corner:** $f(x) = |x|$ at 0. Left quotient −1, right quotient +1: the slopes disagree, though the function is continuous.
- **Cusp:** $f(x) = x^{2/3}$ at 0. The quotient $\\frac{h^{2/3}}{h} = h^{-1/3}$ tends to $+\\infty$ from the right and $-\\infty$ from the left.
- **Vertical tangent:** $f(x) = \\sqrt{x}$ at 0. The quotient $1/\\sqrt{h} \\to \\infty$: continuous, but the tangent is vertical.
- **Jump:** a step function at the jump is not even continuous, so not differentiable.
- **Oscillation:** $f(x) = x\\sin(1/x)$ at 0 (with $f(0)=0$) has an oscillating slope, though $|f(x)| \\le |x|$ makes it continuous.

\`\`\`widget
{"kind":"tangent","preset":"abs"}
\`\`\`

**Try it.** Put $a$ at 0 on \`|x|\` and compare the secant slopes for $h > 0$ and $h < 0$ (drag the offset and watch the secant flip). Then switch to \`√x\` and approach 0 from the right.

A subtle point: differentiability on $(a,b)$ means differentiable at every point, and that does not require $f'$ to be continuous. The classic example is $f(x) = x^2\\sin(1/x)$ for $x \\neq 0$ and $f(0) = 0$: it is differentiable at 0 with $f'(0) = 0$, but $f'$ oscillates wildly near 0 and is not continuous there.

> **Common trap.** "The graph looks smooth" is not a proof. Check the difference quotient from both sides, especially at points where a formula changes (absolute values, piecewise definitions, endpoints of domains).

**Quick self-check.** Is $f(x) = |x|\\,x$ differentiable at 0? Yes: for $h > 0$ the quotient is $h$, for $h < 0$ it is $-h$, and both tend to 0, so $f'(0) = 0$ (the function is $x^2$ on one side and $-x^2$ on the other).`,
      },
      {
        title: "Taylor and Maclaurin expansions",
        body: `Taylor expansion is the polynomial imitation of a function. Matching value, slope, curvature and all higher derivatives at a point gives the **Taylor polynomial**

$P_n(x) = \\sum_{k=0}^{n} \\frac{f^{(k)}(a)}{k!}(x-a)^k$,

and at $a = 0$ this is the **Maclaurin** polynomial.

\`\`\`widget
{"kind":"taylor"}
\`\`\`

**Try it.** Load \`sin x\`, raise the degree one at a time and watch the polynomial hug the curve over a wider range. Then load \`1/(1 − x)\`, set $x = 1.4$ (outside the shaded radius 1) and raise the degree: the approximation gets *worse*, because the series only converges for $|x| < 1$.

### Series you should recognise

$e^x = 1 + x + \\frac{x^2}{2!} + \\cdots$, $\\sin x = x - \\frac{x^3}{3!} + \\frac{x^5}{5!} - \\cdots$, $\\cos x = 1 - \\frac{x^2}{2!} + \\frac{x^4}{4!} - \\cdots$, $\\ln(1+x) = x - \\frac{x^2}{2} + \\frac{x^3}{3} - \\cdots$ for $-1 < x \\le 1$, and $\\frac{1}{1-x} = 1 + x + x^2 + \\cdots$ for $|x| < 1$.

### Error control

The **Lagrange remainder** says that for some $c$ between $a$ and $x$,
$f(x) = P_n(x) + \\frac{f^{(n+1)}(c)}{(n+1)!}(x-a)^{n+1}$.
So if $|f^{(n+1)}| \\le M$ on the interval, the error is at most $M|x-a|^{n+1}/(n+1)!$. For example, $e^{0.1}$ with $n = 2$: $P_2 = 1 + 0.1 + 0.005 = 1.105$, and the error is at most $e^{0.1}(0.1)^3/6 \\approx 0.000184$.

> **Common trap.** A Taylor polynomial is a local approximation, not an identity. Some functions ($|x|$ at 0, or $e^{-1/x^2}$ extended by $f(0)=0$) are not faithfully represented by their Taylor series at all; others converge only inside a radius.

**Quick self-check.** The degree-4 Maclaurin polynomial of $\\cos x$ is $1 - x^2/2 + x^4/24$, and at $x = 0.2$ it gives $0.980067$ versus $\\cos 0.2 \\approx 0.980067$.`,
      },
      {
        title: "Mean value theorems: Rolle, Lagrange and Cauchy",
        body: `The mean value theorems connect a function's overall change to its derivative somewhere inside.

### Rolle's theorem

If $f$ is continuous on $[a,b]$, differentiable on $(a,b)$, and $f(a) = f(b)$, then $f'(c) = 0$ for some $c \\in (a,b)$.

### Lagrange's mean value theorem (MVT)

If $f$ is continuous on $[a,b]$ and differentiable on $(a,b)$, then

$f'(c) = \\frac{f(b) - f(a)}{b - a}$ for some $c \\in (a,b)$.

In words: somewhere the instantaneous rate equals the average rate. Rolle is the special case $f(a) = f(b)$. The proof is a shift of Rolle: $h(x) = f(x) - \\left[f(a) + \\frac{f(b)-f(a)}{b-a}(x-a)\\right]$ vanishes at both ends.

### Cauchy's mean value theorem

For $f, g$ continuous on $[a,b]$ and differentiable inside, there is $c$ with
$(f(b)-f(a))g'(c) = (g(b)-g(a))f'(c)$,
which reduces to Lagrange when $g(x) = x$ and is the engine behind L'Hôpital's rule.

### What MVT buys you

- $f' = 0$ everywhere on an interval ⇒ $f$ is constant there.
- $f' > 0$ ⇒ $f$ strictly increasing; $f' \\ge 0$ ⇒ non-decreasing.
- $|f'| \\le M$ ⇒ $|f(x) - f(y)| \\le M|x - y|$ (Lipschitz), the key bound for error analysis and fixed-point convergence.
- $f(x) = f(0) + x f'(c)$ gives first-order error estimates.

> **Common trap.** The hypotheses matter. $f(x) = |x|$ on $[-1,1]$ is continuous but not differentiable at 0; the average rate is 0, yet $f'$ is never 0. No $c$ works, which shows differentiability cannot be dropped. The point $c$ also need not be the midpoint or unique.

**Quick self-check.** $f(x) = x^2$ on $[1,3]$: average rate $\\frac{9-1}{3-1} = 4$, and $2c = 4$ gives $c = 2 \\in (1,3)$. For $f(x) = x^3$ on $[-1,1]$: average rate 0 and $3c^2 = 0$ gives $c = 0$ (the only choice).

\`\`\`widget
{"kind":"mvt"}
\`\`\`

**Try it.** Drag the endpoints on x² and watch the tangent point c move; then switch to |x| and put 0 inside the interval: the hypothesis fails and the guarantee disappears, even though the secant is flat.`,
      },
      {
        title: "Maxima and minima on intervals",
        body: `A **local maximum** at $a$ means $f(a) \\ge f(x)$ for nearby $x$; a **global maximum** means it for all $x$ in the domain. Minima are analogous. The extreme value theorem guarantees global extrema for a continuous function on a closed bounded interval, but you still have to find them.

### Candidates

Extrema can occur only where $f'(a) = 0$, where $f'(a)$ does not exist, or at an endpoint. These are the **critical points** (plus endpoints). A point with $f'(a) = 0$ is a *stationary* point, but it need not be an extremum: $f(x) = x^3$ has $f'(0) = 0$ and no extremum at 0.

### The closed-interval algorithm

1. Verify $f$ is continuous on $[a,b]$ (otherwise be careful).
2. Find all $x \\in (a,b)$ with $f'(x) = 0$ or undefined.
3. Evaluate $f$ at those points and at $a, b$.
4. The largest value is the global maximum, the smallest the global minimum.

### Classifying stationary points

- **First-derivative test:** if $f'$ changes + → −, it is a local max; − → +, a local min; no sign change, neither.
- **Second-derivative test:** $f''(a) > 0$ ⇒ local min, $f''(a) < 0$ ⇒ local max, $f''(a) = 0$ ⇒ inconclusive (use the first test).

**Example.** $f(x) = x^3 - 3x$ on $[-2,2]$: $f' = 3x^2 - 3 = 0$ at $x = \\pm 1$. Values: $f(-2) = -2$, $f(-1) = 2$, $f(1) = -2$, $f(2) = 2$. Global max 2 (at −1 and 2), global min −2 (at 1 and −2). Note both a local max at −1 and a local min at 1, but the endpoint 2 ties the local max.

> **Common traps.** Forgetting endpoints (often the true global extremum); assuming $f'=0$ implies an extremum; missing a cusp where $f'$ is undefined ($|x|$ at 0 is a minimum); and applying the second-derivative test when $f'' = 0$ without further checks.

**Quick self-check.** $f(x) = x^4$ at 0: $f' = f'' = 0$, so both tests are inconclusive directly, but $f'$ changes − → + and 0 is a global minimum.`,
      },
      {
        title: "Monotonicity, concavity and curve sketching",
        body: `Derivatives describe shape, and shape organises everything after this.

### Monotonicity

If $f' > 0$ on an interval, $f$ is strictly increasing there; $f' < 0$ means strictly decreasing. The sign chart of $f'$ splits the domain at critical points and gives a complete increase/decrease picture. This is also the first-derivative test in disguise.

### Concavity and inflection

$f'' > 0$ means $f'$ is increasing: the graph is **concave up** (holds water), and every tangent lies below the curve. $f'' < 0$ is **concave down**. A point where concavity changes is an **inflection point**; it must have $f'' = 0$ or $f''$ undefined, but that condition alone is not enough ($x^4$ has $f''(0) = 0$ yet stays concave up on both sides).

### Sketching checklist

1. Domain and intercepts ($f(0)$, roots of $f$).
2. Vertical asymptotes (denominator zeros) and end behaviour (limits at $\\pm\\infty$).
3. First derivative: critical points, intervals of increase/decrease, local extrema.
4. Second derivative: concavity intervals, inflections.
5. Plot the special points and connect with the correct shapes.

**Example.** $f(x) = x^3 - 3x$: $f' = 3(x-1)(x+1)$, so increasing on $(-\\infty,-1)$ and $(1,\\infty)$, decreasing on $(-1,1)$, local max $f(-1) = 2$, local min $f(1) = -2$. $f'' = 6x$, so concave down on $(-\\infty,0)$, concave up on $(0,\\infty)$, and the origin is an inflection point. Odd function, so the picture has 180° symmetry about the origin.

### Optimisation in words

For a word problem: write the quantity as a function of one variable using the constraint, state its domain, then apply the critical-point and endpoint tests. Example: a rectangle with perimeter 100 has sides $x$ and $50 - x$, area $A(x) = x(50-x)$; $A' = 50 - 2x = 0$ gives $x = 25$, and $A'' = -2 < 0$ confirms the maximum area $625$ (a square).

> **Common trap.** Do not infer an inflection from $f''=0$; demand a sign change. And keep track of the domain: a formula's maximum may lie outside the physically allowed range, leaving an endpoint answer.

**Quick self-check.** $f(x) = x^4 - 4x^2$: $f' = 4x(x^2 - 2)$, critical points $0, \\pm\\sqrt2$; $f'' = 12x^2 - 8$, so inflections at $x = \\pm\\sqrt{2/3}$.`,
      },
      {
        title: "Indeterminate forms and L'Hôpital's rule",
        body: `L'Hôpital's rule turns certain hard limits into easier derivative limits.

**Statement.** If $f(a) = g(a) = 0$ (or both tend to $\\pm\\infty$) near $a$, $f$ and $g$ are differentiable near $a$ with $g' \\neq 0$, and $\\lim_{x\\to a} f'(x)/g'(x)$ exists (or is $\\pm\\infty$), then
$\\lim_{x\\to a} \\frac{f(x)}{g(x)} = \\lim_{x\\to a} \\frac{f'(x)}{g'(x)}$.

**Examples.**
- $\\lim_{x\\to 0}\\frac{1-\\cos x}{x^2}$ (0/0) $= \\lim \\frac{\\sin x}{2x} = \\frac12$, using the standard limit or one more application.
- $\\lim_{x\\to\\infty}\\frac{\\ln x}{x}$ (∞/∞) $= \\lim \\frac{1/x}{1} = 0$.
- $\\lim_{x\\to 0^+} x\\ln x$ is $0\\cdot(-\\infty)$: rewrite as $\\frac{\\ln x}{1/x}$ (∞/∞), derivative quotient $\\frac{1/x}{-1/x^2} = -x \\to 0$.
- $\\lim_{x\\to 0^+} x^x$ is $0^0$: take logs, $x\\ln x \\to 0$, so the limit is $e^0 = 1$.
- $\\lim_{x\\to\\infty}(1+1/x)^x$ is $1^\\infty$: logs give $x\\ln(1+1/x) \\to 1$, so the limit is $e$.

**When it does not apply or does not help.**
- $\\lim_{x\\to 0}\\frac{x+1}{x+2} = \\frac12$ is not indeterminate; applying the rule gives the same answer here by luck, but that is not a reason.
- $\\lim_{x\\to\\infty}\\frac{\\sin x}{x} = 0$ exists, while the derivative quotient $\\frac{\\cos x}{1}$ has no limit. The rule is one-directional: if the derivative limit exists you may conclude, but if it fails the original limit may still exist.
- For $\\frac{e^x}{x^2}$ as $x\\to\\infty$, repeated application is fine (∞/∞ each time), but for $\\frac{x}{\\sqrt{x^2+1}}$ the derivative quotient is messy; dividing by $x$ is better.

> **Common traps.** Applying the rule to a non-indeterminate form; stopping after one application when the form is still indeterminate (that is fine, just apply again); forgetting to rewrite $0\\cdot\\infty$, $\\infty-\\infty$ or exponential forms into a quotient first.

**Quick self-check.** $\\lim_{x\\to 0}\\frac{e^x - 1 - x}{x^2}$ (0/0) $= \\lim \\frac{e^x - 1}{2x}$ (still 0/0) $= \\lim \\frac{e^x}{2} = \\frac12$.`,
      },
      {
        title: "Integration and the fundamental theorem",
        body: `Integration accumulates. The definite integral $\\int_a^b f(x)\\,dx$ is the signed area between the graph and the x-axis, defined as the limit of Riemann sums $\\sum_i f(x_i^*)\\Delta x_i$ as the partition gets finer. Area above the axis counts positive, below negative.

\`\`\`widget
{"kind":"riemann"}
\`\`\`

**Try it.** Load \`x² on [0, 2]\`, choose Left, and raise $n$: the sum creeps toward $8/3$. Switch to Midpoint and compare the error at the same $n$: it drops much faster.

### The fundamental theorem of calculus

- **Part 1.** If $f$ is continuous and $F(x) = \\int_a^x f(t)\\,dt$, then $F'(x) = f(x)$. Accumulation differentiates back to the rate.
- **Part 2.** If $F$ is any antiderivative of $f$, then $\\int_a^b f(x)\\,dx = F(b) - F(a)$.

So the definite integral is evaluated by finding an antiderivative, not by adding rectangles. The rectangle picture is what proves the theorem; the antiderivative is what computes.

### Properties

Linearity: $\\int (cf + g) = c\\int f + \\int g$. Additivity: $\\int_a^b + \\int_b^c = \\int_a^c$. Reversal: $\\int_a^b = -\\int_b^a$ and $\\int_a^a = 0$. Symmetry: for even $f$, $\\int_{-a}^{a} f = 2\\int_0^a f$; for odd $f$, it is 0. The average value of $f$ on $[a,b]$ is $\\frac{1}{b-a}\\int_a^b f$.

> **Common traps.** $\\int f g \\neq \\left(\\int f\\right)\\left(\\int g\\right)$; the constant $C$ matters for indefinite integrals but cancels in definite ones; and the FTC requires an antiderivative valid on the whole interval (watch for discontinuities, such as $\\int_{-1}^{1} 1/x^2\\,dx$ where the integrand is undefined at 0 and the naive computation gives a negative answer).

**Quick self-check.** $\\int_0^1 x^2\\,dx = 1/3$ and $\\int_0^{\\pi}\\sin x\\,dx = 2$, both matching the geometric area.`,
      },
      {
        title: "Techniques of integration",
        body: `Most integrals are not in a table; they are transformed into one.

### Substitution (the chain rule backwards)

$\\int f(g(x))\\,g'(x)\\,dx = \\int f(u)\\,du$ with $u = g(x)$, $du = g'(x)dx$. For a definite integral, change the limits too: $\\int_a^b f(g(x))g'(x)\\,dx = \\int_{g(a)}^{g(b)} f(u)\\,du$.

Example: $\\int 2x\\cos(x^2)\\,dx$ with $u = x^2$ gives $\\int \\cos u\\,du = \\sin u + C = \\sin(x^2) + C$.
Example: $\\int_0^{\\pi/2}\\sin x\\cos x\\,dx$ with $u = \\sin x$ gives $\\int_0^1 u\\,du = 1/2$.

### Integration by parts (the product rule backwards)

$\\int u\\,dv = uv - \\int v\\,du$, the integral form of $(uv)' = u'v + uv'$. Choose $u$ to get simpler when differentiated and $dv$ to be integrable: a common priority is logs, inverse trig, algebraic, trig, exponential (LIATE).

Example: $\\int x e^x\\,dx = x e^x - \\int e^x\\,dx = (x-1)e^x + C$.
Example: $\\int \\ln x\\,dx = x\\ln x - x + C$ with $u = \\ln x$, $dv = dx$.
For $\\int e^x\\sin x\\,dx$, apply parts twice and solve the equation for the integral.

### Partial fractions (for rational functions)

If the integrand is $\\frac{P(x)}{Q(x)}$ with $\\deg P < \\deg Q$, factor $Q$ and split: distinct linear factors $A/(x-r)$, repeats $(x-r)^k$ with powers, irreducible quadratics with a linear numerator. Example: $\\frac{1}{x^2-1} = \\frac{1/2}{x-1} - \\frac{1/2}{x+1}$, so the integral is $\\frac12\\ln\\left|\\frac{x-1}{x+1}\\right| + C$. If $\\deg P \\ge \\deg Q$, divide first.

### Standard forms worth knowing

$\\int \\frac{dx}{x} = \\ln|x|$, $\\int \\frac{dx}{x^2+a^2} = \\frac1a\\arctan\\frac{x}{a}$, $\\int \\frac{dx}{\\sqrt{a^2-x^2}} = \\arcsin\\frac{x}{a}$, $\\int \\frac{dx}{a^2-x^2} = \\frac{1}{2a}\\ln\\left|\\frac{a+x}{a-x}\\right|$.

> **Common traps.** Forgetting $du$ in substitution; forgetting to convert the limits (then plugging $x$ limits into a $u$-antiderivative); using parts with a bad choice, e.g. $u = e^x$ for $\\int x e^x$; and applying partial fractions without first making the fraction proper.

**Quick self-check.** $\\int x^2 e^{x^3}\\,dx = \\frac13 e^{x^3} + C$ by $u = x^3$, differentiated back: $\\frac13 e^{x^3}\\cdot 3x^2 = x^2e^{x^3}$. ✓`,
      },
      {
        title: "Improper integrals and convergence",
        body: `An **improper integral** has an infinite interval or an unbounded integrand. It is defined by a limit, and it converges only if that limit is finite.

- Infinite interval: $\\int_a^\\infty f = \\lim_{R\\to\\infty}\\int_a^R f$.
- Unbounded integrand at $a$: $\\int_a^b f = \\lim_{\\epsilon\\to 0^+}\\int_{a+\\epsilon}^b f$.
- A point inside the interval where the integrand blows up forces a split: $\\int_{-1}^1 \\frac{1}{x^2}\\,dx = \\int_{-1}^0 + \\int_0^1$, and both pieces must converge. (The naive antiderivative gives $-2$, which is nonsense for a positive integrand.)

### The p-tests

$\\int_1^\\infty \\frac{dx}{x^p}$ converges iff $p > 1$ (it equals $\\frac{1}{p-1}$), and $\\int_0^1 \\frac{dx}{x^p}$ converges iff $p < 1$ (it equals $\\frac{1}{1-p}$). The boundary case $p = 1$ diverges on both ends: $\\int_1^R \\frac{dx}{x} = \\ln R \\to \\infty$ and $\\int_\\epsilon^1 \\frac{dx}{x} = -\\ln\\epsilon \\to \\infty$.

Examples: $\\int_1^\\infty \\frac{dx}{x^2} = 1$ (converges), $\\int_1^\\infty \\frac{dx}{x}$ diverges, $\\int_0^1 \\frac{dx}{\\sqrt{x}} = 2$ (converges), $\\int_0^1 \\frac{dx}{x}$ diverges.

### Comparison

If $0 \\le f \\le g$ eventually and $\\int g$ converges, then $\\int f$ converges; if $\\int f$ diverges and $f \\le g$, then $\\int g$ diverges. Limit comparison: when $f/g \\to c$ with $0 < c < \\infty$, both behave the same.

For $\\int_2^\\infty \\frac{dx}{x\\ln x}$, substitute $u = \\ln x$: $\\int \\frac{du}{u}$ diverges, so the original diverges. For $\\int_1^\\infty \\frac{dx}{x^2+1}$, compare with $1/x^2$ to conclude convergence (it equals $\\pi/2$).

> **Common traps.** Ignoring a singularity in the middle of the interval; treating a divergent improper integral as a number by blindly applying the antiderivative; and assuming that an integrand tending to 0 makes the integral converge (the integral of 1/x tends to a divergent logarithm).

**Quick self-check.** $\\int_0^\\infty e^{-x}\\,dx = \\lim_{R\\to\\infty}(1 - e^{-R}) = 1$: converges, even over an infinite interval, because the tail decays fast.`,
      },
      {
        title: "Sequences, series and convergence tests",
        body: `A **sequence** $a_1, a_2, \\dots$ converges to $L$ if $a_n$ can be made arbitrarily close to $L$ for all large $n$. A **series** $\\sum a_n$ converges if the sequence of partial sums $S_N = a_1 + \\dots + a_N$ converges; the value is the limit of $S_N$.

### Tests, from cheapest to strongest

- **Divergence test:** if $a_n \\not\\to 0$, the series diverges. The converse is false: $\\sum 1/n$ has terms tending to 0 but diverges (the harmonic series, because $\\sum_{n=2^{k}}^{2^{k+1}-1} 1/n > 1/2$ each block).
- **Geometric:** $\\sum r^n$ converges iff $|r| < 1$, to $1/(1-r)$.
- **p-series:** $\\sum 1/n^p$ converges iff $p > 1$. The case $p = 2$ sums to $\\pi^2/6$, the case $p = 1$ is harmonic.
- **Comparison / limit comparison:** compare with a geometric or p-series.
- **Ratio:** if $|a_{n+1}/a_n| \\to \\rho$, then the series converges absolutely for $\\rho < 1$, diverges for $\\rho > 1$, and the test is inconclusive at $\\rho = 1$ (both $\\sum 1/n$ and $\\sum 1/n^2$ have ratio limit 1). For example $\\sum n!/n^n$ has ratio $\\frac{(n+1)!/(n+1)^{n+1}}{n!/n^n} = \\left(\\frac{n}{n+1}\\right)^n \\to e^{-1} < 1$, so it converges.
- **Root:** if $|a_n|^{1/n} \\to \\rho$, conclusions as for the ratio test.
- **Alternating series:** if $b_n$ decreases to 0, $\\sum (-1)^n b_n$ converges, and the error after $N$ terms is at most $b_{N+1}$.

### Absolute versus conditional

$\\sum a_n$ is **absolutely convergent** if $\\sum|a_n|$ converges; absolute convergence implies convergence. $\\sum (-1)^n/n$ converges (alternating test) but $\\sum 1/n$ diverges, so it is only **conditionally** convergent. Rearranging a conditionally convergent series can change its sum; absolutely convergent series can be rearranged freely.

> **Common trap.** "The terms go to 0" is necessary, not sufficient. Also the ratio test tells you nothing at the boundary $\\rho = 1$; fall back to p-series or comparison there.

**Quick self-check.** $\\sum_{n\\ge 0} (1/2)^n = 2$; $\\sum_{n\\ge 1} 1/n^2$ converges; $\\sum_{n\\ge 1} 1/n$ diverges; $\\sum_{n\\ge 1} (-1)^{n+1}/n = \\ln 2$.`,
      },
      {
        title: "Growth rates and asymptotics",
        body: `Asymptotics is calculus applied to running times. The definitions:

- $f(n) = O(g(n))$: $|f| \\le C|g|$ eventually (an upper bound up to constants).
- $f = \\Omega(g)$: $g = O(f)$ (a lower bound).
- $f = \\Theta(g)$: both (same order).
- $f = o(g)$: $f/g \\to 0$ (strictly smaller order).

The limit $f/g$ decides most of it: a finite nonzero limit means $\\Theta$; limit 0 means $f = o(g)$ and $f = O(g)$; limit $\\infty$ means $g = o(f)$.

### The hierarchy

For $n \\to \\infty$:
$1 \\prec \\log\\log n \\prec \\log n \\prec \\sqrt n \\prec n \\prec n\\log n \\prec n^2 \\prec n^3 \\prec 2^n \\prec n! \\prec n^n$.
Logarithm base does not matter for $\\Theta$ (a change of base is a constant), and constants never matter inside $O$.

### Proving the comparisons

- $\\log n = o(n^\\epsilon)$ for every $\\epsilon > 0$: $\\lim \\frac{\\ln n}{n^\\epsilon} = \\lim \\frac{1/n}{\\epsilon n^{\\epsilon-1}} = \\lim \\frac{1}{\\epsilon n^\\epsilon} = 0$ by L'Hôpital.
- $n^k = o(2^n)$ for every fixed $k$: apply L'Hôpital $k$ times, or observe that $2^n = (1+1)^n \\ge \\binom{n}{k+1} \\ge c n^{k+1}$ by the binomial theorem.
- $2^n = o(n!)$: the ratio $\\frac{2^{n+1}/(n+1)!}{2^n/n!} = \\frac{2}{n+1} \\to 0$, so the terms shrink and the sequence ratio test applies.
- $n! = o(n^n)$: $n!/n^n = \\prod_{k=1}^n \\frac{k}{n} \\le 1 \\cdot 1 \\cdots$; more directly each factor is at most 1 and the first is $1/n$, so the product is at most $1/n \\to 0$.
- Stirling sharpens $n!$: $n! \\sim \\sqrt{2\\pi n}\\,(n/e)^n$, so $\\log n! = \\Theta(n\\log n)$.

### Why it matters

The same function can look different at different scales: insertion sort is $\\Theta(n^2)$ worst case but $\\Theta(n)$ on nearly sorted input; mergesort is always $\\Theta(n\\log n)$ but uses more memory. Sums of the hierarchy are dominated by their largest term: $n^2 + n\\log n + 5 = \\Theta(n^2)$.

> **Common traps.** $O$ is an upper bound, not equality ($n = O(n^2)$ is true); writing $f = O(g)$ is abuse of notation (formally $f \\in O(g)$); $\\log(n!)$ is $\\Theta(n\\log n)$, not $O(\\log n)$; and exponentials with different bases are not the same order: $(2/3)^n \\to 0$, so $2^n = o(3^n)$, and different bases give different exponential classes.

**Quick self-check.** Sort $\\sqrt n$, $n$, $\\log n$, $n\\log n$, $2^n$: $\\log n \\prec \\sqrt n \\prec n \\prec n\\log n \\prec 2^n$.`,
      },
      {
        title: "Numerical root finding and quadrature",
        body: `When an antiderivative or a root has no closed form, calculus becomes an algorithm.

### Root finding

- **Bisection.** Start with $f(a)f(b) < 0$; by the intermediate value theorem a root lies inside. Evaluate at the midpoint and keep the half with a sign change. The interval halves every step, so the error is $(b-a)/2^k$: guaranteed, but slow (about 3.3 steps per decimal digit). It needs only continuity.
- **Newton–Raphson.** $x_{k+1} = x_k - \\frac{f(x_k)}{f'(x_k)}$, the tangent line's x-intercept. Near a simple root it is quadratically convergent: the number of correct digits roughly doubles each step. It needs a good start and $f' \\neq 0$, and it can cycle or shoot off if those fail.
- **Secant.** Replace $f'$ with a finite difference, $x_{k+1} = x_k - f(x_k)\\frac{x_k - x_{k-1}}{f(x_k) - f(x_{k-1})}$: no derivative needed, superlinear (order 1.618).

For $\\sqrt2$ (root of $x^2 - 2$): bisection on $[1,2]$ gives $1.5, 1.25, 1.375, \\dots$; Newton from $x_0 = 1$ gives $x_1 = 1.5$, $x_2 = 1.41667$, $x_3 = 1.41422$, already 6 digits after three steps.

### Numerical integration

- **Trapezoid:** error $O(h^2)$ for a twice-differentiable integrand (exact for lines).
- **Simpson:** $\\frac{h}{3}\\left[f_0 + 4f_1 + 2f_2 + \\dots + 4f_{n-1} + f_n\\right]$ for even $n$; error $O(h^4)$ and exact for cubics. On $\\int_0^1 x^2 dx$ with 4 subintervals: trapezoid gives $0.34375$, Simpson gives exactly $1/3$.

### Fixed points

Solving $x = g(x)$ by iteration $x_{k+1} = g(x_k)$ converges to a fixed point $x^*$ when $|g'(x^*)| < 1$ (locally); the error shrinks by roughly $|g'(x^*)|$ per step. Newton is the fixed-point iteration $g(x) = x - f(x)/f'(x)$, whose derivative at a simple root is 0, which is why it converges so fast.

> **Common traps.** Newton is not guaranteed: $x_0$ near a stationary point gives a huge or undefined step, and symmetric cycles exist (e.g. $f(x) = x^3 - 2x + 2$ from 0 goes to 0 after two steps). Bisection is guaranteed but slow; Newton is fast but fragile. Quadrature error formulas assume the stated smoothness.

**Quick self-check.** $\\int_0^1 x^2\\,dx$ with $n = 2$: trapezoid $\\frac12(0 + \\frac14) + \\frac12(\\frac14 + 1) \\cdot \\frac12$ ... compute: $h = 1/2$, $T = \\frac{h}{2}[f(0) + 2f(0.5) + f(1)] = \\frac14[0 + 0.5 + 1] = 0.375$. Simpson with $n=2$: $\\frac{h}{3}[0 + 4(0.25) + 1] = \\frac{1/6}{1}[2] = 1/3$, exact. Trapezoid is off by $1/24$.`,
      },
    ],
    worked: [
      {
        title: "Three limits, three tools",
        body: `Evaluate three limits with different tools.

**(a)** $\\lim_{x\\to 1}\\frac{x^3 - 1}{x^2 - 1}$. Substitution gives $0/0$, so factor: $\\frac{(x-1)(x^2+x+1)}{(x-1)(x+1)} = \\frac{x^2+x+1}{x+1}$ for $x \\neq 1$, which tends to $\\frac{3}{2}$. L'Hôpital agrees: $\\frac{3x^2}{2x} \\to \\frac{3}{2}$.

**(b)** $\\lim_{x\\to 0}\\frac{\\sin 3x}{x}$. Multiply and divide by 3: $3\\cdot\\frac{\\sin 3x}{3x} \\to 3 \\cdot 1 = 3$, using $\\frac{\\sin u}{u} \\to 1$ with $u = 3x$.

**(c)** $\\lim_{x\\to\\infty}\\frac{\\ln x}{x}$. This is $\\infty/\\infty$; L'Hôpital gives $\\frac{1/x}{1} = 1/x \\to 0$. So logarithms grow slower than any positive power of $x$ (compare with $\\sqrt x$ too).

**Lesson.** Try substitution first; if it is indeterminate, factor or use a standard limit before reaching for L'Hôpital, and always check that L'Hôpital's form is genuinely $0/0$ or $\\infty/\\infty$.`,
      },
      {
        title: "Continuity, discontinuities and a guaranteed root",
        body: `**(a) Making a piecewise function continuous.** Let $f(x) = \\frac{x^2-4}{x-2}$ for $x \\neq 2$ and $f(2) = k$. Since $\\frac{x^2-4}{x-2} = x+2$ away from 2, the limit at 2 is 4. Continuity needs $k = 4$; if $k = 5$ the point is a removable discontinuity (a hole with a displaced dot), and if $f(2)$ were undefined the discontinuity would still be removable by defining it as 4.

**(b) Classifying failures.** $|x|/x$ at 0 has left limit −1 and right limit 1: a jump. $\\sin(1/x)$ at 0 oscillates with no limit: oscillatory. $1/x$ at 0 blows up: infinite.

**(c) Guaranteeing a root.** $g(x) = x^3 + x - 1$ is a polynomial, hence continuous on $[0,1]$. $g(0) = -1 < 0$ and $g(1) = 1 > 0$, so by the intermediate value theorem there is a root in $(0,1)$. Bisection turns the guarantee into an algorithm: the midpoint $g(0.5) = -0.375 < 0$ moves the bracket to $[0.5,1]$; $g(0.75) = 0.171875 > 0$ moves it to $[0.5,0.75]$, and so on. Each step halves the uncertainty.

**Lesson.** Continuity is what licenses "sign change ⇒ root", and it is a hypothesis you should state before invoking IVT. The classification of a discontinuity (removable, jump, infinite, oscillatory) is about the limits, not the value.`,
      },
      {
        title: "Differentiability at trouble spots",
        body: `Test differentiability at the trouble spots.

**(a)** $f(x) = |x|$ at 0: the difference quotient is $|h|/h$, equal to 1 for $h>0$ and −1 for $h<0$. The one-sided limits differ, so $f'(0)$ does not exist. Continuous, not differentiable: a corner.

**(b)** $f(x) = x^{2/3}$ at 0: the quotient is $\\frac{h^{2/3}}{h} = h^{-1/3}$. As $h\\to 0^+$ this is $+\\infty$; as $h\\to 0^-$, $h^{-1/3} = -|h|^{-1/3} \\to -\\infty$. A cusp: both branches have infinite slope with opposite signs.

**(c)** $f(x) = \\begin{cases} x^2 & x \\le 1 \\\\ ax + b & x > 1\\end{cases}$. Continuity at 1 requires $1 = a + b$. Differentiability requires the left derivative $2x|_{x=1} = 2$ to equal the right derivative $a$, so $a = 2$ and then $b = -1$.

**(d)** $f(x) = x^2\\sin(1/x)$ for $x \\neq 0$, $f(0) = 0$. At 0, $\\frac{f(h)-f(0)}{h} = h\\sin(1/h) \\to 0$ by the squeeze theorem ($|h\\sin(1/h)| \\le |h|$), so $f'(0) = 0$. Yet for $x \\neq 0$, $f'(x) = 2x\\sin(1/x) - \\cos(1/x)$, which has no limit as $x \\to 0$. So $f$ is differentiable everywhere but $f'$ is not continuous at 0.

**Lesson.** Check the two sides of the difference quotient separately, especially at a formula change or a kink. Differentiability is stronger than continuity but does not imply a continuous derivative.`,
      },
      {
        title: "A mixed bag of derivatives",
        body: `Differentiate a mixed bag, naming the rule each time.

**(a) Product rule.** $y = x^2\\sin x$: $y' = 2x\\sin x + x^2\\cos x$.

**(b) Chain rule.** $y = (x^2+1)^5$: $y' = 5(x^2+1)^4 \\cdot 2x = 10x(x^2+1)^4$.

**(c) Nested chain.** $y = e^{\\sin x}$: $y' = e^{\\sin x}\\cos x$.

**(d) Quotient rule.** $y = \\frac{x}{x+1}$: $y' = \\frac{1\\cdot(x+1) - x\\cdot 1}{(x+1)^2} = \\frac{1}{(x+1)^2}$.

**(e) Logarithmic differentiation.** $y = x^x$ ($x > 0$): $\\ln y = x\\ln x$, so $\\frac{y'}{y} = \\ln x + 1$ and $y' = x^x(\\ln x + 1)$. The base-is-variable exponent needs this trick; the power rule only covers a constant exponent.

**(f) Higher derivative.** $y = x^4$: $y' = 4x^3$, $y'' = 12x^2$, $y''' = 24x$, $y^{(4)} = 24$, and $y^{(5)} = 0$.

**Lesson.** Identify the outermost structure first (product, quotient, composition), then recurse. The most common exam error is a missing chain factor, as in writing $(e^{\\sin x})' = e^{\\sin x}$ instead of $e^{\\sin x}\\cos x$.`,
      },
      {
        title: "Taylor estimates with honest error bounds",
        body: `Estimate and bound two values with Taylor polynomials.

**(a) $e^{0.1}$ with degree 3.** $e^x = 1 + x + x^2/2 + x^3/6 + R_3$ with $R_3 = e^{c}x^4/24$ for some $c \\in (0, 0.1)$.
$P_3(0.1) = 1 + 0.1 + 0.005 + 0.00016667 = 1.10516667$, while $e^{0.1} \\approx 1.10517092$, so the error is about $4.2\\times 10^{-6}$.
Bound: $e^{c} \\le e^{0.1} < 1.11$, so $|R_3| \\le 1.11 \\cdot (0.1)^4/24 \\approx 4.6\\times 10^{-6}$. The bound is tight and honest.

**(b) $\\sin(0.5)$ with degree 3.** $\\sin x = x - x^3/6 + R_3$, and the remainder is bounded by the next term for the alternating series: $|R_3| \\le x^5/120 = 0.03125/120 \\approx 2.6\\times 10^{-4}$.
$P_3(0.5) = 0.5 - 0.0208333 = 0.4791667$ versus $\\sin 0.5 = 0.4794255$: actual error $2.6\\times 10^{-4}$. ✓

**(c) Radius of convergence.** For $1/(1-x)$ the Maclaurin series is $1 + x + x^2 + \\cdots$, valid only for $|x|<1$. At $x = 2$ the polynomial values $1, 3, 7, 15, \\dots$ diverge while $f(2) = -1$: outside the radius, the Taylor polynomial is not even close as the degree grows.

**Lesson.** A Taylor estimate is a two-part claim: a value and an error bound. The bound comes from the remainder term (Lagrange, alternating, or integral form), not from wishful thinking, and it only applies inside the radius where it is valid.`,
      },
      {
        title: "Mean value theorem, and what happens without differentiability",
        body: `Apply the mean value theorem, and see what happens when its hypotheses fail.

**(a)** $f(x) = x^2$ on $[1,3]$: the average rate is $(9-1)/(3-1) = 4$. Solve $f'(c) = 2c = 4$: $c = 2 \\in (1,3)$. ✓

**(b)** $f(x) = x^3$ on $[-1,1]$: average rate $\\frac{1-(-1)}{2} = 0$. Solve $3c^2 = 0$: $c = 0$, the only choice, and it is the midpoint by symmetry.

**(c)** $f(x) = |x|$ on $[-1,1]$: continuous, average rate 0, but $f'(x) = \\pm 1$ for $x \\neq 0$ and undefined at 0. There is no $c$ with $f'(c) = 0$. The theorem does not apply because $f$ is not differentiable on $(-1,1)$, and the conclusion really does fail: differentiability is essential.

**(d) Counting roots with Rolle.** For $f(x) = x^3 - 3x + 1$, $f' = 3x^2 - 3$ vanishes only at $\\pm1$. Between any two roots of $f$ there must be a root of $f'$ (Rolle). So $f$ has at most one root in each of $(-\\infty,-1)$, $(-1,1)$, $(1,\\infty)$: at most three. Sign checks: $f(-2) = -1$, $f(-1) = 3$, $f(1) = -1$, $f(2) = 3$. Each adjacent pair changes sign, so there is exactly one root in $(-2,-1)$, one in $(-1,1)$, and one in $(1,2)$: exactly three real roots.

**Lesson.** Rolle/MVT convert information about $f'$ into information about $f$: root counts, monotonicity, and error bounds. Always check the hypotheses first; case (c) is the standard counterexample when differentiability is dropped.`,
      },
      {
        title: "Extrema on an interval and an optimisation problem",
        body: `Find global extrema, then optimise a word problem.

**(a) Closed interval.** $f(x) = x^3 - 3x$ on $[-2,2]$. $f' = 3x^2 - 3 = 0$ gives $x = \\pm1$. Evaluate at critical points and endpoints:
$f(-2) = -2$, $f(-1) = 2$, $f(1) = -2$, $f(2) = 2$.
Global maximum 2 at $x = -1$ and $x = 2$; global minimum $-2$ at $x = 1$ and $x = -2$. (Local max at −1 with $f''= -6 < 0$; local min at 1 with $f'' = 6 > 0$.)

**(b) Classifying with the second derivative.** $g(x) = x^4 - 4x^2$: $g' = 4x(x^2-2)$, critical points $0, \\pm\\sqrt2$. $g'' = 12x^2 - 8$: at $\\pm\\sqrt2$, $g'' = 16 > 0$ (local minima, value $-4$); at 0, $g'' = -8 < 0$ (local max, value 0). No endpoints, so these are global: minimum $-4$, maximum 0.

**(c) Word problem.** A rectangle has perimeter 100. With sides $x$ and $50-x$, area $A(x) = x(50-x) = 50x - x^2$ on $(0,50)$. $A' = 50 - 2x = 0$ gives $x = 25$, and $A'' = -2 < 0$ confirms a maximum. The maximum area is $25 \\cdot 25 = 625$: a square.

**Lesson.** On a closed interval, compare critical points *and* endpoints. In a word problem, write the goal as a function of one variable using the constraint, state the domain, and justify that the critical point is the extremum you want.`,
      },
      {
        title: "Every indeterminate form",
        body: `Compute limits in every standard indeterminate form.

**(a) $0/0$.** $\\lim_{x\\to0}\\frac{1-\\cos x}{x^2} = \\lim\\frac{\\sin x}{2x} = \\lim\\frac{\\cos x}{2} = \\frac12$.

**(b) $0\\cdot(-\\infty)$.** $\\lim_{x\\to0^+} x\\ln x$: rewrite as $\\frac{\\ln x}{1/x}$ (now $-\\infty/\\infty$), derivative quotient $\\frac{1/x}{-1/x^2} = -x \\to 0$.

**(c) $1^\\infty$.** $\\lim_{x\\to\\infty}(1+1/x)^x$. Let $y = (1+1/x)^x$; then $\\ln y = x\\ln(1+1/x) = \\frac{\\ln(1+1/x)}{1/x}$. With $u = 1/x \\to 0$: $\\frac{\\ln(1+u)}{u} \\to 1$, so $\\ln y \\to 1$ and $y \\to e$.

**(d) $\\infty-\\infty$.** $\\lim_{x\\to1^+}\\left(\\frac{1}{\\ln x} - \\frac{1}{x-1}\\right)$. Combine: $\\frac{x-1-\\ln x}{(x-1)\\ln x}$ (0/0). One application gives $\\frac{1-1/x}{\\ln x + (x-1)/x} = \\frac{x-1}{x\\ln x + x - 1}$ (still 0/0); another gives $\\frac{1}{\\ln x + 2} \\to \\frac12$.

**(e) A failure of L'Hôpital.** $\\lim_{x\\to\\infty}\\frac{\\sin x}{x} = 0$ by the squeeze theorem ($|\\sin x| \\le 1$), yet the derivative quotient $\\cos x$ has no limit. The rule cannot be applied, but the original limit exists: if the derivative quotient fails, the original may still succeed.

**Lesson.** Identify the form first, rewrite products and powers into quotients (logs for powers), and stop relying on L'Hôpital as soon as the form is not indeterminate.`,
      },
      {
        title: "Substitution, parts and partial fractions",
        body: `Evaluate two definite integrals and two indefinite ones.

**(a) Substitution.** $\\int_0^{\\pi/2}\\sin x\\cos x\\,dx$: with $u = \\sin x$, $du = \\cos x\\,dx$ and the limits become $0 \\to 1$:
$\\int_0^1 u\\,du = \\frac12$. (Double-angle check: $\\sin x\\cos x = \\frac12\\sin 2x$, integral $\\left[-\\frac14\\cos 2x\\right]_0^{\\pi/2} = \\frac14 + \\frac14 = \\frac12$.)

**(b) Substitution with a log.** $\\int_0^1 \\frac{x}{x^2+1}\\,dx$: $u = x^2+1$, $du = 2x\\,dx$:
$\\frac12\\int_1^2 \\frac{du}{u} = \\frac12\\ln 2$.

**(c) By parts.** $\\int x e^x\\,dx = x e^x - \\int e^x\\,dx = (x-1)e^x + C$. Differentiate back: $e^x + (x-1)e^x = xe^x$. ✓

**(d) Partial fractions.** $\\frac{1}{x^2-1} = \\frac12\\left(\\frac{1}{x-1} - \\frac{1}{x+1}\\right)$, so
$\\int \\frac{dx}{x^2-1} = \\frac12\\ln\\left|\\frac{x-1}{x+1}\\right| + C$.

**Lesson.** Choose the technique by shape: a factor and its derivative suggest substitution; a product of unlike types (polynomial × exponential, log alone) suggests parts; a proper rational function suggests partial fractions. With definite integrals, either change the limits with the variable or convert back before substituting.`,
      },
      {
        title: "Four improper integrals",
        body: `Decide convergence for four improper integrals.

**(a)** $\\int_1^\\infty \\frac{dx}{x^2} = \\lim_{R\\to\\infty}\\left[-\\frac1x\\right]_1^R = \\lim\\left(1 - \\frac1R\\right) = 1$: converges ($p = 2 > 1$).

**(b)** $\\int_0^1 \\frac{dx}{\\sqrt x} = \\lim_{\\epsilon\\to0^+}\\left[2\\sqrt x\\right]_\\epsilon^1 = 2$: converges ($p = 1/2 < 1$ at 0).

**(c)** $\\int_2^\\infty \\frac{dx}{x\\ln x}$. Substitute $u = \\ln x$: $\\int_{\\ln 2}^\\infty \\frac{du}{u}$, which diverges logarithmically. The integrand tends to 0, yet the area is infinite: a useful reminder that decay to 0 is not enough.

**(d)** $\\int_{-1}^1 \\frac{dx}{x^2}$ must be split at 0: both $\\int_0^1 \\frac{dx}{x^2}$ and $\\int_{-1}^0$ diverge (each equals $\\lim [ -1/x ] = \\infty$). So the whole integral diverges. The naive antiderivative gives $\\left[-1/x\\right]_{-1}^{1} = -2$, a negative "area" for a positive function: proof that the FTC does not apply across a singularity.

**Lesson.** Locate every singularity, split the interval, and test each piece with the p-test or comparison. Never apply an antiderivative across a point where the integrand is undefined.`,
      },
      {
        title: "Five series",
        body: `Decide convergence for five series.

**(a) Geometric.** $\\sum_{n\\ge0}(2/3)^n = \\frac{1}{1-2/3} = 3$, since $|r| = 2/3 < 1$.

**(b) Harmonic.** $\\sum 1/n$ diverges. Group terms: $\\frac{1}{2} + (\\frac13+\\frac14) + (\\frac15+\\dots+\\frac18) + \\dots \\ge \\frac12 + \\frac12 + \\frac12 + \\dots \\to \\infty$. The terms go to 0, so the divergence test says nothing; the blocks do the work.

**(c) Alternating harmonic.** $\\sum (-1)^{n+1}/n$ converges by the alternating series test ($1/n$ decreases to 0). It is not absolutely convergent, since $\\sum 1/n$ diverges. Its sum is $\\ln 2$ (from the Taylor series of $\\ln(1+x)$ at $x=1$, with care).

**(d) Ratio test.** $\\sum \\frac{n!}{n^n}$: $\\left|\\frac{a_{n+1}}{a_n}\\right| = \\left(\\frac{n}{n+1}\\right)^n \\to \\frac1e < 1$, so it converges.

**(e) Exponential series.** $\\sum \\frac{2^n}{n!}$: ratio $2/(n+1) \\to 0 < 1$, converges (to $e^2$). The factorial beats every exponential.

**Lesson.** Match the shape to the test: powers of a constant → geometric; powers of n → p-series; factorials or exponentials → ratio; alternating signs → alternating test, then check absolute convergence separately. When the ratio limit is 1, fall back.`,
      },
      {
        title: "Ordering growth rates",
        body: `Order and compare growth rates.

**(a) Ordering.** $\\log n \\prec \\sqrt n \\prec n \\prec n\\log n \\prec n^2 \\prec 2^n \\prec n! \\prec n^n$ (all as $n\\to\\infty$).

**(b) $\\log n = o(\\sqrt n)$.** Let $t = \\sqrt n$, so $\\log n = 2\\log t$. Then $\\frac{2\\log t}{t} \\to 0$ (for instance by L'Hôpital: $\\frac{2/t}{1} \\to 0$). Powers beat logarithms.

**(c) $n^2 = o(2^n)$.** Consider $q_n = n^2/2^n$. Then $q_{n+1}/q_n = \\left(\\frac{n+1}{n}\\right)^2 \\cdot \\frac12 \\to \\frac12 < 1$, so $q_n$ decreases geometrically to 0 after some point. (Or apply L'Hôpital twice to $\\frac{x^2}{2^x}$.) Exponentials beat every polynomial.

**(d) $2^n = o(n!)$.** $q_n = 2^n/n!$ satisfies $q_{n+1}/q_n = \\frac{2}{n+1} \\to 0 < 1$, so $q_n \\to 0$. Factorials beat exponentials.

**(e) Why it matters.** An $\\Theta(n\\log n)$ sort on $n = 10^6$ does about $2\\times 10^7$ basic steps; an $\\Theta(n^2)$ sort does $10^{12}$: roughly 50,000 times more, which is the difference between seconds and days. The same distinction decides whether an algorithm is practical at scale.

**Lesson.** To compare $f$ and $g$, study $f/g$ (ratio, L'Hôpital, or a known standard limit). Constants and log bases are irrelevant to $\\Theta$, but the choice between polynomial and exponential classes is decisive.`,
      },
      {
        title: "Bisection, Newton and Simpson compared",
        body: `Compare numerical methods on the same problem.

**(a) Bisection for $\\sqrt2$** (root of $x^2 - 2$ on $[1,2]$): midpoints $1.5$ ($f>0$ → $[1,1.5]$), $1.25$ ($f<0$ → $[1.25,1.5]$), $1.375$ ($f<0$ → $[1.375,1.5]$), $1.4375$ ($f>0$ → $[1.375,1.4375]$), … After $k$ steps the error is at most $1/2^{k+1}$: about 3.3 steps per decimal digit, guaranteed.

**(b) Newton for $\\sqrt2$** from $x_0 = 1$: $x_{k+1} = x_k - \\frac{x_k^2-2}{2x_k} = \\frac12\\left(x_k + \\frac{2}{x_k}\\right)$.
$x_1 = 1.5$, $x_2 = 1.4166667$, $x_3 = 1.4142157$, $x_4 = 1.4142136$.
Errors: $8.6\\times10^{-2}$, $2.4\\times10^{-3}$, $2.1\\times10^{-6}$, $1.2\\times10^{-12}$: roughly squaring each step (two digits, then four, then ten). Fast but start-dependent.

**(c) Newton can fail.** For $f(x) = x^3 - 2x + 2$ starting at $x_0 = 0$: $x_1 = 0 - 2/(-2) = 1$, and $x_2 = 1 - 1/1 = 0$: a 2-cycle. Good starts and $f' \\neq 0$ matter.

**(d) Quadrature on $\\int_0^1 x^2\\,dx = 1/3$** with $n = 2$ ($h = 1/2$): trapezoid $\\frac{h}{2}[f(0)+2f(1/2)+f(1)] = \\frac14[0+0.5+1] = 0.375$; Simpson $\\frac{h}{3}[f(0)+4f(1/2)+f(1)] = \\frac{1/6}[0+1+1] = 1/3$, exact because Simpson is exact for cubics.

**Lesson.** Bisection trades speed for a guarantee; Newton trades a guarantee for speed; quadrature rules trade simplicity for order of accuracy. Know the hypotheses of each before choosing.`,
      },
      {
        title: "Binary search and logarithms",
        body: `Binary search on a sorted array of $n$ elements: after $k$ comparisons at most $n/2^{k}$ candidates remain, so we need $n/2^{k} < 1$, i.e. $k > \\log_2 n$. The worst case is $\\lceil \\log_2(n+1)\\rceil$ comparisons.

Numbers: $\\log_2 1000 \\approx 9.97$ (so 10 comparisons), $\\log_2 10^{6} \\approx 19.9$ (20), and $\\log_2 10^{9} \\approx 29.9$ (30). Each factor of 1000 in input size costs only ten more comparisons, while linear search would need $n$ comparisons: $10^9$ versus 30.

Why logarithms are the right language: the recurrence $T(n) = T(n/2) + 1$ unrolls to $T(n) = \\log_2 n + T(1) = \\Theta(\\log n)$. Analytically, the derivative $(\\ln x)' = 1/x$ is positive but decreasing, so $\\log$ grows without bound yet ever more slowly (concave). Comparing to linear: $\\lim_{x\\to\\infty}\\frac{\\ln x}{x} = 0$ by L'Hôpital, so $\\log n = o(n)$.

The same logarithm appears whenever an algorithm discards a constant fraction of the input each step: balanced tree search, exponentiation by squaring, bit-length of a number. The base changes the constant only, which is why $\\Theta(\\log n)$ is written without a base.

**Lesson.** A recurrence that halves the input gives logarithmic time; the derivative and limit tools explain the shape, while the recurrence explains the exact count.`,
      },
      {
        title: "Gradient descent on a quadratic",
        body: `Gradient descent is calculus driving an algorithm. Minimise $f(w) = (w-3)^2 + 1$ with the update $w_{k+1} = w_k - \\eta f'(w_k)$, where $\\eta > 0$ is the learning rate.

Here $f'(w) = 2(w-3)$, so
$w_{k+1} = w_k - 2\\eta(w_k - 3) = (1-2\\eta)w_k + 6\\eta$.
The fixed point is $w^{*} = 3$ (the minimiser). Subtract 3 from both sides: the error $e_k = w_k - 3$ obeys
$e_{k+1} = (1-2\\eta)e_k$.
This is a fixed-point iteration with multiplier $|1-2\\eta|$, so it converges iff $|1-2\\eta| < 1$, i.e. $0 < \\eta < 1$. With $\\eta = 1/4$ the error halves every step; with $\\eta = 1$ it flips sign forever ($e_{k+1} = -e_k$); with $\\eta = 3/2$ it doubles and diverges.

Trace from $w_0 = 0$ with $\\eta = 1/4$:
$w_1 = 1.5$, $w_2 = 2.25$, $w_3 = 2.625$, errors $3, 1.5, 0.75, 0.375$.
The objective falls too: $f(0) = 10$, $f(1.5) = 3.25$, $f(2.25) = 1.5625$, approaching 1 from above.

Also note that Newton's method would jump to 3 in one step for this quadratic, because $w - f/f' = w - \\frac{(w-3)^2+1}{2(w-3)}$ is not exactly 3 (the +1 spoils it) but converges quadratically. Gradient descent is simpler and more general, but the step size decides everything.

**Lesson.** Stability of an iterative algorithm is a derivative question: the error multiplier is $g'(w^{*})$ for the iteration $g(w) = w - \\eta f'(w)$, and convergence needs its absolute value below 1.`,
      },
      {
        title: "Harmonic numbers and integral bounds",
        body: `The harmonic numbers $H_n = 1 + \\frac12 + \\dots + \\frac1n$ are the standard example of logarithmic growth in algorithm analysis.

Bound them by integrals. Since $1/x$ is decreasing, on $[k, k+1]$ we have $\\frac{1}{k+1} \\le \\int_k^{k+1}\\frac{dx}{x} \\le \\frac1k$. Summing from $k = 1$ to $n-1$:
$H_n - 1 \\le \\ln n \\le H_n - \\frac1n$,
so $\\ln(n+1) \\le H_n \\le 1 + \\ln n$. Hence $H_n = \\Theta(\\log n)$, and since $\\ln n \\to \\infty$, the harmonic series diverges: a second proof of $\\sum 1/n = \\infty$, now by the fundamental theorem.

Numbers: $H_{10} = 2.92897$, while $\\ln 11 = 2.39790$ and $1 + \\ln 10 = 3.30259$ bracket it. $H_{1000} \\approx 7.48547$, and $\\ln 1001 \\approx 6.90875$, so the gap is slowly widening (it tends to the Euler–Mascheroni constant $\\gamma \\approx 0.5772$).

Where it shows up: expected comparisons in quicksort are about $2n\\ln n$; the coupon-collector waiting time is $nH_n$; a loop that runs $n/k$ steps for each $k$ totals $nH_n = \\Theta(n\\log n)$; and the amortised analysis of growable arrays often sums harmonic-like series.

**Lesson.** Integrals bound sums: when a summand is monotone, compare it with an integral of the same function. This is how $\\sum 1/n$, $\\sum 1/n^2$, and $H_n$ get their exact growth class without computing the sum.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). $\\lim_{x\\to 0}\\frac{e^{3x}-1}{x}$ equals

(A) 0
(B) 1
(C) 3
(D) $e^3$`,
        answer: `The correct choice is **(C): 3**.

Rewrite using the standard limit $\\frac{e^u-1}{u}\\to 1$ with $u = 3x$:
$\\frac{e^{3x}-1}{x} = 3\\cdot\\frac{e^{3x}-1}{3x} \\to 3\\cdot 1 = 3$.

L'Hôpital agrees: $\\frac{3e^{3x}}{1} \\to 3$.

Trap: the exponent's coefficient multiplies the answer; $(e^{3x}-1)/x$ is not 1. Option (B) confuses it with $(e^x-1)/x$.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Let $f(x) = |x|$. Which statement is TRUE at $x = 0$?

(A) $f$ is continuous and differentiable
(B) $f$ is continuous but not differentiable
(C) $f$ is differentiable but not continuous
(D) $f$ is neither continuous nor differentiable`,
        answer: `The correct choice is **(B)**.

Continuity: $|x| \\to 0 = f(0)$, so $f$ is continuous. Differentiability: the difference quotient is $|h|/h$, equal to $1$ for $h>0$ and $-1$ for $h<0$. The one-sided limits differ, so $f'(0)$ does not exist.

(A) is false because of the corner; (C) is impossible: differentiability implies continuity; (D) is false because continuity holds.

Trap: "continuous" is not "smooth". A corner is the standard example where the two notions separate.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). To which function can Rolle's theorem be applied on $[-1, 1]$?

(A) $f(x) = |x|$
(B) $f(x) = 1/x$
(C) $f(x) = x^2 - 1$
(D) $f(x) = x^3$`,
        answer: `The correct choice is **(C)**.

Rolle needs continuity on $[-1,1]$, differentiability on $(-1,1)$, and equal endpoint values. For $x^2-1$: a polynomial (continuous and differentiable everywhere) and $f(-1) = f(1) = 0$. The conclusion $f'(c) = 2c = 0$ gives $c = 0$. ✓

- **(A)** is continuous but not differentiable at 0, and the conclusion fails: no $c$ has $f'(c)=0$ since $f' = \\pm1$.
- **(B)** is not defined at 0, so it is not continuous on $[-1,1]$ (and not bounded).
- **(D)** is differentiable but $f(-1) = -1 \\neq 1 = f(1)$: the equal-endpoints hypothesis fails (that is exactly why $x^3$ can be strictly increasing).

Trap: all three hypotheses matter, and (A) shows the conclusion can genuinely fail without differentiability.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). $\\int_0^1 x e^{x^2}\\,dx$ equals

(A) $\\frac{e-1}{2}$
(B) $e - 1$
(C) $\\frac{e^2-1}{2}$
(D) $\\frac12$`,
        answer: `The correct choice is **(A): $\\frac{e-1}{2}$**.

Substitute $u = x^2$, $du = 2x\\,dx$; the limits $x=0,1$ become $u=0,1$:
$\\int_0^1 x e^{x^2}dx = \\frac12\\int_0^1 e^u\\,du = \\frac12(e-1)$.

(B) forgets the $1/2$ from $du = 2x\\,dx$. (C) would come from $e^{2u}$ or limits up to 2, i.e. $\\int_0^2 e^u du/2$. (D) is the value of $\\int_0^1 x\\,dx$, ignoring the exponential.

Trap: the substitution factor $1/2$ is the most common slip.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which series DIVERGES?

(A) $\\sum_{n\\ge1} \\frac{1}{n^2}$
(B) $\\sum_{n\\ge0} \\frac{1}{2^n}$
(C) $\\sum_{n\\ge1} \\frac{1}{n}$
(D) $\\sum_{n\\ge1} \\frac{1}{n^3}$`,
        answer: `The correct choice is **(C)**: the harmonic series $\\sum 1/n$ diverges.

Group terms: $\\frac12 + (\\frac13+\\frac14) + (\\frac15+\\dots+\\frac18) + \\dots \\ge \\frac12 + \\frac12 + \\frac12 + \\dots$, which is unbounded. Its partial sums grow like $\\ln n$.

The others converge: (A) and (D) are p-series with $p = 2, 3 > 1$; (B) is geometric with ratio $1/2 < 1$ (sum 2).

Trap: the terms of the harmonic series tend to 0, so the divergence test is inconclusive; "terms → 0" does not imply convergence.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). If $f$ is differentiable at $a$, which statement is NECESSARILY true?

(A) $f'$ is continuous at $a$
(B) $f$ is continuous at $a$
(C) $f$ has a local extremum at $a$
(D) $f''(a)$ exists`,
        answer: `The correct choice is **(B)**.

Differentiability at $a$ implies continuity at $a$: $f(a+h)-f(a) = h\\cdot\\frac{f(a+h)-f(a)}{h} \\to 0\\cdot f'(a) = 0$.

Why the others fail:
- **(A)** is false in general: $f(x) = x^2\\sin(1/x)$ (with $f(0)=0$) is differentiable at 0 but $f'$ has no limit there.
- **(C)** is false: $f(x) = x$ is differentiable at 0 with neither a max nor a min.
- **(D)** is false: $f(x) = x^2\\sin(1/x)$ again, or simply $f(x) = |x|x$ at 0: $f'$ exists but is not differentiable at 0.

Trap: the implication goes one way only. Continuous does not imply differentiable, and differentiable does not imply a continuous derivative or a second derivative.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). $\\lim_{x\\to\\infty}\\frac{\\ln x}{x^2}$ equals

(A) $\\infty$
(B) 0
(C) 1
(D) $\\frac12$`,
        answer: `The correct choice is **(B): 0**.

The form is $\\infty/\\infty$, so L'Hôpital applies: $\\frac{1/x}{2x} = \\frac{1}{2x^2} \\to 0$. More generally $\\ln x = o(x^\\epsilon)$ for every $\\epsilon > 0$, so any positive power of $x$ beats the logarithm.

Options (C) and (D) confuse the behaviour near $x=1$ with behaviour at infinity; (A) would be the limit of $x^2/\\ln x$.

Trap: at $x = 1$ the value is 0, but the limit at infinity is what is asked, and it is also 0 for a different reason: the denominator grows polynomially.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). The function $f(x) = x^3 - 3x$ has a local maximum at

(A) $x = -1$
(B) $x = 1$
(C) $x = 0$
(D) $x = 2$`,
        answer: `The correct choice is **(A): $x = -1$**.

$f' = 3x^2 - 3 = 3(x-1)(x+1)$, so the stationary points are $\\pm1$. $f'' = 6x$: at $x = -1$, $f'' = -6 < 0$ (local maximum); at $x = 1$, $f'' = 6 > 0$ (local minimum). Values: $f(-1) = 2$, $f(1) = -2$.

$x = 0$ is not stationary ($f'(0)=-3$) and $x=2$ is an endpoint of no interval here; neither is a local maximum.

Trap: solving $f'=0$ gives both candidates; the sign of $f''$ (or a sign chart) decides which is which.
`,
      },
      {
        question: `GATE-style written question (2 marks). Evaluate $\\lim_{x\\to0}\\frac{1-\\cos x}{x\\sin x}$.`,
        answer: `The form is $0/0$, so apply L'Hôpital:
$\\frac{1-\\cos x}{x\\sin x} \\to \\frac{\\sin x}{\\sin x + x\\cos x}$.
This is still $0/0$ at 0 (numerator 0, denominator 0), so apply again:
$\\frac{\\cos x}{\\cos x + \\cos x - x\\sin x} = \\frac{\\cos x}{2\\cos x - x\\sin x} \\to \\frac{1}{2}$.
So the limit is **1/2**.

Alternative with standard limits: $\\frac{1-\\cos x}{x^2} \\cdot \\frac{x}{\\sin x} \\to \\frac12 \\cdot 1 = \\frac12$.

Trap: stopping after the first application (the form is still indeterminate) or cancelling $\\sin x$ incorrectly (the denominator is a sum, not a product).
`,
      },
      {
        question: `GATE-style written question (2 marks). Find every $c \\in (0,2)$ guaranteed by the mean value theorem for $f(x) = x^3 - x$ on $[0,2]$.`,
        answer: `The hypotheses hold: $f$ is a polynomial, so continuous on $[0,2]$ and differentiable on $(0,2)$.

Average rate: $\\frac{f(2)-f(0)}{2-0} = \\frac{(8-2)-0}{2} = 3$.

Set $f'(c) = 3$: $3c^2 - 1 = 3 \\Rightarrow c^2 = 4/3 \\Rightarrow c = \\pm\\frac{2}{\\sqrt3}$. Only $c = 2/\\sqrt3 \\approx 1.155$ lies in $(0,2)$.

So the MVT point is $c = 2/\\sqrt3$. Check: $f'(2/\\sqrt3) = 3(4/3) - 1 = 3$. ✓

Trap: solve the equation and then filter by the open interval; the negative root is outside.
`,
      },
      {
        question: `GATE-style written question (2 marks). Find the global maximum and minimum of $f(x) = x^4 - 2x^2$ on $[-2, 2]$, and list all local extrema.`,
        answer: `$f'(x) = 4x^3 - 4x = 4x(x-1)(x+1)$, so the critical points are $x = -1, 0, 1$. Evaluate at critical points and endpoints:
$f(-2) = 16 - 8 = 8$, $f(-1) = 1 - 2 = -1$, $f(0) = 0$, $f(1) = -1$, $f(2) = 8$.

Global maximum: **8** (at $x = \\pm2$, endpoints). Global minimum: **−1** (at $x = \\pm1$).

Local extrema from $f'' = 12x^2 - 4$: at $x = \\pm1$, $f'' = 8 > 0$ (local minima, −1); at $x = 0$, $f'' = -4 < 0$ (local maximum, 0).

Trap: the global maximum here is at the endpoints, not at the local maximum $x=0$: always compare all candidates.
`,
      },
      {
        question: `GATE-style written question (2 marks). Evaluate $\\int x\\ln x\\,dx$ for $x > 0$.`,
        answer: `Use integration by parts with $u = \\ln x$ and $dv = x\\,dx$: then $du = \\frac{dx}{x}$ and $v = \\frac{x^2}{2}$.
$\\int x\\ln x\\,dx = \\frac{x^2}{2}\\ln x - \\int \\frac{x^2}{2}\\cdot\\frac{1}{x}\\,dx = \\frac{x^2}{2}\\ln x - \\frac12\\int x\\,dx = \\frac{x^2}{2}\\ln x - \\frac{x^2}{4} + C$.

Check by differentiating: $x\\ln x + \\frac{x}{2} - \\frac{x}{2} = x\\ln x$. ✓

Trap: choosing $u = x$, $dv = \\ln x\\,dx$ makes it worse ($v$ needs an antiderivative of $\\ln x$, which is itself a parts problem). The priority rule (logs first for $u$) prevents that.
`,
      },
      {
        question: `GATE-style written question (2 marks). Evaluate $\\int \\frac{dx}{x^2 + 4x + 13}$.`,
        answer: `Complete the square: $x^2 + 4x + 13 = (x+2)^2 + 9 = (x+2)^2 + 3^2$.

Use $\\int \\frac{du}{u^2 + a^2} = \\frac1a\\arctan\\frac{u}{a} + C$ with $u = x+2$, $a = 3$ (and $du = dx$):

$\\int \\frac{dx}{x^2+4x+13} = \\frac13\\arctan\\!\\left(\\frac{x+2}{3}\\right) + C$.

Check the derivative: $\\frac13\\cdot\\frac{1}{1 + ((x+2)/3)^2}\\cdot\\frac13 = \\frac{1}{9 + (x+2)^2}$. ✓

Trap: forgetting the $1/a = 1/3$ factor, or completing the square incorrectly as $(x+4)^2 + 13 - 16 = (x+4)^2 - 3$ (sign error: it is $(x+2)^2 + 9$).
`,
      },
      {
        question: `GATE-style written question (2 marks). Decide whether each converges, with a reason.
(a) $\\int_1^\\infty e^{-x}\\,dx$
(b) $\\int_1^\\infty \\frac{dx}{\\sqrt x}$
(c) $\\sum_{n\\ge1} \\frac{n^2}{2^n}$
(d) $\\sum_{n\\ge2} \\frac{1}{n\\ln n}$`,
        answer: `**(a) Converges.** $\\int_1^R e^{-x}dx = e^{-1} - e^{-R} \\to e^{-1} \\approx 0.368$.

**(b) Diverges.** $\\int_1^R x^{-1/2}dx = 2\\sqrt R - 2 \\to \\infty$. This is the p-test at infinity with $p = 1/2 \\le 1$.

**(c) Converges.** Ratio test: $\\frac{a_{n+1}}{a_n} = \\frac{(n+1)^2}{n^2}\\cdot\\frac12 \\to \\frac12 < 1$. (In fact the sum is 6.)

**(d) Diverges.** Integral test with $\\int_2^R \\frac{dx}{x\\ln x} = [\\ln\\ln x]_2^R \\to \\infty$. The terms go to 0 but too slowly.

Trap: in (b) and (d) the integrand tends to 0; that is not enough for convergence. Always compare with a p-integral or apply a test.
`,
      },
      {
        question: `GATE-style written question (2 marks). Let $P_4(x)$ be the degree-4 Maclaurin polynomial of $\\cos x$.
(a) Write $P_4$.
(b) Bound $|\\cos x - P_4(x)|$ for $|x| \\le 0.3$.
(c) Evaluate $P_4(0.3)$ and compare with $\\cos 0.3 \\approx 0.955336$.`,
        answer: `**(a)** $\\cos x = 1 - \\frac{x^2}{2!} + \\frac{x^4}{4!} - \\frac{x^6}{6!} + \\cdots$, so $P_4(x) = 1 - \\frac{x^2}{2} + \\frac{x^4}{24}$.

**(b)** For the alternating cosine series with decreasing terms, the error is bounded by the first omitted term: $|\\cos x - P_4(x)| \\le \\frac{|x|^6}{6!} \\le \\frac{0.3^6}{720} = \\frac{0.000729}{720} \\approx 1.01\\times10^{-6}$.
(The Lagrange remainder gives the same order: $|x|^6/720$ since all cosine derivatives are bounded by 1.)

**(c)** $P_4(0.3) = 1 - 0.045 + 0.0003375 = 0.9553375$, versus $\\cos 0.3 = 0.9553365$: the actual error is about $1.0\\times10^{-6}$, inside the bound. ✓

Trap: using the degree-4 term $x^4/24$ but bounding with the $x^5$ term (cosine has no odd terms); the next nonzero term is degree 6.
`,
      },
      {
        question: `GATE-style written question (2 marks). An open-top box is made from a 12 cm × 12 cm square of cardboard by cutting a square of side $x$ from each corner and folding up the sides.
(a) Write the volume $V(x)$ and its domain.
(b) Find the $x$ that maximises the volume and the maximum volume.`,
        answer: `**(a)** After cutting, the base is $(12 - 2x) \\times (12 - 2x)$ and the height is $x$, so
$V(x) = x(12 - 2x)^2$, with $0 \\le x \\le 6$ (both dimensions must stay nonnegative).

**(b)** Expand or use the product rule:
$V'(x) = (12 - 2x)^2 + x \\cdot 2(12 - 2x)(-2) = (12 - 2x)\\left[(12 - 2x) - 4x\\right] = (12 - 2x)(12 - 6x)$.
So $V' = 0$ at $x = 6$ and $x = 2$. At $x = 6$ the box has zero base ($V = 0$), so it is a minimum. At $x = 2$: $V = 2 \\cdot 8^2 = 128$ cm³.
Confirm with $V''$: $V'' = -12(12 - 2x) + (12 - 6x)(-6) \\cdot$ ... simpler sign chart: $V' > 0$ for $0 < x < 2$ and $V' < 0$ for $2 < x < 6$, so $x = 2$ is the maximum.

Maximum volume: **128 cm³** at $x = 2$ cm.

Trap: forgetting the domain $0 \\le x \\le 6$ and the endpoint $x=6$ (zero volume), or differentiating $(12-2x)^2$ without the inner factor −2.
`,
      },
      {
        question: `GATE-style written question (2 marks). Use Newton's method on $f(x) = x^2 - 5$ starting at $x_0 = 2$.
(a) Write the iteration formula.
(b) Compute $x_1, x_2, x_3$ and compare with $\\sqrt5 \\approx 2.23606798$.`,
        answer: `**(a)** $x_{k+1} = x_k - \\frac{x_k^2 - 5}{2x_k} = \\frac12\\left(x_k + \\frac{5}{x_k}\\right)$.

**(b)** $x_1 = \\frac12(2 + 2.5) = 2.25$.
$x_2 = \\frac12(2.25 + 5/2.25) = \\frac12(2.25 + 2.222222) = 2.2361111$.
$x_3 = \\frac12(2.2361111 + 5/2.2361111) = \\frac12(2.2361111 + 2.2360248) = 2.2360680$.

Errors: $0.01393$, $4.31\\times10^{-5}$, $4\\times10^{-10}$: the number of correct digits roughly doubles (quadratic convergence), because $x^* = \\sqrt5$ is a simple root.

Trap: Newton converges fast only near the root. Starting at 0 would divide by $f'(0) = 0$ and fail outright, and some starts produce cycles.
`,
      },
      {
        question: `GATE-style written question (2 marks).
(a) Order these from slowest to fastest growth: $n\\log n$, $2^n$, $\\log n$, $n$, $\\sqrt n$, $n!$, $n^2$.
(b) Prove $2^n = o(n!)$.
(c) True or false: $n! = O(2^n)$. Justify.`,
        answer: `**(a)** $\\log n \\prec \\sqrt n \\prec n \\prec n\\log n \\prec n^2 \\prec 2^n \\prec n!$.

**(b)** Let $q_n = 2^n/n!$. Then $\\frac{q_{n+1}}{q_n} = \\frac{2}{n+1} \\to 0 < 1$, so $q_n \\to 0$; equivalently $2^n/n! \\to 0$, which is the definition of $2^n = o(n!)$.

**(c) False.** Since $2^n/n! \\to 0$, we have $2^n = O(n!)$ (the exponential is bounded by the factorial), not the reverse. Intuitively $n!$ has $n$ factors each growing with $n$, while $2^n$ has $n$ factors all equal to 2. $n!$ is not even polynomially bounded.

Trap: $O$ is an upper bound, so $n! = O(n^n)$ and $2^n = O(n!)$ are true, but $n! = O(2^n)$ is not. Always ask which side is the bound.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Binary search is run on a sorted array of 1000 elements. What is the worst-case number of comparisons?

(A) 3
(B) 10
(C) 500
(D) 1000`,
        answer: `The correct choice is **(B): 10**.

Each comparison halves the candidate range: 1000 → 500 → 250 → 125 → 63 → 32 → 16 → 8 → 4 → 2 → 1, which is 10 halvings. Formally the worst case is $\\lceil\\log_2(n+1)\\rceil = \\lceil\\log_2 1001\\rceil = 10$ since $2^9 = 512 < 1001 \\le 1024 = 2^{10}$.

(A) 3 is far too small (that would handle only 8 elements); (C) and (D) describe linear search. Trap: the base-2 logarithm counts halvings, and the answer is a count of comparisons, not the value $\\log_2 1000 \\approx 9.97$ itself.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Gradient descent minimises $f(w) = (w-3)^2$ with update $w_{k+1} = w_k - \\eta f'(w_k)$. Starting from $w_0 = 1$ with $\\eta = 0.1$, what is $w_1$?

(A) 0.6
(B) 1.4
(C) 1.9
(D) 2.8`,
        answer: `The correct choice is **(B): 1.4**.

$f'(w) = 2(w-3)$, so $f'(1) = -4$ and
$w_1 = 1 - 0.1\\cdot(-4) = 1 + 0.4 = 1.4$.

The negative derivative means $f$ decreases as $w$ increases, so the step moves right, toward the minimiser 3. (A) subtracts the magnitude with the wrong sign; (C) would be $\\eta = 0.25$; (D) overshoots.

Trap: the update subtracts $\\eta f'$, and $f'$ is negative here, so the step is an increase.
`,
      },
      {
        question: `GATE-style written question (2 marks). A running time is $T(n) = n\\log_2 n + 3n$ for $n \\ge 1$.
(a) Prove $T(n) = \\Theta(n\\log n)$.
(b) Is $T(n) = O(n^2)$? Is $T(n) = \\Omega(n\\sqrt n)$? Justify each.`,
        answer: `**(a)** For $n \\ge 2$, $\\log_2 n \\ge 1$, so $n\\log n \\le T(n)$ (lower bound, constant 1). Also $3n \\le 3n\\log n$, so $T(n) \\le 4n\\log n$ (upper bound, constant 4). Hence $c_1 n\\log n \\le T(n) \\le c_2 n\\log n$ with $c_1 = 1$, $c_2 = 4$, i.e. $T = \\Theta(n\\log n)$.

**(b)** $T = O(n^2)$: yes, since $n\\log n \\le n^2$ for $n \\ge 1$, so $T \\le 4n^2$ for $n \\ge 2$.
$T = \\Omega(n\\sqrt n)$: no. Compute $\\frac{T}{n\\sqrt n} = \\frac{\\log_2 n + 3}{\\sqrt n} \\to 0$ (powers beat logarithms), so $T = o(n\\sqrt n)$, which contradicts $T = \\Omega(n\\sqrt n)$.

Trap: $\\Theta(n\\log n)$ is a tight class, not an upper bound: $T$ is also $O(n^2)$ and $O(n\\sqrt n)$, but it is not $\\Omega(n\\sqrt n)$. Always check the direction of the bound.
`,
      },
      {
        question: `GATE-style written question (2 marks). A system component has survival probability $p(t) = e^{-\\lambda t}$ for $t \\ge 0$, with $\\lambda > 0$.
(a) Show $p$ is decreasing and find $p(0)$ and $\\lim_{t\\to\\infty} p(t)$.
(b) The mean lifetime is $\\int_0^\\infty t\\,\\lambda e^{-\\lambda t}\\,dt$. Evaluate it.
(c) Find the median lifetime, where $p(t) = 1/2$.`,
        answer: `**(a)** $p'(t) = -\\lambda e^{-\\lambda t} < 0$ for all $t$, so $p$ is strictly decreasing. $p(0) = 1$ and $\\lim_{t\\to\\infty} e^{-\\lambda t} = 0$.

**(b)** Integrate by parts with $u = t$, $dv = \\lambda e^{-\\lambda t}dt$ (so $v = -e^{-\\lambda t}$):
$\\int_0^\\infty t\\lambda e^{-\\lambda t}dt = \\left[-t e^{-\\lambda t}\\right]_0^\\infty + \\int_0^\\infty e^{-\\lambda t}dt = 0 + \\frac{1}{\\lambda}$.
The boundary term vanishes at both ends (at $\\infty$ because $t e^{-\\lambda t} \\to 0$). So the mean lifetime is $1/\\lambda$.

**(c)** $e^{-\\lambda t} = 1/2 \\Rightarrow -\\lambda t = -\\ln 2 \\Rightarrow t = \\frac{\\ln 2}{\\lambda} \\approx \\frac{0.693}{\\lambda}$.

The median is below the mean ($\\ln 2 < 1$), as expected for a right-skewed exponential tail. Trap: the density is $\\lambda e^{-\\lambda t}$, not $e^{-\\lambda t}$; forgetting the normalising $\\lambda$ gives mean $1/\\lambda^2$ instead of $1/\\lambda$.
`,
      },
    ],
    cheat: [
      `Limit: f(x) → L as x → a means the values can be made arbitrarily close to L; f(a) is irrelevant. The two-sided limit exists iff the left and right limits exist and agree.`,
      `Standard limits: sin x/x → 1; (1 − cos x)/x² → 1/2; (eˣ − 1)/x → 1; ln(1 + x)/x → 1; (1 + x)^(1/x) → e as x → 0.`,
      `L'Hôpital: only for 0/0 or ∞/∞, and only when the derivative quotient has a limit. If it fails, the original may still exist (sin x/x at ∞). Rewrite 0·∞, ∞ − ∞ and powers (take logs) into quotients first.`,
      `Continuity at a: f(a) defined, the limit exists, and they match. IVT: continuous plus a sign change ⇒ a root. EVT: continuous on a closed bounded interval ⇒ max and min are attained.`,
      `Derivative: f′(a) = lim [f(a + h) − f(a)]/h. Tangent: y = f(a) + f′(a)(x − a). Rules: (fg)′ = f′g + fg′; (f/g)′ = (f′g − fg′)/g²; chain (f ∘ g)′ = f′(g(x))·g′(x).`,
      `Differentiable ⇒ continuous, not conversely: |x| (corner), x^(2/3) (cusp), √x at 0 (vertical tangent), sin(1/x) (oscillation). A derivative need not be continuous.`,
      `Basic derivatives: (xⁿ)′ = n xⁿ⁻¹; (eˣ)′ = eˣ; (ln x)′ = 1/x; (sin x)′ = cos x; (cos x)′ = −sin x; (tan x)′ = sec² x; (arctan x)′ = 1/(1 + x²); (arcsin x)′ = 1/√(1 − x²).`,
      `Taylor at a: Pₙ(x) = Σ f⁽ᵏ⁾(a)(x − a)ᵏ/k!. Remainder for some c between a and x: f⁽ⁿ⁺¹⁾(c)(x − a)ⁿ⁺¹/(n + 1)!. Learn eˣ, sin x, cos x, ln(1 + x) and 1/(1 − x) (radius 1).`,
      `MVT: continuous on [a,b], differentiable on (a,b) ⇒ f′(c) = (f(b) − f(a))/(b − a). Rolle is the f(a) = f(b) case. Consequences: f′ = 0 ⇒ constant; f′ > 0 ⇒ increasing; |f′| ≤ M ⇒ |f(x) − f(y)| ≤ M|x − y|.`,
      `Extrema on [a,b]: check f′ = 0, f′ undefined, and endpoints, then compare values. f″ > 0 local min, f″ < 0 local max, f″ = 0 inconclusive. f′ = 0 alone is not an extremum (x³ at 0).`,
      `Shape: f′ > 0 increasing, f′ < 0 decreasing; f″ > 0 concave up, f″ < 0 concave down; an inflection needs a concavity change, not just f″ = 0 (x⁴ at 0).`,
      `FTC: if F(x) = ∫ from a to x of f, then F′ = f; ∫ from a to b of f = F(b) − F(a). Properties: linearity, ∫ₐᵇ + ∫_b^c = ∫ₐ^c, reversal changes sign, even/odd symmetry. Average value = (1/(b − a))·∫ₐᵇ f.`,
      `Integration: substitution ∫ f(g(x))g′(x) dx = ∫ f(u) du (change the limits); parts ∫ u dv = uv − ∫ v du (choose u by logs, inverse trig, algebraic, trig, exponential); partial fractions after dividing to a proper fraction.`,
      `Standard integrals: ∫ dx/x = ln|x|; ∫ dx/(x² + a²) = (1/a) arctan(x/a); ∫ dx/√(a² − x²) = arcsin(x/a); ∫ dx/(a² − x²) = (1/2a) ln|(a + x)/(a − x)|.`,
      `Improper integrals: the integral of 1/xᵖ on [1, ∞) converges iff p > 1; on (0, 1] iff p < 1. Split at every singularity and test each piece; comparison with a p-integral decides the rest. The integral of 1/(x ln x) on [2, ∞) diverges.`,
      `Series: terms → 0 is necessary, not sufficient (harmonic Σ1/n diverges). Geometric Σrⁿ converges iff |r| < 1, to 1/(1 − r). p-series Σ1/nᵖ converges iff p > 1. Ratio test: limit < 1 converges, > 1 diverges, = 1 inconclusive. Alternating with decreasing terms → 0 converges, error ≤ first omitted term.`,
      `Growth: 1 ≺ log log n ≺ log n ≺ √n ≺ n ≺ n log n ≺ n² ≺ n³ ≺ 2ⁿ ≺ n! ≺ nⁿ. log n = o(nᵋ) for every ε > 0; nᵏ = o(2ⁿ); 2ⁿ = o(n!); log(n!) = Θ(n log n) (Stirling).`,
      `Numerics: bisection halves the error each step, guaranteed with a sign change, about 3.3 steps per digit. Newton x₊ = x − f/f′ doubles correct digits near a simple root but can diverge or cycle. Secant has order 1.618. Trapezoid error O(h²), Simpson O(h⁴) and exact for cubics.`,
      `Trap list: (fg)′ ≠ f′g′; (f/g)′ ≠ f′/g′; ∫fg ≠ ∫f·∫g; 0/0 is indeterminate, not zero; f′ = 0 does not imply an extremum; continuous does not imply differentiable; terms → 0 does not imply a converging series; L'Hôpital only for the right forms.`,
      `Exam strategy: classify the question first (limit, continuity, derivative, extremum, MVT, integral, series, growth, numerics), check the hypotheses before applying a theorem, and confirm with a sign chart or a small example when unsure.`,
    ],
    recap: `Calculus is two operations and one bridge. The derivative measures change at a point; the integral accumulates change over an interval; the fundamental theorem says each undoes the other. Everything in this chapter is a consequence of that triangle.

Limits make the definitions honest: approaching is not arriving, and the value at a point is irrelevant. Continuity adds that the value is where the approach lands, which is what lets the intermediate value theorem guarantee roots and the extreme value theorem guarantee extrema. Differentiability is stronger than continuity and fails at corners, cusps and vertical tangents; the derivative is the limit of secant slopes, which is why its rules are the algebra of that limit. Taylor polynomials turn local derivative information into global approximation, with the remainder as the price of truncation.

The mean value theorems convert derivative information back into statements about the function: constancy, monotonicity, Lipschitz bounds and root counts. That is exactly the logic of maxima and minima, where the candidates are stationary points, singular points and endpoints, and the tests only classify them. L'Hôpital is the MVT applied to quotients.

For integration, the rectangle picture defines the object and antiderivatives compute it, with substitution and parts reversing the chain and product rules. Improper integrals and series extend accumulation to infinity, where convergence must be proved rather than assumed: p-tests, comparison, ratio and alternating tests. Growth rates turn the whole toolkit into computer science, ordering n log n against n², and numerical methods replace the formulas that fail with algorithms that converge, each with its own speed and guarantees. The exam habit that ties it together: state the hypotheses, choose the tool by the question's shape, and verify with a small example.`,
    code: {
      title: "Calculus as executable checks",
      language: "python",
      code: `"""Calculus of the chapter, run as executable checks.

Pure standard library: limit tables, numeric derivatives, a mean-value point,
Riemann sums and Simpson's rule, Taylor polynomials, harmonic growth, and
bisection versus Newton for sqrt(2).
"""
import math


def limit_table(f, a, hs=(0.5, 0.1, 0.01, 0.001)):
    """Left and right values as the distance to a shrinks."""
    return [(h, f(a - h), f(a + h)) for h in hs]


def num_deriv(f, a, h=1e-6):
    """Central difference, accurate to O(h^2)."""
    return (f(a + h) - f(a - h)) / (2 * h)


def mvt_point(f, df, a, b, steps=80):
    """Bisection for the c in (a, b) where df(c) equals the secant slope."""
    slope = (f(b) - f(a)) / (b - a)
    lo, hi = a, b
    for _ in range(steps):
        mid = (lo + hi) / 2
        if (df(lo) - slope) * (df(mid) - slope) <= 0:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def riemann(f, a, b, n, rule='left'):
    dx = (b - a) / n
    if rule == 'left':
        return sum(f(a + i * dx) for i in range(n)) * dx
    if rule == 'right':
        return sum(f(a + (i + 1) * dx) for i in range(n)) * dx
    if rule == 'mid':
        return sum(f(a + (i + 0.5) * dx) for i in range(n)) * dx
    return dx * ((f(a) + f(b)) / 2 + sum(f(a + i * dx) for i in range(1, n)))


def simpson(f, a, b, n):
    """Composite Simpson: n must be even."""
    assert n % 2 == 0
    dx = (b - a) / n
    odd = sum(f(a + i * dx) for i in range(1, n, 2))
    even = sum(f(a + i * dx) for i in range(2, n, 2))
    return dx / 3 * (f(a) + f(b) + 4 * odd + 2 * even)


def taylor(coeffs, x):
    """Evaluate sum c_k x^k with Horner's rule."""
    total = 0.0
    for c in reversed(coeffs):
        total = total * x + c
    return total


def bisection(f, a, b, steps=60):
    assert f(a) * f(b) <= 0
    for _ in range(steps):
        mid = (a + b) / 2
        if f(a) * f(mid) <= 0:
            b = mid
        else:
            a = mid
    return (a + b) / 2


def newton(f, df, x0, steps=8):
    x = x0
    for _ in range(steps):
        x = x - f(x) / df(x)
    return x


def harmonic(n):
    return sum(1 / k for k in range(1, n + 1))


# ---------------------------------------------------------------- checks

# Limits: sin x / x approaches 1; one-sided values of |x|/x disagree.
rows = limit_table(lambda x: math.sin(x) / x if x else float('nan'), 0)
assert abs(rows[-1][1] - 1) < 1e-5 and abs(rows[-1][2] - 1) < 1e-5
left_right = limit_table(lambda x: abs(x) / x, 0, (0.1,))
assert left_right[0][1] == -1 and left_right[0][2] == 1

# Derivatives.
assert abs(num_deriv(lambda x: x * x, 2) - 4) < 1e-5
assert abs(num_deriv(math.sin, 0) - 1) < 1e-6

# Mean value theorem: x^2 on [1, 3] has c = 2.
assert abs(mvt_point(lambda x: x * x, lambda x: 2 * x, 1, 3) - 2) < 1e-9

# Integration: exact 8/3 for x^2 on [0, 2]; Simpson is exact for x^2 on [0, 1].
exact = 8 / 3
assert abs(riemann(lambda x: x * x, 0, 2, 200, 'left') - exact) < 0.02
assert abs(riemann(lambda x: x * x, 0, 2, 200, 'mid') - exact) < 1e-4
assert abs(simpson(lambda x: x * x, 0, 1, 2) - 1 / 3) < 1e-12
assert abs(simpson(lambda x: x * x, 0, 1, 2) - 1 / 3) < abs(riemann(lambda x: x * x, 0, 1, 2, 'trap') - 1 / 3)

# Taylor: the degree-5 Maclaurin polynomial of sin at 0.5.
sin5 = [0, 1, 0, -1 / 6, 0, 1 / 120]
assert abs(taylor(sin5, 0.5) - math.sin(0.5)) < 3e-4
exp3 = [1, 1, 1 / 2, 1 / 6]
assert abs(taylor(exp3, 0.1) - math.exp(0.1)) < 1e-4

# Harmonic growth: H_1000 is about ln(1000) + gamma.
gamma = 0.5772156649
assert abs(harmonic(1000) - 7.48547) < 1e-4
assert abs(harmonic(1000) - (math.log(1000) + gamma)) < 0.05

# Root finding: sqrt(2).
assert abs(bisection(lambda x: x * x - 2, 1, 2) - math.sqrt(2)) < 1e-12
assert abs(newton(lambda x: x * x - 2, lambda x: 2 * x, 1) - math.sqrt(2)) < 1e-12

# Geometric series partial sums approach 2.
assert abs(sum(0.5 ** k for k in range(30)) - 2) < 1e-8

print('limit of sin x / x from both sides:', [round(row[1], 5) for row in rows], [round(row[2], 5) for row in rows])
print('|x|/x: left', left_right[0][1], 'right', left_right[0][2])
print('numeric derivative of x^2 at 2:', round(num_deriv(lambda x: x * x, 2), 6), 'of sin at 0:', round(num_deriv(math.sin, 0), 6))
print('MVT point for x^2 on [1, 3]:', round(mvt_point(lambda x: x * x, lambda x: 2 * x, 1, 3), 6))
print('left Riemann n=200:', round(riemann(lambda x: x * x, 0, 2, 200, 'left'), 6), 'exact:', round(exact, 6))
print('Simpson x^2 on [0,1]:', round(simpson(lambda x: x * x, 0, 1, 2), 8), 'trapezoid:', round(riemann(lambda x: x * x, 0, 1, 2, 'trap'), 6))
print('sin(0.5) vs degree-5 Taylor:', round(math.sin(0.5), 6), round(taylor(sin5, 0.5), 6))
print('H_1000:', round(harmonic(1000), 5), 'ln(1000)+gamma:', round(math.log(1000) + gamma, 5))
print('sqrt(2): bisection', round(bisection(lambda x: x * x - 2, 1, 2), 10), 'Newton', round(newton(lambda x: x * x - 2, lambda x: 2 * x, 1), 10))
print('all calculus checks passed')
`,
      explanation: `This script runs the chapter's computations numerically: limit tables from both sides, central-difference derivatives, a bisection search for the mean-value point, Riemann sums and Simpson's rule compared with exact values, Taylor polynomials, harmonic-number growth against ln n + gamma, and bisection versus Newton for sqrt(2). Each block ends with an assertion, so a failure points at the exact formula or hypothesis that broke.`,
    },
    diagram: {
      title: "Choosing a calculus tool",
      caption: "Classify the question first; the branch names the tool and the hypothesis to check.",
      mermaid: `flowchart TD
S[What is asked?] --> L[Limit]
S --> C[Continuity]
S --> D[Derivative]
S --> I[Integral]
S --> X[Series or growth]
L --> L1{Indeterminate form?}
L1 -->|Yes| L2[Factor, use a standard limit, or L'Hopital]
L1 -->|No| L3[Substitute directly]
C --> C1{Sign change on an interval?}
C1 -->|Yes| C2[Root by IVT or bisection]
D --> D1{What is it for?}
D1 -->|Slope or rate| D2[Rules plus chain rule]
D1 -->|Extremum| D3[Critical points plus endpoints]
D1 -->|Approximation| D4[Taylor with remainder]
I --> I1{Which shape?}
I1 -->|Composite| I2[Substitution]
I1 -->|Product| I3[Integration by parts]
I1 -->|Rational| I4[Partial fractions]
I1 -->|Infinite or unbounded| I5[Split and test convergence]
X --> X1{Series or growth?}
X1 -->|Series| X2[Geometric, p-series, ratio, alternating]
X1 -->|Growth| X3[Compare f over g with limits]
D3 --> D5[Compare values and test signs]`,
    },
  },
  "gate-cs-engineering-mathematics-probability-statistics-conditional-probability-distributions-expectation": {
    intro: `Probability is the calculus of uncertainty: it assigns numbers to outcomes so that "likely" becomes something you can add, compare and update. A random experiment has a set of possible outcomes; an event is a subset; a probability is a weight on events obeying three rules (nonnegative, total weight 1, disjoint events add). Everything else in the subject is a consequence of those rules plus the art of counting.

The two halves of this chapter are two directions of the same arrow. **Probability** starts from a model and predicts data: given a fair coin, what is the chance of 7 heads in 10? **Statistics** starts from data and guesses the model: given 7 heads in 10, what can we say about the coin? Between them sit conditional probability and Bayes' theorem (the mathematics of updating), random variables and their distributions (the catalogue of standard models), expectation and variance (the summary numbers), and the limit theorems (why averages become predictable even when individual outcomes are not).

For GATE CSE this material is examined both directly and indirectly: randomised algorithms, hashing, queuing, reliability, machine learning and the analysis of average-case complexity all speak this language. The chapter follows the natural order: rules, conditioning, random variables, the standard distributions, several variables, limit theorems, and the statistical inference built on top. Every section includes an interactive lab where you can move parameters and watch the distribution respond.`,
    prereq: `This chapter assumes basic set notation, fractions, and the algebraic habits from the earlier mathematics chapters. Use the table as a five-minute diagnostic; each row includes the exact repair.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Sets | Read $A \\\\cup B$, $A \\\\cap B$, $A^{c}$, $|A|$ | Union = or, intersection = and, complement = not, $|A|$ = number of elements |
| Counting | Use $n!$, $\\\\binom{n}{k}$ | $\\\\binom{n}{k} = n!/(k!(n-k)!)$ counts unordered choices of $k$ from $n$ |
| Fractions and decimals | Convert $1/8 = 0.125$, add $1/3 + 1/6 = 1/2$ | Common denominators; keep exact fractions until the final step |
| Summation | Expand $\\\\sum_{k=0}^{n} p_k$ and know the geometric sum | $\\\\sum_{k\\\\ge0} r^{k} = 1/(1-r)$ for $|r| < 1$ |
| Exponentials and logs | Solve $e^{-x} = 0.5$ | $x = -\\\\ln 0.5 = \\\\ln 2 \\\\approx 0.693$ |
| Function notation | Read $f(x)$ as the density or mass at $x$ | A density is not a probability: probabilities are areas under it |
| Basic calculus | Integrate $x$, $e^{x}$, and find a minimum | $\\\\int_0^a x\\\\,dx = a^2/2$; $\\\\int_0^\\\\infty e^{-\\\\lambda x}dx = 1/\\\\lambda$ |
| Trees and tables | Split cases without double counting | Multiply along a branch, add across branches |

One warm-up with the chapter's core tool: a distribution you can reshape. Move the parameters and watch the mean, spread and shape respond.

\`\`\`widget
{"kind":"dist","dist":"binomial"}
\`\`\`

**Try it.** Raise the number of trials and move $p$ toward $1/2$: the bars spread out and the mean $np$ moves. Set $p = 0.95$ and the mass piles up at the right edge.`,
    foundations: `Throughout, $S$ is the sample space (all outcomes), an event is a subset $A \\\\subseteq S$, and $P$ is a probability on events.

- **Axioms.** $P(A) \\\\ge 0$; $P(S) = 1$; for disjoint events $P(A \\\\cup B) = P(A) + P(B)$. Consequences: $P(A^{c}) = 1 - P(A)$, $P(\\\\emptyset) = 0$, $P(A \\\\cup B) = P(A) + P(B) - P(A \\\\cap B)$.
- **Equally likely outcomes.** $P(A) = |A|/|S|$ when every outcome has the same weight.
- **Conditional probability.** $P(A \\\\mid B) = P(A \\\\cap B)/P(B)$ for $P(B) > 0$: restrict the world to $B$ and renormalise.
- **Independence.** $P(A \\\\cap B) = P(A)P(B)$, equivalently $P(A \\\\mid B) = P(A)$.
- **Random variable.** $X: S \\\\to \\\\mathbb{R}$. Discrete variables have a PMF $p_X(x) = P(X = x)$; continuous ones have a density $f_X$ with $P(a \\\\le X \\\\le b) = \\\\int_a^b f_X(x)\\\\,dx$. The CDF is $F_X(x) = P(X \\\\le x)$.
- **Expectation and variance.** $E[X] = \\\\sum_x x\\\\,p_X(x)$ or $\\\\int x\\\\,f_X(x)\\\\,dx$; $\\\\operatorname{Var}(X) = E[(X - E[X])^2] = E[X^2] - (E[X])^2$; $\\\\sigma_X = \\\\sqrt{\\\\operatorname{Var}(X)}$.
- **Standard families.** Bernoulli$(p)$, Binomial$(n,p)$, Geometric$(p)$, Poisson$(\\\\lambda)$, Uniform$(a,b)$, Exponential$(\\\\lambda)$, Normal$(\\\\mu, \\\\sigma^2)$.
- **Two variables.** The joint PMF is $p(x,y) = P(X = x, Y = y)$; marginals sum one coordinate out; $X, Y$ are independent iff $p(x,y) = p_X(x)p_Y(y)$; $\\\\operatorname{Cov}(X,Y) = E[XY] - E[X]E[Y]$ and $\\\\rho = \\\\operatorname{Cov}/(\\\\sigma_X\\\\sigma_Y)$.
- **Notation conventions.** $\\\\Phi$ is the standard normal CDF, $\\\\bar X$ is the sample mean $\\\\frac1n\\\\sum X_i$, and $\\\\hat\\\\theta$ is an estimator of a parameter $\\\\theta$. A confidence interval is a random interval built from a procedure, not a probability statement about a fixed parameter.`,
    concepts: [
      {
        title: "Sample spaces, axioms and equally likely outcomes",
        body: `A probability model has three ingredients: a **sample space** $S$ (every possible outcome), a collection of **events** (subsets of $S$), and a probability $P$ assigning each event a number. The axioms are short: $P(A) \\ge 0$, $P(S) = 1$, and disjoint events add.

From them follow the workhorses:
- $P(A^{c}) = 1 - P(A)$ (the complement rule, often the fastest route for "at least one");
- $P(A \\cup B) = P(A) + P(B) - P(A \\cap B)$ (inclusion–exclusion for two events);
- $P(\\emptyset) = 0$, and $A \\subseteq B \\Rightarrow P(A) \\le P(B)$.

When outcomes are **equally likely**, probability reduces to counting: $P(A) = \\frac{\\text{number of favourable outcomes}}{\\text{total outcomes}}$. A fair die: $P(\\text{even}) = 3/6 = 1/2$, $P(\\ge 5) = 2/6 = 1/3$. Two fair coins: $P(\\text{at least one head}) = 1 - P(\\text{TT}) = 3/4$. Four tosses, exactly two heads: $\\binom{4}{2}/2^{4} = 6/16 = 3/8$, because there are 16 ordered outcomes and 6 have exactly two heads.

> **Common trap.** The equally likely formula is not a definition: it only applies when the outcomes really are symmetric. Loaded dice, non-uniform birthdays or dependent draws need the general rules.

> **Common trap.** "At least one" is almost always easier by complement: $1 - P(\\text{none})$.

**Quick self-check.** From a standard 52-card deck, $P(\\text{king or heart}) = \\frac{4}{52} + \\frac{13}{52} - \\frac{1}{52} = \\frac{16}{52} = \\frac{4}{13}$.`,
      },
      {
        title: "Conditional probability, independence and the multiplication rule",
        body: `Conditioning shrinks the world. $P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)}$ (for $P(B) > 0$) is the probability of $A$ when we already know $B$ happened: keep only the part of $A$ inside $B$ and rescale by $P(B)$.

Example with a fair die: $P(\\text{even} \\mid \\ge 3) = \\frac{P(\\{4,6\\})}{P(\\{3,4,5,6\\})} = \\frac{2/6}{4/6} = \\frac12$, while $P(\\ge 3 \\mid \\text{even}) = \\frac{P(\\{4,6\\})}{P(\\{2,4,6\\})} = \\frac{2}{3}$. Order matters: $P(A \\mid B) \\neq P(B \\mid A)$ in general.

Two events are **independent** when $P(A \\cap B) = P(A)P(B)$, equivalently $P(A \\mid B) = P(A)$: knowing one gives no information about the other. The multiplication rule $P(A \\cap B) = P(A \\mid B)P(B) = P(B \\mid A)P(A)$ always holds and extends to chains: $P(A \\cap B \\cap C) = P(A)P(B \\mid A)P(C \\mid A \\cap B)$.

> **Common trap.** Disjoint events are not independent. If $A$ and $B$ cannot happen together and both have positive probability, then $P(A \\cap B) = 0 \\neq P(A)P(B)$: knowing $A$ happened tells you $B$ did not. Independence is about information, mutual exclusivity is about overlap.

Drawing without replacement is dependent: from 3 red and 2 blue balls, $P(\\text{red then red}) = \\frac35 \\cdot \\frac24 = \\frac{3}{10}$, while with replacement it would be $\\left(\\frac35\\right)^2 = \\frac{9}{25}$.

**Quick self-check.** Two draws from a deck without replacement: $P(\\text{second ace} \\mid \\text{first ace}) = \\frac{3}{51} = \\frac{1}{17}$, but $P(\\text{second ace}) = \\frac{4}{52} = \\frac{1}{13}$ unconditionally.`,
      },
      {
        title: "The law of total probability and Bayes' theorem",
        body: `Bayes' theorem reverses a conditional: from $P(\\text{evidence} \\mid \\text{cause})$ to $P(\\text{cause} \\mid \\text{evidence})$.

**Law of total probability.** If $B_1, \\dots, B_k$ partition the sample space, then
$P(A) = \\sum_i P(A \\mid B_i)P(B_i)$.

**Bayes' theorem.** For any part $B_j$ with $P(B_j) > 0$,
$P(B_j \\mid A) = \\frac{P(A \\mid B_j)P(B_j)}{P(A)} = \\frac{\\text{likelihood} \\times \\text{prior}}{\\text{evidence}}$.

\`\`\`widget
{"kind":"bayes"}
\`\`\`

**Try it.** Load "Rare disease" and look at the posterior after a positive test. Even with 99% sensitivity and 99% specificity, when the disease is rare most positives are false positives. Raise the prevalence to 20% and watch the posterior jump.

### The classic numbers

For prevalence $1\\%$, sensitivity $99\\%$, specificity $99\\%$:
$P(+) = 0.99 \\cdot 0.01 + 0.01 \\cdot 0.99 = 0.0198$, so
$P(D \\mid +) = \\frac{0.0099}{0.0198} = 50\\%$.
With prevalence $0.1\\%$ it drops to about $9\\%$: the base rate dominates.

> **Common traps.** Confusing $P(D \\mid +)$ with $P(+ \\mid D)$ (the prosecutor's fallacy); ignoring the prior; and treating the two error rates as symmetric when they are not.

**Quick self-check.** Two urns: urn 1 has 2 red and 8 blue, urn 2 has 6 red and 4 blue; pick an urn at random, draw red. Then $P(\\text{urn 2} \\mid \\text{red}) = \\frac{0.5 \\cdot 0.6}{0.5 \\cdot 0.2 + 0.5 \\cdot 0.6} = 0.75$.`,
      },
      {
        title: "Random variables, PMFs, PDFs and CDFs",
        body: `A **random variable** $X$ is a function from outcomes to numbers: it turns "the coin landed HH" into $X = 2$ heads. Everything probabilistic is then carried by its distribution.

For a **discrete** $X$, the PMF $p(x) = P(X = x)$ satisfies $p(x) \\ge 0$ and $\\sum_x p(x) = 1$. For a **continuous** $X$, the density $f$ satisfies $f(x) \\ge 0$ and $\\int f = 1$, and probabilities are areas: $P(a \\le X \\le b) = \\int_a^b f$. A density is not a probability: it may exceed 1 (Uniform$(0, 0.5)$ has $f = 2$), only its integral is bounded by 1.

The **CDF** $F(x) = P(X \\le x)$ works for both types:
- $F$ is nondecreasing, right-continuous, $F \\to 0$ as $x \\to -\\infty$ and $F \\to 1$ as $x \\to +\\infty$;
- $P(a < X \\le b) = F(b) - F(a)$;
- for continuous $X$, $F' = f$ wherever $f$ is continuous;
- for discrete $X$, $F$ is a step function with jumps $p(x)$ at each support point.

Example: a fair die has $p(k) = 1/6$ for $k = 1, \\dots, 6$ and $F(x) = \\lfloor x \\rfloor/6$ for $0 \\le x < 6$. Uniform$[0,2]$ has $f = 1/2$, $F(x) = x/2$ on $[0,2]$, and $P(0.5 < X \\le 1.5) = F(1.5) - F(0.5) = 1/2$.

> **Common traps.** For continuous $X$, every single point has probability 0, so $<$ and $\\le$ give the same answers; for discrete $X$ they differ. And $f(x) > 1$ is not an error.

**Quick self-check.** Exponential with rate $\\lambda = 1$: $F(x) = 1 - e^{-x}$ for $x \\ge 0$, so $P(X > 2) = 1 - F(2) = e^{-2} \\approx 0.135$.`,
      },
      {
        title: "Expectation and linearity",
        body: `The **expectation** $E[X]$ is the probability-weighted average of the values:
$E[X] = \\sum_x x\\,p(x)$ (discrete) or $E[X] = \\int x\\,f(x)\\,dx$ (continuous).

It is the long-run mean of $X$, not necessarily a value $X$ can take: a fair die has $E[X] = 3.5$.

**Linearity** is the most useful property:
$E[aX + bY + c] = aE[X] + bE[Y] + c$,
always, with no independence required. Also $E[g(X)] = \\sum g(x)p(x)$ (the law of the unconscious statistician). If $X, Y$ are independent then $E[XY] = E[X]E[Y]$, but not conversely.

**Indicators** turn counting into expectation: for an event $A$, let $I_A = 1$ if $A$ occurs and 0 otherwise; then $E[I_A] = P(A)$. Example: the expected number of fixed points of a random permutation of $n$ items is $n \\cdot \\frac1n = 1$, because each position is fixed with probability $1/n$ and the $n$ indicators add. Linearity handles the dependence that would make a direct count painful.

Standard means: Binomial$(n,p)$ has $np$; Geometric$(p)$ has $1/p$; Poisson$(\\\\lambda)$ has $\\\\lambda$; Exponential$(\\\\lambda)$ has $1/\\\\lambda$; Uniform$(a,b)$ has $(a+b)/2$; Normal has $\\\\mu$.

> **Common traps.** $E[1/X] \\neq 1/E[X]$ and $E[g(X)] \\neq g(E[X])$ in general (only affine $g$ commutes with expectation). And expectation can be infinite or undefined for heavy-tailed variables.

**Quick self-check.** A fair die: $E[X] = (1+\\dots+6)/6 = 3.5$. If you flip 100 fair coins, the expected number of heads is $100 \\cdot 0.5 = 50$ by linearity, with no need for the binomial formula.`,
      },
      {
        title: "Variance, standard deviation and Chebyshev",
        body: `Expectation locates a distribution; **variance** measures its spread:
$\\operatorname{Var}(X) = E[(X - \\mu)^2] = E[X^2] - \\mu^2$, with $\\mu = E[X]$. The standard deviation $\\sigma = \\sqrt{\\operatorname{Var}(X)}$ has the same units as $X$.

Properties:
- $\\operatorname{Var}(c) = 0$, $\\operatorname{Var}(aX + b) = a^2\\operatorname{Var}(X)$ (shifts do nothing, scaling squares);
- $\\operatorname{Var}(X + Y) = \\operatorname{Var}(X) + \\operatorname{Var}(Y) + 2\\operatorname{Cov}(X,Y)$, which becomes the sum for independent variables;
- $\\operatorname{Var}(X - Y) = \\operatorname{Var}(X) + \\operatorname{Var}(Y)$ for independent $X, Y$ (signs disappear in the square).

Standard variances: Binomial $np(1-p)$, Geometric $(1-p)/p^2$, Poisson $\\lambda$ (equal to its mean), Exponential $1/\\lambda^2$, Uniform $(b-a)^2/12$, Normal $\\sigma^2$.

**Chebyshev's inequality** bounds spread without knowing the distribution:
$P(|X - \\mu| \\ge k\\sigma) \\le \\frac{1}{k^2}$, equivalently $P(|X - \\mu| < k\\sigma) \\ge 1 - \\frac{1}{k^2}$.
At $k = 2$ at least 75% lies within two standard deviations; at $k = 3$ at least 89%. The normal gives sharper numbers (95%, 99.7%), but Chebyshev works for every distribution with finite variance. Its sibling, **Markov's inequality**, says $P(X \\ge a) \\le E[X]/a$ for nonnegative $X$.

> **Common traps.** $\\operatorname{Var}(X + Y) \\neq \\operatorname{Var}(X) + \\operatorname{Var}(Y)$ when they are dependent (include the covariance). Also $\\operatorname{Var}(aX) = a^2\\operatorname{Var}(X)$, not $a\\operatorname{Var}(X)$.

**Quick self-check.** A fair die: $E[X^2] = (1+4+9+16+25+36)/6 = 91/6 \\approx 15.167$, so $\\operatorname{Var} = 91/6 - 12.25 = 35/12 \\approx 2.917$ and $\\sigma \\approx 1.708$.`,
      },
      {
        title: "Bernoulli and binomial distributions",
        body: `The Bernoulli is the simplest random variable: $X = 1$ with probability $p$ (success), $0$ with probability $1 - p$. Then $E[X] = p$ and $\\operatorname{Var}(X) = p(1-p)$.

Run $n$ independent Bernoulli trials and count successes: $X \\sim \\text{Binomial}(n, p)$ with
$P(X = k) = \\binom{n}{k}p^{k}(1-p)^{n-k}$, $k = 0, \\dots, n$,
$E[X] = np$, $\\operatorname{Var}(X) = np(1-p)$, mode $\\lfloor (n+1)p \\rfloor$.

The binomial coefficient counts which $k$ trials succeeded; the powers weight each ordered string by its probability. Example: exactly 7 heads in 10 fair tosses is $\\binom{10}{7}/2^{10} = 120/1024 \\approx 0.1172$.

Useful facts:
- the terms satisfy the recurrence $\\frac{p_{k+1}}{p_k} = \\frac{n-k}{k+1}\\cdot\\frac{p}{1-p}$, which locates the mode;
- the sum of independent Binomial$(n_1,p)$ and Binomial$(n_2,p)$ is Binomial$(n_1+n_2,p)$ (same $p$);
- for large $n$ and small $p$ with $\\lambda = np$ moderate, Binomial is well approximated by Poisson$(\\\\lambda)$;
- for $n$ large, it is well approximated by Normal($np$, $np(1-p)$).

> **Common traps.** Exactly $k$ versus at least $k$ (the latter is a sum or a complement); trials must be independent with the same $p$; and $\\binom{n}{k}$ counts unordered sets of positions, which is exactly right because all $\\binom{n}{k}$ strings with $k$ successes have the same probability.

**Quick self-check.** Four fair tosses, exactly two heads: $\\binom{4}{2}/16 = 6/16 = 3/8$. At least one head: $1 - 1/16 = 15/16$.`,
      },
      {
        title: "The Poisson distribution",
        body: `The Poisson distribution counts how many rare events occur in a fixed interval of time, space or size, given an average rate $\\lambda$:
$P(X = k) = \\frac{e^{-\\lambda}\\lambda^{k}}{k!}$, $k = 0, 1, 2, \\dots$,
with $E[X] = \\operatorname{Var}(X) = \\lambda$. A defining property: mean equals variance.

It arises as the limit of Binomial$(n, p)$ when $n \\to \\infty$, $p \\to 0$ and $np \\to \\lambda$: many trials, each rare. That is why it models typos per page, packets per millisecond, radioactive decays, or requests per second. Independent Poissons add their rates: $X + Y \\sim \\text{Poisson}(\\lambda_X + \\lambda_Y)$.

\`\`\`widget
{"kind":"dist","dist":"poisson"}
\`\`\`

**Try it.** Set the rate to 3 and read P(X ≤ 3) from the panel. Raise the rate: the bars shift right and widen, keeping mean = variance.

Example with $\\lambda = 3$ per minute: $P(X = 0) = e^{-3} \\approx 0.0498$, $P(X \\ge 1) = 1 - e^{-3} \\approx 0.9502$, and $P(X = 2) = e^{-3}9/2 \\approx 0.2240$.

Waiting times between Poisson events are Exponential with the same rate $\\lambda$, which links the count model to the continuous one.

> **Common traps.** Match $\\lambda$ to the *interval asked about*: if the rate is 2 per hour, the count over 30 minutes is Poisson with $\\lambda = 1$. And do not use Poisson when events cluster or trials are not rare (use binomial or negative binomial instead).

**Quick self-check.** If calls arrive at 4 per minute on average, the probability of zero calls in 30 seconds is $e^{-2} \\approx 0.135$.`,
      },
      {
        title: "Geometric and exponential waiting",
        body: `Two distributions describe waiting, one discrete and one continuous, and both are **memoryless**.

**Geometric.** Repeat independent trials with success probability $p$ until the first success; let $X$ be the number of trials (support $1, 2, \\dots$). Then $P(X = k) = (1-p)^{k-1}p$, $E[X] = 1/p$, $\\operatorname{Var}(X) = (1-p)/p^{2}$. Failure first: $P(X > k) = (1-p)^{k}$.

**Exponential.** The continuous waiting time with rate $\\lambda > 0$: $f(x) = \\lambda e^{-\\lambda x}$ for $x \\ge 0$, $F(x) = 1 - e^{-\\lambda x}$, $E[X] = 1/\\lambda$, $\\operatorname{Var}(X) = 1/\\lambda^{2}$.

**Memorylessness.** $P(X > m + n \\mid X > m) = P(X > n)$: having waited already changes nothing about the remaining wait. For the geometric, $\\frac{(1-p)^{m+n}}{(1-p)^{m}} = (1-p)^{n}$; for the exponential, $\\frac{e^{-\\lambda(m+n)}}{e^{-\\lambda m}} = e^{-\\lambda n}$. This property characterises each family among discrete/continuous variables.

It is exactly what makes them good models for "time between arrivals" in a Poisson process, and exactly what makes them bad models for anything that wears out or ages.

> **Common trap.** Conventions differ: "$X$ = trials until success" has support $1, 2, \\dots$ and mean $1/p$, while "$Y$ = failures before success" has support $0, 1, \\dots$ and mean $(1-p)/p$. Read which one the question defines. Similarly for exponential, check whether $\\lambda$ is a rate or a mean.

**Quick self-check.** With $p = 0.2$, the mean number of trials is 5, and after 10 failures the expected additional trials is still 5 by memorylessness.`,
      },
      {
        title: "Uniform and normal distributions",
        body: `Two continuous families cover most of the exam.

**Uniform$(a, b)$.** Density $f(x) = \\frac{1}{b-a}$ on $[a,b]$ (0 outside), CDF linear from 0 to 1, mean $(a+b)/2$, variance $(b-a)^2/12$. Every subinterval of equal length has equal probability: the "no information" model.

**Normal$(\\mu, \\sigma^2)$.** Density
$f(x) = \\frac{1}{\\sigma\\sqrt{2\\pi}}e^{-(x-\\mu)^2/(2\\sigma^2)}$.
It is symmetric about $\\mu$, so mean = median = mode = $\\mu$; variance is $\\sigma^2$. The 68–95–99.7 rule: about 68.3% within $\\mu \\pm \\sigma$, 95.4% within $\\mu \\pm 2\\sigma$, 99.7% within $\\mu \\pm 3\\sigma$.

\`\`\`widget
{"kind":"dist","dist":"normal"}
\`\`\`

**Try it.** Move $\\mu$ (the bell slides) and $\\sigma$ (the bell widens or sharpens while keeping area 1). Shade past $k$ to read tail probabilities.

### Standardising

If $X \\sim N(\\mu, \\sigma^2)$, then $Z = (X-\\mu)/\\sigma \\sim N(0,1)$ and
$P(X \\le x) = \\Phi\\left(\\frac{x-\\mu}{\\sigma}\\right)$,
where $\\Phi$ is the standard normal CDF. Useful values: $\\Phi(0) = 0.5$, $\\Phi(1) \\approx 0.8413$, $\\Phi(1.96) \\approx 0.975$, $\\Phi(2.58) \\approx 0.995$. For example $X \\sim N(10, 4)$ means $\\sigma = 2$ and $P(X \\le 12) = \\Phi(1) \\approx 0.8413$.

> **Common traps.** $N(\\mu, \\sigma^2)$ uses the *variance* in the second slot (so $N(10,4)$ has $\\sigma = 2$). Never integrate the density by hand; standardise. When approximating a discrete binomial by a normal, apply the continuity correction ($P(X \\le k) \\approx \\Phi((k + 0.5 - np)/\\sqrt{np(1-p)})$).

**Quick self-check.** $X \\sim N(5, 9)$: $P(X \\le 8) = \\Phi(1) \\approx 0.8413$, and $P(2 \\le X \\le 8) = \\Phi(1) - \\Phi(-1) \\approx 0.6826$.`,
      },
      {
        title: "Mean, median, mode and spread of data",
        body: `Descriptive statistics summarise a data sample before any model is assumed.

- **Mean** $\\bar x = \\frac1n \\sum x_i$: the balance point, sensitive to outliers.
- **Median**: the middle value (for even $n$, the average of the two middle values); robust to outliers.
- **Mode**: the most frequent value; may not be unique.
- **Variance and SD**: sample variance $s^2 = \\frac{1}{n-1}\\sum (x_i - \\bar x)^2$ (the $n-1$ makes it unbiased), sample standard deviation $s = \\sqrt{s^2}$. The population versions divide by $n$.
- **Range and IQR**: max − min, and $Q_3 - Q_1$ (quartiles from the sorted data); the IQR is robust.

For the data $2, 3, 3, 4, 9$: mean $= 21/5 = 4.2$, median $= 3$, mode $= 3$, deviations $-2.2, -1.2, -1.2, -0.2, 4.8$, sum of squares $= 4.84 + 1.44 + 1.44 + 0.04 + 23.04 = 30.8$, so $s^2 = 30.8/4 = 7.7$ and $s \\approx 2.77$. Replacing 9 by 90 moves the mean to 16.4 but the median stays 3: the median resists outliers, the mean does not.

**Shape.** If mean > median the data is right-skewed (a long right tail), if mean < median it is left-skewed, and if they agree it is roughly symmetric. For distributions the same summary applies: exponential has median $\\ln 2/\\lambda <$ mean $1/\\lambda$ (right-skewed), while the normal has all three equal.

> **Common traps.** For even $n$ the median is an average; a mode can be absent or multiple; the sample SD divides by $n-1$ (read the question); and units matter (variance is squared units, SD is not).

**Quick self-check.** For $1, 2, 2, 3, 10$: mean $3.6$, median $2$, mode $2$; the mean exceeds the median, signalling right skew.`,
      },
      {
        title: "Joint distributions, covariance and correlation",
        body: `Two random variables live in a joint distribution. For discrete $X, Y$ the joint PMF is $p(x,y) = P(X=x, Y=y)$, with marginals $p_X(x) = \\sum_y p(x,y)$ and $p_Y(y) = \\sum_x p(x,y)$. $X$ and $Y$ are **independent** iff $p(x,y) = p_X(x)p_Y(y)$ for every pair.

**Covariance** measures joint variation:
$\\operatorname{Cov}(X,Y) = E[(X - \\mu_X)(Y - \\mu_Y)] = E[XY] - E[X]E[Y]$.
It is positive when they move together, negative when one rises as the other falls, and zero when there is no *linear* association. Properties: $\\operatorname{Cov}(X,X) = \\operatorname{Var}(X)$, it is symmetric and bilinear, and $\\operatorname{Cov}(X, c) = 0$.

**Correlation** removes the units: $\\rho = \\frac{\\operatorname{Cov}(X,Y)}{\\sigma_X\\sigma_Y}$, always in $[-1, 1]$, with $\\pm1$ exactly when $Y = aX + b$ for some $a \\neq 0$.

The addition formula: $\\operatorname{Var}(X + Y) = \\operatorname{Var}(X) + \\operatorname{Var}(Y) + 2\\operatorname{Cov}(X,Y)$.

**Example.** Toss one fair coin twice, let $X$ count heads on the first toss and $Y$ on both. The joint table is $(0,0): 1/4$, $(0,1): 1/4$, $(1,1): 1/4$, $(1,2): 1/4$. Marginals: $X$ is Bernoulli$(1/2)$, $Y$ has $P(0)=1/4$, $P(1)=1/2$, $P(2)=1/4$ with mean 1. Then $E[XY] = \\frac14(0 + 0 + 1 + 2) = 3/4$ and $E[X]E[Y] = 1/2$, so $\\operatorname{Cov} = 1/4 > 0$: they share the first toss.

> **Common traps.** Uncorrelated does not mean independent: with $X$ uniform on $\\{-1,0,1\\}$ and $Y = X^2$, $\\operatorname{Cov} = 0$ but $Y$ is determined by $X$. Correlation detects only linear dependence, and it is not causation.

**Quick self-check.** For independent $X, Y$: $\\operatorname{Cov} = 0$ and $\\operatorname{Var}(X + Y) = \\operatorname{Var}X + \\operatorname{Var}Y$; for identical copies $X = Y$: $\\operatorname{Cov} = \\operatorname{Var}(X)$ and $\\rho = 1$.`,
      },
      {
        title: "The law of large numbers and the central limit theorem",
        body: `Why do averages stabilise? Two theorems, with different jobs.

**Law of large numbers (LLN).** For i.i.d. $X_1, \\dots, X_n$ with mean $\\mu$, the sample mean $\\bar X_n = \\frac1n\\sum X_i$ converges to $\\mu$ (weakly in probability, strongly almost surely). With finite variance $\\sigma^2$, Chebyshev gives a one-line proof: $P(|\\bar X_n - \\mu| \\ge \\epsilon) \\le \\frac{\\sigma^2}{n\\epsilon^2} \\to 0$. The LLN says *where* the average goes, not how it fluctuates.

**Central limit theorem (CLT).** The fluctuations are approximately normal:
$\\frac{\\bar X_n - \\mu}{\\sigma/\\sqrt n} \\to N(0,1)$ in distribution.
Equivalently $\\bar X_n \\approx N(\\mu, \\sigma^2/n)$ and $\\sum X_i \\approx N(n\\mu, n\\sigma^2)$ for large $n$. The standard error of the mean is $\\sigma/\\sqrt n$: quadrupling the sample size halves the noise.

\`\`\`widget
{"kind":"clt"}
\`\`\`

**Try it.** Choose Bimodal or Exponential (very non-normal), start at $n = 1$, and draw 100 samples: the histogram copies the population. Raise $n$ to 30 and draw again: a bell appears, centred at $\\mu$ and much narrower.

Application, 36 fair die rolls: each roll has $\\mu = 3.5$ and $\\sigma^2 = 35/12$, so the sum has mean 126 and SD $\\sqrt{36 \\cdot 35/12} = \\sqrt{105} \\approx 10.25$. Then $P(108 \\le \\text{sum} \\le 144) \\approx P(|Z| \\le 1.757) \\approx 0.921$.

> **Common traps.** The CLT is about sums and means, not the individual values (they keep the population shape). It needs finite variance, and "n ≥ 30" is a rule of thumb, not a theorem: skew and heavy tails need larger n. For discrete variables use the continuity correction.

**Quick self-check.** For exponential samples with mean 1, the sample mean after $n = 100$ draws has SE $1/10$, so about 95% of sample means land in $1 \\pm 0.196$.`,
      },
      {
        title: "Estimation, confidence intervals and hypothesis tests",
        body: `Statistics reverses probability: the parameter $\\theta$ is fixed and unknown, the data is random.

**Estimators.** An estimator $\\hat\\theta$ is a function of the sample. Its error is summarised by $\\operatorname{MSE}(\\hat\\theta) = \\operatorname{Bias}(\\hat\\theta)^2 + \\operatorname{Var}(\\hat\\theta)$, where $\\operatorname{Bias} = E[\\hat\\theta] - \\theta$. The sample mean is unbiased for $\\mu$; the sample variance with $n-1$ is unbiased for $\\sigma^2$ (dividing by $n$ underestimates on average).

**Maximum likelihood.** Choose the parameter making the observed data most probable: maximise $L(\\theta) = \\prod_i f(x_i; \\theta)$, usually by maximising $\\ell = \\ln L$ and solving $\\ell'(\\theta) = 0$. For Bernoulli trials with $k$ successes in $n$, $\\hat p = k/n$; for exponential data, $\\hat\\lambda = 1/\\bar x$; for normal, $\\hat\\mu = \\bar x$ and $\\hat\\sigma^2 = \\frac1n\\sum(x_i - \\bar x)^2$ (biased, hence the $n-1$ correction for the usual estimator).

**Confidence intervals.** With known $\\sigma$: $\\bar x \\pm z_{\\alpha/2}\\frac{\\sigma}{\\sqrt n}$; with unknown $\\sigma$ replace $z$ by $t_{n-1}$ and $\\sigma$ by $s$. Correct interpretation: the *procedure* produces intervals containing $\\theta$ in 95% of repeated samples. For one realised interval you cannot say "the parameter has 95% probability" (in the frequentist view it is either inside or not).

**Hypothesis tests.** $H_0$ (null) versus $H_1$; a test rejects $H_0$ when a statistic falls in a critical region. Errors: type I (reject a true $H_0$) has probability $\\alpha$ (the significance level); type II (fail to reject a false $H_0$) has probability $\\beta$, and power is $1 - \\beta$. The **p-value** is the probability, under $H_0$, of data at least as extreme as observed: small $p$ is evidence *against* $H_0$, not the probability that $H_0$ is true.

> **Common traps.** A p-value is not $P(H_0 \\mid \\text{data})$; significance is not effect size; a 95% CI is not a 95% chance for $\\theta$; and failing to reject is not proving $H_0$.

**Quick self-check.** With $n = 100$, $\\bar x = 5.1$, $s = 1$: SE $= 0.1$ and the 95% interval is $5.1 \\pm 1.96 \\cdot 0.1 \\approx (4.904, 5.296)$; a two-sided test of $H_0: \\mu = 5$ gives $z = 1$, $p \\approx 0.317$, so it does not reject at 5%.

\`\`\`widget
{"kind":"inference"}
\`\`\`

**Try it.** Draw a few hundred intervals: the green fraction stays near the nominal level whatever the true mean does. Then move μ away from 0 and watch the test's power climb while the interval coverage stays honest.`,
      },
    ],
    worked: [
      {
        title: "One die: PMF, CDF, mean and variance",
        body: `A fair die: $S = \\{1,\\dots,6\\}$, each outcome with probability $1/6$.

**PMF:** $p(k) = 1/6$ for $k = 1, \\dots, 6$, zero otherwise. It sums to 1.

**CDF:** $F(x) = 0$ for $x < 1$; $F(x) = \\lfloor x \\rfloor/6$ for $1 \\le x < 6$; $F(x) = 1$ for $x \\ge 6$. It is a step function, nondecreasing, jumping by $1/6$ at each integer, with $F \\to 0$ at $-\\infty$ and $F \\to 1$ at $+\\infty$.

**Mean:** $E[X] = \\frac{1+2+3+4+5+6}{6} = 3.5$.

**Second moment:** $E[X^2] = \\frac{1+4+9+16+25+36}{6} = \\frac{91}{6} \\approx 15.167$.

**Variance and SD:** $\\operatorname{Var} = \\frac{91}{6} - \\left(\\frac72\\right)^2 = \\frac{91}{6} - \\frac{147}{12} = \\frac{182-147}{12} = \\frac{35}{12} \\approx 2.917$, so $\\sigma \\approx 1.708$.

**Median and mode:** the median is conventionally the smallest $k$ with $F(k) \\ge 0.5$, namely 3 ($F(3) = 0.5$); every face is a mode, so there is no unique mode.

**Checks.** $E[X]$ is not a possible outcome, which is normal for an expectation. $\\sum_k p(k) = 1$ and $\\operatorname{Var} = E[X^2] - \\mu^2$; by Chebyshev, $P(|X - 3.5| \\ge 2\\sigma) \\le 1/4$, and since $2\\sigma \\approx 3.42$ no face is that far, so the bound holds trivially (Chebyshev is usually loose, but always true).

**Lesson.** PMF, CDF, mean and variance are four views of one distribution; computing $E[X^2]$ first makes variance painless.`,
      },
      {
        title: "Conditioning renormalises the world",
        body: `One fair die. Condition on "the roll is at least 4" and recompute.

Unconditional: $P(\\text{even}) = 1/2$ and $P(\\ge 4) = 1/2$.

Conditional: $P(\\text{even} \\mid \\ge 4) = \\frac{P(\\{4,6\\})}{P(\\{4,5,6\\})} = \\frac{2/6}{3/6} = \\frac23$.
The world shrank from 6 outcomes to 3, and 2 of them are even. That is the renormalisation in $P(A \\mid B) = P(A \\cap B)/P(B)$.

Independence test: $P(\\text{even} \\cap \\ge 4) = 2/6 = 1/3$, but $P(\\text{even})P(\\ge 4) = 1/2 \\cdot 1/2 = 1/4$. Since $1/3 \\neq 1/4$, the events are **dependent**: knowing the roll is at least 4 makes even more likely.

Also compute $P(\\ge 4 \\mid \\text{even}) = \\frac{2/6}{3/6} = \\frac23$ here (symmetric because both sets have size 3). A non-symmetric pair: $P(X = 6 \\mid X \\ge 4) = \\frac{1/6}{3/6} = \\frac13$.

Two dice version: $P(\\text{sum} = 7 \\mid \\text{first} = 3) = 1/6$, and $P(\\text{first} = 3 \\mid \\text{sum} = 7) = \\frac{1/36}{6/36} = 1/6$ (all six pairs summing to 7 are equally likely). Conditional probabilities can agree by symmetry or differ wildly; always compute.

**Lesson.** Conditioning is not "the probability of $A$, adjusted"; it is a new probability measure on a smaller sample space.`,
      },
      {
        title: "Four coin tosses, three binomial questions",
        body: `Four fair coin tosses, $X$ = number of heads, $X \\sim \\text{Binomial}(4, 1/2)$.

**PMF:** $P(X=k) = \\binom{4}{k}/16$: $1/16, 4/16, 6/16, 4/16, 1/16$ for $k = 0, \\dots, 4$. They sum to 1.

**Exactly two heads:** $\\binom42/16 = 6/16 = 3/8 = 0.375$.

**At least one head:** $1 - P(X = 0) = 15/16 = 0.9375$ (complement is much easier than summing four terms).

**At most two heads:** $P(0) + P(1) + P(2) = (1 + 4 + 6)/16 = 11/16$.

**Mean and variance:** $np = 2$, $np(1-p) = 4 \\cdot \\frac14 = 1$, so $\\sigma = 1$.

**Mode:** the recurrence $\\frac{p_{k+1}}{p_k} = \\frac{4-k}{k+1}$ is > 1 for $k < 2$ and < 1 for $k \\ge 2$, so $k = 2$ is the unique mode (the PMF is symmetric).

**A non-fair check:** with $n = 10$, $p = 0.3$, $P(X = 3) = \\binom{10}{3}(0.3)^3(0.7)^7 = 120 \\cdot 0.027 \\cdot 0.0823543 \\approx 0.2668$, with mean 3 and variance 2.1.

**Lesson.** Count the strings, weight by the powers, and use the complement for "at least". The recurrence for consecutive terms locates the mode without evaluating everything.`,
      },
      {
        title: "Poisson counts in rescaled intervals",
        body: `Calls arrive as a Poisson process with rate $\\lambda = 2$ per hour.

**One hour, $X \\sim \\text{Poisson}(2)$:**
- $P(X = 0) = e^{-2} \\approx 0.1353$;
- $P(X = 1) = 2e^{-2} \\approx 0.2707$;
- $P(X \\ge 2) = 1 - 3e^{-2} \\approx 0.5940$;
- mean = variance = 2.

**Half an hour:** the rate scales with the interval, so $X \\sim \\text{Poisson}(1)$ and $P(X = 0) = e^{-1} \\approx 0.3679$. Forgetting to rescale the rate is the classic error.

**Two independent hours:** the counts add, giving $\\text{Poisson}(4)$; $P(X = 0) = e^{-4} \\approx 0.0183$ and the mean is 4.

**Waiting time:** the time to the next call is Exponential$(2)$ with mean $1/2$ hour; $P(T > 1) = e^{-2} \\approx 0.1353$ (the same number as $P(X=0)$ in one hour, as it must be).

**Poisson from binomial:** 1000 packets, each dropped with probability $0.002$: $\\text{Binomial}(1000, 0.002)$ has mean 2, and $\\text{Poisson}(2)$ approximates it closely: $P(0) \\approx e^{-2} = 0.1353$ versus the exact $0.998^{1000} \\approx 0.1351$.

**Lesson.** Poisson is about the *interval*: convert the rate, add rates for independent sources, and remember mean = variance as a sanity check.`,
      },
      {
        title: "Drawing without replacement",
        body: `An urn has 3 red and 2 blue balls. Draw two without replacement.

**Both red:** $P(R_1 \\cap R_2) = P(R_1)P(R_2 \\mid R_1) = \\frac35 \\cdot \\frac24 = \\frac{3}{10}$.

**With replacement:** $(3/5)^2 = 9/25 = 0.36$, versus $0.30$ without. Removing a red ball lowers the chance of a second red, so the draws are negatively dependent.

**Second draw red, unconditionally:** by total probability,
$P(R_2) = P(R_2 \\mid R_1)P(R_1) + P(R_2 \\mid B_1)P(B_1) = \\frac24\\cdot\\frac35 + \\frac34\\cdot\\frac25 = \\frac{3}{10} + \\frac{3}{10} = \\frac35$.
Same as the first draw: symmetry.

**At least one red:** $1 - P(\\text{both blue}) = 1 - \\frac25\\cdot\\frac14 = 1 - \\frac{1}{10} = \\frac{9}{10}$.

**Exactly one red:** $P(RB) + P(BR) = \\frac35\\cdot\\frac24 + \\frac25\\cdot\\frac34 = \\frac{3}{10} + \\frac{3}{10} = \\frac35$.

**With replacement**, the same quantities: both red $9/25$, at least one red $1 - 4/25 = 21/25$, exactly one red $2 \\cdot \\frac35\\cdot\\frac25 = 12/25$.

**Lesson.** Without replacement, later draws depend on earlier ones; the chain rule handles the dependence, and symmetry often recovers the marginal. With replacement, draws are independent and probabilities multiply directly.`,
      },
      {
        title: "A joint table from marginals to correlation",
        body: `Toss a fair coin twice. Let $X$ = heads on the first toss and $Y$ = total heads.

**Joint table:**

| $(x,y)$ | probability |
|---|---|
| $(0,0)$ TT | $1/4$ |
| $(0,1)$ TH | $1/4$ |
| $(1,1)$ HT | $1/4$ |
| $(1,2)$ HH | $1/4$ |

**Marginals:** $X$ is Bernoulli$(1/2)$: $P(0) = P(1) = 1/2$. $Y$: $P(0) = 1/4$, $P(1) = 1/2$, $P(2) = 1/4$.

**Means:** $E[X] = 1/2$; $E[Y] = 0 + \\frac12 + \\frac12 = 1$.

**Variances:** $\\operatorname{Var}(X) = 1/4$; $E[Y^2] = 0 + \\frac12 + 1 = 3/2$, so $\\operatorname{Var}(Y) = 3/2 - 1 = 1/2$.

**Not independent:** $P(X=0, Y=0) = 1/4$ but $P(X=0)P(Y=0) = \\frac12\\cdot\\frac14 = 1/8$. Knowing the first toss changes the total.

**Covariance:** $E[XY] = \\frac14(0 + 0 + 1 + 2) = 3/4$, so $\\operatorname{Cov} = 3/4 - (1/2)(1) = 1/4$.

**Correlation:** $\\rho = \\frac{1/4}{\\frac12\\sqrt{1/2}} = \\frac{1}{\\sqrt2} \\approx 0.707$.

**Var(X + Y) two ways.** Directly, $X + Y$ takes 0, 1, 2, 3 each with probability $1/4$: mean $3/2$, $E[(X+Y)^2] = (0+1+4+9)/4 = 7/2$, variance $7/2 - 9/4 = 5/4$. By formula: $\\frac14 + \\frac12 + 2\\cdot\\frac14 = 5/4$. ✓

**Lesson.** The joint table contains everything; marginals lose the dependence, which is exactly what covariance measures. $\\operatorname{Cov} > 0$ here because both variables share the first toss.`,
      },
      {
        title: "Centre and spread, with and without an outlier",
        body: `For the data $2, 3, 3, 4, 9$:

- **Mean:** $(2+3+3+4+9)/5 = 21/5 = 4.2$.
- **Median:** sorted, the middle (third) value is 3.
- **Mode:** 3 (appears twice).
- **Deviations:** $-2.2, -1.2, -1.2, -0.2, 4.8$; they sum to 0, a useful check.
- **Sum of squared deviations:** $4.84 + 1.44 + 1.44 + 0.04 + 23.04 = 30.8$.
- **Sample variance:** $30.8/4 = 7.7$; sample SD $\\\\approx 2.77$. The population variance would be $30.8/5 = 6.16$.
- **Range:** $9 - 2 = 7$.

**Add an outlier:** replace 9 by 90. The mean jumps to $102/5 = 20.4$, the sample variance to about $1514$, and the SD to about $38.9$, but the median stays 3 and the mode stays 3. Mean and SD are sensitive to extreme values; median and IQR are resistant. That is why income data is reported by median and why robust statistics exists.

**Shape:** mean 4.2 > median 3, so the data is right-skewed, consistent with the long right tail (9, or 90).

**From data to distribution:** the same summaries describe models, e.g. Exponential($\\\\lambda$) has median $\\\\ln 2/\\\\lambda <$ mean $1/\\\\lambda$, matching the right skew of this sample, while the normal has mean = median = mode.

**Lesson.** Report centre and spread together, prefer robust summaries when outliers are plausible, and be explicit whether the variance is the sample ($n-1$) or population version.`,
      },
      {
        title: "Memoryless waiting, discrete and continuous",
        body: `Compare the discrete and continuous waiting distributions.

**Exponential.** Let $T$ be the waiting time with rate $\\\\lambda = 1/5$, so $E[T] = 5$ and $P(T > s) = e^{-s/5}$.
$P(T > 8 \\\\mid T > 3) = \\\\frac{P(T > 8)}{P(T > 3)} = \\\\frac{e^{-8/5}}{e^{-3/5}} = e^{-1} \\\\approx 0.3679$,
which equals $P(T > 5)$: after 3 minutes of waiting, the remaining wait is still Exponential with mean 5. The past is erased.

**Geometric.** Let $X$ be the number of trials until the first success with $p = 0.2$, so $P(X > k) = 0.8^{k}$ and $E[X] = 5$.
$P(X > 8 \\\\mid X > 3) = \\\\frac{0.8^{8}}{0.8^{3}} = 0.8^{5} = P(X > 5)$.
Same memorylessness, in discrete steps.

**Contrast: a uniform wait is not memoryless.** For $U \\\\sim \\\\text{Uniform}(0, 10)$: $P(U > 8 \\\\mid U > 3) = \\\\frac{2/10}{7/10} = 2/7 \\\\approx 0.286$, while $P(U > 5) = 1/2$. Knowing you already waited 3 changes the odds: the clock is running out.

**Why it matters.** Memorylessness is what makes exponential/geometric waits tractable in queuing and reliability (the future does not depend on how long a component has survived), but it is exactly wrong for anything that wears out.

**Lesson.** The condition $P(X > m + n \\\\mid X > m) = P(X > n)$ characterises geometric (discrete) and exponential (continuous) among positive variables.`,
      },
      {
        title: "How fast the CLT kicks in, and how many samples",
        body: `Exponential waiting times with rate $\\\\lambda = 0.5$ have mean $\\\\mu = 2$ and SD $\\\\sigma = 2$. Average $n = 100$ independent draws.

**CLT:** $\\\\bar X \\\\approx N(2,\\\\ \\\\sigma^2/n)$ with standard error $\\\\sigma/\\\\sqrt n = 2/10 = 0.2$. Therefore
$P(|\\\\bar X - 2| \\\\le 0.392) \\\\approx P(|Z| \\\\le 1.96) \\\\approx 0.95$,
because $1.96 \\\\cdot 0.2 = 0.392$.

**Sample size:** to halve the SE to 0.1, quadrupling is needed: $n = (\\\\sigma/0.1)^2 = 400$.

**Compare with Chebyshev:** the inequality guarantees $P(|\\\\bar X - 2| \\\\ge 0.4) \\\\le \\\\frac{4}{n (0.4)^2} = \\\\frac{25}{n}$, so $n = 500$ is needed for a 5% bound. The CLT says 100 is enough approximately, while Chebyshev is distribution-free and conservative. Both are correct; they answer different questions (exact guarantee versus asymptotic shape).

**Why the CLT is plausible here:** the sample mean of 100 exponential draws has a much thinner right tail than one draw, and the standardised histogram looks normal despite the population being strongly skewed (mean 2, median $\\\\ln 2/\\\\lambda \\\\approx 1.386$).

**Lesson.** The CLT gives the standard error and approximate normality; Chebyshev gives worst-case bounds. Use the CLT for approximations, Chebyshev when you need a guarantee with only a mean and variance.`,
      },
      {
        title: "Maximum likelihood and the bias of an estimator",
        body: `Estimate a Bernoulli bias from $n = 20$ trials with $k = 7$ successes.

**MLE.** The likelihood is $L(p) = p^{7}(1-p)^{13}$ (the constant $\\\\binom{20}{7}$ does not affect the maximiser). Log-likelihood: $\\\\ell(p) = 7\\\\ln p + 13\\\\ln(1-p)$. Differentiate:
$\\\\ell'(p) = \\\\frac{7}{p} - \\\\frac{13}{1-p} = 0 \\\\Rightarrow 7(1-p) = 13p \\\\Rightarrow p = \\\\frac{7}{20} = 0.35$.
Second derivative $\\\\ell'' = -7/p^2 - 13/(1-p)^2 < 0$, so it is a maximum. The general answer is $\\\\hat p = k/n$.

**Bias.** $E[\\\\hat p] = p$: unbiased, with standard error $\\\\sqrt{p(1-p)/n}$ (estimated by $\\\\sqrt{0.35 \\\\cdot 0.65/20} \\\\approx 0.1066$).

**Variance estimator.** The MLE $\\\\hat\\\\sigma^2 = \\\\frac1n\\\\sum(x_i - \\\\bar x)^2$ is biased low: $E[\\\\hat\\\\sigma^2] = \\\\frac{n-1}{n}\\\\sigma^2$. The unbiased version $s^2$ divides by $n - 1$. For $n = 20$ the bias is a 5% underestimate.

**Why still consider the biased one?** Its MSE is $\\\\frac{2n-1}{n^2}\\\\sigma^4 \\\\approx 0.0975\\\\sigma^4$ for $n=20$, versus $\\\\frac{2}{n-1}\\\\sigma^4 \\\\approx 0.1053\\\\sigma^4$ for the unbiased $s^2$. A little bias can buy a lower mean squared error; unbiasedness is not the only criterion.

**Lesson.** MLE is found by maximising the log-likelihood; bias and variance are separate properties, and the best estimator is judged by MSE, not by any single property.`,
      },
      {
        title: "A confidence interval and its matching test",
        body: `From a sample of $n = 25$ with $\\\\bar x = 51$ and $s = 10$ (unknown population SD), build a 95% confidence interval for $\\\\mu$ and test $H_0: \\\\mu = 50$.

**Standard error:** $s/\\\\sqrt n = 10/5 = 2$.

**Interval:** since $\\\\sigma$ is unknown, use $t$ with $df = 24$: $t_{0.975} \\\\approx 2.064$, so
$\\\\bar x \\\\pm 2.064 \\\\cdot 2 = 51 \\\\pm 4.128 = (46.872,\\\\ 55.128)$.

**Test:** $t = \\\\frac{51 - 50}{2} = 0.5$ with 24 degrees of freedom. Two-sided $p \\\\approx 0.62$, far above $0.05$: do not reject $H_0$. Equivalently, the interval contains 50, which is always equivalent for a two-sided test at the same level.

**Shift the data:** with $\\\\bar x = 54$, $t = 2$, $p \\\\approx 0.057$: still not rejected at 5%, and the interval $(49.872, 58.128)$ still contains 50. With $\\\\bar x = 55$, $t = 2.5$, $p \\\\approx 0.02$: reject, and the interval $(50.872, 59.128)$ excludes 50.

**If $\\\\sigma = 10$ were known:** use $z$ instead, $z = 0.5$, $p \\\\approx 0.617$, nearly identical for this sample size.

**Interpretation:** the 95% refers to the procedure: 95% of samples would produce intervals covering the true $\\\\mu$. It is not "$P(\\\\mu \\\\in (46.872, 55.128)) = 0.95$" in the frequentist reading, since $\\\\mu$ is fixed.

**Lesson.** Same formula, two readings: interval = set of plausible parameter values, test = decision. Overlapping with the null value, failing to reject, and $p > 0.05$ are three statements of the same thing.`,
      },
      {
        title: "Bayes after a positive test",
        body: `A rare disease affects $0.1\\\\%$ of people. A test is 99% sensitive and 99% specific. What does a positive test mean?

Set $D$ = disease, $+$ = positive. Prior $P(D) = 0.001$, $P(+ \\\\mid D) = 0.99$, $P(+ \\\\mid D^{c}) = 0.01$.

$P(+) = 0.99 \\\\cdot 0.001 + 0.01 \\\\cdot 0.999 = 0.00099 + 0.00999 = 0.01098$,
$P(D \\\\mid +) = \\\\frac{0.00099}{0.01098} \\\\approx 0.0902$.

So only about **9%** of positive results come from diseased people, even with a 99% accurate test. Out of 10,000 people: 10 have the disease, about 9.9 of them test positive; 9,990 are healthy, and about 99.9 of those falsely test positive. Among about 109.8 positives, only 9.9 are real.

\`\`\`widget
{"kind":"bayes"}
\`\`\`

**Try it.** Load "Rare disease" and confirm the 9% posterior, then raise the prevalence and watch the posterior climb. With prevalence 1% the same test gives a 50% posterior; with 20% it gives about 96%.

**Why the result feels wrong.** The mind focuses on $P(+ \\\\mid D) = 99\\\\%$ and forgets the base rate $P(D) = 0.1\\\\%$. Bayes' theorem is precisely the correction for that oversight.

**After two independent positive tests:** posterior $\\\\propto$ likelihood$^2 \\\\times$ prior, giving $\\\\frac{0.00099 \\\\cdot 0.99}{0.00099 \\\\cdot 0.99 + 0.00999 \\\\cdot 0.01} \\\\approx \\\\frac{0.00098}{0.00108} \\\\approx 0.907$: a second positive result transforms the picture.

**Lesson.** $P(D \\\\mid +) \\\\neq P(+ \\\\mid D)$. Prior evidence matters, and independent repeats of a test multiply the likelihood evidence.`,
      },
    ],
    exam: [
      {
        question: `GATE-style MCQ (1 mark). Two fair dice are rolled and it is known that the sum is 8. What is the probability that one of the dice shows 3?

(A) 1/6
(B) 2/5
(C) 1/3
(D) 2/9`,
        answer: `The correct choice is **(B): 2/5**.

The pairs summing to 8 are (2,6), (3,5), (4,4), (5,3), (6,2): 5 equally likely outcomes. Of these, (3,5) and (5,3) contain a 3, so the conditional probability is 2/5.

(A) 1/6 is the unconditional probability that one specified die is 3; (C) misreads the three pairs with a 2 or 6? (D) 2/9 uses 36 as the denominator instead of conditioning. Trap: "given the sum is 8" shrinks the sample space to 5 outcomes, not 36.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which statement is TRUE?

(A) Mutually exclusive events with positive probability are independent.
(B) If A and B are independent then they are mutually exclusive.
(C) Independence means P(A ∩ B) = P(A)P(B); mutual exclusivity means P(A ∩ B) = 0.
(D) P(A | B) = P(B | A) for all events A and B.`,
        answer: `The correct choice is **(C)**.

Independence and mutual exclusivity are different (and for positive probabilities, opposite) ideas. If A and B are disjoint with P(A), P(B) > 0, then P(A ∩ B) = 0 ≠ P(A)P(B): knowing A happened rules B out, the strongest possible dependence. So (A) is false and (B) is false. (D) fails unless P(A) = P(B).

Trap: "independent" is about information, "mutually exclusive" is about overlap. Two events can be independent (coin tosses) and certainly overlap.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). A disease has prevalence 2%. A test is 90% sensitive and 90% specific. Given a positive test, the probability of disease is closest to

(A) 90%
(B) 50%
(C) 15.5%
(D) 2%`,
        answer: `The correct choice is **(C): about 15.5%**.

Bayes: P(D | +) = 0.9 · 0.02 / [0.9 · 0.02 + 0.1 · 0.98] = 0.018 / (0.018 + 0.098) = 0.018/0.116 ≈ 0.155.

(A) is the sensitivity backwards (the prosecutor's fallacy); (B) would need prevalence 10%; (D) is the prior. Trap: with a rare condition, the 10% false-positive rate applied to the huge healthy group swamps the true positives.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). X ~ Binomial(10, 0.2). Which statement is TRUE?

(A) P(X = 0) = 0.8^10 ≈ 0.107
(B) E[X] = 2 and Var(X) = 2
(C) P(X ≥ 1) = 0.8^10
(D) The mode is 10`,
        answer: `The correct choice is **(A)**.

P(X = 0) = C(10,0)(0.2)^0(0.8)^10 = 0.8^10 ≈ 0.1074.

(B) is false: mean np = 2, but variance np(1−p) = 1.6, not 2. (C) has the complement backwards: P(X ≥ 1) = 1 − 0.8^10. (D) is absurd: the mode is floor((n+1)p) = floor(2.2) = 2.

Trap: mean and variance coincide only for the Poisson, not for the binomial.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Requests arrive as a Poisson process at 3 per hour. The probability of exactly 2 requests in 20 minutes is

(A) e^{-3}·9/2
(B) e^{-1}/2
(C) 2/20
(D) e^{-1}`,
        answer: `The correct choice is **(B): e^{-1}/2 ≈ 0.184**.

20 minutes is one third of an hour, so the rate for that interval is λ = 3 · 1/3 = 1. Then P(X = 2) = e^{-1}·1^2/2! = e^{-1}/2.

(A) forgets to rescale the rate to the interval; (C) is not a probability formula; (D) is P(X = 0) for λ = 1, not P(X = 2). Trap: always convert the rate to the interval asked about.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). Which distribution is memoryless, i.e. satisfies P(X > m + n | X > m) = P(X > n)?

(A) Uniform on [0, 1]
(B) Exponential
(C) Normal
(D) Binomial`,
        answer: `The correct choice is **(B)**: the exponential (and the geometric, in the discrete case).

For exponential: P(X > m+n | X > m) = e^{-λ(m+n)}/e^{-λm} = e^{-λn} = P(X > n).

A uniform wait is not memoryless: for U on [0,10], P(U > 8 | U > 3) = 2/7 ≠ 1/2 = P(U > 5). The normal and binomial are not either. These two families are the only memoryless ones among the continuous and discrete positive distributions respectively.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). X ~ N(5, 9). Then P(X ≤ 8) is approximately

(A) 0.8413
(B) 0.9772
(C) 0.5
(D) 0.1587`,
        answer: `The correct choice is **(A): 0.8413**.

Careful: N(5, 9) has μ = 5 and variance 9, so σ = 3. Standardise: z = (8 − 5)/3 = 1, and Φ(1) ≈ 0.8413.

(B) is Φ(2), (C) is Φ(0), (D) is Φ(−1). Trap: the second parameter of N(μ, σ²) is the variance, not the SD; using σ = 9 would give z = 1/3 and a much larger probability.
`,
      },
      {
        question: `GATE-style MCQ (1 mark). X and Y are independent with Var(X) = 1 and Var(Y) = 2. Then Var(2X − 3Y) equals

(A) 22
(B) 14
(C) −14
(D) 10`,
        answer: `The correct choice is **(A): 22**.

Var(aX + bY) = a²Var(X) + b²Var(Y) for independent X, Y, so 4·1 + 9·2 = 4 + 18 = 22.

The minus sign disappears when squared: subtraction is as uncertain as addition. (B) 14 comes from 2·1 + 3·2·... mixing coefficients without squaring; (C) is the impossible negative; (D) is 2·1 + 2·... Trap: always square the coefficients.
`,
      },
      {
        question: `GATE-style written question (2 marks). Urn 1 has 3 red and 2 blue balls; urn 2 has 1 red and 4 blue. Urn 1 is chosen with probability 1/3 and urn 2 with 2/3, then one ball is drawn.
(a) Find P(red).
(b) Given the ball is red, find the probability each urn was chosen.
(c) A second ball is drawn from the same urn without replacement. Given the first was red, find P(second red).`,
        answer: `**(a)** Total probability: P(R) = P(R|U1)P(U1) + P(R|U2)P(U2) = (3/5)(1/3) + (1/5)(2/3) = 1/5 + 2/15 = 3/15 + 2/15 = 5/15 = 1/3.

**(b)** Bayes: P(U1|R) = (1/5)/(1/3) = 3/5, P(U2|R) = (2/15)/(1/3) = 2/5. The prior (1/3, 2/3) turned into (3/5, 2/5): a red ball is more likely from urn 1.

**(c)** Condition on the posterior after the first draw: P(R2|R1) = (3/5)·P(R2|U1,R1) + (2/5)·P(R2|U2,R1) = (3/5)(2/4) + (2/5)(0/4) = 3/10.

Trap: for the second draw the right weights are the posterior urn probabilities, not the original priors, and the draw is without replacement.
`,
      },
      {
        question: `GATE-style written question (2 marks). X ~ Binomial(100, 0.02).
(a) Write the exact P(X = 0) and P(X ≤ 1).
(b) Approximate both with Poisson(2).
(c) Approximate P(X ≤ 1) with a normal using the continuity correction, and compare.`,
        answer: `**(a)** P(X = 0) = 0.98^100 ≈ 0.1326. P(X ≤ 1) = 0.98^100 + 100·0.02·0.98^99 ≈ 0.1326 + 2·0.1353 = 0.4033.

**(b)** Poisson λ = np = 2: P(X = 0) = e^{-2} ≈ 0.1353; P(X ≤ 1) = e^{-2}(1 + 2) ≈ 0.4060. Excellent agreement (n large, p small).

**(c)** Mean 2, variance np(1−p) = 1.96, σ = 1.4. With continuity correction, P(X ≤ 1) ≈ P(Y ≤ 1.5) = Φ((1.5 − 2)/1.4) = Φ(−0.357) ≈ 0.3605. Without the correction: Φ((1 − 2)/1.4) = Φ(−0.714) ≈ 0.2375. The correction is much closer to the exact 0.4033.

Trap: the normal approximation of a discrete count needs the ±0.5 correction, and Poisson is the better choice when p is small.
`,
      },
      {
        question: `GATE-style written question (2 marks). The joint distribution of X, Y is

| X \\ Y | 0 | 1 |
|---|---|---|
| 0 | 0.1 | 0.2 |
| 1 | 0.3 | 0.4 |

(a) Find the marginals and decide whether X, Y are independent.
(b) Find E[X], E[Y], Var(X), Var(Y).
(c) Find Cov(X, Y) and ρ.
(d) Compute Var(X + Y) directly and by formula.`,
        answer: `**(a)** P(X=0) = 0.3, P(X=1) = 0.7; P(Y=0) = 0.4, P(Y=1) = 0.6. But P(X=0,Y=0) = 0.1 while 0.3·0.4 = 0.12: not independent (all four cells differ from the product except by coincidence).

**(b)** E[X] = 0.7, E[Y] = 0.6. E[X²] = 0.7, so Var(X) = 0.7 − 0.49 = 0.21. E[Y²] = 0.6, so Var(Y) = 0.6 − 0.36 = 0.24.

**(c)** E[XY] = 0.4 (only the (1,1) cell), so Cov = 0.4 − 0.42 = −0.02. ρ = −0.02/√(0.21·0.24) = −0.02/0.2245 ≈ −0.089: a very weak negative linear association.

**(d)** X + Y takes 0 (0.1), 1 (0.2 + 0.3 = 0.5), 2 (0.4): E = 1.3, E[(X+Y)²] = 0 + 0.5 + 1.6 = 2.1, Var = 2.1 − 1.69 = 0.41. Formula: 0.21 + 0.24 + 2(−0.02) = 0.41. ✓

Trap: the marginals look plausible but the dependence lives in the joint cells; and a near-zero correlation does not mean independence.
`,
      },
      {
        question: `GATE-style written question (2 marks). For the data 4, 6, 6, 7, 9, 12:
(a) find the mean, median, mode, range, sample variance and sample SD;
(b) append the value 40 and recompute the mean and median; which is more robust?
(c) describe the skew before and after.`,
        answer: `**(a)** Mean = 44/6 ≈ 7.333. Sorted: 4, 6, 6, 7, 9, 12, median = (6+7)/2 = 6.5, mode 6, range 8.
Deviations: −3.333, −1.333, −1.333, −0.333, 1.667, 4.667; squares sum to ≈ 39.333. Sample variance = 39.333/5 ≈ 7.867, sample SD ≈ 2.805. (Population variance would be 39.333/6 ≈ 6.556.)

**(b)** With 40: sum 84 over 7 values, mean = 12; sorted 4, 6, 6, 7, 9, 12, 40, median = 7. The mean more than doubled its neighbours? It moved from 7.33 to 12 while the median moved from 6.5 to 7: the median is far more robust.

**(c)** Before: mean 7.33 > median 6.5, mild right skew. After: mean 12 ≫ median 7, strong right skew driven by the outlier. The SD would also explode.

Trap: for even n the median averages the middle two; and "variance" without qualification could mean the sample or population version.
`,
      },
      {
        question: `GATE-style written question (2 marks). The time to serve one request has mean 50 ms and SD 30 ms. Average n = 900 independent requests.
(a) Find the approximate distribution of the sample mean and P(\\bar X ≤ 51 ms).
(b) How large must n be so that P(|\\bar X − 50| ≤ 1 ms) ≥ 0.95 approximately?`,
        answer: `**(a)** By the CLT, \\bar X ≈ N(50, σ²/n) with SE = 30/30 = 1 ms. Then P(\\bar X ≤ 51) ≈ Φ(1) ≈ 0.8413.

**(b)** Want 1.96 · 30/√n ≤ 1, so √n ≥ 58.8 and n ≥ 3457.44, i.e. n = 3458. (Quadrupling n halves the SE, so precision by a factor 1/30 needs 900 times the samples.)

Trap: the CLT concerns the mean of n requests, not a single request (which stays heavily skewed); and the SD of the mean is σ/√n, not σ. The exact answer depends on the (unknown) population shape, but the CLT makes it approximately normal for large n.`,
      },
      {
        question: `GATE-style written question (2 marks). A sample has n = 64, \\bar x = 102 and s = 16. Consider H0: μ = 100.
(a) Build a 95% confidence interval (use z ≈ 1.96).
(b) Test H0 against a two-sided alternative and state the conclusion.
(c) Redo the test with \\bar x = 105.`,
        answer: `**(a)** SE = 16/8 = 2, so the interval is 102 ± 1.96·2 = (98.08, 105.92).

**(b)** z = (102 − 100)/2 = 1, p-value ≈ 0.317 > 0.05: do not reject H0. The interval contains 100, consistent with the test.

**(c)** z = (105 − 100)/2 = 2.5, p ≈ 0.0124 < 0.05: reject H0. The interval becomes (101.08, 108.92), which excludes 100.

Trap: the p-value is not P(H0 true), and failing to reject is not proof of H0. Also, a 95% interval is a procedure: 95% of samples produce intervals containing μ, not a 95% chance for this realised interval.`,
      },
      {
        question: `GATE-style written question (2 marks). Waiting times are Exponential with rate λ, and a sample \\bar x = 4 is observed.
(a) Derive the maximum likelihood estimator of λ.
(b) Is it unbiased? Compute E[1/\\bar X] using \\bar X ~ Gamma(n, nλ).
(c) Evaluate the estimate when \\bar x = 4 and n = 10.`,
        answer: `**(a)** Likelihood L(λ) = Π λe^{-λx_i} = λ^n e^{-λΣx_i}; log-likelihood ℓ = n ln λ − λΣx_i; ℓ' = n/λ − Σx_i = 0 gives λ̂ = 1/\\bar x. Since ℓ'' = −n/λ² < 0, it is the maximum.

**(b)** \\bar X ~ Gamma(n, nλ) (shape n, rate nλ), so E[1/\\bar X] = nλ/(n−1) for n > 1, not λ: biased upward (Jensen: 1/E[\\bar X] ≠ E[1/\\bar X]). The bias factor is n/(n−1).

**(c)** λ̂ = 1/4 = 0.25. With n = 10 the expected estimate is (10/9)λ, an 11% overestimate; the bias shrinks as n grows.

Trap: the MLE is found by maximising the log-likelihood, but maximum likelihood does not promise unbiasedness.
`,
      },
      {
        question: `GATE-style written question (2 marks). Requests follow a Poisson process at 5 per second.
(a) Find P(exactly 0 requests in 1 s) and P(at least 1).
(b) Find the distribution of the waiting time to the next request and P(wait > 0.5 s).
(c) What is the distribution of the number of requests in 2 s?`,
        answer: `**(a)** X ~ Poisson(5): P(X = 0) = e^{-5} ≈ 0.00674; P(X ≥ 1) = 1 − e^{-5} ≈ 0.99326.

**(b)** Waiting time T ~ Exponential(5), mean 1/5 s. P(T > 0.5) = e^{-5·0.5} = e^{-2.5} ≈ 0.0821.

**(c)** The rate scales with the interval: 10 in 2 s, Poisson(10), mean = variance = 10. (Independent counts over disjoint intervals add.)

Trap: do not confuse the count distribution (Poisson) with the waiting-time distribution (Exponential); they share the rate but not the units.
`,
      },
      {
        question: `GATE-style written question (2 marks).
(a) For Y ~ N(100, 225), find P(85 ≤ Y ≤ 115).
(b) X ~ Binomial(50, 0.4). Approximate P(X ≤ 18) with a normal and the continuity correction, and without it.`,
        answer: `**(a)** σ = 15, so z = (85−100)/15 = −1 and (115−100)/15 = 1. Then P = Φ(1) − Φ(−1) ≈ 0.8413 − 0.1587 = 0.6827 (the 68% rule).

**(b)** Mean 20, variance 50·0.4·0.6 = 12, σ ≈ 3.4641.
With correction: P(X ≤ 18) ≈ Φ((18.5−20)/3.4641) = Φ(−0.4330) ≈ 0.3325.
Without: Φ((18−20)/3.4641) = Φ(−0.5774) ≈ 0.2819.
The exact binomial is ≈ 0.3355, so the correction is much better.

Trap: (a) uses the normal as the model itself; (b) uses it as an approximation to a discrete sum, where ±0.5 matters. Also σ = √12, not 12.
`,
      },
      {
        question: `GATE-style written question (2 marks). X has mean 10 and variance 4.
(a) Bound P(|X − 10| ≥ 6) by Chebyshev.
(b) Compute the exact value if X ~ N(10, 4), and compare.
(c) If X is nonnegative, bound P(X ≥ 30) by Markov.`,
        answer: `**(a)** Chebyshev: P(|X − μ| ≥ kσ) ≤ 1/k². With σ = 2 and kσ = 6, k = 3: P ≤ 1/9 ≈ 0.1111.

**(b)** Normal: P(|X − 10| ≥ 6) = P(|Z| ≥ 3) = 2(1 − Φ(3)) ≈ 0.0027. Chebyshev is ~40 times looser; it must hold for every distribution, so it cannot be sharp for the bell.

**(c)** Markov for X ≥ 0: P(X ≥ 30) ≤ E[X]/30 = 10/30 = 1/3. (Chebyshev gives the weaker/other bound P(|X − 10| ≥ 20) ≤ 4/400 = 0.01, which is stronger here but needs the variance; both are valid.)

Trap: Chebyshev and Markov are universal upper bounds, not exact probabilities; and Markov requires nonnegativity.
`,
      },
    ],
    cheat: [
      `Axioms: P(A) ≥ 0, P(S) = 1, disjoint events add. Consequences: P(Aᶜ) = 1 − P(A), P(A ∪ B) = P(A) + P(B) − P(A ∩ B), P(∅) = 0, A ⊆ B ⇒ P(A) ≤ P(B).`,
      `Equally likely outcomes: P(A) = |A|/|S|. Conditional: P(A | B) = P(A ∩ B)/P(B). Independence: P(A ∩ B) = P(A)P(B) ⇔ P(A | B) = P(A). Disjoint with positive probability is the opposite of independent.`,
      `Total probability: P(A) = Σ P(A | Bᵢ)P(Bᵢ) over a partition. Bayes: P(B | A) = P(A | B)P(B)/P(A) = likelihood × prior / evidence. P(D | +) ≠ P(+ | D): mind the base rate.`,
      `Random variable X: discrete PMF p(x) with Σp = 1; continuous density f with ∫f = 1 (f may exceed 1). CDF F(x) = P(X ≤ x): nondecreasing, right-continuous, limits 0 and 1, P(a < X ≤ b) = F(b) − F(a).`,
      `Expectation: E[X] = Σx p(x) or ∫x f(x) dx. Linearity always: E[aX + bY + c] = aE[X] + bE[Y] + c. E[g(X)] = Σg(x)p(x). If independent, E[XY] = E[X]E[Y]. Indicators: E[I_A] = P(A).`,
      `Variance: Var(X) = E[(X − μ)²] = E[X²] − μ². Var(aX + b) = a²Var(X). Var(X + Y) = Var X + Var Y + 2Cov(X,Y) (sum if independent). SD = √Var, same units as X.`,
      `Binomial(n, p): P(X = k) = C(n,k)pᵏ(1 − p)ⁿ⁻ᵏ, mean np, variance np(1 − p), mode floor((n+1)p). Sum of independent binomials with the same p adds trials. Poisson limit when n large and p small with λ = np.`,
      `Poisson(λ): P(X = k) = e^{−λ}λᵏ/k!, mean = variance = λ. Rescale λ to the interval asked about; independent Poissons add rates; interarrival times are Exponential(λ).`,
      `Geometric(p): P(X = k) = (1 − p)ᵏ⁻¹p, mean 1/p, variance (1 − p)/p². Exponential(λ): f = λe^{−λx}, mean 1/λ, variance 1/λ², median ln2/λ. Both are memoryless: P(X > m + n | X > m) = P(X > n).`,
      `Uniform(a, b): f = 1/(b − a), mean (a + b)/2, variance (b − a)²/12. Normal(μ, σ²): symmetric, mean = median = mode = μ, variance σ²; standardise Z = (X − μ)/σ and use Φ. 68–95–99.7 within 1, 2, 3 SD.`,
      `Descriptive statistics: mean = balance point (outlier-sensitive); median = middle (robust); mode = most frequent. Sample variance s² = Σ(xᵢ − x̄)²/(n − 1) (unbiased), population version divides by n. Range and IQR measure spread; mean > median suggests right skew.`,
      `Joint: p(x, y) with marginals Σ over the other variable. Independence iff p(x, y) = p_X(x)p_Y(y). Cov(X, Y) = E[XY] − E[X]E[Y]; ρ = Cov/(σXσY) ∈ [−1, 1]. Uncorrelated does not imply independent.`,
      `LLN: X̄ → μ in probability (Chebyshev proof with finite variance). CLT: (X̄ − μ)/(σ/√n) → N(0, 1), so X̄ ≈ N(μ, σ²/n) and SE = σ/√n. Quadruple n to halve the SE. Finite variance required; n ≥ 30 is only a rule of thumb.`,
      `Chebyshev: P(|X − μ| ≥ kσ) ≤ 1/k². Markov: P(X ≥ a) ≤ E[X]/a for X ≥ 0. Both universal; both conservative.`,
      `Estimators: bias = E[θ̂] − θ; MSE = bias² + variance. Sample mean is unbiased for μ, s² for σ². MLE maximises the log-likelihood: Bernoulli p̂ = k/n, exponential λ̂ = 1/x̄, normal μ̂ = x̄ and σ̂² = (1/n)Σ(x − x̄)² (biased low; s² fixes it).`,
      `Confidence interval with known σ: x̄ ± z_{α/2}σ/√n; unknown σ: x̄ ± t_{n−1,α/2}s/√n. Interpretation: the procedure covers the parameter 95% of the time, not a 95% probability for this interval.`,
      `Hypothesis tests: H0 versus H1; type I error = reject true H0 (probability α), type II = fail to reject false H0 (probability β), power = 1 − β. p-value = P(data at least as extreme | H0), not P(H0 | data). Two-sided test at level α ⇔ the 1 − α interval excludes the null value.`,
      `Common approximations: binomial → Poisson when n large, p small (λ = np); binomial → normal N(np, np(1 − p)) with continuity correction ±0.5; exponential → normal for large n by the CLT.`,
      `Sanity checks: every PMF sums to 1, every PDF integrates to 1, probabilities lie in [0, 1], variance is never negative, and a Poisson's mean equals its variance.`,
      `Trap list: P(A|B) ≠ P(B|A); disjoint ≠ independent; density ≠ probability; E[g(X)] ≠ g(E[X]); Var(X + Y) ≠ Var X + Var Y when dependent; uncorrelated ≠ independent; forgetting to rescale a Poisson rate; σ² vs σ in N(μ, σ²).`,
      `Exam strategy: name the model first (uniform, binomial, Poisson, exponential, normal or none), convert every rate and unit, write down the conditional or joint structure, and only then compute.`,
    ],
    recap: `Probability is the algebra of uncertainty: three axioms, then the art of counting and conditioning. Conditional probability is the central move: it shrinks the world to the evidence and renormalises, which makes independence meaningful (no information) and Bayes unavoidable (updating a prior with a likelihood). The base-rate lesson is the one most often missed: a good test can still produce mostly false positives when the condition is rare.

Random variables turn outcomes into numbers, and distributions are their fingerprints. The PMF or density says how mass is spread, the CDF accumulates it, and expectation and variance compress it into a location and a spread. Linearity of expectation is the most powerful single fact in the chapter because it needs no independence; variance is subtler, with covariance measuring what independence switches off. The standard families each encode a story: binomial for fixed trials, Poisson for rare counts in an interval, geometric and exponential for memoryless waiting, uniform for no information, normal for the shape that emerges from adding.

Two limit theorems explain why statistics works at all. The law of large numbers says averages converge to their expectation; the central limit theorem says the leftover fluctuation is approximately normal with standard error σ/√n. That gives the machinery for inference: estimators with bias and variance, maximum likelihood, confidence intervals that describe procedures rather than single realisations, and tests with two kinds of error and a p-value that is easy to misread. The recurring exam habit: identify the model, fix the units and the conditioning, then compute.`,
    code: {
      title: "Probability and statistics as executable checks",
      language: "python",
      code: `"""Probability and statistics of the chapter, run as executable checks.

Pure standard library: exact combinatorial probabilities, Bayes updating,
expectation and variance, the normal CDF, and a seeded simulation showing
the central limit theorem.
"""
import math
import random
from fractions import Fraction as F

random.seed(7)


def choose(n, k):
    return math.comb(n, k)


def binomial_pmf(n, p, k):
    return choose(n, k) * p ** k * (1 - p) ** (n - k)


def poisson_pmf(lam, k):
    return math.exp(-lam) * lam ** k / math.factorial(k)


def bayes(prior, sensitivity, specificity):
    """Return (posterior, evidence) for a positive test."""
    evidence = sensitivity * prior + (1 - specificity) * (1 - prior)
    return sensitivity * prior / evidence, evidence


def expectation(values, probs):
    return sum(v * p for v, p in zip(values, probs))


def variance(values, probs):
    mu = expectation(values, probs)
    return sum(p * (v - mu) ** 2 for v, p in zip(values, probs))


def normal_cdf(x):
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def mean(xs):
    return sum(xs) / len(xs)


def sd(xs):
    m = mean(xs)
    return math.sqrt(sum((x - m) ** 2 for x in xs) / (len(xs) - 1))


def ci95(xs):
    """Large-sample 95% confidence interval for the mean."""
    half = 1.96 * sd(xs) / math.sqrt(len(xs))
    return mean(xs) - half, mean(xs) + half


def exp_draw(lam):
    return -math.log(1 - random.random()) / lam


# ---------------------------------------------------------------- checks

# A fair die: mean and variance.
faces = list(range(1, 7))
probs = [F(1, 6)] * 6
assert expectation(faces, probs) == F(7, 2)
assert variance(faces, probs) == F(35, 12)

# Binomial: exactly two heads in four tosses.
assert binomial_pmf(4, F(1, 2), 2) == F(3, 8)

# Poisson: no arrivals with rate 2.
assert abs(poisson_pmf(2, 0) - math.exp(-2)) < 1e-15

# Bayes: rare disease, 99% sensitive and specific.
posterior, evidence = bayes(0.001, 0.99, 0.99)
assert abs(posterior - 0.0901639344262295) < 1e-12
assert abs(evidence - 0.01098) < 1e-12
assert abs(bayes(0.01, 0.99, 0.99)[0] - 0.5) < 1e-12

# Normal CDF.
assert abs(normal_cdf(1) - 0.8413447460685429) < 1e-9

# Memorylessness of the exponential, numerically.
lam = 0.5
assert abs(math.exp(-lam * 5) - math.exp(-lam * 8) / math.exp(-lam * 3)) < 1e-12

# CLT: sample means of 30 exponential draws have mean ~1 and SD ~1/sqrt(30).
means = [mean([exp_draw(1.0) for _ in range(30)]) for _ in range(400)]
assert abs(mean(means) - 1.0) < 0.1
assert abs(sd(means) - 1 / math.sqrt(30)) < 0.03

# A 95% interval from 100 exponential draws covers the true mean 1.
sample = [exp_draw(1.0) for _ in range(100)]
lo, hi = ci95(sample)
assert lo < 1 < hi

print('die: mean', float(expectation(faces, probs)), 'variance', float(variance(faces, probs)))
print('binomial P(2 heads in 4):', binomial_pmf(4, F(1, 2), 2))
print('poisson P(0; 2):', round(poisson_pmf(2, 0), 5))
print('Bayes posterior for a positive test:', round(posterior, 5), 'with evidence', round(evidence, 5))
print('normal CDF at 1:', round(normal_cdf(1), 5))
print('CLT: mean of means', round(mean(means), 4), 'SD of means', round(sd(means), 4), 'predicted', round(1 / math.sqrt(30), 4))
print('95% CI for the exponential mean:', (round(lo, 3), round(hi, 3)))
print('all probability checks passed')
`,
      explanation: `This script checks the chapter's numbers exactly where it can: die mean and variance, the binomial, the Poissons, Bayes posteriors for the rare-disease test, the normal CDF, memorylessness, and then a seeded CLT simulation with a confidence interval. Every block asserts its claim, so running it is a fast way to catch a slipped formula before the exam.`,
    },
    diagram: {
      title: "Choosing a probability tool",
      caption: "Classify the question first: conditioning, a single variable, several variables, a limit or inference.",
      mermaid: `flowchart TD
S[What is asked?] --> C{Condition or update?}
C -->|Yes| B[Conditional probability]
B --> B1{Bayes?}
B1 -->|Yes| B2[Prior times likelihood over evidence]
B1 -->|No| B3[Restrict the sample space]
C -->|No| D{Single variable?}
D -->|Yes| E{Discrete or continuous?}
E -->|Discrete| E1[PMF sums to 1: binomial, Poisson, geometric]
E -->|Continuous| E2[PDF integrates to 1: uniform, exponential, normal]
D -->|No| J[Two variables]
J --> J1{Joint table available?}
J1 -->|Yes| J2[Marginals, covariance, correlation]
J1 -->|No| J3[Independence: product of marginals]
S --> A{Average or limit?}
A -->|Sample mean| A1[CLT: normal with SE sigma over root n]
A -->|Bound without a model| A2[Chebyshev or Markov]
S --> T{Infer from data?}
T --> T1[Estimator: bias and variance]
T1 --> T2[Confidence interval or test]
E1 --> X[Check mean and variance]
E2 --> X`,
    },
  },
};
