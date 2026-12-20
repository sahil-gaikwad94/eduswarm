import type { TopicLesson } from "../../topicLessons.js";

/**
 * Engineering Mathematics — Linear Algebra.
 * Rewritten from first principles: geometry first, arithmetic second, exam
 * problem-solving third. Every rule is tied to what it means for a map.
 */
export const linearAlgebraRewrite: Record<string, TopicLesson> = {
  "gate-cs-engineering-mathematics-linear-algebra-matrices-systems-rank-eigenvalues-lu": {
    intro: `Linear algebra is the mathematics of rules that move space while keeping straight lines straight and the origin fixed. A matrix is the compact table that stores one such rule. The same object answers four different questions: which points can we reach, how does a shape transform, which inputs give a chosen output, and which directions survive the transformation unchanged.

You already use these ideas. Rotating a 3D model in a game multiplies its vertices by a rotation matrix. Compressing a photo uses the singular value decomposition to throw away small directions. Fitting a straight line to data solves a least-squares system. Ranking pages, analysing vibrations, and training a neural network all reduce to matrices acting on vectors.

GATE CSE tests matrices, determinants, systems of linear equations, eigenvalues and eigenvectors, and LU decomposition. The formulas are few. The marks are lost by treating matrices as bags of numbers and forgetting what they do. This chapter fixes the picture first: a vector is a direction, a matrix is a linear map, rank is how much information survives, and a determinant is the signed scale factor on volume. Then the calculations become consequences you can rebuild under pressure instead of memorising.`,

    prereq: `You need school algebra and confidence with negative numbers and fractions. Everything else is built below. Use this table as a five-minute diagnostic; the right column is the exact repair.

| Skill | What you must be able to do | Repair if it is shaky |
|---|---|---|
| Linear equations | Solve $2x + 3 = 11$ and add two equations to cancel a variable | Isolate the variable; add equations so one unknown disappears |
| Coordinates | Plot $(3, -2)$ and read $x$ then $y$ | Horizontal axis first, vertical second |
| Slopes and lines | Recognise $y = 2x + 1$ and $y = 2x + 4$ as parallel | Equal slope, different intercept means the lines never meet |
| Fractions | Add $\\frac{1}{2} + \\frac{1}{3}$ and divide by $\\frac{2}{3}$ | Common denominator, or multiply by the reciprocal |
| Exponents | Evaluate $2^{-2}$ and $(-1)^{n}$ | $2^{-2} = \\frac{1}{4}$; an even power of $-1$ is $1$ |
| Summation | Read $\\sum_{k=1}^{3} k x_k = x_1 + 2x_2 + 3x_3$ | Expand the terms once; the index is a dummy name |
| Polynomials | Solve $x^2 - 5x + 6 = 0$ | Factor to $(x-2)(x-3)$, so $x = 2$ or $3$ |
| Complex numbers | Know $i^2 = -1$ and that $a + bi$ has conjugate $a - bi$ | Multiplying a complex number by its conjugate gives a real number |

**How to use the labs in this chapter.** Each lab is a small experiment. Make a prediction before you move a slider or press a button. Then check it, and say in one sentence why the result had to happen. That single habit turns every definition into something you can use on a new question.`,

    foundations: `We work over the real numbers. Vectors are columns of numbers, and all vectors in this chapter have the same number of entries.

### The working vocabulary

| Term | Precise meaning | What it buys you |
|---|---|---|
| Linear combination | $c_1 v_1 + \\cdots + c_k v_k$ for scalars $c_i$ | Combines directions with weights |
| Span | The set of all linear combinations of the given vectors | Answers "what can we reach?" |
| Independent | No vector in the list is a combination of the others | Each vector adds a new direction |
| Basis | An independent list that spans the space | The smallest set of directions that reaches everything |
| Dimension | The number of vectors in any basis | The number of independent directions |
| Rank | Dimension of the column space, also of the row space | How many independent pieces of information a matrix keeps |
| Nullity | Dimension of the set of solutions to $Ax = 0$ | How many input directions the matrix destroys |
| Matrix | A rectangular table of numbers; with a vector it defines a linear map | A function on vectors |
| Determinant | Signed volume scale factor of a square matrix | Zero exactly when the map collapses a direction |
| Eigenvalue, eigenvector | $Av = \\lambda v$ with $v \\ne 0$ | A direction the map only scales, by factor $\\lambda$ |
| Transpose $A^T$ | Rows and columns swapped: $(A^T)_{ij} = A_{ji}$ | Turns column operations into row operations; builds $A^TA$ |
| Inverse $A^{-1}$ | The unique matrix with $A^{-1}A = AA^{-1} = I$ | Solves $Ax = b$ as $x = A^{-1}b$ when it exists |

### Three operations you must be fluent in

**Matrix times vector.** If $A$ has columns $a_1, \\dots, a_n$, then $Ax = x_1 a_1 + \\cdots + x_n a_n$. This is the single most useful sentence in the chapter: *multiplying a matrix by a vector takes a weighted sum of the matrix's columns*. Every application below follows from it.

For example:
$$
\\begin{bmatrix} 2 & 1 \\\\ 1 & 3 \\end{bmatrix} \\begin{bmatrix} 4 \\\\ 1 \\end{bmatrix} = 4\\begin{bmatrix} 2 \\\\ 1 \\end{bmatrix} + 1\\begin{bmatrix} 1 \\\\ 3 \\end{bmatrix} = \\begin{bmatrix} 9 \\\\ 7 \\end{bmatrix}.
$$

**Matrix times matrix.** $(AB)_{ij}$ is row $i$ of $A$ dot column $j$ of $B$. The product $AB$ means "first apply $B$, then apply $A$". That is why order matters: $AB \\ne BA$ in general. If $B$ rotates the plane and $A$ stretches the x-axis, doing $B$ then $A$ is different from doing $A$ then $B$.

**Transpose and inverse.** Transpose flips rows and columns. The inverse undoes the map. You never need the formula with cofactors for an exam-sized matrix; row reduction finds both solutions and inverses faster.

### What the exam actually asks

Linear algebra questions at GATE CSE come in five shapes, and almost every one is a question about one of the pictures above:

1. Find rank, nullity, determinant, or an inverse.
2. Decide whether a system has no solution, one solution, or infinitely many, and solve it.
3. Find eigenvalues and eigenvectors, or decide whether a matrix is diagonalisable.
4. Use a property such as $\\operatorname{rank}(A^TA) = \\operatorname{rank}(A)$ or $\\det(AB) = \\det(A)\\det(B)$.
5. Carry out an LU decomposition or track a Markov chain.

Every calculation below is followed by the sentence that tells you what it means. Read that sentence, not only the arithmetic.`,

    concepts: [
      {
        title: "Reachability first: span, independence, and rank",
        body: `Start with the question every linear algebra problem hides: **what can I build from these vectors?**

A **linear combination** takes some vectors and multiplies each by a number before adding them. With two vectors in the plane, $c_1 v_1 + c_2 v_2$ covers a whole grid of points. The set of everything reachable is the **span**.

Two arrows on different lines span the entire plane. Two arrows on the same line span only that line, because one is just a rescaling of the other. This is the whole idea of **linear independence**: a list is independent when no vector in it is a combination of the others. In the plane, two vectors are independent exactly when they do not lie on the same line. Independence means every vector carries a new direction; nothing is redundant.

**Rank** counts independent directions. For two vectors in the plane:

- different directions: rank 2, span is the plane;
- same line: rank 1, span is a line;
- one or both zero: rank 0 or 1.

Try it in the lab. Turn **v1** and **v2** until they line up. Watch the determinant drop to zero, the rank fall to 1, and targets leave the reachable set.

\`\`\`widget
{"kind":"span","preset":"independent"}
\`\`\`

**Try it.** Pick the **Collinear** preset and drag the target around the circle. The target is reachable only at two angles. Those are the line itself. Then switch to **Independent** and note that every target is reachable, with one unique pair of coefficients $(c_1, c_2)$.

Why uniqueness matters in applications: a basis gives every vector one address. If directions are dependent, the address is not unique, like describing a point on a line using two rulers that both measure the same direction. In an engineering design, dependent controls mean two knobs move the machine in the same way; one of them is wasted.

Formally, for vectors $a_1, \\dots, a_n$:
- The list is **linearly independent** if $c_1 a_1 + \\cdots + c_n a_n = 0$ forces every $c_i = 0$.
- A **basis** of a space is an independent list that spans it.
- The **dimension** is the length of any basis. $\\mathbb{R}^n$ has dimension $n$, and any $n+1$ vectors in $\\mathbb{R}^n$ are dependent.`,
      },
      {
        title: "A matrix is a function on space",
        body: `A matrix stores a linear map. Read the columns and the meaning becomes obvious: column $j$ is where the map sends the $j$-th basis vector. If $A = \\begin{bmatrix} 2 & 1 \\\\ 1 & 3 \\end{bmatrix}$, then the arrow $(1,0)$ goes to $(2,1)$ and the arrow $(0,1)$ goes to $(1,3)$. The image of any other vector follows by linearity: $A(x,y) = x(2,1) + y(1,3)$.

\`\`\`widget
{"kind":"matrix","matrix":[1,1,0,1]}
\`\`\`

**Try it.** Select **Shear**, then **Scale 2**, then **Project**. Watch the unit square. The rectangle's area is $|\\det(A)|$, the sign of the determinant tells you whether orientation flipped, and when the determinant becomes zero the square flattens onto a line. Once a map collapses the plane onto a line, two different inputs have the same output, so the map cannot be undone.

Some consequences you can see rather than memorise:

- **Composition is multiplication.** Applying $B$ first and then $A$ sends $x$ to $A(Bx) = (AB)x$. Matrix multiplication is just function composition.
- **The determinant is the area or volume multiplier.** For $2 \\times 2$, $\\det \\begin{bmatrix} a & b \\\\ c & d \\end{bmatrix} = ad - bc$. For a $3 \\times 3$ matrix it multiplies volumes. The determinant is zero exactly when the map squashes space into a lower dimension.
- **Singular means information-losing.** $A$ has no inverse when its columns are dependent, because some nonzero vector is sent to zero and that input can no longer be recovered.
- **Rotation is orthogonal.** A rotation matrix keeps lengths and angles: $R^TR = I$. Its determinant is $1$ (it preserves orientation). A reflection has determinant $-1$.

A useful check: if a matrix has two identical rows or columns, its determinant is zero. If a row is a multiple of another, the determinant is zero. Both facts describe the same collapse: two directions carry the same information.`,
      },
      {
        title: "Systems of equations and row reduction",
        body: `A system $Ax = b$ asks: which vector $x$ does the map send to $b$? Each row of $A$ is one equation, and each column of $A$ is a direction whose mixture can produce $b$.

**Row reduction** (Gaussian elimination) applies three operations that never change the solution set: swap two equations, multiply an equation by a nonzero number, and add a multiple of one equation to another. The goal is **reduced row echelon form** (RREF): every pivot is 1, pivot columns have zeros everywhere else, and pivots move right as you go down.

\`\`\`widget
{"kind":"rref","matrix":[[1,2,-1],[2,4,0],[3,6,1]]}
\`\`\`

**Try it.** Step through **Rank 2**. Notice that column 2 is twice column 1, so the third pivot never appears. A free column appears: one variable is free, the nullspace has one direction, and every solution of $Ax = b$ is a particular solution plus a multiple of that nullspace vector.

The rules for reading a solution off RREF:

- A pivot in the augmented column $[A \\mid b]$ means the system is **inconsistent**: $0 = 1$ appears as a row.
- No such pivot and every variable is a pivot column: **exactly one solution**.
- No such pivot and at least one variable is free: **infinitely many solutions**.

This gives the consistency theorem: $Ax = b$ is solvable if and only if $\\operatorname{rank}(A) = \\operatorname{rank}([A \\mid b])$. When solvable, the solution is unique exactly when $\\operatorname{rank}(A) = n$, the number of unknowns.

\`\`\`widget
{"kind":"system"}
\`\`\`

**Try it.** In the two-line lab, choose **Parallel** and watch rank $A = 1$ while rank $[A \\mid b] = 2$. No intersection exists. Choose **Coincident** and both ranks are 1 with fewer independent equations than unknowns, so the entire line solves the system. **Unique** makes both ranks 2 and the lines cross once.

Why free variables are not a nuisance: they are the degrees of freedom in the answer. In a circuit with more unknown currents than independent loop equations, a free variable describes the family of valid operating points.`,
      },
      {
        title: "Rank-nullity and the four subspaces",
        body: `Rank and nullity split the input space into two parts. The **column space** $C(A)$ is the set of all reachable outputs. The **nullspace** $N(A)$ is the set of inputs sent to zero. For an $m \\times n$ matrix:

- $\\operatorname{rank}(A) = \\dim C(A)$;
- $\\operatorname{nullity}(A) = \\dim N(A)$;
- **rank-nullity:** $\\operatorname{rank}(A) + \\operatorname{nullity}(A) = n$.

The proof is one sentence: row reduction gives one pivot column per independent direction of output, and one free column per direction in the nullspace. Every input variable is either a pivot variable or a free variable.

Two more subspaces complete the picture. The **row space** is the column space of $A^T$, and the **left nullspace** is the nullspace of $A^T$. For a real matrix, row rank equals column rank, both equal $r$, and:

| Subspace | Where it lives | Dimension |
|---|---|---|
| Column space $C(A)$ | $\\mathbb{R}^m$, the output side | $r$ |
| Row space $C(A^T)$ | $\\mathbb{R}^n$, the input side | $r$ |
| Nullspace $N(A)$ | $\\mathbb{R}^n$ | $n - r$ |
| Left nullspace $N(A^T)$ | $\\mathbb{R}^m$ | $m - r$ |

The row space and nullspace are perpendicular complements inside $\\mathbb{R}^n$. The column space and left nullspace are perpendicular complements inside $\\mathbb{R}^m$. In symbols, $A$ maps the row space one-to-one onto the column space and annihilates the nullspace.

One rank inequality that appears often: $\\operatorname{rank}(AB) \\le \\min(\\operatorname{rank}(A), \\operatorname{rank}(B))$. Multiplying cannot create new directions; it can only keep some or lose some. Also, multiplying by an invertible matrix preserves rank exactly: $\\operatorname{rank}(PAQ) = \\operatorname{rank}(A)$ when $P$ and $Q$ are invertible.

These facts are what make the sentence "rank is information preserved" precise. The map takes an $n$-dimensional input, keeps $r$ independent directions, sends $r$ of them to independent outputs, and quietly discards the remaining $n - r$ directions.`,
      },
      {
        title: "Eigenvalues: the directions a map cannot turn",
        body: `Most vectors change direction when multiplied by a matrix. Some special vectors do not: the output points along the same line, only shorter, longer, or flipped. Those are **eigenvectors**, and the scale factor is the **eigenvalue**:
$$
Av = \\lambda v, \\qquad v \\ne 0.
$$

Rearrange to $(A - \\lambda I)v = 0$. A nonzero solution exists only when $A - \\lambda I$ is singular, so the eigenvalues are the roots of the **characteristic polynomial** $\\det(A - \\lambda I) = 0$. For a $2 \\times 2$ matrix this is $\\lambda^2 - \\operatorname{tr}(A)\\,\\lambda + \\det(A) = 0$.

\`\`\`widget
{"kind":"eigen","matrix":[2,1,1,2]}
\`\`\`

**Try it.** Start with the **Symmetric** preset and sweep the probe direction. The probe only stays parallel at two angles: along $(1,1)$ and along $(1,-1)$, with eigenvalues 3 and 1. Then choose **Rotation**. No real direction survives, because a 90° rotation turns every vector; the eigenvalues are $\\pm i$. Finally choose **Shear**: the eigenvalue 1 repeats, but there is only one eigenvector direction, so the matrix is not diagonalisable.

Useful facts, each with a meaning:

- **Trace and determinant.** $\\lambda_1 + \\cdots + \\lambda_n = \\operatorname{tr}(A)$ and $\\lambda_1 \\lambda_2 \\cdots \\lambda_n = \\det(A)$. Use these as instant checks after solving the polynomial.
- **Zero eigenvalue.** $\\lambda = 0$ is an eigenvalue exactly when $A$ is singular, since $Av = 0$ has a nonzero solution.
- **Triangular matrices.** The eigenvalues of a triangular matrix are its diagonal entries. This is why LU helps compute them and why diagonal matrices are trivial.
- **Symmetric matrices.** A real symmetric matrix has real eigenvalues and perpendicular eigenvectors. It is always diagonalisable as $A = Q\\Lambda Q^T$ with $Q$ orthogonal.
- **Diagonalisation.** $A = PDP^{-1}$ means the map is "change to a basis of eigenvectors, stretch each axis, change back". It exists exactly when there are $n$ independent eigenvectors, counted with multiplicity. A repeated eigenvalue with only one independent eigenvector (a **defective** matrix such as $\\begin{bmatrix} 1 & 1 \\\\ 0 & 1 \\end{bmatrix}$) cannot be diagonalised.
- **Powers and long-run behaviour.** If $A = PDP^{-1}$, then $A^k = P D^k P^{-1}$. Each mode grows like $\\lambda_i^k$. Eigenvalues of magnitude below 1 die out; above 1 they dominate; a Markov chain settles when the largest eigenvalue is 1 and the rest have magnitude below 1.

Eigenvalues describe stability, resonance and steady state. In a feedback loop or a simulation, the eigenvalues decide whether small errors shrink or explode.`,
      },
      {
        title: "LU decomposition: solve once, reuse many times",
        body: `In practice you often solve $Ax = b$ for one matrix $A$ and many right-hand sides $b$: a structural model with changing loads, a circuit with changing sources, a controller run every millisecond. Repeating full elimination each time is wasted work.

**LU decomposition** writes $A = LU$, with $L$ lower triangular and $U$ upper triangular. The multipliers used during elimination are stored in $L$ instead of being thrown away. For example:
$$
A = \\begin{bmatrix} 2 & 1 & 1 \\\\ 4 & 3 & 3 \\\\ 8 & 7 & 9 \\end{bmatrix} = \\begin{bmatrix} 1 & 0 & 0 \\\\ 2 & 1 & 0 \\\\ 4 & 3 & 1 \\end{bmatrix} \\begin{bmatrix} 2 & 1 & 1 \\\\ 0 & 1 & 1 \\\\ 0 & 0 & 2 \\end{bmatrix}.
$$
Check it by multiplying back: row 3 of $LU$ is $4$ times row 1 of $U$ plus $3$ times row 2 of $U$ plus $1$ times row 3, which returns $(8, 7, 9)$.

\`\`\`widget
{"kind":"lu","preset":"classic"}
\`\`\`

**Try it.** Step through **Classic 3×3** and watch each multiplier move into $L$ and the row operation clear a below-diagonal entry. Then choose **Needs a swap** and turn on pivoting. When a zero arrives on the diagonal, rows must be exchanged; a permutation matrix $P$ records the swaps, giving $PA = LU$.

Solving with the factors is two triangular solves:
1. Solve $Ly = b$ by forward substitution (top to bottom).
2. Solve $Ux = y$ by back substitution (bottom to top).

Both are about $n^2/2$ operations, while forming the factors costs about $n^3/3$ once. The factorisation is the expensive part; each new right-hand side is cheap. This is the reason numerical libraries keep an LU factorisation around.

Two cautions worth knowing. First, LU without pivoting can fail or lose accuracy when a pivot is small; choosing the largest available pivot in the column (partial pivoting) is the standard repair. Second, LU is not the same as a full "LU without swaps" if a row swap is needed, because $A = LU$ can be impossible for a matrix with a zero leading pivot. The safe general statement is $PA = LU$ for some permutation matrix $P$.

**Why $L$ has ones on the diagonal.** Storing the multiplier directly in the eliminated entry is exactly the bookkeeping that makes the diagonal of $L$ equal to 1. That is the fastest way to compute an LU by hand on the exam: perform elimination on $A$, record each multiplier in the spot you just cleared, and read $L$ from those entries.`,
      },
      {
        title: "Least squares, projections and the SVD",
        body: `Real data rarely satisfies equations exactly. Three points almost never lie on one straight line, so $Ax = b$ has no solution. We settle for the vector $\\hat{x}$ that makes the error $\\|Ax - b\\|$ as small as possible.

Geometry gives the answer. The best approximation $A\\hat{x}$ is the projection of $b$ onto the column space of $A$. The error $b - A\\hat{x}$ must be perpendicular to every column of $A$, which says $A^T(b - A\\hat{x}) = 0$, or:
$$
A^T A \\hat{x} = A^T b.
$$
These are the **normal equations**. When the columns of $A$ are independent, $A^T A$ is invertible and $\\hat{x} = (A^T A)^{-1} A^T b$. The matrix $P = A(A^TA)^{-1}A^T$ is the projection onto the column space; it satisfies $P^2 = P$ and $P^T = P$.

Fitting a line $y = a + bt$ to points is this formula in disguise: the columns of $A$ are the constant vector and the vector of $t$ values.

\`\`\`widget
{"kind":"svd"}
\`\`\`

**Try it.** Move the matrix entries and watch the unit circle turn into an ellipse. The semi-axis lengths are the **singular values** $\\sigma_1 \\ge \\sigma_2 \\ge 0$. When one of them reaches zero, the ellipse collapses to a segment: rank drops to 1. The ratio $\\sigma_1/\\sigma_2$ is the condition number; a huge ratio means small input errors can become large output errors.

**SVD** writes any $m \\times n$ matrix as
$$
A = U \\Sigma V^T,
$$
where $U$ and $V$ have orthonormal columns and $\\Sigma$ is diagonal with nonnegative singular values. Read it as three moves: rotate by $V^T$, stretch or squash each axis by $\\Sigma$, rotate by $U$. Unlike an eigendecomposition, SVD exists for every matrix, rectangular or not, and it does not need real eigenvalues.

Key facts:

- The singular values are the square roots of the eigenvalues of $A^TA$ (and of $AA^T$).
- $\\operatorname{rank}(A)$ equals the number of nonzero singular values.
- Keeping the $k$ largest singular values and dropping the rest gives the best rank-$k$ approximation in the Frobenius and spectral norms (Eckart-Young). This is how low-rank compression and PCA work.
- $\\|A\\|_2 = \\sigma_1$, so the largest singular value is the maximum stretching factor.

In machine learning, a big data matrix $X$ is often compressed to its top few singular directions; in recommendation, user-item matrices are approximated by low rank because the hidden factors are few. The picture — circle to ellipse, keep the long axes, drop the short ones — is the entire idea.`,
      },
      {
        title: "A problem-solving routine for linear algebra questions",
        body: `Under exam pressure, a fixed order of questions prevents almost every mistake. Read the problem once and answer these before computing.

1. **What are the sizes?** A matrix is $m \\times n$. The nullspace lives in $\\mathbb{R}^n$, the column space in $\\mathbb{R}^m$. Mixing these up causes impossible statements such as "rank 3" for a $2 \\times 4$ matrix.
2. **Square or rectangular?** Determinants, inverses and eigenvalues are defined for square matrices. Rank and systems apply to all shapes.
3. **What is fixed and what is free?** In parameter problems, reduce symbolically and look at the pivots: a parameter value that makes a pivot vanish is a special case that must be checked separately.
4. **Is there a shortcut from invariants?** Trace gives the sum of eigenvalues, determinant gives their product, rank bounds the number of nonzero eigenvalues, and triangular form reveals eigenvalues on the diagonal.
5. **Check the answer.** Substitute a solution back into the original equations. Check a determinant against row operations. Check eigenvalues against trace and determinant.

Common false beliefs to remove:

- "Rank is the number of nonzero rows before elimination." Wrong: it is the number of pivots *after* elimination.
- "A matrix with a zero eigenvalue is the zero matrix." Wrong: zero eigenvalue means singular, not zero.
- "$A^2 = A$ means $A$ is the identity." Wrong: any projection satisfies $A^2 = A$; it may collapse many directions.
- "If $AB = 0$, then $A = 0$ or $B = 0$." Wrong: two nonzero matrices can multiply to zero.
- "Symmetric matrices have positive eigenvalues." Wrong: symmetry gives real eigenvalues; positive eigenvalues need positive definiteness.
- "$\det(A + B) = \det(A) + \det(B)$." Wrong: determinant is multiplicative, not additive.
- "Row operations preserve eigenvalues." Wrong: they preserve rank, determinant up to sign, and solution sets, but not eigenvalues in general.

A last habit: whenever a question mentions "for all $b$" or "for every vector", translate it immediately into a rank or invertibility statement. Most theory questions are asking whether a map is onto, one-to-one, or both.`,
      },
    ],

    worked: [
      {
        title: "Worked 1: solve a 3×3 system and read off the geometry",
        body: `Solve
$$x + 2y + z = 4, \\quad 2x + 5y + 3z = 11, \\quad x + y - z = 2.$$

**Step 1 — write the augmented matrix.**
$$
\\left[\\begin{array}{ccc|c} 1 & 2 & 1 & 4 \\\\ 2 & 5 & 3 & 11 \\\\ 1 & 1 & -1 & 2 \\end{array}\\right].
$$

**Step 2 — eliminate below the first pivot.** $R_2 \\leftarrow R_2 - 2R_1$: $(0, 1, 1 \\mid 3)$. $R_3 \\leftarrow R_3 - R_1$: $(0, -1, -2 \\mid -2)$.

**Step 3 — eliminate below the second pivot.** $R_3 \\leftarrow R_3 + R_2$: $(0, 0, -1 \\mid 1)$, so $z = -1$.

**Step 4 — back substitute.** $y + z = 3$ gives $y = 4$. The first equation gives $x = 4 - 2(4) - (-1) = -3$.

**Answer:** $(x, y, z) = (-3, 4, -1)$. Check in the third equation: $-3 + 4 + 1 = 2$.

**What it means.** There are three pivots, so the coefficient matrix has rank 3. The map is invertible, three planes meet at one point, and no free variable exists.`,
      },
      {
        title: "Worked 2: rank, nullspace and nullity of a rectangular matrix",
        body: `Let
$$
A = \\begin{bmatrix} 1 & 2 & 3 \\\\ 2 & 4 & 6 \\\\ 1 & 1 & 1 \\end{bmatrix}.
$$
Find the rank, a basis for the nullspace, and the nullity.

**Step 1 — eliminate.** $R_2 - 2R_1 = (0,0,0)$. $R_3 - R_1 = (0, -1, -2)$. So
$$
\\begin{bmatrix} 1 & 2 & 3 \\\\ 0 & -1 & -2 \\\\ 0 & 0 & 0 \\end{bmatrix}.
$$

**Step 2 — count pivots.** Row 1 has its leading entry in column 1; the second nonzero row has its leading entry in column 2. The pivot columns are 1 and 2, and column 3 is free. Rank = 2.

**Step 3 — solve $Ax = 0$.** From row 2: $-y - 2z = 0$, so $y = -2z$. From row 1: $x + 2y + 3z = 0$, so $x = -2(-2z) - 3z = z$. Set $z = 1$: the nullspace is spanned by $(1, -2, 1)$.

**Step 4 — check.** $A(1,-2,1)^T = (1 - 4 + 3,\\; 2 - 8 + 6,\\; 1 - 2 + 1)^T = (0,0,0)^T$.

**Answer:** rank $= 2$, nullity $= 3 - 2 = 1$, nullspace basis $\\{(1, -2, 1)\\}$. Rank-nullity holds: $2 + 1 = 3$.

**What it means.** The three columns lie in a 2-dimensional plane inside $\\mathbb{R}^3$. One input direction, $(1,-2,1)$, is completely invisible to the matrix.`,
      },
      {
        title: "Worked 3: eigenvalues, eigenvectors and diagonalisability",
        body: `Diagonalise $A = \\begin{bmatrix} 4 & 1 \\\\ 2 & 3 \\end{bmatrix}$, or show that it cannot be done.

**Step 1 — characteristic polynomial.** $\\operatorname{tr}(A) = 7$, $\\det(A) = 12 - 2 = 10$.
$$
\\det(A - \\lambda I) = \\lambda^2 - 7\\lambda + 10 = (\\lambda - 5)(\\lambda - 2).
$$
So $\\lambda_1 = 5$, $\\lambda_2 = 2$.

**Step 2 — eigenvectors.** For $\\lambda = 5$: $(A - 5I)v = 0$ gives $-x + y = 0$, so $v_1 = (1, 1)$. For $\\lambda = 2$: $2x + y = 0$, so $v_2 = (1, -2)$.

**Step 3 — check independence.** $\\det[v_1\\; v_2] = \\det\\begin{bmatrix} 1 & 1 \\\\ 1 & -2 \\end{bmatrix} = -3 \\ne 0$. Independent.

**Step 4 — write the factorisation.** With $P = \\begin{bmatrix} 1 & 1 \\\\ 1 & -2 \\end{bmatrix}$ and $D = \\begin{bmatrix} 5 & 0 \\\\ 0 & 2 \\end{bmatrix}$,
$$
A = PDP^{-1} = \\begin{bmatrix} 1 & 1 \\\\ 1 & -2 \\end{bmatrix} \\begin{bmatrix} 5 & 0 \\\\ 0 & 2 \\end{bmatrix} \\begin{bmatrix} 2/3 & 1/3 \\\\ 1/3 & -1/3 \\end{bmatrix}.
$$

**Check via powers.** $A^2 = P D^2 P^{-1}$ has eigenvalues 25 and 4 and trace 29. Computing $A^2 = \\begin{bmatrix} 18 & 7 \\\\ 14 & 11 \\end{bmatrix}$ gives trace 29 and determinant $198 - 98 = 100$, which matches $5^2 \\cdot 2^2$. Good.

**Contrast.** For $B = \\begin{bmatrix} 1 & 1 \\\\ 0 & 1 \\end{bmatrix}$, the only eigenvalue is 1 (repeated) and the only eigenvector direction is $(1, 0)$. There are not two independent eigenvectors, so $B$ is not diagonalisable. Repeated eigenvalues are fine only when the eigenspace reaches full dimension.`,
      },
      {
        title: "Worked 4: LU decomposition and solving with it",
        body: `Factor $A = \\begin{bmatrix} 2 & 1 & 1 \\\\ 4 & 3 & 3 \\\\ 8 & 7 & 9 \\end{bmatrix}$ and use it to solve $Ax = (4, 10, 22)^T$.

**Step 1 — elimination and record multipliers.**
- Clear column 1: $R_2 - 2R_1$ gives $(0, 1, 1)$, multiplier $l_{21} = 2$. $R_3 - 4R_1$ gives $(0, 3, 5)$, multiplier $l_{31} = 4$.
- Clear column 2: $R_3 - 3R_2$ on the updated rows gives $(0, 0, 2)$, multiplier $l_{32} = 3$.

**Step 2 — read the factors.**
$$
L = \\begin{bmatrix} 1 & 0 & 0 \\\\ 2 & 1 & 0 \\\\ 4 & 3 & 1 \\end{bmatrix}, \\qquad
U = \\begin{bmatrix} 2 & 1 & 1 \\\\ 0 & 1 & 1 \\\\ 0 & 0 & 2 \\end{bmatrix}.
$$

**Step 3 — forward solve $Ly = b$.** $y_1 = 4$; $2y_1 + y_2 = 10 \\Rightarrow y_2 = 2$; $4y_1 + 3y_2 + y_3 = 22 \\Rightarrow 16 + 6 + y_3 = 22 \\Rightarrow y_3 = 0$.

**Step 4 — back solve $Ux = y$.** $2x_3 = 0 \\Rightarrow x_3 = 0$; $x_2 + x_3 = 2 \\Rightarrow x_2 = 2$; $2x_1 + x_2 + x_3 = 4 \\Rightarrow 2x_1 = 2 \\Rightarrow x_1 = 1$.

**Answer:** $x = (1, 2, 0)^T$. Check $Ax$: first row $2 + 2 + 0 = 4$; second $4 + 6 + 0 = 10$; third $8 + 14 + 0 = 22$. Correct.

**Cost:** the factorisation is about $n^3/3$ operations once; each additional right-hand side costs only two triangular solves.`,
      },
      {
        title: "Worked 5: least squares line through three points",
        body: `Fit $y = a + bt$ to the points $(0, 1)$, $(1, 2)$, $(2, 2)$.

**Step 1 — set up the overdetermined system.** The points give
$$
\\begin{bmatrix} 1 & 0 \\\\ 1 & 1 \\\\ 1 & 2 \\end{bmatrix} \\begin{bmatrix} a \\\\ b \\end{bmatrix} = \\begin{bmatrix} 1 \\\\ 2 \\\\ 2 \\end{bmatrix}.
$$
No exact line passes through all three, so solve the normal equations.

**Step 2 — build $A^TA$ and $A^Tb$.**
$$
A^TA = \\begin{bmatrix} 3 & 3 \\\\ 3 & 5 \\end{bmatrix}, \\qquad A^Tb = \\begin{bmatrix} 5 \\\\ 6 \\end{bmatrix}.
$$

**Step 3 — solve.** From $3a + 3b = 5$ and $3a + 5b = 6$, subtract: $2b = 1$, so $b = \\frac{1}{2}$ and $a = \\frac{7}{6}$.

**Step 4 — check the residuals.** Predicted values: $\\frac{7}{6} \\approx 1.167$, $\\frac{10}{6} \\approx 1.667$, $\\frac{13}{6} \\approx 2.167$. Errors: $-\\frac{1}{6}, \\frac{1}{3}, -\\frac{1}{6}$. Their sum is zero, which is the normal equation for the constant column.

**Answer:** $\\hat{y} = \\frac{7}{6} + \\frac{1}{2}t$. The residual sum of squares is $\\frac{1}{36} + \\frac{1}{9} + \\frac{1}{36} = \\frac{1}{6}$.

**What it means.** The fitted line minimises squared vertical distance, not perpendicular distance. The normal equations encode "error is orthogonal to the column space", and that orthogonality is the source of the residual sum being zero.`,
      },
    ],

    exam: [
      {
        question: `Practice (2 marks). A real $3 \\times 3$ matrix $A$ has rank 2. Which of the following must be true? (i) $\\det(A) = 0$ (ii) 0 is an eigenvalue (iii) the system $Ax = b$ has infinitely many solutions for every $b$ (iv) the nullspace of $A$ has dimension 1.`,
        answer: `(i), (ii) and (iv) are true; (iii) is false.

Rank 2 < 3 means the columns are dependent, so $A$ is singular: $\\det(A) = 0$ and $Av = 0$ for some nonzero $v$, hence $\\lambda = 0$ is an eigenvalue. Nullity $= 3 - 2 = 1$. For (iii), solvability requires $b$ to lie in the column space. With rank 2 the column space is a plane in $\\mathbb{R}^3$, so a $b$ outside that plane gives no solution at all. When $b$ is in the column space there are infinitely many solutions, but not for every $b$.`,
      },
      {
        question: `Practice (2 marks). Let $A = \\begin{bmatrix} 2 & 1 \\\\ 1 & 2 \\end{bmatrix}$. Find $A^{5}$ in the form $\\alpha A + \\beta I$ using the eigenvalues, or compute it directly if you prefer.`,
        answer: `Eigenvalues: trace 4, determinant 3, so $\\lambda^2 - 4\\lambda + 3 = (\\lambda - 3)(\\lambda - 1)$. Thus $\\lambda_1 = 3$, $\\lambda_2 = 1$.

By Cayley-Hamilton, $A$ satisfies its characteristic polynomial: $A^2 - 4A + 3I = 0$, so $A^2 = 4A - 3I$. Reducing powers: write $A^5 = \\alpha A + \\beta I$. Any eigenvalue $\\lambda$ of $A$ must satisfy $\\lambda^5 = \\alpha \\lambda + \\beta$. For $\\lambda = 3$: $243 = 3\\alpha + \\beta$. For $\\lambda = 1$: $1 = \\alpha + \\beta$. Subtract: $242 = 2\\alpha$, so $\\alpha = 121$ and $\\beta = -120$.

Check with $A^5 = A \\cdot (A^2)^2$. $A^2 = \\begin{bmatrix} 5 & 4 \\\\ 4 & 5 \\end{bmatrix}$, $A^4 = \\begin{bmatrix} 41 & 40 \\\\ 40 & 41 \\end{bmatrix}$, $A^5 = \\begin{bmatrix} 122 & 121 \\\\ 121 & 122 \\end{bmatrix}$. And $121A - 120I = \\begin{bmatrix} 242 - 120 & 121 \\\\ 121 & 242 - 120 \\end{bmatrix}$, which matches.`,
      },
      {
        question: `Practice (2 marks). Let $A$ and $B$ be square matrices of the same size. Prove that $AB$ and $BA$ have the same nonzero eigenvalues, counting multiplicities.`,
        answer: `Let $\\lambda \\ne 0$ be an eigenvalue of $AB$ with eigenvector $v \\ne 0$: $ABv = \\lambda v$. Multiply by $B$ on the left: $BA(Bv) = \\lambda Bv$.

First check that $Bv \\ne 0$. If $Bv = 0$, then $ABv = 0$, contradicting $\\lambda v \\ne 0$. So $Bv$ is a nonzero eigenvector of $BA$ with the same eigenvalue $\\lambda$.

Thus every nonzero eigenvalue of $AB$ is an eigenvalue of $BA$. The argument is symmetric, so the nonzero eigenvalue sets are identical. Counting algebraic multiplicities requires one more step: consider $\\det(AB - \\lambda I)$ for a variable $\\lambda$ and use $\\det(AB - \\lambda I) = \\det(BA - \\lambda I)$ for square matrices (Sylvester's determinant identity, or block matrices). The constant terms of the polynomials are equal, so at $\\lambda = 0$ they agree; hence they agree at every $\\lambda$, and the nonzero roots match with multiplicity.

The zero eigenvalue need not match: $\\begin{bmatrix} 0 & 1 \\\\ 0 & 0 \\end{bmatrix}\\begin{bmatrix} 0 & 0 \\\\ 0 & 1 \\end{bmatrix}$ and the reverse product have different ranks.`,
      },
      {
        question: `Practice (1 mark). A $3 \\times 3$ matrix $A$ has $\\det(A) = 2$. Find $\\det(2A)$, $\\det(A^{-1})$, and $\\det(A^2)$.`,
        answer: `Scaling a $3 \\times 3$ matrix by 2 multiplies each of its 3 rows by 2, so $\\det(2A) = 2^3\\det(A) = 8 \\cdot 2 = 16$. The inverse has determinant $1/\\det(A) = 1/2$. The square has determinant $\\det(A)^2 = 4$.

Remember: $\\det(cA) = c^n \\det(A)$ for an $n \\times n$ matrix, not $c\\det(A)$.`,
      },
      {
        question: `Practice (2 marks). For a real matrix $A$, prove that $\\operatorname{rank}(A^TA) = \\operatorname{rank}(A)$.`,
        answer: `It is enough to show that $A$ and $A^TA$ have the same nullspace, because the rank-nullity theorem then forces their ranks to be equal (both act on the same number of columns).

If $Ax = 0$, then $A^TAx = 0$, so $N(A) \\subseteq N(A^TA)$.

Conversely, if $A^TAx = 0$, multiply on the left by $x^T$:
$$
0 = x^T A^T A x = (Ax)^T(Ax) = \\|Ax\\|^2.
$$
A sum of squares of real numbers is zero only when every term is zero, so $Ax = 0$. Hence $N(A^TA) \\subseteq N(A)$.

The nullspaces are equal, so nullity is equal and rank $= n - \\text{nullity}$ is equal. This is why least squares can use $A^TA$: when $A$ has full column rank, $A^TA$ is invertible.`,
      },
      {
        question: `Practice (2 marks). Find the LU decomposition of $A = \\begin{bmatrix} 1 & 2 \\\\ 3 & 7 \\end{bmatrix}$ and use it to solve $Ax = (5, 13)^T$.`,
        answer: `Eliminate: $R_2 - 3R_1 = (0, 1)$, so the multiplier is 3. Hence
$$
L = \\begin{bmatrix} 1 & 0 \\\\ 3 & 1 \\end{bmatrix}, \\quad U = \\begin{bmatrix} 1 & 2 \\\\ 0 & 1 \\end{bmatrix}.
$$
Forward solve $Ly = (5, 13)^T$: $y_1 = 5$, $3(5) + y_2 = 13 \\Rightarrow y_2 = -2$. Back solve $Ux = y$: $x_2 = -2$, $x_1 + 2(-2) = 5 \\Rightarrow x_1 = 9$.

Answer: $x = (9, -2)^T$. Check: $9 - 4 = 5$ and $27 - 14 = 13$.`,
      },
      {
        question: `Practice (1 mark). If $A$ is a $3 \\times 3$ matrix with eigenvalues 1, 2, 2, which statement is definitely true? A. $A$ is diagonalisable. B. $A$ is invertible. C. $A$ has 3 independent eigenvectors. D. $\\det(A) = 1$.`,
        answer: `B. The determinant is the product of eigenvalues: $1 \\cdot 2 \\cdot 2 = 4 \\ne 0$, so $A$ is invertible.

A is not guaranteed: a repeated eigenvalue 2 may have only one eigenvector, as in $\\begin{bmatrix} 1 & 0 & 0 \\\\ 0 & 2 & 1 \\\\ 0 & 0 & 2 \\end{bmatrix}$. C fails for the same reason. D is false because the determinant is 4.`,
      },
    ],

    cheat: [
      "Matrix times vector = weighted sum of the matrix's columns.",
      "Rank = number of pivots = number of independent directions kept; nullity = n − rank.",
      "Ax = b consistently iff rank(A) = rank([A|b]); unique iff additionally rank(A) = number of unknowns.",
      "det ≠ 0 iff invertible iff columns independent iff rank = n iff 0 is not an eigenvalue.",
      "det(AB) = det(A)det(B); det(cA) = cⁿdet(A); det(A⁻¹) = 1/det(A).",
      "Eigenvalues solve det(A − λI) = 0; sum = trace, product = determinant.",
      "Triangular matrix eigenvalues = diagonal entries; symmetric real matrices are orthogonally diagonalisable.",
      "Diagonalisable iff n independent eigenvectors; algebraic multiplicity ≥ geometric multiplicity, with equality for all eigenvalues needed.",
      "LU: A = LU stores elimination multipliers in L (1s on diagonal); solve Ly = b then Ux = y. With row swaps use PA = LU.",
      "Least squares solves AᵀA x = Aᵀb; SVD A = UΣVᵀ has singular values σᵢ = √eigenvalues(AᵀA), rank = number of nonzero σᵢ.",
      "rank(AB) ≤ min(rank A, rank B); rank(AᵀA) = rank(A) for real A; AB and BA share nonzero eigenvalues.",
      "Powers: A = PDP⁻¹ gives Aᵏ = PDᵏP⁻¹; diagonal entry λᵏ decides growth or decay.",
    ],

    recap: `Linear algebra studies linear maps. Every calculation has a geometric meaning: span is what arrows can reach, independence says each arrow adds a direction, rank counts the directions a matrix keeps, and nullity counts the directions it destroys. Determinants measure the signed change in volume, so a zero determinant means the map loses a dimension and has no inverse.

Solving $Ax = b$ means asking which combination of the columns produces $b$. Row reduction exposes pivots and free variables; consistency needs equal ranks, uniqueness needs full column rank, and free variables produce the nullspace. Eigenvalues find the directions a map only stretches, and diagonalisation turns powers into simple powers of those stretch factors. LU stores elimination for reuse, least squares projects data onto the column space, and SVD splits any matrix into rotation, stretch, rotation so that rank and stability can be read from the stretch factors.`,

    diagram: {
      title: "Decide what a linear algebra question is really asking",
      caption: "Read the question once, then follow the branch that matches the object it names.",
      mermaid: `flowchart TD
Q[Linear algebra question] --> A{Square matrix?}
A -->|No| R[Rank and nullity]
R --> R1[Row reduce: count pivots]
A -->|Yes| B{What is asked about the map?}
B --> Reach[Reachability and independence] --> S[Span, basis, rank]
B --> Solve[Solve Ax = b] --> C[Compare rank A and rank A|b]
C --> C1{Equal ranks?}
C1 -->|No| C2[No solution]
C1 -->|Yes| C3{Full column rank?}
C3 -->|Yes| C4[Unique solution]
C3 -->|No| C5[Infinitely many: particular + nullspace]
B --> Det[Volume and invertibility] --> D[det, pivots, zero eigenvalue]
B --> Eig[Directions that survive] --> E[Characteristic polynomial, eigenvectors]
E --> E1{Enough independent eigenvectors?}
E1 -->|Yes| E2[A = PDP^-1]
E1 -->|No| E3[Defective, not diagonalisable]
B --> Num[Fast repeated solves] --> L[PA = LU]
B --> Data[Inexact or rectangular data] --> F[Least squares: A^T A x = A^T b, or SVD]`,
    },
  },
};
