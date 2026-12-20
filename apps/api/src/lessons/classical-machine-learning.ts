import type { TopicLesson } from "../topicLessons.js";

/**
 * Classical Machine Learning — 11 authored chapters.
 * First-principles intuition, exact math, interactive labs, and production failure modes.
 */
export const classicalMachineLearning: Record<string, TopicLesson> = {
  "ai-ml-classical-machine-learning-ml-problem-framing": {
    intro: `Most ML projects fail in week 1 — not because the team picked the wrong algorithm, but because they trained a model to predict the wrong target, optimized an offline metric disconnected from business cost, or used ML where a 10-line SQL rule would win. **Problem framing** turns a fuzzy product wish ("reduce churn") into a concrete mathematical contract.

| Framing decision | Question you must answer | What breaks if you skip it |
|---|---|---|
| Task type | Classification, regression, ranking, or anomaly? | Optimizing RMSE when you actually need Top-10 ranking |
| Target & horizon | Exact label definition + observation window | Label leakage or 90-day feedback delay |
| Baseline & cost | What does a simple heuristic score? | Shipping a complex model worse than rules |`,
    prereq: `Basic probability and data splits.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Proxy vs true objective | Distinguish click-through rate from long-term user satisfaction | Optimizing raw clicks rewards clickbait |
| Asymmetric error cost | Know a missed fraud ($500) ≠ false decline ($15) | Always translate offline metrics to expected cost |`,
    foundations: `### The 5-Point ML Framing Checklist

1. **Decision first, prediction second:** What action does the prediction trigger, and who bears the cost of false positives vs false negatives?
2. **Define the exact prediction timestamp $t_0$:** Every feature must be strictly observable at $t_0$; the label is measured over $(t_0, t_0 + \\Delta]$.
3. **Ship a dumb baseline on Day 1:** Always measure a simple rule or Logistic Regression / LightGBM baseline before touching deep learning.

### Decision-Theoretic Formulation of Supervised Learning

Every supervised ML problem specifies three distinct objects — confusing them causes more failed projects than bad algorithms:
1. **Statistical loss $\\ell(\\hat{y}, y)$:** Differentiable surrogate minimized during training (e.g., binary cross-entropy or Huber loss).
2. **Offline evaluation metric:** Summarizes ranking or calibration on held-out data (e.g., PR-AUC, Brier score, NDCG@10).
3. **Business decision policy $\\pi(x) = \\arg\\min_a \\mathbb{E}_{y \\mid x}[C(a, y)]$:** Converts calibrated probabilities $\\hat{p}(y \\mid x)$ into actions using asymmetric real-world costs $C(a, y)$.

Never train a classifier with a hard-coded threshold baked into the loss if costs vary by customer, order size, or region: train a **calibrated probability estimator** first, then apply Bayes-optimal decision theory at serving time.`,
    concepts: [
      {
        title: "Translating business risk into decision thresholds",
        body: `Accuracy treats every mistake equally. In fraud, medicine, and spam, errors are wildly asymmetric. If a false negative costs $C_{\\text{FN}}$ and a false positive costs $C_{\\text{FP}}$, Bayes-optimal expected-cost theory gives the exact probability cutoff:
$$\\tau^* = \\frac{C_{\\text{FP}}}{C_{\\text{FP}} + C_{\\text{FN}}}$$

For $C_{\\text{FP}} = 15$ USD and $C_{\\text{FN}} = 500$ USD, you should flag transactions whenever $P(\\text{fraud}) > 15 / 515 \\approx 2.9\\%$ — nowhere near 50%!

\`\`\`widget
{"kind":"mlmetrics","preset":"cost"}
\`\`\`

**Predict → Test → Explain.** Slide the threshold $\\tau$ from 0.50 down toward 0.20 and watch expected dollar cost drop dramatically even as raw accuracy falls slightly.

> **Common traps.** Picking a model because it maximizes AUC without ever tuning or calibrating the operating threshold for real error costs.`,
      },
      {
        title: "When NOT to use Machine Learning",
        body: `Skip ML when deterministic rules achieve >98% precision cleanly, when you have fewer than ~500 labeled examples and zero pretrained transfer model, or when strict legal/audit exactness is required and no probabilistic error is tolerable.`,
      },
      {
        title: "Feedback loops and label delay",
        body: `If your fraud model blocks a transaction, you never learn whether that blocked transaction was actually legitimate (selective labels!). Reserve a small random holdout or human review slice so your training data stays unbiased.`,
      },
    ],
    worked: [
      {
        title: "Reframing 'predict churn' into an actionable intervention model",
        body: `**Naive.** Predict "will user cancel in the next 30 days?" and email discounts to everyone with $p > 0.5$. This wastes discounts on "sure things" who would cancel anyway or stay anyway.

**Principled.** Frame the prediction at day 14 of inactivity, exclude users already in cancellation flow (leakage!), and evaluate uplift / retention per intervention dollar.`,
      },
      {
        title: 'Framing a churn-retention campaign with uplift vs. raw churn probability',
        body: `**Trap.** A telecom team targets the top 10% highest churn-risk customers ($P(\\text{churn}) > 0.85$) with a 20% discount coupon. Revenue drops instead of rising!

**Diagnosis.** Customers fall into 4 causal quadrants: **Sure Things** (stay anyway), **Lost Causes** (leave even with a coupon), **Sleeping Dogs** (coupon reminds them to cancel!), and **Persuadables** (stay **only** if given the coupon). Raw churn probability targets Lost Causes who take the discount or leave anyway.

**Fix.** Reframe from predicting $P(Y \\mid X)$ to estimating **Conditional Average Treatment Effect (CATE / Uplift)**:
$$\\tau(x) = P(Y = 1 \\mid X = x, T = 1) - P(Y = 1 \\mid X = x, T = 0)$$
using a randomized holdout control group. Targeting top-$\\tau(x)$ Persuadables raises net retention ROI by 3.4×.`,
      },
    ],
    exam: [
      {
        question: "A spam filter has $C_{\\text{FP}} = 10$ (blocking a real client email) and $C_{\\text{FN}} = 1$ (one spam in inbox). What is the Bayes-optimal probability threshold $\\tau^*$?",
        answer: "$\\tau^* = \\frac{C_{\\text{FP}}}{C_{\\text{FP}} + C_{\\text{FN}}} = \\frac{10}{11} \\approx 0.909$. Only block emails when calibrated spam probability exceeds ~91%.",
      },
      {
        question: "Why does deploying a loan-approval model create a 'selective labels' bias for future retraining?",
        answer: "You only observe repayment outcomes for applicants the old model **approved**; rejected applicants have unobserved outcomes. Without exploration or reject inference, future models inherit the blind spots of v1.",
      },
      {
        question: 'Why should you always build a non-ML heuristic baseline (e.g., \'predict last week\'s value\' or \'top-50 popular items\') before training your first ML model?',
        answer: 'A simple baseline establishes the **irreducible floor**, immediately exposes target leakage or broken evaluation pipelines (if a complex GBDT cannot beat a 3-line heuristic, the features or split are broken), and quantifies whether the incremental lift of ML justifies its serving latency, monitoring, and maintenance cost.',
      },
    ],
    cheat: [
      "Start with the decision & error cost matrix before picking an algorithm.",
      "Bayes-optimal threshold: $\\tau^* = C_{\\text{FP}} / (C_{\\text{FP}} + C_{\\text{FN}})$.",
      "Fix prediction time $t_0$: features $\\le t_0$, labels in $(t_0, t_0 + \\Delta]$.",
      "Always benchmark a simple heuristic / linear baseline first.",
      "Guard against selective-label feedback loops with small exploration/audit slices.",

      'Trap to avoid — Picking a model because it maximizes AUC without ever tuning or calibrating the operating threshold for real error costs.`,',
    ],
    recap: `Great ML starts with sharp framing: tie labels to real decisions, anchor timestamps cleanly, price asymmetric errors, and force every complex model to beat a simple baseline.`,
    code: {
      title: "Computing Bayes-optimal expected-cost threshold",
      language: "python",
      code: `import numpy as np

def optimal_threshold(c_fp: float, c_fn: float) -> float:
    return c_fp / (c_fp + c_fn)

def expected_cost(y_true, y_prob, tau, c_fp, c_fn):
    pred = (y_prob >= tau).astype(int)
    fp = np.sum((pred == 1) & (y_true == 0))
    fn = np.sum((pred == 0) & (y_true == 1))
    return float(fp * c_fp + fn * c_fn)

print("Bayes threshold ($15 FP vs$500 FN):", round(optimal_threshold(15, 500), 4))`,
      explanation: "Translates business error costs directly into the exact probability threshold.",
    },
    diagram: {
      title: "Machine Learning Problem Framing — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Goal["Business Goal"] --> Dec["Action + Cost Matrix (C_FP, C_FN)"]
  Dec --> Label["Timestamped Target (t0 -> t0+Delta)"]
  Label --> Base["Simple Baseline -> Iterate"]`,
    },
  },

  "ai-ml-classical-machine-learning-regression-and-classification": {
    intro: `Linear and logistic regression are not "toy starter models" — they are the exact final layer of every deep neural network, the fastest calibrated baselines in production, and the cleanest window into **regularization, decision boundaries, and log-odds**.

| Model | Output & link | Loss function |
|---|---|---|
| Linear Regression | $\\hat{y} = w^\\top x + b \\in \\mathbb{R}$ | MSE / Huber + $L_2$ (Ridge) or $L_1$ (Lasso) |
| Logistic Regression | $\\hat{p} = \\sigma(w^\\top x + b) \\in (0, 1)$ | Binary Cross-Entropy (Log-Loss) |
| Softmax Regression | $\\hat{p}_k = \\frac{e^{z_k}}{\\sum_j e^{z_j}}$ | Categorical Cross-Entropy |`,
    prereq: `Dot products, gradients, and cross-entropy loss.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Sigmoid $\\sigma(z)$ | Know $\\sigma(0)=0.5$, $\\sigma(z) = \\frac{1}{1+e^{-z}}$ | Maps log-odds $(-\\infty, \\infty)$ smoothly to $(0, 1)$ |
| Log-odds | Know $w^\\top x + b = \\ln\\frac{p}{1-p}$ | Each $+1$ in $x_j$ multiplies odds by $e^{w_j}$ |`,
    foundations: `### Ridge ($L_2$) vs Lasso ($L_1$) Geometry

- **Ridge ($+\\lambda \\|w\\|_2^2$):** shrinks correlated weights smoothly together; never zeros them out completely; always has a unique closed-form solution.
- **Lasso ($+\\lambda \\|w\\|_1$):** diamond-shaped constraint corners push irrelevant weights to **exact zero**, performing automatic feature selection.
- **ElasticNet:** combines both so correlated feature groups are selected cleanly together.

### Closed-Form Normal Equations, Regularization & Logistic MLE

For linear regression $\\hat{y} = Xw$ under squared error + $L_2$ Ridge penalty $\\lambda \\|w\\|_2^2$:
$$\\mathcal{L}_{\\text{Ridge}}(w) = \\|y - Xw\\|_2^2 + \\lambda \\|w\\|_2^2 \\implies \\hat{w}_{\\text{Ridge}} = (X^\\top X + \\lambda I)^{-1} X^\\top y$$
Notice the Bayesian equivalence: **Ridge ($L_2$) = Gaussian prior** $w \\sim \\mathcal{N}(0, \\sigma^2 I)$ (shrinks correlated weights smoothly toward zero), while **Lasso ($L_1$) = Laplace prior** (produces exact zeros because the $L_1$ diamond has sharp corners on the coordinate axes!).

For binary **Logistic Regression**, modeling log-odds linearly gives $\\log \\frac{p}{1-p} = w^\\top x \\implies p(y=1 \\mid x) = \\sigma(w^\\top x)$. Maximizing log-likelihood is strictly convex with gradient:
$$\\nabla_w \\mathcal{L}(w) = \\frac{1}{n} X^\\top (\\sigma(Xw) - y)$$
Notice the exact same residual structure $X^\\top(\\hat{y} - y)$ as linear regression — guaranteed to have a unique global optimum with no bad local minima.`,
    concepts: [
      {
        title: "Why linear models need feature scaling before regularization",
        body: `Regularization penalizes $\\|w\\|_2^2$. If feature A is in meters ($w_A \\approx 100$) and feature B is in millimeters ($w_B \\approx 0.1$), Ridge unfairly crushes $w_A$ while barely touching $w_B$! Always fit \`StandardScaler()\` strictly on training data before applying Ridge, Lasso, or regularized Logistic Regression.

\`\`\`widget
{"kind":"probopt","preset":"opt"}
\`\`\`

**Predict → Test → Explain.** Because linear & logistic regression losses are **convex**, gradient descent with $\\eta < 2/L$ is guaranteed to find the unique global minimum — no local-minima traps.

> **Common traps.** Applying Logistic Regression to linearly separable data **without** regularization sends $\\|w\\| \\to \\infty$ as the model tries to push probabilities to exact 0.0 and 1.0.`,
      },
      {
        title: "Interpreting log-odds and interaction terms",
        body: `A linear model assumes additive effects ($w_1 x_1 + w_2 x_2$). When the effect of feature $x_1$ depends on $x_2$ (e.g., \`is_night * amount\`), adding explicit interaction or spline features often brings linear models within 1–2% of boosted trees at 100× lower inference latency.`,
      },
      {
        title: "Regularization geometry (L1 sparsity vs L2 shrinkage) and calibration",
        body: `L2 (Ridge) shrinks correlated weights smoothly toward zero without eliminating them, while L1 (Lasso) corners the diamond constraint ball and drives irrelevant weights to exact \`0.0\` for automatic feature selection. Always verify logistic probabilities with a reliability diagram—strong AUC does not guarantee well-calibrated probabilities.`,
      },
    ],
    worked: [
      {
        title: "Interpreting a logistic regression coefficient in production",
        body: `**Model.** $\\text{logit}(p) = -3.0 + 0.693 \\cdot \\text{past\\_chargebacks}$.

**Interpretation.** At 0 chargebacks, odds $= e^{-3} \\approx 0.05$ ($p \\approx 4.7\\%$). Each additional chargeback adds $+0.693$ to log-odds, multiplying fraud odds by $e^{0.693} = 2.0\\times$!`,
      },
      {
        title: 'Proving why unregularized logistic regression weights diverge on linearly separable data',
        body: `**Setup.** Suppose 1D data has $y=0$ at $x=-1$ and $y=1$ at $x=+1$ (perfectly separable at $x=0$).

**Check the loss as $w \\to +\\infty$:**
$$\\mathcal{L}(w) = \\log(1 + e^{-w}) + \\log(1 + e^{-w}) = 2\\log(1 + e^{-w})$$
For $w = 1$, $\\mathcal{L} = 0.626$; for $w = 10$, $\\mathcal{L} = 9.1 \\times 10^{-5}$; for $w = 100$, $\\mathcal{L} \\to 0$. The loss is strictly decreasing for all finite $w$, so **no finite MLE exists**!

**Fix.** Adding even tiny $L_2$ regularization $\\frac{\\lambda}{2} w^2$ makes $\\mathcal{L}(w) \\to +\\infty$ as $|w| \\to \\infty$, guaranteeing a finite, well-calibrated unique minimizer.`,
      },
    ],
    exam: [
      {
        question: "Why does Lasso ($L_1$) produce exact zero weights while Ridge ($L_2$) shrinks weights close to zero without reaching zero?",
        answer: "The $L_1$ penalty has a sharp corner (non-differentiable kink) along the coordinate axes with constant subgradient $\\pm \\lambda$ even near $w=0$, pulling small weights all the way to 0. Ridge's gradient $\\!2\\lambda w$ shrinks linearly to 0 as $w \\to 0$, so it slows down before hitting exact zero.",
      },
      {
        question: "Why is MSE a poor loss function for logistic regression ($\\hat{p} = \\sigma(w^\\top x)$)?",
        answer: "Composing MSE with sigmoid creates a non-convex loss surface with flat saturated plateaus where $\\sigma'(z) \\approx 0$. Cross-entropy cancels $\\sigma'(z)$ cleanly, yielding a strictly convex objective with strong gradients on confident errors.",
      },
      {
        question: 'Why does standardizing features ($z = (x - \\mu)/\\sigma$) change the predictions of Ridge/Lasso regression even though it does NOT change the predictions of unregularized OLS?',
        answer: 'In unregularized OLS, scaling feature $x_j$ by $\\!1000\\times$ simply scales $w_j$ by $\\!1/1000$, leaving $w_j x_j$ identical. In Ridge/Lasso, the penalty $\\lambda \\sum w_j^2$ (or $\\lambda \\sum |w_j|$) penalizes raw weight magnitudes: a feature measured in millimeters gets a tiny weight and is barely penalized, while the same feature in kilometers gets a huge weight and is heavily shrunk. Standardizing puts every feature on the same penalty scale.',
      },
    ],
    cheat: [
      "Always standardize features before $L_1$/$L_2$-regularized linear or logistic models.",
      "Logistic regression models log-odds: $\\ln(p/(1-p)) = w^\\top x + b$.",
      "Both linear MSE and logistic cross-entropy are convex (unique global optimum).",
      "Use Huber loss or `log1p(y)` when regression targets have heavy-tailed outliers.",
      "Never run unregularized logistic regression on separable data ($\\|w\\| \\to \\infty$).",

      'Trap to avoid — Applying Logistic Regression to linearly separable data **without** regularization sends $\\|w\\| \\to \\infty$ as the model tries to push probabilities to exact 0.0.',
    ],
    recap: `Linear and logistic regression give you convex, fast, calibrated, interpretable baselines — and every deep classifier ends with a logistic/softmax head.`,
    code: {
      title: "Leakage-free standardized Ridge & Logistic pipeline",
      language: "python",
      code: `from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression

clf = make_pipeline(
    StandardScaler(),
    LogisticRegression(C=1.0, max_iter=1000),
)
# clf.fit(X_train, y_train); probs = clf.predict_proba(X_val)[:, 1]`,
      explanation: "Chains standardization inside a Pipeline so scaling parameters are strictly fit on training folds only.",
    },
    diagram: {
      title: "Learning Regression And Classification — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  X["Standardized Features x"] --> Dot["Linear Score z = w^T x + b"]
  Dot --> Sig["Sigmoid / Softmax"]
  Sig --> Loss["Convex Log-Loss + L1/L2 Penalty"]`,
    },
  },

  "ai-ml-classical-machine-learning-trees-and-ensembles": {
    intro: `On structured tabular data — finance, logistics, healthcare, e-commerce — **tree ensembles still beat deep neural networks** more often than not. Why? Because axis-aligned splits handle mixed scales, missing values, non-monotonic thresholds, and high-order interactions effortlessly without needing feature normalization.

| Ensemble family | How trees combine | Primary error reduced |
|---|---|---|
| Single Deep Tree | One greedy partition | High variance (memorizes noise) |
| Random Forest (Bagging) | Average independent deep trees on bootstrapped subsets | Slashes **Variance** |
| Gradient Boosting (XGBoost/LightGBM) | Sum shallow trees fit sequentially to negative gradients | Slashes **Bias** |`,
    prereq: `Bias–variance trade-off and Gini/Entropy impurity.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Gini impurity | Compute $G = 1 - \\sum_k p_k^2$ (0 = pure, 0.5 = 50/50 split) | Lower Gini means purer child leaves |
| Bootstrap sampling | Sample $N$ rows with replacement (~63.2% unique rows per tree) | Remaining ~36.8% form free Out-Of-Bag (OOB) validation |`,
    foundations: `### How CART Grows a Tree

At every node, CART scans candidate \`(feature, threshold)\` splits and picks the cut maximizing impurity reduction:
$$\\Delta G = G(\\text{parent}) - \\left(\\frac{n_L}{n} G(\\text{left}) + \\frac{n_R}{n} G(\\text{right})\\right)$$

Notice two instant superpowers: (1) monotonic transforms like scaling or \`log(x)\` don't change split order at all, and (2) trees cannot extrapolate linear trends outside the training range (their predictions flatten at leaf boundaries!).

### Impurity Reduction & the Bagging Variance-Reduction Proof

A decision tree greedily splits node $S$ into $S_L, S_R$ to maximize impurity drop $\\Delta I = I(S) - \\frac{|S_L|}{|S|} I(S_L) - \\frac{|S_R|}{|S|} I(S_R)$ using **Gini** $G = 1 - \\sum_k p_k^2$ or **Entropy** $H = -\\sum_k p_k \\log_2 p_k$ (or MSE for regression).

**Why Random Forests beat single deep trees (exact variance formula):**
Suppose $B$ identically distributed trees each have variance $\\sigma^2$ and pairwise correlation $\\rho$. The variance of their average $\\bar{f} = \\frac{1}{B}\\sum_{b=1}^B f_b$ is:
$$\\text{Var}(\\bar{f}) = \\rho \\sigma^2 + \\frac{1 - \\rho}{B} \\sigma^2$$
As $B \\to \\infty$, the second term vanishes, leaving $\\rho \\sigma^2$. **Random feature subsampling** (\`max_features = sqrt(d)\` at every split) directly slashes $\\rho$ by preventing the single strongest feature from dominating every tree!`,
    concepts: [
      {
        title: "Greedy impurity splits vs Bagging vs Boosting",
        body: `A single unconstrained tree achieves 0% training error by creating one leaf per sample, failing badly on test data. **Random Forest** decorrelates hundreds of deep trees via row bootstrapping + random feature subsampling (\`max_features = sqrt(d)\`) and averages them to cancel variance. **Gradient Boosting** takes the opposite path: start with a constant prediction and add shallow trees sequentially, each fixing the mistakes (residuals) of the ensemble so far.

\`\`\`widget
{"kind":"treesensemble","preset":"split"}
\`\`\`

**Predict → Test → Explain.** Slide the split threshold across samples 1–9 to find the cut maximizing $\\Delta G$, then switch to the **Bagging vs Boosting** tab and push tree count past 100 to watch GBDT start overfitting while Random Forest stays flat!

> **Common traps.** Using tree ensembles to forecast a growing time series (e.g., rising revenue next year): trees output leaf averages and **cannot extrapolate** beyond the highest training value! Always detrend or predict differences/ratios.`,
      },
      {
        title: "Why permutation importance beats default Gini importance",
        body: `Default impurity-based feature importance is heavily biased toward high-cardinality continuous features and IDs (which offer more split points to overfit noise). Always evaluate **permutation importance** or **TreeSHAP** on a held-out validation set.`,
      },
      {
        title: "Bagging (variance reduction) vs Boosting (bias reduction)",
        body: `Deep individual decision trees have low bias and huge variance; Random Forests average many decorrelated trees (bootstrap rows + random feature subsets) to slash variance cleanly. Gradient Boosting instead builds shallow trees sequentially on prior residuals to drive down bias—meaning RF rarely overfits with more trees, while GBDTs require careful learning-rate shrinkage and early stopping.`,
      },
    ],
    worked: [
      {
        title: "Why adding a random UUID feature fooled Gini importance",
        body: `**Symptom.** \`customer_id\` ranked #1 in Random Forest \`feature_importances_\`, yet validation AUC dropped by 4 points.

**Diagnosis.** High-cardinality IDs split training nodes cleanly by memorizing individuals. Validation permutation importance immediately scored \`customer_id\` at \`0.00\` (or negative), exposing the leak.`,
      },
      {
        title: 'Hand-computing Gini impurity drop for a candidate split',
        body: `**Parent node $S$:** 10 samples (6 Positive, 4 Negative).
$$G(S) = 1 - (0.6^2 + 0.4^2) = 1 - (0.36 + 0.16) = \\mathbf{0.480}$$

**Candidate split:**
- Left child $S_L$ (4 samples: 4 Pos, 0 Neg): $G(S_L) = 1 - (1^2 + 0^2) = \\mathbf{0.000}$ (pure!).
- Right child $S_R$ (6 samples: 2 Pos, 4 Neg): $G(S_R) = 1 - ((1/3)^2 + (2/3)^2) = 1 - 5/9 = \\mathbf{0.444}$.

**Information gain (Gini drop):**
$$\\Delta G = 0.480 - \\left(\\frac{4}{10}(0.000) + \\frac{6}{10}(0.444)\\right) = 0.480 - 0.267 = \\mathbf{0.213}$$
Any other split with $\\Delta G < 0.213$ loses to this split.`,
      },
    ],
    exam: [
      {
        question: "Why does Random Forest subsample features (`max_features = sqrt(d)`) at every split instead of just bootstrapping rows?",
        answer: "If one or two strong features dominate, every bootstrapped tree splits on them at the top and becomes highly correlated. Averaging correlated trees barely reduces variance; random feature subsampling forces diverse trees so averaging slashes variance.",
      },
      {
        question: "Why do tree models fail to extrapolate an upward trend in time-series forecasting?",
        answer: "Tree leaves predict the average target of training samples that fell into that region, so predictions are strictly bounded by `[min(y_train), max(y_train)]`.",
      },
      {
        question: 'Why can tree-based models (Decision Trees, Random Forests, XGBoost) NEVER extrapolate a linear trend beyond the range of training labels?',
        answer: 'Every leaf outputs a constant (the average or weighted sum of training targets that fell into that leaf). For any unseen input $x_{\\text{test}} > \\max(x_{\\text{train}})$, the sample falls into the rightmost leaf and receives that leaf\'s flat historical average — never continuing an upward trend. For trending time series, you must detrend/difference the target or combine a linear trend model with tree residuals.',
      },
    ],
    cheat: [
      "Trees are invariant to monotonic feature scaling — no `StandardScaler` needed.",
      "Random Forest averages deep decorrelated trees -> kills **variance**.",
      "GBDT sums shallow residual-fitting trees -> kills **bias** (needs early stopping).",
      "Trees cannot extrapolate outside training target range — detrend time series.",
      "Use validation permutation importance or TreeSHAP, not raw Gini importance.",

      'Trap to avoid — Using tree ensembles to forecast a growing time series (e.g., rising revenue next year): trees output leaf averages and **cannot extrapolate** beyond the highest.',
    ],
    recap: `Trees partition tabular space without scaling headaches; bagging averages away variance, boosting iteratively eliminates bias, and honest validation importance keeps features trustworthy.`,
    code: {
      title: "Comparing Random Forest vs HistGradientBoosting on tabular data",
      language: "python",
      code: `from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.metrics import average_precision_score

rf = RandomForestClassifier(n_estimators=200, max_features="sqrt", n_jobs=-1, random_state=42)
gb = HistGradientBoostingClassifier(max_iter=300, learning_rate=0.05, max_leaf_nodes=31, early_stopping=True, random_state=42)
# Fit on X_train, y_train and compare PR-AUC on X_val, y_val`,
      explanation: "Pairs a variance-reducing Random Forest baseline against histogram-accelerated Gradient Boosting with built-in early stopping.",
    },
    diagram: {
      title: "Learning Trees And Ensembles — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Data["Tabular Dataset"] --> RF["Random Forest: Parallel Deep Trees -> Average (Cut Variance)"]
  Data --> GB["GBDT: Sequential Shallow Trees on Residuals -> Sum (Cut Bias)"]`,
    },
  },

  "ai-ml-classical-machine-learning-unsupervised-learning": {
    intro: `Most of the world's data has no labels. **Unsupervised learning** discovers hidden structure — customer segments, anomalous server traces, compressed embeddings, and dense topic clusters — without a single human annotation.

| Unsupervised family | Objective | Best use case |
|---|---|---|
| K-Means / GMM | Partition into $k$ centroids / Gaussians | Fast segmentation & vector quantization (IVF) |
| HDBSCAN / DBSCAN | Density-connected clusters + explicit noise | Irregular shapes & automatic outlier isolation |
| PCA / UMAP | Low-dimensional projection | Compression, denoising, visual cluster exploration |`,
    prereq: `Euclidean distance, SVD/PCA, and feature scaling.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Distance scale sensitivity | Know K-Means breaks if one column is $\\!10^6\\times$ larger | Always standardize features before distance-based clustering |`,
    foundations: `### K-Means Objective & Limitations

K-Means minimizes within-cluster squared Euclidean distance $\\sum_{c=1}^k \\sum_{x \\in C_c} \\|x - \\mu_c\\|_2^2$ via alternating assignment and centroid updates. It implicitly assumes **spherical, equal-sized clusters** — it fails on crescents, rings, or wildly different cluster densities (where HDBSCAN or GMMs shine).

### K-Means Objective, EM Alternation & PCA Variance Maximization

**K-Means** minimizes Within-Cluster Sum of Squares (WCSS):
$$J(\\{c_i\\}, \\{\\mu_k\\}) = \\sum_{i=1}^n \\|x_i - \\mu_{c_i}\\|_2^2$$
Because joint optimization is NP-hard, Lloyd's algorithm alternates two coordinate-descent steps — (1) assign each $x_i$ to its nearest centroid $\\mu_k$, (2) recompute $\\mu_k$ as the cluster mean — monotonically decreasing $J$ to a local minimum (why **K-Means++** smart initialization is essential).

**PCA** finds orthonormal directions $W \\in \\mathbb{R}^{d \\times k}$ maximizing projected variance $\\text{tr}(W^\\top \\Sigma W)$ where $\\Sigma = \\frac{1}{n} X_c^\\top X_c$. By the Rayleigh–Ritz theorem, the columns of $W$ are the top-$k$ eigenvectors of $\\Sigma$ (equivalently the top-$k$ right singular vectors of centered $X_c$), capturing exact variance fraction $\\frac{\\sum_{i=1}^k \\lambda_i}{\\sum_{i=1}^d \\lambda_i}$.`,
    concepts: [
      {
        title: "PCA vs UMAP: linear variance preservation vs local neighborhood visualization",
        body: `**PCA** finds orthogonal linear axes via SVD — distances are globally faithful and new points project in one matrix multiply. **UMAP / t-SNE** preserve local neighborhoods for 2D visualization, but **cluster sizes and distances between distant blobs in UMAP/t-SNE are NOT meaningful**! Never run K-Means on a t-SNE plot.

\`\`\`widget
{"kind":"linearalg","preset":"svd"}
\`\`\`

**Predict → Test → Explain.** Use the SVD rank-$k$ slider to see how PCA's top $k$ components capture >95% of variance while discarding high-frequency noise dimensions.

> **Common traps.** Interpreting the blank gap between two blobs in a t-SNE/UMAP plot as proof of true separation without checking silhouette score or linear separability in the original embedding space.`,
      },
      {
        title: "K-Means++ initialization & choosing k honestly",
        body: `Random initialization traps K-Means in terrible local minima; **K-Means++** spreads initial centroids probabilistically by squared distance. Evaluate $k$ using **Silhouette score**, domain actionability, and cluster stability across bootstrap resamples — not just an elbow kink.`,
      },
      {
        title: "Evaluating clusters without labels: Silhouette, Davies-Bouldin, and stability",
        body: `Because clustering has no ground-truth \`y\`, never judge $K$ by inertia alone (inertia drops monotonically to 0 at $K=N$). Combine the **Silhouette Score** ($[-1, 1]$, measuring cohesion vs separation) with bootstrap cluster stability and downstream business actionability—and always standardize feature scales before computing Euclidean distances.`,
      },
    ],
    worked: [
      {
        title: "Why K-Means failed on embedding vectors until L2-normalization",
        body: `**Problem.** Clustering raw document embeddings grouped long documents together regardless of topic because length inflated vector norms.

**Fix.** $L_2$-normalize every vector ($\\hat{x} = x / \\|x\\|_2$) before K-Means ("Spherical K-Means"), because $\\|\\hat{a} - \\hat{b}\\|_2^2 = 2(1 - \\cos\\theta)$. Topics snapped into crisp semantic clusters immediately.`,
      },
      {
        title: 'Choosing between K-Means, GMM, and HDBSCAN on real customer embeddings',
        body: `**Scenario.** You cluster 50,000 customer behavioral embeddings to discover personas.
- **K-Means ($k=6$):** Splits an elongated crescent cluster into two arbitrary halves and forces 1,200 noisy outliers into nearby clusters (pulling centroids off-center).
- **Gaussian Mixture Model (GMM, full covariance):** Models elliptical clusters with soft posterior probabilities $P(z=k \\mid x)$ — handles stretched clusters well, but still forces outliers into some Gaussian.
- **HDBSCAN:** Finds arbitrary density-connected shapes without guessing $k$ upfront and explicitly labels the 1,200 anomalies as noise (\`cluster = -1\`).

**Rule.** Use K-Means for fast spherical quantization (e.g., IVF vector indexes), GMM for soft elliptical densities, and HDBSCAN for exploratory persona/anomaly discovery.`,
      },
    ],
    exam: [
      {
        question: "Why is running K-Means on $L_2$-normalized vectors equivalent to clustering by cosine similarity?",
        answer: "For unit vectors ($\\|a\\| = \\|b\\| = 1$), squared Euclidean distance satisfies $\\|a - b\\|_2^2 = 2 - 2 a^\\top b = 2(1 - \\cos\\theta)$, a strictly decreasing function of cosine similarity.",
      },
      {
        question: "Why should you avoid treating global distances between clusters in a t-SNE or UMAP 2D plot as quantitative truth?",
        answer: "t-SNE and UMAP optimize local neighborhood preservation and can arbitrarily stretch or compress global gaps depending on perplexity/`n_neighbors` and random seed.",
      },
      {
        question: 'Why should you NEVER measure cluster distances or run K-Means on the 2D coordinates produced by t-SNE?',
        answer: 't-SNE optimizes local KL divergence to preserve immediate neighborhoods, deliberately distorting global distances and relative cluster sizes/densities. Two far-apart clusters in a t-SNE plot may actually be close in original space, and a tight blob can have higher original variance than a spread-out one. Always cluster in the original (or PCA/autoencoder) space and use t-SNE/UMAP strictly for visual inspection.',
      },
    ],
    cheat: [
      "Always standardize (or $L_2$-normalize embeddings) before distance clustering.",
      "Use K-Means++ for spherical/quantized clusters; HDBSCAN for irregular shapes + noise.",
      "PCA preserves global linear geometry; UMAP/t-SNE are for local visual inspection only.",
      "Validate clusters via stability across resamples and downstream utility, not just elbow curves.",

      'Trap to avoid — Interpreting the blank gap between two blobs in a t-SNE/UMAP plot as proof of true separation without checking silhouette score or linear separability in the.',

      'For unit vectors ($\\|a\\| = \\|b\\| = 1$), squared Euclidean distance satisfies $\\|a - b\\|_2^2 = 2 - 2 a^\\top b = 2(1 - \\cos\\theta)$, a strictly.',
    ],
    recap: `Unsupervised methods uncover structure when labels don't exist — match geometry to the algorithm (spherical K-Means, density HDBSCAN, linear PCA) and never over-interpret 2D manifold distortions.`,
    code: {
      title: "Spherical K-Means on L2-normalized embeddings",
      language: "python",
      code: `import numpy as np
from sklearn.preprocessing import normalize
from sklearn.cluster import KMeans
from sklearn.metrics import silhouette_score

rng = np.random.default_rng(0)
X = rng.normal(size=(300, 64))
X_unit = normalize(X, norm="l2")
km = KMeans(n_clusters=5, init="k-means++", n_init="auto", random_state=0).fit(X_unit)
print("Silhouette:", round(silhouette_score(X_unit, km.labels_), 3))`,
      explanation: "Normalizes embeddings to unit norm so K-Means clusters strictly by cosine similarity.",
    },
    diagram: {
      title: "Machine Learning Unsupervised Learning — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Raw["Unlabeled Vectors"] --> Norm["Standardize / L2-Normalize"]
  Norm --> Clust["K-Means++ / HDBSCAN / GMM"]
  Norm --> Red["PCA (Global) or UMAP (Local Viz)"]`,
    },
  },

  "ai-ml-classical-machine-learning-model-selection-and-evaluation": {
    intro: `Your validation split is the telescope through which you judge every modeling decision. If the lens is cracked — random row splits on time series, preprocessing before CV, or tuning 200 hyperparameters directly on the test set — every "improvement" you celebrate is an illusion that collapses in production.

| Data structure | Correct split strategy | Why random K-Fold lies |
|---|---|---|
| Grouped entities (patients, users) | \`GroupKFold\` | Same user in train & test leaks identity |
| Time-ordered events | Walk-forward / expanding time split | Future leaks into past |
| Rare positives (<5%) | \`StratifiedKFold\` + PR-AUC | Random folds can miss positives completely |`,
    prereq: `Confusion matrices, cross-entropy, and basic data prep.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Train / Val / Test triad | Train fits weights, Val tunes hyperparams, Test is touched **once** | Tuning on test turns test into a second validation set |`,
    foundations: `### Nested Discipline & Honest Generalization

Never evaluate a preprocessing step outside the CV loop. Put scaling, imputation, feature selection, and the estimator inside a single \`Pipeline\`, then pass that pipeline to \`cross_val_score\`.

### Exact Bias–Variance–Noise Decomposition

For any estimator $\\hat{f}(x)$ trained on random dataset $\\mathcal{D}$ predicting $y = f(x) + \\epsilon$ ($\\mathbb{E}[\\epsilon]=0, \\text{Var}(\\epsilon)=\\sigma_\\epsilon^2$), the expected squared test error decomposes identically as:
$$\\mathbb{E}_{\\mathcal{D}, \\epsilon}\\big[(y - \\hat{f}(x))^2\\big] = \\underbrace{\\big(\\mathbb{E}[\\hat{f}(x)] - f(x)\\big)^2}_{\\text{Bias}^2 \\text{ (underfitting)}} + \\underbrace{\\mathbb{E}\\big[(\\hat{f}(x) - \\mathbb{E}[\\hat{f}(x)])^2\\big]}_{\\text{Variance (overfitting)}} + \\underbrace{\\sigma_\\epsilon^2}_{\\text{Irreducible noise}}$$

**Diagnostic protocol (nested vs. grouped splits):**
- **i.i.d. tabular:** Stratified $K$-fold CV.
- **Multiple rows per user/patient/device:** \`GroupKFold\` (never let the same patient appear in both train and validation!).
- **Temporal data:** Expanding-window walk-forward CV (train on $[1, t]$, validate on $[t+1, t+h]$).
- **Hyperparameter tuning + unbiased test score:** **Nested CV** — inner loop selects hyperparameters, outer loop estimates true generalization without selection bias.`,
    concepts: [
      {
        title: "Leakage-proof validation splits and pipeline discipline",
        body: `Every stateful operation (mean imputation, TF-IDF vocabulary, target encoding, SMOTE oversampling) must be fit strictly inside each training fold — never on the full dataset before splitting.

\`\`\`widget
{"kind":"datapipeline","preset":"leakage"}
\`\`\`

**Predict → Test → Explain.** Compare offline vs live AUC when fitting transforms before vs after splitting. Notice how leakage creates a deceptive +10pt offline illusion.

> **Common traps.** Applying SMOTE oversampling **before** cross-validation puts synthetic near-copies of validation rows inside the training fold, producing fake 0.99 AUC scores!`,
      },
      {
        title: "Matching metrics to tasks: ROC-AUC, PR-AUC, Log-Loss, and Brier Score",
        body: `ROC-AUC measures pure ranking across all thresholds (ignoring calibration!). If downstream decisions use predicted probabilities directly, track **Log-Loss** or **Brier Score** alongside **PR-AUC** for imbalanced positives.`,
      },
      {
        title: "Nested cross-validation and preventing validation-set overfitting",
        body: `Tuning 500 hyperparameter trials on the exact same validation fold quietly overfits your hyperparameters to that fold! Use **nested CV** (or a strictly untouched final holdout test set evaluated **once** at the end) so reported generalization numbers stay honest.`,
      },
    ],
    worked: [
      {
        title: "Diagnosing a 0.97 CV AUC that dropped to 0.68 in production",
        body: `**Audit.** Each customer had ~15 monthly rows; the team used random 5-fold CV, so the model memorized customer spending patterns across folds. Switching to \`GroupKFold(groups=customer_id)\` immediately revealed the true honest AUC of 0.69 — letting the team actually fix generalization.`,
      },
      {
        title: 'Spotting subtle preprocessing leakage in cross-validation',
        body: `**Buggy pipeline.**
\`\`\`python
X_scaled = StandardScaler().fit_transform(X)  # LEAK! uses test fold mean/std
scores = cross_val_score(LogisticRegression(), X_scaled, y, cv=5)
\`\`\`
Even worse: running SMOTE oversampling or target encoding **before** splitting copies synthetic twins of validation rows into the training fold, inflating ROC-AUC from a true 0.72 to a fake 0.96!

**Leak-proof fix.** Wrap every stateful transformer (\`Imputer\`, \`Scaler\`, \`TargetEncoder\`, \`PCA\`, \`SMOTE\`) inside an \`sklearn.pipeline.Pipeline\` (or \`imblearn.Pipeline\`) so \`.fit()\` runs **exclusively** on each training fold and \`.transform()\` runs on the held-out validation fold.`,
      },
    ],
    exam: [
      {
        question: "Why does applying SMOTE oversampling before train/test splitting catastrophically corrupt validation scores?",
        answer: "SMOTE interpolates between minority-class neighbors; doing so before splitting places synthetic points generated directly from test examples into the training set, causing massive data leakage.",
      },
      {
        question: "When can a model achieve 0.95 ROC-AUC yet still fail badly in a probability-driven expected-cost pipeline?",
        answer: "ROC-AUC only depends on the rank ordering of scores, not their calibration. Dividing all probabilities by 10 leaves ROC-AUC unchanged at 0.95 while completely breaking expected-cost decision thresholds.",
      },
      {
        question: 'A model gets 0.94 ROC-AUC on a 0.2% fraud dataset, yet operations rejects it because 92% of flagged alerts are false alarms. How is that mathematically possible?',
        answer: 'ROC-AUC plots TPR against $\\text{FPR} = \\text{FP} / (\\text{FP} + \\text{TN})$. With 99.8% negatives (998,000 legit transactions per 2,000 frauds), a seemingly tiny $\\text{FPR} = 2\\%$ generates $\\!19{,}960$ false positives alongside $\\!1{,}800$ true positives — a **Precision of only 8.3%** (91.7% false alarms)! On imbalanced data, evaluate **PR-AUC** and **Precision@Top-K** alongside ROC-AUC.',
      },
    ],
    cheat: [
      "Match split to deployment novelty: `GroupKFold` for entities, expanding window for time.",
      "Wrap ALL preprocessing inside a `Pipeline` fit inside each CV fold.",
      "Never run SMOTE or target encoding before splitting.",
      "Lock the test set in a vault — touch it once for final unbiased reporting.",
      "Pair ranking metrics (ROC/PR-AUC) with calibration metrics (Log-Loss / Brier).",

      'Trap to avoid — Applying SMOTE oversampling **before** cross-validation puts synthetic near-copies of validation rows inside the training fold, producing fake 0.99 AUC scores!`,',
    ],
    recap: `Trustworthy evaluation is the single biggest force multiplier in ML: match splits to real-world novelty, seal preprocessing inside folds, and separate ranking from calibration.`,
    code: {
      title: "Leakage-free GroupKFold evaluation inside a Pipeline",
      language: "python",
      code: `from sklearn.model_selection import GroupKFold, cross_val_score
from sklearn.pipeline import make_pipeline
from sklearn.impute import SimpleImputer
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression

pipe = make_pipeline(SimpleImputer(strategy="median"), StandardScaler(), LogisticRegression())
cv = GroupKFold(n_splits=5)
# scores = cross_val_score(pipe, X, y, groups=customer_ids, cv=cv, scoring="average_precision")`,
      explanation: "Guarantees no customer spans train and validation folds and that median imputation + scaling fit strictly inside each training fold.",
    },
    diagram: {
      title: "Model Selection And Evaluation — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Data["Dataset"] --> Split["Group / Time / Stratified Split"]
  Split --> Fold["Inside Fold: Fit Imputer + Scaler + Model"]
  Fold --> Score["Honest Val Metric -> Lock Final Test Once"]`,
    },
  },

  "ai-ml-classical-machine-learning-feature-engineering": {
    intro: `Andrew Ng's classic maxim still holds for tabular ML: "Applied machine learning is basically feature engineering." Moving from raw columns (\`timestamp\`, \`price\`, \`merchant_id\`) to domain-grounded ratios, behavioral velocities, and smoothed out-of-fold encodings routinely beats spending a week grid-searching hyperparameters.

| Feature family | Concrete example | Why models love it |
|---|---|---|
| Ratios & differences | \`amount / user_30d_avg_amount\` | Turns raw numbers into personalized anomaly signals |
| Cyclical & recency | \`hours_since_last_txn\`, $\\sin/\\cos(\\text{hour})$ | Captures burstiness & wrap-around time |
| Out-of-fold Target Encoding | Smoothed fraud rate per \`merchant_id\` | Compresses 50K categories without one-hot explosion |`,
    prereq: `Leakage-free CV and SQL window aggregations.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| High cardinality | Know one-hot encoding 100K zip codes creates 100K sparse columns | Use smoothed out-of-fold target encoding or hashing |`,
    foundations: `### Smoothed Target Encoding Formula

For category $c$ with $n_c$ training rows and positive rate $\\bar{y}_c$, shrink noisy rare categories toward the global prior $\\bar{y}$:
$$\\hat{e}_c = \\frac{n_c \\bar{y}_c + m \\bar{y}}{n_c + m}$$
When $n_c = 1$ (a brand-new merchant), $\\hat{e}_c \\approx \\bar{y}$ (safe prior); when $n_c = 1{,}000$, $\\hat{e}_c \\approx \\bar{y}_c$. **Always compute inside out-of-fold CV** so a row never encodes its own label!

### Out-of-Fold Target Encoding & Point-in-Time Feature Invariants

High-cardinality categoricals (e.g., 50,000 merchant IDs or zip codes) explode one-hot dimensions and starve trees of samples. **Smoothed Out-of-Fold Target Encoding** replaces category $c$ with a Bayesian shrinkage blend of the category mean and global prior $\\bar{y}$:
$$\\hat{y}_c = \\frac{n_c \\bar{y}_c + m \\bar{y}}{n_c + m}$$
where smoothing weight $m$ (e.g., $m = 10\\text{–}50$) pulls rare categories ($n_c = 1$) safely back toward the global average $\\bar{y}$ — computed strictly **out-of-fold** (or strictly using past timestamps $t' < t$) so a row never encodes its own label!

**Three high-leverage feature families:**
1. **Domain ratios & differences:** \`debt_to_income\`, \`price_vs_category_median\`, \`spend_7d / spend_30d\`.
2. **Cyclical encodings:** Map hour $h \\in [0, 23]$ to $(\\sin(2\\pi h/24), \\cos(2\\pi h/24))$ so 23:00 and 00:00 are adjacent instead of maximally far apart.
3. **Recency-Frequency-Monetary (RFM) rolling aggregates:** Strictly causal windows (\`last_1h\`, \`last_24h\`, \`last_7d\`) computed via point-in-time joins.`,
    concepts: [
      {
        title: "Out-of-fold target encoding vs naive encoding leakage",
        body: `Computing \`df.groupby('city')['y'].mean()\` on the training set directly leaks each row's target into its own feature — trees instantly memorize rare cities and overfit horribly. Computing each fold's encodings using only the other $K-1$ folds (plus Bayesian smoothing $m$) eliminates self-leakage cleanly.

\`\`\`widget
{"kind":"datapipeline","preset":"leakage"}
\`\`\`

**Predict → Test → Explain.** Notice why target encoding is the #1 sneaky source of train/val leakage in tabular competitions — always seal it inside CV folds.

> **Common traps.** Creating 400 noisy interaction features without validation ablation — extra noise features dilute tree splits and inflate serving latency.`,
      },
      {
        title: "Transforming skewed features and cyclical timestamps",
        body: `Apply \`log1p(x)\` to heavy-tailed counts/revenue for linear and neural models. Encode hour-of-day as \`sin(2*pi*h/24)\` and \`cos(2*pi*h/24)\` so 23:00 and 00:00 sit right next to each other instead of 23 units apart.`,
      },
      {
        title: "Interaction features, cyclical encodings, and monotonic domain ratios",
        body: `Tree models struggle with diagonal decision boundaries like \`debt / income\` or \`price / sq_ft\` (requiring dozens of stair-step splits). Providing explicit domain ratios, group-normalized z-scores, and cyclical \`sin\`/\`cos\` encodings for hour-of-day or day-of-week lets both linear models and GBDTs capture smooth structure cleanly.`,
      },
    ],
    worked: [
      {
        title: "Doubling fraud recall with one ratio feature",
        body: `**Before.** Raw \`amount = $420\` looks normal globally (lots of users buy $420 flights).

**After.** Adding \`amount_ratio = amount / (user_prior_90d_avg + 1)\` flags that $420 is **14× higher** than this specific user's typical $30 coffee spend — lifting PR-AUC by +11 points with zero architecture changes.`,
      },
      {
        title: 'Hand-computing smoothed target encoding for a rare vs. frequent merchant',
        body: `**Setup.** Global fraud rate $\\bar{y} = 0.02$ (2%), smoothing prior $m = 20$.
- **Rare merchant A** ($n_A = 2$ transactions, 1 fraud $\\implies \\bar{y}_A = 0.50$):
$$\\hat{y}_A = \\frac{2(0.50) + 20(0.02)}{2 + 20} = \\frac{1.40}{22} = \\mathbf{0.064}$$
Instead of overfitting to an extreme 50% fraud rate from 2 rows, smoothing shrinks it to 6.4%.
- **Frequent merchant B** ($n_B = 1{,}000$ transactions, 120 frauds $\\implies \\bar{y}_B = 0.12$):
$$\\hat{y}_B = \\frac{1000(0.12) + 20(0.02)}{1020} = \\frac{120.4}{1020} = \\mathbf{0.118}$$
With abundant data, the prior fades away and the encoding tracks the true 12% rate.`,
      },
    ],
    exam: [
      {
        question: "Why does smoothed target encoding blend category mean $\\bar{y}_c$ with global mean $\\bar{y}$ using weight $m$?",
        answer: "Rare categories (e.g., 1–2 observations) have extreme variance (0% or 100%). Bayesian smoothing shrinks low-count categories toward the reliable global prior while trusting high-count categories.",
      },
      {
        question: "Why encode `day_of_week` with `sin/cos` for neural nets instead of raw integers 0..6?",
        answer: "Raw integers place Sunday (6) maximally far from Monday (0). Circular sin/cos coordinates preserve periodic adjacency smoothly.",
      },
      {
        question: 'Why can monotonic transforms like `log(x)` dramatically improve Logistic Regression and Neural Networks while leaving a Decision Tree almost completely unchanged?',
        answer: 'Decision Trees split using ordinal comparisons ($x_j \\le t$). Because $\\log(x)$ is strictly monotonic, it preserves the exact sort order of all samples — every split threshold $t$ simply maps to $\\log(t)$ with identical left/right partitions. Linear models and neural nets, however, compute weighted sums $w^\\top x$: heavy-tailed skewed features (like income spanning $\\!10^2$ to $\\!10^8$) dominate gradients unless compressed with `log1p(x)`.',
      },
    ],
    cheat: [
      "Personalize raw numbers via ratios (`curr / user_hist_avg`) and recency deltas.",
      "Always compute target encoding out-of-fold with Bayesian smoothing $m$.",
      "Encode cyclical time with `sin/cos` pairs for linear & neural models.",
      "Add explicit `is_missing` flags before imputing informative nulls.",
      "Ablate new feature groups against CV — drop anything that doesn't beat noise.",

      'Trap to avoid — Creating 400 noisy interaction features without validation ablation — extra noise features dilute tree splits and inflate serving latency.`,',
    ],
    recap: `Great features encode domain physics — ratios, recency, smoothed out-of-fold category stats, and cyclical time — giving even simple models extraordinary signal.`,
    code: {
      title: "Bayesian-smoothed target encoder helper",
      language: "python",
      code: `import pandas as pd

def fit_smoothed_target_enc(series: pd.Series, y: pd.Series, m: float = 20.0):
    global_mean = float(y.mean())
    stats = y.groupby(series).agg(["count", "mean"])
    smooth = (stats["count"] * stats["mean"] + m * global_mean) / (stats["count"] + m)
    return smooth.to_dict(), global_mean`,
      explanation: "Shrinks rare categories smoothly toward `global_mean` (fit strictly inside each training fold, never on the full dataset).",
    },
    diagram: {
      title: "Machine Learning Feature Engineering — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Raw["Raw Columns (ts, amt, id)"] --> Ratio["Behavioral Ratios + Recency"]
  Raw --> OOF["Out-of-Fold Smoothed Target Enc"]
  Ratio --> Eval["CV Ablation: Keep Only Proven Lift"]
  OOF --> Eval`,
    },
  },

  "ai-ml-classical-machine-learning-recommender-systems-basics": {
    intro: `Recommender systems power YouTube, Spotify, TikTok, and Amazon by solving a needle-in-a-haystack problem: picking the **top 20 items out of 50 million** for a specific user in under 100 milliseconds. Modern systems split this into two stages: **fast Candidate Generation (Retrieval)** followed by **rich Ranking & Re-ranking**.

| RecSys paradigm | Signal used | Strength vs weakness |
|---|---|---|
| Collaborative Filtering (MF / ALS) | User–item interaction matrix | Discovers surprising taste; fails on cold-start |
| Content-Based / Two-Tower | User + item metadata & embeddings | Handles brand-new items cleanly |
| Two-Stage (Retrieve $\\to$ Rank) | ANN vectors + GBDT/Deep ranker | Scales to $\\!10^8$ items in <50 ms |`,
    prereq: `Dot products, cosine similarity, and ranking evaluation.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Implicit vs explicit feedback | Know clicks/watch-time are implicit (no explicit "dislike") | Treat unobserved items as **unseen**, not guaranteed dislikes |`,
    foundations: `### Ranking Metrics That Actually Match Users

Never evaluate a recommender by RMSE on star ratings — users only see the top 10 slots! Track **Recall@K** (for retrieval) and **NDCG@K** (Normalized Discounted Cumulative Gain, which weights rank #1 far more heavily than rank #10).

### Matrix Factorization, BPR Ranking Loss & Position Bias

In **collaborative filtering**, every user $u$ and item $i$ gets a latent vector $p_u, q_i \\in \\mathbb{R}^k$ predicting affinity $\\hat{r}_{ui} = \\mu + b_u + b_i + p_u^\\top q_i$. For **implicit feedback** (clicks, watches — no explicit negative ratings), predicting 0/1 with MSE treats unobserved items as dislikes. **Bayesian Personalized Ranking (BPR)** instead optimizes pairwise order between an observed positive $i^+$ and sampled negative $i^-$:
$$\\mathcal{L}_{\\text{BPR}} = -\\sum_{(u, i^+, i^-)} \\log \\sigma\\big(\\hat{r}_{u, i^+} - \\hat{r}_{u, i^-}\\big) + \\lambda \\|\\Theta\\|_2^2$$

**Ranking metrics (NDCG@K):** Unlike precision, **Normalized Discounted Cumulative Gain** rewards putting the best items at position 1 rather than position 10 via logarithmic position discount:
$$\\text{DCG@}K = \\sum_{j=1}^K \\frac{2^{\\text{rel}_j} - 1}{\\log_2(j + 1)}, \\qquad \\text{NDCG@}K = \\frac{\\text{DCG@}K}{\\text{IDCG@}K}$$`,
    concepts: [
      {
        title: "Matrix factorization & Two-Tower retrieval geometry",
        body: `Matrix factorization maps each user $u$ to $p_u \\in \\mathbb{R}^d$ and each item $i$ to $q_i \\in \\mathbb{R}^d$ so predicted affinity is $\\hat{r}_{ui} = p_u^\\top q_i$. A **Two-Tower neural network** generalizes this by computing $p_u = f_{\\text{user}}(\\text{features})$ and $q_i = f_{\\text{item}}(\\text{features})$ independently — letting you pre-index all 50M item vectors in an ANN index (FAISS/HNSW) and retrieve top-500 candidates in 5 ms!

\`\`\`widget
{"kind":"linearalg","preset":"cosine"}
\`\`\`

**Predict → Test → Explain.** Two-Tower retrieval is pure vector alignment in embedding space: explore how angle $\\theta$ controls cosine similarity between a user tower and item tower.

> **Common traps.** Evaluating recommenders with random interaction splits instead of temporal splits ("predict next week's clicks from past clicks") — random splits leak future trends into past predictions.`,
      },
      {
        title: "Cold-start, popularity bias, and exploration",
        body: `Pure collaborative filtering over-recommends already-viral hits and starves brand-new creators. Blend content embeddings for cold items, apply inverse-propensity debiasing, and reserve 5–10% exploration slots (bandits) to discover fresh winners.`,
      },
      {
        title: "Implicit feedback, cold-start fallbacks, and popularity bias",
        body: `Most real recommenders lack 5-star ratings and rely on implicit clicks or watch time (where missing interactions mean **unseen**, not **disliked**!). Treat interactions with confidence weighting (ALS / BPR), blend content-based features for brand-new users/items, and evaluate with ranking metrics (NDCG@10, Recall@20) rather than RMSE.`,
      },
    ],
    worked: [
      {
        title: "Computing NDCG@3 by hand for two candidate rankings",
        body: `**Relevances.** Ranking A returns \`[3, 0, 1]\`; ideal ranking is \`[3, 1, 0]\`.
$\\text{DCG}_A = \\frac{3}{\\log_2 2} + \\frac{0}{\\log_2 3} + \\frac{1}{\\log_2 4} = 3 + 0 + 0.5 = 3.5$.
$\\text{IDCG} = 3 + \\frac{1}{\\log_2 3} + 0 = 3.631 \\implies \\text{NDCG@3} = 3.5 / 3.631 = \\mathbf{0.964}$.`,
      },
      {
        title: 'Hand-computing NDCG@3 for two candidate rankings',
        body: `**True relevances** of 3 items: \`A=3\`, \`B=2\`, \`C=0\`.
- **Ideal ranking \`[A, B, C]\`:**
$$\\text{IDCG@3} = \\frac{2^3-1}{\\log_2 2} + \\frac{2^2-1}{\\log_2 3} + \\frac{2^0-1}{\\log_2 4} = 7.00 + \\frac{3}{1.585} + 0 = \\mathbf{8.893}$$
- **Model ranking \`[C, B, A]\`:**
$$\\text{DCG@3} = \\frac{0}{1} + \\frac{3}{1.585} + \\frac{7}{2.0} = 0 + 1.893 + 3.500 = 5.393$$
$$\\text{NDCG@3} = \\frac{5.393}{8.893} = \\mathbf{0.606}$$
Putting the irrelevant item \`C\` in slot #1 immediately costs nearly 40% of achievable NDCG!`,
      },
    ],
    exam: [
      {
        question: "Why does a Two-Tower architecture keep user and item towers completely separate until the final dot product?",
        answer: "Separating the towers allows all 50M item embeddings to be precomputed offline and indexed in an Approximate Nearest Neighbor (ANN) index, enabling sub-10ms top-K retrieval at serving time.",
      },
      {
        question: "Why is NDCG@10 preferred over RMSE for production recommenders?",
        answer: "Users only interact with the top few ranked items; RMSE penalizes errors equally across irrelevant tail items, whereas NDCG@10 focuses strictly on top-of-list ordering quality.",
      },
      {
        question: 'Why does popularity-biased negative sampling hurt two-tower retrieval models, and how does log-Q correction fix it?',
        answer: 'In-batch negative sampling draws negatives proportional to item popularity $Q(i)$, so popular items are repeatedly pushed down as negatives far more often than rare items — depressing their scores. Adding $-\\log Q(i)$ to the logits during training (**sampled softmax / log-Q correction**) cancels the sampling bias so the learned dot product $u^\\top v_i$ recovers true unbiased item affinity.',
      },
    ],
    cheat: [
      "Split large-scale RecSys into Retrieval (Two-Tower + ANN) -> Ranking (GBDT/Deep) -> Diversity Re-rank.",
      "Evaluate retrieval with Recall@K and ranking with NDCG@K / MAP@K.",
      "Always split recommender evaluations chronologically, never randomly.",
      "Solve cold-start using content/metadata towers + small bandit exploration slots.",

      'Trap to avoid — Evaluating recommenders with random interaction splits instead of temporal splits ("predict next week\'s clicks from past clicks") — random splits leak future trends.',

      'Separating the towers allows all 50M item embeddings to be precomputed offline and indexed in an Approximate Nearest Neighbor (ANN) index, enabling sub-10ms.',
    ],
    recap: `Production recommenders combine vector-space retrieval for speed with rich feature rankers for precision, evaluated strictly on top-K chronological ranking metrics.`,
    code: {
      title: "Computing NDCG@K in NumPy",
      language: "python",
      code: `import numpy as np

def ndcg_at_k(relevances: list[float], k: int) -> float:
    rel = np.asarray(relevances[:k], dtype=float)
    discounts = np.log2(np.arange(2, len(rel) + 2))
    dcg = float(np.sum(rel / discounts))
    ideal = np.sort(relevances)[::-1][:k]
    idcg = float(np.sum(ideal / discounts[: len(ideal)]))
    return dcg / idcg if idcg > 0 else 0.0

print("NDCG@3:", round(ndcg_at_k([3, 0, 1], 3), 4))`,
      explanation: "Implements exact Normalized Discounted Cumulative Gain at rank K.",
    },
    diagram: {
      title: "Learning Recommender Systems Basics — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  User["User Request"] --> Ret["Stage 1: Two-Tower ANN (50M -> 500)"]
  Ret --> Rank["Stage 2: Rich Ranker (500 -> 50)"]
  Rank --> Rerank["Stage 3: Diversity + Freshness Rules -> Top 10"]`,
    },
  },

  "ai-ml-classical-machine-learning-time-series-forecasting": {
    intro: `Forecasting demand, server traffic, or energy load breaks the #1 assumption of standard ML: **rows are NOT independent and identically distributed (i.i.d.)**. Today depends on yesterday, weekly seasonality repeats every 7 days, and shuffling rows randomly into train and test lets your model peek into tomorrow!

| Forecasting component | What it captures | Example |
|---|---|---|
| Trend $T_t$ | Long-term growth or decline | +12% YoY active users |
| Seasonality $S_t$ | Fixed-period cycles | Weekend spikes, December retail surge |
| Exogenous / Lags | Promotions, holidays, \`y_{t-1}, y_{t-7}\` | Black Friday + trailing 7-day rolling mean |`,
    prereq: `SQL/Pandas lag features and regression metrics.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Walk-forward CV | Train on \`[0..T]\`, test on \`[T+1..T+H]\`, roll forward | Never use random K-Fold on time series! |
| Horizon $H$ | Know predicting $t+1$ is very different from $t+30$ | Only use lags $\\ge H$ (or recursive forecasting) |`,
    foundations: `### Beat the Seasonal Naive Baseline First

Before training LightGBM, Prophet, or a Transformer, compute **Seasonal Naive**: $\\hat{y}_t = y_{t-7}$ (last week's exact value). If your fancy neural forecaster can't beat last week's number on walk-forward **MASE / WAPE**, don't ship it!

### Stationarity, Autocorrelation & Forecast Error Metrics

A time series $\\{y_t\\}$ is **weakly stationary** if its mean $\\mathbb{E}[y_t] = \\mu$, variance $\\text{Var}(y_t) = \\sigma^2$, and autocovariance $\\text{Cov}(y_t, y_{t-h}) = \\gamma(h)$ depend only on lag $h$, never on calendar time $t$. Non-stationary trends are stabilized via **differencing** ($\\Delta y_t = y_t - y_{t-1}$ or seasonal $\\Delta_s y_t = y_t - y_{t-s}$).

**Why MAPE fails in retail forecasting (use WAPE or MASE instead):**
$$\\text{MAPE} = \\frac{1}{n}\\sum_t \\left|\\frac{y_t - \\hat{y}_t}{y_t}\\right|$$
Whenever actual demand $y_t = 0$ (stockouts, slow SKUs), MAPE divides by zero! **WAPE** ($\\frac{\\sum |y_t - \\hat{y}_t|}{\\sum |y_t|}$) weights errors by volume, and **Pinball (Quantile) Loss** trains probabilistic intervals ($P_{10}, P_{50}, P_{90}$) directly:
$$\\rho_q(y, \\hat{y}) = \\max\\big(q(y - \\hat{y}), \\; (q - 1)(y - \\hat{y})\\big)$$`,
    concepts: [
      {
        title: "Preventing look-ahead leakage in lag & rolling features",
        body: `When forecasting 7 days ahead ($H = 7$), \`lag_1\` ($y_{t-1}$) does not exist at prediction time! Every lag and rolling feature must respect the exact forecast horizon $H$, and every validation fold must be strictly chronological.

\`\`\`widget
{"kind":"datapipeline","preset":"leakage"}
\`\`\`

**Predict → Test → Explain.** Look-ahead leakage is the time-series twin of preprocessing leakage — offline error looks near-zero while live forecasts fall apart on day 1.

> **Common traps.** Using **MAPE** ($\\frac{1}{n}\\sum |y - \\hat{y}|/|y|$) when actual demand can be \`0\` (division by zero!) or tiny (\`1\` vs \`2\` = 100% error!). Use **WAPE** ($\\frac{\\sum |y - \\hat{y}|}{\\sum |y|}$) or **Pinball (Quantile) Loss** instead.`,
      },
      {
        title: "Probabilistic forecasts (P10 / P50 / P90) for inventory & capacity",
        body: `A point forecast ("demand = 100") tells you nothing about stockout risk. Training quantile models (e.g., LightGBM with \`objective='quantile'\` at $\\alpha = 0.1, 0.5, 0.9$) directly produces calibrated prediction intervals so supply chains can stock to P90.`,
      },
      {
        title: "Rolling-origin cross-validation and horizon-specific lag features",
        body: `Random K-Fold destroys temporal causality by letting Tuesday predict Monday! Always validate with **expanding or sliding rolling-origin splits** matching your true forecast horizon $H$, and ensure every lag and rolling-mean feature uses strictly timestamps $\\le t - H$ so zero future values leak across the forecast boundary.`,
      },
    ],
    worked: [
      {
        title: "Fixing a tree forecaster that flatlined on a growing SaaS metric",
        body: `**Problem.** GBDT trained on raw daily revenue plateaued at last year's max value during Q4 growth.

**Fix.** Predict day-over-day log-growth $\\Delta_t = \\log(y_t / y_{t-7})$ instead of raw $y_t$, then reconstruct $\\hat{y}_t = y_{t-7} e^{\\hat{\\Delta}_t}$. Now the tree extrapolates growth cleanly!`,
      },
      {
        title: 'Why recursive multi-step forecasting drifts vs. direct horizon models',
        body: `**Task.** Forecast daily electricity load for the next 7 days ($h = 1, \\dots, 7$).
- **Recursive strategy:** Train one 1-step model $\\hat{y}_{t+1} = f(y_t, y_{t-1}, \\dots)$, then feed $\\hat{y}_{t+1}$ back as input to predict $\\hat{y}_{t+2}$. Any 4% error at $h=1$ compounds exponentially across $h=2 \\dots 7$, and lag features become out-of-distribution (predicted values are smoother than real noisy values).
- **Direct strategy:** Train a horizon-conditioned model $\\hat{y}_{t+h} = f(x_t, h)$ using only features known at forecast origin $t$ (plus known future calendar/holiday/weather forecasts). Zero error compounding across horizons!`,
      },
    ],
    exam: [
      {
        question: "Why is random K-Fold cross-validation invalid for time-series forecasting?",
        answer: "Random splitting places neighboring days `t-1` and `t+1` in the training set while testing on `t`, allowing the model to interpolate from the future instead of genuinely forecasting forward.",
      },
      {
        question: "Why is WAPE or Pinball Loss preferred over MAPE for retail SKU demand forecasting?",
        answer: "MAPE divides by `|y_t|`, exploding to infinity on zero-sale days and heavily distorting small-volume items. WAPE weights errors by total volume safely, and Pinball loss directly optimizes asymmetric stockout/overstock quantiles.",
      },
      {
        question: 'Why does standard random K-fold cross-validation produce wildly optimistic accuracy on time-series data?',
        answer: 'Adjacent timestamps $y_{t-1}, y_t, y_{t+1}$ are strongly autocorrelated. Random splitting places $y_{t-1}$ and $y_{t+1}$ in the training set while testing on $y_t$, turning a hard **extrapolation** problem (predicting the future) into trivial **interpolation** between known neighbors. Always evaluate with expanding-window or rolling-origin walk-forward splits with a purge gap if labels overlap.',
      },
    ],
    cheat: [
      "Always validate chronologically via expanding/rolling walk-forward splits.",
      "Benchmark against Seasonal Naive ($\\hat{y}_t = y_{t-7}$) on Day 1.",
      "Respect horizon $H$: never feed lags $< H$ for direct $H$-step forecasts.",
      "Avoid MAPE on zero/low-count series; prefer WAPE, MASE, or Quantile Pinball loss.",
      "Detrend or predict ratios/differences when using tree models on trending series.",

      'Trap to avoid — Using **MAPE** ($\\frac{1}{n}\\sum |y - \\hat{y}|/|y|$) when actual demand can be 0 (division by zero!) or tiny (1 vs 2 = 100% error!).',
    ],
    recap: `Reliable forecasting respects the arrow of time: walk-forward validation, horizon-safe lags, seasonal-naive baselines, and probabilistic quantile intervals.`,
    code: {
      title: "Walk-forward expanding split & WAPE evaluation",
      language: "python",
      code: `import numpy as np

def wape(y_true, y_pred) -> float:
    y_true, y_pred = np.asarray(y_true), np.asarray(y_pred)
    return float(np.sum(np.abs(y_true - y_pred)) / max(1e-9, np.sum(np.abs(y_true))))

# Seasonal naive (7-day lag) baseline check
y = np.array([10, 12, 15, 11, 14, 22, 25, 11, 13, 16, 10, 15, 24, 26], dtype=float)
print("Seasonal naive WAPE:", round(wape(y[7:], y[:-7]), 4))`,
      explanation: "Evaluates the 7-day seasonal naive baseline cleanly using volume-weighted WAPE.",
    },
    diagram: {
      title: "Learning Time Series Forecasting — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Hist["Past History <= t0"] --> Lags["Horizon-Safe Lags + Calendar"]
  Lags --> Model["Global GBDT / Quantile Forecaster"]
  Model --> Int["P10 / P50 / P90 Forecast over (t0, t0+H]"]`,
    },
  },

  "ai-ml-classical-machine-learning-support-vector-machines-and-kernel-methods-in-depth": {
    intro: `Logistic regression finds *a* separating hyperplane; a **Support Vector Machine (SVM)** finds the **widest possible street** (maximum margin) between two classes. Even more remarkably, via the **kernel trick**, SVMs learn smooth nonlinear boundaries in infinite-dimensional feature spaces without ever computing a single coordinate in that space!

| SVM knob | Geometric effect | What happens if extreme |
|---|---|---|
| Margin width $\\!2/\\Vert w\\Vert$ | Robustness to input perturbation | Larger margin = lower variance |
| Soft-margin $C$ | Penalty on margin violations | Huge $C$ overfits outliers; tiny $C$ underfits |
| RBF bandwidth $\\gamma$ | Radius of each support vector's influence | Huge $\\gamma$ creates spiky islands around points |`,
    prereq: `Dot products, hyperplanes, and feature standardization.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Hinge loss | $\\max(0, 1 - y_i (w^\\top x_i + b))$ for $y_i \\in \\{-1, +1\\}$ | Zero loss once safely past the margin ($\\ge 1$) |`,
    foundations: `### The Kernel Trick in One Line

Because the dual SVM solution depends **only on pairwise dot products** $x_i^\\top x_j$, replacing $x_i^\\top x_j$ with a valid positive-definite kernel $K(x_i, x_j) = \\phi(x_i)^\\top \\phi(x_j)$ — such as the Gaussian RBF kernel $K(x, z) = \\exp(-\\gamma \\|x - z\\|_2^2)$ — computes exact inner products in an infinite-dimensional space in $O(d)$ time!

### Primal-Dual Margin Maximization & the Kernel Trick

A hard-margin SVM maximizes geometric margin $\\frac{2}{\\|w\\|_2}$ between classes $y_i \\in \\{-1, +1\\}$, equivalently solving the convex quadratic program:
$$\\min_{w, b, \\xi} \\; \\frac{1}{2}\\|w\\|_2^2 + C \\sum_{i=1}^n \\xi_i \\quad \\text{s.t.} \\quad y_i(w^\\top x_i + b) \\ge 1 - \\xi_i, \\;\\; \\xi_i \\ge 0$$

Taking the **Lagrangian dual** reveals two profound properties:
1. **Sparsity (Support Vectors):** $w = \\sum_{i=1}^n \\alpha_i y_i x_i$, where $\\alpha_i > 0$ **only** for points on or inside the margin! Deleting 90% of well-classified interior points does not move the hyperplane by a millimeter.
2. **Kernel Trick:** Both the dual objective and test prediction $\\sum_i \\alpha_i y_i K(x_i, x) + b$ depend **exclusively** on inner products $\\langle \\phi(x_i), \\phi(x_j) \\rangle = K(x_i, x_j)$. The RBF kernel $K(x, x') = \\exp(-\\gamma \\|x - x'\\|_2^2)$ computes exact inner products in an **infinite-dimensional** Hilbert space in $O(d)$ time!`,
    concepts: [
      {
        title: "Maximum margin geometry, support vectors, and scaling",
        body: `Only the handful of points sitting on or inside the margin (**support vectors**) determine the hyperplane; moving points far from the boundary changes nothing! Because RBF kernels depend directly on Euclidean distances $\\|x - z\\|_2^2$, **unstandardized features completely break RBF SVMs** — always put \`StandardScaler()\` first.

\`\`\`widget
{"kind":"treesensemble","preset":"boost"}
\`\`\`

**Predict → Test → Explain.** Just like tuning tree complexity in boosting, tuning $(C, \\gamma)$ walks the bias–variance curve: low $C$/$\\gamma$ gives smooth underfit boundaries, while extreme $C$/$\\gamma$ memorizes training points at the expense of validation error.

> **Common traps.** Training a kernel SVM on $N = 500{,}000$ rows! Exact kernel SVM builds an $N \\times N$ Gram matrix ($O(N^2)$ memory, $O(N^3)$ time). Above ~50K rows, switch to \`LinearSVC\`, Random Fourier Features, or GBDTs.`,
      },
      {
        title: "Calibration: SVM margins are NOT probabilities",
        body: `Raw SVM decision scores $w^\\top x + b$ measure signed distance from the boundary, not calibrated probabilities. Wrap with Platt scaling (\`CalibratedClassifierCV\`) whenever downstream systems need probabilities.`,
      },
      {
        title: "Scaling limits of kernel SVMs ($O(N^2)$–$O(N^3)$) and practical alternatives",
        body: `Exact RBF-kernel SVMs compute an $N \\times N$ Gram matrix, becoming painfully slow above ~50,000 rows. For large datasets, use linear SVMs (\`LinearSVC\` / SGD) paired with **Random Fourier Features (RFF)** or Nyström kernel approximations to get nonlinear RBF boundaries in $O(N \\cdot D)$ linear time!`,
      },
    ],
    worked: [
      {
        title: "Diagnosing an RBF SVM with 100% train accuracy and 52% val accuracy",
        body: `**Diagnosis.** \`gamma = 100\` shrank each RBF bump to a tiny needle around each training point, memorizing training labels with zero generalization between points.

**Fix.** Standardize features and log-sweep \`C\` in \`[0.1, 1, 10]\` and \`gamma='scale'\`, restoring smooth margins and lifting validation accuracy to 91%.`,
      },
      {
        title: 'Verifying the polynomial kernel trick on 2D inputs by hand',
        body: `**Goal.** Show $K(x, z) = (x^\\top z)^2$ equals an explicit dot product $\\phi(x)^\\top \\phi(z)$ in $\\mathbb{R}^3$.

**Expansion.** For $x = (x_1, x_2)$ and $z = (z_1, z_2)$:
$$(x_1 z_1 + x_2 z_2)^2 = x_1^2 z_1^2 + 2 x_1 x_2 z_1 z_2 + x_2^2 z_2^2$$
Define $\\phi(x) = (x_1^2, \\sqrt{2}\\, x_1 x_2, x_2^2)$. Then $\\phi(x)^\\top \\phi(z) = (x^\\top z)^2$ identically!

**Scaling payoff.** For $d = 1{,}000$ features and degree $p = 3$, explicitly constructing $\\phi(x)$ creates $\\binom{1003}{3} \\approx \\mathbf{1.67 \\times 10^8}$ dimensions per sample, whereas evaluating $(x^\\top z + 1)^3$ takes only **1,000 multiplications**.`,
      },
    ],
    exam: [
      {
        question: "Why do exact kernel SVMs struggle to scale past ~50,000–100,000 training rows?",
        answer: "Dual kernel optimization requires evaluating and caching pairwise kernel entries $K(x_i, x_j)$ across $O(N^2)$ pairs, resulting in $O(N^2)$ to $O(N^3)$ training time.",
      },
      {
        question: "What happens geometrically as you increase RBF $\\gamma$ to a very large number?",
        answer: "The Gaussian kernel radius $\\!1/\\sqrt{2\\gamma}$ shrinks toward zero, so each support vector only influences an isolated island around itself — causing severe overfitting.",
      },
      {
        question: 'In an RBF-kernel SVM, what happens geometrically to the decision boundary when $\\gamma$ is set extremely large (e.g., $\\gamma = 1000$)?',
        answer: 'Because $K(x, x\') = \\exp(-\\gamma \\|x - x\'\\|^2)$, a huge $\\gamma$ makes the Gaussian bump around each support vector razor-thin: $K(x, x\') \\approx 0$ unless $x$ is practically identical to $x\'$. The SVM memorizes tiny isolated islands around every training point (100% training accuracy, severe overfitting, poor generalization).',
      },
    ],
    cheat: [
      "SVMs maximize margin $\\!2/\\|w\\|$ using hinge loss; only support vectors define the boundary.",
      "Always standardize features before RBF/polynomial SVMs.",
      "High $C$ or high $\\gamma$ -> low bias, high variance (overfitting).",
      "Kernel SVMs scale poorly ($O(N^2\\text{--}N^3)$); use `LinearSVC` or GBDTs for $N > 50\\text{K}$.",
      "Calibrate SVM scores (Platt scaling) before treating outputs as probabilities.",

      'Trap to avoid — Training a kernel SVM on $N = 500{,}000$ rows!',
    ],
    recap: `SVMs remain formidable on clean, small-to-medium high-dimensional datasets (bioinformatics, text embeddings) when properly standardized, tuned on $(C, \\gamma)$, and calibrated.`,
    code: {
      title: "Standardized RBF SVM with probability calibration",
      language: "python",
      code: `from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
from sklearn.calibration import CalibratedClassifierCV

base_svm = make_pipeline(StandardScaler(), SVC(kernel="rbf", C=1.0, gamma="scale"))
calibrated_svm = CalibratedClassifierCV(base_svm, method="sigmoid", cv=5)`,
      explanation: "Pairs mandatory standardization with out-of-fold Platt scaling so outputs are well-calibrated probabilities.",
    },
    diagram: {
      title: "Kernel Methods In Depth — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  X["Standardized x"] --> Kern["Kernel K(x, x_i) (RBF / Linear)"]
  Kern --> Margin["Max-Margin Support Vectors"]
  Margin --> Cal["Platt Calibration -> Probability"]`,
    },
  },

  "ai-ml-classical-machine-learning-gradient-boosting-in-depth-xgboost-lightgbm-and-catboost": {
    intro: `If you had to bet your career on one model family for structured tabular data, **Gradient Boosted Decision Trees (XGBoost, LightGBM, CatBoost)** win by a landslide. Rather than averaging independent trees like Random Forest, GBDTs perform **gradient descent in function space**, fitting each new shallow tree to the first- and second-order derivatives ($g_i, h_i$) of any differentiable loss!

| Engine | Signature innovation | When it shines |
|---|---|---|
| **XGBoost** | Second-order Newton leaf weights + $L_2$ leaf penalty $\\lambda$ | Rock-solid all-rounder & custom losses |
| **LightGBM** | Histogram binning + leaf-wise growth | 5–10× faster on $\\!10^6+$ rows |
| **CatBoost** | Oblivious (symmetric) trees + ordered target stats | Categorical-heavy tables with minimal tuning |`,
    prereq: `Decision trees, gradients, and Hessians.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Second-order Taylor step | Know Newton step uses $-g / (h + \\lambda)$ | Exact leaf weight formula inside XGBoost/LightGBM! |`,
    foundations: `### The Exact XGBoost Leaf Weight Formula

For every sample $i$ in leaf $j$, compute gradient $g_i = \\partial_{\\hat{y}} \\ell(y_i, \\hat{y}_i)$ and Hessian $h_i = \\partial^2_{\\hat{y}} \\ell(y_i, \\hat{y}_i)$. The optimal regularized leaf value is:
$$w_j^* = -\\frac{\\sum_{i \\in I_j} g_i}{\\sum_{i \\in I_j} h_i + \\lambda}$$
And every tree is shrunk by a small learning rate $\\eta \\in [0.01, 0.1]$ (\`F_m = F_{m-1} + eta * tree_m\`) so no single tree overreacts to noise!

### Second-Order Newton Boosting (Exact XGBoost Leaf Formula)

At boosting round $t$, XGBoost approximates the loss $\\mathcal{L}(y_i, \\hat{y}_i^{(t-1)} + f_t(x_i))$ with a **second-order Taylor expansion** using per-sample gradient $g_i = \\partial_{\\hat{y}} \\ell$ and Hessian $h_i = \\partial_{\\hat{y}}^2 \\ell$:
$$\\tilde{\\mathcal{L}}^{(t)} \\approx \\sum_{i=1}^n \\left[ g_i f_t(x_i) + \\frac{1}{2} h_i f_t(x_i)^2 \\right] + \\gamma T + \\frac{1}{2} \\lambda \\sum_{j=1}^T w_j^2$$

Setting the derivative with respect to leaf weight $w_j$ to zero yields the exact closed-form **optimal leaf value** and **split gain**:
$$w_j^* = -\\frac{\\sum_{i \\in I_j} g_i}{\\sum_{i \\in I_j} h_i + \\lambda}, \\qquad \\text{Gain} = \\frac{1}{2}\\left[\\frac{G_L^2}{H_L + \\lambda} + \\frac{G_R^2}{H_R + \\lambda} - \\frac{(G_L + G_R)^2}{H_L + H_R + \\lambda}\\right] - \\gamma$$
If $\\text{Gain} \\le 0$ (improvement doesn't pay the complexity toll $\\gamma$), the split is pruned automatically!`,
    concepts: [
      {
        title: "Newton boosting, shrinkage, and early stopping",
        body: `Lowering learning rate $\\eta$ from $0.3 \\to 0.03$ while increasing tree count with validation **early stopping** almost always improves generalization. Control overfitting via \`max_depth\` / \`num_leaves\`, \`min_child_weight\`, \`colsample_bytree\`, and \`reg_lambda\`.

\`\`\`widget
{"kind":"treesensemble","preset":"boost"}
\`\`\`

**Predict → Test → Explain.** Select **GBDT / XGBoost** and drag tree count from 10 to 200. Watch validation error drop rapidly below Random Forest, then creep back up past ~100 trees — proving why early stopping is non-negotiable for boosting!

> **Common traps.** Setting \`num_leaves = 255\` with \`max_depth = -1\` in LightGBM on a small 5,000-row dataset — leaf-wise growth rapidly memorizes tiny noise pockets! Constrain \`num_leaves <= 31\` and \`min_child_samples >= 20\`.`,
      },
      {
        title: "Histogram binning and native missing-value routing",
        body: `Instead of sorting every continuous feature at every split ($O(N \\log N)$), histogram GBDTs bucket values into 255 quantile bins once — slashing memory and speed by 10×. Even better, GBDTs learn the **optimal default direction (left or right) for \`NaN\` at every single node** directly from data!`,
      },
      {
        title: "Leaf-wise vs depth-wise growth and monotonic constraints",
        body: `XGBoost grows trees level-by-level (balanced depth), whereas LightGBM grows **leaf-wise** (splitting whichever single leaf reduces loss most—faster and sharper, but requires tuning \`min_child_samples\` and \`num_leaves\` to prevent overfitting small data). In regulated finance or pricing, pass explicit \`monotone_constraints\` so predictions obey domain physics.`,
      },
    ],
    worked: [
      {
        title: "Tuning LightGBM systematically in 4 steps (no blind 10,000-run grid search)",
        body: `1) Fix \`learning_rate=0.05\` and use \`early_stopping_rounds=50\` to find natural tree count.
2) Tune complexity (\`num_leaves\` 15–63, \`min_child_samples\` 20–100).
3) Add stochasticity (\`subsample=0.8\`, \`colsample_bytree=0.8\`) + \`reg_lambda\`.
4) Lower \`learning_rate=0.01–0.02\` and retrain with early stopping for final +0.3–1% lift.`,
      },
      {
        title: 'Hand-computing an XGBoost leaf weight and split gain for binary log-loss',
        body: `**Setup.** A node has 4 samples with current predicted probability $p_i = 0.5$ (so $h_i = p_i(1-p_i) = 0.25$ for all 4) and labels $y = [1, 1, 0, 0]$. Gradients $g_i = p_i - y_i = [-0.5, -0.5, +0.5, +0.5]$. Regularization $\\lambda = 1.0, \\gamma = 0.1$.

**Parent:** $G = 0$, $H = 1.0 \\implies \\frac{G^2}{H + \\lambda} = 0$.

**Perfect split** into Left ($y=[1,1]$: $G_L = -1.0, H_L = 0.5$) and Right ($y=[0,0]$: $G_R = +1.0, H_R = 0.5$):
$$\\text{Gain} = \\frac{1}{2}\\left[\\frac{(-1)^2}{1.5} + \\frac{1^2}{1.5} - 0\\right] - 0.1 = 0.667 - 0.1 = \\mathbf{0.567} > 0$$
**Optimal leaf weights:** $w_L^* = -\\frac{-1.0}{1.5} = +0.667$, $w_R^* = -\\frac{+1.0}{1.5} = -0.667$. With learning rate $\\eta = 0.1$, log-odds shift by $\\pm 0.0667$.`,
      },
    ],
    exam: [
      {
        question: "Why does XGBoost use both first-order gradients $g_i$ and second-order Hessians $h_i$ when computing leaf weights?",
        answer: "Using a second-order Taylor approximation yields closed-form Newton leaf weights $w^* = -\\sum g_i / (\\sum h_i + \\lambda)$ that automatically adapt step size to local loss curvature and support any smooth custom loss cleanly.",
      },
      {
        question: "Why do you usually leave `NaN` untouched for XGBoost/LightGBM/CatBoost instead of mean-imputing?",
        answer: "Modern GBDTs evaluate sending `NaN` left vs right at every split and learn the exact loss-minimizing default path, preserving informative missingness without inventing fake values.",
      },
      {
        question: 'Why does LightGBM grow trees leaf-wise (best-first) instead of level-wise, and what hyperparameter prevents it from overfitting on small datasets?',
        answer: 'Leaf-wise growth always splits the single leaf with the largest loss reduction, achieving lower loss with fewer splits than level-wise growth. On small datasets (<10K rows), however, it can chase deep narrow branches and overfit — which you control directly by capping `max_depth`, `num_leaves` (keeping `num_leaves < 2^max_depth`), and `min_child_samples`.',
      },
    ],
    cheat: [
      "XGBoost leaf weight: $w_j^* = -\\sum g_i / (\\sum h_i + \\lambda)$.",
      "Always pair small `learning_rate` (0.01–0.05) with validation early stopping.",
      "Leave `NaN` native for GBDTs — they learn optimal missing-value routing per split.",
      "LightGBM leaf-wise growth is super fast but needs `num_leaves` & `min_child_samples` caps.",
      "Use CatBoost out of the box when high-cardinality categorical columns dominate.",

      'Trap to avoid — Setting `num_leaves = 255` with `max_depth = -1` in LightGBM on a small 5,000-row dataset — leaf-wise growth rapidly memorizes tiny noise pockets!',
    ],
    recap: `GBDTs are the reigning champions of tabular ML: second-order Newton splits, histogram speed, native missing-value handling, and disciplined regularization + early stopping.`,
    code: {
      title: "Regularized Histogram GBDT with early stopping",
      language: "python",
      code: `from sklearn.ensemble import HistGradientBoostingClassifier

model = HistGradientBoostingClassifier(
    loss="log_loss",
    learning_rate=0.03,
    max_iter=1000,
    max_leaf_nodes=31,
    min_samples_leaf=30,
    l2_regularization=1.0,
    early_stopping=True,
    n_iter_no_change=40,
    random_state=42,
)`,
      explanation: "Configures a well-regularized, histogram-based GBDT with L2 leaf penalty and early stopping.",
    },
    diagram: {
      title: "Xgboost Lightgbm And Catboost — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Init["F_0 = log-odds prior"] --> Grad["Compute g_i, h_i on Current Preds"]
  Grad --> Tree["Fit Shallow Tree -> Newton Leaf Weights"]
  Tree --> Upd["F_m = F_{m-1} + eta * Tree_m (Early Stop on Val)"]`,
    },
  },

  "ai-ml-classical-machine-learning-imbalanced-data-and-cost-sensitive-learning": {
    intro: `In fraud (0.2% positive), rare disease screening (0.5%), and ad clicks (1%), a dumb model that predicts "negative" 100% of the time scores **99.8% accuracy** and catches **zero** real cases. Worse, blindly reaching for SMOTE oversampling often **hurts** modern GBDTs by wrecking probability calibration!

| Lever | What it changes | Calibration impact |
|---|---|---|
| Tune threshold $\\tau^*$ | Decision boundary only | **Preserves exact calibration!** |
| \`class_weight\` / focal loss | Gradients during training | Shifts probabilities -> must recalibrate! |
| Undersampling / SMOTE | Training data distribution | Destroys prior -> requires log-odds shift |`,
    prereq: `Bayes' theorem, PR-AUC, and expected-cost thresholds.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Prior log-odds shift | Know resampling changes the base rate $\\pi$ | Correct via $\\text{logit}(p_{\\text{true}}) = \\text{logit}(p_{\\text{bal}}) - \\ln\\frac{\\pi_{\\text{bal}}(1-\\pi_{\\text{true}})}{\\pi_{\\text{true}}(1-\\pi_{\\text{bal}})}$ |`,
    foundations: `### The Modern Imbalanced-ML Playbook (In Order!)

1. **Train on the real natural distribution first** with proper scoring loss (Log-Loss) and evaluate **PR-AUC** + **Expected Cost**.
2. **Move the decision threshold $\\tau^*$** (not the training data!) to match $C_{\\text{FP}}$ vs $C_{\\text{FN}}$.
3. **Only if positives are ultra-rare (<0.1%) or dataset is huge**, downsample negatives for speed — and **always apply the exact Bayes log-odds correction** afterward so probabilities stay true!

### Prior Shift Correction & Calibration Under Class Imbalance

Suppose true positive prevalence is $\\pi = 0.005$ (0.5%), and you downsample negatives so the training set has artificial prevalence $\\pi_{\\text{train}} = 0.50$. Your model's raw output $q(x)$ is **severely miscalibrated**! Bayes' theorem gives the exact **log-odds prior shift correction**:
$$\\text{logit}\\big(p_{\\text{true}}(x)\\big) = \\text{logit}\\big(q(x)\\big) + \\log\\!\\left(\\frac{\\pi}{1 - \\pi}\\right) - \\log\\!\\left(\\frac{\\pi_{\\text{train}}}{1 - \\pi_{\\text{train}}}\\right)$$

**Why threshold tuning + calibration usually beats SMOTE:**
- **SMOTE** interpolates linearly between minority neighbors — in high-dimensional tabular or multimodal spaces, linear midpoints often land inside the majority class, injecting synthetic label noise and destroying probability calibration.
- Training on the **real distribution** (with focal/class-weighted loss if needed), calibrating with **Isotonic Regression or Platt Scaling** on a held-out calibration split, and setting the **Bayes-optimal cost threshold** $\\tau^* = \\frac{C_{\\text{FP}}}{C_{\\text{FP}} + C_{\\text{FN}}}$ preserves true probabilities for downstream expected-value math.`,
    concepts: [
      {
        title: "Threshold optimization beats blind SMOTE",
        body: `Recent empirical benchmarks show that on tabular data with calibrated models (LightGBM/XGBoost/Logistic Regression), **tuning the decision threshold on untouched natural data** matches or beats SMOTE while keeping probabilities calibrated and avoiding synthetic boundary artifacts.

\`\`\`widget
{"kind":"mlmetrics","preset":"cost"}
\`\`\`

**Predict → Test → Explain.** Drag both the decision threshold $\\tau$ and the missed-fraud cost $\$FN$. Watch how shifting $\\tau$ optimizes dollar loss cleanly without distorting a single training row!

> **Common traps.** Using \`class_weight='balanced'\` **and** keeping the default \`0.50\` threshold **and** displaying raw predicted probabilities to users — the displayed "85% risk" might actually be 4% real-world risk!`,
      },
      {
        title: "Focal loss for extreme object-detection & rare-class imbalance",
        body: `In dense vision detectors (100,000 background boxes vs 3 objects), easy negatives overwhelm gradients. **Focal Loss** $-(1 - p_t)^\\gamma \\log(p_t)$ down-weights easy well-classified examples ($p_t \\approx 0.99$) by $\\!100\\times$ so training focuses on hard boundary cases.`,
      },
      {
        title: "Probability recalibration after oversampling or class weighting",
        body: `Downsampling the majority class or applying SMOTE shifts predicted probabilities sharply upward—ruining expected-value math (\`p * amount\`)! Either train on the natural distribution with cost-aware thresholds, or apply **prior-odds log-odds correction** / Platt scaling so deployed probabilities reflect true real-world prevalence.`,
      },
    ],
    worked: [
      {
        title: "Restoring true probabilities after 10× negative downsampling",
        body: `**Setup.** True fraud rate is 0.5%; you downsample negatives $\\!10\\times$ so training rate is $\\approx 4.78\\%$. Model outputs $p_s = 0.50$ ($\\text{logit} = 0$).

**Bayes correction.** Subtract $\\ln(10) = 2.3026 \\implies \\text{logit}_{\\text{true}} = -2.3026 \\implies p_{\\text{true}} = \\sigma(-2.3026) = \\mathbf{9.1\\%}$. Exact calibration restored in one line!`,
      },
      {
        title: 'Recalibrating a downsampled fraud classifier back to true probabilities',
        body: `**Setup.** True fraud rate $\\pi = 0.01$; training set was 1:1 balanced ($\\pi_{\\text{train}} = 0.50$). For a transaction, the model outputs raw score $q = 0.80$.

**Step 1 (Raw log-odds).** $\\text{logit}(0.80) = \\ln(0.80 / 0.20) = +1.386$.

**Step 2 (Prior shift offset).** $\\ln(0.01 / 0.99) - \\ln(0.50 / 0.50) = -4.595 - 0 = -4.595$.

**Step 3 (True probability).** $\\text{logit}(p_{\\text{true}}) = 1.386 - 4.595 = -3.209 \\implies p_{\\text{true}} = \\sigma(-3.209) = \\mathbf{0.0388}$ (3.9% true fraud risk — NOT 80%!).

**Impact.** Treating raw 0.80 as a real probability would overestimate expected fraud loss by **20×**!`,
      },
    ],
    exam: [
      {
        question: "Why should you prefer tuning the decision threshold over SMOTE as your first move on imbalanced tabular data?",
        answer: "Threshold tuning directly optimizes asymmetric business costs while preserving true probability calibration and avoiding synthetic interpolation noise in high-dimensional or categorical feature spaces.",
      },
      {
        question: "How does Focal Loss help when easy negatives outnumber positives 10,000-to-1?",
        answer: "Multiplying cross-entropy by $(1 - p_t)^\\gamma$ (e.g., $\\gamma=2$) drives the gradient of easy negatives ($p_t \\approx 0.99$) near zero so hard positives and ambiguous negatives dominate weight updates.",
      },
      {
        question: 'What does the Brier Score measure that ROC-AUC completely ignores, and how can a model have 0.98 ROC-AUC yet a terrible Brier Score?',
        answer: 'ROC-AUC is purely a **rank-order metric** — multiplying all predicted probabilities by 0.01 or applying any monotonic transform leaves ROC-AUC 100% unchanged. The **Brier Score** ($\\frac{1}{n}\\sum (p_i - y_i)^2$) measures **proper probability calibration** (whether events predicted at 0.30 actually occur 30% of the time). A model outputting 0.99 for all positives and 0.95 for all negatives has perfect 1.00 ROC-AUC but awful Brier Score and broken expected-cost decisions.',
      },
    ],
    cheat: [
      "Never use raw accuracy on imbalanced data — use PR-AUC & Expected Cost.",
      "Step 1: Train on natural distribution + tune decision threshold $\\tau^*$.",
      "If you downsample negatives by factor $k$, subtract $\\ln(k)$ from predicted logits.",
      "Never run SMOTE before CV splitting (causes massive leakage).",
      "Use Focal Loss when extreme easy-negative counts drown out hard gradients.",

      'Trap to avoid — Using `class_weight=\'balanced\'` **and** keeping the default 0.50 threshold **and** displaying raw predicted probabilities to users — the displayed "85% risk".',
    ],
    recap: `Imbalanced learning is mostly a decision-theory and calibration problem: train honestly on natural priors, measure PR-AUC and dollar cost, move the threshold, and apply exact log-odds correction whenever you resample.`,
    code: {
      title: "Exact Bayes prior-shift calibration after negative downsampling",
      language: "python",
      code: `import numpy as np

def recalibrate_downsampled(p_sampled: np.ndarray, neg_keep_rate: float) -> np.ndarray:
    p = np.clip(p_sampled, 1e-7, 1.0 - 1e-7)
    logit = np.log(p / (1.0 - p))
    corrected_logit = logit + np.log(neg_keep_rate)
    return 1.0 / (1.0 + np.exp(-corrected_logit))

print("0.50 after 10x neg downsample -> true prob:", round(float(recalibrate_downsampled(np.array([0.5]), 0.1)[0]), 4))`,
      explanation: "Restores exact calibrated real-world probabilities after downsampling negatives by factor `1 / neg_keep_rate`.",
    },
    diagram: {
      title: "And Cost Sensitive Learning — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Data["Imbalanced Data (0.5% Pos)"] --> Train["Train Proper Log-Loss Model"]
  Train --> Cal["Verify / Recalibrate Probabilities"]
  Cal --> Tau["Tune Threshold tau* for Min Expected Cost"]`,
    },
  },
};
