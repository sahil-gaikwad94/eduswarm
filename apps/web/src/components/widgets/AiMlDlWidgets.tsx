import { useMemo, useState } from 'react';
import { WidgetShell } from './shared';
import type { WidgetSpec } from './types';

/* ── 5. MlMetricsLab: Threshold, Confusion Matrix & Imbalanced Cost ───── */
export function MlMetricsLab({ spec }: { spec: WidgetSpec }) {
  const [threshold, setThreshold] = useState(spec.preset === 'cost' ? 0.25 : 0.5);
  const [fnCost, setFnCost] = useState(500);
  const [fpCost, setFpCost] = useState(15);

  // Realistic 1,000-transaction score distribution (20 actual fraud = 2%, 980 legit)
  const stats = useMemo(() => {
    const t = threshold;
    const tp = Math.max(1, Math.min(20, Math.round(20 * (1 - Math.pow(t, 1.8)))));
    const fn = 20 - tp;
    const fp = Math.max(0, Math.min(980, Math.round(980 * Math.pow(1 - t, 3.6))));
    const tn = 980 - fp;
    const prec = tp / Math.max(1, tp + fp);
    const rec = tp / 20;
    const f1 = (2 * prec * rec) / Math.max(0.0001, prec + rec);
    const acc = (tp + tn) / 1000;
    const totalCost = fn * fnCost + fp * fpCost;
    return {
      tp,
      fn,
      fp,
      tn,
      prec: (prec * 100).toFixed(1),
      rec: (rec * 100).toFixed(1),
      f1: (f1 * 100).toFixed(1),
      acc: (acc * 100).toFixed(1),
      totalCost,
    };
  }, [threshold, fnCost, fpCost]);

  return (
    <WidgetShell
      tag="Evaluation & Imbalance"
      title="Decision Threshold, Precision-Recall & Expected Cost"
      subtitle="On 2% fraud data, a dummy model scores 98% accuracy. Tune the threshold for business cost."
      onReset={() => {
        setThreshold(0.5);
        setFnCost(500);
        setFpCost(15);
      }}
    >
      <div className="lw-fs-stack">
        <div className="lw-fs-row">
          <label className="lw-fs-label">
            Probability Threshold τ: <strong>{threshold.toFixed(2)}</strong>
            <input type="range" min={0.1} max={0.9} step={0.05} value={threshold} onChange={(e) => setThreshold(Number(e.target.value))} />
          </label>
          <label className="lw-fs-label">
            Missed Fraud Cost ($FN): <strong>${fnCost}</strong>
            <input type="range" min={50} max={1000} step={50} value={fnCost} onChange={(e) => setFnCost(Number(e.target.value))} />
          </label>
        </div>

        <div className="lw-fs-grid4">
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">TP / FN</div>
            <div className="lw-fs-card-v">{stats.tp} / {stats.fn}</div>
          </div>
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">FP / TN</div>
            <div className="lw-fs-card-v">{stats.fp} / {stats.tn}</div>
          </div>
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">Precision / Recall</div>
            <div className="lw-fs-card-v">{stats.prec}% / {stats.rec}%</div>
          </div>
          <div className="lw-fs-card">
            <div className="lw-fs-card-k">Expected Cost</div>
            <div className="lw-fs-card-v">${stats.totalCost.toLocaleString()}</div>
          </div>
        </div>

        <div className={`lw-callout ${stats.totalCost < 4000 ? 'is-ok' : 'is-bad'}`}>
          Accuracy stays high ({stats.acc}%) even when recall collapses. Lowering τ catches more fraud (cutting ${fnCost} FN losses) until false-alarm friction (${fpCost}/FP) outweighs it. Optimal F1 here: <strong>{stats.f1}%</strong>.
        </div>
      </div>
    </WidgetShell>
  );
}

