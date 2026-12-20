import { useMemo, useState } from 'react';
import { WidgetShell } from './shared';
import type { WidgetSpec } from './types';

/* ── 10. AttentionLab: QK^T/sqrt(dk) Heatmap & Causal Masking ─────────── */
const ATTN_TOKENS = ['The', 'trophy', 'did', 'not', 'fit', 'because', 'it', 'was', 'big'];
// Hand-crafted realistic pre-softmax semantic affinity matrix
const BASE_SCORES: Record<number, number[]> = {
  0: [2.1, 0.9, 0.2, 0.1, 0.2, 0.1, 0.2, 0.1, 0.1],
  1: [0.8, 2.4, 0.4, 0.2, 0.9, 0.3, 1.5, 0.3, 1.4],
  2: [0.2, 0.6, 1.9, 1.4, 1.1, 0.3, 0.4, 0.4, 0.2],
  3: [0.1, 0.3, 1.5, 2.0, 1.4, 0.4, 0.3, 0.2, 0.3],
  4: [0.2, 1.4, 0.8, 1.2, 2.1, 0.6, 0.8, 0.3, 1.2],
  5: [0.1, 0.4, 0.5, 0.6, 1.1, 1.9, 1.2, 0.5, 0.9],
  6: [0.3, 2.9, 0.3, 0.2, 0.8, 0.7, 1.4, 0.6, 2.2], // "it" attends strongly to "trophy" and "big"
  7: [0.1, 0.6, 0.5, 0.3, 0.4, 0.5, 1.5, 1.9, 1.3],
  8: [0.1, 2.2, 0.2, 0.3, 1.1, 0.5, 1.8, 0.9, 2.0],
};

export function AttentionLab({ spec }: { spec: WidgetSpec }) {
  const [queryIdx, setQueryIdx] = useState(6); // "it"
  const [causal, setCausal] = useState(spec.preset !== 'encoder');
  const [scaled, setScaled] = useState(true);
  const [temp, setTemp] = useState(1.0);

  const weights = useMemo(() => {
    const raw = BASE_SCORES[queryIdx] || BASE_SCORES[6];
    const mult = (scaled ? 1 : 4.5) / Math.max(0.25, temp);
    const masked = raw.map((v, k) => (causal && k > queryIdx ? -1e9 : v * mult));
    const maxV = Math.max(...masked);
    const exps = masked.map((v) => (v < -1e8 ? 0 : Math.exp(v - maxV)));
    const sum = exps.reduce((a, b) => a + b, 0) || 1;
    return exps.map((e) => e / sum);
  }, [queryIdx, causal, scaled, temp]);

  return (
    <WidgetShell
      tag="Transformer Self-Attention"
      title="Inspect Q·Kᵀ / √dₖ Attention Weights & Causal Masking"
      subtitle='Click any query token (start with "it"), toggle Decoder/Encoder masking, and adjust softmax temperature.'
      onReset={() => {
        setQueryIdx(6);
        setCausal(spec.preset !== 'encoder');
        setScaled(true);
        setTemp(1.0);
      }}
    >
      <div className="lw-fs-stack">
        <div className="lw-fs-row">
          <button type="button" className={`lw-btn ${causal ? 'is-primary' : ''}`} onClick={() => setCausal((c) => !c)}>
            Causal Mask: {causal ? 'ON (Decoder / GPT)' : 'OFF (Encoder / BERT)'}
          </button>
          <button type="button" className={`lw-btn ${scaled ? 'is-primary' : ''}`} onClick={() => setScaled((s) => !s)}>
            ÷ √dₖ Scaling: {scaled ? 'ON' : 'OFF (Saturated!)'}
          </button>
          <label className="lw-fs-label">
            Temp τ: <strong>{temp.toFixed(2)}</strong>
            <input type="range" min={0.25} max={2.0} step={0.05} value={temp} onChange={(e) => setTemp(Number(e.target.value))} />
          </label>
        </div>

        <div className="lw-fs-row">
          {ATTN_TOKENS.map((tok, i) => (
            <button
              key={i}
              type="button"
              className={`lw-btn ${queryIdx === i ? 'is-primary' : ''}`}
              onClick={() => setQueryIdx(i)}
            >
              {tok}
            </button>
          ))}
        </div>

        <div className="lw-fs-bars">
          {ATTN_TOKENS.map((tok, k) => {
            const w = weights[k];
            const isMasked = causal && k > queryIdx;
            return (
              <div key={k} className="lw-fs-bar-row">
                <span className="lw-fs-bar-label">{tok}</span>
                <div className="lw-fs-bar-track">
                  <div
                    className={`lw-fs-bar-fill ${w > 0.35 ? 'is-ok' : 'is-accent'}`}
                    style={{ width: `${Math.round(w * 100)}%`, opacity: isMasked ? 0.1 : 1 }}
                  />
                </div>
                <span className="lw-fs-bar-val">{isMasked ? '−∞' : `${(w * 100).toFixed(0)}%`}</span>
              </div>
            );
          })}
        </div>

        <div className={`lw-callout ${scaled ? 'is-ok' : 'is-bad'}`}>
          {!scaled
            ? 'Without dividing by √dₖ, dot products grow large and softmax collapses into a near one-hot spike — killing gradients during training.'
            : causal
              ? `Query "${ATTN_TOKENS[queryIdx]}" can only attend to positions 0..${queryIdx}; future tokens are masked to −∞ before softmax so autoregressive training never cheats.`
              : `Bidirectional mode lets "${ATTN_TOKENS[queryIdx]}" see future words like "big" to resolve coreference ("it" → "trophy").`}
        </div>
      </div>
    </WidgetShell>
  );
}

