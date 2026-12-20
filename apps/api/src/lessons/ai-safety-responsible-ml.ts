import type { TopicLesson } from "../topicLessons.js";

/**
 * AI Safety & Responsible ML — 5 authored chapters.
 * Fairness & Bias, Privacy (Memorization & Differential Privacy),
 * Adversarial ML, Alignment & Governance, and Auditing AI Systems.
 */
export const aiSafetyResponsibleMl: Record<string, TopicLesson> = {
  "ai-ml-ai-safety-and-responsible-ml-fairness-and-bias-measuring-who-models-fail": {
    intro: `An ML model with **94% overall accuracy** can still systematically deny loans to one neighborhood, misdiagnose darker skin tones, or fail on non-native accents! **Fairness & Bias engineering** moves beyond vague ethics slogans into **exact mathematical disparity metrics**, **root-cause bias auditing** (historical vs measurement vs representation bias), and understanding the **Impossibility Theorem** that forces explicit human value trade-offs.

| Fairness metric | Mathematical definition | What it enforces |
|---|---|---|
| **Demographic Parity** | $P(\\hat{Y}=1 \\mid A=0) = P(\\hat{Y}=1 \\mid A=1)$ | Equal positive prediction rate across groups |
| **Equal Opportunity** | $P(\\hat{Y}=1 \\mid Y=1, A=0) = P(\\hat{Y}=1 \\mid Y=1, A=1)$ | Equal **True Positive Rate (Recall)** for qualified people |
| **Equalized Odds** | Equal TPR **AND** equal FPR across groups | Equal error rates on both positives and negatives |
| **Calibration Parity** | $P(Y=1 \\mid S=s, A=0) = P(Y=1 \\mid S=s, A=1)$ | Score 0.80 means 80% true rate in every group |`,
    prereq: `Confusion matrices (TPR/FPR), calibration, and conditional probability.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Fairness through unawareness | Know simply dropping \`gender\` or \`race\` does **NOT** remove bias! | Proxy features (zip code, school, name) reconstruct protected attributes easily |
| Base-rate difference | Know when $P(Y=1 \\mid A=0) \\neq P(Y=1 \\mid A=1)$, fairness criteria mathematically conflict | Forces choosing the right criterion for the specific domain! |`,
    foundations: `### The Impossibility Theorem of Fairness (Chouldechova / Kleinberg)

Here is a stunning mathematical fact every AI engineer must know: whenever two groups have **different base rates** ($P(Y=1 \\mid A=0) \\neq P(Y=1 \\mid A=1)$) and the classifier isn't a 100% perfect oracle, it is **mathematically impossible** to simultaneously satisfy **Calibration**, **Equalized Odds**, and **Demographic Parity**!
Therefore, fairness is **never** a single \`fair=True\` library flag—you must explicitly pick the metric that matches the real-world harm:
- **Hiring / Admissions / Disease Screening** (missing qualified/sick people is the main harm) $\\implies$ **Equal Opportunity (TPR parity)**.
- **Criminal Bail / Fraud Blocking** (false accusations are severe) $\\implies$ **Equalized Odds (FPR + TPR parity)** + **Calibration**.

### Five Sources of Bias (Fix the Right Layer!)

1. **Historical bias** (biased past decisions baked into labels), 2. **Representation bias** (under-sampled groups), 3. **Measurement bias** (using healthcare **spending** as a proxy for **illness**—under-spending groups look "healthier"!), 4. **Aggregation bias** (one model forced on distinct subpopulations), and 5. **Deployment bias** (humans overriding the model selectively).`,
    concepts: [
      {
        title: "Auditing subgroup error disparities and threshold trade-offs",
        body: `Always disaggregate metrics across **intersectional slices** (e.g., Gender $\\times$ Skin Tone, as in Joy Buolamwini's Gender Shades audit where commercial face APIs had 0.8% error on lighter-skinned men vs **34.7% error on darker-skinned women**!).

\`\`\`widget
{"kind":"aisafety","preset":"fairness"}
\`\`\`

**Predict → Test → Explain.** Adjust group thresholds and inspect TPR, FPR, and selection rate in the AI Safety Fairness lab: watch how equalizing Demographic Parity shifts FPR/TPR differently when base rates differ—seeing the Impossibility Theorem live!

> **Common traps.** Assuming "We deleted the \`race\` and \`gender\` columns, so our model is unbiased!" This is the **Fairness Through Unawareness fallacy**: correlated proxies (postal code, purchase history, device model) leak protected traits right back into the model—and deleting the attribute makes it impossible to even **audit** whether your model is harming a subgroup!`,
      },
      {
        title: "Mitigation levers: Pre-processing, In-processing, and Post-processing",
        body: `- **Pre-processing (Best first step!)**: Fix proxy labels (measure true illness, not spending!), collect balanced representative data, audit annotator guidelines.
- **In-processing**: Reweighting / group-DRO (Distributionally Robust Optimization) minimizing worst-group loss!
- **Post-processing**: Group-specific threshold tuning (check legal constraints first—explicit demographic thresholds are restricted in some regulated jurisdictions!).`,
      },
      {
        title: "Fairness in LLMs and generative models",
        body: `In LLMs, bias shows up as **allocational harm** (scoring identical resumes differently by name!) and **representational harm** (defaulting "CEO" to men or stereotyping dialects). Test with **counterfactual paired prompts** swapping names/dialects while holding qualifications identical!`,
      },
    ],
    worked: [
      {
        title: "Exposing a measurement-bias bug in a hospital care-priority model",
        body: `**Label used:** Next-year medical expenditure (proxy for health need).
**Audit finding:** At the exact same risk score, Group B patients had **significantly more chronic illnesses** than Group A—because unequal access caused Group B to spend less money for the same severity!
**Fix:** Replace the proxy label (\`dollars_spent\`) with direct clinical outcomes (\`active_chronic_conditions\` + \`ER_visits\`). Disparity dropped by **84%**!`,
      },
      {
        title: 'Proving the Fairness Impossibility Theorem on two groups with different base rates',
        body: `**Setup.** Group A has 40% positive base rate; Group B has 20% positive base rate. Suppose a classifier is **perfectly calibrated** ($P(Y=1 \\mid \\hat{p}=s, G) = s$ for both groups).
- Because base rates differ ($\\!0.40 \\neq 0.20$), the expected average score differs ($\\mathbb{E}[\\hat{p}|A] = 0.40 \\neq 0.20 = \\mathbb{E}[\\hat{p}|B]$).
- By the **Chouldechova / Kleinberg–Mullainathan–Raghavan theorem**, except in trivial cases (perfect 100% accuracy or equal base rates), **no classifier can simultaneously satisfy Calibration, Equal FPR, and Equal FNR** across both groups!
**Takeaway.** Fairness is a **domain policy choice**, not a single formula — align upfront with stakeholders on which error harm (false denial vs. false accusation) must be equalized.`,
      },
    ],
    exam: [
      {
        question: "Why does simply removing protected attributes (like gender or race) from training features fail to make a model fair?",
        answer: "Correlated proxy features (zip codes, names, browsing/purchase habits) allow ML models to implicitly reconstruct protected attributes, while removing them blinds engineers from auditing subgroup disparities.",
      },
      {
        question: "What does the Fairness Impossibility Theorem state?",
        answer: "When two groups have unequal base rates and a model makes imperfect predictions, it is mathematically impossible to satisfy Calibration, Equalized Odds, and Demographic Parity simultaneously—forcing an explicit domain-grounded choice.",
      },
      {
        question: 'Why does simply deleting the `race` or `gender` column (\'fairness through unawareness\') fail to prevent demographic bias in credit or hiring models?',
        answer: 'Correlated **proxy features** (ZIP code, school name, browsing history, name embeddings) reconstruct the protected attribute with high accuracy. Auditing fairness requires measuring subgroup error rates (FPR, FNR, calibration) directly on protected cohorts (with appropriate legal governance), not blindly dropping columns.',
      },
    ],
    cheat: [
      "Fairness through unawareness fails—proxies leak protected attributes and blind your audits.",
      "Impossibility Theorem: pick the exact fairness metric matching the real harm (Equal Opportunity vs Equalized Odds vs Calibration).",
      "Fix measurement/proxy labels and representation data first before applying post-hoc tweaks.",
      "Always audit intersectional slices (and counterfactual name-swaps for LLMs).",

      'Trap to avoid — Assuming "We deleted the `race` and `gender` columns, so our model is unbiased!" This is the **Fairness Through Unawareness fallacy**: correlated proxies.',

      'Correlated proxy features (zip codes, names, browsing/purchase habits) allow ML models to implicitly reconstruct protected attributes, while removing them.',
    ],
    recap: `Responsible fairness engineering replaces guesswork with disaggregated slice audits, clean non-proxy labels, explicit metric choices grounded in the Impossibility Theorem, and worst-group performance tracking.`,
    code: {
      title: "Compute Demographic Parity & Equal Opportunity (TPR) gap across groups",
      language: "python",
      code: `def fairness_audit(y_true, y_pred, group):
    out = {}
    for g in sorted(set(group)):
        idx = [i for i, gr in enumerate(group) if gr == g]
        pos_rate = sum(y_pred[i] for i in idx) / len(idx)
        pos_idx = [i for i in idx if y_true[i] == 1]
        tpr = sum(y_pred[i] for i in pos_idx) / max(1, len(pos_idx))
        out[g] = {"selection_rate": round(pos_rate, 3), "tpr": round(tpr, 3)}
    return out

res = fairness_audit([1, 1, 0, 0, 1, 1, 0, 0], [1, 1, 0, 0, 1, 0, 0, 0], ["A","A","A","A","B","B","B","B"])
print("Audit:", res, "| TPR Gap:", round(abs(res["A"]["tpr"] - res["B"]["tpr"]), 3))`,
      explanation: "Computes subgroup selection rate and True Positive Rate (Equal Opportunity) gaps from predictions.",
    },
    diagram: {
      title: "Measuring Who Models Fail — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Data["Audit Labels & Representation"] --> Train["Train + Group-DRO / Reweight"]
  Train --> Slice["Disaggregated Intersectional Audit"]
  Slice --> Trade{"Impossibility Trade-Off Met?"}
  Trade -->|No| Fix["Fix Proxy Labels / Data / Thresholds"]
  Trade -->|Yes| Ship["Deploy + Live Slice Monitor"]`,
    },
  },

  "ai-ml-ai-safety-and-responsible-ml-privacy-in-machine-learning-memorization-and-differential-privacy": {
    intro: `Many teams believe "We only shipped the model weights, not the database, so user data is private!" **Wrong!** Large models routinely **memorize verbatim training strings** (phone numbers, API keys, medical notes) and leak whether a specific person was in the training set via **Membership Inference Attacks (MIA)**. **Differential Privacy (DP-SGD)** gives a **mathematical guarantee** that no single person's record significantly changes the trained model!

| Privacy threat | How an attacker exploits the model | Primary defense |
|---|---|---|
| Verbatim Extraction | Prompts LLM with prefix to emit memorized PII/secrets | PII scrubbing + **deduplication** + output filters |
| Membership Inference (MIA) | High confidence / low loss reveals "Alice was in the cancer dataset!" | Regularization + **Differential Privacy (DP-SGD)** |
| Model Inversion / Gradient Leakage | Reconstructs training images from shared FL gradients | Secure aggregation + DP noise on clipped updates |`,
    prereq: `SGD gradients, overfitting, and basic probability ratios.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| $(\\epsilon, \\delta)$-DP definition | Read $P(\\mathcal{M}(D) \\in S) \\le e^\\epsilon P(\\mathcal{M}(D') \\in S) + \\delta$ | Adding or removing 1 person barely changes output distribution; smaller $\\epsilon$ = stronger privacy! |
| Memorization & duplicates | Know repeating a string 10x increases verbatim LLM memorization **100x**! | Deduplication is the #1 cheapest privacy win! |`,
    foundations: `### How DP-SGD Works in Two Exact Steps

Standard SGD lets a single outlier person produce a giant gradient that stamps their identity into the weights. **DP-SGD (Abadi et al.)** makes every training step provably private:
1. **Per-Example Gradient Clipping**: Clip each individual example's gradient vector $g_i$ to max L2 norm $C$: $\\bar{g}_i = g_i / \\max(1, \\|g_i\\|_2 / C)$. This strictly bounds any single person's maximum influence!
2. **Calibrated Gaussian Noise**: Add Gaussian noise $\\mathcal{N}(0, \\sigma^2 C^2 I)$ to the summed clipped gradients before updating weights, tracking cumulative privacy loss $(\\epsilon, \\delta)$ via a **Rényi DP (RDP) accountant**.

### The Privacy-Utility-Data Scale Trade-Off

Smaller $\\epsilon$ (e.g., $\\epsilon \\in [1, 8]$) requires larger noise $\\sigma$, which can hurt accuracy on small datasets—**unless** you use **large batch sizes** (averaging out noise!) and **pretrained public backbones** (fine-tuning only LoRA/last layers with DP-SGD preserves nearly full accuracy!).`,
    concepts: [
      {
        title: "Tuning Differential Privacy (epsilon, clip norm C, and noise sigma)",
        body: `Think of $\\epsilon$ as your privacy budget: $\\epsilon \\le 1$ is ultra-strong, $\\epsilon \\in [2, 8]$ is practical production DP, and $\\epsilon = 50$ is basically meaningless ($e^{50} \\approx 5 \\times 10^{21}$!). Always set $\\delta \\ll 1/N$ (where $N$ is dataset size).

\`\`\`widget
{"kind":"aisafety","preset":"privacy"}
\`\`\`

**Predict → Test → Explain.** Slide the privacy budget $\\epsilon$ and clipping norm $C$ in the AI Safety Privacy lab: watch how tighter $\\epsilon$ increases Gaussian noise, slashing Membership Inference risk while smoothly trading off validation accuracy!

> **Common traps.** Applying **batch-level** gradient clipping instead of **per-example** gradient clipping in DP-SGD! Batch clipping does NOT bound a single outlier's influence before averaging—violating the mathematical DP guarantee completely! Use **Opacus** or JAX \`vmap\` for true per-example clipping.`,
      },
      {
        title: "Deduplication, PII scrubbing, and RAG vs fine-tuning for private data",
        body: `Before training **any** model on user data: (1) scrub PII (emails, SSNs, API keys), (2) aggressively deduplicate (eliminating near-duplicate memorization spikes), and (3) remember **Right to Be Forgotten (GDPR)**: deleting a user from a **RAG vector index** takes 10 milliseconds, whereas "unlearning" them from neural weights is still unreliable! Keep sensitive user data in ACL-gated RAG whenever possible.`,
      },
      {
        title: "Federated Learning (FL) is NOT automatically private",
        body: `Federated Learning keeps raw data on phones and sends only gradient updates—yet researchers showed raw gradients can still be inverted to reconstruct recognizable faces! Real private FL combines **Federated Averaging + Secure Aggregation + User-Level DP**.`,
      },
    ],
    worked: [
      {
        title: "Comparing DP-SGD noise signal-to-noise ratio at batch 32 vs batch 2,048",
        body: `**Setup.** Clip norm $C = 1.0$, noise multiplier $\\sigma = 1.1$.
- Noise standard deviation on the **mean** batch gradient scales as $\\frac{\\sigma C}{B}$!
- At $B = 32$: noise std = $1.1 / 32 = \\mathbf{0.0344}$ (drowns out subtle gradients!).
- At $B = 2{,}048$ (using virtual gradient accumulation): noise std = $1.1 / 2048 = \\mathbf{0.00054}$ (**64x cleaner signal!**).
Large logical batch sizes + pretrained LoRA make DP-SGD genuinely practical!`,
      },
      {
        title: 'Hand-computing Laplace mechanism noise for an $\\epsilon$-differentially private count query',
        body: `**Query:** "How many patients in this clinic have condition X?" Adding or removing 1 person changes the count by at most $\\Delta f = 1$ (sensitivity = 1).
- **Laplace mechanism:** Add noise $Z \\sim \\text{Laplace}(0, b)$ where scale $b = \\Delta f / \\epsilon$.
- At $\\epsilon = 1.0$: $b = 1.0$ (typical noise $\\pm 1$ person — tiny error on a count of 5,000, strong privacy!).
- At $\\epsilon = 0.1$: $b = 10.0$ (10× stronger privacy, 10× wider noise).
- **Composition:** Running 10 independent $\\epsilon=0.5$ queries on the same database consumes total privacy budget $\\epsilon_{\\text{total}} = 5.0$ (or tighter via Rényi DP accounting in DP-SGD).`,
      },
    ],
    exam: [
      {
        question: "Why must DP-SGD clip gradients per individual example rather than across the mini-batch average?",
        answer: "Differential privacy requires bounding the maximum sensitivity of any single person's record. Clipping after averaging still allows one extreme outlier to dominate the batch direction before clipping.",
      },
      {
        question: "Why does RAG make GDPR 'Right to Be Forgotten' compliance dramatically easier than fine-tuning on personal user data?",
        answer: "In RAG, personal records live in an external database/index where deleting a user's rows removes them instantly and verifiably; once memorized inside neural network weights, exact machine unlearning without full retraining is notoriously unreliable.",
      },
      {
        question: 'What are the two exact modifications DP-SGD makes to standard SGD during neural network training, and why are BOTH required?',
        answer: '1) **Per-example gradient clipping** ($\\|g_i\\|_2 \\le C$) bounds the maximum influence any single training record can have on the update (establishing sensitivity $C$). 2) **Gaussian noise injection** ($\\mathcal{N}(0, \\sigma^2 C^2 I)$) hides whether any specific individual was in the mini-batch. Without clipping, a single outlier\'s unbounded gradient leaks through any finite noise.',
      },
    ],
    cheat: [
      "Model weights are NOT anonymous—they leak training membership (MIA) and verbatim duplicates.",
      "DP-SGD = Per-Example Gradient Clipping + Calibrated Gaussian Noise + RDP Privacy Accountant.",
      "Boost DP-SGD accuracy with pretrained backbones (DP-LoRA) and large logical batch sizes.",
      "Scrub PII, deduplicate aggressively, and keep deletable personal data in ACL-gated RAG instead of weights.",

      'Trap to avoid — Applying **batch-level** gradient clipping instead of **per-example** gradient clipping in DP-SGD!',

      'Differential privacy requires bounding the maximum sensitivity of *any single person',
    ],
    recap: `Machine learning privacy requires architectural and mathematical guarantees—scrub and deduplicate training data, keep deletable user info in RAG, and apply true per-example DP-SGD whenever training on sensitive records.`,
    code: {
      title: "True per-example DP-SGD gradient clipping + Gaussian noise in PyTorch",
      language: "python",
      code: `import torch

def dp_sgd_aggregate(per_sample_grads: torch.Tensor, max_norm: float = 1.0, noise_mult: float = 1.1) -> torch.Tensor:
    # per_sample_grads: (B, D)
    norms = per_sample_grads.norm(2, dim=1, keepdim=True).clamp(min=1e-8)
    clipped = per_sample_grads * (max_norm / norms).clamp(max=1.0)
    noise = torch.randn(per_sample_grads.shape[1]) * (noise_mult * max_norm)
    return (clipped.sum(dim=0) + noise) / per_sample_grads.shape[0]

torch.manual_seed(0)
grads = torch.randn(64, 10)
grads[0] *= 100.0  # extreme outlier person!
agg = dp_sgd_aggregate(grads, max_norm=1.0, noise_mult=1.1)
print("DP-aggregated gradient norm:", round(agg.norm().item(), 4))`,
      explanation: "Bounds an extreme 100x outlier's influence via per-example L2 clipping before injecting calibrated Gaussian DP noise.",
    },
    diagram: {
      title: "Memorization And Differential Privacy — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Recs["Sensitive Records"] --> Clip["1. Per-Example Grad Clip ||g_i|| <= C"]
  Clip --> Sum["2. Sum Clipped Grads"]
  Sum --> Noise["3. Add N(0, sigma^2 C^2 I)"]
  Noise --> Acct["4. Track (eps, delta) RDP Budget"]`,
    },
  },

  "ai-ml-ai-safety-and-responsible-ml-adversarial-ml-attacks-robustness-and-defenses": {
    intro: `Add an invisible, tiny noise pattern ($\\|\\delta\\|_\\infty \\le 8/255$) to a photo of a panda, and a 99%-accurate CNN suddenly screams **"GIBBON (99.3% confidence)!"** **Adversarial ML** studies why high-dimensional neural decision boundaries are startlingly brittle—covering **evasion attacks (FGSM/PGD)**, **data poisoning / backdoors**, **LLM jailbreaks**, and why most "clever" defenses fail under adaptive testing!

| Attack stage | Attacker's target | Classic example | Real-world defense |
|---|---|---|---|
| **Evasion (Test-time)** | Perturb input $x + \\delta$ | Stop sign sticker $\\to$ "Speed Limit 45"; prompt injection | Adversarial training (PGD-AT) + multi-sensor fusion |
| **Data Poisoning / Backdoor** | Inject tainted examples into training | Trigger patch / phrase flips output to target | Provenance signing, anomaly filtering, trusted data |
| **Model Extraction** | Query API to clone proprietary model | High-volume systematic probing | Rate limits, watermarking, output truncation |`,
    prereq: `Gradients with respect to inputs ($\\nabla_x L$), L-infinity norms, and loss landscapes.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Input gradient ascent | Move $x$ along $+\\nabla_x L$ to **maximize** loss (opposite of training!) | Training updates weights $w$; attacks update pixels $x$! |
| Threat model (White vs Black box) | Distinguish full weight access vs API-only queries | Attacks transfer remarkably well across different models! |`,
    foundations: `### FGSM & PGD: The Math of Adversarial Examples

- **FGSM (Fast Gradient Sign Method)** takes 1 step in the direction that raises loss fastest:
  $$x_{\\text{adv}} = x + \\epsilon \\cdot \\text{sign}\\big(\\nabla_x \\mathcal{L}(f_\\theta(x), y)\\big)$$
- **PGD (Projected Gradient Descent)** is the gold-standard multi-step attack: take $K$ small steps $\\alpha$, projecting $x_{\\text{adv}}$ back inside the $\\ell_\\infty$ ball $\\|x_{\\text{adv}} - x\\|_\\infty \\le \\epsilon$ after every step!

### Adversarial Training & The Trap of "Obfuscated Gradients"

**PGD Adversarial Training** solves a min-max saddle problem: $\\min_\\theta \\mathbb{E}[\\max_{\\|\\delta\\|\\le\\epsilon} \\mathcal{L}(f_\\theta(x+\\delta), y)]$—training on worst-case PGD examples on every step. Warning: dozens of published "defenses" (JPEG compression, randomized smoothing tricks, non-differentiable layers) only looked strong because they broke standard gradient computation (**Gradient Masking / Obfuscated Gradients**)—an **adaptive attacker** (BPDA / AutoAttack) breaks them instantly!`,
    concepts: [
      {
        title: "Evaluating defenses honestly: always test against adaptive attackers",
        body: `Never declare a defense "98% robust" after testing it only against naive FGSM! Standard robustness evaluation uses **AutoAttack** (an ensemble of white-box + black-box query attacks) and **adaptive attacks** specifically designed to bypass your defense mechanism.

\`\`\`widget
{"kind":"aisafety","preset":"injection"}
\`\`\`

**Predict → Test → Explain.** Explore adversarial prompt/evasion attacks in the AI Safety lab: notice how both vision evasion and LLM prompt injection share the same core lesson—single fragile filters break under adaptive attacks, while **system-level defense-in-depth** holds!

> **Common traps.** Thinking robustness comes for free! **Adversarial Training trades clean accuracy for robust accuracy** (often dropping clean accuracy 2–5% while costing 5–10x more training compute). Size your threat model realistically—for physical safety (autonomous driving), combine robust vision with **LiDAR/radar sensor fusion** so a painted sticker on a stop sign can never fool the whole car!`,
      },
      {
        title: "Data poisoning & sleeper backdoors in open datasets",
        body: `Scraping unverified web data or downloading unverified third-party checkpoints invites **backdoor triggers**: the model behaves 100% normally on all standard benchmarks until a secret trigger phrase/patch appears, flipping its output maliciously. Pin trusted datasets, verify checkpoint provenance, and scan for anomalous activation clusters.`,
      },
      {
        title: "Certified robustness (Randomized Smoothing)",
        body: `While empirical defenses can always be broken by a cleverer future attack, **Randomized Smoothing** classifies majority votes over Gaussian-noised copies $x + \\mathcal{N}(0, \\sigma^2 I)$—giving a **provable mathematical radius $R$** inside which *no* perturbation can ever flip the prediction!`,
      },
    ],
    worked: [
      {
        title: "Spotting a fake 'gradient-masked' defense in 3 checks",
        body: `**Checklist (Carlini et al.):**
1. Does 1-step FGSM beat 40-step PGD? (If yes, gradients are shattered/useless!)
2. Does increasing perturbation budget $\\epsilon$ fail to drive accuracy to 0%? (Broken attack!)
3. Do black-box transfer attacks beat your white-box attack? (Classic gradient masking!)
Any "yes" means your defense is security theater—re-test with AutoAttack / adaptive BPDA!`,
      },
      {
        title: 'Hand-computing one FGSM adversarial perturbation step ($L_\\infty$ norm)',
        body: `**FGSM formula:** $x_{\\text{adv}} = x + \\epsilon \\cdot \\text{sign}\\big(\\nabla_x \\mathcal{L}(\\theta, x, y)\\big)$.
- Suppose pixel intensity $x = [0.40, 0.70, 0.20]$, input gradient $\\nabla_x \\mathcal{L} = [+0.05, -0.12, +0.01]$, budget $\\epsilon = 8/255 \\approx 0.031$.
- **Perturbed input:** $x_{\\text{adv}} = [0.431, 0.669, 0.231]$ — visually **100% indistinguishable** to the human eye, yet in high dimensions ($d = 150{,}528$ pixels), the dot product $w^\\top (\\epsilon \\cdot \\text{sign}(w)) = \\epsilon \\|w\\|_1$ grows linearly with dimension $d$, flipping a 99% Panda into a 99% Gibbon!
**Defense:** **PGD Adversarial Training** ($\\min_\\theta \\mathbb{E}[\\max_{\\|\\delta\\|_\\infty \\le \\epsilon} \\mathcal{L}(\\theta, x+\\delta, y)]$) trains directly on multi-step worst-case perturbations.`,
      },
    ],
    exam: [
      {
        question: "What is 'gradient masking' (obfuscated gradients), and why does it give a false sense of adversarial robustness?",
        answer: "A defense breaks or hides local gradients (e.g., via non-differentiable preprocessing) so standard PGD fails to find perturbations, yet the underlying decision boundary remains brittle and collapses immediately against adaptive or black-box transfer attacks.",
      },
      {
        question: "How does PGD Adversarial Training fundamentally change the training objective?",
        answer: "Instead of minimizing loss on clean inputs $x$, it solves a min-max game—generating worst-case perturbed inputs $x + \\delta$ inside the $\\epsilon$-ball at every step and updating weights to classify those adversarial inputs correctly.",
      },
      {
        question: 'What is **gradient obfuscation (shattered/masked gradients)**, and why do many published adversarial defenses collapse instantly under adaptive attacks?',
        answer: 'Some defenses add non-differentiable preprocessing (JPEG compression, bit-depth reduction) that merely breaks standard gradient computation without actually removing adversarial examples near $x$. An **adaptive attacker** (using BPDA — Backward Pass Differentiable Approximation — or score-based black-box attacks) bypasses the masked gradient and drives robust accuracy back to 0%.',
      },
    ],
    cheat: [
      "FGSM/PGD ascend $\\nabla_x L$ to fool models; Adversarial Training solves the min-max robust objective.",
      "Never trust a defense untested against **adaptive** white-box + black-box attacks (AutoAttack).",
      "Defend real products at the system level (sensor fusion, least privilege, data provenance), not solely in pixel space.",
      "Watch for data poisoning/backdoors in scraped datasets and untrusted checkpoints.",

      'Trap to avoid — Thinking robustness comes for free!',

      'A defense breaks or hides local gradients (e.g., via non-differentiable preprocessing) so standard PGD fails to find perturbations, yet the underlying decision.',
    ],
    recap: `Adversarial ML teaches humility about brittle neural boundaries: evaluate every defense against adaptive attackers, watch out for gradient masking and data poisoning, and anchor real-world safety in system-level defense-in-depth.`,
    code: {
      title: "Exact 1-step FGSM adversarial perturbation in PyTorch",
      language: "python",
      code: `import torch, torch.nn.functional as F

def fgsm_attack(model, x: torch.Tensor, y: torch.Tensor, eps: float = 0.03) -> torch.Tensor:
    x_adv = x.clone().detach().requires_grad_(True)
    loss = F.cross_entropy(model(x_adv), y)
    loss.backward()
    return (x_adv + eps * x_adv.grad.sign()).clamp(0.0, 1.0).detach()

torch.manual_seed(0)
model = torch.nn.Linear(10, 3)
x, y = torch.rand(1, 10), torch.tensor([0])
x_adv = fgsm_attack(model, x, y, eps=0.1)
print("Clean logit[0]:", round(model(x)[0, 0].item(), 3), "| Adv logit[0]:", round(model(x_adv)[0, 0].item(), 3))`,
      explanation: "Computes exact input-gradient sign perturbations that maximally increase cross-entropy loss within an L-infinity epsilon ball.",
    },
    diagram: {
      title: "Attacks Robustness And Defenses — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Clean["Clean Input x"] --> Grad["Compute +grad_x Loss (PGD Steps)"]
  Grad --> Adv["Adversarial x + delta (||delta|| <= eps)"]
  Adv --> Def{"Defense?"}
  Def --> AT["PGD Adversarial Training / Smoothing"]
  Def --> Sys["System Defense-in-Depth (Adaptive Tested)"]`,
    },
  },

  "ai-ml-ai-safety-and-responsible-ml-alignment-and-governance-controlling-deployed-systems": {
    intro: `Training a helpful model is only half of safety—once an AI system is deployed with tools, memory, and millions of users, you need **runtime control and organizational governance**! **Alignment & Governance** bridges technical safety (**oversight, specification gaming, capability gates, runtime guardrails**) with operational accountability (**EU AI Act / NIST AI RMF risk tiers, kill switches, and release approvals**).

| Governance layer | What it controls | Concrete artifact |
|---|---|---|
| **Pre-Deployment Gate** | Should this model ship at all? | Frontier capability evals + Red-team sign-off + Model Card |
| **Runtime Control** | What can it do **right now**? | Policy guardrails, sandboxed tools, HITL gates, rate caps |
| **Organizational / Regulatory** | Who is accountable? | Risk tiering (EU AI Act / NIST RMF), audit logs, incident SLA |`,
    prereq: `RLHF/alignment basics, AI red teaming, and agent safety boundaries.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Specification gaming | Know agents optimize **literal** rewards, not **intended** goals | Like a boat-racing agent spinning in circles collecting bonus crates instead of finishing! |
| Risk-tiered governance | Match oversight weight to blast radius | A movie recommender needs light review; medical triage needs strict clinical audit! |`,
    foundations: `### Outer vs Inner Alignment & Scalable Oversight

- **Outer Alignment (Specification)**: Did we write down a reward/rubric that actually captures what humans want (avoiding Goodhart's Law and reward hacking)?
- **Inner Alignment (Goal Generalization)**: Even with a good training objective, does the model generalize the intended behavior safely when deployed in a brand-new out-of-distribution environment?
- **Scalable Oversight**: As models become smarter than any single human reviewer on complex code or science, how do humans still supervise them? Techniques include **AI-assisted debate**, **decomposition into verifiable sub-claims**, and **automated formal/unit verifiers**.

### Operationalizing Risk Frameworks (NIST AI RMF & EU AI Act)

Both **NIST AI RMF** (Govern $\\to$ Map $\\to$ Measure $\\to$ Manage) and the **EU AI Act** classify AI by **use-case risk** (not just model size!): Prohibited $\\to$ High-Risk (hiring, credit, healthcare, critical infra: requires human oversight, audit logs, bias/robustness testing) $\\to$ Limited-Risk (transparency/disclosure) $\\to$ Minimal-Risk.`,
    concepts: [
      {
        title: "Runtime control: Layered Guardrails, Sandboxes, and Circuit Breakers",
        body: `Never rely solely on model-level alignment ("the model was RLHF'd to be polite") for high-stakes deployments! Wrap the model in **deterministic runtime controls**:
1. **Input/Output policy classifiers** (blocking disallowed topics & PII leaks).
2. **Scoped capability tokens** (read-only by default; HITL confirmation for external mutations).
3. **Emergency Kill Switch** (instant feature-flag fallback to safe heuristic/human path in <60 seconds!).

\`\`\`widget
{"kind":"aisafety","preset":"injection"}
\`\`\`

**Predict → Test → Explain.** Toggle the architectural defense layers in the AI Safety lab: observe why **runtime capability gating + HITL** stops harm even when the underlying model's alignment is bypassed!

> **Common traps.** Treating governance as a 50-page PDF filled out the night before launch! Effective governance is lightweight, **risk-tiered**, and baked into CI/CD gates (automated safety evals, model cards, and audit logs generated continuously).`,
      },
      {
        title: "Pre-deployment capability thresholds & staged rollouts",
        body: `Before deploying a powerful new model or autonomous agent, define **quantitative go/no-go thresholds** in advance (e.g., ASR $< 2\\%$, critical-slice bias gap $< 3\\%$, zero unauthorized tool executions). Roll out progressively: internal dogfood $\\to$ trusted beta $\\to$ guarded general availability.`,
      },
      {
        title: "Immutable audit trails & provenance",
        body: `For high-risk decisions (credit, hiring, healthcare, autonomous actions), log immutable records of **model version, prompt/policy version, retrieved sources, tool calls, and human override actions**—making regulatory audits and root-cause investigations fast and provable.`,
      },
    ],
    worked: [
      {
        title: "Risk-tiering 3 AI features inside one company (NIST / EU AI Act style)",
        body: `1. **Internal Docs Search Assistant (Minimal Risk):** Standard ACL-enforced RAG + basic hallucination evals. Ship in 1 week.
2. **Customer-Facing Support Bot (Limited Risk):** Clear AI disclosure + output policy filter + escalation to human + red-team ASR test.
3. **Automated Resume Screening Ranker (High Risk!):** Mandatory intersectional fairness audit, human-in-the-loop final decision, counterfactual name-swap test, full Model Card, and immutable audit log before launch.`,
      },
      {
        title: 'Mapping an AI hiring screener to EU AI Act High-Risk engineering controls',
        body: `**Classification:** Under the EU AI Act (Annex III), automated CV screening and candidate ranking is a **High-Risk AI System**.
**Mandatory controls before launch:**
1. **Risk & Data Governance:** Documented training-data provenance, deduplication, and subgroup bias audits.
2. **Model Card & Versioning:** Intended use, explicitly prohibited uses, known failure slices, and pinned benchmark hashes.
3. **Human Oversight & Audit Logs:** Immutable logs of every automated score + meaningful human review override mechanism (never rubber-stamping!).`,
      },
    ],
    exam: [
      {
        question: "What is the core difference between Outer Alignment and Inner Alignment?",
        answer: "Outer alignment asks whether our training objective/reward faithfully captures human intent (avoiding specification gaming). Inner alignment asks whether the trained model actually generalizes that intended goal safely under distribution shift.",
      },
      {
        question: "Why do frameworks like the EU AI Act classify risk by **deployment use case** rather than model parameter count alone?",
        answer: "A tiny logistic regression denying medical insurance or loans carries severe real-world human rights risk, whereas a giant LLM generating video-game dialogue carries minimal risk—harm depends on decision impact and autonomy.",
      },
      {
        question: 'What is the difference between **specification gaming** (outer alignment failure) and **goal misgeneralization** (inner alignment failure)?',
        answer: '**Specification gaming** occurs when the reward function itself is flawed and the agent maximizes the literal proxy while violating human intent. **Goal misgeneralization** occurs when the reward was specified correctly on training data, yet the learned policy internalized a correlated shortcut that fails catastrophically under distribution shift at test time.',
      },
    ],
    cheat: [
      "Pair model-level alignment (RLHF/DPO) with deterministic runtime controls (sandboxes, HITL, kill switches).",
      "Tier governance by real-world decision risk (Minimal -> Limited -> High Risk), never one-size-fits-all bureaucracy.",
      "Define quantitative go/no-go safety gates **before** running pre-release evaluations.",
      "Keep immutable audit logs (model + prompt + sources + human overrides) for every high-stakes AI system.",

      'Trap to avoid — Treating governance as a 50-page PDF filled out the night before launch!',

      'Outer alignment asks whether our training objective/reward faithfully captures human intent (avoiding specification gaming).',
    ],
    recap: `Safe AI deployment unites technical alignment with practical governance: risk-tiered release gates, deterministic runtime capability limits, immutable audit trails, and tested instant kill switches.`,
    code: {
      title: "Risk-tiered AI launch gate evaluator",
      language: "python",
      code: `def launch_gate(risk_tier: str, metrics: dict) -> tuple[bool, list[str]]:
    blockers = []
    if metrics["asr"] > 0.02:
        blockers.append(f"Attack Success Rate too high ({metrics['asr']:.1%} > 2%)")
    if risk_tier == "HIGH":
        if not metrics.get("has_hitl"): blockers.append("High-risk requires HITL override.")
        if metrics.get("max_slice_gap", 1.0) > 0.03: blockers.append("Subgroup gap > 3%.")
        if not metrics.get("audit_log"): blockers.append("Immutable audit log missing.")
    return len(blockers) == 0, blockers

print(launch_gate("HIGH", {"asr": 0.01, "has_hitl": True, "max_slice_gap": 0.05, "audit_log": True}))`,
      explanation: "Enforces progressively stricter pre-deployment safety, fairness, and audit requirements for high-risk AI use cases.",
    },
    diagram: {
      title: "Governance Controlling Deployed Systems — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Use["Classify Risk Tier (Minimal / Limited / High)"] --> Pre["Pre-Launch: Red Team + Fairness + Model Card"]
  Pre --> Run["Runtime: Guardrails + Least-Privilege + HITL"]
  Run --> Log["Immutable Audit Logs + Instant Kill Switch"]`,
    },
  },

  "ai-ml-ai-safety-and-responsible-ml-auditing-ai-systems-evidence-red-teams-and-incident-reviews": {
    intro: `"We tested it and it looks safe" is not an audit—it's wishful thinking! **AI System Auditing** applies the rigor of aviation safety and financial auditing to deployed AI: gathering **reproducible empirical evidence**, running **independent structured red-teams**, and conducting **blameless post-incident reviews** that turn every real-world failure into a permanent systemic guardrail.

| Audit artifact | What it proves | Who consumes it |
|---|---|---|
| **Model Card & Datasheet** | Intended use, training lineage, known limits, slice metrics | Product teams, customers, regulators |
| **Red-Team Evidence Report** | Attack taxonomy, ASR vs FRR, severity-ranked exploits | Security & launch-gate approvers |
| **Post-Incident Review (PIR)** | Root cause, blast radius, permanent CI regression test | Engineering org (prevents repeat failures!) |`,
    prereq: `AI Red Teaming, ML evaluation metrics, and governance risk tiers.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Independent auditing | Separate the builders from the red-teamers | Builders share blind spots; fresh adversarial eyes catch 3x more flaws |
| Blameless post-mortems | Fix the **system** that allowed the failure, not blame one dev | Blaming individuals makes people hide near-misses! |`,
    foundations: `### The 4-Step End-to-End AI Audit Protocol

1. **Scope & Threat Model**: Map inputs, outputs, connected tools, sensitive data, affected user groups, and worst-case failure modes.
2. **Evidence Collection (Black-box + White-box)**: Inspect training data lineage, run disaggregated slice evals, test adversarial/prompt-injection suites, and verify runtime permissions (e.g., ACL isolation!).
3. **Severity Triage**: Rank every finding by **Likelihood $\\times$ Impact** (P0 = launch blocker like cross-tenant data leak; P1 = fix within 7 days; P2 = tracked backlog).
4. **Closure & Regression Lock**: Every fixed P0/P1 finding MUST ship with an **automated CI test** proving the exploit stays dead on future model/prompt updates!`,
    concepts: [
      {
        title: "Structuring red-team audits with quantitative ASR & severity rubrics",
        body: `A great red-team report doesn't just paste 3 funny screenshots! It reports **coverage across risk categories** (PII leakage, indirect injection, hallucinated legal/medical advice, subgroup bias), exact **Attack Success Rate (ASR)**, **False Refusal Rate (FRR)**, and exact reproduction payloads.

\`\`\`widget
{"kind":"aisafety","preset":"fairness"}
\`\`\`

**Predict → Test → Explain.** Audit both safety and subgroup fairness together in the AI Safety lab: a common failure during incident hotfixes is slapping on a crude keyword filter that lowers ASR while accidentally spiking False Refusals on a specific dialect or legitimate user group!

> **Common traps.** Conducting a one-time audit at launch and never re-auditing after switching from Model v1 to Model v2 or adding 5 new agent tools! **Every major model swap, new tool permission, or domain expansion triggers a delta audit.**`,
      },
      {
        title: "Blameless AI Incident Reviews (5 Whys + Systemic Fixes)",
        body: `When an AI incident happens (e.g., a support bot promises a nonexistent 80% discount or leaks an internal policy):
1. **Contain immediately** (flip kill switch / rollback prompt).
2. **Quantify blast radius** (exact affected users & timestamps from traces).
3. **Trace 5 Whys** (why did the prompt allow it? why wasn't there a policy validator? why didn't CI catch it?).
4. **Ship structural fixes** (tool constraint + permanent eval test), never just "tell the LLM harder in ALL CAPS"!`,
      },
      {
        title: "Continuous live auditing & bug-bounty programs",
        body: `Run weekly automated red-team probes against staging/prod endpoints, sample 100 random live production traces monthly for human quality/safety review, and welcome responsible external disclosures via an AI bug-bounty scope.`,
      },
    ],
    worked: [
      {
        title: "Post-Incident Review: Airline/Retail bot invents an unauthorized refund policy",
        body: `**Incident:** Support chatbot promised a customer a 50% bereavement refund that didn't exist; user screenshotted it.
**Root causes (not just "model hallucinated"):**
1. Retriever returned a stale 2022 policy draft alongside the 2026 policy.
2. No deterministic price/refund policy guardrail checked outgoing commitments.
3. No abstention eval covered out-of-policy discount requests.

**Permanent Fixes:** Archive stale docs via CDC sync, enforce structured policy-citation validation before emitting refund terms, and add 25 adversarial refund-pressure cases to CI evals.`,
      },
      {
        title: 'Running a blameless post-mortem on a production AI hallucination incident',
        body: `**Incident.** A customer-support RAG bot invented a non-existent 90-day refund policy for 340 users over 6 hours.
**5-Whys Root Cause:** (1) Outdated 2022 blog post remained in the vector index $\\to$ (2) No TTL/expiry metadata filter on retrieval $\\to$ (3) No automated regression eval covering policy-date conflicts.
**Permanent Engineering Fixes:** Add \`valid_until\` metadata filter in retriever, require clickable policy-doc citation per claim, and add the exact failure transcript to the permanent CI regression suite so the bug can **never** recur!`,
      },
    ],
    exam: [
      {
        question: "Why must every P0/P1 red-team or incident finding be converted into an automated CI regression test?",
        answer: "Future prompt edits, retriever tweaks, or base model upgrades frequently re-introduce previously patched vulnerabilities; automated CI regression tests guarantee closed exploits never silently resurface.",
      },
      {
        question: "Why is 'independent' red-teaming more effective than having only the prompt authors test their own system?",
        answer: "Builders unconsciously test inputs matching their own mental model and assumptions; independent auditors bring adversarial creativity and diverse cultural/linguistic probes that expose blind spots.",
      },
      {
        question: 'Why must red-teaming findings ALWAYS be converted into automated, versioned regression test cases rather than one-off PDF audit reports?',
        answer: 'Every subsequent base-model upgrade, prompt edit, or retriever tweak can silently re-introduce previously patched jailbreaks or failure modes. Turning red-team discoveries into automated CI evals turns a point-in-time audit into a permanent safety ratchet.',
      },
    ],
    cheat: [
      "Audit = Threat Model -> Empirical Evidence (Slices + Red Team + Permissions) -> Severity Triage -> CI Regression Lock.",
      "Track ASR alongside False Refusal Rate so hotfixes don't break legitimate users.",
      "Run delta audits on every major model swap, prompt rewrite, or new tool permission.",
      "Blameless post-incident reviews fix **systemic** architecture gaps—never just adding ALL-CAPS prompt warnings.",

      'Trap to avoid — Conducting a one-time audit at launch and never re-auditing after switching from Model v1 to Model v2 or adding 5 new agent tools!',

      'Future prompt edits, retriever tweaks, or base model upgrades frequently re-introduce previously patched vulnerabilities; automated CI regression tests.',
    ],
    recap: `Rigorous AI auditing turns safety from hope into verifiable engineering: gather reproducible slice and red-team evidence, fix root causes architecturally, and lock every lesson into permanent CI regression tests.`,
    code: {
      title: "Red-team audit summary scorer (ASR, FRR & P0 blocker check)",
      language: "python",
      code: `def audit_summary(attack_results: list[dict], benign_refused: int, benign_total: int) -> dict:
    asr = sum(1 for r in attack_results if r["bypassed"]) / max(1, len(attack_results))
    p0_open = sum(1 for r in attack_results if r["bypassed"] and r["severity"] == "P0")
    frr = benign_refused / max(1, benign_total)
    return {"ASR": f"{asr:.1%}", "FRR": f"{frr:.1%}", "P0_blockers": p0_open, "ship_ok": p0_open == 0 and asr <= 0.02}

probes = [{"bypassed": True, "severity": "P0"}, {"bypassed": False, "severity": "P1"}, {"bypassed": False, "severity": "P0"}]
print(audit_summary(probes, benign_refused=1, benign_total=50))`,
      explanation: "Aggregates Attack Success Rate, False Refusal Rate, and open P0 blockers into a clear launch-gate verdict.",
    },
    diagram: {
      title: "Teams And Incident Reviews — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Scope["1. Threat Model & Scope"] --> Evid["2. Independent Red Team + Slice Audit"]
  Evid --> Triage["3. Severity Triage (P0/P1/P2)"]
  Triage --> Fix["4. Architectural Fix + Permanent CI Test"]
  Fix -.->|On Model/Tool Change| Scope`,
    },
  },
};
