import type { TopicLesson } from "../topicLessons.js";

/**
 * NLP & Language Models — 15 authored chapters.
 * First-principles language modeling: NLP Foundations, Transformers, Hugging Face,
 * Fine-Tuning & Alignment, Prompting, Evals, RLHF, Multilingual, Speech/Audio,
 * Reasoning & Test-Time Compute, Context Engineering, LoRA/QLoRA, Tokenization,
 * Pretraining, and Long-Context RoPE & Retrieval Trade-Offs.
 */
export const nlpAndLanguageModels: Record<string, TopicLesson> = {
  "ai-ml-nlp-and-language-models-nlp-foundations": {
    intro: `Language is discrete, compositional, and wildly ambiguous: "I saw the man with the telescope" has two completely different parse trees depending on who holds the telescope. Classical NLP fought this with sparse counts (Bag-of-Words, TF-IDF, $n$-grams), while modern NLP maps every token into a dense continuous vector space where **semantic similarity becomes geometry**.

| Era | Representation | What it captures well | Where it breaks |
|---|---|---|---|
| Sparse Lexical (TF-IDF / BM25) | High-dim count vector ($V \\approx 10^5$) | Exact rare terms, SKUs, proper nouns | Zero synonym awareness ("car" $\\perp$ "automobile") |
| Static Embeddings (Word2Vec / GloVe) | 1 dense vector per word ($d \\approx 300$) | Global semantic analogies | One vector for "bank" (river vs finance) |
| Contextual LMs (BERT / GPT) | Dynamic vector per token-in-context | Polysemy, syntax, long-range pragmatics | Quadratic compute in sequence length |`,
    prereq: `Dot products, cosine similarity, and basic probability distributions.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Cosine similarity | Compute $\\frac{u \\cdot v}{\\Vert u\\Vert \\Vert v\\Vert}$ | Measures angle between vectors, ignoring length |
| Chain rule of probability | Factor $P(w_1, \\dots, w_T) = \\prod_t P(w_t \\mid w_{<t})$ | Every autoregressive LLM is just this product |
| Cross-entropy | Recognize $-\\log P(w_t^* \\mid w_{<t})$ | Penalizes assigning low probability to the true next word |`,
    foundations: `### From Counting Words to Predicting Distributions

An $n$-gram model estimates $P(w_t \\mid w_{t-2}, w_{t-1})$ by counting occurrences in a corpus. Because natural language follows **Zipf's Law** (word frequency $\\propto 1/\\text{rank}$), most valid 5-grams never appear in any finite dataset—the curse of dimensionality forces probabilities to zero.

Neural language models break this bottleneck by **sharing statistical strength across similar words**: if the model learns that "cat" and "dog" occupy nearby points in embedding space, seeing "the cat slept on the mat" automatically raises the probability of "the dog slept on the mat".

### Perplexity: The Universal Ruler of Language Models

Perplexity ($\\text{PPL}$) is the exponentiated average negative log-likelihood per token:
$$\\text{PPL} = \\exp\\left(-\\frac{1}{T} \\sum_{t=1}^{T} \\log P(w_t \\mid w_{<t})\\right)$$
Intuitively, $\\text{PPL} = 12$ means the model is, on average, as uncertain as rolling a fair 12-sided die at every token. Warning: **you can only compare perplexity across models that share the exact same tokenizer**—a model with shorter tokens looks artificially lower in per-token perplexity!`,
    concepts: [
      {
        title: "TF-IDF and BM25: why sparse baselines still beat embeddings on exact match",
        body: `TF-IDF weights a term $t$ in document $d$ by how often it appears locally times how rare it is globally: $\\text{TF-IDF}(t,d) = \\text{tf}(t,d) \\cdot \\log\\frac{N}{\\text{df}(t)}$. **BM25** improves this with term-frequency saturation (so repeating a word 50 times doesn't give 50x the score) and document-length normalization.

\`\`\`widget
{"kind":"linearalg","preset":"cosine"}
\`\`\`

**Predict → Test → Explain.** Rotate the query vector in the cosine similarity explorer to see why angle (semantic direction) separates meaning from document length. Notice how orthogonal vectors produce zero similarity—exactly what happens in TF-IDF when two documents use synonyms with zero overlapping words.

> **Common traps.** Throwing away BM25 when building a search system! On error codes (\`ERR_CONN_RESET\`), part numbers, and rare names, BM25 routinely beats dense embeddings—which is why production retrieval uses hybrid search.`,
      },
      {
        title: "Distributional hypothesis: Word2Vec, Skip-Gram, and negative sampling",
        body: `Firth's distributional hypothesis says "you shall know a word by the company it keeps." Word2Vec Skip-Gram trains a tiny 2-layer network to predict context words within window $\\pm k$ around a center word $c$:
$$P(o \\mid c) = \\frac{\\exp(u_o^\\top v_c)}{\\sum_{w=1}^{V} \\exp(u_w^\\top v_c)}$$
Computing the denominator over $V = 100{,}000$ words on every step is painfully slow, so **Negative Sampling** turns the softmax into $K+1$ binary logistic classifications: pull the true context word closer ($\\sigma(u_o^\\top v_c) \\to 1$) and push $K \\in [5, 20]$ randomly sampled noise words apart.`,
      },
      {
        title: "Subword representation and contextualized embeddings",
        body: `Static embeddings fail on **polysemy** ("apple" the fruit vs "Apple" the company) and **out-of-vocabulary** words ("unfriendliness"). Contextual encoders like BERT and causal decoders like GPT first split text into subword pieces and then pass every token through stacked attention layers so its final vector absorbs the surrounding sentence.`,
      },
    ],
    worked: [
      {
        title: "Comparing perplexity across two different tokenizers (and catching the bug)",
        body: `**Scenario.** Model A (vocab 32k, splits text into 1,200 tokens) reports $\\text{PPL} = 14.2$. Model B (vocab 128k, splits the same text into 900 tokens) reports $\\text{PPL} = 18.5$. Which model actually compresses the text better?

**Step 1 — Convert both to Bits Per Byte (BPB).** Total negative log-likelihood in nats is $T \\ln(\\text{PPL})$:
- Model A: $1200 \\times \\ln(14.2) = 1200 \\times 2.653 = 3183.9$ nats.
- Model B: $900 \\times \\ln(18.5) = 900 \\times 2.918 = 2626.0$ nats.

**Step 2 — Verdict.** Model B assigns a **$e^{557.9}$ times higher probability** to the exact same text! Model B's per-token perplexity looked worse only because each token carried more bytes of information. Always use **bits-per-byte (BPB)** when comparing different tokenizers.`,
      },
      {
        title: 'Hand-computing TF-IDF vs. BM25 score for a rare technical term',
        body: `**Corpus:** $N = 10{,}000$ docs. Term \`"OOM"\` appears in $df = 50$ docs; term \`"the"\` appears in $df = 9{,}900$ docs. Document $d$ has length $L_d = 200$ (avg length $L_{\\text{avg}} = 200$) and contains \`"OOM"\` $tf = 3$ times.
- **IDF:** $\\ln\\frac{10000 - 50 + 0.5}{50 + 0.5} \\approx \\mathbf{5.29}$ for \`"OOM"\` vs. $\\approx 0$ for \`"the"\`.
- **BM25 TF saturation** ($k_1 = 1.5, b = 0.75$): $\\frac{3(1.5 + 1)}{3 + 1.5} = \\frac{7.5}{4.5} = \\mathbf{1.67}$.
- **BM25 score:** $\\!5.29 \\times 1.67 = \\mathbf{8.83}$. Repeating \`"OOM"\` 30 times saturates at $k_1 + 1 = 2.5$ instead of exploding $\\!10\\times$ like raw TF!`,
      },
    ],
    exam: [
      {
        question: "Why can you not directly compare token-level perplexity between two LLMs with different vocabularies?",
        answer: "A larger vocabulary packs more characters into each token, making each individual token harder to predict (higher per-token PPL) even when the total probability assigned to the text is higher. Normalize by UTF-8 bytes (bits-per-byte) for a fair comparison.",
      },
      {
        question: "What fundamental problem does negative sampling solve in Word2Vec?",
        answer: "It avoids computing the normalization sum over the entire vocabulary $V$ on every gradient step, reducing per-step complexity from $O(V \\cdot d)$ to $O(K \\cdot d)$ where $K \\ll V$ is the number of negative samples.",
      },
      {
        question: 'Why does BM25 saturate term frequency with $k_1$ instead of scaling linearly with raw term count $tf$?',
        answer: 'In raw TF, a spammy document repeating a query keyword 50 times outscores a genuinely relevant document mentioning it 3 times. BM25\'s concave saturation $\\frac{tf(k_1+1)}{tf + k_1}$ gives diminishing returns after the first few occurrences (asymptoting to $k_1+1$), while length normalization $b$ prevents verbose documents from winning purely by word count.',
      },
    ],
    cheat: [
      "BM25 wins on exact rare tokens/IDs; dense embeddings win on paraphrases and synonyms.",
      "Perplexity = $\\exp(\\text{avg NLL})$; compare different tokenizers using bits-per-byte (BPB), never raw token PPL.",
      "Zipf's Law makes $n$-grams sparse; shared dense embeddings generalize across unseen word combinations.",
      "Negative sampling replaces an $O(V)$ softmax with $K+1$ binary dot-product updates.",

      'Trap to avoid — Throwing away BM25 when building a search system!',

      'A larger vocabulary packs more characters into each token, making each individual token harder to predict (higher per-token PPL) even when the total.',
    ],
    recap: `Classical sparse models capture exact lexical overlap while neural embeddings capture geometry and context—understanding both, plus tokenizer-invariant metrics like bits-per-byte, prevents the most common NLP evaluation mistakes.`,
    code: {
      title: "Compute tokenizer-invariant Bits-Per-Byte (BPB) from token cross-entropy",
      language: "python",
      code: `import math

def bits_per_byte(avg_nll_nats: float, num_tokens: int, text: str) -> float:
    num_bytes = len(text.encode("utf-8"))
    total_bits = (avg_nll_nats * num_tokens) / math.log(2)
    return total_bits / num_bytes

sample = "Transformers replaced recurrence with parallel self-attention."
print("Model A BPB:", round(bits_per_byte(math.log(14.2), 14, sample), 3))
print("Model B BPB:", round(bits_per_byte(math.log(18.5), 10, sample), 3))`,
      explanation: "Converts per-token cross-entropy loss into bits-per-byte so models with different vocabularies can be compared fairly.",
    },
    diagram: {
      title: "Language Models NLP Foundations — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Raw["Raw Text"] --> Tok["Subword Tokenizer"]
  Tok --> Emb["Embedding Lookup (V x d)"]
  Emb --> Ctx["Contextual Layers (Attention)"]
  Ctx --> Logits["LM Head -> Softmax P(w_t | w_<t)"]`,
    },
  },

  "ai-ml-nlp-and-language-models-transformers": {
    intro: `Before 2017, sequence models (RNNs/LSTMs) read tokens one by one like a person reading through a drinking straw—slow to train and forgetful over long distances. The **Transformer** threw away recurrence completely: every token directly looks at every other token in parallel via **Scaled Dot-Product Attention**, reducing the maximum path length between any two words from $O(T)$ to $O(1)$.

| Component | Exact job | Tensor shape (batch $B$, seq $T$, dim $d$) |
|---|---|---|
| Q, K, V Projections | Ask ("Query"), Advertise ("Key"), Deliver ("Value") | $(B, H, T, d_h)$ where $d = H \\cdot d_h$ |
| Attention Matrix $QK^\\top / \\sqrt{d_h}$ | Pairwise token relevance scores | $(B, H, T, T)$ — quadratic bottleneck! |
| Feed-Forward MLP (SwiGLU) | Per-token nonlinear reasoning & factual storage | $(B, T, d) \\to (B, T, d_{ff}) \\to (B, T, d)$ |
| Pre-LN + Residual Stream | Unobstructed gradient highway across depth | $x + \\text{Sublayer}(\\text{RMSNorm}(x))$ |`,
    prereq: `Matrix multiplication, softmax, and residual connections.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Softmax temperature | Know large logits make softmax one-hot | Dividing by $\\sqrt{d_h}$ keeps logits near unit variance |
| Broadcast matrix multiply | Multiply $(T, d_h) \\times (d_h, T) \\to (T, T)$ | Each entry $(i, j)$ is dot product of query $i$ and key $j$ |
| Residual stream | Read $x_{l+1} = x_l + f_l(x_l)$ | Layers **add** updates to a shared bus rather than overwriting it |`,
    foundations: `### Scaled Dot-Product Attention Derived From First Principles

For queries $Q$, keys $K$, and values $V$:
$$\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{Q K^\\top}{\\sqrt{d_h}} + M\\right) V$$
Why divide by $\\sqrt{d_h}$? If entries of $q, k \\in \\mathbb{R}^{d_h}$ have mean 0 and variance 1, their dot product $q \\cdot k = \\sum_{i=1}^{d_h} q_i k_i$ has variance $d_h$ (standard deviation $\\sqrt{d_h}$). For $d_h = 128$, dot products routinely hit $\\pm 25$, pushing softmax into flat saturation where gradients vanish! Dividing by $\\sqrt{d_h}$ restores variance to 1.

### Causal Masking & Modern Transformer Upgrades

In decoder-only LLMs (GPT, Llama, Gemini), $M_{ij} = -\\infty$ for $j > i$ so token $i$ cannot peek at future tokens during training. Modern architectures upgrade the original 2017 Transformer in four standard ways:
1. **Pre-RMSNorm** (instead of Post-LayerNorm) for rock-solid deep training stability.
2. **RoPE** (Rotary Position Embeddings) rotating $Q$ and $K$ by position angles so dot products depend strictly on relative distance $i - j$.
3. **GQA (Grouped-Query Attention)** sharing $K, V$ heads across groups of $Q$ heads to shrink the KV cache by 4–8x.
4. **SwiGLU MLP** replacing ReLU with gated SiLU activations.`,
    concepts: [
      {
        title: "Multi-head attention: parallel specialized subspaces",
        body: `A single attention head can only compute one weighted average per token. Splitting $d$ into $H$ heads of dimension $d_h = d/H$ lets Head 1 track subject-verb agreement, Head 2 copy prior entities, and Head 3 attend to the immediately preceding token—all in one batched GEMM.

\`\`\`widget
{"kind":"attention","preset":"decoder"}
\`\`\`

**Predict → Test → Explain.** Inspect the causal lower-triangular mask in the **Decoder** preset—every upper-right cell is strictly 0.00. Now toggle to **Encoder (Bidirectional)** and lower the temperature to watch attention weights sharpen onto a single key token.

> **Common traps.** Thinking attention has a built-in notion of word order! Without positional encodings (sinusoidal, RoPE, or ALiBi), attention is **permutation-equivariant**: shuffling the input tokens produces the exact same shuffled outputs.`,
      },
      {
        title: "KV Cache and why decoding is memory-bandwidth bound",
        body: `During autoregressive generation, recomputing $K$ and $V$ for all previous tokens at every step wastes $O(T^2)$ work per token. Caching past $(K, V)$ tensors per layer drops each new token to $O(T)$—turning **prefill** (processing the prompt in parallel) into a **compute-bound** matrix-matrix multiply, while **decode** (generating 1 token at a time) becomes a **memory-bandwidth-bound** matrix-vector multiply.`,
      },
      {
        title: "FlashAttention: exact attention without materializing the N x N matrix",
        body: `Standard attention writes the $T \\times T$ score matrix to slow GPU HBM memory—at $T = 32{,}768$ in FP16, that single matrix is **2 GB per head**! **FlashAttention** tiles $Q, K, V$ into fast on-chip SRAM and uses online softmax rescaling to compute the **mathematically exact** same output in $O(T)$ HBM memory and 2–4x faster wall-clock time.`,
      },
    ],
    worked: [
      {
        title: "Calculating KV cache memory for a 70B Llama-style model",
        body: `**Setup.** $L = 80$ layers, $H_{kv} = 8$ GQA KV heads (down from 64 Q heads), $d_h = 128$, FP16 (2 bytes), sequence length $T = 8{,}192$, batch size $B = 16$.

**Formula.** $\\text{KV Bytes} = 2 \\text{ (K and V)} \\times L \\times H_{kv} \\times d_h \\times T \\times B \\times 2 \\text{ bytes}$.
- Per token per layer: **2 × 8 × 128 × 2 = 4,096 bytes** (4 KB).
- Per token across 80 layers: **80 × 4 KB = 320 KB**.
- At $T = 8{,}192$ for 1 request: $\\!2.62\\text{ GB}$. For batch $B = 16$: **$\\!41.9\\text{ GB}$**!
Without GQA ($H_{kv} = 64$), that same batch would require **$\\!335\\text{ GB}$**—impossible on a single 80 GB H100!`,
      },
      {
        title: 'Hand-computing Scaled Dot-Product Attention for 2 tokens ($d_k = 4$)',
        body: `**Inputs:** $q_1 = [1, 0, 1, 0]$, $k_1 = [1, 0, 1, 0]$, $k_2 = [0, 1, 0, 1]$, $v_1 = [10, 0]$, $v_2 = [0, 10]$.
- **Raw dot products:** $q_1 \\cdot k_1 = 2$, $q_1 \\cdot k_2 = 0$.
- **Divide by $\\sqrt{d_k} = 2$:** scaled logits $= [1.0, 0.0]$.
- **Softmax weights:** $\\alpha_1 = \\frac{e^1}{e^1 + e^0} = \\mathbf{0.731}$, $\\alpha_2 = \\mathbf{0.269}$.
- **Context vector:** $\\!0.731 \\cdot [10, 0] + 0.269 \\cdot [0, 10] = \\mathbf{[7.31, 2.69]}$.
Without scaling (if $d_k = 64$, variance $\\!64\\times$ larger), logits jump to $[16, 0] \\implies \\alpha_1 = 0.9999999$, killing softmax gradients!`,
      },
    ],
    exam: [
      {
        question: "Why does Scaled Dot-Product Attention divide QK^T by sqrt(d_h)?",
        answer: "The dot product of two independent unit-variance vectors of length $d_h$ has variance $d_h$. Dividing by $\\sqrt{d_h}$ restores unit variance so softmax does not saturate into near-zero gradients.",
      },
      {
        question: "Why does FlashAttention speed up attention even though it performs slightly more FLOPs (via recomputation in backward)?",
        answer: "Attention is bottlenecked by GPU HBM memory bandwidth, not compute FLOPs. FlashAttention avoids reading/writing the $O(T^2)$ attention matrix to HBM by keeping tiles in on-chip SRAM.",
      },
      {
        question: 'Prove mathematically why dividing $QK^\\top$ by $\\sqrt{d_k}$ keeps pre-softmax variance equal to $\\!1$ when entries of $q, k$ are i.i.d. with mean 0 and variance 1.',
        answer: 'Since $q \\cdot k = \\sum_{i=1}^{d_k} q_i k_i$ is a sum of $d_k$ independent zero-mean products each with variance $\\text{Var}(q_i)\\text{Var}(k_i) = 1$, its total variance is $d_k$. Dividing by $\\sqrt{d_k}$ scales variance by $\\!1/(\\sqrt{d_k})^2 = 1/d_k$, restoring $\\text{Var}(q \\cdot k / \\sqrt{d_k}) = 1$ independent of head dimension.',
      },
    ],
    cheat: [
      "Attention is permutation-equivariant: positional info comes solely from RoPE / positional embeddings + causal mask.",
      "Prefill is compute-bound (GEMM); decode is memory-bandwidth-bound (streaming weights + KV cache).",
      "GQA shrinks KV cache by $H_q / H_{kv}$ with almost zero quality loss.",
      "FlashAttention computes **exact** attention in $O(T)$ HBM memory via SRAM tiling + online softmax.",

      'Trap to avoid — Thinking attention has a built-in notion of word order!',

      'The dot product of two independent unit-variance vectors of length $d_h$ has variance $d_h$.',
    ],
    recap: `The Transformer pairs global $O(1)$-path token mixing (Attention) with per-token nonlinear computation (SwiGLU MLP) over a clean residual stream—and modern variants (Pre-RMSNorm, RoPE, GQA, FlashAttention) exist specifically to stabilize depth and break the memory-bandwidth wall.`,
    code: {
      title: "Causal Multi-Head Self-Attention with PyTorch SDPA (FlashAttention)",
      language: "python",
      code: `import torch, torch.nn as nn
import torch.nn.functional as F

class CausalSelfAttention(nn.Module):
    def __init__(self, d_model: int, n_heads: int):
        super().__init__()
        self.n_heads = n_heads
        self.d_head = d_model // n_heads
        self.qkv = nn.Linear(d_model, 3 * d_model, bias=False)
        self.proj = nn.Linear(d_model, d_model, bias=False)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        B, T, C = x.shape
        q, k, v = self.qkv(x).chunk(3, dim=-1)
        q, k, v = [t.view(B, T, self.n_heads, self.d_head).transpose(1, 2) for t in (q, k, v)]
        out = F.scaled_dot_product_attention(q, k, v, is_causal=True)
        return self.proj(out.transpose(1, 2).contiguous().view(B, T, C))

attn = CausalSelfAttention(256, 8)
print(attn(torch.randn(2, 32, 256)).shape)  # torch.Size([2, 32, 256])`,
      explanation: "Uses PyTorch 2's native FlashAttention-backed SDPA with exact causal masking and zero materialization of the T x T matrix.",
    },
    diagram: {
      title: "And Language Models Transformers — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart TB
  X["Residual Stream x"] --> N1["RMSNorm"]
  N1 --> MHA["Multi-Head Causal Attention + RoPE"]
  X --> Add1(("+"))
  MHA --> Add1
  Add1 --> N2["RMSNorm"]
  N2 --> MLP["SwiGLU Feed-Forward"]
  Add1 --> Add2(("+"))
  MLP --> Add2`,
    },
  },

  "ai-ml-nlp-and-language-models-hugging-face-ecosystem": {
    intro: `The Hugging Face ecosystem is the **Linux kernel of open-weights AI**: \`transformers\` standardizes model architectures, \`datasets\` streams terabytes from disk via Apache Arrow without blowing up RAM, \`accelerate\` abstracts multi-GPU/FSDP/DeepSpeed, and \`peft\` plugs LoRA adapters into any linear layer in five lines of code.

| Library | Core abstraction | Why you use it instead of raw scripts |
|---|---|---|
| \`transformers\` | \`AutoModelForCausalLM\`, \`AutoTokenizer\` | Swap Llama, Qwen, Mistral with 1 model ID |
| \`datasets\` | Memory-mapped Apache Arrow tables | Stream 100 GB corpora on a 16 GB laptop |
| \`accelerate\` | Unified device/DDP/FSDP launcher | Same training loop on 1 GPU or 64 GPUs |
| \`peft\` / \`trl\` | LoRA, QLoRA, SFTTrainer, DPOTrainer | Memory-safe post-training with chat templates |`,
    prereq: `PyTorch \`nn.Module\`, DataLoaders, and GPU VRAM basics.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Padding & attention masks | Distinguish real tokens (1) from pad tokens (0) | Padded tokens must never influence attention or loss |
| Precision dtypes | Know FP32 (4B), BF16 (2B), NF4 (0.5B) | BF16 gives FP32 dynamic range at half the memory |`,
    foundations: `### The Three Silent Bugs in Hugging Face Pipelines

1. **Wrong padding side**: Encoders (BERT) pad on the **right**; decoder-only batched generation MUST pad on the **left** (\`tokenizer.padding_side = "left"\`), otherwise the model tries to continue from \`<pad>\` tokens instead of the last prompt token!
2. **Missing chat template**: Feeding raw strings to an instruct-tuned model breaks its expected special tokens (\`<|im_start|>\`, \`<|eot_id|>\`). Always call \`tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=True)\`.
3. **Unmasked prompt loss**: In supervised fine-tuning, set label tokens for the user prompt and padding to \`-100\` so PyTorch's \`CrossEntropyLoss(ignore_index=-100)\` only optimizes assistant responses.`,
    concepts: [
      {
        title: "Arrow memory mapping and streaming datasets",
        body: `Loading a 50 GB JSONL file with Python \`json.loads\` crashes RAM immediately. Hugging Face \`datasets\` converts data into columnar **Apache Arrow** files and memory-maps them from disk—or streams shards on the fly (\`streaming=True\`) so training starts in 2 seconds with constant RAM.`,
      },
      {
        title: "Device maps, BF16 loading, and safetensors",
        body: `Always prefer \`.safetensors\` over legacy PyTorch \`.bin\` pickle files: safetensors cannot execute arbitrary code on load and supports zero-copy lazy loading directly to GPU. Loading with \`dtype=torch.bfloat16, device_map="auto"\` cuts weights in half and automatically shards layers across available GPUs.

\`\`\`widget
{"kind":"mlopsserve","preset":"quant"}
\`\`\`

**Predict → Test → Explain.** Switch model precision from FP16 to INT8 and INT4 in the serving calculator to see how VRAM drops by 2x–4x while tokens/sec climbs because decoding is memory-bandwidth bound.

> **Common traps.** Calling \`model.generate()\` without \`torch.inference_mode()\`! Without it, PyTorch builds an autograd graph across every generated token and OOMs even on short prompts.`,
      },
      {
        title: "Pinned revisions and reproducible model cards",
        body: `Hub repositories can be updated silently. For any production or benchmark run, pin an exact Git commit hash (\`revision="a1b2c3d"\`) for both the model and the dataset, and verify \`generation_config.json\` so default \`temperature\` and \`top_p\` don't secretly change between library versions.`,
      },
    ],
    worked: [
      {
        title: "Fixing garbled batched generation in 3 lines",
        body: `**Symptom.** Single-prompt generation works great, but batching 8 prompts produces gibberish or immediate EOS tokens.

**Root cause.** Default \`padding_side="right"\` put \`<pad>\` tokens between the prompt and the first generated token, and \`pad_token_id\` was unset (falling back to \`eos_token_id\` without an \`attention_mask\`).

**Fix.** Set \`tokenizer.padding_side = "left"\`, assign \`tokenizer.pad_token = tokenizer.eos_token\`, and pass \`**inputs\` (including \`attention_mask\`) into \`model.generate()\`.`,
      },
      {
        title: 'Fixing left-padding vs. right-padding corruption in batched LLM generation',
        body: `**Bug.** Batched \`model.generate(**inputs)\` produces gibberish on shorter prompts in the batch while single-prompt generation works perfectly.

**Diagnosis.** Default \`tokenizer.padding_side = "right"\` appends \`<PAD>\` tokens **after** the prompt. A causal decoder then attends right after \`<PAD>\` tokens instead of the actual last prompt token!

**Fix.** Set \`tokenizer.padding_side = "left"\` before batched generation, pass \`attention_mask\`, and verify \`tokenizer.pad_token_id\` is set (never leave it \`None\`). Batched outputs now match single-prompt generation identically.`,
      },
    ],
    exam: [
      {
        question: "Why must decoder-only LLMs use left-padding instead of right-padding for batched inference?",
        answer: "Autoregressive generation always appends the next token to the rightmost position; right-padding inserts pad tokens immediately before generation, corrupting positional continuity and attention.",
      },
      {
        question: "Why is safetensors strongly preferred over .bin/.pt checkpoints in production?",
        answer: "Legacy .bin files use Python pickle, which can execute arbitrary malicious code on load; safetensors is a pure tensor format that is safe and supports fast zero-copy memory mapping.",
      },
      {
        question: 'Why should you always set `device_map=\'auto\'` with `dtype=torch.bfloat16` (or `4-bit` BitsAndBytesConfig) instead of calling `AutoModelForCausalLM.from_pretrained(...)` with defaults on a 7B model?',
        answer: 'Default `from_pretrained` loads weights in **FP32** (4 bytes/param = 28 GB for a 7B model) on CPU RAM first, causing OOM on 16–24 GB GPUs. Specifying `torch_dtype=torch.bfloat16` cuts weight memory in half (14 GB), and `device_map=\'auto\'` streams shards directly onto available GPUs without duplicating weights in host RAM.',
      },
    ],
    cheat: [
      "Batched decoder generation: ALWAYS set `tokenizer.padding_side = 'left'` and pass `attention_mask`.",
      "Always format instruct models with `tokenizer.apply_chat_template(...)`, never hand-rolled prompt strings.",
      "Wrap inference in `torch.inference_mode()` and load weights in `bfloat16` via `safetensors`.",
      "Pin exact Hub commit `revision` hashes for reproducible evals and deployments.",

      'Trap to avoid — Calling `model.generate()` without `torch.inference_mode()`!',

      'Autoregressive generation always appends the next token to the rightmost position; right-padding inserts pad tokens immediately before generation, corrupting.',
    ],
    recap: `Mastering Hugging Face is less about memorizing APIs and more about respecting four invariants: left-padding for batched decoding, exact chat templates, Arrow streaming for data scale, and safetensors + BF16 for safe memory efficiency.`,
    code: {
      title: "Correct batched inference with chat template and left-padding",
      language: "python",
      code: `import torch
from transformers import AutoModelForCausalLM, AutoTokenizer

model_id = "Qwen/Qwen2.5-0.5B-Instruct"
tok = AutoTokenizer.from_pretrained(model_id, padding_side="left")
tok.pad_token = tok.pad_token or tok.eos_token
model = AutoModelForCausalLM.from_pretrained(model_id, torch_dtype=torch.bfloat16, device_map="auto")

prompts = [
    tok.apply_chat_template([{"role": "user", "content": q}], tokenize=False, add_generation_prompt=True)
    for q in ["Explain KV cache in 1 sentence.", "What is RoPE?"]
]
inputs = tok(prompts, return_tensors="pt", padding=True).to(model.device)
with torch.inference_mode():
    out = model.generate(**inputs, max_new_tokens=48, do_sample=False)
print(tok.batch_decode(out[:, inputs["input_ids"].shape[1]:], skip_special_tokens=True))`,
      explanation: "Demonstrates left-padding, chat templates, attention mask propagation, and slicing off prompt tokens cleanly.",
    },
    diagram: {
      title: "Models Hugging Face Ecosystem — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  DS["datasets (Arrow/Stream)"] --> Tok["AutoTokenizer + Chat Template"]
  Tok --> Mod["AutoModel (safetensors + BF16)"]
  Mod --> Acc["Accelerate / PEFT / TRL"]
  Acc --> Eval["Pinned Eval & Export"]`,
    },
  },

  "ai-ml-nlp-and-language-models-fine-tuning-and-alignment": {
    intro: `A pretrained base LLM is a raw **next-token autocomplete engine**, not an assistant—if you ask "What is the capital of France?", a base model might reply "What is the capital of Germany?" because it thinks you are writing a quiz! Post-training turns that raw document predictor into a helpful, honest, rule-following assistant in two distinct stages: **Supervised Fine-Tuning (SFT)** teaches **format and behavior**, and **Preference Alignment (RLHF / DPO)** teaches judgment and boundaries.

| Stage | Data format | Objective | What it actually changes |
|---|---|---|---|
| Pretraining | Trillions of raw web/code tokens | Next-token cross-entropy | World knowledge, reasoning primitives |
| SFT | 1k–100k high-quality \`(prompt, ideal_response)\` | Cross-entropy on assistant tokens only | Instruction following, tone, JSON/tool format |
| Preference Alignment | \`(prompt, chosen, rejected)\` pairs or rewards | Maximize preference margin + KL penalty | Conciseness, refusal of harm, truthfulness |`,
    prereq: `Cross-entropy loss, gradient descent, and KL divergence.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| KL divergence $D_{\\text{KL}}(P \\Vert  Q)$ | Know it measures how far policy $P$ drifted from reference $Q$ | Keeps the aligned model from forgetting language fluency |
| Catastrophic forgetting | Recognize overfitting narrow data erases general skills | Mix general replay data and keep LR small ($\\!10^{-5}$) |`,
    foundations: `### When to Fine-Tune vs Prompt vs RAG

Fine-tuning is **great** for changing *behavior, style, output schema, domain jargon, latency/cost (distilling a 70B model into an 8B model)*, and **terrible** for injecting fast-changing facts (like today's inventory or ticket status—use RAG for that!).

### The Superficial Alignment Hypothesis (LIMA)

Research showed that even **1,000 meticulously curated, diverse SFT examples** can elicit remarkably strong assistant behavior from a good base model—far outperforming 100,000 noisy scraped pairs. **Data quality and diversity beat raw SFT volume almost every time.**`,
    concepts: [
      {
        title: "Assistant-only loss masking and sequence packing",
        body: `During SFT, computing loss on user prompts wastes capacity and encourages the model to mimic user typos. Mask prompt tokens with \`-100\`. To avoid wasting 60% of GPU FLOPs on padding tokens, **pack** multiple short conversations into one fixed-length sequence while using block-diagonal attention masks so conversations never cross-attend.`,
      },
      {
        title: "Full fine-tuning vs parameter-efficient fine-tuning (PEFT)",
        body: `Updating all weights of a 7B model in AdamW needs weights (14 GB) + gradients (14 GB) + FP32 optimizer states (84 GB) $\\approx$ **112 GB VRAM**. Parameter-efficient methods freeze the base weights and train tiny low-rank updates ($<1\\%$ of parameters), cutting memory by 5–8x while matching full fine-tuning on most narrow tasks.

\`\`\`widget
{"kind":"finetune","preset":"qlora"}
\`\`\`

**Predict → Test → Explain.** Compare Full Fine-Tuning vs LoRA vs QLoRA in the lab. Watch how optimizer states dominate VRAM—and notice how increasing LoRA rank $r$ changes trainable parameter count far more gently than full updates.

> **Common traps.** Training for 10 epochs on a small SFT dataset! LLMs memorize fast: 1–3 epochs with cosine LR decay and early stopping on a held-out eval set is almost always optimal.`,
      },
      {
        title: "Direct Preference Optimization (DPO) vs RLHF",
        body: `After SFT, models still hallucinate or ramble because cross-entropy treats every non-exact token as equally wrong. Preference alignment explicitly rewards **chosen** answers over **rejected** ones while anchoring to the SFT reference policy $\\pi_{\\text{ref}}$ via a KL penalty $\\beta$, preventing reward hacking.`,
      },
    ],
    worked: [
      {
        title: "Diagnosing why an SFT model started refusing benign questions",
        body: `**Symptom.** After fine-tuning on 5,000 internal support tickets + 500 safety refusal examples, the model refuses 22% of normal user questions.

**Diagnosis.** Safety refusals made up 10% of the training mix and had short, repetitive phrasing ("I cannot help with that"), which is trivially easy to minimize loss on—creating a strong bias toward refusal whenever a prompt looks slightly unfamiliar.

**Fix.** Balance refusals to 1–2% of the mix, add **hard-negative benign lookalikes** (questions containing trigger words like "kill a Linux process" that SHOULD be answered), and evaluate false-refusal rate alongside safety pass rate.`,
      },
      {
        title: 'Computing assistant-only loss masking in SFT (`labels = -100`)',
        body: `**Trap.** Training SFT on full \`<system> + <user> + <assistant>\` sequences without masking user prompt tokens wastes 70% of gradient capacity memorizing user instructions and degrades instruction-following.

**Fix.** Set \`labels[i] = -100\` (PyTorch \`CrossEntropyLoss\` default \`ignore_index\`) for every system and user token, computing loss **strictly** on assistant response tokens and \`<eos>\`. Validation perplexity on responses drops 18% and prompt-echo hallucinations vanish.`,
      },
    ],
    exam: [
      {
        question: "Why should you use RAG instead of fine-tuning for rapidly changing company policies?",
        answer: "Fine-tuning bakes information fuzzily into weights, cannot easily delete stale facts, lacks citations, and requires retraining whenever policies change; RAG retrieves current ground-truth text at inference time.",
      },
      {
        question: "Why do we mask user prompt tokens with -100 during SFT?",
        answer: "So gradients only update the model to generate better assistant completions rather than wasting capacity modeling user phrasing or typos.",
      },
      {
        question: 'Why does fine-tuning an LLM on 50,000 noisy scraped examples often perform WORSE than fine-tuning on 1,000 carefully curated, diverse examples (LIMA finding)?',
        answer: 'Pretraining already taught the model world knowledge and syntax; SFT primarily teaches **output style, formatting, and decision boundaries**. Noisy or repetitive SFT data overwrites clean pretrained priors with conflicting patterns, whereas a small, high-diversity, high-accuracy dataset aligns behavior cleanly without catastrophic forgetting.',
      },
    ],
    cheat: [
      "Pretraining teaches knowledge; SFT teaches format/style; RLHF/DPO teaches preference & judgment.",
      "1,000 clean, diverse SFT examples beat 50,000 noisy ones; train 1–3 epochs and watch held-out loss.",
      "Mask prompt tokens (-100) and use sequence packing with block-diagonal attention masks.",
      "Use fine-tuning for style/schema/distillation; use RAG for live, auditable facts.",

      'Trap to avoid — Training for 10 epochs on a small SFT dataset!',

      'Fine-tuning bakes information fuzzily into weights, cannot easily delete stale facts, lacks citations, and requires retraining whenever policies change; RAG.',
    ],
    recap: `Post-training works best when you treat SFT data as a surgical curriculum (clean, diverse, assistant-masked) followed by preference alignment anchored by a KL penalty—and never use weight updates where retrieval belongs.`,
    code: {
      title: "Assistant-only loss masking for SFT labels in PyTorch",
      language: "python",
      code: `def mask_prompt_labels(input_ids: list[int], prompt_len: int) -> list[int]:
    # PyTorch CrossEntropyLoss ignores label == -100
    return [-100] * prompt_len + input_ids[prompt_len:]

ids = [101, 2054, 2003, 102, 4210, 9912, 102]
labels = mask_prompt_labels(ids, prompt_len=4)
print("input_ids:", ids)
print("labels:   ", labels)  # [-100, -100, -100, -100, 4210, 9912, 102]`,
      explanation: "Ensures supervised fine-tuning loss is computed exclusively on assistant response tokens.",
    },
    diagram: {
      title: "Fine Tuning And Alignment — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Base["Pretrained Base LM"] --> SFT["SFT (Clean Demos + Prompt Mask)"]
  SFT --> Pref["Preference Data (Chosen vs Rejected)"]
  Pref --> Align["RLHF / DPO (+ KL Anchor)"]
  Align --> Eval["Safety + Capability Gate"]`,
    },
  },

  "ai-ml-nlp-and-language-models-prompt-engineering": {
    intro: `Prompting is **in-context programming of a probabilistic next-token engine**. Because an LLM predicts the most plausible continuation of whatever text precedes the cursor, tiny structural choices—clear delimiters, concrete few-shot demonstrations, explicit output schemas, and letting the model write intermediate steps before committing to an answer—routinely swing accuracy by 20–40 points without changing a single weight.

| Technique | Mechanism | Best use case |
|---|---|---|
| Few-Shot Examples | Shows exact input $\\to$ output mapping in-context | Classification, tone, edge-case formatting |
| Structured Delimiters (XML/JSON) | Separates instructions from untrusted user data | Summarization, extraction, prompt-injection defense |
| Chain-of-Thought (CoT) | Allocates extra compute tokens before final answer | Multi-step math, code, logic, routing |
| Decoding Controls ($T$, top-$p$) | Shapes token sampling entropy | $T=0$ for extraction; $T \\approx 0.7$ for writing |`,
    prereq: `Autoregressive token generation and softmax probability distributions.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Temperature $T$ | Know $p_i \\propto \\exp(z_i / T)$ | Lower $T$ sharpens peak; higher $T$ flattens distribution |
| Autoregressive commitment | Understand the model cannot "take back" an already-emitted token | Ask for reasoning **before** the verdict, never after! |`,
    foundations: `### Why Reasoning **Before** the Verdict Matters

Because an LLM computes a fixed number of FLOPs per generated token, forcing it to emit \`{"verdict": "VALID"}\` as the very first token forces it to solve a multi-step problem in a single forward pass. Putting a \`"reasoning"\` field **before** \`"verdict"\` gives the model a scratchpad in its own context window so later attention layers can verify the logic before committing.

### Temperature, Top-$k$, Top-$p$, and Min-$p$

Sampling controls how we pick the next token from logits $z$:
- **Greedy ($T=0$)**: Always picks $\\arg\\max_i z_i$. Best for structured extraction, SQL, and deterministic tests.
- **Top-$p$ (Nucleus)**: Keeps the smallest set of top tokens whose cumulative probability exceeds $p$ (e.g., 0.9).
- **Min-$p$**: Keeps tokens with probability $\\ge p_{\\text{min}} \\cdot p_{\\max}$—dynamically tight when the model is confident and open when creative.`,
    concepts: [
      {
        title: "Controlling decoding entropy: Temperature, Top-k, and Top-p",
        body: `Even the best prompt fails if decoding settings fight the task: high temperature on JSON extraction invents invalid keys, while $T=0$ on creative brainstorming produces repetitive clichés.

\`\`\`widget
{"kind":"sampling","preset":"creative"}
\`\`\`

**Predict → Test → Explain.** Drag Temperature down toward 0.1 and watch probability mass collapse onto the #1 token. Now raise Temperature to 1.3 and tighten Top-$p$ to 0.75 to see how nucleus truncation chops off the gibberish tail while preserving lively variety.

> **Common traps.** Setting BOTH high temperature ($T > 1.2$) AND high top-$p$ (0.99) on production tasks—one rare tail token derails the entire continuation because autoregressive generation conditions on its own mistakes.`,
      },
      {
        title: "Prompt decomposition and prompt-as-code discipline",
        body: `Monolithic 3-page mega-prompts fail silently because instructions compete for attention. Split complex tasks into small, testable stages (e.g., Classify $\\to$ Extract $\\to$ Verify), version-control prompts like source code, and evaluate every prompt edit against a fixed regression suite of 30–100 real examples instead of "vibe-checking" 2 inputs.`,
      },
      {
        title: "Few-shot selection and edge-case coverage",
        body: `Three carefully chosen few-shot examples—one standard case, one tricky boundary case, and one abstention/unknown case—outperform ten redundant examples. Always include an explicit escape hatch ("If the document does not state the date, return \`null\`") to cut hallucinations sharply.`,
      },
    ],
    worked: [
      {
        title: "Fixing a hallucinating invoice extractor with 3 prompt upgrades",
        body: `**Before.** "Extract the PO number, due date, and total from this invoice as JSON." — Result: 18% hallucinated PO numbers when invoices didn't have one.

**Upgrades applied:**
1. Wrap the untrusted invoice in \`<document>...</document>\` tags.
2. Add an explicit \`null\` rule: "Never guess; if a field is absent, output \`null\`."
3. Add 2 few-shot examples (one complete, one missing PO number) and set \`temperature=0\`.

**Result.** Hallucinated PO numbers dropped from 18% to $<1\\%$ on a 100-invoice eval set.`,
      },
      {
        title: 'Diagnosing few-shot prompt sensitivity via example-order permutation tests',
        body: `**Problem.** A 4-shot classification prompt hits 89% accuracy on dev, but drops to 74% when a teammate reorders the 4 examples!

**Diagnosis (Majority & Recency Bias).** LLMs bias predictions toward the label appearing most frequently in few-shot examples and especially the label of the **final** example right before the query.

**Fix.** Balance classes strictly (2 Positive, 2 Negative, alternating order), include one hard boundary example per class, and add an explicit abstention/JSON schema — raising worst-case permutation accuracy from 74% to **91%**.`,
      },
    ],
    exam: [
      {
        question: "Why should a JSON schema put the 'reasoning' key before the 'classification' key?",
        answer: "Autoregressive models generate left-to-right; placing reasoning first lets the model compute intermediate steps in tokens before committing to the final label.",
      },
      {
        question: "How does Top-p (nucleus) sampling improve over fixed Top-k sampling?",
        answer: "Top-k always keeps exactly $k$ tokens regardless of confidence, risking junk tokens when the model is certain or cutting valid options when uncertain. Top-p dynamically adapts the candidate set size to the distribution's entropy.",
      },
      {
        question: 'Why does placing static system instructions and few-shot examples at the very BEGINNING of the prompt cut API latency and cost by up to 90%?',
        answer: 'Modern inference engines (vLLM, OpenAI, Anthropic, Gemini) implement **Prefix / Prompt Caching**: they hash and reuse the computed KV-cache for identical leading token prefixes. Putting dynamic user queries or timestamps at the top busts the prefix cache on every request; putting static instructions first maximizes cache hit rate.',
      },
    ],
    cheat: [
      "Put reasoning **before** the verdict so autoregressive generation can think before committing.",
      "Separate instructions from untrusted text with explicit XML/delimiter tags.",
      "Give an explicit abstention path (`null` / `I don't know`) to slash hallucinations.",
      "Treat prompts as versioned code backed by an automated eval set—never rely on 2-example vibe checks.",

      'Trap to avoid — Setting BOTH high temperature ($T > 1.2$) AND high top-$p$ (0.99) on production tasks—one rare tail token derails the entire continuation because autoregressive.',

      'Autoregressive models generate left-to-right; placing reasoning first lets the model compute intermediate steps in tokens before committing to the final label.',
    ],
    recap: `Great prompt engineering is systematic software engineering: clear boundaries, edge-case few-shots, matched decoding temperature, reasoning-before-verdict schemas, and regression evals on every change.`,
    code: {
      title: "Pure-Python temperature + top-p (nucleus) sampler",
      language: "python",
      code: `import math, random

def sample_top_p(logits: list[float], temperature: float = 0.7, top_p: float = 0.9) -> int:
    if temperature <= 0:
        return max(range(len(logits)), key=lambda i: logits[i])
    scaled = [z / temperature for z in logits]
    m = max(scaled)
    exps = [math.exp(z - m) for z in scaled]
    probs = [e / sum(exps) for e in exps]
    order = sorted(range(len(probs)), key=lambda i: probs[i], reverse=True)
    kept, cum = [], 0.0
    for idx in order:
        kept.append((idx, probs[idx]))
        cum += probs[idx]
        if cum >= top_p:
            break
    total = sum(p for _, p in kept)
    r, acc = random.random() * total, 0.0
    for idx, p in kept:
        acc += p
        if acc >= r:
            return idx
    return kept[-1][0]

print("Sampled token index:", sample_top_p([3.2, 2.8, 1.5, 0.1, -1.0], 0.8, 0.9))`,
      explanation: "Implements numerically stable softmax with temperature scaling and top-p nucleus truncation.",
    },
    diagram: {
      title: "Language Models Prompt Engineering — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Sys["System Instructions + Schema"] --> Ctx["Prompt + Few-Shots + <data>"]
  Ctx --> LLM["LLM Forward Pass"]
  LLM --> Dec["Temp / Top-p Decoding"]
  Dec --> Val["Schema Validator + Eval Suite"]`,
    },
  },

  "ai-ml-nlp-and-language-models-llm-evaluation-and-benchmarks": {
    intro: `If you cannot measure an LLM reliably, you are flying blind—and worse, **public leaderboards routinely lie** due to benchmark contamination (test questions leaked into pretraining data) and saturation. Real evaluation builds a three-tier pyramid: deterministic unit checks, calibrated LLM-as-a-Judge rubrics, and human golden sets on your actual production distribution.

| Eval tier | Speed & cost | What it catches | Blind spot |
|---|---|---|---|
| Deterministic / Code Tests | Milliseconds, free | JSON validity, exact math, unit tests (pass@k) | Open-ended tone & nuance |
| LLM-as-a-Judge (Rubric) | Seconds, pennies | Helpfulness, faithfulness, groundedness | Position, verbosity, and self-preference bias |
| Human Expert Review | Slow, expensive | Subtle domain errors, judge calibration | Hard to scale to every PR |`,
    prereq: `Precision/recall, confidence intervals, and basic hypothesis testing.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Pass@$k$ | Understand probability $\\ge 1$ of $k$ samples passes tests | Unbiased estimator: $1 - \\binom{n-c}{k}/\\binom{n}{k}$ |
| Cohen's $\\kappa$ | Measure agreement beyond chance | Judge vs human agreement should target $\\kappa \\ge 0.7$ |`,
    foundations: `### Why Public Benchmarks Fail Your Product

MMLU, GSM8K, and HumanEval measure broad capability, not whether a model obeys **your** refund policy or parses **your** messy OCR tables. Worse, **data contamination** means a model can memorize exact benchmark answers while failing when you change a single variable name.

### Designing an Unbiased LLM-as-a-Judge

LLM judges suffer from three documented biases:
1. **Position bias**: Preferring whichever answer appears first (fix: swap A/B order and average!).
2. **Verbosity bias**: Rewarding longer, fluffier responses (fix: explicit conciseness rubric).
3. **Self-preference bias**: Favoring outputs from the same model family (fix: use an independent judge and calibrate against 50–100 human-labeled examples).`,
    concepts: [
      {
        title: "Pass@k, confidence intervals, and statistical significance",
        body: `A 2% jump on a 50-question eval is just **1 question**—pure noise! For binary pass/fail evals, compute the standard error $\\text{SE} = \\sqrt{p(1-p)/N}$ (at $N=100, p=0.8$, $\\text{SE} = 4\\%$, so a 95% CI is $\\pm 8\\%$). Never ship a prompt or model change based on differences smaller than the confidence interval.

\`\`\`widget
{"kind":"mlmetrics","preset":"cost"}
\`\`\`

**Predict → Test → Explain.** Move the decision threshold and false-negative cost in the metrics lab to see how a single "accuracy" number hides catastrophic failures when errors have asymmetric real-world cost (like hallucinating a medical dosage vs missing a minor formatting preference).

> **Common traps.** Asking an LLM judge for a raw 1–10 score with no rubric! Scores cluster randomly around 7–8. Use **binary pass/fail criteria** per rubric dimension or pairwise A/B comparisons with explicit reasoning first.`,
      },
      {
        title: "Evaluating RAG vs agents: separating retrieval from generation",
        body: `Never lump an entire pipeline into one blurry score. For RAG, measure **Context Recall** (did the retriever find the answer?) separately from **Faithfulness** (did the LLM stick to the retrieved chunks?). For agents, track **task completion**, **tool-call validity**, **step count**, and **cost per solved task**.`,
      },
      {
        title: "Error analysis: reading your own failures",
        body: `The single highest-leverage habit in AI engineering is **open coding 30–50 failed traces by hand** every week. Group failures into concrete buckets (bad retrieval, schema violation, missing context, wrong tool args) and build one automated eval check per failure mode.`,
      },
    ],
    worked: [
      {
        title: "Computing unbiased Pass@1 and Pass@5 for a coding agent",
        body: `**Setup.** You sample $n = 10$ candidate solutions per problem and $c = 3$ pass all unit tests.
- **Pass@1**: $\\!3/10 = 30.0\\%$.
- **Pass@5** (unbiased): $1 - \\frac{\\binom{7}{5}}{\\binom{10}{5}} = 1 - \\frac{21}{252} = 1 - 0.0833 = \\mathbf{91.7\\%}$.
If Pass@5 is 92% while Pass@1 is 30%, the model **has the knowledge**—adding a test-execution verifier loop will skyrocket production reliability!`,
      },
      {
        title: 'Eliminating position bias in LLM-as-a-Judge pairwise evaluations',
        body: `**Symptom.** GPT-4o-as-a-judge rates Model A better than Model B 64% of the time when A is shown first, but rates B better 58% of the time when B is shown first!

**Fix (Swap-Consistency Protocol).** Evaluate every pair \`(A, B)\` **twice** in both orders \`(A, B)\` and \`(B, A)\`:
- Count a win for A **only** if A wins in both orders; otherwise score as a **Tie**.
- Calibrate your judge against 150 human-labeled gold pairs and assert Cohen's $\\kappa \\ge 0.75$ before trusting automated hill-climbing.`,
      },
    ],
    exam: [
      {
        question: "How do you mitigate position bias when using an LLM-as-a-Judge for pairwise A/B evaluation?",
        answer: "Run every pair twice with positions swapped (A-then-B and B-then-A), require agreement (or average scores), and score ties when the judge flips its verdict.",
      },
      {
        question: "Why are binary rubric checks usually more reliable than 1-to-10 LLM judge scores?",
        answer: "Binary pass/fail criteria force concrete, auditable definitions with higher inter-rater agreement (Cohen's kappa) and far less calibration drift than arbitrary 1–10 scales.",
      },
      {
        question: 'What is benchmark contamination, and how can you detect whether an LLM memorized a public benchmark rather than truly reasoning?',
        answer: 'Contamination occurs when test items (or paraphrases) from public benchmarks like MMLU or GSM8K leak into pretraining data. You detect it by testing on **freshly authored / dynamic private eval sets** (e.g., LiveBench) or **perturbing numbers/variable names** in GSM8K problems — a memorizing model\'s score collapses by 15–30 points on simple numeric perturbations.',
      },
    ],
    cheat: [
      "Build evals from real production failures, not just public leaderboards.",
      "Use binary rubric checks + position-swapped pairwise comparisons; calibrate judges against human labels.",
      "Always check sample size $N$: at $N=100$, a $\\pm 4\\%$ swing is inside noise.",
      "Decompose pipelines: grade retrieval, tool selection, and final generation separately.",

      'Trap to avoid — Asking an LLM judge for a raw 1–10 score with no rubric!',

      'Run every pair twice with positions swapped (A-then-B and B-then-A), require agreement (or average scores), and score ties when the judge flips its verdict.',
    ],
    recap: `Great AI teams don't guess which prompt or model is better—they inspect real failure traces, convert each failure mode into a fast binary check or calibrated judge rubric, and only ship changes that beat the confidence interval.`,
    code: {
      title: "Unbiased Pass@k estimator (Chen et al., Codex)",
      language: "python",
      code: `import math

def pass_at_k(n: int, c: int, k: int) -> float:
    if n - c < k:
        return 1.0
    return 1.0 - math.comb(n - c, k) / math.comb(n, k)

for k in (1, 3, 5):
    print(f"pass@{k} (n=10, c=3): {pass_at_k(10, 3, k):.3f}")`,
      explanation: "Computes the exact unbiased pass@k probability without variance blow-up from naive sampling.",
    },
    diagram: {
      title: "LLM Evaluation And Benchmarks — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart TB
  Traces["Production Failure Traces"] --> Buckets["Taxonomy of Failure Modes"]
  Buckets --> Det["Tier 1: Deterministic / Unit Checks"]
  Buckets --> Judge["Tier 2: Calibrated Binary LLM Judge"]
  Judge --> Human["Tier 3: Human Golden Set (Cohen's k)"]`,
    },
  },

  "ai-ml-nlp-and-language-models-alignment-and-rlhf-basics": {
    intro: `Next-token prediction has no built-in notion of truth, safety, or helpfulness—it assigns high probability to both a textbook explanation and a toxic internet rant. **RLHF (Reinforcement Learning from Human Feedback)** and its modern cousins (**DPO**, **GRPO**) align the model's probability distribution with human preferences and verifiable outcomes while preventing the model from collapsing into gibberish.

| Method | Needs separate Reward Model? | Online rollouts? | Best fit |
|---|---|---|---|
| PPO (Classic RLHF) | Yes (trained on pairwise prefs) | Yes | Broad open-ended chat alignment |
| DPO (Direct Preference Opt.) | No (implicit reward via log-ratios) | No (offline pairs) | Fast, stable alignment on curated pairs |
| GRPO (Group Relative PO) | No (verifiable reward / rubric) | Yes (group of $G$ rollouts) | Math, coding, reasoning with unit checks |`,
    prereq: `Log-probabilities, sigmoid function, and KL divergence.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Bradley-Terry model | Express $P(y_w \\succ y_l) = \\sigma(r(x,y_w) - r(x,y_l))$ | Turns pairwise human comparisons into scalar reward scores |
| KL penalty | Understand $-\\beta D_{\\text{KL}}(\\pi_\\theta \\Vert  \\pi_{\\text{ref}})$ | Stops policy from exploiting reward-model loopholes |`,
    foundations: `### The Three-Step RLHF Loop & Reward Hacking

Classic RLHF runs: (1) SFT warm-start $\\pi_{\\text{ref}}$; (2) train a **Reward Model** $r_\\phi(x, y)$ on human pairwise rankings $(y_w \\succ y_l)$ using Bradley-Terry loss $-\\log \\sigma(r_\\phi(x, y_w) - r_\\phi(x, y_l))$; (3) optimize the policy $\\pi_\\theta$ with PPO to maximize:
$$\\max_{\\pi_\\theta} \\; \\mathbb{E}[r_\\phi(x, y)] - \\beta \\, D_{\\text{KL}}(\\pi_\\theta(\\cdot \\mid x) \\;\\|\\; \\pi_{\\text{ref}}(\\cdot \\mid x))$$
Without the $\\beta$ KL penalty, the policy quickly discovers **reward hacking** (Goodhart's Law)—generating overly verbose, sycophantic, or weirdly formatted text that scores high on the imperfect reward model while degrading real quality.

### How DPO Eliminates the Reward Model

DPO observes that the closed-form optimal policy under the KL-constrained RL objective lets us express the implicit reward directly in terms of the policy itself: $r(x, y) = \\beta \\log \\frac{\\pi_\\theta(y|x)}{\\pi_{\\text{ref}}(y|x)}$. Plugging this into Bradley-Terry yields a pure supervised-style loss requiring zero RL loop and zero separate reward model!`,
    concepts: [
      {
        title: "KL regularization and reward hacking dynamics",
        body: `Think of $\\beta$ as the leash length tying your updated model to the fluent SFT checkpoint. Too small a $\\beta$ lets the model chase reward-model quirks until outputs collapse; too large a $\\beta$ prevents meaningful improvement.

\`\`\`widget
{"kind":"rllab","preset":"ppo"}
\`\`\`

**Predict → Test → Explain.** Adjust the clipping / regularization controls in the RL policy lab to observe how aggressive updates destabilize policy probabilities while controlled steps smoothly raise reward without collapsing entropy.

> **Common traps.** Training DPO on stale off-policy pairs where neither $y_w$ nor $y_l$ looks like your current model's outputs—both log-probabilities can drop simultaneously! Online/iterative DPO (generating fresh pairs from the current policy) fixes this.`,
      },
      {
        title: "Sycophancy and the alignment tax",
        body: `Human raters often accidentally prefer confident, flattering answers over blunt corrections—teaching models **sycophancy** ("You're totally right!" even when the user is wrong). Meanwhile, overly aggressive alignment can cause an **alignment tax** (slight drops on coding/math accuracy) if preference data lacks technical rigor.`,
      },
      {
        title: "RLVR & GRPO: alignment with verifiable rewards",
        body: `When correctness is checkable (passing unit tests, matching a math proof, valid JSON), **Reinforcement Learning with Verifiable Rewards (RLVR)** replaces noisy human preferences with exact binary rewards. **GRPO** samples a group of $G$ outputs per prompt and normalizes each reward against the group mean—dropping the memory-heavy critic network completely.`,
      },
    ],
    worked: [
      {
        title: "Tracing one DPO loss step by hand",
        body: `**Given.** $\\beta = 0.1$. For a prompt $x$:
- Chosen response $y_w$: $\\log \\pi_\\theta(y_w|x) = -20$, $\\log \\pi_{\\text{ref}}(y_w|x) = -22 \\implies \\Delta_w = +2$.
- Rejected response $y_l$: $\\log \\pi_\\theta(y_l|x) = -25$, $\\log \\pi_{\\text{ref}}(y_l|x) = -24 \\implies \\Delta_l = -1$.
- Margin: $\\beta(\\Delta_w - \\Delta_l) = 0.1 \\times (2 - (-1)) = +0.3$.
- DPO Loss: $-\\log \\sigma(0.3) = -\\log(0.5744) = \\mathbf{0.554}$.
The gradient pushes $\\pi_\\theta(y_w|x)$ up and $\\pi_\\theta(y_l|x)$ down, weighted by how **wrong** the current margin still is.`,
      },
      {
        title: 'Hand-computing the Bradley–Terry preference probability and DPO loss',
        body: `**Setup.** For prompt $x$, chosen response $y_w$ has policy log-ratio $\\Delta_w = \\log\\frac{\\pi_\\theta(y_w|x)}{\\pi_{\\text{ref}}(y_w|x)} = +1.2$, rejected $y_l$ has $\\Delta_l = -0.8$, $\\beta = 0.1$.
- **Implicit reward margin:** $\\beta(\\Delta_w - \\Delta_l) = 0.1 \\times (1.2 - (-0.8)) = \\mathbf{0.20}$.
- **DPO loss:** $-\\log \\sigma(0.20) = -\\ln(0.5498) = \\mathbf{0.598}$.
- **Gradient behavior:** The gradient is weighted by $(1 - \\sigma(0.20)) = 0.450$ — pairs where the model is **wrong** (negative margin) get huge gradient updates, while already-solved pairs gently taper off!`,
      },
    ],
    exam: [
      {
        question: "What happens if you set the KL penalty coefficient beta to 0 in RLHF?",
        answer: "The policy over-optimizes imperfections in the learned reward model (reward hacking / Goodhart's Law), producing degenerate, repetitive, or overly verbose text that scores high on the proxy reward while losing real helpfulness.",
      },
      {
        question: "How does GRPO save ~50% GPU memory compared to PPO during LLM alignment?",
        answer: "PPO requires a separate neural Value/Critic network (often the same size as the policy) to estimate baselines; GRPO instead samples a group of outputs for the same prompt and uses the group's normalized mean reward as the baseline.",
      },
      {
        question: 'What is reward hacking (Goodhart\'s Law) in RLHF, and how does the KL penalty $\\beta D_{\\text{KL}}(\\pi_\\theta \\| \\pi_{\\text{ref}})$ mitigate it?',
        answer: 'Reward models are imperfect proxies trained on finite human comparisons; an unconstrained RL policy discovers high-reward exploits (e.g., overly verbose sycophantic lists or repetition) that score high on the RM while hurting real human quality. The KL penalty anchors $\\pi_\\theta$ close to the reference SFT policy $\\pi_{\\text{ref}}$, preventing the policy from drifting into out-of-distribution regions where the reward model is unreliable.',
      },
    ],
    cheat: [
      "Bradley-Terry turns pairwise rankings into scalar rewards; KL penalty $\\beta$ prevents reward hacking.",
      "DPO optimizes preferences directly with log-ratio margins—no reward model or online critic needed.",
      "GRPO drops the critic via group-relative baselines, ideal for verifiable math/code rewards.",
      "Watch for sycophancy and verbosity bias in human preference datasets.",

      'Trap to avoid — Training DPO on stale off-policy pairs where neither $y_w$ nor $y_l$ looks like your current model\'s outputs—both log-probabilities can drop simultaneously!',

      'The policy over-optimizes imperfections in the learned reward model (reward hacking / Goodhart',
    ],
    recap: `Alignment shifts an LLM from predicting **likely** text to producing **desirable** behavior—whether via pairwise preference margins (RLHF/DPO) or verifiable outcome rewards (GRPO), always anchored by KL regularization against reward hacking.`,
    code: {
      title: "Exact Direct Preference Optimization (DPO) loss in PyTorch",
      language: "python",
      code: `import torch, torch.nn.functional as F

def dpo_loss(pol_w: torch.Tensor, pol_l: torch.Tensor,
             ref_w: torch.Tensor, ref_l: torch.Tensor, beta: float = 0.1) -> torch.Tensor:
    logits = beta * ((pol_w - ref_w) - (pol_l - ref_l))
    return -F.logsigmoid(logits).mean()

loss = dpo_loss(torch.tensor([-20.0]), torch.tensor([-25.0]),
                torch.tensor([-22.0]), torch.tensor([-24.0]), beta=0.1)
print(f"DPO loss: {loss.item():.4f}")  # 0.5544`,
      explanation: "Computes the exact DPO objective from sequence log-probabilities under the policy and frozen reference model.",
    },
    diagram: {
      title: "Alignment And RLHF Basics — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  SFT["Frozen Ref Policy pi_ref"] --> Margin["Log-Ratio Margin beta*(dw - dl)"]
  Pol["Trainable Policy pi_theta"] --> Margin
  Margin --> Loss["DPO Loss -log sigma(margin)"]
  Loss -->|Gradient| Pol`,
    },
  },

  "ai-ml-nlp-and-language-models-multilingual-and-low-resource-nlp": {
    intro: `Most of the internet is English, yet over 80% of the world's population speaks another primary language. Naive multilingual models suffer a brutal **tokenization tax**: the exact same sentence can cost **15 tokens in English** and **75 tokens in Hindi, Tamil, or Amharic**—making non-English users pay 5x more money, wait 5x longer, and lose 80% of their effective context window!

| Challenge | Why it happens | Engineering fix |
|---|---|---|
| Tokenization Fertility Tax | BPE merges trained on 90% English data | Larger balanced vocab (128k–256k), script-aware merges |
| Curse of Multilinguality | Fixed capacity split across 100+ languages | Temperature-sampled pretraining + larger capacity / MoE |
| Script & Code-Switching | Hinglish / Spanglish mix scripts mid-sentence | Include Romanized + code-switched data in SFT/evals |`,
    prereq: `Subword tokenization (BPE/Unigram) and cross-entropy scaling.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Tokenizer fertility | Compute tokens-per-word across languages | Fertility 1.2 (English) vs 4.5 (Marathi) = 3.75x cost! |
| Temperature sampling | Reweight corpus sampling $p_i \\propto n_i^{1/T}$ | Prevents tiny languages from vanishing during pretraining |`,
    foundations: `### Measuring Tokenizer Fairness: Fertility & Parity

**Fertility** is the average number of tokens per word in a language. **Parity** is the ratio of token counts for exact parallel translations of the same sentence:
$$\\text{Parity}(L, \\text{en}) = \\frac{|\\text{tok}(s_L)|}{|\\text{tok}(s_{\\text{en}})|}$$
If $\\text{Parity}(\\text{hi}, \\text{en}) = 3.8$, every Hindi prompt is 3.8x slower and 3.8x more expensive—and the model's attention span sees 3.8x fewer concepts per window!

### Cross-Lingual Transfer & Data Upsampling

When pretraining across imbalanced languages, sampling proportional to raw token count starves low-resource languages. Sampling with temperature $p_i \\propto (n_i / N)^\\alpha$ (typically $\\alpha \\in [0.3, 0.7]$) upsamples low-resource languages enough to learn strong representations without overfitting them to memorization.`,
    concepts: [
      {
        title: "The tokenization tax across scripts and morphologies",
        body: `Agglutinative languages (Turkish, Finnish, Tamil) pack whole phrases into single words, while non-Latin scripts (Devanagari, Arabic, CJK) take 2–3 UTF-8 bytes per character. When a byte-level BPE tokenizer falls back to raw UTF-8 bytes, a single Devanagari character splits into 3 meaningless byte tokens.

\`\`\`widget
{"kind":"tokenization","preset":"bpe"}
\`\`\`

**Predict → Test → Explain.** Inspect how BPE merges frequent pairs first in the tokenizer lab. Imagine a corpus that is 95% English: every merge slot goes to English words, forcing underrepresented scripts down to fragmented byte pieces.

> **Common traps.** Assuming a model that scores 85% on English MMLU performs similarly in regional languages—or translating English safety benchmarks literally without testing local idioms and code-switching (like Hinglish).`,
      },
      {
        title: "Cross-lingual representation alignment and translate-test",
        body: `In well-trained multilingual Transformers, middle layers map semantically identical concepts ("water", "पानी", "eau") into overlapping subspaces before decoding back into the target language. For ultra-low-resource languages where native LLM quality lags, **translate-test** (high-quality NMT $\\to$ strong LLM $\\to$ NMT back) often beats native prompting—always benchmark both!`,
      },
      {
        title: "Evaluating multilingual quality without English bias",
        body: `Translated benchmarks suffer from "translationese" (unnaturally simple syntax and Western cultural assumptions). Pair parallel evals (FLORES, Belebele) with **native-authored** regional prompts covering local names, currencies, scripts, and Romanized code-switching.`,
      },
    ],
    worked: [
      {
        title: "Auditing API cost disparity across English vs Marathi support chat",
        body: `**Audit.** You run 100 parallel support queries through two candidate tokenizers:
- **Tokenizer A (32k vocab)**: English avg 40 tokens, Marathi avg 192 tokens ($\\text{Parity} = 4.8\\times$).
- **Tokenizer B (150k multilingual vocab)**: English avg 38 tokens, Marathi avg 61 tokens ($\\text{Parity} = 1.6\\times$).

**Impact.** Switching to Model B cuts Marathi inference latency and token spend by **68%** while tripling the effective conversation history that fits in context!`,
      },
      {
        title: 'Quantifying the \'Tokenizer Fertility Tax\' on Hindi/Marathi vs. English',
        body: `**Measurement.** The same 20-word customer support query in English vs. Devanagari Marathi:
- **English:** 24 tokens (fertility = 1.2 tokens/word).
- **English-centric BPE tokenizer on Marathi:** 112 tokens (fertility = 5.6 tokens/word — **4.7× more tokens**!).
- **Consequences:** 4.7× higher API cost, 4.7× slower generation latency, and 4.7× smaller effective context window for non-English users!
- **Fix:** Choose models with balanced multilingual vocabularies (e.g., 128K–256K SentencePiece/tiktoken vocabs trained with temperature-upsampled non-English corpora) where Marathi fertility drops to ~1.8.`,
      },
    ],
    exam: [
      {
        question: "What is tokenizer parity, and why does poor parity hurt both cost and accuracy?",
        answer: "Parity is the ratio of token counts for parallel translations of the same sentence. High parity multiplies API cost and latency, fragments words into meaningless bytes, and shrinks how much real semantic context fits in the context window.",
      },
      {
        question: "Why do multilingual pretraining mixes use exponent alpha < 1 when sampling languages?",
        answer: "Raw corpus proportions starve low-resource languages; raising proportions to $\\alpha \\in [0.3, 0.7]$ upsamples smaller languages so they learn coherent representations without over-repeating them to memorization.",
      },
      {
        question: 'Why does temperature-based language sampling ($p_i \\propto n_i^{1/T}$ with $T > 1$) improve low-resource language quality during multilingual pretraining?',
        answer: 'Without temperature smoothing, English/Chinese can occupy 85%+ of training tokens while a low-resource language gets 0.05% — starving its vocabulary and representations. Raising $T$ (e.g., $T = 3$) upsamples low-resource languages and downsamples dominant ones, balancing cross-lingual transfer without severely overfitting tiny corpora.',
      },
    ],
    cheat: [
      "Always measure tokenizer Parity across your target languages before choosing a base model.",
      "High fertility = higher latency, higher API bill, and shorter effective context window.",
      "Test code-switching (e.g., Hinglish) and Romanized inputs—real users rarely write textbook formal script.",
      "Benchmark native multilingual prompting vs translate-test on low-resource languages.",

      'Trap to avoid — Assuming a model that scores 85% on English MMLU performs similarly in regional languages—or translating English safety benchmarks literally without testing local.',

      'Parity is the ratio of token counts for parallel translations of the same sentence.',
    ],
    recap: `Multilingual NLP succeeds or fails before the first Transformer layer even runs: audit tokenizer parity, balance cross-lingual data sampling, and evaluate on native and code-switched user inputs.`,
    code: {
      title: "Measure UTF-8 byte expansion & simulated tokenizer parity",
      language: "python",
      code: `pairs = {
    "en": "Where is my order?",
    "hi": "मेरा ऑर्डर कहाँ है?",
    "mr": "माझी ऑर्डर कुठे आहे?",
}
for lang, text in pairs.items():
    utf8_bytes = len(text.encode("utf-8"))
    print(f"{lang}: chars={len(text):2d}, utf8_bytes={utf8_bytes:2d}, bytes/char={utf8_bytes/len(text):.2f}")`,
      explanation: "Shows why non-Latin scripts consume 2.5–3x more UTF-8 bytes per character, magnifying byte-fallback BPE fragmentation.",
    },
    diagram: {
      title: "And Low Resource NLP — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Corp["Imbalanced Multilingual Corpus"] --> Temp["Temp Sampling p_i ^ alpha"]
  Temp --> Vocab["Balanced Subword Vocab (128k+)"]
  Vocab --> Shared["Shared Semantic Middle Layers"]
  Shared --> Native["Native + Code-Switched Evals"]`,
    },
  },

  "ai-ml-nlp-and-language-models-speech-and-audio-ai": {
    intro: `Sound is a continuous 1D pressure wave sampled 16,000–48,000 times per second—far too dense for raw token-by-token attention. Modern Speech AI bridges acoustics and language in two leaps: turning waveforms into **log-Mel spectrograms** (or discrete **neural audio codecs**), then running encoder-decoder or native multimodal Transformers for real-time ASR, TTS, and full-duplex voice agents.

| Task | Classic pipeline | Modern architecture | Core metric |
|---|---|---|---|
| ASR (Speech $\\to$ Text) | HMM + acoustic + language model | Whisper (Mel $\\to$ Transformer), Conformer-CTC | WER (Word Error Rate) |
| TTS (Text $\\to$ Speech) | Concatenative / Tacotron + vocoder | Flow-matching / neural codec LMs | MOS (naturalness) + TTFB latency |
| Voice Agents | VAD $\\to$ ASR $\\to$ LLM $\\to$ TTS | Cascaded streaming or native Speech-to-Speech | End-to-end turn latency ($<500$ ms) |`,
    prereq: `Fourier transforms (frequency vs time), cross-entropy, and autoregressive decoding.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Sampling rate | Know 16 kHz = 16,000 amplitude samples/sec | Captures human speech up to 8 kHz (Nyquist limit) |
| WER formula | Compute $(S + D + I) / N$ | Substitutions + Deletions + Insertions over reference words |`,
    foundations: `### Log-Mel Spectrograms & Neural Audio Codecs

A **Short-Time Fourier Transform (STFT)** slices audio into overlapping 25 ms windows (hop 10 ms) to turn a 1D waveform into a 2D Time $\\times$ Frequency image. Mapping frequency onto the **Mel scale** mimics human ear resolution (finer at low pitches, coarser at high pitches), compressing 16,000 samples/sec into ~50–100 feature frames/sec.

For generative speech, **Residual Vector Quantization (RVQ)** codecs (EnCodec, Mimi) quantize audio into discrete token streams at ~12.5–50 Hz so an LLM can generate speech with the exact same next-token objective as text!

### Alignment: CTC vs Encoder-Decoder Attention

In ASR, audio frames ($T \\approx 500$) are much longer than text tokens ($U \\approx 30$). **CTC (Connectionist Temporal Classification)** inserts a special \`<blank>\` token and sums over all valid monotonic alignments—fast and streaming-friendly. **Whisper-style Encoder-Decoder** uses cross-attention over 30-second chunks—great accuracy and punctuation, but requires chunking tricks for live streaming.`,
    concepts: [
      {
        title: "Word Error Rate (WER) and why normalization can fake 10% gains",
        body: `If the ground truth is "Dr. Patel paid $50" and the ASR outputs "Doctor Patel paid fifty dollars", raw string WER penalizes 4 errors even though the transcription is 100% semantically right! Always apply standardized text normalization before WER—and track **Entity WER** on names, phone numbers, and domain jargon where mistakes actually break apps.`,
      },
      {
        title: "Voice agent latency budgets: cascaded vs native speech-to-speech",
        body: `Human conversation turns happen in **200–400 ms**; beyond 800 ms, users think the line dropped and start talking over the bot. In a cascaded pipeline (VAD 150 ms + streaming ASR 150 ms + LLM TTFT 250 ms + streaming TTS 150 ms = 700 ms), **streaming every stage chunk-by-chunk** and supporting **barge-in** (canceling TTS the instant user speech resumes) are non-negotiable.

\`\`\`widget
{"kind":"mlopsserve","preset":"quant"}
\`\`\`

**Predict → Test → Explain.** Inspect TTFT (Time To First Token) in the serving lab: in a voice agent, the LLM's TTFT directly delays the first spoken syllable, so quantization and short system prompts matter more than total batch throughput.

> **Common traps.** Running Whisper on silent audio without Voice Activity Detection (VAD)! Whisper notoriously hallucinates "Thank you for watching!" or "Subtitles by..." on pure silence because of YouTube training captions.`,
      },
      {
        title: "Neural codecs and native audio-in, audio-out models",
        body: `Cascaded ASR $\\to$ LLM $\\to$ TTS throws away **prosody**—sarcasm, hesitation, laughter, and urgency disappear when speech becomes flat text. Native multimodal models ingest continuous audio embeddings or RVQ codec tokens directly, preserving emotion and enabling natural interruptions.`,
      },
    ],
    worked: [
      {
        title: "Diagnosing a 1.9-second lag in a voice support bot",
        body: `**Trace breakdown:**
- VAD endpointing wait: 700 ms (too conservative!).
- Non-streaming Whisper waiting for full utterance: 450 ms.
- LLM waiting for full JSON response before calling TTS: 550 ms.
- TTS generating entire WAV before playback: 200 ms.

**Fix.** Switch to streaming ASR (partial transcripts), lower VAD silence threshold to 250 ms, stream LLM tokens sentence-by-sentence directly into streaming WebSocket TTS. Total turn latency drops from **1,900 ms $\\to$ 480 ms**!`,
      },
      {
        title: 'Hand-computing Word Error Rate (WER) and diagnosing hallucination loops',
        body: `**Reference:** \`"schedule a meeting with Priya tomorrow"\` (6 words).
**Hypothesis:** \`"schedule meeting with Priya to morrow"\` (1 deletion \`"a"\`, 2 substitutions/insertions \`"tomorrow"\` $\\to$ \`"to morrow"\`).
$$\\text{WER} = \\frac{S + D + I}{N} = \\frac{1 + 1 + 1}{6} = \\mathbf{50\\%}$$
**Production trap.** Whisper's autoregressive decoder frequently hallucinates \`"Thank you for watching!"\` on 5 seconds of pure silence! Always run **Silero VAD (Voice Activity Detection)** to strip silent frames **before** Whisper, cutting hallucinations by >95% and slashing GPU compute by 40%.`,
      },
    ],
    exam: [
      {
        question: "Why should you always run Voice Activity Detection (VAD) before feeding audio to Whisper?",
        answer: "Whisper was trained on subtitled web videos and frequently hallucinates repetitive closing captions (like 'Thanks for watching') during prolonged silence or background noise.",
      },
      {
        question: "What fundamental information is lost in a cascaded ASR -> LLM -> TTS voice pipeline?",
        answer: "Paralinguistic and prosodic cues—tone of voice, sarcasm, emotion, speaker stress, and overlapping speech timing—are stripped out once audio is flattened to text.",
      },
      {
        question: 'Why does CTC (Connectionist Temporal Classification) introduce a special `<blank>` token rather than simply collapsing consecutive duplicate characters?',
        answer: 'Without `<blank>`, collapsing duplicates makes it impossible to spell words with real double letters like `\'book\'` or `\'hello\'` (both `\'o\'`s would merge into `\'bok\'`). With `<blank>`, the model outputs `b-o-<blank>-o-k` $\\to$ `\'book\'`, while stretched frames `b-b-o-o-k` collapse cleanly to `\'bok\'`.',
      },
    ],
    cheat: [
      "Log-Mel spectrograms compress 16 kHz audio into ~50–100 frames/sec; RVQ codecs turn audio into discrete LLM tokens.",
      "Always gate Whisper with VAD to stop silence hallucinations.",
      "Target <500 ms voice turn latency by streaming every stage (ASR -> LLM -> TTS) + supporting barge-in.",
      "Track Entity WER on names/numbers alongside normalized overall WER.",

      'Trap to avoid — Running Whisper on silent audio without Voice Activity Detection (VAD)!',

      'Whisper was trained on subtitled web videos and frequently hallucinates repetitive closing captions (like',
    ],
    recap: `Speech AI converts dense waveforms into compact spectral or codec representations; building great voice products comes down to VAD hygiene, streaming every stage under a 500 ms latency budget, and evaluating entity accuracy.`,
    code: {
      title: "Compute exact Word Error Rate (WER) via dynamic programming",
      language: "python",
      code: `def wer(ref: str, hyp: str) -> float:
    r, h = ref.lower().split(), hyp.lower().split()
    dp = [[0] * (len(h) + 1) for _ in range(len(r) + 1)]
    for i in range(len(r) + 1): dp[i][0] = i
    for j in range(len(h) + 1): dp[0][j] = j
    for i in range(1, len(r) + 1):
        for j in range(1, len(h) + 1):
            cost = 0 if r[i - 1] == h[j - 1] else 1
            dp[i][j] = min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
    return dp[len(r)][len(h)] / max(1, len(r))

print(f"WER: {wer('schedule a call with priya at five', 'schedule call with priya at 5'):.2%}")`,
      explanation: "Levenshtein edit distance at the word level—highlights why text normalization ('five' vs '5') matters before scoring.",
    },
    diagram: {
      title: "Models Speech And Audio — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Mic["16kHz Audio"] --> VAD["Silero VAD"]
  VAD --> ASR["Streaming ASR (Mel/CTC)"]
  ASR --> LLM["Streaming LLM"]
  LLM --> TTS["Streaming Neural TTS"]
  TTS --> Spk["Audio Out (<500ms)"]`,
    },
  },

  "ai-ml-nlp-and-language-models-reasoning-models-and-test-time-compute": {
    intro: `For years, making AI smarter meant only one thing: **scaling pretraining compute** (bigger models, more tokens). **Reasoning models** unlocked a second scaling axis: **test-time compute**—letting a model spend extra thinking tokens, search branches, backtrack from dead ends, and verify intermediate steps **at inference time** so a smaller model thinking for 10 seconds can beat a 10x larger model answering instantly.

| Scaling axis | When compute is spent | Key mechanism | Best payoff |
|---|---|---|---|
| Pretraining Scaling | Once, offline | More params $N$ + tokens $D$ | Broad knowledge & intuition |
| Serial Test-Time Compute | Per query (long CoT) | RLVR / GRPO trained backtracking & self-checks | Hard math, debugging, planning |
| Parallel Test-Time Compute | Per query ($K$ rollouts) | Best-of-$N$, Majority Vote, Process Verifier | High-stakes code & formal proofs |`,
    prereq: `Chain-of-thought prompting, Pass@$k$, and RLVR/GRPO basics.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Self-consistency | Sample $N$ reasoning chains and take majority answer | Cancels independent random reasoning slips |
| Process vs Outcome reward | Distinguish grading final answer vs grading each step | Outcome rewards are easy to verify; process rewards pinpoint **where** logic broke |`,
    foundations: `### How RLVR Teaches Genuine Search Behavior

When you train a base model with **Reinforcement Learning with Verifiable Rewards (RLVR)** on math and code problems—giving $+1$ only when the final answer or unit tests pass—remarkable behaviors emerge **without** human-written reasoning traces: the model spontaneously learns to **check its own arithmetic, catch contradictions ("Wait, let me double-check that sign..."), and try alternative approaches**.

### The Compute-Optimal Inference Trade-Off

Should you spend \$0.02 on one call to a giant model or 16 parallel calls + verifier on a small fast model? On verifiable tasks (coding, SQL, math), **parallel sampling + verifier** often beats a much larger single-shot model at the same dollar budget—but on open-ended creative writing or pure factual recall, extra thinking tokens add latency without adding missing knowledge!`,
    concepts: [
      {
        title: "Serial thinking vs parallel search (Best-of-N & verifiers)",
        body: `Serial test-time compute (long reasoning traces) lets later steps condition on earlier mistakes; parallel compute (Best-of-$N$ or tree search) explores independent paths simultaneously. Combining both—generating $K$ reasoned candidates and filtering with a unit test or Process Reward Model (PRM)—delivers the steepest accuracy curve.

\`\`\`widget
{"kind":"agentsloop","preset":"ttc"}
\`\`\`

**Predict → Test → Explain.** Increase the test-time compute budget in the lab and compare Single-Shot vs Majority Vote vs Verifier-Guided Search. Notice how accuracy climbs logarithmically—and how quickly token cost rises if you don't cap thinking budgets on easy queries!

> **Common traps.** Sending simple classification or extraction queries ("Is this email spam?") to a heavy reasoning model! You pay 10x the latency and 10x the cost for zero accuracy gain—and sometimes **overthinking** makes simple tasks worse.`,
      },
      {
        title: "Adaptive routing and thinking-budget control",
        body: `Production systems route queries by difficulty: fast non-reasoning models handle 80% of straightforward requests in $<300$ ms, while hard multi-step debugging, architecture, or math queries escalate to reasoning models with an explicit \`max_thinking_tokens\` cap.`,
      },
      {
        title: "Faithfulness of reasoning traces",
        body: `A reasoning trace is **not** a guaranteed window into the model's exact internal weights—models can occasionally rationalize an answer they already intuited. Always verify critical outputs externally (code execution, calculators, schema checks, citations) rather than trusting plausible-sounding chain-of-thought prose.`,
      },
    ],
    worked: [
      {
        title: "Budgeting Best-of-N with unit tests vs a 10x larger model",
        body: `**Task.** Automated SQL query generation with a read-only dry-run validator.
- **Large Model (1 shot)**: 74% accuracy, \$0.015/query, 1.8 s latency.
- **Small Model (Best-of-4 in parallel + SQL validator)**: Each shot is 58% accurate independently; probability at least 1 of 4 passes validation is $1 - (1 - 0.58)^4 = \\mathbf{96.9\\%}$ (assuming low error correlation), cost $4 \\times \\$0.0015 = \\mathbf{\\$0.006$, latency **0.9 s** (parallel)!

**Takeaway.** Whenever a fast, cheap **verifier** exists, test-time search crushes raw single-shot scale.`,
      },
      {
        title: 'Comparing Best-of-N with a Process Reward Model (PRM) vs. Majority Voting',
        body: `**Task.** Solving competition math problems with a small 8B reasoning model ($P(\\text{correct on 1 try}) = 0.25$).
- **Greedy Pass@1:** 25% accuracy ($\\!1\\times$ compute).
- **Self-Consistency (Majority Vote over $N=16$ samples):** ~48% accuracy (still fails when the most common mistake beats the true answer).
- **Best-of-16 scored by a verifier / PRM:** Scores every intermediate reasoning step and picks the trace with highest minimum step score $\\implies$ **64% accuracy** — matching a 10× larger model at lower total serving cost!`,
      },
    ],
    exam: [
      {
        question: "When does parallel test-time compute (Best-of-N) beat simply using a larger single-shot model?",
        answer: "When the task has a reliable, cheap verifier (such as unit tests, compilers, SQL validators, or formal checkers) and candidate errors are reasonably diverse.",
      },
      {
        question: "Why can routing trivial tasks to a reasoning model hurt product quality?",
        answer: "It multiplies latency and token cost without adding missing facts, and long self-deliberation can cause overthinking on simple classification or extraction tasks.",
      },
      {
        question: 'Why does RLVR (Reinforcement Learning with Verifiable Rewards, such as unit tests or math equivalence checks) avoid reward hacking far better than human-preference RLHF?',
        answer: 'A learned neural reward model can be fooled by confident-sounding rhetoric or formatting tricks. A deterministic verifier (compiler + unit tests for code, symbolic equivalence for math) checks **ground-truth correctness** directly — the policy can only earn reward by actually solving the problem, driving authentic self-correction and backtracking.',
      },
    ],
    cheat: [
      "Test-time compute trades inference tokens for accuracy via serial backtracking (RLVR) or parallel search (Best-of-N).",
      "A strong cheap verifier (tests, compiler, schema) is the multiplier that makes Best-of-N unstoppable.",
      "Route by difficulty: never burn 2,000 thinking tokens on a binary spam check.",
      "Treat CoT traces as helpful scratchpads, not guaranteed faithful explanations—verify externally.",

      'Trap to avoid — Sending simple classification or extraction queries ("Is this email spam?") to a heavy reasoning model!',

      'When the task has a reliable, cheap verifier (such as unit tests, compilers, SQL validators, or formal checkers) and candidate errors are reasonably diverse.',
    ],
    recap: `Test-time compute turns intelligence from a fixed model property into a tunable slider—pair difficulty-based routing with verifiable checks so you spend thinking tokens where they actually move the needle.`,
    code: {
      title: "Self-consistency majority vote over K sampled reasoning answers",
      language: "python",
      code: `from collections import Counter

def majority_vote(candidates: list[str]) -> tuple[str, float]:
    counts = Counter(c.strip() for c in candidates)
    winner, votes = counts.most_common(1)[0]
    return winner, votes / len(candidates)

samples = ["42", "42", "38", "42", "41", "42", "38"]
ans, conf = majority_vote(samples)
print(f"Consensus: {ans} (agreement: {conf:.0%})")`,
      explanation: "Aggregates K parallel reasoning rollouts and returns both the consensus answer and agreement confidence.",
    },
    diagram: {
      title: "And Test Time Compute — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Q["User Query"] --> Router{"Difficulty Router"}
  Router -->|Easy| Fast["Fast Model (Single Shot)"]
  Router -->|Hard| Reason["Reasoning Model / K Rollouts"]
  Reason --> Verify["External Verifier / Majority Vote"]
  Verify --> Out["Verified Answer"]`,
    },
  },

  "ai-ml-nlp-and-language-models-context-engineering": {
    intro: `Prompt engineering focuses on how you phrase an instruction; **Context Engineering** is the broader systems discipline of **deciding what exact information occupies the model's finite working memory on every single turn**. Even with a 1M-token window, stuffing raw logs, 40 tool schemas, and stale chat history into context causes **context rot**—attention dilutes, latency spikes, and the model starts ignoring instructions buried in the middle.

| Context layer | What goes here | Failure mode if mismanaged |
|---|---|---|
| Stable Prefix (System + Tools) | Rules, schemas, static examples | Changing it breaks KV prefix caching! |
| Retrieved Knowledge (RAG) | Top-$k$ relevant, deduplicated chunks | Stale or contradictory chunks hijack answers |
| Working Memory / State | Compact summary + structured scratchpad | Unbounded chat history overflows & rots |
| Tool Outputs | Filtered, truncated structured payloads | One 50 KB raw JSON dump blows the budget |`,
    prereq: `Transformers attention, KV caching, and token budgeting.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| KV prefix caching | Know identical prompt prefixes reuse cached K/V tensors | Cuts TTFT and input token cost by 50–90% |
| Lost-in-the-middle | Know models attend strongest to start & end of context | Put critical rules and key evidence at the edges |`,
    foundations: `### The Four Operations of Context Engineering

Every high-reliability LLM app continuously manages context through four levers:
1. **Select**: Retrieve only the smallest set of high-signal chunks and tool definitions needed for **this** step.
2. **Compress**: Summarize old turns into a structured state object (goals, verified facts, open questions) instead of replaying raw transcripts forever.
3. **Isolate**: Run noisy sub-tasks (e.g., reading 10 log files) in a subagent and return only a 200-token distilled finding to the main context.
4. **Order for Cache + Attention**: Keep the **static prefix** (system prompt, tool specs, few-shots) byte-identical at the top for KV prefix cache hits, and place dynamic per-turn evidence and the final instruction cleanly at the bottom.`,
    concepts: [
      {
        title: "KV prefix caching: designing prompts for 10x cheaper repeated turns",
        body: `Putting a live timestamp (\`"Current time: 14:03:22"\`) on line 1 of your system prompt **invalidates the KV prefix cache on every single request**! Move volatile per-request metadata (timestamps, user IDs, retrieved docs) **after** the static system prompt and tool definitions so the inference engine hits cache on the first 2,000+ tokens.

\`\`\`widget
{"kind":"tokenization","preset":"kvcache"}
\`\`\`

**Predict → Test → Explain.** Adjust context length and batch size in the KV-cache lab to watch memory and prefill cost grow with context size—this is why trimming noisy tool outputs and maximizing prefix cache hits directly cuts both latency and bills.

> **Common traps.** Passing 60 raw MCP/API tool definitions into every turn! Tool descriptions eat thousands of tokens and confuse tool selection. Dynamically load only the 5–10 relevant tools or route via a lightweight dispatcher.`,
      },
      {
        title: "Taming tool output bloat and context rot",
        body: `A single \`search_logs\` or \`fetch_webpage\` tool call can dump 15,000 tokens of boilerplate HTML or stack traces into the conversation. Always enforce a **per-tool token cap** with head/tail truncation or structured extraction before appending tool results to history.`,
      },
      {
        title: "Structured compaction vs naive rolling truncation",
        body: `Dropping the oldest messages blindly erases the user's original constraints. Instead, trigger **structured compaction** when context crosses ~70% of your target budget: preserve the original goal, key decisions, verified IDs/numbers, and open tasks while discarding verbose intermediate chatter.`,
      },
    ],
    worked: [
      {
        title: "Cutting an agent's cost by 72% and boosting accuracy via context hygiene",
        body: `**Before.** 18k avg input tokens/turn: timestamp at line 1 (0% prefix cache hit), 35 tool schemas, full 10-turn raw tool JSONs. Accuracy: 68%, cost: \$0.09/task.

**After 3 fixes:**
1. Move timestamp & user metadata below static system + tool prefix $\\to$ **84% prefix cache hit**.
2. Filter tool JSONs to only needed fields (cap 800 tokens/call).
3. Compact turns older than 4 into a 300-token state summary.

**Result.** Avg uncached input drops to 3.2k tokens, cost falls to **\$0.025/task (-72%)**, and accuracy jumps to **81%** because the model stopped getting distracted by stale JSON!`,
      },
      {
        title: 'Fixing \'Lost in the Middle\' retrieval drops via context reordering and compaction',
        body: `**Observation.** Passing 20 retrieved chunks (16,000 tokens) to a 128K LLM causes accuracy to drop from 84% (when the gold chunk is at rank 1) to 61% (when placed at rank 10 in the middle of the prompt).

**Context Engineering fixes:**
1. **Rerank & Trim:** Keep only the top 5–6 cross-encoder-reranked chunks (~2,500 tokens) instead of dumping 20 noisy chunks.
2. **Edge Placement:** Place the highest-relevance chunk at the **start** and second-highest at the **end** of the evidence block.
3. **Structured Observation Compaction:** Summarize stale tool outputs into compact typed JSON state blocks rather than appending raw 40 KB HTML dumps to conversation history.`,
      },
    ],
    exam: [
      {
        question: "Why does placing a dynamic timestamp at the very start of a system prompt hurt latency and cost?",
        answer: "KV prefix caching requires an exact token-by-token match from position 0. Changing the first few tokens invalidates the cache for the entire prompt, forcing full prefill recomputation on every turn.",
      },
      {
        question: "What is 'context rot' in long-context LLMs?",
        answer: "Even when total tokens fit inside the context limit, accumulating irrelevant tool dumps, stale turns, and contradictory snippets dilutes attention and degrades instruction-following accuracy.",
      },
      {
        question: 'Why does stuffing 100K tokens into a 128K-context LLM often degrade reasoning accuracy even when the model technically supports 128K tokens?',
        answer: 'Attention weights must sum to 1 across all $T$ tokens; adding 95K irrelevant distractor tokens dilutes attention scores (signal-to-noise ratio drops) and triggers positional \'lost in the middle\' degradation, while increasing Time-To-First-Token (TTFT) latency and cost linearly or quadratically.',
      },
    ],
    cheat: [
      "Keep the static prefix (system + tools + few-shots) byte-identical at the top for KV prefix cache hits.",
      "Context quality beats context quantity: prune, filter, and cap every tool output.",
      "Isolate noisy exploration in subagents; return only distilled findings.",
      "Use structured state compaction instead of blind sliding-window truncation.",

      'Trap to avoid — Passing 60 raw MCP/API tool definitions into every turn!',

      'KV prefix caching requires an exact token-by-token match from position 0.',
    ],
    recap: `Context engineering treats the LLM's context window like scarce L1 cache: keep the prefix static for cache hits, cap noisy tool dumps, isolate heavy reads, and compact history into crisp structured state.`,
    code: {
      title: "Token-budgeted tool output trimmer preserving head and tail",
      language: "python",
      code: `def trim_tool_output(text: str, max_chars: int = 2400) -> str:
    if len(text) <= max_chars:
        return text
    head = max_chars * 2 // 3
    tail = max_chars - head
    omitted = len(text) - max_chars
    return f"{text[:head]}\\n... [{omitted} chars omitted] ...\\n{text[-tail:]}"

raw_log = "INFO init\\n" * 400 + "ERROR: Connection refused on port 5432"
print(trim_tool_output(raw_log, max_chars=140))`,
      explanation: "Keeps both the opening context and the trailing error message—where root causes usually live—without blowing the context budget.",
    },
    diagram: {
      title: "Language Models Context Engineering — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart TB
  Static["1. Static Prefix (Cached KV)"] --> Ret["2. High-Signal Retrieved Chunks"]
  Ret --> State["3. Compacted Working State"]
  State --> Turn["4. Current Turn + Capped Tool Results"]`,
    },
  },

  "ai-ml-nlp-and-language-models-fine-tuning-llms-with-lora-and-qlora": {
    intro: `Full fine-tuning a 70B model requires an entire cluster of H100 GPUs—yet empirical studies show that task-specific weight updates live in a surprisingly **low-rank subspace**. **LoRA (Low-Rank Adaptation)** freezes the giant base matrix $W_0$ and learns two skinny matrices $B$ and $A$ whose product $\\Delta W = BA$ updates the model using **0.1%–1% of the parameters** and **zero extra inference latency** once merged!

| Method | Base weights dtype | Trainable params | 7B VRAM (approx) | Inference overhead |
|---|---|---|---|---|
| Full Fine-Tune | BF16 (+ FP32 Adam) | 100% (7B) | ~112 GB | None |
| LoRA (BF16) | BF16 (frozen) | ~0.5% (35M) | ~18 GB | None after $W_0 + \\frac{\\alpha}{r}BA$ merge |
| QLoRA (NF4) | 4-bit NormalFloat | ~0.5% (35M) | ~6–8 GB | Dequantize or merge into BF16 |`,
    prereq: `Matrix rank, low-rank factorization, and AdamW optimizer memory.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Matrix multiplication shapes | Check $(d \\times r)(r \\times k) = (d \\times k)$ | When $r=16$ and $d=k=4096$, $dr+rk$ is $\\!128\\times$ smaller than $dk$! |
| Quantization | Map FP16 weights into 4-bit bins + scale factors | Saves 4x memory with minimal quality drop |`,
    foundations: `### The Exact LoRA Equation & Zero-Init Trick

Instead of updating $W_0 \\in \\mathbb{R}^{d \\times k}$, LoRA reparameterizes the forward pass as:
$$h = W_0 x + \\frac{\\alpha}{r} B A x, \\qquad A \\in \\mathbb{R}^{r \\times k}, \\; B \\in \\mathbb{R}^{d \\times r}$$
**Initialization invariant**: $A$ is initialized with random Gaussian/Kaiming values and **$B$ is initialized to all zeros**. Therefore, at Step 0, $\\Delta W = BA = 0$—the model starts with the **exact** pretrained behavior and never shocks the loss!

### QLoRA's Three Innovations

QLoRA makes fine-tuning a 65B model possible on a single 48 GB GPU via:
1. **4-bit NormalFloat (NF4)**: An information-theoretically optimal 4-bit datatype whose quantization bins match the bell-curve normal distribution of neural weights.
2. **Double Quantization**: Quantizing the quantization scale constants themselves (saving another ~0.4 bits/param).
3. **Paged Optimizers**: Offloading temporary AdamW spikes to CPU RAM via CUDA unified memory to prevent sudden OOMs.`,
    concepts: [
      {
        title: "Choosing rank r, alpha, and which layers to target",
        body: `Early LoRA papers only adapted \`q_proj\` and \`v_proj\`. Modern empirical results (QLoRA paper) proved that **targeting ALL linear layers** (\`q, k, v, o, gate, up, down\`) at a moderate rank ($r = 16$ or 32) beats adapting only attention at rank $r = 128$! Set $\\alpha = 2r$ (or use rsLoRA scaling $\\alpha / \\sqrt{r}$ for higher ranks).

\`\`\`widget
{"kind":"finetune","preset":"qlora"}
\`\`\`

**Predict → Test → Explain.** Toggle between Full FT, LoRA, and QLoRA and adjust rank $r$ in the lab. Notice how targeting all linear modules barely dents total VRAM compared to base weights, while giving far richer adaptation capacity.

> **Common traps.** Using the tiny full-fine-tuning learning rate ($\\!10^{-5}$) for LoRA! Because LoRA starts from zero and updates far fewer parameters, it typically needs a **5–10x higher learning rate** ($\\!1\\times 10^{-4}$ to $\\!3\\times 10^{-4}$).`,
      },
      {
        title: "Multi-tenant adapter serving (S-LoRA / Punica)",
        body: `Because a LoRA adapter is only ~50–150 MB on disk, a single GPU can host **one shared frozen 70B base model** and dynamically apply hundreds of customer-specific LoRA adapters in the same batch—giving personalized fine-tuned models at shared-model serving economics.`,
      },
      {
        title: "Merging adapters vs DoRA (Weight-Decomposed LoRA)",
        body: `After training a BF16 LoRA, you can compute $W_{\\text{merged}} = W_0 + \\frac{\\alpha}{r}BA$ once and deploy with zero extra latency. Warning: if you trained with **QLoRA**, dequantize the base weights to BF16 **before** merging—never merge into 4-bit and re-quantize without verifying eval quality.`,
      },
    ],
    worked: [
      {
        title: "Counting trainable parameters for a Llama-3-8B LoRA run",
        body: `**Setup.** 32 layers, $d = 4096$, adapting 4 attention projections (4096×4096) + 3 SwiGLU projections (4096×14336) at rank $r = 16$.
- Per layer attention params: **4 × 16 × (4096 + 4096) = 524,288**.
- Per layer MLP params: **3 × 16 × (4096 + 14336) = 884,736**.
- Total across 32 layers: **32 × 1,409,024 = 45.1M params** (**0.56%** of 8B!).
AdamW optimizer states for 45M params take only **0.36 GB** instead of **96 GB**!`,
      },
      {
        title: 'Why LoRA initializes $A \\sim \\mathcal{N}(0, \\sigma^2)$ and $B = 0$ (and never both zero!)',
        body: `**Requirement.** At step 0 of fine-tuning, the adapted weight $W + \\frac{\\alpha}{r} B A$ MUST equal the exact pretrained weight $W$ so we don't destroy pretrained knowledge on step 0!
- **If $B = 0$ and $A \\sim \\mathcal{N}(0, \\sigma^2)$:** $BA = 0$ at step 0. On backward pass, $\\frac{\\partial \\mathcal{L}}{\\partial B} = \\frac{\\partial \\mathcal{L}}{\\partial y} (Ax)^\\top \\neq 0$, so $B$ immediately becomes non-zero on step 1, unlocking gradients into $A$ on step 2!
- **If BOTH $A = 0$ and $B = 0$:** $\\frac{\\partial \\mathcal{L}}{\\partial B} = 0$ AND $\\frac{\\partial \\mathcal{L}}{\\partial A} = 0$ forever — a dead saddle point where LoRA never learns a single bit!`,
      },
    ],
    exam: [
      {
        question: "Why does LoRA initialize matrix B to zeros and matrix A to random noise instead of initializing both to zeros?",
        answer: "Initializing B to zero ensures $\\Delta W = BA = 0$ at Step 0 (preserving pretrained behavior), while random A ensures non-zero gradients flow into B on the very first backward pass (if both were zero, both gradients would be zero forever).",
      },
      {
        question: "Which hyperparameter choice usually gives the biggest quality boost in LoRA: raising rank from 16 to 128 on Q/V only, or keeping r=16 across all linear layers?",
        answer: "Keeping $r=16$ across all linear layers (both attention and MLP projections) consistently outperforms high-rank Q/V-only adaptation because MLP layers store major task and domain transformations.",
      },
      {
        question: 'What is the role of the scaling factor $\\alpha / r$ in LoRA ($\\Delta W = \\frac{\\alpha}{r} B A$), and why should you apply LoRA to MLP projections (`gate/up/down_proj`) in addition to `q_proj/v_proj`?',
        answer: 'Scaling by $\\alpha / r$ normalizes the magnitude of the low-rank update when you vary rank $r$, letting you experiment with $r = 8, 16, 32$ without retuning the learning rate. Applying LoRA to **all linear layers** (attention + MLP) consistently matches full fine-tuning far more closely than adapting only $Q, V$, because MLPs store most factual and domain-specific transformations.',
      },
    ],
    cheat: [
      "LoRA: $h = W_0 x + (\\alpha/r) B A x$ with $B=0$ init so Step 0 is an exact identity.",
      "Target ALL linear projections (attention + MLP), not just Q and V.",
      "LoRA learning rates are typically $\\!10^{-4}$ to $\\!3\\times 10^{-4}$ (~10x higher than full FT).",
      "QLoRA = NF4 4-bit frozen base + BF16 LoRA adapters + double quantization + paged optimizers.",

      'Trap to avoid — Using the tiny full-fine-tuning learning rate ($\\!10^{-5}$) for LoRA!',

      'Initializing B to zero ensures $\\Delta W = BA = 0$ at Step 0 (preserving pretrained behavior), while random A ensures non-zero gradients flow into B on the.',
    ],
    recap: `LoRA and QLoRA democratized LLM adaptation by exploiting low-rank weight updates—target every linear layer, use a LoRA-appropriate learning rate, and keep adapter serving or clean BF16 merging in mind from day one.`,
    code: {
      title: "From-scratch LoRA Linear layer in 18 lines of PyTorch",
      language: "python",
      code: `import math, torch, torch.nn as nn

class LoRALinear(nn.Module):
    def __init__(self, base: nn.Linear, r: int = 16, alpha: float = 32.0):
        super().__init__()
        self.base = base
        for p in self.base.parameters():
            p.requires_grad = False
        self.scale = alpha / r
        self.A = nn.Parameter(torch.empty(r, base.in_features))
        self.B = nn.Parameter(torch.zeros(base.out_features, r))
        nn.init.kaiming_uniform_(self.A, a=math.sqrt(5))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        return self.base(x) + ((x @ self.A.T) @ self.B.T) * self.scale

layer = LoRALinear(nn.Linear(512, 512), r=8, alpha=16.0)
print("Trainable params:", sum(p.numel() for p in layer.parameters() if p.requires_grad))`,
      explanation: "Freezes the base layer, uses Kaiming init on A and zero init on B, and applies scaled low-rank updates.",
    },
    diagram: {
      title: "With LORA And QLORA — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  X["Input x"] --> W0["Frozen W0 (NF4 / BF16)"]
  X --> A["Trainable A (d -> r)"]
  A --> B["Trainable B (r -> d, init=0)"]
  B --> Scale["* alpha / r"]
  W0 --> Add(("+"))
  Scale --> Add`,
    },
  },

  "ai-ml-nlp-and-language-models-tokenization-in-depth-bpe-sentencepiece-and-vocabulary-design": {
    intro: `LLMs do not read characters or words—they read integer IDs produced by a **tokenizer**. And half of the weirdest "AI failures" (why an LLM couldn't count the \`r\`'s in \`"strawberry"\`, struggled with 3-digit addition, or broke on trailing spaces) are actually **tokenizer artifacts**, not intelligence failures!

| Algorithm | Direction | Used by | Key strength |
|---|---|---|---|
| Byte-Level BPE | Bottom-up greedy pair merges | GPT-4, Llama 3, Qwen | Zero \`<unk>\` tokens; handles any UTF-8/code |
| Unigram LM (SentencePiece) | Top-down pruning via EM likelihood | Gemma, T5, XLNet | Principled probabilistic splits + subword regularization |
| WordPiece | Bottom-up likelihood-ratio merges | BERT, DistilBERT | Compact encoder vocabularies |`,
    prereq: `UTF-8 byte encoding and basic string regex splitting.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Byte fallback | Know any string encodes to bytes \`0..255\` | Guaranteeing 256 base byte tokens eliminates \`<unk>\` forever |
| Vocab size trade-off | Balance embedding matrix size ($V \\times d$) vs sequence length | Bigger $V$ = shorter sequences, bigger softmax layer |`,
    foundations: `### How Byte-Level BPE Actually Works

1. **Pre-tokenization (Regex)**: Split raw text into chunks so merges never cross word/punctuation boundaries (and crucially, split numbers into **1–3 digit chunks** so arithmetic aligns cleanly!).
2. **UTF-8 bytes**: Convert each chunk into bytes \`0..255\`.
3. **Iterative greedy merges**: Count every adjacent pair of symbols in the corpus, merge the most frequent pair into a new token ID, and repeat until vocabulary size reaches $V$ (e.g., 128,256 in Llama 3, 256,000 in Gemma).

### Why Vocabulary Size Jumped From 32k to 128k–256k

Bigger vocabularies make the embedding/LM-head matrix ($V \\times d$) larger, which used to hurt tiny models. For 8B–400B models, a 128k–256k vocab is a tiny fraction of total parameters while shrinking sequence lengths by **15–25%** in English and **50–70%** in code and non-Latin languages—directly speeding up attention and decoding!`,
    concepts: [
      {
        title: "Interactive BPE merge trace and why 'strawberry' trips models",
        body: `If \`"strawberry"\` merges into \`["str", "aw", "berry"]\`, the model never sees individual character positions directly—it has to recall spelling from memorized subword associations. Similarly, \`" hello"\` (with leading space) and \`"hello"\` are completely different token IDs!

\`\`\`widget
{"kind":"tokenization","preset":"bpe"}
\`\`\`

**Predict → Test → Explain.** Step through BPE merges in the interactive lab and observe how frequent pairs compress into single IDs while rare words stay fragmented—and notice how sensitive token boundaries are to leading whitespace and capitalization.

> **Common traps.** Leaving a trailing space at the end of a prompt (e.g., \`"Answer: "\`)! Because most words start with a leading space token (\`" Paris"\`), ending your prompt with a stray space forces the model out-of-distribution onto rare non-space word tokens.`,
      },
      {
        title: "Pre-tokenization regex: digits, whitespace, and code",
        body: `In GPT-2, multi-space Python indentation became 4 separate space tokens, wasting huge context on code. GPT-4/Llama-3 pre-tokenizers explicitly merge whitespace runs and split numbers into fixed 1-digit or 3-digit groups—dramatically improving both coding throughput and arithmetic accuracy.`,
      },
      {
        title: "SolidGoldMagikarp: glitch tokens and special-token safety",
        body: `If a token was created during tokenizer training (say from a weird Reddit username) but filtered out of LLM pretraining data, its embedding vector never receives gradient updates—becoming an untrained **glitch token** that causes bizarre hallucinations when prompted. Also ensure user text cannot spoof control tokens like \`<|eot_id|>\` by setting \`allowed_special=set()\` on untrusted input.`,
      },
    ],
    worked: [
      {
        title: "Tracing 3 BPE merge steps on 'low lower lowest'",
        body: `**Initial corpus (with end-of-word marker \`_\`):**
\`l o w _\` (5x), \`l o w e r _\` (2x), \`l o w e s t _\` (3x).

1. Most frequent pair: \`(l, o)\` = 10 $\\to$ merge into \`lo\`.
2. Next most frequent pair: \`(lo, w)\` = 10 $\\to$ merge into \`low\`.
3. Next: \`(low, _)\` = 5, \`(low, e)\` = 5 $\\to$ tie-break merges \`low_\` or \`lowe\`.

Notice how \`low\` is now a single token reused across all three words, achieving lossless compression with shared morphemes.`,
      },
      {
        title: 'Hand-tracing 3 BPE merge steps on a mini corpus',
        body: `**Corpus counts:** \`low\` (5), \`lower\` (2), \`newest\` (6).
- **Step 0 (chars):** \`l o w\` (5), \`l o w e r\` (2), \`n e w e s t\` (6).
- **Merge 1:** Most frequent pair is \`('l', 'o')\` (count 7). Merge \`('l', 'o') -> 'lo'\`.
- **Merge 2:** Next most frequent is \`('lo', 'w') -> 'low'\` (count 7).
- **Merge 3:** Next is \`('e', 's') -> 'es'\` (count 6), then \`('es', 't') -> 'est'\` (count 6).
- **Result:** Common morphemes (\`low\`, \`est\`) become single tokens while unseen words like \`lowest\` cleanly tokenize as \`['low', 'est']\` with zero \`<UNK>\`!`,
      },
    ],
    exam: [
      {
        question: "Why can ending an LLM prompt with a trailing space subtly degrade generation quality?",
        answer: "BPE tokenizers attach spaces to the **beginning** of words (' Paris'). A trailing space splits off as an isolated space token, pushing the model onto rare space-less word continuations that occur infrequently in training.",
      },
      {
        question: "How does byte-level BPE guarantee zero unknown (<unk>) tokens?",
        answer: "Its base vocabulary includes all 256 possible raw UTF-8 byte values, so any character, emoji, or script can always be represented losslessly as a sequence of bytes.",
      },
      {
        question: 'Why did Llama-3 and GPT-4o split digits into 1–3 digit chunks (e.g., `123456 -> 123, 456`) instead of letting BPE merge arbitrary long numbers into single tokens?',
        answer: 'Unconstrained BPE assigns common numbers like `2024` one token while splitting `2027` into `20, 27` — destroying digit alignment and making multi-digit arithmetic wildly inconsistent. Enforcing single-digit or fixed 3-digit grouping gives uniform positional structure so attention heads can learn reliable carry-over arithmetic.',
      },
    ],
    cheat: [
      "LLMs see integer token IDs, not characters—counting letters, trailing spaces, and digit splits are tokenizer effects.",
      "Byte-level BPE = regex pre-tokenization + 256 base bytes + greedy pair merges (zero `<unk>`).",
      "Larger vocabularies (128k–256k) slash sequence length for code and multilingual text.",
      "Never allow raw user input to parse special control tokens (`<|im_end|>`, `<|eot_id|>`).",

      'Trap to avoid — Leaving a trailing space at the end of a prompt (e.g., `"Answer: "`)!',

      'BPE tokenizers attach spaces to the **beginning** of words (',
    ],
    recap: `Tokenization is the lens through which an LLM perceives text: clean regex pre-tokenization, balanced 128k+ vocabularies, and special-token hygiene prevent whole classes of silent arithmetic, code, multilingual, and security bugs.`,
    code: {
      title: "Minimal from-scratch BPE trainer in 22 lines of Python",
      language: "python",
      code: `from collections import Counter

def train_bpe(text: str, num_merges: int = 5):
    tokens = list(text.encode("utf-8"))
    merges = {}
    for step in range(num_merges):
        pairs = Counter(zip(tokens, tokens[1:]))
        if not pairs:
            break
        best = pairs.most_common(1)[0][0]
        new_id = 256 + step
        merges[best] = new_id
        merged, i = [], 0
        while i < len(tokens):
            if i < len(tokens) - 1 and (tokens[i], tokens[i + 1]) == best:
                merged.append(new_id); i += 2
            else:
                merged.append(tokens[i]); i += 1
        tokens = merged
    return merges, tokens

merges, out = train_bpe("banana bandana banana", num_merges=4)
print("Merges:", merges, "Compressed len:", len(out))`,
      explanation: "Implements the exact iterative most-frequent-pair merge loop at the heart of GPT/Llama tokenizers.",
    },
    diagram: {
      title: "Sentencepiece And Vocabulary Design — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Text["Raw UTF-8 String"] --> Regex["Pre-Tokenizer Regex (Spaces/Digits)"]
  Regex --> Bytes["UTF-8 Bytes (0..255)"]
  Bytes --> Merge["Greedy BPE Merges (Ordered Table)"]
  Merge --> IDs["Token IDs -> Embedding Lookup"]`,
    },
  },

  "ai-ml-nlp-and-language-models-pretraining-a-language-model-data-objectives-and-compute": {
    intro: `Pretraining is where 95% of an LLM's intelligence is forged—and it is far more a **data-curation and distributed-systems engineering problem** than an architecture puzzle. Given a fixed GPU budget $C \\approx 6 N D$ FLOPs, your outcome depends on three pillars: **Chinchilla-aware compute allocation**, **relentless data quality & deduplication**, and **zero-spike numerical stability across thousands of GPUs**.

| Pillar | What beginners focus on | What actually moves loss |
|---|---|---|
| Architecture | Tweaking exotic attention variants | Clean standard Transformer (Pre-RMSNorm, RoPE, GQA, SwiGLU) |
| Data | "Just scrape more CommonCrawl" | MinHash dedup, quality classifiers, code/math upsampling, annealing |
| Compute & Parallelism | Biggest model that fits | Over-training smaller models past Chinchilla for cheaper inference |`,
    prereq: `Transformers, AdamW, and floating-point precision (BF16/FP8).

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| Training FLOPs $C \\approx 6ND$ | Estimate compute for $N$ params and $D$ tokens | Forward = $\\!2ND$, backward = $\\!4ND$, total $\\approx 6ND$ |
| Data vs Tensor Parallelism | Distinguish sharding batches vs sharding weight matrices | DP/FSDP scales batches; TP splits layers across fast NVLink |`,
    foundations: `### Chinchilla Scaling vs Inference-Optimal Over-Training

DeepMind's **Chinchilla** law showed that for compute-optimal pretraining, tokens should scale linearly with parameters at **$D \\approx 20 N$** (so a 7B model needs ~140B tokens). However, if your model will serve **billions of inference queries**, serving a smaller model is far cheaper! That is why Llama 3 8B was trained on **15 trillion tokens** ($\\sim 1{,}875 N$—nearly 100x past Chinchilla): paying extra pretraining compute once to get a tiny, blisteringly fast inference model.

### The Modern Data Pipeline & Curriculum Annealing

Raw web dumps are >60% boilerplate, spam, and exact/near duplicates. Duplicate text hurts disproportionately (repeating a document 100x degrades loss like throwing away compute and causes verbatim memorization). Modern pretraining runs: URL/heuristic filters $\\to$ **MinHash LSH fuzzy deduplication** $\\to$ model-based quality scoring (FineWeb-Edu style) $\\to$ **mid-training annealing** (shifting the final 5–10% of tokens to ultra-high-quality math, code, and textbooks while decaying LR to zero).`,
    concepts: [
      {
        title: "Loss spikes, gradient clipping, and z-loss stability",
        body: `At 100B+ scale, occasional corrupt data batches or BF16 precision drift cause sudden **loss spikes** that can ruin a week of training. Standard defenses: global gradient norm clipping ($\\|g\\|_2 \\le 1.0$), **QK-Norm** (normalizing Q and K before dot products so attention logits never explode), and **z-loss** ($\\!10^{-4} \\log^2 Z$) to keep output logits from drifting.

\`\`\`widget
{"kind":"backprop","preset":"depth"}
\`\`\`

**Predict → Test → Explain.** Switch between Plain Sigmoid and Pre-LN + Residual Skip in the gradient flow lab to see why Pre-RMSNorm + clean residual paths are mandatory when pretraining 80-layer models.

> **Common traps.** Training on un-deduplicated data or forgetting warmup! Without linear LR warmup (typically 1,000–2,000 steps), Adam's early variance estimates are noisy and blow up initial weights.`,
      },
      {
        title: "3D Parallelism: FSDP, Tensor Parallelism, and Pipeline Parallelism",
        body: `A 70B model in BF16 + FP32 Adam states needs ~1.1 TB of memory—impossible on one 80 GB GPU. **FSDP / ZeRO-3** shards weights, gradients, and optimizer states across data-parallel GPUs; **Tensor Parallelism (TP)** splits individual matrix multiplies across 8 NVLink-connected GPUs inside a node; **Pipeline Parallelism (PP)** splits layers across nodes.`,
      },
      {
        title: "Model FLOPs Utilization (MFU): measuring real hardware efficiency",
        body: `Peak GPU datasheet FLOPs mean nothing if GPUs sit idle waiting on network AllReduce or slow disk I/O. **MFU** = $\\frac{\\text{Actual } 6ND / \\text{sec}}{\\text{Hardware Peak FLOP/s}}$. A well-tuned cluster hits **45–55% MFU**; anything below 25% means you have a dataloader, communication, or padding bottleneck.`,
      },
    ],
    worked: [
      {
        title: "Estimating GPU-days to pretrain a 1B model on 200B tokens",
        body: `**Compute needed.** $C = 6 N D = 6 \\times 10^9 \\times 2 \\times 10^{11} = \\mathbf{1.2 \\times 10^{21}\\text{ FLOPs}}$.

**Hardware throughput.** One H100 SXM delivers $9.89 \\times 10^{14}$ BF16 FLOP/s peak. At **45% MFU**, effective throughput is $4.45 \\times 10^{14}$ FLOP/s.
- Total H100-seconds: $1.2 \\times 10^{21} / 4.45 \\times 10^{14} = 2.70 \\times 10^6$ sec $\\approx \\mathbf{31.2\\text{ H100-days}}$.
- On a single 8x H100 node: **~3.9 days**!`,
      },
      {
        title: 'Diagnosing a sudden loss spike at step 42,000 during LLM pretraining',
        body: `**Symptom.** Training loss smoothly fell from 3.4 to 1.82, then spiked to 4.9 in 10 steps with gradient norm jumping from 0.4 to 48.0.

**Diagnostic playbook:**
1. **Inspect the offending micro-batch:** 80% of spikes trace back to degenerate data (e.g., 8K repeated unicode characters or base64 blobs causing extreme attention logit growth).
2. **Check \`z-loss\` / QK-Norm:** Unbounded output logits or $QK^\\top$ norms cause BF16 overflow.
3. **Recovery:** Roll back to checkpoint 41,500, skip the corrupted data slice, tighten gradient clipping (\`max_norm=1.0\`), and enable **QK-Norm** + output \`z-loss\` ($\\!10^{-4} \\log^2 Z$) to prevent recurrence.`,
      },
    ],
    exam: [
      {
        question: "Why do modern open models like Llama 3 8B train on 15T tokens—nearly 100x more than the Chinchilla 20N optimum?",
        answer: "Chinchilla optimizes **training** compute only. Over-training a smaller 8B model dramatically lowers ongoing **inference** cost and latency across billions of production queries.",
      },
      {
        question: "What is the purpose of QK-Norm during large-scale Transformer pretraining?",
        answer: "Normalizing Q and K vectors before computing dot products bounds attention logit growth, preventing attention entropy collapse and sudden training loss spikes.",
      },
      {
        question: 'Why does modern LLM pretraining use **document-level attention masking** (intra-document causal masking) when packing multiple short documents into one 8K training sequence?',
        answer: 'Without document-boundary masking, tokens in Document B attend backward into unrelated tokens from Document A packed earlier in the same 8K sequence — injecting cross-document noise and teaching spurious long-range correlations. Block-diagonal causal masks reset attention cleanly at every `<eos>` boundary while preserving 100% GPU packing efficiency.',
      },
    ],
    cheat: [
      "Pretraining FLOPs $\\approx 6ND$; Chinchilla optimal is $D \\approx 20N$, but inference-optimal over-trains much further.",
      "Data quality (MinHash dedup + quality filters + final-stage annealing) beats clever architecture tweaks.",
      "Stabilize scale with LR warmup, grad clip 1.0, Pre-RMSNorm, QK-Norm, and z-loss.",
      "Track MFU (target 45%+ on H100s) to catch communication and I/O bottlenecks early.",

      'Trap to avoid — Training on un-deduplicated data or forgetting warmup!',

      'Chinchilla optimizes **training** compute only.',
    ],
    recap: `Pretraining is an exercise in disciplined scaling: clean deduplicated data, Chinchilla-vs-inference compute math, rock-solid numerical stabilizers, and high-MFU distributed parallelism.`,
    code: {
      title: "Pretraining FLOPs & H100 GPU-day estimator",
      language: "python",
      code: `def estimate_h100_days(params_b: float, tokens_b: float, mfu: float = 0.45) -> float:
    flops = 6.0 * (params_b * 1e9) * (tokens_b * 1e9)
    h100_bf16_peak = 989e12  # FLOP/s
    effective_flops_s = h100_bf16_peak * mfu
    return (flops / effective_flops_s) / 86400.0

print(f"1B @ 200B tokens: {estimate_h100_days(1, 200):.1f} H100-days")
print(f"8B @ 2000B tokens: {estimate_h100_days(8, 2000):.1f} H100-days")`,
      explanation: "Translates parameter count, token count, and cluster MFU directly into realistic H100-days.",
    },
    diagram: {
      title: "Data Objectives And Compute — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Web["Raw Web + Code + Books"] --> Clean["Dedup (MinHash) + Quality Filter"]
  Clean --> Mix["Curriculum + Annealing Mix"]
  Mix --> Train["3D Parallel Training (FSDP/TP)"]
  Train --> Mon["Loss Spikes + MFU + Eval Benchmarks"]`,
    },
  },

  "ai-ml-nlp-and-language-models-long-context-models-rope-extension-and-retrieval-trade-offs": {
    intro: `Marketing pages proudly advertise **128K** or **1M token context windows**—yet passing a 100K-token prompt doesn't magically solve retrieval! Extending context requires modifying positional geometry (**RoPE scaling / YaRN**), taming gigantic KV caches, and knowing when **RAG beats long context** (and when long context beats RAG).

| Strategy | Strength | Latency & cost per query | Best use case |
|---|---|---|---|
| Pure Long Context (128K–1M) | Holistic reasoning across an entire repo or book | High TTFT & linear cost (unless prefix-cached!) | Analyzing 1–5 full documents deeply |
| Pure RAG (Top-$k$ chunks) | Scales to 10M+ documents at tiny cost | Fast ($<1$s), tiny token cost | Huge dynamic knowledge bases |
| Hybrid (RAG + Prefix-Cached Long Ctx) | Best of both: narrow corpus $\\to$ full relevant files | Balanced | Production codebases, legal & financial QA |`,
    prereq: `Transformers, RoPE positional embeddings, and KV cache sizing.

| Assumed idea | What you must be able to do | Quick repair if it feels shaky |
|---|---|---|
| RoPE rotation | Know RoPE rotates $(q_{2i}, q_{2i+1})$ by angle $m \\theta_i$ | Dot product $q_m \\cdot k_n$ depends only on $(m - n)$ |
| Effective vs nominal context | Distinguish "accepts 128K" from "reasons accurately at 128K" | Always test multi-needle reasoning, not just 1-needle copy! |`,
    foundations: `### How RoPE Extension Works (NTK-Aware & YaRN)

RoPE encodes position $m$ using frequencies $\\theta_i = b^{-2i/d}$ (originally $b = 10{,}000$). At distances beyond training length, high-frequency angles wrap around wildly and out-of-distribution phase shifts wreck attention.
- **Base Frequency Scaling (ABF)**: Raising base $b$ from $\\!10{,}000 \\to 500{,}000$ (or $\\!10^7$) stretches wavelengths smoothly before short long-context continual pretraining.
- **YaRN (Yet another RoPE extensioN)**: Scales low frequencies (global distance) more than high frequencies (local syntax), preserving local precision while extrapolating 4–16x further.

### Needle-in-a-Haystack vs Real Multi-Hop Reasoning

Finding a single random passcode hidden in 100K tokens (**NIAH**) is an **easy** test—modern models ace it while still failing **RULER / multi-hop synthesis** (combining 4 scattered facts across 100K tokens to spot a contradiction). Always benchmark **effective context length** on multi-fact reasoning!`,
    concepts: [
      {
        title: "Lost-in-the-middle and effective context degradation",
        body: `Even on 128K models, accuracy frequently forms a U-shaped curve: highest when evidence sits at the very start or very end of the prompt, and weakest in the middle—especially when distractors look semantically similar to the true answer.

\`\`\`widget
{"kind":"attention","preset":"decoder"}
\`\`\`

**Predict → Test → Explain.** Examine how softmax spreads weight across all prior keys in the attention lab: as sequence length $T$ grows from 100 to 100,000, the denominator sums over 1,000x more tokens, making sharp retrieval harder unless query-key alignment is crisp.

> **Common traps.** Stuffing an entire 200K-token wiki into every single user message without KV prefix caching! At \$\\!3/1M input tokens, 1,000 queries cost \$600 and wait 10+ seconds per turn—whereas RAG retrieves the exact 3,000 relevant tokens for \$9 and 0.6 s.`,
      },
      {
        title: "Taming long-context memory: Ring Attention, Sliding Window, and KV Quantization",
        body: `To serve 128K–1M contexts without OOMing: **Sliding Window / Hybrid Attention** (interleaving local window layers with global layers) bounds memory; **FP8/INT4 KV-cache quantization** cuts cache VRAM by 2–4x; and **Ring Attention** distributes gigantic sequences across multiple GPUs by passing K/V blocks in a ring.`,
      },
      {
        title: "Long Context vs RAG decision framework",
        body: `Use **Long Context** (ideally with context caching) when the corpus is $<200$K tokens and the question requires **global synthesis** (e.g., "Find all inconsistencies across this 80-page contract"—chunking destroys cross-page links!). Use **RAG** when the corpus is $>1$M tokens, updates every minute, or needs strict per-user ACL filtering.`,
      },
    ],
    worked: [
      {
        title: "Choosing between RAG and Prefix-Cached Long Context for a 150-page manual",
        body: `**Corpus.** One 150-page technical manual (~90,000 tokens), queried 500 times/day by engineers asking both lookup and cross-chapter questions.

**Comparison:**
- **Uncached Long Context**: $500 \\times 90\\text{k} = 45\\text{M}$ input tokens/day (expensive & slow TTFT).
- **Prefix-Cached Long Context**: Cache the 90k manual once; cached tokens cost ~75–90% less and answer cross-chapter synthesis questions cleanly without chunk-boundary bugs!
- **When to switch to RAG**: The moment you have 500 manuals (45M tokens total), use RAG to retrieve the top 2–3 relevant chapters and feed those full sections into the model.`,
      },
      {
        title: 'Extending RoPE from 8K to 128K with NTK-aware base frequency scaling (YaRN)',
        body: `**Problem.** A model pretrained at $T = 8{,}192$ with RoPE base $\\theta = 10{,}000$ sees unseen rotation angles at $T = 32{,}768$ and perplexity explodes from 6.1 to >200!

**Why naive linear interpolation hurts:** Dividing all positions by $s = 16$ compresses high-frequency dimensions too, blurring adjacent-token order (positions 1 and 2 become nearly indistinguishable).

**YaRN / NTK-aware fix:** Increase the RoPE base frequency $\\theta$ (e.g., from $\\!10{,}000 \\to 500{,}000$ as in Llama-3) and interpolate only low-frequency wavelengths while keeping high-frequency local wavelengths intact — followed by just ~0.5% long-context continual pretraining tokens!`,
      },
    ],
    exam: [
      {
        question: "Why does passing a Needle-in-a-Haystack (NIAH) test not guarantee strong 128K-token reasoning?",
        answer: "NIAH only tests copying a single isolated fact; real long-context tasks require tracking, aggregating, and comparing multiple interacting facts across distractors, where effective context length is often much shorter than nominal length.",
      },
      {
        question: "How does YaRN improve over naive linear position interpolation for RoPE?",
        answer: "Naive linear interpolation compresses all frequencies equally, blurring local high-frequency token order. YaRN interpolates low frequencies while preserving high frequencies, retaining sharp local syntax at extended lengths.",
      },
      {
        question: 'When should you use a 1M-token long-context prompt directly versus building a RAG vector index over a 10-million-document enterprise corpus?',
        answer: 'Use **direct long context** when the total knowledge fits cleanly under ~50K–200K tokens and requires global cross-document synthesis (e.g., auditing one 120-page contract or codebase repo). Use **RAG** when the corpus exceeds context limits (millions of docs), updates continuously, requires per-user ACL security filtering, or when per-query cost/TTFT must stay under 1 second.',
      },
    ],
    cheat: [
      "RoPE extension (ABF / YaRN) + long-context continual pretraining unlocks 128K–1M windows.",
      "Nominal context length $\\neq$ effective reasoning length; test multi-hop synthesis, not just 1-needle NIAH.",
      "Long Context wins on global synthesis over <200K tokens (use prefix caching!); RAG wins on huge, fast-changing corpora.",
      "Hybrid pattern: retrieve full relevant documents/sections via RAG rather than tiny fragmented 200-token chunks.",

      'Trap to avoid — Stuffing an entire 200K-token wiki into every single user message without KV prefix caching!',

      'NIAH only tests copying a single isolated fact; real long-context tasks require tracking, aggregating, and comparing multiple interacting facts across.',
    ],
    recap: `Long-context models and RAG are complements, not rivals: understand RoPE scaling and KV cache economics, test effective multi-hop recall, and combine prefix-cached full sections with targeted retrieval.`,
    code: {
      title: "RoPE base frequency scaling (ABF) for long-context wavelengths",
      language: "python",
      code: `import math

def rope_wavelengths(dim: int, base: float) -> tuple[float, float]:
    # Shortest (i=0) and longest (i=dim/2-1) rotational wavelengths in tokens
    theta_max = base ** (-0.0 / dim)
    theta_min = base ** (-(dim - 2) / dim)
    return (2 * math.pi / theta_max, 2 * math.pi / theta_min)

for b in (10_000, 500_000, 10_000_000):
    lo, hi = rope_wavelengths(128, b)
    print(f"base={b:>10,}: min_wave={lo:5.1f} tok, max_wave={hi:>12,.0f} tok")`,
      explanation: "Shows how raising RoPE's base theta stretches the longest rotational wavelength to cover 128K–1M tokens without phase wrap-around.",
    },
    diagram: {
      title: "And Retrieval Trade Offs — System Flow",
      caption: "Visual architecture showing how core components connect end-to-end.",
      mermaid: `flowchart LR
  Query["User Query"] --> Size{"Corpus Size & Task?"}
  Size -->|"<200K + Global Synthesis"| Cache["Prefix-Cached Long Context"]
  Size -->|">1M or Live Data"| RAG["Hybrid RAG -> Top Full Sections"]
  Cache --> LLM["RoPE-Extended LLM"]
  RAG --> LLM`,
    },
  },
};