/* ── 11. TokenizationLab: BPE Merges & KV-Cache VRAM Calculator ───────── */
export function TokenizationLab({ spec }: { spec: WidgetSpec }) {
  const initMode = spec.preset === 'kvcache' ? 'kv' : 'bpe';
  const [mode, setMode] = useState<'bpe' | 'kv'>(initMode);
  const [mergeStep, setMergeStep] = useState(0);
  const [ctxK, setCtxK] = useState(32);
  const [attnType, setAttnType] = useState<'mha' | 'gqa'>('gqa');
  const [kvBits, setKvBits] = useState<16 | 8>(16);

  const bpeSteps = [
    { tokens: ['t', 'r', 'a', 'n', 's', 'f', 'o', 'r', 'm', 'e', 'r', 's'], rule: 'Start: UTF-8 byte / character tokens (12 tokens).' },
    { tokens: ['t', 'r', 'an', 's', 'f', 'or', 'm', 'er', 's'], rule: 'Merge frequent bigrams: ("a","n")→"an", ("o","r")→"or", ("e","r")→"er".' },
    { tokens: ['tr', 'ans', 'for', 'm', 'ers'], rule: 'Merge higher-order subwords across the corpus.' },
    { tokens: ['trans', 'form', 'ers'], rule: 'Final BPE subwords (3 tokens): common roots stay whole, rare words split cleanly without <UNK>.' },
  ];

  // 70B-class model: 80 layers, d_head = 128, n_kv_heads = 64 (MHA) vs 8 (GQA)
  const kvGb = useMemo(() => {
    const layers = 80;
    const kvHeads = attnType === 'mha' ? 64 : 8;
    const headDim = 128;
    const bytesPerElem = kvBits / 8;
    const tokens = ctxK * 1024;
    const bytes = 2 * layers * kvHeads * headDim * tokens * bytesPerElem;
    return (bytes / 1e9).toFixed(2);
  }, [ctxK, attnType, kvBits]);

  return (
    <WidgetShell
      tag="Tokenization & Long Context"
      title={mode === 'bpe' ? 'Byte-Pair Encoding (BPE) Subword Merges' : '70B LLM KV-Cache VRAM Calculator (MHA vs GQA)'}
      subtitle="Tokenizers set sequence length; KV-cache sets how many long-context users fit on a GPU."
      onReset={() => {
        setMode(initMode);
        setMergeStep(0);
        setCtxK(32);
        setAttnType('gqa');
        setKvBits(16);
      }}
    >
      <div className="lw-tabs">
        <button type="button" className={`lw-tab ${mode === 'bpe' ? 'is-active' : ''}`} onClick={() => setMode('bpe')}>
          BPE Merges
        </button>
        <button type="button" className={`lw-tab ${mode === 'kv' ? 'is-active' : ''}`} onClick={() => setMode('kv')}>
          KV-Cache Memory
        </button>
      </div>

      {mode === 'bpe' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            {bpeSteps[mergeStep].tokens.map((t, i) => (
              <span key={i} className="lw-pill">{t}</span>
            ))}
          </div>
          <div className="lw-fs-row">
            <button type="button" className="lw-btn" disabled={mergeStep === 0} onClick={() => setMergeStep((s) => Math.max(0, s - 1))}>
              ← Back
            </button>
            <button type="button" className="lw-btn is-primary" disabled={mergeStep === bpeSteps.length - 1} onClick={() => setMergeStep((s) => Math.min(bpeSteps.length - 1, s + 1))}>
              Apply Merge →
            </button>
            <span className="lw-fs-label">step {mergeStep + 1} / {bpeSteps.length}</span>
          </div>
          <div className="lw-callout is-ok">{bpeSteps[mergeStep].rule}</div>
        </div>
      )}

      {mode === 'kv' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Context length: <strong>{ctxK}K tokens</strong>
              <input type="range" min={4} max={128} step={4} value={ctxK} onChange={(e) => setCtxK(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-fs-row">
            <button type="button" className={`lw-btn ${attnType === 'mha' ? 'is-primary' : ''}`} onClick={() => setAttnType('mha')}>
              MHA (64 KV heads)
            </button>
            <button type="button" className={`lw-btn ${attnType === 'gqa' ? 'is-primary' : ''}`} onClick={() => setAttnType('gqa')}>
              GQA (8 KV heads)
            </button>
            <button type="button" className={`lw-btn ${kvBits === 8 ? 'is-primary' : ''}`} onClick={() => setKvBits(kvBits === 16 ? 8 : 16)}>
              KV Precision: FP{kvBits}
            </button>
          </div>
          <div className={`lw-callout ${Number(kvGb) > 20 ? 'is-bad' : 'is-ok'}`}>
            Single-request KV Cache = <strong>{kvGb} GB</strong> (2 × 80 layers × {attnType === 'mha' ? 64 : 8} KV heads × 128 dim × {ctxK}K × {kvBits / 8}B).{' '}
            {attnType === 'gqa' ? 'GQA cuts KV memory 8×, unlocking 8× higher serving concurrency.' : 'MHA explodes memory at long context — this is why modern LLMs adopt GQA or MLA.'}
          </div>
        </div>
      )}
    </WidgetShell>
  );
}