/* ── 6. TreesEnsembleLab: Gini Split, Bagging vs Boosting & Bias-Variance ─ */
export function TreesEnsembleLab({ spec }: { spec: WidgetSpec }) {
  const initMode = spec.preset === 'boost' ? 'boost' : 'split';
  const [mode, setMode] = useState<'split' | 'boost'>(initMode);
  const [splitAt, setSplitAt] = useState(5);
  const [nTrees, setNTrees] = useState(50);
  const [algo, setAlgo] = useState<'rf' | 'gbdt'>('gbdt');

  // 10 sorted points: labels [0,0,0,0,1, 0,1,1,1,1]
  const labels = [0, 0, 0, 0, 1, 0, 1, 1, 1, 1];
  const giniStats = useMemo(() => {
    const gini = (arr: number[]) => {
      if (!arr.length) return 0;
      const p = arr.filter((x) => x === 1).length / arr.length;
      return 1 - p * p - (1 - p) * (1 - p);
    };
    const left = labels.slice(0, splitAt);
    const right = labels.slice(splitAt);
    const parentG = gini(labels);
    const weightedG = (left.length / labels.length) * gini(left) + (right.length / labels.length) * gini(right);
    return {
      parentG: parentG.toFixed(3),
      weightedG: weightedG.toFixed(3),
      gain: (parentG - weightedG).toFixed(3),
      leftPos: left.filter((x) => x === 1).length,
      leftN: left.length,
      rightPos: right.filter((x) => x === 1).length,
      rightN: right.length,
    };
  }, [splitAt]);

  const ensembleStats = useMemo(() => {
    if (algo === 'rf') {
      const trainErr = Math.max(0.04, 0.14 - nTrees * 0.0005);
      const valErr = Math.max(0.11, 0.24 - Math.log2(nTrees + 1) * 0.018);
      return {
        train: (trainErr * 100).toFixed(1),
        val: (valErr * 100).toFixed(1),
        note: 'Random Forest averages deep decorrelated trees in parallel: adding trees cuts variance and plateaus safely without overfitting.',
      };
    }
    const trainErr = Math.max(0.005, 0.22 * Math.exp(-nTrees / 45));
    const overfit = Math.max(0, (nTrees - 90) * 0.0008);
    const valErr = Math.max(0.075, 0.24 * Math.exp(-nTrees / 32) + 0.065) + overfit;
    return {
      train: (trainErr * 100).toFixed(1),
      val: (valErr * 100).toFixed(1),
      note:
        nTrees > 100
          ? 'Gradient Boosting fits sequential residuals: past ~100 trees without shrinkage/early stopping, it starts memorizing noise and validation error ticks up.'
          : 'Gradient Boosting slashes bias by fitting each shallow tree to the negative gradient (residuals) of previous trees.',
    };
  }, [algo, nTrees]);

  return (
    <WidgetShell
      tag="Classical ML & Ensembles"
      title={mode === 'split' ? 'Decision Tree Gini Impurity & Information Gain' : 'Random Forest (Bagging) vs Gradient Boosting (XGBoost)'}
      subtitle="See how greedy splits partition data and why bagging fights variance while boosting fights bias."
      onReset={() => {
        setMode(initMode);
        setSplitAt(5);
        setNTrees(50);
        setAlgo('gbdt');
      }}
    >
      <div className="lw-tabs">
        <button type="button" className={`lw-tab ${mode === 'split' ? 'is-active' : ''}`} onClick={() => setMode('split')}>
          Tree Split (Gini)
        </button>
        <button type="button" className={`lw-tab ${mode === 'boost' ? 'is-active' : ''}`} onClick={() => setMode('boost')}>
          Bagging vs Boosting
        </button>
      </div>

      {mode === 'split' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Split after sample #{splitAt}:
              <input type="range" min={1} max={9} value={splitAt} onChange={(e) => setSplitAt(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-fs-grid3">
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Left Child</div>
              <div className="lw-fs-card-v">{giniStats.leftPos}/{giniStats.leftN} pos</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Right Child</div>
              <div className="lw-fs-card-v">{giniStats.rightPos}/{giniStats.rightN} pos</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Impurity Gain ΔG</div>
              <div className="lw-fs-card-v">{giniStats.gain}</div>
            </div>
          </div>
          <div className="lw-callout is-ok">
            Parent Gini = {giniStats.parentG} → Weighted Child Gini = {giniStats.weightedG}. CART scans every candidate threshold and picks the cut maximizing ΔG.
          </div>
        </div>
      )}

      {mode === 'boost' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <button type="button" className={`lw-btn ${algo === 'rf' ? 'is-primary' : ''}`} onClick={() => setAlgo('rf')}>
              Random Forest (Parallel Bagging)
            </button>
            <button type="button" className={`lw-btn ${algo === 'gbdt' ? 'is-primary' : ''}`} onClick={() => setAlgo('gbdt')}>
              GBDT / XGBoost (Sequential Boosting)
            </button>
          </div>
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Number of trees: <strong>{nTrees}</strong>
              <input type="range" min={5} max={200} step={5} value={nTrees} onChange={(e) => setNTrees(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-fs-grid3">
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Train Error</div>
              <div className="lw-fs-card-v">{ensembleStats.train}%</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Validation Error</div>
              <div className="lw-fs-card-v">{ensembleStats.val}%</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Primary Target</div>
              <div className="lw-fs-card-v">{algo === 'rf' ? 'Variance' : 'Bias'}</div>
            </div>
          </div>
          <div className={`lw-callout ${algo === 'gbdt' && nTrees > 100 ? 'is-bad' : 'is-ok'}`}>
            {ensembleStats.note}
          </div>
        </div>
      )}
    </WidgetShell>
  );
}

/* ── 7. BackpropLab: Autograd Chain Rule & Deep Gradient Flow ─────────── */
export function BackpropLab({ spec }: { spec: WidgetSpec }) {
  const initMode = spec.preset === 'depth' ? 'depth' : 'chain';
  const [mode, setMode] = useState<'chain' | 'depth'>(initMode);
  const [w, setW] = useState(0.8);
  const [x] = useState(2.0);
  const [yTrue] = useState(1.0);
  const [depth, setDepth] = useState(16);
  const [act, setAct] = useState<'sigmoid' | 'relu' | 'resnorm'>('sigmoid');

  const fwd = useMemo(() => {
    const z = w * x;
    const yHat = 1 / (1 + Math.exp(-z));
    const loss = 0.5 * (yHat - yTrue) ** 2;
    const dL_dy = yHat - yTrue;
    const dy_dz = yHat * (1 - yHat);
    const dL_dw = dL_dy * dy_dz * x;
    return {
      z: z.toFixed(2),
      yHat: yHat.toFixed(3),
      loss: loss.toFixed(4),
      dL_dy: dL_dy.toFixed(3),
      dy_dz: dy_dz.toFixed(3),
      dL_dw: dL_dw.toFixed(4),
    };
  }, [w, x, yTrue]);

  const gradNorm = useMemo(() => {
    if (act === 'sigmoid') return Math.pow(0.25, depth);
    if (act === 'relu') return Math.pow(0.82, depth);
    return 0.96;
  }, [act, depth]);

  return (
    <WidgetShell
      tag="Deep Learning Internals"
      title={mode === 'chain' ? 'Reverse-Mode Autograd: Exact Chain Rule Step-by-Step' : 'Why Residual Connections & Normalization Rescue Deep Gradients'}
      subtitle="Backpropagation is just multiplying local Jacobians backward from the scalar loss."
      onReset={() => {
        setMode(initMode);
        setW(0.8);
        setDepth(16);
        setAct('sigmoid');
      }}
    >
      <div className="lw-tabs">
        <button type="button" className={`lw-tab ${mode === 'chain' ? 'is-active' : ''}`} onClick={() => setMode('chain')}>
          Autograd Graph
        </button>
        <button type="button" className={`lw-tab ${mode === 'depth' ? 'is-active' : ''}`} onClick={() => setMode('depth')}>
          Vanishing Gradients
        </button>
      </div>

      {mode === 'chain' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Weight w (x = 2.0, target y = 1.0): <strong>{w.toFixed(2)}</strong>
              <input type="range" min={-2.5} max={2.5} step={0.1} value={w} onChange={(e) => setW(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-fs-grid4">
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">z = w·x</div>
              <div className="lw-fs-card-v">{fwd.z}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">ŷ = σ(z)</div>
              <div className="lw-fs-card-v">{fwd.yHat}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">σ&apos;(z) local grad</div>
              <div className="lw-fs-card-v">{fwd.dy_dz}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">∂L/∂w</div>
              <div className="lw-fs-card-v">{fwd.dL_dw}</div>
            </div>
          </div>
          <div className="lw-callout is-ok">
            Chain rule: ∂L/∂w = (ŷ − y) · σ&apos;(z) · x = ({fwd.dL_dy}) · ({fwd.dy_dz}) · 2.0 = <strong>{fwd.dL_dw}</strong>. Notice σ&apos;(z) peaks at 0.25 and shrinks toward 0 when |w| is large!
          </div>
        </div>
      )}

      {mode === 'depth' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <button type="button" className={`lw-btn ${act === 'sigmoid' ? 'is-primary' : ''}`} onClick={() => setAct('sigmoid')}>
              Plain Sigmoid
            </button>
            <button type="button" className={`lw-btn ${act === 'relu' ? 'is-primary' : ''}`} onClick={() => setAct('relu')}>
              Plain ReLU
            </button>
            <button type="button" className={`lw-btn ${act === 'resnorm' ? 'is-primary' : ''}`} onClick={() => setAct('resnorm')}>
              Pre-LN + Residual Skip (x + F(x))
            </button>
          </div>
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Network depth L: <strong>{depth} layers</strong>
              <input type="range" min={2} max={48} step={2} value={depth} onChange={(e) => setDepth(Number(e.target.value))} />
            </label>
          </div>
          <div className={`lw-callout ${gradNorm < 0.01 ? 'is-bad' : 'is-ok'}`}>
            Layer-1 gradient magnitude after {depth} layers: <strong>{gradNorm < 0.0001 ? gradNorm.toExponential(2) : gradNorm.toFixed(4)}</strong>.{' '}
            {act === 'sigmoid'
              ? 'Multiplying ≤0.25 at every layer kills early-layer learning exponentially fast.'
              : act === 'relu'
                ? 'ReLU avoids saturation on positive inputs, yet deep plain stacks still suffer covariate shift and dying units.'
                : 'The identity skip path contributes +1 directly to the Jacobian (I + ∂F/∂x), giving gradients an unobstructed highway to layer 1.'}
          </div>
        </div>
      )}
    </WidgetShell>
  );
}

/* ── 8. ConvVisionLab: Conv2D Shape, YOLO IoU/NMS & ViT Patch Cost ────── */
export function ConvVisionLab({ spec }: { spec: WidgetSpec }) {
  const initMode = spec.preset === 'yolo' ? 'yolo' : spec.preset === 'vit' ? 'vit' : 'conv';
  const [mode, setMode] = useState<'conv' | 'yolo' | 'vit'>(initMode);
  const [inputH, setInputH] = useState(224);
  const [kernel, setKernel] = useState(3);
  const [stride, setStride] = useState(2);
  const [padding, setPadding] = useState(1);
  const [overlap, setOverlap] = useState(0.65);
  const [patchSize, setPatchSize] = useState(16);

  const outH = Math.floor((inputH + 2 * padding - kernel) / stride) + 1;
  const vitPatches = Math.pow(Math.floor(224 / patchSize), 2);
  const vitAttnOps = (vitPatches * vitPatches).toLocaleString();

  return (
    <WidgetShell
      tag="Computer Vision"
      title={
        mode === 'conv'
          ? 'Conv2D Spatial Output Shape & Receptive Field'
          : mode === 'yolo'
            ? 'Object Detection: IoU Overlap & Non-Max Suppression'
            : 'Vision Transformer (ViT) Patch Size vs O(N²) Attention'
      }
      subtitle="Master spatial dimensions, detection thresholds, and patch tokenization trade-offs."
      onReset={() => {
        setMode(initMode);
        setInputH(224);
        setKernel(3);
        setStride(2);
        setPadding(1);
        setOverlap(0.65);
        setPatchSize(16);
      }}
    >
      <div className="lw-tabs">
        <button type="button" className={`lw-tab ${mode === 'conv' ? 'is-active' : ''}`} onClick={() => setMode('conv')}>
          Conv2D Shape
        </button>
        <button type="button" className={`lw-tab ${mode === 'yolo' ? 'is-active' : ''}`} onClick={() => setMode('yolo')}>
          YOLO IoU / NMS
        </button>
        <button type="button" className={`lw-tab ${mode === 'vit' ? 'is-active' : ''}`} onClick={() => setMode('vit')}>
          ViT Patches
        </button>
      </div>

      {mode === 'conv' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Kernel K: <strong>{kernel}×{kernel}</strong>
              <input type="range" min={1} max={7} step={2} value={kernel} onChange={(e) => setKernel(Number(e.target.value))} />
            </label>
            <label className="lw-fs-label">
              Stride S: <strong>{stride}</strong>
              <input type="range" min={1} max={4} value={stride} onChange={(e) => setStride(Number(e.target.value))} />
            </label>
            <label className="lw-fs-label">
              Padding P: <strong>{padding}</strong>
              <input type="range" min={0} max={3} value={padding} onChange={(e) => setPadding(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-callout is-ok">
            ⌊({inputH} + 2·{padding} − {kernel}) / {stride}⌋ + 1 = <strong>{outH} × {outH}</strong> feature map.
            {stride === 2 ? ' Stride 2 halves spatial resolution without needing a separate pooling layer.' : ''}
          </div>
        </div>
      )}

      {mode === 'yolo' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Box A / Box B IoU overlap: <strong>{overlap.toFixed(2)}</strong> (NMS threshold = 0.50)
              <input type="range" min={0.1} max={0.95} step={0.05} value={overlap} onChange={(e) => setOverlap(Number(e.target.value))} />
            </label>
          </div>
          <div className={`lw-callout ${overlap >= 0.5 ? 'is-ok' : 'is-bad'}`}>
            {overlap >= 0.5
              ? `IoU ${overlap.toFixed(2)} ≥ 0.50: NMS suppresses the lower-confidence duplicate box, keeping one crisp detection.`
              : `IoU ${overlap.toFixed(2)} < 0.50: Both boxes survive NMS (needed for crowded scenes where two people stand side-by-side).`}
          </div>
        </div>
      )}

      {mode === 'vit' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            {[8, 14, 16, 32].map((p) => (
              <button key={p} type="button" className={`lw-btn ${patchSize === p ? 'is-primary' : ''}`} onClick={() => setPatchSize(p)}>
                Patch {p}×{p}
              </button>
            ))}
          </div>
          <div className="lw-fs-grid3">
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Image Tokens N</div>
              <div className="lw-fs-card-v">{vitPatches}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Attention Pairs (N²)</div>
              <div className="lw-fs-card-v">{vitAttnOps}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Detail vs Speed</div>
              <div className="lw-fs-card-v">{patchSize <= 14 ? 'Fine detail / heavy' : 'Fast / coarser'}</div>
            </div>
          </div>
          <div className="lw-callout is-ok">
            Halving patch size (16→8) quadruples token count N and multiplies self-attention compute by 16×!
          </div>
        </div>
      )}
    </WidgetShell>
  );
}

/* ── 9. DiffusionLab: Noise Schedule, CFG Scale & CLIP Grounding ──────── */
export function DiffusionLab({ spec }: { spec: WidgetSpec }) {
  const [stepT, setStepT] = useState(spec.preset === 'cfg' ? 250 : 500);
  const [cfg, setCfg] = useState(7.5);

  const signalPct = Math.round(Math.cos(((stepT / 1000) * Math.PI) / 2) ** 2 * 100);
  const noisePct = 100 - signalPct;

  return (
    <WidgetShell
      tag="Generative Vision & Multimodal"
      title="Diffusion Noise Schedule (t) & Classifier-Free Guidance (CFG)"
      subtitle="Watch how forward diffusion destroys signal and how CFG steers reverse denoising toward the prompt."
      onReset={() => {
        setStepT(500);
        setCfg(7.5);
      }}
    >
      <div className="lw-fs-stack">
        <div className="lw-fs-row">
          <label className="lw-fs-label">
            Diffusion timestep t: <strong>{stepT} / 1000</strong>
            <input type="range" min={0} max={1000} step={25} value={stepT} onChange={(e) => setStepT(Number(e.target.value))} />
          </label>
          <label className="lw-fs-label">
            CFG guidance scale w: <strong>{cfg.toFixed(1)}</strong>
            <input type="range" min={1} max={15} step={0.5} value={cfg} onChange={(e) => setCfg(Number(e.target.value))} />
          </label>
        </div>

        <div className="lw-fs-bars">
          <div className="lw-fs-bar-row">
            <span className="lw-fs-bar-label">Clean Signal √ᾱₜ</span>
            <div className="lw-fs-bar-track"><div className="lw-fs-bar-fill is-ok" style={{ width: `${signalPct}%` }} /></div>
            <span className="lw-fs-bar-val">{signalPct}%</span>
          </div>
          <div className="lw-fs-bar-row">
            <span className="lw-fs-bar-label">Gaussian Noise ε</span>
            <div className="lw-fs-bar-track"><div className="lw-fs-bar-fill is-accent" style={{ width: `${noisePct}%` }} /></div>
            <span className="lw-fs-bar-val">{noisePct}%</span>
          </div>
        </div>

        <div className={`lw-callout ${cfg > 11 ? 'is-bad' : 'is-ok'}`}>
          <strong>Reverse phase ({stepT > 700 ? 'Global layout' : stepT > 250 ? 'Object structure' : 'Fine textures'}):</strong>{' '}
          {cfg < 2.5
            ? 'Low CFG (w < 2.5): high diversity, weak prompt adherence.'
            : cfg <= 9.5
              ? 'Sweet-spot CFG (w = 5–9): crisp prompt alignment via ε_uncond + w·(ε_cond − ε_uncond).'
              : 'High CFG (w > 11): oversaturated colors and brittle artifacts from over-extrapolating the conditional direction.'}
        </div>
      </div>
    </WidgetShell>
  );
}
