import type { TopicLesson } from "../topicLessons.js";

/**
 * Deep Learning — 14 authored chapters.
 * First-principles neural mechanics, PyTorch/TF, CNNs, Sequences, Diffusion,
 * Scaling Laws, Mechanistic Interpretability, and Transformer from Scratch.
 */
export const deepLearning: Record<string, TopicLesson> = {
  "ai-ml-deep-learning-neural-network-fundamentals": {
    intro: `A neural network is not an artificial brain — it is a **differentiable program made of alternating linear maps and simple nonlinear folds** ($x \\mapsto W_2 \\sigma(W_1 x + b_1) + b_2$). Without the nonlinearity $\\sigma$, stacking 100 linear layers collapses into a single matrix multiply $W_{\\text{eq}} x$; **with** simple piecewise bends like ReLU or GELU, deep layers fold space exponentially faster than shallow wide layers.

| Building block | Mathematical role | What fails without it |
|---|---|---|
| Linear layer $Wx + b$ | Rotates, stretches & mixes features | No learned representation |
| Nonlinearity (ReLU/GELU/SwiGLU) | Folds feature space | Deep net collapses to linear regression |
| Proper Init (He / Xavier) | Preserves activation variance $\\approx 1$ | Instant vanishing or exploding signals |`,
    prereq: `Matrix multiplication and reverse-mode chain rule.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Variance scaling | Know $\\text{Var}(c X) = c^2 \\text{Var}(X)$ | Explains why Xavier scales weights by $\\!1/\\sqrt{d_{\\text{in}}}$ |
| Chain rule | Multiply local derivatives backward | $\\partial L / \\partial w = (\\partial L / \\partial y)(\\partial y / \\partial z)(\\partial z / \\partial w)$ |`,
    foundations: `### Initialization Math (Why Variance = 1 Matters)

If $y = \\sum_{j=1}^{d_{\\text{in}}} w_j x_j$ with independent unit-variance inputs, then $\\text{Var}(y) = d_{\\text{in}} \\text{Var}(w)$. Setting $\\text{Var}(w) = 1 / d_{\\text{in}}$ (**Xavier/Glorot**) keeps signal variance steady for tanh/linear layers; **He/Kaiming** uses $\\!2 / d_{\\text{in}}$ to compensate for ReLU zeroing out half the distribution!

### Forward & Backward Equations (Vectorized Form)

For an $L$-layer MLP with pre-activations $z^{(\\ell)}$ and post-activations $a^{(\\ell)}$ ($a^{(0)} = x$):
$$z^{(\\ell)} = W^{(\\ell)} a^{(\\ell-1)} + b^{(\\ell)}, \\qquad a^{(\\ell)} = \\phi(z^{(\\ell)})$$

During backpropagation, define the error signal $\\delta^{(\\ell)} = \\frac{\\partial \\mathcal{L}}{\\partial z^{(\\ell)}}$. By the multivariate chain rule:
$$\\delta^{(\\ell)} = \\big((W^{(\\ell+1)})^\\top \\delta^{(\\ell+1)}\\big) \\odot \\phi'(z^{(\\ell)}), \\qquad \\frac{\\partial \\mathcal{L}}{\\partial W^{(\\ell)}} = \\delta^{(\\ell)} (a^{(\\ell-1)})^\\top$$

Look at the Jacobian factor $(W^{(\\ell+1)})^\\top \\text{diag}(\\phi'(z^{(\\ell)}))$: across $L$ layers, gradients multiply $L$ such matrices. If the average singular value is $\\!0.5$, gradients shrink by $\\!0.5^{20} \\approx 10^{-6}$ (vanishing); if it is $\\!2.0$, they blow up by $\\!2^{20} \\approx 10^6$ (exploding). Variance-preserving initialization (**He/Kaiming**: $\\text{Var}(W) = 2 / n_{\\text{in}}$ for ReLU; **Xavier/Glorot**: $\\!2 / (n_{\\text{in}} + n_{\\text{out}})$ for tanh) keeps $\\text{Var}(z^{(\\ell)}) \\approx 1$ across depth.`,
    concepts: [
      {
        title: "Forward pass, reverse-mode autograd, and activation saturation",
        body: `During training, every layer runs a forward pass (caching activations) and a backward pass (multiplying upstream gradients by local derivatives). If an activation saturates ($\\sigma'(z) \\approx 0$), its local derivative kills all upstream gradient flow.

\`\`\`widget
{"kind":"backprop","preset":"chain"}
\`\`\`

**Predict → Test → Explain.** Slide $w$ from 0.0 to $+2.5$ and watch $\\sigma'(z)$ collapse toward 0. Then switch to the **Vanishing Gradients** tab and compare Plain Sigmoid vs Pre-LN + Residual Skip at depth 24!

> **Common traps.** Initializing all weights to \`0.0\`! Every neuron in a hidden layer computes the exact same output and receives the exact same gradient forever — symmetry is never broken.`,
      },
      {
        title: "Modern activations: ReLU, GELU, and SwiGLU",
        body: `ReLU ($\\max(0, x)$) solved sigmoid saturation but can suffer "dying ReLU" when large negative biases lock a neuron at zero. Modern Transformers use smooth **GELU** or gated **SwiGLU** ($\\text{Swish}(x W_1) \\odot (x W_2)$), which dynamically gates information per token for consistently lower perplexity per FLOP.`,
      },
      {
        title: "Universal approximation vs depth efficiency (exponential folding)",
        body: `A 1-hidden-layer network can theoretically approximate any continuous function, but may need exponentially many neurons to do so. Deep networks compose piecewise linear folds across layers, creating up to $O((w/d)^L)$ distinct linear regions—explaining why depth achieves dramatically higher representational efficiency per parameter than width alone.`,
      },
    ],
    worked: [
      {
        title: "Sanity-checking a brand-new classifier on Step 0 before training",
        body: `**Check.** For a 10-class classifier with random initialization, initial cross-entropy loss MUST be near $-\\ln(1/10) = \\mathbf{2.303}$. If Step-0 loss is \`8.4\`, your logits are wildly over-scaled (bad init or missing normalization). Second check: verify the model can overfit a **single batch of 16 examples** to near-zero loss in 50 steps before launching a 10-hour run!`,
      },
      {
        title: 'Hand-tracing one full forward and backward step on a 2-layer MLP',
        body: `**Setup.** Scalar input $x = 2.0$, target $y = 1.0$, ReLU hidden unit ($w_1 = 0.5, b_1 = 0$), linear output ($w_2 = 1.5, b_2 = 0$), squared error $\\mathcal{L} = \\frac{1}{2}(\\hat{y} - y)^2$.

**Forward pass.**
- $z_1 = 0.5 \\times 2.0 = 1.0 \\implies a_1 = \\text{ReLU}(1.0) = 1.0$.
- $\\hat{y} = 1.5 \\times 1.0 = 1.5 \\implies \\mathcal{L} = \\frac{1}{2}(1.5 - 1.0)^2 = 0.125$.

**Backward pass.**
- $\\frac{\\partial \\mathcal{L}}{\\partial \\hat{y}} = \\hat{y} - y = 0.5$.
- $\\frac{\\partial \\mathcal{L}}{\\partial w_2} = 0.5 \\cdot a_1 = 0.50$.
- $\\frac{\\partial \\mathcal{L}}{\\partial a_1} = 0.5 \\cdot w_2 = 0.75$; since $z_1 > 0$, $\\text{ReLU}'(z_1) = 1 \\implies \\delta_1 = 0.75$.
- $\\frac{\\partial \\mathcal{L}}{\\partial w_1} = \\delta_1 \\cdot x = 0.75 \\times 2.0 = \\mathbf{1.50}$.

**SGD update ($\\eta = 0.1$).** $w_1 \\leftarrow 0.5 - 0.15 = 0.35$, $w_2 \\leftarrow 1.5 - 0.05 = 1.45$. New prediction $\\hat{y} = 1.45 \\times (0.35 \\times 2.0) = 1.015$ — loss drops from $\\!0.125$ to $\\mathbf{0.00011}$ in a single step!`,
      },
    ],
    exam: [
      {
        question: "Why does initializing all weights of an MLP to zero prevent it from learning?",
        answer: "Every neuron in the same layer receives identical inputs, produces identical outputs, and receives identical gradients on every step — so all neurons stay exact clones of each other forever.",
      },
      {
        question: "Why does He (Kaiming) initialization use variance $\\!2/d_{\\text{in}}$ instead of Xavier's $\\!1/d_{\\text{in}}$?",
        answer: "ReLU zeros out roughly half of the pre-activations (negative values), halving activation variance at each layer; multiplying weight variance by 2 restores unit variance across depth.",
      },
      {
        question: 'Why does initializing all weights of a neural network to the same constant $c$ (even $c = 0.1$, not just $c = 0$) break learning?',
        answer: 'Every neuron in layer $\\ell$ receives identical inputs, computes identical pre-activations $z_i^{(\\ell)}$, and receives identical backpropagated gradients $\\delta_i^{(\\ell)}$. By symmetry, all neurons in the layer remain identical clones forever — collapsing a width-1024 layer to the expressive power of a single neuron. Random symmetry-breaking initialization is mandatory.',
      },
    ],
    cheat: [
      "Without nonlinearities, any deep linear stack collapses into one matrix multiply.",
      "Init matters: Xavier ($\\!1/d_{\\text{in}}$) for linear/tanh, He ($\\!2/d_{\\text{in}}$) for ReLU; never all zeros.",
      "Check Step-0 loss ($\\approx \\ln C$ for $C$ classes) and overfit 1 tiny batch first.",
      "Residual skips ($x + F(x)$) create an unobstructed gradient highway to layer 1.",

      'Trap to avoid — Initializing all weights to 0.0!',

      'Every neuron in the same layer receives identical inputs, produces identical outputs, and receives identical gradients on every step — so all neurons stay.',
    ],
    recap: `Deep networks work when signal and gradient variance stay near 1 from layer 1 to layer $L$: pair proper initialization, non-saturating activations, and residual paths, and always verify Step-0 loss.`,
    code: {
      title: "Minimal 2-layer MLP forward + backward sanity check in PyTorch",
      language: "python",
      code: `import math, torch, torch.nn as nn

model = nn.Sequential(nn.Linear(32, 64), nn.GELU(), nn.Linear(64, 10))
x = torch.randn(16, 32)
y = torch.randint(0, 10, (16,))
loss = nn.functional.cross_entropy(model(x), y)
print(f"Step-0 loss: {loss.item():.3f} (expected ~ln(10) = {math.log(10):.3f})")`,
      explanation: "Verifies Step-0 cross-entropy matches theoretical uniform entropy before starting training.",
    },
    diagram: {
      title: "Learning Neural Network Fundamentals — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  In["Input x"] --> L1["Linear W1 + GELU"]
  L1 --> Res["Residual Highway x + F(x)"]
  Res --> Loss["Cross-Entropy -> Backward Autograd"]`,
    },
  },

  "ai-ml-deep-learning-pytorch": {
    intro: `PyTorch won AI research and production because of its **eager define-by-run autograd tape** paired with **\`torch.compile\`**, which fuses Pythonic modules into blazing Triton GPU kernels without forcing you to rewrite your code in C++. Knowing PyTorch well means mastering **shapes, devices, autograd boundaries, and data-loading throughput**.

| PyTorch idiom | Why it matters | Classic silent bug |
|---|---|---|
| \`model.train()\` vs \`model.eval()\` | Controls Dropout & BatchNorm stats | Evaluating with Dropout still ON! |
| \`torch.inference_mode()\` | Disables autograd + view tracking | OOM during validation loop |
| \`optimizer.zero_grad(set_to_none=True)\` | Clears accumulated \`.grad\` faster | Gradients silently summing across steps |`,
    prereq: `NumPy broadcasting and neural network fundamentals.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Dynamic graph | Know PyTorch builds the backward graph on every forward call | Regular Python \`if/for\` works natively inside \`forward()\` |`,
    foundations: `### The Golden PyTorch Training Loop

1. Move batch non-blocking (\`x.to(device, non_blocking=True)\`) from pinned CPU memory.
2. \`optimizer.zero_grad(set_to_none=True)\`.
3. Forward under \`torch.autocast("cuda", dtype=torch.bfloat16)\`.
4. \`loss.backward()\` $\\to$ \`clip_grad_norm_\` $\\to$ \`optimizer.step()\` $\\to$ \`scheduler.step()\`.

### Autograd Execution Graph & Memory Lifecycle

PyTorch builds a **dynamic directed acyclic graph (DAG)** on every forward op when \`requires_grad=True\`:
1. **Saved tensors for backward:** Each op saves only what its vector-Jacobian product (VJP) needs (e.g., \`y = x * w\` saves \`x\` and \`w\`; \`y = relu(x)\` saves only a 1-bit mask \`x > 0\`).
2. **Accumulation semantics:** Calling \`loss.backward()\` **adds** (\`+=\`) into \`param.grad\` rather than overwriting it. That enables gradient accumulation across micro-batches, but forgetting \`optimizer.zero_grad(set_to_none=True)\` causes silent gradient explosion across steps.
3. **Graph retention & leaks:** Storing \`losses.append(loss)\` instead of \`loss.item()\` keeps the entire computation graph alive in GPU VRAM until OOM. Always call \`.detach()\` or \`.item()\` when logging metrics.`,
    concepts: [
      {
        title: "Autograd memory, `.detach()`, and `torch.inference_mode()`",
        body: `Logging \`total_loss += loss\` instead of \`loss.item()\` keeps the **entire computation graph of every batch alive in GPU VRAM** until you crash with CUDA OOM! Always detach scalars (\`.item()\`) when logging and wrap validation in \`with torch.inference_mode():\`.

\`\`\`widget
{"kind":"backprop","preset":"chain"}
\`\`\`

**Predict → Test → Explain.** Every node in the forward graph holds references to tensors needed for backward derivatives — \`torch.inference_mode()\` skips allocating that entire tape, cutting validation memory in half.

> **Common traps.** In-place operations (\`x += 1\` or \`relu_(x)\`) on tensors required for backward gradients raise runtime errors or silently corrupt gradients.`,
      },
      {
        title: "Speeding up models 2× with `torch.compile` and `pin_memory`",
        body: `Standard eager PyTorch launches a separate CUDA kernel for every op (\`add\`, \`mul\`, \`gelu\`), burning time reading/writing HBM. \`torch.compile(model)\` traces the graph with TorchDynamo and fuses elementwise chains into a single Triton kernel — often delivering 1.5–2.5× free speedup.`,
      },
      {
        title: "Memory pinning, non-blocking transfers, and deterministic debugging",
        body: `To keep GPUs fed without stalls, pair \`DataLoader(num_workers=4, pin_memory=True, persistent_workers=True)\` with \`.to(device, non_blocking=True)\`. During debugging, disable cuDNN nondeterminism and call \`torch.autograd.set_detect_anomaly(True)\` only temporarily to pinpoint the exact layer producing a NaN gradient.`,
      },
    ],
    worked: [
      {
        title: "Fixing a mysterious CUDA OOM that only happened on epoch 1 batch 400",
        body: `**Bug.** \`losses.append(loss)\` stored PyTorch \`Tensor\` objects (with their full backward graph!) inside a Python list.

**Fix.** Change to \`losses.append(loss.detach().item())\` — VRAM stayed flat at 4.2 GB across 50 epochs.`,
      },
      {
        title: 'Debugging a silent GPU memory leak and wrong gradients in a PyTorch training loop',
        body: `**Symptom.** VRAM climbs by 180 MB every step until CUDA OOM at step 40, and validation accuracy is stuck at random chance.

**Root causes found by line-by-line audit.**
1. \`total_loss += loss\` kept a reference to every step's autograd graph instead of \`total_loss += loss.detach().item()\`.
2. \`optimizer.zero_grad()\` was placed **after** \`loss.backward()\` instead of before, wiping freshly computed gradients to zero right before \`optimizer.step()\`.
3. \`model.eval()\` was missing during validation, so Dropout stayed active and BatchNorm kept mutating running mean/variance on validation batches.

**Fix.** Wrap validation in \`with torch.inference_mode():\`, zero gradients with \`set_to_none=True\` at loop start, and log \`loss.item()\`. VRAM stabilizes at a flat 4.2 GB and validation accuracy jumps to 93.4%.`,
      },
    ],
    exam: [
      {
        question: "What goes wrong if you forget `model.eval()` and `torch.inference_mode()` during validation?",
        answer: "Without `model.eval()`, Dropout keeps randomly zeroing activations and BatchNorm updates running statistics on validation batches. Without `torch.inference_mode()`, PyTorch builds and stores autograd graphs for every validation batch, wasting memory and compute.",
      },
      {
        question: "Why does `losses.append(loss)` inside a training loop cause an out-of-memory leak?",
        answer: "Each `loss` tensor holds a reference to its entire backward computation graph and intermediate activations; storing the tensor in a list prevents Python/CUDA from freeing previous batches' activations.",
      },
      {
        question: 'What is the exact difference between `torch.no_grad()` and `torch.inference_mode()`, and when does `.detach()` differ from both?',
        answer: '`torch.no_grad()` disables autograd graph recording for ops inside its context. `torch.inference_mode()` goes further by also disabling version-counter tracking and view-tracking metadata, making inference tensors faster and lower-overhead (at the cost that they cannot later participate in autograd). `.detach()` operates on a single tensor, returning a view that shares storage with the original tensor but is severed from the backward graph.',
      },
    ],
    cheat: [
      "Always call `loss.item()` when accumulating metrics (never store graph-attached tensors).",
      "Toggle `model.train()` and `model.eval()` + `torch.inference_mode()` strictly.",
      "Use `optimizer.zero_grad(set_to_none=True)` and `DataLoader(..., pin_memory=True, num_workers=4)`.",
      "Use `torch.compile(model)` to fuse memory-bound elementwise ops into Triton kernels.",
      "Save `state_dict()` (or `safetensors`), never pickled full model classes.",

      'Trap to avoid — In-place operations (`x += 1` or `relu_(x)`) on tensors required for backward gradients raise runtime errors or silently corrupt gradients.`,',
    ],
    recap: `Idiomatic PyTorch keeps GPU utilization high and memory leak-free through strict eval/inference guards, detached logging, pinned async data loading, and \`torch.compile\` kernel fusion.`,
    code: {
      title: "Clean, leak-free PyTorch eval loop",
      language: "python",
      code: `import torch

@torch.inference_mode()
def evaluate(model, loader, device):
    model.eval()
    total_loss, total_n = 0.0, 0
    for x, y in loader:
        x, y = x.to(device, non_blocking=True), y.to(device, non_blocking=True)
        logits = model(x)
        total_loss += torch.nn.functional.cross_entropy(logits, y, reduction="sum").item()
        total_n += y.size(0)
    return total_loss / max(1, total_n)`,
      explanation: "Uses `@torch.inference_mode()`, `model.eval()`, non-blocking GPU copies, and `.item()` so validation never leaks memory or corrupts BatchNorm.",
    },
    diagram: {
      title: "Deep Learning Pytorch — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  DL["DataLoader (num_workers + pin_memory)"] --> GPU["Async H2D Copy"]
  GPU --> Comp["torch.compile + BF16 Autocast"]
  Comp --> Opt["Backward -> Clip -> AdamW Step"]`,
    },
  },

  "ai-ml-deep-learning-tensorflow-and-keras": {
    intro: `While PyTorch dominates open-source LLM research, **TensorFlow, Keras 3, and TFLite/LiteRT** power massive mobile, edge, browser, and TPU deployments. Modern **Keras 3** is even multi-backend — letting you write one clean high-level model and run it on JAX, PyTorch, or TensorFlow seamlessly.

| Layer | Role | Production strength |
|---|---|---|
| \`tf.data\` pipeline | Prefetched C++ input pipeline | Keeps TPUs/GPUs fed with \`.cache().prefetch(AUTOTUNE)\` |
| \`@tf.function\` / XLA | Compiles Python into static XLA graph | Eliminates Python overhead in serving |
| TFLite / SavedModel | Portable deployment artifact | On-device mobile & edge INT8 inference |`,
    prereq: `Neural network fundamentals and tensors.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Graph tracing | Know \`@tf.function\` traces Python once per input shape/dtype | Passing varying Python ints causes costly retracing! |`,
    foundations: `### Keras Functional API vs Subclassing

Use the **Functional API** (\`inputs -> layers -> outputs\`) whenever your graph is a static DAG (gives free shape validation, serialization, and graph plots). Use \`keras.Model\` subclassing when you need dynamic control flow or custom \`train_step\` logic.

### Eager Execution vs. \`@tf.function\` XLA Tracing

In TensorFlow 2, Python code runs eagerly by default for easy debugging, while \`@tf.function\` traces Python operations into a static **AutoGraph** representation that **XLA (Accelerated Linear Algebra)** fuses into single GPU/TPU kernels:
- **Retracing hazard:** Passing a varying Python primitive (like \`step=1\`, \`step=2\`) into a \`@tf.function\` triggers a brand-new graph compilation on every call — destroying throughput. Pass \`tf.Tensor\` arguments or specify \`input_signature\` to trace exactly once.
- **Data pipeline invariant:** GPU utilization collapses if CPU preprocessing starves the device. Always chain \`dataset.cache().shuffle(buf).batch(B).prefetch(tf.data.AUTOTUNE)\` so batch $t+1$ is decoded on CPU in parallel while batch $t$ trains on GPU.`,
    concepts: [
      {
        title: "Avoiding `@tf.function` retracing traps and building fast `tf.data` pipelines",
        body: `Passing a raw Python integer or changing tensor shapes on every call to a \`@tf.function\` triggers a slow graph retrace every step. Pass \`tf.Tensor\` arguments with fixed \`input_signature\` and feed data via \`tf.data.Dataset.map(..., num_parallel_calls=AUTOTUNE).batch(B).prefetch(AUTOTUNE)\`.

\`\`\`widget
{"kind":"mlopsserve","preset":"quant"}
\`\`\`

**Predict → Test → Explain.** Explore how INT8/INT4 post-training quantization shrinks model footprints 4× for mobile/edge runtimes like TFLite/LiteRT and server inference.

> **Common traps.** Calling \`.cache()\` **after** random data augmentation freezes the first epoch's random crops forever! Always put \`.cache()\` before stochastic \`.map(augment)\`.`,
      },
      {
        title: "Multi-backend Keras 3 portability",
        body: `By importing \`keras.ops\` instead of raw \`tf.*\`, the same model code trains on JAX (for fast XLA/TPU scaling) or PyTorch without rewriting layers.`,
      },
      {
        title: "tf.data input pipelines and SavedModel / TFLite export",
        body: `In TensorFlow, GPU starvation is usually solved by chaining \`dataset.cache().shuffle().batch().prefetch(tf.data.AUTOTUNE)\` so CPU preprocessing overlaps GPU compute. For deployment, export clean \`SavedModel\` graphs (or quantized \`TFLite\` flatbuffers for Android/edge devices) with explicit serving input signatures.`,
      },
    ],
    worked: [
      {
        title: "Fixing a 10× slowdown caused by `@tf.function` retracing",
        body: `**Bug.** Calling \`step(x, step_idx)\` where \`step_idx\` was a Python \`int\` retraced the entire XLA graph on every iteration!

**Fix.** Wrap \`step_idx\` as a \`tf.Tensor\` (\`tf.constant(step_idx)\`) or \`tf.Variable\`, cutting step time from 180 ms to 14 ms.`,
      },
      {
        title: 'Diagnosing a 12× slowdown caused by `@tf.function` retracing on variable sequence lengths',
        body: `**Problem.** A Keras text classifier trained at 800 samples/sec with padded fixed-length batches, but dropped to 65 samples/sec when switched to dynamic batch padding.

**Diagnosis.** Every unique batch length \`(B, 37)\`, \`(B, 42)\`, \`(B, 51)\` had a distinct static shape signature, forcing \`@tf.function\` to retrace and recompile a new XLA graph dozens of times per epoch.

**Fix.** Specify \`input_signature=[tf.TensorSpec(shape=[None, None], dtype=tf.int32)]\` (or bucket sequences into 4 fixed lengths: 64, 128, 256, 512). Graph traces drop from 190 to 4, and throughput jumps back to 780 samples/sec.`,
      },
    ],
    exam: [
      {
        question: "Why does placing `.cache()` after random image augmentation in `tf.data` hurt generalization?",
        answer: "`.cache()` memorizes the output of upstream operations after epoch 1, so every subsequent epoch sees the exact same augmented images instead of fresh random augmentations.",
      },
      {
        question: "What causes repeated retracing in `@tf.function`, and how do you stop it?",
        answer: "Passing distinct Python primitives or changing tensor shapes triggers a new trace per signature. Pass `tf.Tensor` inputs and specify `input_signature` with `None` for variable batch dimensions.",
      },
      {
        question: 'Why does `tf.data.Dataset.prefetch(tf.data.AUTOTUNE)` speed up training without changing any math or batch statistics?',
        answer: '`prefetch` decouples producer (CPU disk I/O, image decoding, augmentation) from consumer (GPU/TPU forward + backward pass) using a background buffer. While the accelerator computes step $t$, CPU threads prepare step $t+1$, hiding data-loading latency behind compute latency without altering batch contents or ordering.',
      },
    ],
    cheat: [
      "Order `tf.data`: read -> `.cache()` -> `.shuffle()` -> `.map(augment)` -> `.batch()` -> `.prefetch(AUTOTUNE)`.",
      "Pass `tf.Tensor` (not Python ints) into `@tf.function` to prevent retracing.",
      "Use Keras 3 `keras.ops` for backend-agnostic JAX/PyTorch/TF code.",
      "Export INT8 quantized TFLite / LiteRT models for low-latency mobile deployment.",

      'Trap to avoid — Calling `.cache()` **after** random data augmentation freezes the first epoch\'s random crops forever!',

      'Passing distinct Python primitives or changing tensor shapes triggers a new trace per signature.',
    ],
    recap: `TensorFlow and Keras 3 excel at clean high-level APIs, high-throughput \`tf.data\` streaming, XLA graph compilation, and portable edge/mobile quantization.`,
    code: {
      title: "High-throughput Keras 3 Functional model + tf.data order",
      language: "python",
      code: `import keras

inputs = keras.Input(shape=(64,))
x = keras.layers.Dense(128, activation="gelu")(inputs)
x = keras.layers.LayerNormalization()(x)
outputs = keras.layers.Dense(10)(x)
model = keras.Model(inputs, outputs)
model.compile(
    optimizer=keras.optimizers.AdamW(learning_rate=3e-4),
    loss=keras.losses.SparseCategoricalCrossentropy(from_logits=True),
)`,
      explanation: "Uses raw logits (`from_logits=True`) for numerical stability and clean Functional API topology.",
    },
    diagram: {
      title: "Learning Tensorflow And Keras — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Files["Sharded TFRecords / Images"] --> Pipe["tf.data: cache -> shuffle -> map -> prefetch"]
  Pipe --> XLA["@tf.function / XLA Compiled Graph"]
  XLA --> Edge["SavedModel / TFLite INT8"]`,
    },
  },

  "ai-ml-deep-learning-cnns-and-computer-vision": {
    intro: `An MLP flattening a $\\!224 \\times 224 \\times 3$ image into a vector needs **150,528 weights per single hidden neuron** and forgets that a cat in the top-left is the same cat in the bottom-right. **Convolutional Neural Networks (CNNs)** bake two physical laws of images directly into the architecture: **locality** (small 3×3 kernels) and **translation equivariance** (weight sharing across space).

| CNN primitive | What it computes | Parameter & compute win |
|---|---|---|
| 3×3 Conv2D | Local spatial filter shared everywhere | $\\!1000\\times$ fewer weights than dense layer |
| Stride $S$ / Dilations | Downsamples or expands receptive field | Multi-scale features (edges $\\to$ parts $\\to$ objects) |
| Residual Block (\`x + F(x)\`) | Learns residual refinement | Enables 50–150+ layer deep vision backbones |`,
    prereq: `Tensors, backpropagation, and basic image channels \`(B, C, H, W)\`.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Output spatial formula | Compute $H_{\\text{out}} = \\lfloor(H + 2P - K)/S\\rfloor + 1$ | For $K=3, P=1, S=1$, spatial size stays unchanged! |`,
    foundations: `### Receptive Field Growth

Two stacked 3×3 convolutions have the exact same 5×5 receptive field as one 5×5 convolution, but use **28% fewer parameters** ($\\!2\\times 9 = 18$ vs 25) and inject an extra nonlinearity! Modern ConvNeXt and MobileNet backbones further split convolutions into **depthwise separable convolutions** (spatial $K\\times K$ per channel + 1×1 pointwise channel mixer), slashing FLOPs by **8–9×**.

### Output Spatial Geometry & Parameter Efficiency Proof

For a 2D convolution with input height $H$, kernel size $K$, padding $P$, stride $S$, and dilation $D$:
$$H_{\\text{out}} = \\left\\lfloor \\frac{H + 2P - D(K - 1) - 1}{S} \\right\\rfloor + 1$$

Why do modern CNNs stack two $\\!3\\times 3$ convolutions instead of one $\\!5\\times 5$?
- **Identical receptive field:** Two $\\!3\\times 3$ layers see a $\\!5\\times 5$ input patch.
- **Fewer parameters:** For $C$ channels, $\\!2 \\times (9 C^2) = 18 C^2$ vs. $\\!25 C^2$ (a **28% parameter reduction**).
- **Double nonlinearity:** Two ReLU/GELU layers instead of one give a richer decision boundary.

With **depthwise separable convolutions** (MobileNet/ConvNeXt), factorizing a standard $K\\times K\\times C_{\\text{in}}\\times C_{\\text{out}}$ conv into depthwise ($K^2 C_{\\text{in}}$) + $\\!1\\times 1$ pointwise ($C_{\\text{in}} C_{\\text{out}}$) cuts FLOPs by a factor of $\\frac{1}{C_{\\text{out}}} + \\frac{1}{K^2} \\approx 8\\text{–}9\\times$ for $K=3$.`,
    concepts: [
      {
        title: "Spatial output shapes, stride, padding, and receptive fields",
        body: `Every stride-2 layer halves height and width while typically doubling channel depth ($C: 64 \\to 128 \\to 256 \\to 512$), trading spatial resolution for rich semantic features.

\`\`\`widget
{"kind":"convvision","preset":"conv"}
\`\`\`

**Predict → Test → Explain.** Set $K=3, S=2, P=1$ on a 224×224 input and verify the exact 112×112 output; then try $K=5, P=0$ and watch border pixels vanish.

> **Common traps.** Using \`BatchNorm\` with tiny batch sizes (2 or 4 images, common in high-res segmentation/detection) produces wildly noisy batch statistics — switch to **GroupNorm** or **LayerNorm**!`,
      },
      {
        title: "Transfer learning & augmentation discipline",
        body: `Almost nobody trains a vision backbone from random weights on 5,000 images. Start from a pretrained ConvNeXt/ResNet/ViT backbone, freeze early edge filters initially (or use a $\\!10\\times$ smaller LR on the backbone than the new head), and apply domain-valid augmentations (random crop, color jitter, Mixup — never horizontal flip on digits or medical scans where left/right matters!).`,
      },
      {
        title: "Depthwise separable convolutions and modern ConvNeXt upgrades",
        body: `MobileNets factorize a 3×3 conv into a per-channel depthwise conv plus a 1×1 pointwise mix, slashing FLOPs by ~8x for edge devices. Modern **ConvNeXt** adopts Transformer-era recipes—7×7 depthwise kernels, LayerNorm, GELU, and inverted bottlenecks—matching Swin Transformers on ImageNet with pure convolutions.`,
      },
    ],
    worked: [
      {
        title: "Why depthwise separable convs make MobileNet 8× faster",
        body: `**Standard 3×3 conv** ($C_{\\text{in}}=128 \\to C_{\\text{out}}=128$): $\\!3\\times 3 \\times 128 \\times 128 = \\mathbf{147{,}456}$ weights.

**Depthwise separable**: $(3\\times 3 \\times 128) + (1\\times 1 \\times 128 \\times 128) = 1{,}152 + 16{,}384 = \\mathbf{17{,}536}$ weights — **8.4× fewer FLOPs** with nearly identical accuracy!`,
      },
      {
        title: 'Computing receptive field growth and FLOPs across a 3-stage CNN stem',
        body: `**Setup.** Input image \`224×224×3\`.
- **Layer 1:** Conv $\\!7\\times 7$, $C_{\\text{out}} = 64$, stride $S=2$, padding $P=3$. Output size: $\\lfloor (224 + 6 - 7)/2 \\rfloor + 1 = 112$. Receptive field $r_1 = 7$, effective jump $j_1 = 2$.
- **Layer 2:** MaxPool $\\!3\\times 3$, $S=2$, $P=1$. Output size: $\\!56\\times 56\\times 64$. Receptive field $r_2 = r_1 + (3 - 1) j_1 = 7 + 4 = 11$, jump $j_2 = 4$.
- **Layer 3:** Conv $\\!3\\times 3$, $S=1$, $P=1$. Output size: $\\!56\\times 56\\times 64$. Receptive field $r_3 = 11 + (3 - 1)\\times 4 = \\mathbf{19\\times 19}$ pixels.

**Takeaway.** Every stride-2 layer doubles the effective jump $j$, so deep $\\!3\\times 3$ layers rapidly cover the whole image without ever paying for huge kernels.`,
      },
    ],
    exam: [
      {
        question: "Why do two stacked 3×3 convolutions beat a single 5×5 convolution?",
        answer: "They achieve the exact same 5×5 effective receptive field while using fewer parameters ($\\!18 C^2$ vs $\\!25 C^2$) and adding an extra nonlinear activation layer between them.",
      },
      {
        question: "Why does BatchNorm degrade severely when fine-tuning an object detector with batch size 2 per GPU?",
        answer: "Batch mean and variance estimated over only 2 images have huge sampling noise, destabilizing activations and mismatching inference running stats. Use GroupNorm or SyncBatchNorm instead.",
      },
      {
        question: 'A CNN has 99% accuracy on training photos taken upright, but drops to 42% when images are rotated 90 degrees. Why didn\'t convolutions prevent this?',
        answer: 'Standard 2D convolutions are **translation-equivariant** ($f(T_x(I)) = T_x(f(I))$), NOT rotation-equivariant or scale-equivariant. A horizontal edge filter responds strongly to a $\\!0^\\circ$ edge and weakly to a $\\!90^\\circ$ rotated edge. Achieving rotation robustness requires rotation data augmentation, test-time augmentation, or group-equivariant (E(2)/steerable) convolutions.',
      },
    ],
    cheat: [
      "Conv2D output size: $\\lfloor(H + 2P - K)/S\\rfloor + 1$.",
      "Replace large kernels with stacked 3×3 convs + residual skips.",
      "Use depthwise separable convs (MobileNet/ConvNeXt) for edge/fast vision.",
      "Switch BatchNorm -> GroupNorm when batch size per GPU is $< 8$.",
      "Fine-tune pretrained vision backbones with differential learning rates.",

      'Trap to avoid — Using `BatchNorm` with tiny batch sizes (2 or 4 images, common in high-res segmentation/detection) produces wildly noisy batch statistics — switch to.',
    ],
    recap: `CNNs harness spatial locality and weight sharing to build hierarchical visual representations cleanly from edges to objects — and remain fast, data-efficient workhorses alongside Vision Transformers.`,
    code: {
      title: "Depthwise separable residual block in PyTorch",
      language: "python",
      code: `import torch.nn as nn

class DepthwiseSepBlock(nn.Module):
    def __init__(self, c: int):
        super().__init__()
        self.net = nn.Sequential(
            nn.Conv2d(c, c, kernel_size=3, padding=1, groups=c, bias=False),
            nn.GroupNorm(8, c),
            nn.GELU(),
            nn.Conv2d(c, c, kernel_size=1),
        )
    def forward(self, x):
        return x + self.net(x)`,
      explanation: "Combines depthwise spatial filtering (`groups=c`), batch-size-independent GroupNorm, pointwise mixing, and a residual skip.",
    },
    diagram: {
      title: "CNNS And Computer Vision — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Img["Image (3, 224, 224)"] --> Stem["Strided Conv Stem"]
  Stem --> Stages["Residual Stages (Halve H/W, Double C)"]
  Stages --> Pool["Global Avg Pool -> Classifier Head"]`,
    },
  },

  "ai-ml-deep-learning-sequence-models": {
    intro: `Before Transformers, recurrent networks (RNNs, LSTMs, GRUs) read text one token at a time, compressing the entire past into a single fixed-size hidden vector $h_t$. Understanding **why** RNNs hit two fundamental walls — **sequential non-parallelizability** and **fixed-state information bottlenecks** — explains why Transformers took over and why modern State-Space Models (**Mamba / S4**) are staging a comeback for ultra-long sequences!

| Sequence family | Training parallelism | Inference memory per token | Long-range recall |
|---|---|---|---|
| RNN / LSTM / GRU | Sequential $O(T)$ (slow!) | Constant $O(1)$ state | Decays over long spans |
| Transformer Attention | Parallel $O(1)$ depth | Linear $O(T)$ KV-cache | Exact $O(1)$-hop lookup |
| State Space (Mamba) | Parallel scan $O(\\log T)$ | Constant $O(1)$ state | Strong selective memory |`,
    prereq: `Backpropagation and matrix multiplication.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| BPTT | Know unrolling an RNN $T$ steps multiplies $W_{hh}$ $T$ times | Eigenvalues $<1$ vanish; $>1$ explode |`,
    foundations: `### How LSTM Gates Rescue Gradients

A vanilla RNN multiplies gradients by $W_{hh}^\\top$ at every step, causing exponential vanishing or explosion. An **LSTM** adds a linear **cell-state highway** $c_t = f_t \\odot c_{t-1} + i_t \\odot \\tilde{c}_t$ controlled by forget/input gates — the exact temporal ancestor of ResNet skip connections!

### Backpropagation Through Time (BPTT) & the LSTM Constant Error Carousel

In a vanilla RNN $h_t = \\tanh(W_{hh} h_{t-1} + W_{xh} x_t)$, the gradient from step $T$ back to step $\\!1$ multiplies the recurrent Jacobian $T-1$ times:
$$\\frac{\\partial h_T}{\\partial h_1} = \\prod_{t=2}^T \\text{diag}\\big(1 - h_t^2\\big) W_{hh}$$

Because $\\!1 - h_t^2 \\le 1$, whenever the largest singular value $\\sigma_{\\max}(W_{hh}) < 1$, gradients decay exponentially with horizon $T$ (making dependencies 50 tokens apart untrainable); whenever $\\sigma_{\\max}(W_{hh}) > 1$, gradients explode (requiring **gradient clipping** $\\|g\\|_2 \\le \\tau$).

**How LSTM breaks the bottleneck:** The cell state updates **additively**, $c_t = f_t \\odot c_{t-1} + i_t \\odot \\tilde{c}_t$, so $\\frac{\\partial c_t}{\\partial c_{t-1}} = f_t$. When the forget gate $f_t \\approx 1$, gradients flow backward across hundreds of timesteps without multiplying by $W_{hh}$ at all — the exact same additive-highway principle later generalized by ResNets and Transformer residual streams.`,
    concepts: [
      {
        title: "Information bottleneck vs direct attention lookups",
        body: `Compressing a 10,000-word contract into one 512-float hidden vector $h_T$ inevitably loses exact names and numbers. Attention breaks that bottleneck by letting every token attend directly to any earlier token in one hop.

\`\`\`widget
{"kind":"attention","preset":"decoder"}
\`\`\`

**Predict → Test → Explain.** Click token \`"it"\` and watch attention pull context directly from \`"trophy"\` 5 steps earlier with zero recurrent decay.

> **Common traps.** Training an RNN/LSTM without gradient clipping (\`clip_grad_norm_(params, 1.0)\`) — one long sequence causes an exploding gradient cliff.`,
      },
      {
        title: "Modern State-Space Models (S4 / Mamba)",
        body: `Mamba revives recurrent constant-$O(1)$ inference memory by making the state transition input-dependent (selective gating) and computing training in parallel via a hardware-aware prefix scan — blending linear scaling on 100K-token streams with strong recall.`,
      },
      {
        title: "Teacher forcing vs exposure bias and modern State Space Models (Mamba)",
        body: `During training, RNNs receive ground-truth previous tokens (**teacher forcing**), but at inference they consume their own predictions—causing compounding drift (**exposure bias**). Modern Selective State Space Models (**Mamba**) revive linear-time $O(T)$ recurrence with input-dependent gating and hardware-aware parallel scans, bridging RNN efficiency and Transformer quality.`,
      },
    ],
    worked: [
      {
        title: "Choosing between GRU, Transformer, and Mamba for 50Hz wearable sensor streams",
        body: `**Constraint.** 10-minute ECG stream = 30,000 samples on a low-power microcontroller. Quadratic $O(T^2)$ attention blows up memory ($\\!9\\times 10^8$ pairs); a compact **GRU / 1D-Conv + State-Space** model streams in $O(1)$ RAM at 1 ms per sample.`,
      },
      {
        title: 'Why gradient clipping rescues exploding RNNs but cannot fix vanishing gradients',
        body: `**Scenario.** Training a 2-layer RNN on 100-step financial sequences produces \`NaN\` loss at step 12; after adding \`clip_grad_norm_(params, max_norm=1.0)\`, training stabilizes, yet the model ignores events from 40 steps ago.

**Mathematical diagnosis.**
- **Exploding direction ($\\sigma_{\\max} = 1.2$):** $\\!1.2^{50} \\approx 9{,}100$, causing a massive step that overshoots the loss valley. Rescaling $g \\leftarrow g \\cdot \\frac{\\tau}{\\|g\\|}$ preserves gradient direction while capping step size.
- **Vanishing direction ($\\sigma_{\\min} = 0.8$):** $\\!0.8^{50} \\approx 1.4 \\times 10^{-5}$. The long-range gradient is swamped by short-range terms (steps $t-1, t-2$) inside the same sum $g = \\sum_k g_k$; rescaling $g$ scales the noise and short-range terms by the exact same factor, leaving the long-range signal buried.

**Fix.** Switch to LSTM/GRU with forget-gate bias initialized to $+1.0$, or replace recurrence with causal self-attention (path length $O(1)$).`,
      },
    ],
    exam: [
      {
        question: "What are the two core architectural limitations of LSTMs that motivated Transformers?",
        answer: "1) Strictly sequential $h_{t-1} \\to h_t$ recurrence prevents parallelizing across time steps during GPU training; 2) Compressing arbitrary-length history into a single fixed-size vector creates an information bottleneck on long-range dependencies.",
      },
      {
        question: "How does an LSTM cell state mitigate vanishing gradients across time?",
        answer: "The additive update $c_t = f_t \\odot c_{t-1} + i_t \\odot \\tilde{c}_t$ creates a near-linear gradient highway when the forget gate $f_t \\approx 1$, avoiding repeated squashing through $\\tanh$ derivatives.",
      },
      {
        question: 'Why should LSTM forget-gate biases $b_f$ be initialized to $+1.0$ (or $+2.0$) instead of $\\!0.0$?',
        answer: 'At $b_f = 0$, $\\sigma(0) = 0.5$, so the cell state decays by $\\!0.5^T$ at initialization — forgetting everything within 10 steps before training even begins. Initializing $b_f = +1$ sets $\\sigma(1) \\approx 0.73$ (and $b_f = +2$ gives $\\!0.88$), letting information and gradients flow across long horizons from step 0.',
      },
    ],
    cheat: [
      "RNNs/LSTMs have $O(1)$ inference memory but $O(T)$ sequential training bottleneck.",
      "LSTM cell state $c_t$ is a gated additive residual highway across time.",
      "Always clip gradients (`max_norm=1.0`) when training recurrent models.",
      "Transformers win on exact associative recall; SSMs (Mamba) shine on ultra-long $O(T)$ streams.",

      'Trap to avoid — Training an RNN/LSTM without gradient clipping (`clip_grad_norm_(params, 1.0)`) — one long sequence causes an exploding gradient cliff.`,',

      '1) Strictly sequential $h_{t-1} \\to h_t$ recurrence prevents parallelizing across time steps during GPU training; 2) Compressing arbitrary-length history into.',
    ],
    recap: `Sequence modeling trades off parallel training, inference state size, and associative recall — from gated LSTMs to exact Transformer attention to linear-time selective State-Space Models.`,
    code: {
      title: "Packed variable-length GRU encoder in PyTorch",
      language: "python",
      code: `import torch, torch.nn as nn

gru = nn.GRU(input_size=64, hidden_size=128, num_layers=2, batch_first=True, dropout=0.1)
x = torch.randn(8, 50, 64)
out, h_n = gru(x)  # out: (8, 50, 128), h_n: (2, 8, 128)
print("Final layer hidden state:", h_n[-1].shape)`,
      explanation: "Uses `batch_first=True` for clean `(B, T, d)` shape consistency across sequence modules.",
    },
    diagram: {
      title: "Deep Learning Sequence Models — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  RNN["RNN/LSTM: O(1) State, Sequential Train"] --> Trans["Transformer: O(T) KV-Cache, Parallel Train"]
  Trans --> SSM["Mamba/SSM: O(1) Selective State, Parallel Scan"]`,
    },
  },

  "ai-ml-deep-learning-generative-models": {
    intro: `Discriminative models draw a fence between cats and dogs ($P(y \\mid x)$); **generative models** learn the entire underlying distribution $P(x)$ so they can synthesize realistic text, photorealistic images, molecules, and audio from scratch. Four families dominate modern generative AI — and understanding their trade-offs tells you immediately which one to pick.

| Generative family | Core mechanism | Signature trade-off |
|---|---|---|
| **Autoregressive (LLMs)** | Exact chain rule $\\prod P(x_t \\mid x_{<t})$ | Exact likelihood & top text quality; sequential decode |
| **VAE** | Latent bottleneck + ELBO (recon + KL) | Fast smooth latents; blurry pixels if used alone |
| **GAN** | Generator vs Discriminator minimax game | Sharp 1-step samples; unstable training / mode collapse |
| **Diffusion / Flow Matching** | Iterative denoising from Gaussian noise | State-of-the-art images/video; multi-step sampling |`,
    prereq: `KL divergence, cross-entropy, and neural backbones.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Reparameterization trick | Write $z = \\mu + \\sigma \\odot \\epsilon$ ($\\epsilon \\sim \\mathcal{N}(0, I)$) | Moves randomness outside the gradient path so backprop flows through $\\mu, \\sigma$ |`,
    foundations: `### Why Latent Diffusion & Flow Matching Won Visual Generation

Running diffusion directly on $\\!1024\\times 1024\\times 3$ pixels is brutally expensive. **Latent Diffusion (SDXL / Flux)** first compresses images $\\!8\\times$ spatially with a **VAE** into compact latents, runs iterative denoising / **Flow Matching** (straight ODE trajectories from noise to data!) with a Diffusion Transformer (DiT), and decodes back to pixels!

### The Evidence Lower Bound (ELBO) & Reparameterization Trick

For a latent-variable model $p_\\theta(x) = \\int p_\\theta(x \\mid z) p(z)\\,dz$, the marginal likelihood is intractable. Introducing an encoder $q_\\phi(z \\mid x)$ and applying Jensen's inequality gives the **ELBO**:
$$\\log p_\\theta(x) \\ge \\underbrace{\\mathbb{E}_{q_\\phi(z \\mid x)}[\\log p_\\theta(x \\mid z)]}_{\\text{Reconstruction fidelity}} - \\underbrace{D_{\\text{KL}}\\big(q_\\phi(z \\mid x) \\,\\|\\, p(z)\\big)}_{\\text{Latent regularity}}$$

To backpropagate through the stochastic sample $z \\sim \\mathcal{N}(\\mu_\\phi(x), \\sigma_\\phi^2(x))$, the **reparameterization trick** writes $z = \\mu_\\phi(x) + \\sigma_\\phi(x) \\odot \\epsilon$ with $\\epsilon \\sim \\mathcal{N}(0, I)$, pushing randomness outside the gradient path.

**Diffusion / Flow Matching contrast:** Instead of compressing $x$ into a small bottleneck $z$ (which causes VAE blurriness) or playing a fragile minimax game (GAN mode collapse), diffusion models learn the **score function** $\\nabla_{x_t} \\log p_t(x_t)$ (equivalently predicting noise $\\epsilon_\\theta(x_t, t)$ or velocity $v_\\theta$) over $T$ noise levels — trading slower multi-step sampling for rock-solid training stability and full mode coverage.`,
    concepts: [
      {
        title: "Forward noise schedule and Classifier-Free Guidance (CFG)",
        body: `Forward diffusion corrupts clean data $x_0$ into pure Gaussian noise $x_T \\sim \\mathcal{N}(0, I)$ in closed form: $x_t = \\sqrt{\\bar{\\alpha}_t} x_0 + \\sqrt{1 - \\bar{\\alpha}_t} \\epsilon$. The neural network simply learns to predict the noise $\\epsilon$ (or velocity $v = x_1 - x_0$ in Flow Matching). At inference, **Classifier-Free Guidance** extrapolates away from the unconditional prediction toward the prompt condition.

\`\`\`widget
{"kind":"diffusion","preset":"cfg"}
\`\`\`

**Predict → Test → Explain.** Slide timestep $t$ from $\\!1000 \\to 0$ to watch signal emerge from noise, then push CFG $w$ past 11 to see why over-guiding causes oversaturated artifacts.

> **Common traps.** Training a VAE with a too-heavy KL weight $\\beta$ causes **posterior collapse** — the encoder outputs pure $\\mathcal{N}(0, I)$ noise and the decoder ignores the latent code completely!`,
      },
      {
        title: "Why Flow Matching is replacing classic DDPM",
        body: `DDPM follows curved stochastic noise paths requiring 50–1,000 steps. **Rectified Flow / Flow Matching** trains a velocity field along straight lines between noise $x_0$ and data $x_1$, enabling crisp high-resolution generation in just 10–25 steps (or 1–4 steps after distillation).`,
      },
      {
        title: "Likelihood vs sample quality trade-off across VAEs, GANs, and Diffusion",
        body: `VAEs maximize a clean variational lower bound (ELBO) with fast 1-step sampling but slightly blurry outputs; GANs sharpen samples via adversarial games yet suffer mode collapse and training instability; Diffusion and Flow Matching unify stable likelihood-like training with razor-sharp multi-step generation.`,
      },
    ],
    worked: [
      {
        title: "Fixing blurry reconstructions in a custom Latent VAE",
        body: `**Symptom.** Pure pixel MSE + KL produced smooth, muddy textures.

**Fix.** Replace pure MSE with **L1 + Perceptual (LPIPS) + lightweight PatchGAN adversarial loss** — the exact recipe used in Stable Diffusion and Flux VAEs for razor-sharp reconstructions.`,
      },
      {
        title: 'Computing the exact closed-form Gaussian KL divergence in a VAE',
        body: `**Setup.** A 2D latent encoder outputs $\\mu = (1.0, -0.5)$ and $\\sigma = (0.5, 2.0)$ against a standard normal prior $p(z) = \\mathcal{N}(0, I)$.

**Formula.** For diagonal Gaussians,
$$D_{\\text{KL}}(\\mathcal{N}(\\mu, \\sigma^2) \\,\\|\\, \\mathcal{N}(0, 1)) = \\frac{1}{2} \\sum_{j=1}^d \\big(\\mu_j^2 + \\sigma_j^2 - 1 - \\log \\sigma_j^2\\big)$$

**Calculation.**
- Dim 1: $\\!1.0^2 + 0.25 - 1 - \\ln(0.25) = 0.25 - (-1.386) = 1.636$.
- Dim 2: $(-0.5)^2 + 4.0 - 1 - \\ln(4.0) = 3.25 - 1.386 = 1.864$.
- Total KL: $\\frac{1}{2}(1.636 + 1.864) = \\mathbf{1.750}$ nats.

**Sanity check.** When $\\mu = 0$ and $\\sigma = 1$, every term equals $\\!0 + 1 - 1 - 0 = 0$ — confirming the KL is minimized uniquely at the prior.`,
      },
    ],
    exam: [
      {
        question: "Why is the reparameterization trick ($z = \\mu + \\sigma \\odot \\epsilon$) required to train a VAE?",
        answer: "Sampling $z \\sim \\mathcal{N}(\\mu, \\sigma^2)$ directly is a stochastic node with no gradient with respect to $\\mu$ and $\\sigma$. Expressing $z$ as a deterministic function of $(\\mu, \\sigma)$ and external noise $\\epsilon \\sim \\mathcal{N}(0, I)$ lets backprop flow cleanly into the encoder.",
      },
      {
        question: "Why do modern image generators run diffusion in a VAE latent space instead of raw pixels?",
        answer: "A VAE compresses spatial dimensions by $\\!8\\times$ ($\\!64\\times$ fewer spatial positions), removing imperceptible high-frequency pixel redundancy so the Diffusion Transformer focuses compute purely on semantic composition.",
      },
      {
        question: 'What is posterior collapse in a VAE, and why does it happen when the decoder is very powerful (e.g., an autoregressive Transformer)?',
        answer: 'Posterior collapse occurs when the encoder sets $q_\\phi(z \\mid x) \\approx p(z)$ for every input so $D_{\\text{KL}} \\to 0$, and the decoder ignores $z$ completely. A powerful autoregressive decoder can already achieve high $\\log p(x)$ from previous pixels/tokens alone, so zeroing out the KL term is an easy local optimum. Remedies include KL annealing (gradually ramping $\\beta$ from $\\!0 \\to 1$), free-bits thresholds, or weaker decoders.',
      },
    ],
    cheat: [
      "VAE ELBO = Reconstruction quality - KL(q(z|x) || N(0,I)); use reparameterization trick.",
      "Diffusion predicts noise/velocity across $t \\in [0, T]$; CFG steers prompt adherence.",
      "Latent Diffusion = VAE compression + DiT denoising/Flow Matching in latent space.",
      "Flow Matching learns straight noise-to-data paths for faster sampling.",
      "GANs suffer mode collapse; diffusion/autoregressive models cover full data diversity.",

      'Trap to avoid — Training a VAE with a too-heavy KL weight $\\beta$ causes **posterior collapse** — the encoder outputs pure $\\mathcal{N}(0, I)$ noise and the decoder ignores the.',
    ],
    recap: `Modern generative AI blends these primitives: autoregressive models rule discrete sequences, while VAE-compressed Latent Diffusion & Flow Matching rule continuous images, audio, and video.`,
    code: {
      title: "Closed-form forward diffusion noising & Flow Matching velocity target",
      language: "python",
      code: `import torch

def flow_matching_batch(x_data: torch.Tensor):
    t = torch.rand(x_data.size(0), 1, device=x_data.device)
    x_noise = torch.randn_like(x_data)
    x_t = (1.0 - t) * x_noise + t * x_data     # straight interpolation
    target_velocity = x_data - x_noise         # exact constant velocity
    return x_t, t, target_velocity`,
      explanation: "Shows the stunning simplicity of Rectified Flow / Flow Matching: linear interpolation between noise and data with MSE loss on constant velocity `x_data - x_noise`.",
    },
    diagram: {
      title: "Deep Learning Generative Models — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Noise["Gaussian Noise x_0"] --> ODE["Iterative Denoising / Flow Matching + CFG"]
  Prompt["Text Prompt Conditioning"] --> ODE
  ODE --> VAE["VAE Decoder -> High-Res Image"]`,
    },
  },

  "ai-ml-deep-learning-optimization-for-deep-learning": {
    intro: `Training a 100-layer neural network is qualitatively different from fitting convex logistic regression. The loss landscape is full of **saddle points, sharp cliffs, and wildly varying layer scales**. Deep learning optimization succeeds by pairing **AdamW + linear warmup + cosine decay + gradient clipping** with smart learning-rate scaling across width and batch size.

| Optimization failure | Diagnostic signature | Direct fix |
|---|---|---|
| LR too high | Loss spikes or \`NaN\` in first 100 steps | Cut peak LR $\\!3\\times$, add warmup + grad clip |
| Dead / stalled training | \`grad_norm\` drops to $\\!10^{-6}$ | Check init, normalization, activation saturation |
| Overfitting late in run | Train loss drops, val loss rises | Increase decoupled weight decay / dropout / data |`,
    prereq: `Optimization basics (GD, AdamW, curvature).

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Sharp vs flat minima | Know wide flat basins generalize better under test shift | Cosine decay + weight decay steer into wider basins |`,
    foundations: `### Practical LR & Batch-Size Scaling

- **AdamW defaults for Transformers:** $\\beta_1 = 0.9, \\beta_2 = 0.95$ (faster second-moment adaptation than 0.999 prevents late spikes!), \`weight_decay = 0.1\`, \`grad_clip = 1.0\`.
- **Warmup + Cosine / WSD (Warmup–Stable–Decay):** WSD lets you train indefinitely at a steady plateau and branch off quick cooldowns whenever you want to evaluate or ship a checkpoint!

### Exact AdamW Update Equations & Decoupled Weight Decay

At step $t$ with gradient $g_t = \\nabla_\\theta \\mathcal{L}(\\theta_{t-1})$:
$$m_t = \\beta_1 m_{t-1} + (1 - \\beta_1) g_t, \\qquad v_t = \\beta_2 v_{t-1} + (1 - \\beta_2) g_t^2$$
$$\\hat{m}_t = \\frac{m_t}{1 - \\beta_1^t}, \\qquad \\hat{v}_t = \\frac{v_t}{1 - \\beta_2^t}$$
$$\\theta_t = (1 - \\eta \\lambda)\\theta_{t-1} - \\eta \\frac{\\hat{m}_t}{\\sqrt{\\hat{v}_t} + \\epsilon}$$

**Why decoupled weight decay (\`AdamW\`) matters:** In vanilla \`Adam\` with $L_2$ penalty $\\frac{\\lambda}{2}\\|\\theta\\|^2$, the penalty term $\\lambda \\theta$ enters $g_t$ and gets divided by $\\sqrt{\\hat{v}_t}$. Weights with large historical gradients therefore receive **weaker** regularization than weights with small gradients! Decoupling decay to $(1 - \\eta \\lambda)\\theta_{t-1}$ applies uniform shrinkage across all parameters (and you should always exclude biases and LayerNorm/RMSNorm gains from weight decay!).`,
    concepts: [
      {
        title: "Controlling step stability across curvature regimes",
        body: `Too-large steps bounce violently out of narrow canyons; too-small steps waste GPU budgets before escaping saddle plateaus.

\`\`\`widget
{"kind":"probopt","preset":"opt"}
\`\`\`

**Predict → Test → Explain.** Test learning rates near the $\\!2/L$ cliff to see why adaptive per-parameter scaling (AdamW) + warmup is mandatory when different layers have $\\!100\\times$ different curvatures.

> **Common traps.** Applying AdamW weight decay to 1D normalization gains (\`LayerNorm.weight\`) and bias vectors — always split parameter groups into \`decay_params\` (2D+ matrices) and \`no_decay_params\` (1D biases/norms).`,
      },
      {
        title: "Maximal Update Parameterization ($\\mu$P)",
        body: `Normally, optimal learning rates change wildly as you scale a model from 100M to 70B parameters. **$\\mu$P** scales initialization and per-layer learning rates with width so you can tune hyperparameters cheaply on a 50M proxy model and transfer them directly to a 10B+ run!`,
      },
      {
        title: "Cosine decay, linear warmup, and decoupled weight decay (AdamW)",
        body: `Early Adam gradients have noisy second-moment estimates, so a **linear LR warmup** prevents initial weight explosions, followed by **cosine annealing** to gently settle into wide, flat minima. Always use **AdamW** (decoupled weight decay) rather than L2-penalized Adam so regularization scales uniformly regardless of adaptive gradient magnitudes.`,
      },
    ],
    worked: [
      {
        title: "Stopping intermittent loss spikes in a 1B Transformer run",
        body: `**Diagnosis.** AdamW used default $\\beta_2 = 0.999$ (1,000-step lag on variance) and unclipped gradients.

**Fix.** Switch to $\\beta_2 = 0.95$, enable \`clip_grad_norm_(1.0)\`, and add QK-Norm on attention heads — loss curves turned razor-smooth immediately.`,
      },
      {
        title: 'Why bias correction $(1 - eta^t)$ prevents giant or tiny first steps in Adam',
        body: `**Setup.** Initialize $m_0 = 0, v_0 = 0$, $\\beta_1 = 0.9, \\beta_2 = 0.999$, and observe a constant gradient $g_1 = 1.0$ at step $t = 1$.

**Without bias correction.** $m_1 = 0.1$, $v_1 = 0.001$, so $\\frac{m_1}{\\sqrt{v_1}} = \\frac{0.1}{0.0316} = \\mathbf{3.16}$ — over 3× larger than the true step ratio $\\!1.0$!

**With bias correction.** $\\hat{m}_1 = \\frac{0.1}{1 - 0.9} = 1.0$, $\\hat{v}_1 = \\frac{0.001}{1 - 0.999} = 1.0$, so $\\frac{\\hat{m}_1}{\\sqrt{\\hat{v}_1}} = \\mathbf{1.00}$ — exact scale invariance from step 1!`,
      },
    ],
    exam: [
      {
        question: "Why do large LLM pretraining runs often set AdamW $\\beta_2 = 0.95$ instead of PyTorch's default 0.999?",
        answer: "With $\\beta_2 = 0.999$, Adam's second-moment estimate lags ~1,000 steps behind sudden gradient spikes, letting an outlier batch take a huge destructive step. $\\beta_2 = 0.95$ adapts within ~20 steps, stabilizing training.",
      },
      {
        question: "Why should LayerNorm/RMSNorm weights and biases be excluded from weight decay?",
        answer: "Shrinking normalization scales toward zero distorts activation variance and fights the normalization layer's purpose without meaningfully regularizing model capacity.",
      },
      {
        question: 'When you double the global batch size $B 	o 2B$ in SGD vs. AdamW, how should you adjust the learning rate $\\eta$, and why?',
        answer: 'Doubling $B$ halves the variance of the mini-batch gradient estimate ($\\text{Var}(\\bar{g}) \\propto 1/B$). For SGD, linear scaling ($\\eta \\to 2\\eta$) preserves the drift-to-noise ratio up to the critical batch size. For AdamW, because updates are already normalized by $\\sqrt{\\hat{v}_t}$, the theoretically grounded rule is **square-root scaling** ($\\eta \\to \\sqrt{2}\\,\\eta$), paired with a slightly longer warmup.',
      },
    ],
    cheat: [
      "LLM AdamW recipe: `betas=(0.9, 0.95)`, `weight_decay=0.1` (2D+ weights only), `clip_grad_norm=1.0`.",
      "Use WSD (Warmup-Stable-Decay) or Cosine schedule down to 10% of peak LR.",
      "Always log `grad_norm`, `lr`, and per-layer activation norms alongside loss.",
      "Use $\\mu$P to transfer hyperparameters cheaply from small proxy models to large runs.",

      'Trap to avoid — Applying AdamW weight decay to 1D normalization gains (`LayerNorm.weight`) and bias vectors — always split parameter groups into `decay_params` (2D+ matrices).',

      'Shrinking normalization scales toward zero distorts activation variance and fights the normalization layer',
    ],
    recap: `Deep optimization is disciplined telemetry and stability engineering: split weight decay cleanly, warm up and decay LR, clip gradient norms, and watch \`grad_norm\` like a hawk.`,
    code: {
      title: "Proper AdamW parameter groups (excluding biases & norms from decay)",
      language: "python",
      code: `import torch

def build_adamw(model, lr=3e-4, weight_decay=0.1):
    decay, no_decay = [], []
    for name, p in model.named_parameters():
        if not p.requires_grad:
            continue
        if p.ndim < 2 or "norm" in name.lower() or "bias" in name.lower():
            no_decay.append(p)
        else:
            decay.append(p)
    return torch.optim.AdamW(
        [{"params": decay, "weight_decay": weight_decay}, {"params": no_decay, "weight_decay": 0.0}],
        lr=lr, betas=(0.9, 0.95), fused=torch.cuda.is_available(),
    )`,
      explanation: "Separates 2D+ weight matrices from 1D biases/norms and enables fused CUDA AdamW.",
    },
    diagram: {
      title: "Optimization For Deep Learning — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Warm["Linear Warmup (Stabilize v_t)"] --> Stable["Peak / Cosine / WSD Phase"]
  Stable --> Decay["Cooldown to 0.1x LR (Flat Basin)"]`,
    },
  },

  "ai-ml-deep-learning-normalization-and-regularization": {
    intro: `As signals pass through 50+ layers, tiny scale drifts multiply exponentially — exploding into \`NaN\` or collapsing to zero. **Normalization** keeps every layer's activations in a well-behaved numerical sweet spot, while **Regularization** prevents overparameterized networks from memorizing training quirks.

| Normalization | Axis normalized | Where it wins |
|---|---|---|
| **BatchNorm** | Across batch $(B, H, W)$ per channel | Classic CNNs with batch $\\ge 16$ |
| **LayerNorm** | Across features $d$ per single token | Transformers (independent of batch size!) |
| **RMSNorm** | Divides by RMS ($\\sqrt{\\text{mean}(x^2) + \\epsilon}$) only | Modern LLMs (Llama, Gemma, Qwen — 15% faster, no mean shift) |`,
    prereq: `Neural net fundamentals and vanishing gradients.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Pre-LN vs Post-LN | Know Pre-LN puts Norm **inside** the residual branch: \`x + F(Norm(x))\` | Keeps the main residual stream completely unobstructed |`,
    foundations: `### Why Every Modern LLM Uses Pre-RMSNorm

In the original 2017 Transformer (Post-LN: \`Norm(x + F(x))\`), gradients had to pass through LayerNorm at every single block, requiring fragile warmups to avoid exploding early layers. Moving Norm **inside** the branch (**Pre-LN**: \`x + F(RMSNorm(x))\`) leaves an exact identity skip path from output straight to input!

### BatchNorm vs. LayerNorm vs. RMSNorm: Which Axes Are Reduced?

Given an activation tensor $x$ of shape $(B, T, d)$ (or $(B, C, H, W)$ for images):
- **BatchNorm:** Normalizes across $(B, H, W)$ for each channel $C$. Couples examples inside a mini-batch, breaks at small batch sizes ($B \\le 4$), and requires separate running statistics at inference.
- **LayerNorm:** Normalizes across feature dimension $d$ independently for every token $(b, t)$:
$$\\text{LN}(x) = \\gamma \\odot \\frac{x - \\mu}{\\sqrt{\\sigma^2 + \\epsilon}} + \\beta, \\qquad \\mu = \\frac{1}{d}\\sum_{i=1}^d x_i$$
- **RMSNorm (Llama/Gemma/Qwen):** Drops mean-centering ($\\mu$) and bias ($\\beta$), scaling solely by root-mean-square:
$$\\text{RMSNorm}(x) = \\gamma \\odot \\frac{x}{\\sqrt{\\frac{1}{d}\\sum_{i=1}^d x_i^2 + \\epsilon}}$$
It cuts memory-bandwidth overhead by ~15–30% with identical training stability because downstream linear layers are largely invariant to mean shifts.`,
    concepts: [
      {
        title: "How Pre-Norm + Residual Skips eliminate vanishing gradients",
        body: `Without residual skips and normalization, multiplying Jacobians across 32+ layers shrinks or explodes gradients exponentially. Together, Pre-RMSNorm and residual addition keep layer-1 gradient norms rock-steady even at 100+ layers.

\`\`\`widget
{"kind":"backprop","preset":"depth"}
\`\`\`

**Predict → Test → Explain.** Switch between Plain Sigmoid, Plain ReLU, and **Pre-LN + Residual Skip** at depth 40 to watch layer-1 gradients jump from $\\!10^{-24}$ back to $\\approx 1.0$.

> **Common traps.** Using \`Dropout(0.5)\` inside an LLM pretraining run! Pretraining sees trillions of tokens (mostly 1 epoch), so heavy dropout hurts capacity; modern LLMs use \`dropout = 0.0\` during pretraining and save dropout/weight-decay for small-data fine-tuning.`,
      },
      {
        title: "Modern regularization: Weight Decay, Label Smoothing, Mixup & Early Stopping",
        body: `**Label smoothing** replaces hard \`[0, 1, 0]\` targets with \`[0.05, 0.9, 0.05]\`, preventing overconfident logit explosion and improving calibration. **Stochastic Depth (DropPath)** randomly skips entire residual blocks in deep Vision Transformers.`,
      },
      {
        title: "Why Transformers switched from BatchNorm to LayerNorm and RMSNorm",
        body: `BatchNorm depends on mini-batch statistics, breaking on variable-length sequences and small batches (e.g., batch=1 inference or large LLMs). **LayerNorm** normalizes independently per token across features, and **RMSNorm** drops mean-centering altogether—cutting normalization compute ~20% with identical convergence stability.`,
      },
    ],
    worked: [
      {
        title: "Replacing LayerNorm with RMSNorm in a Transformer block",
        body: `**Insight.** Subtracting the mean in LayerNorm adds a full reduction pass yet barely affects Transformer quality. **RMSNorm** computes \`x * rsqrt(mean(x^2) + eps) * gamma\`, matching perplexity while cutting normalization kernel latency by ~15–20%.`,
      },
      {
        title: 'Hand-computing inverted Dropout during training vs. inference',
        body: `**Setup.** Hidden activation $a = [2.0, 4.0, 6.0, 8.0]$ with dropout rate $p = 0.5$ (keep probability $q = 1 - p = 0.5$). Suppose mask $m = [1, 0, 1, 0]$.

**Training (inverted dropout).** Multiply by mask and divide by $q = 0.5$:
$$\\tilde{a} = \\frac{a \\odot m}{1 - p} = \\frac{[2.0, 0, 6.0, 0]}{0.5} = [4.0, 0, 12.0, 0]$$
Notice the expected value of every entry: $\\mathbb{E}[\\tilde{a}_i] = q \\cdot \\frac{a_i}{q} + (1 - q) \\cdot 0 = a_i$.

**Inference.** Zero overhead: simply pass $a = [2.0, 4.0, 6.0, 8.0]$ unchanged! Because training already scaled surviving activations by $\\frac{1}{1-p}$, the expected activation magnitude matches identically between train and test.`,
      },
    ],
    exam: [
      {
        question: "Why does Pre-LN (`x + F(Norm(x))`) train far more stably than Post-LN (`Norm(x + F(x))`) in deep Transformers?",
        answer: "Pre-LN leaves the main residual highway completely unaltered by normalization, so backward gradients flow directly from the final loss to layer 1 via the identity term `I` without being repeatedly rescaled.",
      },
      {
        question: "Why is BatchNorm unsuitable for autoregressive language models?",
        answer: "Sequence lengths vary across batches, causal tokens cannot peek at future tokens' batch statistics, and serving batch sizes of 1 break batch-level variance estimation. Per-token LayerNorm/RMSNorm avoids all three issues.",
      },
      {
        question: 'Why does Pre-LN ($x + \\text{Sublayer}(\\text{Norm}(x))$) train stably without warmup in deep Transformers while Post-LN ($\\text{Norm}(x + \\text{Sublayer}(x))$) often diverges?',
        answer: 'In Pre-LN, the residual stream $x$ passes untouched from input to output, so $\\frac{\\partial x_L}{\\partial x_0} = I + \\sum \\text{sublayer Jacobians}$ always contains an unattenuated identity matrix $I$. In Post-LN, every layer\'s normalization sits directly on the residual highway, scaling backpropagated gradients at every layer and causing large gradient variance near the output layers unless stabilized with careful learning-rate warmup.',
      },
    ],
    cheat: [
      "Use **Pre-RMSNorm** (`x + F(RMSNorm(x))`) for modern Transformers.",
      "Use **GroupNorm** for CNNs when batch size per GPU is small ($< 8$).",
      "LLM pretraining uses `dropout = 0.0`; enable dropout + weight decay for small-dataset fine-tuning.",
      "Label smoothing prevents overconfident logits and improves probability calibration.",
      "Upcast norm variance reductions to FP32 even during BF16 training.",

      'Trap to avoid — Using `Dropout(0.5)` inside an LLM pretraining run!',
    ],
    recap: `Pre-RMSNorm + residual highways keep deep gradients alive across 100+ layers, while targeted regularization (decoupled weight decay, label smoothing, augmentation) matches data scale.`,
    code: {
      title: "Production-grade FP32-safe RMSNorm in PyTorch",
      language: "python",
      code: `import torch, torch.nn as nn

class RMSNorm(nn.Module):
    def __init__(self, dim: int, eps: float = 1e-6):
        super().__init__()
        self.eps = eps
        self.weight = nn.Parameter(torch.ones(dim))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        x_fp32 = x.float()
        normed = x_fp32 * torch.rsqrt(x_fp32.pow(2).mean(dim=-1, keepdim=True) + self.eps)
        return normed.type_as(x) * self.weight`,
      explanation: "Upcasts to FP32 for the mean-square reduction so BF16/FP16 activations never lose precision, then casts cleanly back.",
    },
    diagram: {
      title: "Learning Normalization And Regularization — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  X["Residual Stream x"] --> Norm["RMSNorm (FP32 Reduction)"]
  Norm --> Sub["Attention / SwiGLU FFN"]
  Sub --> Add["+ Residual Highway"]
  X --> Add`,
    },
  },

  "ai-ml-deep-learning-mixed-precision-and-distributed-training": {
    intro: `A single 70B-parameter model needs **1,120 GB** of memory for AdamW training states alone — 14× larger than an 80 GB H100 GPU! Scaling past one GPU requires combining **Mixed Precision (BF16/FP8)**, **Activation Checkpointing**, and **3D Parallelism (Data/FSDP, Tensor, Pipeline)**.

| Parallelism strategy | What gets split across GPUs | Interconnect needed |
|---|---|---|
| **DDP** | Batches (model replicated on every GPU) | Standard Ethernet/InfiniBand |
| **FSDP / ZeRO-3** | Optimizer states, grads, AND weights sharded | Fast intra-node NVLink + IB |
| **Tensor Parallel (TP)** | Individual matrix multiplies split across GPUs | Ultra-fast NVLink (within 1 node) |
| **Pipeline Parallel (PP)** | Consecutive layers assigned to different nodes | Low bandwidth (cross-node) |`,
    prereq: `Optimization state memory (16 bytes/param) and BF16 vs FP16.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| All-Reduce vs All-Gather | Know DDP averages gradients (All-Reduce); FSDP gathers sharded weights just before each layer (All-Gather) | Overlap communication with compute to hide latency |`,
    foundations: `### Memory Math Before You Rent GPUs

Total GPU VRAM = **Model & Optimizer States** (~16 B/param in AdamW, divided by FSDP world size $N$) + **Activations** (shrinkable $\\!5\\times$ via activation checkpointing, trading ~33% extra forward recompute). Always calculate this budget before launching!

### Floating-Point Formats & Communication Collectives

| Format | Sign / Exp / Mantissa | Dynamic Range | Precision | Role in training |
|---|---|---|---|---|
| **FP32** | 1 / 8 / 23 | $\\pm 3.4 \\times 10^{38}$ | ~7 decimal digits | Master weights & AdamW states |
| **FP16** | 1 / 5 / 10 | $\\pm 6.5 \\times 10^4$ | ~3.3 digits | Fast, but underflows gradients — needs loss scaling |
| **BF16** | 1 / 8 / 7 | $\\pm 3.4 \\times 10^{38}$ | ~2.4 digits | Same exponent range as FP32 — **no loss scaling needed** |

**Parallelism taxonomy (3D parallelism):**
1. **Data Parallelism (DDP):** Replicate weights on $N$ GPUs; split batch; synchronize gradients via \`AllReduce\` ($\\!2\\Psi$ communication volume per step for $\\Psi$ parameters).
2. **FSDP / ZeRO-3:** Shard weights, gradients, and optimizer states across $N$ GPUs; \`AllGather\` weights just-in-time before each layer and \`ReduceScatter\` gradients afterward — cutting static memory by $N\\times$ for 1.5× communication volume.
3. **Tensor Parallelism (TP):** Split individual matrix multiplications ($Q, K, V$, MLP) across GPUs connected by NVLink (requires two \`AllReduce\` calls per Transformer layer — never run TP across slow Ethernet!).`,
    concepts: [
      {
        title: "Sharding states with ZeRO / FSDP vs LoRA single-GPU training",
        body: `If a full 8B model requires ~112 GB of AdamW training states, you have two choices: shard those states across multiple GPUs with **FSDP** (for full pretraining), or freeze base weights in 4-bit and train tiny adapters with **QLoRA** on one 24 GB GPU!

\`\`\`widget
{"kind":"finetune","preset":"qlora"}
\`\`\`

**Predict → Test → Explain.** Compare **Full Fine-Tune (112 GB)** against **LoRA** and **QLoRA (~8 GB)** — notice how AdamW optimizer states dominate training VRAM, which is exactly what ZeRO/FSDP shards across GPUs.

> **Common traps.** Running Tensor Parallelism across slow Ethernet nodes — TP synchronizes activations twice per Transformer layer, choking GPUs down to <15% MFU (Model FLOPs Utilization)! Keep TP strictly inside one NVLink node.`,
      },
      {
        title: "FlashAttention: IO-aware tiling cuts attention memory from O(T²) to O(T)",
        body: `Naive attention writes the giant $T \\times T$ score matrix to slow GPU HBM and reads it back for softmax. **FlashAttention** tiles $Q, K, V$ inside blazing-fast on-chip SRAM using online softmax rescaling — producing the **exact same math** in $O(T)$ memory and 2–4× faster wall time!`,
      },
      {
        title: "Gradient accumulation, communication overlap, and BF16 vs FP16",
        body: `FP16 has a tiny exponent range (\`max 65,504\`) requiring dynamic \`GradScaler\` loss scaling to avoid underflow; **BF16** shares FP32's full dynamic range and trains cleanly without loss scaling! When VRAM limits micro-batch size, accumulate gradients over $K$ steps—using \`model.no_sync()\` on the first $K-1$ steps in DDP to avoid redundant AllReduce traffic.`,
      },
    ],
    worked: [
      {
        title: "Fitting a 7B full fine-tune onto 4× 40GB A100 GPUs",
        body: `**Budget.** Full states = **7B × 16 B = 112 GB**. Sharding across 4 GPUs with **FSDP (ZeRO-3)** drops state memory to **28 GB/GPU**. Enabling **BF16 + FlashAttention + Gradient Checkpointing** keeps activations under **8 GB/GPU** $\\implies 36\\text{ GB} < 40\\text{ GB}$!`,
      },
      {
        title: 'Deriving the exact 16 bytes/parameter rule for mixed-precision AdamW',
        body: `**Question.** Why does a 7B parameter model require **112 GB** of static GPU memory before a single activation is stored?

**Byte-by-byte accounting per parameter:**
1. **BF16 model weights** (used in forward/backward): **2 bytes**
2. **BF16 gradients**: **2 bytes**
3. **FP32 master weight copy** (prevents small updates $\\eta \\cdot g < 2^{-7} w$ from rounding to zero in BF16): **4 bytes**
4. **FP32 AdamW first moment $m_t$**: **4 bytes**
5. **FP32 AdamW second moment $v_t$**: **4 bytes**

**Total:** $2 + 2 + 4 + 4 + 4 = \\mathbf{16\\text{ bytes/param}} \\implies 7 \\times 10^9 \\times 16 = \\mathbf{112\\text{ GB}}$ (before activations and KV cache!).`,
      },
    ],
    exam: [
      {
        question: "Why should Tensor Parallelism (TP) stay inside a single multi-GPU node while Pipeline Parallelism (PP) spans across nodes?",
        answer: "TP requires two blocking All-Reduce communications per Transformer layer on the critical path (demanding high-bandwidth NVLink), whereas PP only sends activations at coarse layer-stage boundaries.",
      },
      {
        question: "How does FlashAttention speed up attention and cut VRAM from $O(T^2)$ to $O(T)$ without approximating the math?",
        answer: "It tiles $Q, K, V$ into fast on-chip SRAM and computes exact online softmax statistics block-by-block, avoiding materializing the $T \\times T$ attention matrix in slow HBM.",
      },
      {
        question: 'Why does gradient checkpointing (activation recomputation) cut activation memory from $O(L)$ to $O(\\sqrt{L})$ at the cost of only ~33% extra compute?',
        answer: 'Instead of storing every layer\'s intermediate activations during the forward pass, gradient checkpointing saves activations only at $\\sqrt{L}$ checkpoint boundaries. During backward, each segment is recomputed forward from its nearest checkpoint right before its backward pass — adding at most one extra forward pass (1/3 of a forward+backward step, since backward costs ~2× forward) while slashing peak activation VRAM dramatically.',
      },
    ],
    cheat: [
      "Full AdamW mixed-precision state $\\approx 16$ bytes/param before activations.",
      "Use BF16 + FlashAttention + `torch.compile` as your default speed stack.",
      "Use Activation Checkpointing to trade ~33% compute for massive activation VRAM savings.",
      "Keep Tensor Parallelism within NVLink nodes; use FSDP/ZeRO and PP across nodes.",
      "Measure **MFU** (Model FLOPs Utilization) — target 40–55% on modern GPUs.",

      'Trap to avoid — Running Tensor Parallelism across slow Ethernet nodes — TP synchronizes activations twice per Transformer layer, choking GPUs down to <15% MFU (Model FLOPs.',
    ],
    recap: `Scaling deep learning is systems engineering around GPU memory bandwidth: BF16 + FlashAttention eliminate HBM bottlenecks, while FSDP/3D parallelism shards giant models cleanly across clusters.`,
    code: {
      title: "BF16 + PyTorch SDPA (FlashAttention) + Gradient Checkpointing",
      language: "python",
      code: `import torch
import torch.nn.functional as F
from torch.utils.checkpoint import checkpoint

# Automatically dispatches to FlashAttention-2 on supported CUDA GPUs
def attn_block(q, k, v):
    return F.scaled_dot_product_attention(q, k, v, is_causal=True)

# During training, trade recompute for VRAM on deep blocks:
# out = checkpoint(attn_block, q, k, v, use_reentrant=False)`,
      explanation: "Uses PyTorch's native FlashAttention backend and non-reentrant activation checkpointing.",
    },
    diagram: {
      title: "Precision And Distributed Training — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Model["Giant Model (16 B/param)"] --> FSDP["FSDP / ZeRO: Shard States Across GPUs"]
  FSDP --> Flash["BF16 + FlashAttention (SRAM Tiling)"]
  Flash --> Ckpt["Activation Checkpointing -> High MFU"]`,
    },
  },

  "ai-ml-deep-learning-mechanistic-interpretability": {
    intro: `Can we reverse-engineer a trained neural network the way engineers reverse-engineer compiled binary code? **Mechanistic Interpretability** moves past fuzzy heatmaps to uncover the exact **circuits, attention heads, and sparse features** inside Transformers — like **induction heads** that copy patterns in-context and **Sparse Autoencoders (SAEs)** that untangle polysemantic neurons.

| Mech-Interp concept | What it explains | Why it matters for AI |
|---|---|---|
| **Superposition** | Networks pack more features than neurons via nearly orthogonal directions | Explains why single neurons fire on unrelated concepts |
| **Sparse Autoencoders (SAEs)** | Expand residual stream into sparse monosemantic features | Enables surgical feature steering & safety auditing |
| **Activation Patching** | Swap activations from clean $\\to$ corrupted run | Proves **causal** circuits, not mere correlations |`,
    prereq: `Linear algebra (dot products, orthogonality) and Transformer self-attention.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Residual stream | View a Transformer as a shared communication bus read/written by heads & MLPs | Each layer adds \`attn(x) + mlp(x)\` to the same \`d_model\` vector |`,
    foundations: `### From Correlation to Causality (Activation Patching)

Seeing a neuron fire when the model reads "Paris" is only a correlation. To prove causality, run a **clean prompt** ("The Eiffel Tower is in") and a **corrupted prompt** ("The Colosseum is in"), then patch one head's activation from clean into corrupted and measure whether the logit difference \`logit("Paris") - logit("Rome")\` recovers!

### The Linear Representation Hypothesis & Superposition

Mechanistic interpretability treats a trained Transformer as a compiled circuit operating on a shared **residual stream** $x \\in \\mathbb{R}^d$:
- **Attention heads** **move** information between token positions (writing $W_O W_V x_j$ into position $i$).
- **MLP layers** **transform** information at each position (acting as key-value memories where $W_{\\text{in}}$ detects features and $W_{\\text{out}}$ writes facts into the residual stream).

**Why individual neurons are polysemantic (Superposition):** A network often needs to represent $M \\gg d$ sparse binary features in a $d$-dimensional space. By the **Johnson–Lindenstrauss lemma**, you can pack exponentially many **almost-orthogonal** unit vectors into $\\mathbb{R}^d$ (dot product $|\\langle u_i, u_j \\rangle| \\le \\epsilon$). As long as only $k \\ll d$ features fire simultaneously, the model tolerates tiny interference in exchange for massive capacity — which is why **Sparse Autoencoders (SAEs)** project $x \\in \\mathbb{R}^d$ into an overcomplete sparse basis $f \\in \\mathbb{R}^M$ ($M = 8d\\text{–}64d$) with an $L_1$ or Top-$k$ sparsity penalty to recover monosemantic features.`,
    concepts: [
      {
        title: "Induction heads and in-context learning circuits",
        body: `An **induction circuit** spans two layers: a Layer-1 **previous-token head** copies token $A$ into position $B$, and a Layer-2 **induction head** matches the current $A$ against the stored previous-token key to predict $B$ (\`[A][B] ... [A] -> [B]\`). This simple two-head composition drives a huge fraction of few-shot in-context learning!

\`\`\`widget
{"kind":"attention","preset":"decoder"}
\`\`\`

**Predict → Test → Explain.** Inspect how specific attention heads route information from an earlier anchor token (\`"trophy"\`) directly into a downstream pronoun (\`"it"\`) — the exact information-routing primitive studied by mechanistic interpretability.

> **Common traps.** Assuming a high attention weight proves causal importance — attention weights ignore value vector norms (\`||V||\`) and downstream MLP transformations! Always verify with activation patching or ablation.`,
      },
      {
        title: "Untangling superposition with Sparse Autoencoders (SAEs)",
        body: `Because $d$-dimensional space can hold exponentially many **nearly** orthogonal directions (Johnson–Lindenstrauss), Transformers pack thousands of concepts into one 4,096-dim residual stream. Training an overcomplete Sparse Autoencoder ($d \\to 16d$ with $L_1$/TopK sparsity) extracts clean, human-interpretable features ("Golden Gate Bridge", "SQL injection", "refusal") that can be monitored or clamped at inference.`,
      },
      {
        title: "Activation patching (causal tracing) and circuit verification",
        body: `Correlating an activation with a concept never proves the model actually **uses** it. **Activation patching** runs a corrupted prompt, swaps in a clean hidden vector at layer $l$, and measures how much the true answer's logit recovers—pinpointing the exact causal heads and MLP layers forming a functional circuit.`,
      },
    ],
    worked: [
      {
        title: "Localizing a factual recall bug via Logit Lens & patching",
        body: `**Method.** Project each intermediate layer's residual stream through the final unembedding matrix (\`W_U @ norm(h_l)\` — the **Logit Lens**). You immediately see the model retrieve \`"Paris"\` in middle-layer MLPs (layers 12–18) and can patch specific MLP layers to verify where the fact is stored.`,
      },
      {
        title: 'Using activation patching (causal mediation) to localize indirect object identification',
        body: `**Prompt pair.**
- **Clean:** "When Mary and John went to the store, John gave a drink to ___" (correct answer: \`Mary\`).
- **Corrupted:** "When Mary and John went to the store, Sarah gave a drink to ___" (baseline answer shifts away from \`Mary\`).

**Causal test.** Run the corrupted prompt, but overwrite the output of a single component (e.g., Layer 9 Head 9) with its cached activation from the clean run, and measure **logit difference recovery**: $\\Delta = (\\text{logit}(\\text{Mary}) - \\text{logit}(\\text{John}))$.

**Result.** Patching 98% of heads changes $\\Delta$ by $< 0.05$, while patching just 3 **Name Mover Heads** restores $> 65\\%$ of the full clean logit difference — proving a **causal** circuit rather than a mere correlation.`,
      },
    ],
    exam: [
      {
        question: "Why are individual neurons inside Transformers often 'polysemantic' (firing on multiple unrelated concepts)?",
        answer: "Because of **superposition**: when features are sparse, networks represent far more concepts than available dimensions by assigning them nearly orthogonal directions, causing multiple features to overlap on the same basis neurons.",
      },
      {
        question: "Why is activation patching stronger evidence than inspecting raw attention weights?",
        answer: "Attention weights only show correlation and ignore Value vector magnitudes or cancelling paths. Activation patching performs a causal intervention to measure whether a component actually drives the output logit difference.",
      },
      {
        question: 'Why can linear probing show high accuracy for a concept even when the model does not actually use that concept causally?',
        answer: 'A linear probe only measures **decodability** (whether information is linearly extractable from activations), not **causal usage**. Spurious correlates or unused residual information from earlier layers can yield 95% probe accuracy. Establishing causality requires an interventional test — such as activation patching, ablation, or steering — that alters the representation and verifies the predicted behavioral change.',
      },
    ],
    cheat: [
      "View the Transformer residual stream as a shared linear bus read/written by heads & MLPs.",
      "Superposition packs $M \\gg d$ sparse features into nearly orthogonal directions.",
      "Use Sparse Autoencoders (SAEs) to recover monosemantic interpretable features.",
      "Use Activation Patching (clean -> corrupted) to prove causal circuits, not just correlation.",
      "Logit Lens projects intermediate layers via $W_U$ to watch predictions form across depth.",

      'Trap to avoid — Assuming a high attention weight proves causal importance — attention weights ignore value vector norms (`||V||`) and downstream MLP transformations!',
    ],
    recap: `Mechanistic interpretability turns deep nets from black boxes into inspectable circuits — using induction heads, Logit Lens, activation patching, and Sparse Autoencoders.`,
    code: {
      title: "Logit Lens inspection across Transformer layers",
      language: "python",
      code: `import torch

@torch.inference_mode()
def logit_lens(hidden_states, final_norm, lm_head, topk=3):
    # hidden_states: list of (1, T, d) tensors per layer
    preds = []
    for layer_idx, h in enumerate(hidden_states):
        logits = lm_head(final_norm(h[:, -1, :]))  # last token
        top_ids = logits.topk(topk, dim=-1).indices[0].tolist()
        preds.append((layer_idx, top_ids))
    return preds`,
      explanation: "Decodes the model's evolving top-k next-token guess directly from each intermediate layer's residual stream.",
    },
    diagram: {
      title: "Deep Learning Mechanistic Interpretability — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Clean["Clean vs Corrupted Run"] --> Patch["Activation Patching on Head / MLP"]
  Patch --> Causal["Measure Logit Diff Recovery (Causal Circuit)"]
  Causal --> SAE["SAE Dictionary -> Monosemantic Features"]`,
    },
  },

  "ai-ml-deep-learning-graph-neural-networks-learning-on-relational-data": {
    intro: `Transformers treat inputs as fully connected sets; CNNs assume rigid 2D pixel grids. **Graph Neural Networks (GNNs)** generalize deep learning to arbitrary irregular networks — drug molecules, fraud rings, traffic grids, and social graphs — by iterating **permutation-invariant neighborhood message passing**.

| GNN architecture | Aggregation rule | When to pick it |
|---|---|---|
| **GCN** | Degree-normalized neighbor mean | Clean homophilic graphs (citations) |
| **GraphSAGE** | Sample fixed $k$ neighbors + concat self | Billion-node inductive graphs (Pinterest/Uber) |
| **GAT** | Learned attention weights $\\alpha_{ij}$ per edge | Heterogeneous / noisy neighbor graphs |`,
    prereq: `Graph adjacency matrices, Laplacians, and attention weights.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Permutation invariance | Know relabeling node IDs must not change predictions | Sums/means/max over neighbor sets are order-invariant |`,
    foundations: `### The General Message-Passing Blueprint

Every GNN layer updates node $v$ in three steps:
1. **Message:** $m_{u\\to v} = \\phi(h_u, h_v, e_{uv})$ along each incoming edge.
2. **Aggregate:** $M_v = \\bigoplus_{u \\in \\mathcal{N}(v)} m_{u\\to v}$ (sum, mean, max, or attention).
3. **Update:** $h_v' = \\psi(h_v, M_v)$ (crucially combining $h_v$ with $M_v$ via residual/concat!).

### Message Passing Neural Network (MPNN) Formalism & Expressivity

Every spatial GNN (GCN, GraphSAGE, GAT, GIN) is an instance of **Message Passing** over graph $G = (V, E)$ with node features $h_v^{(0)} = x_v$:
$$m_v^{(\\ell)} = \\text{AGGREGATE}^{(\\ell)}\\!\\left(\\left\\{\\!\\!\\left\\{ \\psi^{(\\ell)}\\big(h_v^{(\\ell-1)}, h_u^{(\\ell-1)}, e_{uv}\\big) : u \\in \\mathcal{N}(v) \\right\\}\\!\\!\\right\\}\\right)$$
$$h_v^{(\\ell)} = \\text{UPDATE}^{(\\ell)}\\!\\left(h_v^{(\\ell-1)}, m_v^{(\\ell)}\\right)$$

**Why the choice of aggregator matters (1-WL Theorem):**
- **Mean pooling (GCN/GraphSAGE)** cannot distinguish a node with 1 red neighbor from a node with 5 identical red neighbors (both average to \`red\`).
- **Max pooling** captures the **set** of neighbor types but discards multiplicities.
- **Sum pooling (GIN)** is injective over multisets — making GIN provably as powerful as the **1-Weisfeiler–Lehman (1-WL)** graph isomorphism test!`,
    concepts: [
      {
        title: "Over-smoothing, over-squashing, and neighbor sampling",
        body: `Stacking 15 GNN layers averages every node across its entire graph until embeddings collapse (**over-smoothing**). Worse, because $k$-hop neighborhoods grow exponentially ($d^k$), a full-batch 4-layer GNN on a hub node pulls in millions of nodes! **GraphSAGE** solves this by sampling a fixed fan-out (e.g., 15 1-hop, 10 2-hop neighbors) per mini-batch.

\`\`\`widget
{"kind":"attention","preset":"encoder"}
\`\`\`

**Predict → Test → Explain.** Graph Attention Networks (GAT) apply the exact same softmax attention mechanism shown above, restricted strictly to each node's graph neighbors $\\mathcal{N}(v)$ instead of all tokens.

> **Common traps.** Using **mean** aggregation when node **degree** carries the label (e.g., counting rings or fraud connections) — mean erases neighborhood size! Use **sum** (GIN) or concatenate degree explicitly.`,
      },
      {
        title: "Transductive vs Inductive graph learning",
        body: `Transductive methods only classify unlabeled nodes already present in the fixed graph; inductive GNNs (GraphSAGE, GAT) learn generalizable aggregator weights that score brand-new unseen users or molecules instantly.`,
      },
      {
        title: "Over-smoothing, mini-batch neighbor sampling, and link-prediction leakage",
        body: `Stacking 10 standard GNN layers averages every node's embedding across the entire graph until all nodes become identical (**over-smoothing**)—most production GNNs use 2–3 layers with residual skips. At million-node scale, sample fixed-size neighborhoods (**GraphSAGE**) and strictly hold out future/test edges **before** message passing to prevent link leakage.`,
      },
    ],
    worked: [
      {
        title: "Preventing subtle edge leakage in link prediction",
        body: `**Bug.** Splitting edges 80/20 for link prediction while passing the **full** adjacency matrix (including test edges!) into message passing lets the GNN literally see the answers!

**Fix.** Remove all validation and test edges from \`edge_index\` before running message passing, and sample hard negative non-edges matching degree distribution.`,
      },
      {
        title: 'Hand-computing symmetric normalized GCN propagation on a 3-node path graph',
        body: `**Graph.** Path $\\!0 - 1 - 2$ with self-loops $\\hat{A} = A + I$. Degrees with self-loops: $\\hat{d} = [2, 3, 2]$. Scalar node features $x = [1, 0, 1]^\\top$.

**GCN update** (ignoring $W$): $h_v' = \\sum_{u \\in \\mathcal{N}(v) \\cup \\{v\\}} \\frac{1}{\\sqrt{\\hat{d}_v \\hat{d}_u}} x_u$.
- Node 0 ($u \\in \\{0, 1\\}$): $\\frac{1}{\\sqrt{2\\cdot 2}}(1) + \\frac{1}{\\sqrt{2\\cdot 3}}(0) = \\mathbf{0.500}$.
- Node 1 ($u \\in \\{0, 1, 2\\}$): $\\frac{1}{\\sqrt{3\\cdot 2}}(1) + \\frac{1}{\\sqrt{3\\cdot 3}}(0) + \\frac{1}{\\sqrt{3\\cdot 2}}(1) = \\frac{2}{\\sqrt{6}} = \\mathbf{0.816}$.
- Node 2: by symmetry, $\\mathbf{0.500}$.

**Insight.** Symmetric normalization $\\hat{D}^{-1/2} \\hat{A} \\hat{D}^{-1/2}$ prevents high-degree hub nodes from drowning out low-degree neighbors during aggregation.`,
      },
    ],
    exam: [
      {
        question: "Why does Graph Isomorphism Network (GIN) use SUM aggregation instead of MEAN or MAX?",
        answer: "MEAN ignores neighborhood multiplicity (cannot distinguish `{A}` from `{A, A}`), and MAX ignores duplicates. SUM preserves full multiset counts, matching the theoretical expressive power of the 1-WL graph isomorphism test.",
      },
      {
        question: "Why does GraphSAGE sample a fixed number of neighbors per hop during training?",
        answer: "In scale-free graphs, a single hub node can have $\\!10^5$ neighbors, making full $k$-hop mini-batches explode to the entire graph. Fixed fan-out sampling bounds mini-batch memory and enables scalable inductive training.",
      },
      {
        question: 'Why does stacking 20 GCN layers usually hurt node classification accuracy, and how is over-smoothing distinct from over-squashing?',
        answer: '**Over-smoothing** happens because repeated neighborhood averaging acts like a low-pass filter on the graph Laplacian: after many hops, every node\'s representation converges toward the same stationary vector, destroying class separability. **Over-squashing** is a different bottleneck: when the $k$-hop receptive field grows exponentially ($O(d^k)$ nodes), all that information must be squeezed through a fixed-size $d$-dimensional node vector across narrow graph bridges.',
      },
    ],
    cheat: [
      "Message passing = Message -> Permutation-invariant Aggregate -> Update.",
      "Keep GNNs shallow (2–4 layers) + residual skips to avoid over-smoothing.",
      "Use SUM aggregation (or concat degree) when neighborhood size matters.",
      "Use GraphSAGE neighbor sampling to tame hub explosion on large graphs.",
      "Strip test edges from `edge_index` during message passing in link prediction.",

      'Trap to avoid — Using **mean** aggregation when node **degree** carries the label (e.g., counting rings or fraud connections) — mean erases neighborhood size!',
    ],
    recap: `GNNs learn directly on relational topology via permutation-invariant message passing — balance shallow depth, expressive aggregation, and neighbor sampling to scale cleanly.`,
    code: {
      title: "Minimal GraphSAGE mean-concat message passing layer in PyTorch",
      language: "python",
      code: `import torch, torch.nn as nn

class SimpleSAGELayer(nn.Module):
    def __init__(self, d_in: int, d_out: int):
        super().__init__()
        self.lin = nn.Linear(2 * d_in, d_out)

    def forward(self, x: torch.Tensor, adj_row_norm: torch.Tensor) -> torch.Tensor:
        neigh = adj_row_norm @ x                    # mean of neighbors
        return torch.relu(self.lin(torch.cat([x, neigh], dim=-1)))`,
      explanation: "Concatenates each node's own embedding with its aggregated neighborhood so self-identity is never washed out.",
    },
    diagram: {
      title: "Learning On Relational Data — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Graph["Nodes X + Sparse Edges E"] --> Sample["GraphSAGE Fan-Out Sampling"]
  Sample --> MP["2-3 Message Passing + Residual Layers"]
  MP --> Task["Node / Edge / Graph Readout"]`,
    },
  },

  "ai-ml-deep-learning-self-supervised-learning-representations-without-labels": {
    intro: `Human labels are tiny, expensive, and narrow; raw internet text, images, and audio are practically infinite. **Self-Supervised Learning (SSL)** turns unlabeled data into its own supervision signal — masking words, predicting next tokens, matching two crops of the same photo — creating foundation models that transfer to new tasks with a fraction of the labels.

| SSL paradigm | Pretext task | Flagship examples |
|---|---|---|
| **Autoregressive** | Predict next token $x_t$ from $x_{<t}$ | GPT, Llama, Claude, Gemini |
| **Masked Modeling** | Reconstruct masked patches/tokens | BERT, MAE, wav2vec 2.0 |
| **Contrastive / Joint-Embedding** | Pull positive views together, prevent collapse | CLIP, SimCLR, DINOv2, I-JEPA |`,
    prereq: `Cosine similarity, cross-entropy, and embeddings.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Representation collapse | Know a naive "pull two views together" loss is trivially solved by outputting all zeros! | Contrastive negatives, EMA teachers, or variance-covariance penalties prevent collapse |`,
    foundations: `### InfoNCE Contrastive Loss (SimCLR & CLIP)

Given a positive pair $(z_i, z_i^+)$ and $N-1$ in-batch negatives, maximize cosine similarity of the true pair via temperature-scaled softmax:
$$\\mathcal{L}_i = -\\log \\frac{\\exp(\\text{sim}(z_i, z_i^+) / \\tau)}{\\sum_{j=1}^N \\exp(\\text{sim}(z_i, z_j) / \\tau)}$$
Notice that temperature $\\tau$ (typically $\\!0.05\\text{--}0.07$) sharpens the focus onto **hard negatives**!

### InfoNCE Objective & Preventing Representation Collapse

Given a query view $z_i$, its positive augmentation $z_i^+$, and $N-1$ negative views $\\{z_j^-\\}$, the **InfoNCE** contrastive loss with temperature $\\tau$ is:
$$\\mathcal{L}_i = -\\log \\frac{\\exp(\\text{sim}(z_i, z_i^+) / \\tau)}{\\exp(\\text{sim}(z_i, z_i^+) / \\tau) + \\sum_{j \\ne i} \\exp(\\text{sim}(z_i, z_j^-) / \\tau)}$$

This minimizes **alignment** (pulling positive pairs together on the unit hypersphere) while maximizing **uniformity** (spreading all embeddings evenly across the hypersphere so they don't collapse to a constant vector!).

**Three mechanisms to prevent collapse without labels:**
1. **Contrastive negatives (SimCLR, CLIP):** Repel other batch items (needs large batch size $B = 4096$ or momentum queue).
2. **Self-distillation / Stop-gradient (BYOL, DINO, I-JEPA):** An online network predicts the output of an EMA (exponential moving average) teacher; stopping gradients through the teacher + centering/sharpening prevents trivial constant solutions.
3. **Masked reconstruction (MAE, BERT):** Mask 75% of image patches (or 15% of tokens) and reconstruct them — trivial constant embeddings cannot reconstruct missing pixels!`,
    concepts: [
      {
        title: "Preventing representation collapse in Contrastive & Joint-Embedding SSL",
        body: `If you only tell a Siamese network "make two crops of a dog have identical embeddings," it cheats immediately by mapping every image in the universe to \`[0, 0, ..., 0]\`! SSL architectures prevent collapse in three proven ways:
1. **Explicit negatives (InfoNCE / CLIP):** push mismatched pairs apart across large batches.
2. **Asymmetric EMA Teacher + Stop-Gradient (DINOv2 / BYOL / I-JEPA):** predict a slowly moving teacher's latent representation without needing giant negative batches.
3. **Generative reconstruction (MAE / Next-Token):** predict masked pixels or next tokens directly.

\`\`\`widget
{"kind":"linearalg","preset":"cosine"}
\`\`\`

**Predict → Test → Explain.** InfoNCE operates directly on the unit hypersphere: positive views are pulled toward $\\theta = 0^\\circ$ ($\\cos\\theta \\to 1$), while negatives are pushed uniformly toward $\\theta = 90^\\circ$ ($\\cos\\theta \\to 0$).

> **Common traps.** Using tiny batch sizes (e.g., 16) with SimCLR/CLIP InfoNCE — without enough in-batch negatives (typically 1K–32K, or a memory bank/MoCo queue), contrastive representations stay weak.`,
      },
      {
        title: "JEPA & predicting in latent space instead of pixel space",
        body: `Reconstructing every blade of grass in pixels wastes capacity on unpredictable noise. **DINOv2 and I-JEPA** predict abstract semantic embeddings of masked image regions, learning remarkably clean object-level visual features.`,
      },
      {
        title: "Avoiding representational collapse: contrastive negatives vs EMA teachers",
        body: `A trivial encoder mapping every image to the constant zero vector achieves zero prediction loss (**collapse**)! Contrastive methods (SimCLR/CLIP) prevent collapse by pushing negatives apart; self-distillation methods (**DINO / BYOL / JEPA**) prevent collapse via a momentum-averaged (EMA) teacher, stop-gradient, and centering/sharpening—with zero negative pairs needed.`,
      },
    ],
    worked: [
      {
        title: "Evaluating an SSL backbone honestly with Linear Probing",
        body: `**Protocol.** Freeze 100% of the SSL encoder weights and train a single linear classifier on top using 1% and 10% labeled data. If a frozen linear probe jumps from 40% to 78% accuracy, the SSL encoder truly learned linearly separable semantic features!`,
      },
      {
        title: 'Calculating the role of temperature $	au$ in InfoNCE hard-negative mining',
        body: `**Setup.** Positive similarity $s^+ = 0.80$; one hard negative $s_1^- = 0.70$; one easy negative $s_2^- = 0.10$.

**Compare $\\tau = 0.5$ vs. $\\tau = 0.07$:**
- At $\\tau = 0.5$: $e^{0.8/0.5} = 4.95$, $e^{0.7/0.5} = 4.06$, $e^{0.1/0.5} = 1.22$. Hard negative gets $\\frac{4.06}{10.23} = 39.7\\%$ of gradient weight; easy negative still gets $\\!11.9\\%$.
- At $\\tau = 0.07$: $e^{11.43} = 92{,}042$, $e^{10.0} = 22{,}026$, $e^{1.43} = 4.18$. Hard negative gets $\\frac{22{,}026}{114{,}072} = \\mathbf{19.3\\%}$ while the easy negative drops to **0.004%**!

**Takeaway.** Lower $\\tau$ concentrates gradient updates almost exclusively on the hardest negatives near the decision boundary — too high fails to separate hard negatives, while too low overfits to false negatives (same-class pairs treated as negatives).`,
      },
    ],
    exam: [
      {
        question: "What is 'representation collapse' in self-supervised vision learning, and name two mechanisms that prevent it?",
        answer: "Collapse occurs when an encoder maps all inputs to a constant vector to trivially achieve zero distance between positive views. Prevented by (1) contrastive InfoNCE pushing negative pairs apart, or (2) asymmetric stop-gradient + EMA momentum teacher with centering (DINO/BYOL).",
      },
      {
        question: "Why does InfoNCE loss use a small temperature $\\tau \\approx 0.07$?",
        answer: "Dividing cosine similarities by a small $\\tau$ amplifies the gradient contribution of hard negatives (similar-looking wrong items) while ignoring already well-separated easy negatives.",
      },
      {
        question: 'Why does SimCLR throw away the nonlinear projection head $g(h)$ after pretraining and evaluate linear probes on the backbone representation $h$ instead of $z = g(h)$?',
        answer: 'The contrastive loss forces $z = g(h)$ to become strictly **invariant** to augmentations like color jitter or orientation — which discards information (such as color or pose) that downstream tasks actually need. The projection head $g$ absorbs this destructive invariance, allowing the earlier representation $h$ to preserve rich, general-purpose visual features.',
      },
    ],
    cheat: [
      "SSL turns unlabeled data structure into infinite supervision (next-token, masking, contrastive).",
      "InfoNCE pulls positive views together and repels in-batch negatives on the unit hypersphere.",
      "Always guard against collapse (negatives, stop-grad EMA teacher, or reconstruction).",
      "Evaluate SSL quality with frozen linear probes & k-NN before full fine-tuning.",

      'Trap to avoid — Using tiny batch sizes (e.g., 16) with SimCLR/CLIP InfoNCE — without enough in-batch negatives (typically 1K–32K, or a memory bank/MoCo queue), contrastive.',

      'Collapse occurs when an encoder maps all inputs to a constant vector to trivially achieve zero distance between positive views.',
    ],
    recap: `Self-supervised learning unlocked foundation models by replacing scarce human labels with scalable pretext objectives — next-token prediction, contrastive alignment, and latent-space masking.`,
    code: {
      title: "Symmetric CLIP / InfoNCE contrastive loss in PyTorch",
      language: "python",
      code: `import torch, torch.nn.functional as F

def clip_infonce_loss(img_emb: torch.Tensor, txt_emb: torch.Tensor, temp: float = 0.07):
    img = F.normalize(img_emb, dim=-1)
    txt = F.normalize(txt_emb, dim=-1)
    logits = (img @ txt.T) / temp
    targets = torch.arange(logits.size(0), device=logits.device)
    return 0.5 * (F.cross_entropy(logits, targets) + F.cross_entropy(logits.T, targets))`,
      explanation: "L2-normalizes both modalities, scales pairwise cosine similarities by `1/temp`, and aligns image->text and text->image symmetrically.",
    },
    diagram: {
      title: "Learning Representations Without Labels — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Unlab["Unlabeled Data"] --> Views["Two Views / Mask / Prefix->Next"]
  Views --> Enc["Encoder + Collapse Guard (InfoNCE / EMA)"]
  Enc --> Rep["Transferable Foundation Representations"]`,
    },
  },

  "ai-ml-deep-learning-scaling-laws-and-neural-architecture-choices": {
    intro: `One of the most startling empirical discoveries in modern AI is that language model cross-entropy loss follows smooth, predictable **power laws** over 6+ orders of magnitude of compute $C$, parameter count $N$, and data tokens $D$. Scaling laws let researchers predict the exact loss of a \$10M run from a \$5K suite of small experiments — and explain why **Chinchilla** and **overtraining for inference** reshaped every modern LLM!

| Regime | Compute budget rule | Best used for |
|---|---|---|
| **Chinchilla compute-optimal** | $D \\approx 20 \\times N$ tokens ($C \\approx 6 N D$) | Minimizing **training** FLOPs for a target loss |
| **Inference-optimal (Overtrained)** | $D \\approx 100\\text{--}2000 \\times N$ (e.g., Llama-3 8B on 15T tokens!) | Minimizing **serving** cost over billions of queries |
| **Sparse MoE** | Total $N_{\\text{total}}$ huge, active $N_{\\text{active}}$ small | High knowledge capacity at low per-token FLOPs |`,
    prereq: `Optimization, cross-entropy loss, and GPU FLOPs/memory basics.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Dense FLOPs rule | Know 1 forward+backward token costs $\\approx 6 N$ FLOPs | $\\!2N$ forward + $\\!4N$ backward (grad wrt inputs & weights) |`,
    foundations: `### The Chinchilla Loss Curve

$$L(N, D) = E + \\frac{A}{N^\\alpha} + \\frac{B}{D^\\beta}$$
where $E$ is irreducible language entropy ($\\sim 1.69$ nats), and $\\alpha \\approx \\beta \\approx 0.34$. Because $\\alpha \\approx \\beta$, scaling training compute $\\!10\\times$ optimally scales **both** model size $N$ and training tokens $D$ equally ($\\sim 3.16\\times$ each)!

### Chinchilla Scaling Law & Compute-Optimal vs. Inference-Optimal Allocation

Empirical pretraining loss follows a smooth power law in parameters $N$ and training tokens $D$:
$$L(N, D) = E + \\frac{A}{N^\\alpha} + \\frac{B}{D^\\beta}$$
where $E \\approx 1.69$ is the irreducible entropy of natural language, and total training compute is $C \\approx 6 N D$ FLOPs (2 FLOPs per parameter per token in forward + 4 in backward).

**Minimizing $L(N, D)$ subject to $\\!6 N D = C$** (via Lagrange multipliers) yields the **Chinchilla ratio**:
$$N_{\\text{opt}} \\propto C^{0.5}, \\qquad D_{\\text{opt}} \\propto C^{0.5} \\quad \\Longrightarrow \\quad D_{\\text{opt}} \\approx 20 N$$

**The crucial production twist (over-training for inference):** Chinchilla optimizes **training** FLOPs only. If you will serve a model to millions of users (like Llama-3 8B trained on **15 trillion tokens** — nearly $\\!100\\times$ beyond Chinchilla's 160B tokens!), paying extra one-time training compute to pack frontier quality into a smaller $N$ slashes serving latency and GPU cost forever.`,
    concepts: [
      {
        title: "Chinchilla training-optimal vs Llama-3 inference-optimal scaling",
        body: `Chinchilla optimizes **training cost only**. If you serve a model to 50 million users, inference compute dwarfs training compute! Training an 8B model on 15 trillion tokens ($\\!1{,}875\\times N$, far past Chinchilla's 160B) costs more to train once, yet yields a tiny, blazing-fast 8B model that rivals much larger models at 1/10th the serving cost!

\`\`\`widget
{"kind":"mlopsserve","preset":"quant"}
\`\`\`

**Predict → Test → Explain.** Look at serving VRAM and cost per million tokens above — shrinking active parameters at serving time (via overtraining, distillation, or Sparse MoE) pays dividends on every single user query forever.

> **Common traps.** Training on repeated low-quality web scrapes past 4+ epochs — data quality and deduplication shift the scaling constant $B$ dramatically; repeating identical tokens yields sharply diminishing returns.`,
      },
      {
        title: "Modern Transformer architecture consensus (Llama/Gemma/Qwen recipe)",
        body: `Modern frontier dense LLMs converged on a crisp recipe: **Pre-RMSNorm**, **RoPE** (Rotary Position Embeddings), **SwiGLU** FFN, **GQA** (Grouped-Query Attention to slash KV-cache $\\!8\\times$), **QK-Norm** for stability, and **Sparse Mixture-of-Experts (MoE)** with load-balancing auxiliary/bias routing when scaling past ~30B parameters.`,
      },
      {
        title: "Sparse Mixture-of-Experts (MoE): decoupling total capacity from active FLOPs",
        body: `Dense Transformers activate 100% of weights for every token. **MoE** layers route each token to only the top-2 of 8–64 specialized MLP experts—giving the knowledge capacity of a 70B model at the inference FLOPs of a 12B model, balanced via auxiliary load-balancing losses so no single expert collapses.`,
      },
    ],
    worked: [
      {
        title: "Estimating training FLOPs and GPU-days for a Chinchilla-optimal 7B model",
        body: `**Step 1.** Chinchilla tokens $D \\approx 20 \\times 7\\text{B} = 140\\text{B}$ tokens.
**Step 2.** Total FLOPs $C \\approx 6 N D = 6 \\times 7\\times 10^9 \\times 1.4\\times 10^{11} \\approx 5.88 \\times 10^{21}$ FLOPs.
**Step 3.** One H100 at 45% MFU delivers $\\approx 4.45 \\times 10^{14}$ BF16 FLOP/s $\\implies \\sim 1.32 \\times 10^7$ GPU-seconds $\\approx \\mathbf{153\\text{ H100-days}}$ (~2.4 days on a 64-H100 cluster).`,
      },
      {
        title: 'Computing exact training FLOPs and GPU-days for a 7B model on 2T tokens',
        body: `**Setup.** $N = 7 \\times 10^9$ parameters, $D = 2 \\times 10^{12}$ tokens, cluster of 128 H100 GPUs (BF16 peak = 989 TFLOP/s, realistic MFU = 40% $\\implies 395$ TFLOP/s effective per GPU).

**Step 1 (Total FLOPs).** $C \\approx 6 N D = 6 \\times (7 \\times 10^9) \\times (2 \\times 10^{12}) = \\mathbf{8.4 \\times 10^{22}\\text{ FLOPs}}$.

**Step 2 (Cluster throughput).** $\\!128 \\times 3.95 \\times 10^{14} = 5.06 \\times 10^{16}$ FLOP/s.

**Step 3 (Wall-clock time).** $\\frac{8.4 \\times 10^{22}}{5.06 \\times 10^{16}} = 1.66 \\times 10^6\\text{ s} \\approx \\mathbf{19.2\\text{ days}}$ (2,458 H100 GPU-days).

**Takeaway.** Back-of-the-envelope $\\!6ND / (\\text{GPUs} \\cdot \\text{Peak} \\cdot \\text{MFU})$ estimates training cost within 15% before you ever reserve a cluster.`,
      },
    ],
    exam: [
      {
        question: "Why did modern open models like Llama-3 8B train on 15 trillion tokens — nearly 100× more than Chinchilla's 160B token recommendation?",
        answer: "Chinchilla minimizes **training** FLOPs only. When a model is deployed at massive scale, inference cost dominates total lifecycle cost, so overtraining a smaller 8B model yields much higher quality per serving dollar.",
      },
      {
        question: "Why does dense Transformer training cost approximately $\\!6 N D$ FLOPs?",
        answer: "Each token multiplies through $N$ weights in the forward pass ($\\!2N$ multiply-add FLOPs) and requires two matrix multiplies in the backward pass — gradients with respect to activations ($\\!2N$) and weights ($\\!2N$) — totaling $\\!6N$ FLOPs per token.",
      },
      {
        question: 'Why does a Sparse Mixture-of-Experts (MoE) model like Mixtral 8x7B achieve much higher quality per inference FLOP than a dense 13B model, and what is its main systems bottleneck?',
        answer: 'MoE decouples **parameter capacity** (knowledge stored in 47B total weights) from **active compute per token** (only top-2 experts = ~13B active params run per token). Its primary bottleneck is **VRAM bandwidth & memory footprint**: you must still hold all 47B weights in GPU memory (requiring multi-GPU expert parallelism and `AllToAll` token routing), and load-balancing auxiliary losses are needed to prevent router collapse where all tokens pick the same expert.',
      },
    ],
    cheat: [
      "Training compute rule of thumb: $C \\approx 6 N D$ FLOPs.",
      "Chinchilla training-optimal ratio: $D \\approx 20 N$ tokens.",
      "Inference-optimal ratio: overtrain smaller models ($\\!100\\text{--}2000 \\times N$) to cut serving cost.",
      "Sparse MoE decouples total knowledge capacity from active per-token FLOPs.",
      "Modern LLM architecture: Pre-RMSNorm + RoPE + GQA + SwiGLU + QK-Norm.",

      'Trap to avoid — Training on repeated low-quality web scrapes past 4+ epochs — data quality and deduplication shift the scaling constant $B$ dramatically; repeating identical tokens.',
    ],
    recap: `Scaling laws turn model sizing from guesswork into engineering math: balance $\\!6ND$ training FLOPs against lifetime serving economics, and adopt proven architectural primitives (RoPE, GQA, SwiGLU, MoE).`,
    code: {
      title: "Chinchilla & H100 GPU-day compute estimator",
      language: "python",
      code: `def estimate_h100_days(params_b: float, tokens_b: float, mfu: float = 0.45) -> float:
    flops = 6.0 * (params_b * 1e9) * (tokens_b * 1e9)
    h100_bf16_peak = 989e12  # FLOP/s
    effective_flops_s = h100_bf16_peak * mfu
    return flops / (effective_flops_s * 86400)

print(f"7B x 140B tok (Chinchilla): {estimate_h100_days(7, 140):.1f} H100-days")
print(f"8B x 15000B tok (Inference-opt): {estimate_h100_days(8, 15000):.0f} H100-days")`,
      explanation: "Computes realistic GPU-day budgets using the 6ND law and measured H100 BF16 MFU.",
    },
    diagram: {
      title: "And Neural Architecture Choices — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Budget["Compute + Serving Budget"] --> Law["6ND Scaling Law"]
  Law --> Chin["Train-Optimal (D ~ 20N)"]
  Law --> Inf["Inference-Optimal (Overtrain Small N / MoE)"]`,
    },
  },

  "ai-ml-deep-learning-building-a-transformer-from-scratch": {
    intro: `The fastest way to stop treating LLMs as mysterious black boxes is to **write a complete decoder-only Transformer in ~100 lines of PyTorch** and trace every tensor shape \`(B, T, d)\` from token IDs to next-token logits. Once you build it yourself, RoPE, KV-caching, FlashAttention, and GQA all become simple 5-line extensions of the exact same blueprint.

| Decoder block piece | Exact shape transform | What it does |
|---|---|---|
| Token Embed + RoPE | \`(B, T) -> (B, T, d)\` | Turns integer IDs into positioned vectors |
| Causal Multi-Head Attention | \`(B, T, d) -> (B, T, d)\` | Mixes information **across tokens** ($t \\le$ current) |
| SwiGLU FFN | \`(B, T, d) -> (B, T, d)\` | Processes information **within each token** independently |
| LM Head | \`(B, T, d) -> (B, T, V)\` | Projects to vocabulary logits for next-token loss |`,
    prereq: `PyTorch modules, RMSNorm, and softmax cross-entropy.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Head reshaping | Split \`(B, T, d)\` into \`(B, H, T, d_h)\` where \`d = H * d_h\` | \`.view(B, T, H, d_h).transpose(1, 2)\` |`,
    foundations: `### Two Orthogonal Mixing Axes

Every Transformer block alternates exactly two operations:
1. **Token-mixing (Causal Attention):** communicates across positions $\\!0 \dots t$ via $\\text{softmax}(Q K^\\top / \\sqrt{d_h} + M_{\\text{causal}}) V$.
2. **Channel-mixing (MLP / SwiGLU):** expands $d \\to \\frac{8}{3}d \\to d$ at each token independently — storing most of the model's factual knowledge!

### Exact Tensor Shapes Through One Modern Decoder Block

Trace a batch of $B$ sequences of length $T$ with model dimension $d$, $H_q$ query heads, $H_{kv}$ KV heads, head dim $d_h = d / H_q$, and SwiGLU hidden dim $d_{\\text{ff}} \\approx \\frac{8}{3} d$:
1. **Input residual stream:** $x \\in \\mathbb{R}^{B \\times T \\times d}$.
2. **Pre-Norm + Projections:** $\\tilde{x} = \\text{RMSNorm}(x)$; $Q = \\tilde{x} W_Q \\to (B, H_q, T, d_h)$; $K, V \\to (B, H_{kv}, T, d_h)$.
3. **RoPE (Rotary Position Embeddings):** Rotate $(Q, K)$ pairs by angle $m \\theta_i$ so $q_m^\\top k_n$ depends strictly on relative offset $(m - n)$.
4. **Causal Scaled Dot-Product Attention:** $\\text{Attn} = \\text{softmax}\\!\\left(\\frac{Q K^\\top}{\\sqrt{d_h}} + M_{\\text{causal}}\\right) V$, then concatenate heads and project via $W_O \\in \\mathbb{R}^{d \\times d}$.
5. **SwiGLU Feed-Forward Block:**
$$\\text{SwiGLU}(u) = \\big(\\text{SiLU}(u W_{\\text{gate}}) \\odot (u W_{\\text{up}})\\big) W_{\\text{down}}$$
with residual additions $x \\leftarrow x + \\text{Attn}(\\text{RMSNorm}(x))$ and $x \\leftarrow x + \\text{SwiGLU}(\\text{RMSNorm}(x))$.`,
    concepts: [
      {
        title: "Tracing Causal Multi-Head Attention & KV-Caching",
        body: `At training time, we process all $T$ tokens in parallel using a triangular causal mask so position $t$ cannot see $t+1$. At generation time, recomputing $K$ and $V$ for all previous tokens at every new word would be $O(T^2)$ per step; caching past $(K, V)$ tensors (**KV-Cache**) reduces each new generated token to $O(T)$!

\`\`\`widget
{"kind":"attention","preset":"decoder"}
\`\`\`

**Predict → Test → Explain.** Toggle the **Causal Mask** and **$\\div \\sqrt{d_k}$ Scaling** buttons above to see the two exact lines of math that make decoder-only Transformers train cleanly without cheating.

> **Common traps.** Forgetting \`.transpose(1, 2)\` before computing \`Q @ K.transpose(-2, -1)\` — you accidentally attend across **feature channels** instead of **sequence positions**!`,
      },
      {
        title: "Weight tying and residual projection scaling",
        body: `Tying the input embedding matrix and output LM head (\`lm_head.weight = tok_emb.weight\`) saves $V \\times d$ parameters in small models. Scaling residual output projections (\`W_o\`, \`W_down\`) by $\\!1/\\sqrt{2L}$ at initialization keeps residual-stream variance from growing linearly with depth $L$.`,
      },
      {
        title: "Weight tying, KV-cache state management, and greedy-to-sampling decoding",
        body: `Tying the input token embedding matrix with the final LM head projection (\`lm_head.weight = tok_emb.weight\`) saves millions of parameters on small models and improves early convergence. Adding a simple \`(k_cache, v_cache)\` list per layer turns your from-scratch educational Transformer from $O(T^3)$ full generation into fast $O(T^2)$ cached decoding!`,
      },
    ],
    worked: [
      {
        title: "Counting parameters of a 12-layer GPT-small model by hand",
        body: `**Config.** $V = 50{,}257, \\; L = 12, \\; d = 768$.
- Embeddings: **50,257 × 768 ≈ 38.6M**.
- Per layer: Attention ($\\!4 d^2 = 2.36\\text{M}$) + MLP ($\\!8 d^2 = 4.72\\text{M}$) $= 7.08\\text{M}$.
- 12 layers: **12 × 7.08M ≈ 85.0M**.
- **Total** (with tied LM head): **38.6M + 85.0M ≈ 124M** parameters (exact GPT-2 Small!).`,
      },
      {
        title: 'Verifying causal masking and cross-entropy loss at initialization (Karpathy sanity check)',
        body: `**Sanity Check 1 (Loss at step 0).** For vocabulary size $V = 50{,}257$ with random uniform logits, the initial cross-entropy loss MUST be close to:
$$\\mathcal{L}_0 = -\\log\\!\\left(\\frac{1}{V}\\right) = \\ln(50{,}257) = \\mathbf{10.825}$$
If your step-0 loss is 14.5 or 2.0, your output projection initialization is mis-scaled or your labels are misaligned!

**Sanity Check 2 (Zero future-token leakage).** Pass input \`x\` of length $T = 16$, run forward, then mutate \`x[:, 15]\` (the last token) and re-run forward. The output logits at positions \`0..14\` must match to floating-point precision (\`max_abs_diff == 0.0\`). Any nonzero diff proves a causal-mask or normalization-axis bug!

**Sanity Check 3 (Single-batch overfit).** Before launching a multi-hour run, train on 1 fixed batch of 4 sequences: loss must drop smoothly from $\\!10.82 \\to < 0.05$ within 100 steps.`,
      },
    ],
    exam: [
      {
        question: "Why do we divide attention dot products $Q K^\\top$ by $\\sqrt{d_h}$ before softmax?",
        answer: "If $q$ and $k$ have independent unit-variance entries, $q^\\top k$ has variance $d_h$. Dividing by $\\sqrt{d_h}$ restores unit variance so softmax does not saturate into tiny-gradient one-hot spikes.",
      },
      {
        question: "Why does autoregressive generation use a KV-Cache, and what does it trade off?",
        answer: "Because causal attention never changes past tokens' Keys and Values, caching them avoids $O(T^2)$ recomputation per generated token — trading GPU VRAM for huge decode latency savings.",
      },
      {
        question: 'Why does GPT-2 scale the initialization standard deviation of residual output projections ($W_O$ and $W_{\\text{down}}$) by $\\!1/\\sqrt{2L}$ where $L$ is the number of layers?',
        answer: 'Each of the $L$ Transformer blocks adds two sublayer outputs (attention and MLP) into the residual stream. If each independent addition has variance $\\sigma^2$, the residual variance grows linearly as $\\!1 + 2L\\sigma^2$ across depth, destabilizing deep models. Scaling the residual-branch output projections by $\\!1/\\sqrt{2L}$ makes each addition contribute variance $\\!1/(2L)$, keeping total residual variance bounded at $O(1)$ regardless of depth.',
      },
    ],
    cheat: [
      "Transformer block = `x + Attn(RMSNorm(x))` then `x + FFN(RMSNorm(x))`.",
      "Parameter rule of thumb per dense layer: $\\approx 12 d^2$ (4$d^2$ attn + 8$d^2$ FFN).",
      "Always reshape heads as `(B, T, H, d_h).transpose(1, 2)` -> `(B, H, T, d_h)`.",
      "Divide $QK^\\top$ by $\\sqrt{d_h}$ and mask future positions with $-\\infty$ before softmax.",
      "Verify your from-scratch model by checking Step-0 loss $\\approx \\ln(V)$ and overfitting 1 sequence.",

      'Trap to avoid — Forgetting `.transpose(1, 2)` before computing `Q @ K.transpose(-2, -1)` — you accidentally attend across **feature channels** instead of **sequence positions**!`,',
    ],
    recap: `A modern LLM is surprisingly compact at its core: token embeddings + stacked Pre-RMSNorm Causal Attention & SwiGLU blocks + cross-entropy next-token loss.`,
    code: {
      title: "Complete Causal Self-Attention + Decoder Block in PyTorch",
      language: "python",
      code: `import torch, torch.nn as nn, torch.nn.functional as F

class TransformerBlock(nn.Module):
    def __init__(self, d: int, n_heads: int):
        super().__init__()
        self.n_heads, self.d_h = n_heads, d // n_heads
        self.norm1 = nn.RMSNorm(d)
        self.qkv = nn.Linear(d, 3 * d, bias=False)
        self.proj = nn.Linear(d, d, bias=False)
        self.norm2 = nn.RMSNorm(d)
        self.ffn = nn.Sequential(nn.Linear(d, 4 * d), nn.GELU(), nn.Linear(4 * d, d))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        B, T, C = x.shape
        q, k, v = self.qkv(self.norm1(x)).chunk(3, dim=-1)
        q = q.view(B, T, self.n_heads, self.d_h).transpose(1, 2)
        k = k.view(B, T, self.n_heads, self.d_h).transpose(1, 2)
        v = v.view(B, T, self.n_heads, self.d_h).transpose(1, 2)
        y = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        x = x + self.proj(y.transpose(1, 2).contiguous().view(B, T, C))
        return x + self.ffn(self.norm2(x))`,
      explanation: "A complete, idiomatic Pre-RMSNorm causal Transformer block using native FlashAttention (`scaled_dot_product_attention`).",
    },
    diagram: {
      title: "A Transformer From Scratch — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  IDs["Token IDs (B, T)"] --> Emb["Embedding + RoPE"]
  Emb --> Attn["Pre-RMSNorm + Causal MHA"]
  Attn --> FFN["Pre-RMSNorm + SwiGLU FFN"]
  FFN --> Head["Final Norm + LM Head -> Logits (B, T, V)"]`,
    },
  },
};