/* ── 12. SamplingLab: Temperature, Top-k & Top-p Nucleus Decoding ─────── */
const LOGITS = [
  { token: 'Paris', z: 4.8 },
  { token: 'Lyon', z: 3.2 },
  { token: 'France', z: 2.7 },
  { token: 'Brussels', z: 1.9 },
  { token: 'bread', z: 0.6 },
];

export function SamplingLab({ spec }: { spec: WidgetSpec }) {
  const [temp, setTemp] = useState(spec.preset === 'creative' ? 1.2 : 0.7);
  const [topP, setTopP] = useState(0.9);

  const dist = useMemo(() => {
    const t = Math.max(0.05, temp);
    const scaled = LOGITS.map((x) => x.z / t);
    const m = Math.max(...scaled);
    const exps = scaled.map((s) => Math.exp(s - m));
    const sum = exps.reduce((a, b) => a + b, 0);
    let cum = 0;
    return LOGITS.map((item, i) => {
      const p = exps[i] / sum;
      const inNucleus = cum < topP || i === 0;
      cum += p;
      return { token: item.token, p, inNucleus };
    });
  }, [temp, topP]);

  return (
    <WidgetShell
      tag="LLM Decoding"
      title='Next-Token Sampling: "The capital of France is ___"'
      subtitle="Adjust Temperature and Top-p (nucleus) to see how deterministic vs creative sampling works."
      onReset={() => {
        setTemp(0.7);
        setTopP(0.9);
      }}
    >
      <div className="lw-fs-stack">
        <div className="lw-fs-row">
          <label className="lw-fs-label">
            Temperature T: <strong>{temp.toFixed(2)}</strong>
            <input type="range" min={0.1} max={1.8} step={0.1} value={temp} onChange={(e) => setTemp(Number(e.target.value))} />
          </label>
          <label className="lw-fs-label">
            Top-p Nucleus: <strong>{topP.toFixed(2)}</strong>
            <input type="range" min={0.5} max={1.0} step={0.05} value={topP} onChange={(e) => setTopP(Number(e.target.value))} />
          </label>
        </div>

        <div className="lw-fs-bars">
          {dist.map((row) => (
            <div key={row.token} className="lw-fs-bar-row">
              <span className="lw-fs-bar-label">{row.token}</span>
              <div className="lw-fs-bar-track">
                <div
                  className={`lw-fs-bar-fill ${row.inNucleus ? 'is-ok' : ''}`}
                  style={{ width: `${Math.max(2, Math.round(row.p * 100))}%`, opacity: row.inNucleus ? 1 : 0.25 }}
                />
              </div>
              <span className="lw-fs-bar-val">{(row.p * 100).toFixed(1)}%{row.inNucleus ? '' : ' (cut)'}</span>
            </div>
          ))}
        </div>

        <div className={`lw-callout ${temp > 1.3 ? 'is-bad' : 'is-ok'}`}>
          {temp <= 0.3
            ? 'Near-greedy decoding: sharp peak on "Paris" — ideal for JSON extraction, SQL, and factual QA.'
            : temp <= 1.1
              ? 'Balanced distribution: Top-p dynamically trims the low-probability tail ("bread") before sampling.'
              : 'High temperature flattens logits, giving nonsense tail tokens real probability mass unless Top-p clips them.'}
        </div>
      </div>
    </WidgetShell>
  );
}

