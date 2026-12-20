import type { TopicLesson } from "../topicLessons.js";

/**
 * Math and Statistics for ML — 7 authored chapters.
 * Intuition-first, mathematically exact, with concrete hand-checkable numbers,
 * interactive labs, and production failure modes.
 */
export const mathAndStatisticsForMl: Record<string, TopicLesson> = {
  "ai-ml-math-and-statistics-for-ml-linear-algebra-for-ml": {
    intro: `Every neural network forward pass, every embedding search, and every PCA projection is secretly the same operation: moving points through high-dimensional space by multiplying matrices. Beginners often treat matrices as grids of numbers to memorize rules about. Researchers see them as **geometric machines** that stretch, rotate, shear, and collapse space.

| Linear algebra tool | Geometric meaning | Where it drives modern AI |
|---|---|---|
| Dot product $u^\\top v$ | Alignment scaled by lengths | Attention scores $QK^\\top$, cosine retrieval |
| Matrix multiply $Ax$ | Linear transformation of space | Linear layers, LoRA adapters, projections |
| Eigenvectors / SVD | Principal axes of stretch & energy | PCA, spectral norms, low-rank compression |

Once you see $W x$ as rotating and stretching vectors along $W$'s singular directions, concepts like vanishing gradients, embedding collapse, and LoRA rank-$r$ updates stop feeling like magic and become obvious geometry.`,
    prereq: `You only need high-school algebra and basic 2D coordinates $(x, y)$. Use this quick diagnostic before diving in.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Vectors as arrows | Add $(1,2) + (3,-1) = (4,1)$ and scale by 2 | Think of a vector as a recipe: "walk 1 east, 2 north" |
| Euclidean length | Compute $\\Vert (3,4)\\Vert _2 = \\sqrt{3^2+4^2} = 5$ | Pythagoras in $d$ dimensions: square, sum, take root |
| Matrix shape $(m \\times n)$ | Know $(m \\times k)(k \\times n) \\to (m \\times n)$ | Inner dimensions must match; outer dimensions give output |`,
    foundations: `### Notation & Geometry Dictionary

| Symbol | Read as | Concrete meaning |
|---|---|---|
| $x \\in \\mathbb{R}^d$ | $d$-dimensional column vector | One data point or token embedding with $d$ features |
| $u^\\top v = \\sum_i u_i v_i$ | Inner (dot) product | Equals $\\Vert u\\Vert \\Vert v\\Vert \\cos\\theta$; zero iff vectors are orthogonal |
| $\\hat{u} = u / \\Vert u\\Vert _2$ | Unit vector ($L_2$-normalized) | Strips magnitude so dot product equals pure cosine similarity |
| $A = U \\Sigma V^\\top$ | Singular Value Decomposition | Rotate ($V^\\top$) $\\to$ stretch along axes ($\\Sigma$) $\\to$ rotate ($U$) |
| $\\text{rank}(A)$ | Effective dimension of output | Number of non-zero singular values $\\sigma_i > 0$ |

### Three habits that carry the chapter

1. **Track tensor shapes on every line.** Nine out of ten deep learning bugs are silent broadcasting or transposed dimensions; write \`# (B, T, d)\` beside every expression.
2. **Read $A x$ as a linear combination of $A$'s columns.** Multiplying $A$ by $x$ mixes column $j$ with weight $x_j$ — immediately explaining why rank-deficient matrices can only hit a flat subspace.
3. **Separate direction from magnitude.** In embedding search, unnormalized dot products favor popular/long vectors; $L_2$-normalizing forces retrieval onto the unit hypersphere.`,
    concepts: [
      {
        title: "Dot products, norms, and cosine similarity in embedding space",
        body: `Two embeddings represent similar concepts when they point in nearly the same direction. The dot product $u^\\top v = \\|u\\|_2 \\|v\\|_2 \\cos\\theta$ blends direction and length. If you normalize both vectors to unit length, $\\hat{u}^\\top \\hat{v} = \\cos\\theta \\in [-1, 1]$.

**Concrete trace.** Let $u = (3, 4)$ ($\\|u\\|_2 = 5$) and $v = (6, 8)$ ($\\|v\\|_2 = 10$). Their dot product is $\\!3\\cdot 6 + 4\\cdot 8 = 50$, while $\\cos\\theta = 50 / (5\\cdot 10) = 1.0$. Now compare $w = (1, 0)$: $u^\\top w = 3$, $\\cos\\theta = 3/5 = 0.60$.

\`\`\`widget
{"kind":"linearalg","preset":"cosine"}
\`\`\`

**Predict → Test → Explain.** Drag the angle $\\theta$ from $\\!0^\\circ$ to $\\!90^\\circ$ to $\\!180^\\circ$. Notice why two orthogonal embeddings ($\\cos\\theta = 0$) are **unrelated**, not **opposites** ($\\cos\\theta = -1$).

> **Common traps.** Never compare raw dot products across models that do not $L_2$-normalize their outputs — high-frequency tokens often have larger norms and hijack nearest-neighbor retrieval.`,
      },
      {
        title: "SVD and low-rank approximations (why PCA and LoRA work)",
        body: `Every real matrix $A \\in \\mathbb{R}^{m \\times n}$ factors as $A = U \\Sigma V^\\top$, where $U$ and $V$ have orthonormal columns and $\\Sigma = \\text{diag}(\\sigma_1 \\ge \\sigma_2 \\ge \\dots \\ge 0)$ holds the **singular values**.

By the **Eckart–Young theorem**, keeping only the top $k$ singular values $A_k = \\sum_{i=1}^k \\sigma_i u_i v_i^\\top$ gives the best possible rank-$k$ approximation in Frobenius norm. The fraction of total variance (energy) preserved is $\\frac{\\sum_{i=1}^k \\sigma_i^2}{\\sum_{i=1}^r \\sigma_i^2}$.

\`\`\`widget
{"kind":"linearalg","preset":"svd"}
\`\`\`

**Predict → Test → Explain.** Slide $k$ from 1 to 6 above. See how keeping just 2 of 6 singular values captures over 95% of the matrix energy while slashing parameter storage — the exact math powering both PCA and LoRA fine-tuning ($\\Delta W = B A$).

> **Common traps.** Running PCA without centering each feature ($X - \\mu$) makes the first principal component point toward the dataset mean instead of the direction of maximum variance.`,
      },
      {
        title: "Eigenvalues, symmetric covariance, and positive definiteness",
        body: `An eigenvector $v \\neq 0$ of a square matrix $A$ is a special direction that $A$ only scales without rotating: $A v = \\lambda v$. For any real symmetric matrix — such as a feature covariance matrix $\\Sigma = \\frac{1}{n} X^\\top X$ or a loss Hessian $H$ — the **Spectral Theorem** guarantees all eigenvalues are real and eigenvectors are orthogonal.

If every $\\lambda_i > 0$, the matrix is **positive definite** ($x^\\top A x > 0$ for all $x \\neq 0$), meaning the quadratic bowl curves upward in every direction and has a unique global minimum. If some $\\lambda_i < 0$ and others $\\lambda_i > 0$, you are standing on a **saddle point** — the dominant geometry in high-dimensional neural net loss landscapes.

> **Common traps.** Attempting to invert $X^\\top X$ directly in ordinary least squares fails or explodes whenever two features are collinear ($\\lambda_{\\min} \\approx 0$). Adding Ridge penalty $\\lambda I$ shifts every eigenvalue to $\\lambda_i + \\lambda > 0$, guaranteeing invertibility.`,
      },
      {
        title: "Projections and least squares as geometry",
        body: `Solving $X w \\approx y$ when there are more rows than features ($n \\gg d$) has no exact solution because $y$ does not lie inside the column space of $X$. Least squares drops a perpendicular shadow of $y$ onto $\\text{col}(X)$ so the residual $r = y - X\\hat{w}$ is orthogonal to every feature column: $X^\\top (y - X\\hat{w}) = 0$.

Rearranging yields the **normal equations** $X^\\top X \\hat{w} = X^\\top y$. In numerical libraries like NumPy or PyTorch, however, you never form $(X^\\top X)^{-1}$ explicitly because squaring $X$ squares its condition number $\\kappa(X^\\top X) = \\kappa(X)^2$; QR decomposition or SVD solves the same projection with far higher floating-point accuracy.`,
      },
    ],
    worked: [
      {
        title: "Compressing a 4096×4096 Transformer weight update with rank-16 factorization",
        body: `**Problem.** A dense Transformer projection matrix $W \\in \\mathbb{R}^{4096 \\times 4096}$ has $\\!16{,}777{,}216$ parameters. You want to adapt it for a new task without storing 16.7M optimizer states.

**Step 1.** Replace the full update $\\Delta W$ with a rank-$r$ product $B A$, where $B \\in \\mathbb{R}^{4096 \\times 16}$ and $A \\in \\mathbb{R}^{16 \\times 4096}$.

**Step 2.** Count parameters: $4096 \\times 16 + 16 \\times 4096 = 131{,}072$ parameters — a **128× reduction** (0.78% of full size).

**Why naive alternatives fail.** Zeroing out random entries of $\\Delta W$ destroys structured directions, whereas low-rank factorization preserves the top 16 coordinated subspaces where task adaptation actually lives.`,
      },
      {
        title: "Debugging collinear features breaking linear regression",
        body: `**Problem.** A housing model includes both \`area_sqft\` and \`area_sqm\` ($= 0.0929 \\times \\text{area\\_sqft}$). Weights blow up to $+10^8$ and $-10^9$ on slight data changes.

**Diagnosis.** Because column 2 is an exact scalar multiple of column 1, $X$ is rank-deficient ($\\sigma_{\\min} = 0$, $\\kappa(X) = \\infty$). Infinite pairs of weights produce the exact same prediction on training data, so tiny noise sends weights to opposite extremes.

**Fix.** Drop duplicate linear combinations, standardize features, or add $L_2$ regularization ($X^\\top X + \\lambda I$) so every singular value is bounded away from zero.`,
      },
    ],
    exam: [
      {
        question: "Why does `np.linalg.lstsq(X, y)` use SVD/QR instead of computing `np.linalg.inv(X.T @ X) @ X.T @ y`?",
        answer: "Forming $X^\\top X$ squares the condition number: $\\kappa(X^\\top X) = \\kappa(X)^2$. If $\\kappa(X) = 10^8$, then $\\kappa(X^\\top X) = 10^{16}$, wiping out all 16 digits of float64 precision. SVD and QR operate directly on $X$ without squaring $\\kappa$, preserving accuracy even on nearly collinear features.",
      },
      {
        question: "Two 768-dimensional embeddings have cosine similarity 0.0. Does that mean they are opposites?",
        answer: "No. Cosine similarity 0.0 means the vectors are orthogonal ($\\!90^\\circ$ apart) — they share no directional alignment. Opposites have cosine similarity $-1.0$ ($\\!180^\\circ$). In high dimensions, two random vectors are almost always nearly orthogonal.",
      },
      {
        question: "If you run PCA on unstandardized features where age is in [0, 100] and income is in [0, 500000], what happens?",
        answer: "PCA maximizes raw variance, so income (variance $\\sim 10^{10}$) completely dominates the first principal component regardless of whether income is informative. Standardizing each feature to mean 0 and variance 1 puts all features on equal footing before computing SVD.",
      },
    ],
    cheat: [
      "Dot product: $u^\\top v = \\|u\\|_2 \\|v\\|_2 \\cos\\theta$; $L_2$-normalize so dot product = cosine similarity.",
      "SVD: $A = U\\Sigma V^\\top$ exists for every real matrix; rank-$k$ truncation minimizes Frobenius error.",
      "Condition number $\\kappa(A) = \\sigma_{\\max}/\\sigma_{\\min}$ measures sensitivity to input noise and GD zig-zag.",
      "Never invert $X^\\top X$ directly when collinear; use QR/SVD or add Ridge regularization $\\lambda I$.",
      "Always center data ($X - \\mu$) and usually standardize before PCA.",
      "Track shapes (`(B, T, d)`) on every tensor op to eliminate silent broadcasting bugs.",
    ],
    recap: `Linear algebra turns high-dimensional ML into concrete geometry: dot products measure alignment, matrices transform subspaces, SVD isolates the directions carrying signal, and conditioning governs whether numerical optimization converges cleanly.`,
    code: {
      title: "Low-rank SVD compression & energy check in NumPy",
      language: "python",
      code: `import numpy as np

rng = np.random.default_rng(42)
# Construct a noisy rank-3 matrix of shape (64, 64)
W_true = rng.normal(size=(64, 3)) @ rng.normal(size=(3, 64))
W = W_true + 0.05 * rng.normal(size=(64, 64))

U, s, Vt = np.linalg.svd(W, full_matrices=False)
energy = np.cumsum(s**2) / np.sum(s**2)

for k in (1, 2, 3, 5):
    W_k = (U[:, :k] * s[:k]) @ Vt[:k, :]
    rel_err = np.linalg.norm(W - W_k) / np.linalg.norm(W)
    print(f"rank={k}: energy={energy[k-1]*100:5.1f}%, rel_err={rel_err:.4f}")`,
      explanation: "Computes exact SVD, tracks cumulative Frobenius energy Σσᵢ², and verifies that rank-3 recovers nearly 100% of the signal while discarding noise.",
    },
    diagram: {
      title: "For Linear Algebra For — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  X["Input Vector x in R^n"] --> Vt["V^T: Rotate to Input Principal Axes"]
  Vt --> S["Sigma: Stretch/Shrink by Singular Values"]
  S --> U["U: Rotate to Output Subspace"]
  U --> Y["Output y = A x in R^m"]`,
    },
  },

  "ai-ml-math-and-statistics-for-ml-probability-and-statistics": {
    intro: `Machine learning is not deterministic logic — it is decision-making under uncertainty. When a fraud model outputs 0.82, or an LLM predicts the next token, probability theory tells you what that number actually means, how to update it when new evidence arrives, and how to tell real improvements apart from lucky test-set noise.

| Probabilistic lens | Question it answers | Production ML impact |
|---|---|---|
| Conditional & Bayes' rule | How does evidence shift belief? | Rare-event triage, Naive Bayes, Bayesian optimization |
| MLE vs MAP | What loss function matches my noise? | MSE $\\leftrightarrow$ Gaussian, Cross-Entropy $\\leftrightarrow$ Bernoulli/Categorical |
| Confidence intervals & A/B tests | Is this +0.8% gain real or noise? | Launch gates, benchmark comparisons, sample sizing |`,
    prereq: `Basic fractions and summation notation are all you need to start.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Basic probability $P(A) \\in [0,1]$ | Know complementary events satisfy $P(\\neg A) = 1 - P(A)$ | Probabilities of mutually exclusive outcomes sum to 1 |
| Expectation $\\mathbb{E}[X]$ | Compute average of $\\{1, 2, 6\\}$ with equal weights $= 3$ | Weighted average: $\\sum_x x \\, P(X=x)$ |
| Logarithms | Know $\\log(ab) = \\log a + \\log b$ | Turns tiny products of probabilities into stable sums |`,
    foundations: `### Core Probability Rules

| Rule | Formula | Why ML relies on it |
|---|---|---|
| Chain rule | $P(A, B) = P(A \\mid B) P(B)$ | Autoregressive LLMs factor $P(w_{1:T}) = \\prod_t P(w_t \\mid w_{<t})$ |
| Bayes' theorem | $P(H \\mid E) = \\frac{P(E \\mid H) P(H)}{P(E)}$ | Combines rare base rates (priors) with noisy detector signals |
| Law of Total Expectation | $\\mathbb{E}[X] = \\mathbb{E}[\\mathbb{E}[X \\mid Y]]$ | Foundation of Bellman equations and variance reduction |
| Bias–Variance decomposition | $\\mathbb{E}[(y - \\hat{f})^2] = \\text{Bias}^2 + \\text{Var} + \\sigma_\\epsilon^2$ | Explains underfitting vs overfitting and why ensembling works |

### Three habits that carry the chapter

1. **Always check the base rate first.** A 95%-accurate detector on a 0.5% rare event still produces mostly false alarms.
2. **Work in log-probabilities.** Multiplying 1,000 token probabilities of 0.1 underflows float64 ($\\!10^{-1000} = 0$); summing $\\log(0.1)$ stays perfectly stable.
3. **Report uncertainty alongside point estimates.** On 200 evaluation items, $\\pm 3\\%$ accuracy swings happen purely by coin-flip variance.`,
    concepts: [
      {
        title: "Bayes' theorem and base-rate neglect in rare-event ML",
        body: `Suppose a fraud detector catches 95% of real fraud (sensitivity = 0.95) and falsely flags only 5% of legitimate payments (FPR = 0.05). If only 1% of transactions are actually fraudulent, what is the probability that a flagged transaction is truly fraud?

Using Bayes' theorem:
$$P(\\text{Fraud} \\mid \\text{Flag}) = \\frac{0.95 \\times 0.01}{0.95 \\times 0.01 + 0.05 \\times 0.99} = \\frac{0.0095}{0.0590} \\approx 16.1\\%$$

Over 83% of alerts are false alarms — not because the detector is broken, but because legitimate transactions outnumber fraud 99-to-1.

\`\`\`widget
{"kind":"probopt","preset":"bayes"}
\`\`\`

**Predict → Test → Explain.** Lower the base rate to 0.5% and watch the posterior collapse; then lower FPR to 0.5% and see how much more leverage FPR reduction has than tweaking sensitivity.

> **Common traps.** Treating raw classifier scores trained on 50/50 oversampled data as real-world probabilities without recalibrating for the true production prior.`,
      },
      {
        title: "Maximum Likelihood (MLE) and MAP: where ML loss functions come from",
        body: `Loss functions are not arbitrary heuristics — they are negative log-likelihoods under explicit noise models.

- **Gaussian noise** $y = f_\\theta(x) + \\epsilon, \\; \\epsilon \\sim \\mathcal{N}(0, \\sigma^2)$ $\\implies$ minimizing $-\\log P(y \\mid x, \\theta)$ gives **Mean Squared Error (MSE)**.
- **Bernoulli / Categorical labels** $\\implies$ minimizing $-\\log P(y \\mid x, \\theta)$ gives **Binary / Categorical Cross-Entropy**.
- **Adding a Gaussian prior** $\\theta \\sim \\mathcal{N}(0, \\tau^2 I)$ (MAP estimation) adds $+\\lambda \\|\\theta\\|_2^2$ (**$L_2$ / Ridge weight decay**). A **Laplace prior** adds $+\\lambda \\|\\theta\\|_1$ (**$L_1$ / Lasso sparsity**).

> **Common traps.** Using MSE on heavily skewed targets with outliers (like house prices or revenue): squared error assumes thin Gaussian tails, so one 100× outlier hijacks the entire model. Use Huber loss or log-transform the target.`,
      },
      {
        title: "Sampling variance, bootstrap CIs, and A/B testing pitfalls",
        body: `By the **Central Limit Theorem**, the sample mean of $n$ i.i.d. observations has standard error $\\text{SE} = \\sigma / \\sqrt{n}$. Cutting uncertainty in half requires **4× more data**.

When comparing two models on the same test set, use a **paired bootstrap** (resample test items with replacement 1,000 times and measure $\\Delta = \\text{score}_B - \\text{score}_A$) rather than independent $t$-tests, because both models face the same easy and hard examples.

> **Common traps.** **Peeking** at an online A/B test every hour and stopping the moment $p < 0.05$ inflates your true false-positive rate from 5% to 25%+. Pre-register sample size or use sequential testing (e.g., always-valid $p$-values).`,
      },
    ],
    worked: [
      {
        title: "Sizing an evaluation set before trusting a +1.5% accuracy claim",
        body: `**Problem.** A team evaluates a new prompt on $n = 100$ benchmark questions and sees accuracy rise from 78% to 79.5%. Should they ship?

**Calculation.** For $p = 0.79$ and $n = 100$, the binomial standard error is $\\sqrt{0.79 \\times 0.21 / 100} \\approx 4.1\\%$, giving a 95% CI of $\\pm 8.0\\%$. A $+1.5\\%$ shift is well inside pure random noise.

**Fix.** To reliably detect a 1.5% lift ($\\text{SE} \\le 0.75\\%$), you need paired testing on $n \\approx 1{,}500\\text{--}2{,}500$ examples or a higher-signal grading rubric.`,
      },
      {
        title: "Recalibrating a model trained on downsampled negatives",
        body: `**Problem.** Fraud occurs in 0.2% of traffic, so you train on a balanced 50/50 sample. The model outputs $p_{\\text{bal}} = 0.80$.

**Prior shift correction (log-odds).** Subtract $\\log\\frac{0.5/0.5}{0.002/0.998} = \\log(499) \\approx 6.21$ from the logit $\\log(0.8/0.2) = 1.39 \\implies -4.82 \\implies \\sigma(-4.82) \\approx 0.8\\%$. Without this one-line log-odds shift, downstream expected-value thresholds lose millions.`,
      },
    ],
    exam: [
      {
        question: "Why does $L_2$ weight decay correspond mathematically to a Gaussian prior on weights?",
        answer: "In MAP estimation we maximize $\\log P(D \\mid \\theta) + \\log P(\\theta)$. For $\\theta \\sim \\mathcal{N}(0, \\tau^2 I)$, $\\log P(\\theta) = -\\frac{1}{2\\tau^2}\\|\\theta\\|_2^2 + \\text{const}$. Negating to minimize loss adds $+\\lambda \\|\\theta\\|_2^2$, which is exact $L_2$ regularization.",
      },
      {
        question: "A disease affects 1 in 1,000 people. A test has 99% sensitivity and 1% false-positive rate. If someone tests positive, what is the approximate probability they have the disease?",
        answer: "Out of 1,000 people, ~1 true case tests positive and ~10 healthy people (1% of 999) test falsely positive. Posterior probability is $1 / (1 + 10) \\approx 9.1\\%$ — illustrating why screening tests require confirmatory follow-ups.",
      },
      {
        question: "Why is a paired bootstrap better than comparing two standalone 95% CIs on the same LLM benchmark?",
        answer: "Both models are evaluated on the exact same questions, so question difficulty induces positive correlation between their scores. Pairing cancels out question-difficulty variance and gives a tighter, more accurate test of whether model B truly beats model A.",
      },
    ],
    cheat: [
      "Bayes: $P(H \\mid E) = P(E \\mid H) P(H) / P(E)$ — never ignore rare base rates.",
      "MSE = Gaussian MLE; Cross-Entropy = Bernoulli/Categorical MLE.",
      "$L_2$ regularization = Gaussian prior (MAP); $L_1$ regularization = Laplace prior (sparse MAP).",
      "Standard error scales as $\\!1/\\sqrt{n}$: 2× tighter CI requires 4× more samples.",
      "Always compute log-probabilities to avoid floating-point underflow on long sequences.",
      "Use paired bootstrap on shared test sets; never peek-and-stop standard A/B tests.",
    ],
    recap: `Probability converts ML from guesswork into calibrated inference: Bayes guards against rare-event traps, MLE/MAP derives your losses from noise assumptions, and statistical intervals prevent shipping noise as progress.`,
    code: {
      title: "Paired bootstrap significance test for two models",
      language: "python",
      code: `import numpy as np

def paired_bootstrap_ci(scores_a, scores_b, n_boot=5000, seed=0):
    rng = np.random.default_rng(seed)
    diff = np.asarray(scores_b) - np.asarray(scores_a)
    idx = rng.integers(0, len(diff), size=(n_boot, len(diff)))
    boot_means = diff[idx].mean(axis=1)
    lo, hi = np.percentile(boot_means, [2.5, 97.5])
    return float(diff.mean()), float(lo), float(hi)

a = [1, 0, 1, 1, 0, 1, 0, 0, 1, 1] * 20
b = [1, 1, 1, 1, 0, 1, 0, 1, 1, 1] * 20
mean_d, lo, hi = paired_bootstrap_ci(a, b)
print(f"Delta = {mean_d:+.3f}, 95% CI = [{lo:+.3f}, {hi:+.3f}]")`,
      explanation: "Resamples paired per-example score differences to produce an honest 95% confidence interval for whether Model B genuinely beats Model A.",
    },
    diagram: {
      title: "For Probability And Statistics — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Prior["Base Rate Prior P(H)"] --> Bayes["Bayes Update"]
  Lik["Detector Likelihood P(E|H)"] --> Bayes
  Bayes --> Post["Calibrated Posterior P(H|E)"]
  Post --> Cost["Expected-Cost Decision Threshold"]`,
    },
  },

  "ai-ml-math-and-statistics-for-ml-calculus-and-gradients": {
    intro: `Every neural network learns by answering one question repeatedly: "If I nudge this weight up by 0.0001, which way does the loss move, and by how much?" Multivariable calculus — specifically gradients, Jacobians, and the chain rule — answers that question for **billions of weights simultaneously in a single backward pass**.

| Calculus object | Shape | What it tells you |
|---|---|---|
| Derivative $f'(x)$ | Scalar | Local slope of a 1D curve |
| Gradient $\\nabla_w L$ | Same as $w$ | Direction of steepest loss **increase** (step opposite!) |
| Jacobian $J_f(x)$ | $(\\text{out} \\times \\text{in})$ | Local linear map of a vector-valued layer |
| Hessian $H_L(w)$ | $(d \\times d)$ | Local curvature — sets the maximum safe learning rate |`,
    prereq: `Single-variable derivatives are enough to build full vector calculus for deep learning.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Power & exp rules | Differentiate $x^2 \\to 2x$ and $e^x \\to e^x$ | Slope of $e^x$ equals itself; $\\frac{d}{dx}\\ln x = 1/x$ |
| 1D Chain rule | $\\frac{d}{dx} f(g(x)) = f'(g(x)) g'(x)$ | Multiply outer derivative by inner derivative |
| Matrix multiplication | Know $(AB)^\\top = B^\\top A^\\top$ | Transposing reverses multiplication order |`,
    foundations: `### Essential Matrix-Calculus Identities for ML

| Layer / Loss | Forward | Backward gradient (VJP) |
|---|---|---|
| Linear $y = W x + b$ | $W \\in \\mathbb{R}^{m\\times n}$ | $\\frac{\\partial L}{\\partial W} = \\frac{\\partial L}{\\partial y} x^\\top, \\; \\frac{\\partial L}{\\partial x} = W^\\top \\frac{\\partial L}{\\partial y}$ |
| ReLU $y = \\max(0, x)$ | Elementwise | $\\frac{\\partial L}{\\partial x} = \\frac{\\partial L}{\\partial y} \\odot \\mathbf{1}[x > 0]$ |
| Softmax + Cross-Entropy | $p = \\text{softmax}(z)$ | $\\frac{\\partial L}{\\partial z} = p - y_{\\text{one-hot}}$ (cleanly cancels exponentials!) |

### Three habits that carry the chapter

1. **Always check gradient shapes.** The gradient $\\frac{\\partial L}{\\partial W}$ **must** have the exact same shape as $W$ — this rule alone lets you reconstruct matrix-calculus transposes without memorizing them.
2. **Think in Vector-Jacobian Products (VJPs).** Autograd never materializes giant $N \\times N$ Jacobians; it multiplies the incoming upstream gradient vector directly against each layer's local rule.
3. **Finite-difference check custom gradients.** Compare your analytic backward pass against $\\frac{L(w+\\epsilon) - L(w-\\epsilon)}{2\\epsilon}$ in \`float64\` with $\\epsilon = 10^{-6}$ before trusting any custom op.`,
    concepts: [
      {
        title: "Reverse-mode autograd vs forward-mode differentiation",
        body: `A neural network maps $d \\approx 10^9$ parameters to **1 scalar loss** $L \\in \\mathbb{R}$. Forward-mode differentiation computes one column of the Jacobian per pass — requiring $\\!10^9$ passes! Reverse-mode autodiff (backpropagation) starts at the single scalar $L$ and propagates upstream sensitivities $\\bar{y} = \\frac{\\partial L}{\\partial y}$ backward through the graph, computing **all $\\!10^9$ gradients in ~2× the cost of one forward pass**.

The price you pay is **activation memory**: to compute $\\frac{\\partial L}{\\partial W} = \\bar{y} x^\\top$ during the backward pass, PyTorch must cache the forward activations $x$ of every layer (which is why activation checkpointing trades extra compute to reclaim VRAM).

\`\`\`widget
{"kind":"backprop","preset":"chain"}
\`\`\`

**Predict → Test → Explain.** Slide $w$ to $+2.4$ and watch $\\sigma'(z)$ drop close to zero even though $x = 2.0$. That saturation is why sigmoid hidden layers stall deep networks.

> **Common traps.** Calling \`.item()\` or converting tensors to NumPy inside the forward pass silently breaks the autograd tape, yielding \`None\` or zero gradients without raising an exception.`,
      },
      {
        title: "Why Softmax + Cross-Entropy has the cleanest gradient in ML",
        body: `Individually, softmax has a messy Jacobian and $-\\log p_y$ blows up near $p_y = 0$. Together, the exponentials cancel miraculously:
$$\\frac{\\partial}{\\partial z_j}\\left(-\\log \\frac{e^{z_y}}{\\sum_k e^{z_k}}\\right) = p_j - \\mathbf{1}[j = y]$$

If the model predicts $p_y = 0.01$ on the true class, the gradient is $-0.99$ — a strong, clean push upward without saturating. Always use fused \`F.cross_entropy(logits, targets)\` (which uses the log-sum-exp trick $z - \\max(z)$) instead of calling \`torch.log(torch.softmax(z))\`, which overflows to \`NaN\` on large logits.`,
      },
      {
        title: "Curvature, Hessians, and why gradients alone can mislead",
        body: `First-order gradients tell you which way is downhill right now, not how sharply the valley curves. The second-derivative matrix (Hessian $H_{ij} = \\frac{\\partial^2 L}{\\partial w_i \\partial w_j}$) measures curvature: large eigenvalues mean steep narrow canyon walls where big learning rates bounce wildly; tiny eigenvalues mean flat plateaus where training crawls.

Modern optimizers like Adam approximate the diagonal of this curvature using running squared gradients so steep directions take smaller steps and flat directions take larger steps.`,
      },
    ],
    worked: [
      {
        title: "Deriving the exact Linear layer backward pass by shape matching",
        body: `**Setup.** $Y = X W^\\top + b$ where $X$ is $(B, d_{\\text{in}})$, $W$ is $(d_{\\text{out}}, d_{\\text{in}})$, and upstream gradient $G = \\frac{\\partial L}{\\partial Y}$ is $(B, d_{\\text{out}})$.

**Step 1 ($\\partial L / \\partial W$).** Must have shape $(d_{\\text{out}}, d_{\\text{in}})$. Only one product of $G$ and $X$ yields that shape: $G^\\top X$ has shape $(d_{\\text{out}}, B)(B, d_{\\text{in}}) = (d_{\\text{out}}, d_{\\text{in}})$.

**Step 2 ($\\partial L / \\partial X$).** Must have shape $(B, d_{\\text{in}})$. $G W$ has shape $(B, d_{\\text{out}})(d_{\\text{out}}, d_{\\text{in}}) = (B, d_{\\text{in}})$.

**Step 3 ($\\partial L / \\partial b$).** Sum $G$ across the batch axis: \`G.sum(axis=0)\` of shape $(d_{\\text{out}},)$.`,
      },
      {
        title: "Catching a buggy custom activation with numerical gradient checking",
        body: `**Scenario.** You implement Swish $y = x \\cdot \\sigma(x)$ and mistakenly write backward as \`grad_out * sigmoid(x)\` (forgetting the product-rule term $x \\cdot \\sigma'(x)$).

**Check.** Central finite difference $\\frac{f(x+\\epsilon)-f(x-\\epsilon)}{2\\epsilon}$ at $x = 1.0$ gives 0.9277, while your buggy formula gives 0.7311 (error $\\!0.1966 \\gg 10^{-6}$). Adding the missing term $x \\sigma(x)(1-\\sigma(x))$ drops the error to $< 10^{-10}$.`,
      },
    ],
    exam: [
      {
        question: "Why does reverse-mode autodiff dominate deep learning over forward-mode autodiff?",
        answer: "Deep learning optimizes a scalar loss ($m = 1$) with respect to millions or billions of parameters ($n \\gg 1$). Reverse-mode cost scales with $O(m) = O(1)$ passes regardless of $n$, whereas forward-mode scales with $O(n)$ passes.",
      },
      {
        question: "Why should you always pass raw logits to `cross_entropy` instead of computing `log(softmax(logits))` manually?",
        answer: "If any logit exceeds ~88 in float32 (or ~11 in float16), `exp(logit)` overflows to `inf`, producing `inf / inf = NaN`. Fused `cross_entropy` subtracts `max(logits)` before exponentiating (log-sum-exp stability) and directly computes the clean `p - y` gradient.",
      },
      {
        question: "What causes activation memory during training to be much larger than parameter memory for long-context Transformers?",
        answer: "Reverse-mode autodiff must retain intermediate forward activations at every layer to compute weight gradients during the backward pass. Those tensors scale linearly with batch size and sequence length (and quadratically for naive attention matrices).",
      },
    ],
    cheat: [
      "Gradient $\\nabla_w L$ always has the exact same shape as $w$.",
      "Reverse-mode autograd computes all $N$ parameter gradients in 1 backward pass (at the cost of caching activations).",
      "Softmax + Cross-Entropy gradient simplifies cleanly to $p - y_{\\text{one-hot}}$.",
      "Use fused log-sum-exp ops (`F.cross_entropy`); never `log(softmax(z))`.",
      "Always verify custom backward passes with central finite differences in `float64`.",
      "Zero gradients (`optimizer.zero_grad()`) every step — PyTorch accumulates `.grad` by default.",
    ],
    recap: `Calculus in ML is reverse-mode chain rule over matrix shapes: understand VJPs, the clean softmax-CE cancellation, and finite-difference checking, and autograd becomes completely transparent.`,
    code: {
      title: "Central finite-difference gradient check in NumPy",
      language: "python",
      code: `import numpy as np

def swish(x):
    s = 1.0 / (1.0 + np.exp(-x))
    return x * s

def swish_grad(x):
    s = 1.0 / (1.0 + np.exp(-x))
    return s + x * s * (1.0 - s)

x = np.array([-1.5, 0.0, 1.0, 2.3], dtype=np.float64)
eps = 1e-6
num_grad = (swish(x + eps) - swish(x - eps)) / (2 * eps)
ana_grad = swish_grad(x)
print("Max absolute error:", np.max(np.abs(num_grad - ana_grad)))`,
      explanation: "Verifies an analytic activation derivative against central finite differences in float64; any bug shows up immediately as >1e-6 discrepancy.",
    },
    diagram: {
      title: "For Calculus And Gradients — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  X["Inputs x, Weights W"] -->|Forward Pass + Cache Activations| L["Scalar Loss L"]
  L -->|Upstream Grad = 1.0| VJP["Chain Rule VJPs (Backward)"]
  VJP --> dW["Parameter Gradients dL/dW"]`,
    },
  },

  "ai-ml-math-and-statistics-for-ml-optimization": {
    intro: `Training a model is an optimization problem: find parameters $\\theta$ that minimize loss on unseen data using only noisy mini-batch gradients. A great model architecture with a bad learning-rate schedule or broken optimizer will diverge or stall at garbage accuracy.

| Optimizer concept | What problem it solves | Practical lever |
|---|---|---|
| Learning rate $\\eta$ & warmup | Prevents early gradient explosions | Linear warmup + cosine decay |
| Momentum / Heavy ball | Smooths noisy mini-batch zig-zag | $\\beta_1 = 0.9$ exponential moving average |
| AdamW (adaptive + decoupled WD) | Scales steps per parameter curvature | Standard default for Transformers & vision |`,
    prereq: `Gradients and curvature from the previous chapter are your direct prerequisites.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Gradient direction | Know $-\\nabla L$ points downhill locally | Stepping along $+\\nabla L$ maximizes loss |
| Convexity | Distinguish single-bowl convex loss from non-convex neural nets | Linear/logistic regression are convex; deep nets have many local basins |
| Exponential moving average | Read $m_t = \\beta m_{t-1} + (1-\\beta) g_t$ | Weighted memory of recent steps ($\\beta=0.9$ averages ~10 steps) |`,
    foundations: `### Optimizer Update Equations

| Method | Core update | Best used for |
|---|---|---|
| SGD + Momentum | $v_t = \\beta v_{t-1} + g_t; \\; \\theta \\leftarrow \\theta - \\eta v_t$ | CNNs, vision backbones where flat minima generalize best |
| Adam | $\\theta \\leftarrow \\theta - \\eta \\frac{\\hat{m}_t}{\\sqrt{\\hat{v}_t} + \\epsilon}$ | Transformers, sparse gradients, rapid prototyping |
| AdamW | Decouples weight decay: $\\theta \\leftarrow (1 - \\eta \\lambda)\\theta - \\eta \\frac{\\hat{m}_t}{\\sqrt{\\hat{v}_t}+\\epsilon}$ | Universal modern LLM & ViT default |

### Three habits that carry the chapter

1. **Always sweep learning rate on a log scale first** ($10^{-5}, 3\\times 10^{-5}, 10^{-4}, 3\\times 10^{-4}, 10^{-3}$) before tuning anything else — LR matters more than almost any other hyperparameter.
2. **Clip gradient norms** (\`max_norm = 1.0\`) in sequence models and LLMs to survive rare bad mini-batches without NaN collapse.
3. **Never apply weight decay to LayerNorm/RMSNorm scales or biases** — shrinking normalization gains distorts signal scale without regularizing capacity.`,
    concepts: [
      {
        title: "Step size vs curvature: why learning rates diverge above 2/L",
        body: `On a quadratic bowl $f(w) = \\frac{L}{2} w^2$ with curvature $L$, gradient descent updates $w_{t+1} = (1 - \\eta L) w_t$.
- If $\\eta < 1/L$: monotonic convergence.
- If $\\!1/L < \\eta < 2/L$: oscillates back and forth across the valley while shrinking.
- If $\\eta \\ge 2/L$: $|1 - \\eta L| \\ge 1$ — **the loss explodes to infinity**.

\`\`\`widget
{"kind":"probopt","preset":"opt"}
\`\`\`

**Predict → Test → Explain.** Drag $\\eta$ above 0.50 on $L = 2w^2$ (curvature $= 4$, ceiling $\\!2/4 = 0.50$) and watch the weights explode. Then set $\\eta = 0.25$ and watch it hit the exact minimum in one step!

> **Common traps.** Scaling batch size up by $\\!4\\times$ without adjusting learning rate or warmup steps either under-trains or destabilizes early training.`,
      },
      {
        title: "Why AdamW beat classic Adam (decoupled weight decay)",
        body: `In classic Adam, adding $L_2$ penalty $\\frac{\\lambda}{2}\\|\\theta\\|_2^2$ puts $\\lambda \\theta$ inside the gradient $g_t$. Adam then divides $g_t$ by $\\sqrt{\\hat{v}_t}$, accidentally giving weights with large historical gradients **less** regularization!

**AdamW** removes $\\lambda \\theta$ from $g_t$ and shrinks weights directly ($\\theta \\leftarrow (1 - \\eta \\lambda)\\theta$) at every step. That tiny decoupling restores true uniform weight decay and consistently improves Transformer and vision generalization.`,
      },
      {
        title: "Warmup, cosine decay, and gradient accumulation",
        body: `At initialization, weights are random and Adam's second-moment estimate $v_t$ has high variance. Starting at full learning rate can throw parameters into a dead region on step 1. **Linear warmup** (first 1–5% of steps) lets $v_t$ stabilize before full speed; **cosine annealing** then smoothly cools $\\eta$ down to $\\!0.1\\eta_{\\max}$ so the optimizer settles deep into a wide, flat basin.

When your GPU can only fit micro-batch 4 but you want effective batch 64, **gradient accumulation** sums gradients over 16 micro-batches (dividing each loss by 16) before calling \`optimizer.step()\`.`,
      },
    ],
    worked: [
      {
        title: "Diagnosing a training loss spike at step 4,200 of LLM pretraining",
        body: `**Symptom.** Loss drops smoothly from $4.2 \\to 2.1$, then spikes to 9.8 and turns \`NaN\`.

**Diagnosis.** Inspect logged \`grad_norm\` right before the spike: a corrupted/repetitive document caused a $\\!100\\times$ gradient norm jump, blowing up Adam's state and FP16 weights.

**Fix.** Enable \`clip_grad_norm_(params, 1.0)\`, switch from FP16 to BF16 (wider exponent range prevents overflow), and skip/rewind past poisoned data batches.`,
      },
      {
        title: "Computing exact memory cost of AdamW on a 1B-parameter model",
        body: `**Math.** In mixed-precision training: FP32 master weights ($\\!4\\text{B}$) + BF16 weights ($\\!2\\text{B}$) + BF16 grads ($\\!2\\text{B}$) + AdamW FP32 $m_t$ and $v_t$ ($\\!8\\text{B}$) = **16 bytes per parameter** $\\implies 16\\text{ GB}$ just for model and optimizer states before activations! Understanding this 16-byte multiplier immediately explains why ZeRO/FSDP and LoRA exist.`,
      },
      {
        title: 'Hand-tracing Gradient Descent oscillation on an ill-conditioned quadratic bowl',
        body: `**Loss:** $f(w_1, w_2) = \\frac{1}{2}(w_1^2 + 100 w_2^2)$ (condition number $\\kappa = 100/1 = 100$). Start at $(10, 1)$, step size $\\eta = 0.019$.
- Gradient: $\\nabla f = (w_1, 100 w_2)$.
- **Step 1:** $w_1 \\leftarrow 10 - 0.19 = 9.81$ (crawls by 1.9%!), while $w_2 \\leftarrow 1 - 1.90 = \\mathbf{-0.90}$ (wildly overshoots across the valley!).
- Notice the stability ceiling $\\eta < 2 / L = 2 / 100 = 0.02$ forces tiny progress along $w_1$. **Momentum ($\\beta = 0.9$)** cancels the oscillating $w_2$ updates while accelerating steadily along $w_1$ — converging **10× faster**!`,
      },
    ],
    exam: [
      {
        question: "What is the concrete difference between $L_2$ regularization in Adam and decoupled weight decay in AdamW?",
        answer: "In Adam with $L_2$, $\\lambda \\theta$ is added to the gradient and gets rescaled by $\\!1/\\sqrt{\\hat{v}_t}$, making regularization non-uniform across weights. AdamW applies weight decay directly to $\\theta$ outside the adaptive denominator, giving clean, predictable shrinkage.",
      },
      {
        question: "Why does linear learning-rate warmup prevent early divergence in Transformers?",
        answer: "At step 0, Adam's adaptive variance estimate $v_t$ is noisy and attention logits can saturate easily. Warming up $\\eta$ from 0 over the first few hundred steps lets $v_t$ stabilize and keeps early updates inside the stable curvature basin.",
      },
      {
        question: "In gradient accumulation over $K = 8$ micro-batches, what happens if you forget to divide each micro-batch loss by $K$?",
        answer: "The accumulated gradient is $\\!8\\times$ larger than the true batch gradient, effectively multiplying the learning rate by $\\!8\\times$ (for SGD) and distorting gradient clipping thresholds.",
      },
      {
        question: 'Why does standard gradient descent converge in $O(\\kappa \\log(1/\\epsilon))$ steps on a $\\mu$-strongly convex, $L$-smooth function, and what happens as the condition number $\\kappa = L/\\mu$ grows?',
        answer: 'The maximum stable learning rate is capped by the steepest curvature ($\\eta \\le 2/L$), while progress along the flattest direction scales with $\\eta \\mu \\le 2\\mu/L = 2/\\kappa$. As $\\kappa$ grows (stretched ravine), each step shrinks error by at most $(1 - 1/\\kappa)$, making vanilla GD crawl — which is why feature standardization, momentum, and adaptive preconditioners (AdamW) are essential.',
      },
    ],
    cheat: [
      "GD diverges when $\\eta \\ge 2/L_{\\max}$ (largest Hessian eigenvalue).",
      "Always use **AdamW** over classic Adam; exclude biases & LayerNorm/RMSNorm from weight decay.",
      "Standard schedule: 1–5% linear warmup + cosine decay to 10% of peak LR.",
      "AdamW mixed-precision training consumes ~16 bytes per trainable parameter before activations.",
      "Log `grad_norm` every step and clip at 1.0 to prevent sudden NaN spikes.",
      "Divide loss by `accum_steps` before `.backward()` when accumulating gradients.",
    ],
    recap: `Optimization is navigating high-dimensional curvature under mini-batch noise: match learning rate to curvature, use warmup + cosine decay + AdamW, clip gradient norms, and budget the 16-byte/param state cost.`,
    code: {
      title: "Production PyTorch training step with AdamW, grad clipping & accumulation",
      language: "python",
      code: `import torch

def train_step(model, micro_batches, optimizer, accum_steps=4, max_norm=1.0):
    optimizer.zero_grad(set_to_none=True)
    total_loss = 0.0
    for x, y in micro_batches:
        with torch.autocast(device_type="cuda", dtype=torch.bfloat16):
            loss = torch.nn.functional.cross_entropy(model(x), y) / accum_steps
        loss.backward()
        total_loss += loss.item()
    grad_norm = torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm)
    optimizer.step()
    return total_loss, float(grad_norm)`,
      explanation: "Demonstrates BF16 autocast, properly scaled gradient accumulation, gradient norm clipping, and `set_to_none=True` for lower memory overhead.",
    },
    diagram: {
      title: "And Statistics For Optimization — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Batch["Mini-Batch x, y"] --> Fwd["Forward + Loss / K"]
  Fwd --> Bwd["Backward Accumulate Grads"]
  Bwd --> Clip["Clip Grad Norm <= 1.0"]
  Clip --> AdamW["AdamW Step (m_t, v_t + Decoupled WD)"]`,
    },
  },

  "ai-ml-math-and-statistics-for-ml-information-theory": {
    intro: `Information theory asks a deceptively simple question: how many bits of surprise does an event carry? That single idea — invented by Claude Shannon for telephone wires — is the exact mathematical engine behind **cross-entropy loss, LLM perplexity, KL regularization in RLHF, decision-tree information gain, and variational autoencoders**.

| Quantity | Formula | Plain-English meaning |
|---|---|---|
| Entropy $H(P)$ | $-\\sum_x P(x)\\log P(x)$ | Irreducible uncertainty (minimum average bits to encode $P$) |
| Cross-Entropy $H(P, Q)$ | $-\\sum_x P(x)\\log Q(x)$ | Average bits spent encoding true data $P$ using model $Q$ |
| KL Divergence $D_{\\text{KL}}(P \\Vert  Q)$ | $H(P, Q) - H(P)$ | Extra wasted bits because your model $Q$ differs from truth $P$ |`,
    prereq: `Basic probability and logarithms are all you need.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| $\\log_2$ vs $\\ln$ | Know $\\log_2(8) = 3$ bits; $\\text{bits} = \\text{nats} / \\ln 2$ | $\\ln 2 \\approx 0.693$; PyTorch uses natural log (nats) |
| Probability simplex | Know $\\sum_i p_i = 1, \\; p_i \\ge 0$ | Softmax always outputs a valid distribution |`,
    foundations: `### The Fundamental Identity

$$H(P, Q) = H(P) + D_{\\text{KL}}(P \\| Q)$$

Since the true data entropy $H(P)$ does not depend on your model parameters $\\theta$, **minimizing cross-entropy loss $H(P, Q_\\theta)$ is mathematically identical to minimizing KL divergence $D_{\\text{KL}}(P \\| Q_\\theta)$**!

### Three habits that carry the chapter

1. **Remember KL is asymmetric.** Forward KL $D_{\\text{KL}}(P \\| Q)$ forces $Q$ to cover every mode of $P$ (**mode-covering**); reverse KL $D_{\\text{KL}}(Q \\| P)$ lets $Q$ lock onto a single high-probability mode (**mode-seeking**, used in RLHF).
2. **Compare LLMs across tokenizers in bits-per-byte (BPB), not raw perplexity.** Perplexity $\\exp(\\text{CE})$ depends on token length; BPB normalizes by raw UTF-8 bytes.
3. **Never confuse low entropy with high accuracy.** A broken model predicting 99.9% on the wrong class has near-zero entropy and catastrophic cross-entropy.`,
    concepts: [
      {
        title: "Surprisal, cross-entropy, and perplexity",
        body: `An event of probability $p$ carries surprisal $-\\log_2 p$ bits: a fair coin ($p = 0.5$) carries 1 bit; a 1-in-16 event carries 4 bits; a guaranteed event ($p = 1$) carries 0 bits.

For language models, **perplexity** is $\\text{PPL} = \\exp\\left(\\frac{1}{T}\\sum_{t=1}^T -\\ln Q(w_t \\mid w_{<t})\\right)$. Intuitively, a perplexity of 12 means the model is as uncertain at each token as rolling a fair 12-sided die.

\`\`\`widget
{"kind":"probopt","preset":"info"}
\`\`\`

**Predict → Test → Explain.** Drag the probability $p(y)$ assigned to the true token down toward 0.02. Notice how cross-entropy shoots upward nonlinearly — penalizing confident mistakes fiercely.

> **Common traps.** Reporting perplexity from two models with different vocabularies (e.g., 32K vs 128K BPE) as if lower PPL automatically wins. Always normalize by bytes (\`bits_per_byte\`).`,
      },
      {
        title: "Forward KL vs Reverse KL (why RLHF and distillation behave differently)",
        body: `Because $D_{\\text{KL}}(P \\| Q) = \\sum_x P(x)\\log\\frac{P(x)}{Q(x)}$ weights errors by $P(x)$, putting $Q(x) \\approx 0$ anywhere $P(x) > 0$ causes an infinite penalty. Thus **forward KL** (standard supervised training) spreads $Q$ broadly over all modes of $P$.

Conversely, **reverse KL** $D_{\\text{KL}}(Q \\| P) = \\sum_x Q(x)\\log\\frac{Q(x)}{P(x)}$ penalizes $Q$ wherever $P(x) \\approx 0$, forcing $Q$ to stay strictly inside a safe, high-probability mode of $P$ — which is why RLHF uses a reverse-KL penalty $\\beta D_{\\text{KL}}(\\pi_\\theta \\| \\pi_{\\text{ref}})$ to stop a tuned LLM from drifting into gibberish.`,
      },
      {
        title: "Mutual information and decision-tree information gain",
        body: `**Mutual Information** $I(X; Y) = H(Y) - H(Y \\mid X) = D_{\\text{KL}}(P(X,Y) \\| P(X)P(Y))$ measures how many bits knowing feature $X$ removes from our uncertainty about label $Y$. It equals 0 if and only if $X$ and $Y$ are completely independent — capturing nonlinear relationships that linear Pearson correlation misses completely.`,
      },
    ],
    worked: [
      {
        title: "Converting cross-entropy loss to bits-per-byte across two tokenizers",
        body: `**Problem.** On a 1,000-byte document, Model A uses 250 tokens with mean NLL 2.0 nats/token ($\\text{PPL} = 7.39$). Model B uses 500 tokens with mean NLL 1.2 nats/token ($\\text{PPL} = 3.32$). Which actually compresses the text better?

**Math.**
- Model A total bits $= (250 \\times 2.0) / \\ln 2 = 721.3$ bits $\\implies \\mathbf{0.721\\text{ BPB}}$.
- Model B total bits $= (500 \\times 1.2) / \\ln 2 = 865.6$ bits $\\implies \\mathbf{0.866\\text{ BPB}}$.

Model A is strictly better despite having more than double the raw perplexity!`,
      },
      {
        title: 'Proving that minimizing Cross-Entropy $H(p, q)$ is mathematically identical to minimizing $D_{	ext{KL}}(p \\| q)$',
        body: `**Exact identity:**
$$H(p, q) = -\\sum_x p(x) \\log q(x) = -\\sum_x p(x)\\log p(x) + \\sum_x p(x)\\log\\frac{p(x)}{q(x)} = H(p) + D_{\\text{KL}}(p \\,\\|\\, q)$$
Because the true data entropy $H(p)$ does **not** depend on model parameters $\\theta$, taking $\\nabla_\\theta H(p, q_\\theta) = \\nabla_\\theta D_{\\text{KL}}(p \\,\\|\\, q_\\theta)$ identically! Moreover, by Gibbs' inequality $D_{\\text{KL}}(p \\| q) \\ge 0$, so $H(p, q) \\ge H(p)$ with equality iff $q = p$ everywhere.`,
      },
    ],
    exam: [
      {
        question: "Why is minimizing cross-entropy loss equivalent to minimizing KL divergence from the data distribution?",
        answer: "Because $H(P, Q) = H(P) + D_{\\text{KL}}(P \\| Q)$ and the data entropy $H(P)$ is a constant with respect to model parameters $\\theta$. Thus $\\nabla_\\theta H(P, Q_\\theta) = \\nabla_\\theta D_{\\text{KL}}(P \\| Q_\\theta)$.",
      },
      {
        question: "What is the practical difference between forward KL and reverse KL when fitting a unimodal Gaussian to a bimodal distribution?",
        answer: "Forward KL $D_{\\text{KL}}(P \\| Q)$ is mode-covering and stretches $Q$ across both peaks (putting mass in the empty valley between them). Reverse KL $D_{\\text{KL}}(Q \\| P)$ is mode-seeking and locks tightly onto one peak to avoid putting mass where $P \\approx 0$.",
      },
      {
        question: 'Explain the asymmetry between Forward KL $D_{\\text{KL}}(p \\| q)$ (mode-covering) and Reverse KL $D_{\\text{KL}}(q \\| p)$ (mode-seeking) when approximating a bimodal distribution $p$ with a unimodal Gaussian $q$.',
        answer: '**Forward KL** ($\\mathbb{E}_p[\\log(p/q)]$) pays an infinite penalty anywhere $p(x) > 0$ and $q(x) \\to 0$, forcing $q$ to stretch wide across BOTH modes (covering the empty valley between them — why MLE/VAE samples can look blurry). **Reverse KL** ($\\mathbb{E}_q[\\log(q/p)]$) pays an infinite penalty where $q(x) > 0$ and $p(x) \\to 0$, forcing $q$ to lock tightly onto a single sharp mode (mode-seeking — used in variational inference and RLHF).',
      },
    ],
    cheat: [
      "Entropy $H(P) = -\\sum P \\log P$; Cross-Entropy $H(P, Q) = H(P) + D_{\\text{KL}}(P \\| Q)$.",
      "Perplexity $= \\exp(\\text{mean NLL})$ — valid only within the same tokenizer.",
      "Compare different tokenizers via Bits Per Byte: $(\\text{total NLL} / \\ln 2) / \\text{bytes}$.",
      "Forward KL = mode-covering (MLE); Reverse KL = mode-seeking (RLHF / VI).",
      "Mutual Information $I(X; Y) = 0 \\iff X \\perp Y$ (catches nonlinear dependence).",

      'Trap to avoid — Reporting perplexity from two models with different vocabularies (e.g., 32K vs 128K BPE) as if lower PPL automatically wins.',
    ],
    recap: `Information theory unifies loss design, compression, and alignment: cross-entropy measures excess coding cost, KL direction controls mode-covering vs mode-seeking behavior, and bits-per-byte keeps model comparisons honest.`,
    code: {
      title: "Stable Cross-Entropy, KL Divergence & Bits-Per-Byte",
      language: "python",
      code: `import numpy as np

def kl_divergence(p, q, eps=1e-12):
    p = np.clip(p, eps, 1.0)
    q = np.clip(q, eps, 1.0)
    return float(np.sum(p * np.log(p / q)))

p = np.array([0.7, 0.2, 0.1])
q = np.array([0.4, 0.4, 0.2])
print(f"KL(p || q) = {kl_divergence(p, q):.4f} nats")
print(f"KL(q || p) = {kl_divergence(q, p):.4f} nats (asymmetric!)")`,
      explanation: "Demonstrates KL asymmetry directly with epsilon clipping to prevent log(0) NaNs.",
    },
    diagram: {
      title: "Statistics For Information Theory — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  P["True Distribution P"] --> CE["Cross-Entropy H(P, Q)"]
  Q["Model Distribution Q"] --> CE
  CE --> Split["= Data Entropy H(P) + KL(P || Q)"]`,
    },
  },

  "ai-ml-math-and-statistics-for-ml-numerical-methods-for-ml-precision-conditioning-and-stability": {
    intro: `Real math lives in $\\mathbb{R}$; real AI runs in finite-bit IEEE-754 floating point (\`FP32\`, \`BF16\`, \`FP16\`, \`FP8\`). A formula that is algebraically exact on paper can silently overflow to \`inf\`, underflow to \`0.0\`, or lose 7 digits of accuracy on a GPU. Understanding numerical stability is what separates fragile research scripts from 10,000-GPU training runs that never hit \`NaN\`.

| Precision format | Sign / Exp / Mantissa | Max value | Typical ML role |
|---|---|---|---|
| \`FP32\` | 1 / 8 / 23 | $3.4 \\times 10^{38}$ | Master weights, optimizer states, reductions |
| \`BF16\` | 1 / 8 / 10 | $3.4 \\times 10^{38}$ | Modern LLM/ViT training (same range as FP32!) |
| \`FP16\` | 1 / 5 / 10 | $\\!65{,}504$ | Fast inference; training needs dynamic loss scaling |
| \`FP8 (E4M3)\` | 1 / 4 / 3 | 448 | H100/B200 GEMMs with per-tensor scaling |`,
    prereq: `Linear algebra singular values and exponentials are your main inputs.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Scientific notation | Read $1.5 \\times 10^{-4}$ as mantissa $\\times$ base$^{\\text{exp}}$ | Exponent controls range; mantissa controls precision |
| Condition number | Recall $\\kappa(A) = \\sigma_{\\max}/\\sigma_{\\min}$ | Large $\\kappa$ amplifies rounding error |`,
    foundations: `### Three Numerical Rules Every ML Engineer Lives By

1. **Always use the Log-Sum-Exp trick:** compute $\\log \\sum_i e^{z_i} = m + \\log \\sum_i e^{z_i - m}$ where $m = \\max_i z_i$ so no exponential ever exceeds $e^0 = 1$.
2. **Accumulate reductions in FP32:** summing 4,096 BF16 numbers in BF16 loses tiny updates to rounding (**swamping**); LayerNorm, Softmax, and loss averages must upcast to FP32.
3. **Prefer BF16 over FP16 for training:** BF16 keeps FP32's 8-bit exponent, eliminating gradient underflow/overflow without fragile loss-scaling hacks.`,
    concepts: [
      {
        title: "Conditioning κ(A) and why unnormalized inputs wreck gradients",
        body: `When one feature has scale $\\!10^4$ and another has scale $\\!10^{-2}$, the condition number $\\kappa(X)$ exceeds $\\!10^6$. In floating point, each factor of 10 in $\\kappa$ costs roughly 1 decimal digit of precision, and gradient descent zig-zags violently across the elongated valley.

\`\`\`widget
{"kind":"linearalg","preset":"conditioning"}
\`\`\`

**Predict → Test → Explain.** Slide $\\sigma_{\\min}$ down to 0.01 ($\\kappa = 1000$) and observe both FP16 risk and gradient convergence degrade simultaneously.

> **Common traps.** Computing variance via the textbook one-pass formula $\\mathbb{E}[X^2] - (\\mathbb{E}[X])^2$ suffers **catastrophic cancellation** when values are large with small spread (e.g., timestamps $\\!10^9 + \\epsilon$). Always use two-pass or Welford's online algorithm.`,
      },
      {
        title: "BF16 vs FP16: range beats precision in deep learning",
        body: `FP16 has only 5 exponent bits (max $\\!65{,}504$, min subnormal $\\sim 6\\times 10^{-8}$). Early gradients smaller than $\\!10^{-5}$ underflow to exact zero, halting training unless you multiply the loss by a dynamic **GradScaler** factor before \`.backward()\` and unscale before \`.step()\`.

BF16 sacrifices 3 mantissa bits to keep all **8 exponent bits** of FP32. Neural nets are surprisingly tolerant of ~3 decimal digits of mantissa noise, but hypersensitive to exponent overflow — making BF16 the gold standard for modern training.`,
      },
      {
        title: "Catastrophic cancellation and safe epsilon placement",
        body: `Subtracting two nearly equal floats wipes out leading significant digits. Classic fixes:
- Use \`log1p(x)\` instead of \`log(1 + x)\` for tiny $x$.
- Use \`expm1(x)\` instead of \`exp(x) - 1\`.
- In \`sqrt(var + eps)\` inside LayerNorm/RMSNorm, keep \`eps\` ($\\!10^{-5}$ or $\\!10^{-6}$) **inside** the square root so $\\frac{d}{dx}\\sqrt{x} = \\frac{1}{2\\sqrt{x}}$ never divides by zero at $x = 0$.`,
      },
    ],
    worked: [
      {
        title: "Fixing a NaN softmax in a custom attention kernel",
        body: `**Bug.** \`scores = Q @ K.T / math.sqrt(d); weights = torch.exp(scores) / torch.exp(scores).sum(-1, keepdim=True)\` produces \`NaN\` whenever a logit hits \`90.0\` in FP32 (or \`12.0\` in FP16).

**Fix.** Subtract \`scores.max(dim=-1, keepdim=True).values\` before \`torch.exp\`, and perform the softmax accumulation in \`torch.float32\` before casting back to \`bf16\`.`,
      },
      {
        title: 'Hand-tracing the Log-Sum-Exp trick to prevent `exp(1000) -> Inf -> NaN` in Softmax',
        body: `**Logits:** $z = [1000.0, 1001.0, 999.0]$.
- **Naive Softmax:** \`np.exp(1000.0)\` overflows float64 (\`> 1.8e308\`) $\\to$ \`inf / inf = NaN\`!
- **Stabilized Softmax:** Subtract $m = \\max(z) = 1001.0$: $\\tilde{z} = [-1.0, 0.0, -2.0]$.
- $\\exp(\\tilde{z}) = [0.368, 1.000, 0.135]$, sum $= 1.503 \\implies p = \\mathbf{[0.245, 0.665, 0.090]}$.
Because $\\frac{e^{z_i - m}}{\\sum_j e^{z_j - m}} = \\frac{e^{-m} e^{z_i}}{e^{-m} \\sum_j e^{z_j}} = \\frac{e^{z_i}}{\\sum_j e^{z_j}}$, subtracting $\\max(z)$ is **mathematically exact** and strictly prevents overflow!`,
      },
    ],
    exam: [
      {
        question: "Why does BF16 rarely require dynamic loss scaling during training whereas FP16 almost always does?",
        answer: "BF16 preserves FP32's 8-bit exponent range ($\\!10^{-38}$ to $\\!10^{38}$), so small gradients do not underflow to zero. FP16's 5-bit exponent underflows below $\\sim 6 \\times 10^{-5}$, requiring a GradScaler to shift gradients into representable range.",
      },
      {
        question: "Why does the naive formula `mean(x**2) - mean(x)**2` fail numerically on large-offset data?",
        answer: "When `mean(x) = 1e8` and `std(x) = 1.0`, both `mean(x**2)` and `mean(x)**2` are near `1e16`, exceeding float64's 15-17 digits of precision; subtracting them yields catastrophic cancellation and can even produce negative variance.",
      },
      {
        question: 'Why does `torch.nn.CrossEntropyLoss` take raw unnormalized logits instead of post-softmax probabilities?',
        answer: 'Computing `log(softmax(z))` in two separate steps can underflow `softmax(z_i)` to `0.0` in float16/float32, making `log(0.0) = -inf` and producing `NaN` gradients! Fusing them via `log_softmax` (`z_i - max(z) - log(sum(exp(z - max(z))))`) stays strictly linear in $z_i$, avoiding underflow and delivering exact, stable gradients.',
      },
    ],
    cheat: [
      "BF16 = FP32 exponent range (8 bits) + smaller mantissa -> no GradScaler needed.",
      "Log-sum-exp trick: subtract `max(z)` before `exp(z)` to eliminate overflow.",
      "Always accumulate LayerNorm, Softmax, and loss reductions in FP32.",
      "Use Welford's algorithm or centered `mean((x - mean(x))**2)` for variance.",
      "Place `eps` inside `sqrt(var + eps)` to protect backward division by zero.",

      'Trap to avoid — Computing variance via the textbook one-pass formula $\\mathbb{E}[X^2] - (\\mathbb{E}[X])^2$ suffers **catastrophic cancellation** when values are large with small.',
    ],
    recap: `Numerical stability is the silent foundation of large-scale AI: respect float range vs precision, upcast reductions to FP32, stabilize exponentials with log-sum-exp, and monitor conditioning.`,
    code: {
      title: "Numerically stable Log-Sum-Exp & Softmax",
      language: "python",
      code: `import numpy as np

def stable_softmax(logits):
    shifted = logits - np.max(logits, axis=-1, keepdims=True)
    exps = np.exp(shifted)
    return exps / np.sum(exps, axis=-1, keepdims=True)

huge_logits = np.array([1000.0, 1001.0, 999.0])
print("Stable softmax:", np.round(stable_softmax(huge_logits), 4))`,
      explanation: "Subtracting the row maximum shifts the largest exponent to 0 so `np.exp` never overflows even when logits are 1000+.",
    },
    diagram: {
      title: "Precision Conditioning And Stability — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Logits["Raw Logits z"] --> Shift["Subtract m = max(z)"]
  Shift --> Upcast["Upcast to FP32 Exp + Sum"]
  Upcast --> Safe["Exact Softmax (Zero Inf/NaN)"]`,
    },
  },

  "ai-ml-math-and-statistics-for-ml-graph-theory-fundamentals-for-ml-and-networks": {
    intro: `Not all data lives in flat tables or 1D token sequences. Molecules, social networks, citation graphs, payment fraud rings, and knowledge graphs are **relational structures** where the connections carry as much signal as the node features themselves. Graph theory gives you the matrix language to turn networks into tensors.

| Graph object | Matrix representation | ML application |
|---|---|---|
| Adjacency $A$ | $A_{ij} = 1$ if edge $(i,j)$ exists | Message passing in GNNs |
| Degree $D$ | Diagonal $D_{ii} = \\sum_j A_{ij}$ | Normalizing high-degree hubs |
| Graph Laplacian $L = D - A$ | Measures smoothness across edges | Spectral clustering, diffusion, GCNs |`,
    prereq: `Matrix multiplication and eigenvalues from Linear Algebra are your main tools here.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Sparse matrices | Understand storing only non-zero edges \`(src, dst)\` | Dense $N \\times N$ fails at $N=10^6$ (needs 4 TB!) |
| Matrix powers $A^k$ | Know $(A^2)_{ij}$ counts 2-hop paths from $i$ to $j$ | Each multiply takes one more hop on the graph |`,
    foundations: `### Core Graph Operators

- **Normalized Adjacency:** $\\tilde{A} = D^{-1/2} (A + I) D^{-1/2}$ adds self-loops ($+I$) so a node retains its own features, and symmetrically scales by degree so celebrity/hub nodes don't blow up neighbor activations.
- **Quadratic Smoothness:** $x^\\top L x = \\sum_{(i,j)\\in E} (x_i - x_j)^2 \\ge 0$ — proving $L$ is always positive semidefinite and quantifying how smoothly a signal $x$ varies across connected nodes.
- **PageRank / Random Walk:** $r^{(t+1)} = (1 - \\alpha) P^\\top r^{(t)} + \\frac{\\alpha}{N} \\mathbf{1}$ finds stationary node importance even in graphs with dead ends.

### Three habits that carry the chapter

1. **Always store graphs in COO/CSR edge-index format** (\`edge_index\` of shape \`[2, E]\`), never dense $N \\times N$ matrices.
2. **Beware over-smoothing.** Stacking 10+ graph convolution layers averages every node across the entire connected component until all node embeddings look identical.
3. **Split graph edges by time or connected subgraphs**, never blindly leaking future links into training neighborhoods.`,
    concepts: [
      {
        title: "Message passing as sparse matrix multiplication",
        body: `Multiplying $A X$ replaces each node's feature vector with the sum of its immediate neighbors' vectors. Normalizing by degree $D^{-1} A X$ computes the **neighbor mean**. A single Graph Convolutional Network (GCN) layer is simply:
$$H^{(\\ell+1)} = \\sigma\\left(D^{-1/2}(A+I)D^{-1/2} H^{(\\ell)} W^{(\\ell)}\\right)$$

Because $k$ layers aggregate information from $k$-hop neighborhoods, 2–3 layers already reach huge fractions of small-world social or transaction networks.

\`\`\`widget
{"kind":"linearalg","preset":"svd"}
\`\`\`

**Predict → Test → Explain.** Think of graph spectral filtering as keeping the top smooth low-frequency eigenvectors of the Laplacian (just like low-rank SVD above) while damping high-frequency noise across edges.

> **Common traps.** Ignoring degree normalization on power-law graphs (where a few hubs have degree $\\!10{,}000$ and most nodes have degree 3) causes hub activations to explode by $\\!3{,}000\\times$.`,
      },
      {
        title: "Graph Laplacian, connected components, and spectral clustering",
        body: `The number of zero eigenvalues of $L = D - A$ equals the exact number of connected components in the graph. The second-smallest eigenvalue $\\lambda_2$ (the **Fiedler value**) measures algebraic connectivity, and its eigenvector partitions the graph into tightly connected communities with minimal edge cuts.`,
      },
      {
        title: "Shortest paths, centrality, and structural fraud features",
        body: `Even without deep GNNs, classical graph features — node degree, PageRank, local clustering coefficient (triangle density), and 2-hop shared-device counts — are among the highest-leverage signals in tabular XGBoost fraud and recommendation models.`,
      },
    ],
    worked: [
      {
        title: "Computing a 1-hop normalized neighbor aggregation by hand",
        body: `**Graph.** Triangle of 3 nodes where node 0 connects to 1 and 2, with features $x_0 = 2, x_1 = 4, x_2 = 6$.

**With self-loops** ($\\hat{A} = A + I$): every node has degree $\\hat{d}_i = 3$. Node 0's symmetric normalized update is $\\frac{1}{3}(2 + 4 + 6) = 4.0$, cleanly blending its own signal with its neighborhood without changing scale.`,
      },
      {
        title: 'Hand-computing the Graph Laplacian $L = D - A$ and proving $x^	op L x$ measures signal smoothness',
        body: `**Graph:** 3-node path $\\!0 - 1 - 2$. Adjacency $A$ has edges $(0,1), (1,2)$; degrees $D = \\text{diag}(1, 2, 1)$.
- For any node signal $x = (x_0, x_1, x_2)^\\top$, the quadratic form expands identically as:
$$x^\\top L x = \\sum_{(i, j) \\in E} (x_i - x_j)^2 = (x_0 - x_1)^2 + (x_1 - x_2)^2 \\ge 0$$
- **Constant signal** $x = [5, 5, 5]^\\top$: $x^\\top L x = 0$ (eigenvalue $\\lambda_1 = 0$, smoothest possible!).
- **Alternating signal** $x = [1, -1, 1]^\\top$: $x^\\top L x = 4 + 4 = 8$ (highest frequency!).
This proves $L$ is always **positive semi-definite** and its smallest non-zero eigenvector (the **Fiedler vector**) finds the optimal minimum-cut graph partition!`,
      },
    ],
    exam: [
      {
        question: "Why do we add self-loops ($A + I$) and degree normalization ($D^{-1/2} \\hat{A} D^{-1/2}$) in GCNs?",
        answer: "Self-loops ensure a node combines its own features with its neighbors instead of discarding them. Symmetric degree normalization prevents high-degree hub nodes from producing exploding feature norms during message passing.",
      },
      {
        question: "Why do 20-layer GCNs often perform worse than 2–3 layer GCNs on citation graphs?",
        answer: "Repeated neighbor averaging acts as a low-pass filter that causes over-smoothing: node representations converge toward a constant vector within each connected component, erasing class distinctions.",
      },
      {
        question: 'What does the number of zero eigenvalues of the Graph Laplacian $L = D - A$ tell you about the topology of an undirected graph $G$?',
        answer: 'The multiplicity of the eigenvalue $\\lambda = 0$ equals the **exact number of connected components** of $G$! On each connected component, a constant indicator vector $v_c$ satisfies $(L v_c)_i = d_i(1) - \\sum_{j \\sim i}(1) = 0$. Therefore, a graph is connected if and only if its second-smallest eigenvalue (the algebraic connectivity $\\lambda_2$) is strictly positive ($\\lambda_2 > 0$).',
      },
    ],
    cheat: [
      "Store large graphs as sparse edge lists `[2, E]`, never dense $N \\times N$ arrays.",
      "$(A^k)_{ij}$ counts length-$k$ walks between nodes $i$ and $j$.",
      "Symmetric normalized propagation: $\\tilde{A} = D^{-1/2}(A+I)D^{-1/2}$.",
      "Laplacian $L = D - A$ satisfies $x^\\top L x = \\sum_{(i,j)\\in E}(x_i - x_j)^2 \\ge 0$.",
      "Zero eigenvalues of $L$ count connected components; Fiedler vector cuts communities.",

      'Trap to avoid — Ignoring degree normalization on power-law graphs (where a few hubs have degree $\\!10{,}000$ and most nodes have degree 3) causes hub activations to explode by.',
    ],
    recap: `Graph theory bridges relational structure and linear algebra: sparse adjacency matrices power message passing, degree normalization tames hubs, and Laplacians reveal community structure.`,
    code: {
      title: "Sparse 1-hop normalized message passing in NumPy",
      language: "python",
      code: `import numpy as np

# 4-node graph adjacency + self-loops
A = np.array([[0,1,1,0],[1,0,1,0],[1,1,0,1],[0,0,1,0]], dtype=float)
A_hat = A + np.eye(4)
d_inv_sqrt = np.diag(1.0 / np.sqrt(A_hat.sum(axis=1)))
A_norm = d_inv_sqrt @ A_hat @ d_inv_sqrt

X = np.array([[1.0, 0.0], [0.0, 2.0], [1.0, 1.0], [3.0, 0.0]])
H = A_norm @ X
print("Aggregated node features:\\n", np.round(H, 3))`,
      explanation: "Implements symmetric degree-normalized message passing, the exact propagation operator inside Graph Convolutional Networks.",
    },
    diagram: {
      title: "Fundamentals For And Networks — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Nodes["Node Features X"] --> MP["Sparse Aggregate D^-1/2 (A+I) D^-1/2 X"]
  MP --> Lin["Linear Transform W + Activation"]
  Lin --> Out["Updated Node Embeddings H"]`,
    },
  },
};