/* ── 13. RagPipelineLab: Dense vs BM25 vs Hybrid RRF + Reranking ──────── */
export function RagPipelineLab({ spec }: { spec: WidgetSpec }) {
  const [strategy, setStrategy] = useState<'dense' | 'bm25' | 'hybrid'>(
    spec.preset === 'hybrid' ? 'hybrid' : 'dense'
  );
  const [rerank, setRerank] = useState(true);
  const [chunkTokens, setChunkTokens] = useState(384);
  const [overlapPct, setOverlapPct] = useState(15);

  const metrics = useMemo(() => {
    const base =
      strategy === 'dense'
        ? { recallExact: 54, recallSem: 91, latency: 38, note: 'Dense embeddings excel on paraphrases ("reset password" → "credential recovery") but miss exact error codes like ERR_4091.' }
        : strategy === 'bm25'
          ? { recallExact: 96, recallSem: 48, latency: 14, note: 'BM25 lexical search nails exact SKUs, function names, and IDs, but misses synonyms completely.' }
          : { recallExact: 95, recallSem: 93, latency: 46, note: 'Hybrid BM25 + Dense fused with Reciprocal Rank Fusion (RRF) captures both exact identifiers and semantic intent.' };
    // Tiny chunks fragment sentences; huge chunks dilute embedding specificity.
    const chunkPenalty = chunkTokens < 200 ? -11 : chunkTokens > 640 ? -9 : 0;
    const overlapBonus = overlapPct >= 10 && overlapPct <= 20 ? 2 : overlapPct === 0 ? -4 : -1;
    const bonus = rerank ? 5 : 0;
    const recallExact = Math.max(30, Math.min(99, base.recallExact + Math.round(chunkPenalty * 0.5) + overlapBonus));
    const recallSem = Math.max(30, Math.min(99, base.recallSem + chunkPenalty + overlapBonus));
    return {
      ...base,
      recallExact,
      recallSem,
      precision5: Math.max(25, Math.min(99, Math.round((recallExact + recallSem) / 2) + bonus - 8)),
      latency: base.latency + (rerank ? 55 : 0) + Math.round(chunkTokens / 64),
    };
  }, [strategy, rerank, chunkTokens, overlapPct]);

  return (
    <WidgetShell
      tag="Retrieval-Augmented Generation"
      title='RAG Retrieval Lab: Query "Fix ERR_4091 on checkout retry"'
      subtitle="Tune chunk size, overlap, retrieval mode, and cross-encoder reranking to maximize Recall@5."
      onReset={() => {
        setStrategy('dense');
        setRerank(true);
        setChunkTokens(384);
        setOverlapPct(15);
      }}
    >
      <div className="lw-fs-stack">
        <div className="lw-fs-row">
          <button type="button" className={`lw-btn ${strategy === 'dense' ? 'is-primary' : ''}`} onClick={() => setStrategy('dense')}>
            Dense Vector Only
          </button>
          <button type="button" className={`lw-btn ${strategy === 'bm25' ? 'is-primary' : ''}`} onClick={() => setStrategy('bm25')}>
            BM25 Lexical Only
          </button>
          <button type="button" className={`lw-btn ${strategy === 'hybrid' ? 'is-primary' : ''}`} onClick={() => setStrategy('hybrid')}>
            Hybrid (BM25 + Dense RRF)
          </button>
          <button type="button" className={`lw-btn ${rerank ? 'is-primary' : ''}`} onClick={() => setRerank((r) => !r)}>
            Cross-Encoder Rerank: {rerank ? 'ON' : 'OFF'}
          </button>
        </div>
        <div className="lw-fs-row">
          <label className="lw-fs-label">
            Chunk Size: <strong>{chunkTokens} tok</strong>
            <input type="range" min={128} max={1024} step={64} value={chunkTokens} onChange={(e) => setChunkTokens(Number(e.target.value))} />
          </label>
          <label className="lw-fs-label">
            Overlap: <strong>{overlapPct}%</strong>
            <input type="range" min={0} max={30} step={5} value={overlapPct} onChange={(e) => setOverlapPct(Number(e.target.value))} />
          </label>
        </div>

        <div className="lw-fs-grid4">
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">Exact-Code Recall</div>
            <div className="lw-fs-card-v">{metrics.recallExact}%</div>
          </div>
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">Semantic Recall</div>
            <div className="lw-fs-card-v">{metrics.recallSem}%</div>
          </div>
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">Top-5 Precision</div>
            <div className="lw-fs-card-v">{metrics.precision5}%</div>
          </div>
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">Retrieval p95</div>
            <div className="lw-fs-card-v">{metrics.latency} ms</div>
          </div>
        </div>

        <div className={`lw-callout ${strategy === 'hybrid' ? 'is-ok' : 'is-bad'}`}>
          {metrics.note} {rerank ? 'Cross-encoder reranking inspects query+chunk jointly to push the exact evidence into the top 3 slots.' : 'Without reranking, noisy top-k chunks dilute LLM groundedness.'}
        </div>
      </div>
    </WidgetShell>
  );
}

/* ── 14. FineTuneLab: Full FT vs LoRA vs QLoRA VRAM & DPO Alignment ───── */
export function FineTuneLab({ spec }: { spec: WidgetSpec }) {
  const [method, setMethod] = useState<'full' | 'lora' | 'qlora'>(
    spec.preset === 'qlora' ? 'qlora' : 'lora'
  );
  const [rank, setRank] = useState(16);

  // 8B model memory estimates (weights + gradients + AdamW states)
  const mem = useMemo(() => {
    if (method === 'full') {
      return {
        weights: 16,
        optGrad: 96,
        total: 112,
        trainablePct: '100%',
        gpu: '2× 80GB H100 (or 4× 40GB A100)',
      };
    }
    const trainableRatio = (rank / 16) * 0.45;
    const optGrad = +(0.6 * (rank / 16)).toFixed(1);
    const weights = method === 'qlora' ? 4.8 : 16.0;
    const total = +(weights + optGrad + 2.5).toFixed(1);
    return {
      weights,
      optGrad,
      total,
      trainablePct: `${trainableRatio.toFixed(2)}%`,
      gpu: total <= 16 ? 'Single 16–24GB consumer GPU' : 'Single 24–40GB GPU',
    };
  }, [method, rank]);

  return (
    <WidgetShell
      tag="Fine-Tuning & Alignment"
      title="8B LLM Training Memory: Full Fine-Tuning vs LoRA vs QLoRA"
      subtitle="Optimizer states (AdamW 8B × 12 bytes) dominate training VRAM — freezing base weights unlocks single-GPU adaptation."
      onReset={() => {
        setMethod('lora');
        setRank(16);
      }}
    >
      <div className="lw-fs-stack">
        <div className="lw-fs-row">
          <button type="button" className={`lw-btn ${method === 'full' ? 'is-primary' : ''}`} onClick={() => setMethod('full')}>
            Full Fine-Tune (BF16)
          </button>
          <button type="button" className={`lw-btn ${method === 'lora' ? 'is-primary' : ''}`} onClick={() => setMethod('lora')}>
            LoRA (BF16 Base)
          </button>
          <button type="button" className={`lw-btn ${method === 'qlora' ? 'is-primary' : ''}`} onClick={() => setMethod('qlora')}>
            QLoRA (4-bit NF4 Base)
          </button>
        </div>

        {method !== 'full' && (
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Adapter Rank r: <strong>{rank}</strong>
              <input type="range" min={4} max={64} step={4} value={rank} onChange={(e) => setRank(Number(e.target.value))} />
            </label>
          </div>
        )}

        <div className="lw-fs-grid4">
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">Base Weights</div>
            <div className="lw-fs-card-v">{mem.weights} GB</div>
          </div>
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">Adam + Grads</div>
            <div className="lw-fs-card-v">{mem.optGrad} GB</div>
          </div>
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">Trainable Params</div>
            <div className="lw-fs-card-v">{mem.trainablePct}</div>
          </div>
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">Est. Total VRAM</div>
            <div className="lw-fs-card-v">{mem.total} GB</div>
          </div>
        </div>

        <div className="lw-callout is-ok">
          Hardware fit: <strong>{mem.gpu}</strong>. LoRA decomposes ΔW = B·A into low-rank matrices so AdamW only tracks moments for {mem.trainablePct} of parameters.
        </div>
      </div>
    </WidgetShell>
  );
}
