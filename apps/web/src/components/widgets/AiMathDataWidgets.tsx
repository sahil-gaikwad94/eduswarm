import { useMemo, useState } from 'react';
import { WidgetShell } from './shared';
import type { WidgetSpec } from './types';

/* ── 1. TensorOpsLab: Vectorization, Broadcasting & Columnar I/O ─────── */
export function TensorOpsLab({ spec }: { spec: WidgetSpec }) {
  const initMode =
    spec.preset === 'broadcast' ? 'broadcast' : spec.preset === 'parquet' ? 'parquet' : 'vector';
  const [mode, setMode] = useState<'vector' | 'broadcast' | 'parquet'>(initMode);
  const [rows, setRows] = useState(1_000_000);
  const [shapeA, setShapeA] = useState<'3x4' | '3x1' | '4x3'>('3x4');
  const [shapeB, setShapeB] = useState<'1x4' | '4' | '3x1' | '2x4'>('1x4');
  const [colsSelected, setColsSelected] = useState(2);

  const vecBench = useMemo(() => {
    const scale = rows / 1_000_000;
    return {
      pyLoopMs: Math.round(420 * scale),
      numpyMs: +(6.4 * scale).toFixed(1),
      polarsMs: +(2.1 * scale).toFixed(1),
    };
  }, [rows]);

  const broadcastCheck = useMemo(() => {
    const parse = (s: string) => s.split('x').map(Number);
    const a = parse(shapeA);
    const b = parse(shapeB);
    const len = Math.max(a.length, b.length);
    const pa = [...Array(len - a.length).fill(1), ...a];
    const pb = [...Array(len - b.length).fill(1), ...b];
    const out: number[] = [];
    for (let i = 0; i < len; i++) {
      if (pa[i] === pb[i] || pa[i] === 1 || pb[i] === 1) {
        out.push(Math.max(pa[i], pb[i]));
      } else {
        return {
          ok: false,
          pa,
          pb,
          msg: `Dimension ${i} mismatch: ${pa[i]} vs ${pb[i]} (neither is 1). Raises ValueError: operands could not be broadcast together.`,
        };
      }
    }
    return {
      ok: true,
      pa,
      pb,
      out: out.join(' × '),
      msg: `Right-aligned shapes (${pa.join(',')}) and (${pb.join(',')}) broadcast with zero memory copies to (${out.join(',')}).`,
    };
  }, [shapeA, shapeB]);

  const ioStats = useMemo(() => {
    const totalCols = 40;
    const csvMb = 1280;
    const parquetMb = Math.round((csvMb / 5.2) * (colsSelected / totalCols));
    return { csvMb, parquetMb, speedup: +(csvMb / Math.max(1, parquetMb)).toFixed(1) };
  }, [colsSelected]);

  return (
    <WidgetShell
      tag="Array & Data Compute"
      title={
        mode === 'vector'
          ? 'Python Loops vs Contiguous SIMD Vectorization'
          : mode === 'broadcast'
            ? 'NumPy & PyTorch Broadcasting Shape Checker'
            : 'Row-Oriented CSV vs Columnar Parquet Projection'
      }
      subtitle="See why memory layout, stride-0 broadcasting, and columnar reads dominate real AI workloads."
      onReset={() => {
        setMode(initMode);
        setRows(1_000_000);
        setShapeA('3x4');
        setShapeB('1x4');
        setColsSelected(2);
      }}
    >
      <div className="lw-tabs">
        <button type="button" className={`lw-tab ${mode === 'vector' ? 'is-active' : ''}`} onClick={() => setMode('vector')}>
          Vectorization
        </button>
        <button type="button" className={`lw-tab ${mode === 'broadcast' ? 'is-active' : ''}`} onClick={() => setMode('broadcast')}>
          Broadcasting
        </button>
        <button type="button" className={`lw-tab ${mode === 'parquet' ? 'is-active' : ''}`} onClick={() => setMode('parquet')}>
          Parquet vs CSV
        </button>
      </div>

      {mode === 'vector' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Elements: <strong>{(rows / 1_000_000).toFixed(1)}M floats</strong>
              <input type="range" min={500_000} max={5_000_000} step={500_000} value={rows} onChange={(e) => setRows(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-fs-bars">
            <div className="lw-fs-bar-row">
              <span className="lw-fs-bar-label">Python for-loop</span>
              <div className="lw-fs-bar-track"><div className="lw-fs-bar-fill is-bad" style={{ width: '100%' }} /></div>
              <span className="lw-fs-bar-val">{vecBench.pyLoopMs} ms</span>
            </div>
            <div className="lw-fs-bar-row">
              <span className="lw-fs-bar-label">NumPy C/SIMD</span>
              <div className="lw-fs-bar-track"><div className="lw-fs-bar-fill is-ok" style={{ width: `${Math.max(4, (vecBench.numpyMs / vecBench.pyLoopMs) * 100)}%` }} /></div>
              <span className="lw-fs-bar-val">{vecBench.numpyMs} ms</span>
            </div>
            <div className="lw-fs-bar-row">
              <span className="lw-fs-bar-label">Polars multi-core</span>
              <div className="lw-fs-bar-track"><div className="lw-fs-bar-fill is-accent" style={{ width: `${Math.max(3, (vecBench.polarsMs / vecBench.pyLoopMs) * 100)}%` }} /></div>
              <span className="lw-fs-bar-val">{vecBench.polarsMs} ms</span>
            </div>
          </div>
          <div className="lw-callout is-ok">
            Contiguous C arrays let the CPU prefetch cache lines and execute 4–8 floats per AVX instruction, eliminating per-element Python object boxing.
          </div>
        </div>
      )}

      {mode === 'broadcast' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <span className="lw-fs-label">Tensor A:</span>
            {(['3x4', '3x1', '4x3'] as const).map((s) => (
              <button key={s} type="button" className={`lw-btn ${shapeA === s ? 'is-primary' : ''}`} onClick={() => setShapeA(s)}>
                ({s.replace('x', ', ')})
              </button>
            ))}
          </div>
          <div className="lw-fs-row">
            <span className="lw-fs-label">Tensor B:</span>
            {(['1x4', '4', '3x1', '2x4'] as const).map((s) => (
              <button key={s} type="button" className={`lw-btn ${shapeB === s ? 'is-primary' : ''}`} onClick={() => setShapeB(s)}>
                ({s.replace('x', ', ')})
              </button>
            ))}
          </div>
          <div className={`lw-callout ${broadcastCheck.ok ? 'is-ok' : 'is-bad'}`}>
            <strong>{broadcastCheck.ok ? `Output shape: (${broadcastCheck.out})` : 'Broadcast Error'}</strong> — {broadcastCheck.msg}
          </div>
        </div>
      )}

      {mode === 'parquet' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Columns queried (of 40): <strong>{colsSelected}</strong>
              <input type="range" min={1} max={40} step={1} value={colsSelected} onChange={(e) => setColsSelected(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-fs-grid3">
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">CSV Full Scan</div>
              <div className="lw-fs-card-v">{ioStats.csvMb} MB</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Parquet Projection</div>
              <div className="lw-fs-card-v">{ioStats.parquetMb} MB</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">I/O Reduction</div>
              <div className="lw-fs-card-v">{ioStats.speedup}× less</div>
            </div>
          </div>
          <div className="lw-callout is-ok">
            Columnar Parquet + Arrow memory-mapping skips untouched columns and uses row-group min/max statistics to prune partitions before decompression.
          </div>
        </div>
      )}
    </WidgetShell>
  );
}

/* ── 2. DataPipelineLab: Leakage, Streaming Watermarks & Schema Contracts ─ */
export function DataPipelineLab({ spec }: { spec: WidgetSpec }) {
  const initMode =
    spec.preset === 'stream' ? 'stream' : spec.preset === 'schema' ? 'schema' : 'leakage';
  const [mode, setMode] = useState<'leakage' | 'stream' | 'schema'>(initMode);
  const [fitBeforeSplit, setFitBeforeSplit] = useState(true);
  const [lateSec, setLateSec] = useState(12);
  const [watermarkSec, setWatermarkSec] = useState(10);
  const [schemaChange, setSchemaChange] = useState<'add-optional' | 'rename-col' | 'narrow-type'>('add-optional');

  const schemaResult = useMemo(() => {
    if (schemaChange === 'add-optional') {
      return {
        ok: true,
        title: 'Backward-Compatible Evolution',
        note: 'Adding a nullable column with a default value lets downstream feature pipelines keep reading without breaking.',
      };
    }
    if (schemaChange === 'rename-col') {
      return {
        ok: false,
        title: 'Breaking Contract Violation',
        note: 'Renaming user_spend → total_spend breaks downstream consumers silently or crashes training jobs. Use expand-and-contract (dual write, migrate, deprecate).',
      };
    }
    return {
      ok: false,
      title: 'Breaking Type Narrowing',
      note: 'Changing float64 → int32 truncates fractional features and fails strict schema validators at ingestion.',
    };
  }, [schemaChange]);

  return (
    <WidgetShell
      tag="Data Engineering"
      title={
        mode === 'leakage'
          ? 'Catch Preprocessing Data Leakage Before Deployment'
          : mode === 'stream'
            ? 'Event-Time Watermarks & Late Arriving Events'
            : 'Data Contracts & Schema Evolution Guard'
      }
      subtitle="Most ML production failures originate in silent data bugs rather than model architecture."
      onReset={() => {
        setMode(initMode);
        setFitBeforeSplit(true);
        setLateSec(12);
        setWatermarkSec(10);
        setSchemaChange('add-optional');
      }}
    >
      <div className="lw-tabs">
        <button type="button" className={`lw-tab ${mode === 'leakage' ? 'is-active' : ''}`} onClick={() => setMode('leakage')}>
          Data Leakage
        </button>
        <button type="button" className={`lw-tab ${mode === 'stream' ? 'is-active' : ''}`} onClick={() => setMode('stream')}>
          Watermarks
        </button>
        <button type="button" className={`lw-tab ${mode === 'schema' ? 'is-active' : ''}`} onClick={() => setMode('schema')}>
          Schema Contracts
        </button>
      </div>

      {mode === 'leakage' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <button type="button" className={`lw-btn ${fitBeforeSplit ? 'is-primary' : ''}`} onClick={() => setFitBeforeSplit(true)}>
              Buggy: fit_transform(all_X) → split
            </button>
            <button type="button" className={`lw-btn ${!fitBeforeSplit ? 'is-primary' : ''}`} onClick={() => setFitBeforeSplit(false)}>
              Clean: split → fit(train) → transform(val)
            </button>
          </div>
          <div className="lw-fs-grid3">
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Offline Val AUC</div>
              <div className="lw-fs-card-v">{fitBeforeSplit ? '0.94' : '0.84'}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Live Prod AUC</div>
              <div className="lw-fs-card-v">{fitBeforeSplit ? '0.79' : '0.83'}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Generalization Gap</div>
              <div className="lw-fs-card-v">{fitBeforeSplit ? '-0.15 (Leaky!)' : '-0.01 (Honest)'}</div>
            </div>
          </div>
          <div className={`lw-callout ${fitBeforeSplit ? 'is-bad' : 'is-ok'}`}>
            {fitBeforeSplit
              ? 'Fitting scalers, imputers, or target encoders on the full dataset leaks test distribution statistics into training. Validation looks artificially high while production collapses.'
              : 'Wrapping preprocessing inside a Pipeline fit strictly on training folds guarantees validation mirrors unseen future data.'}
          </div>
        </div>
      )}

      {mode === 'stream' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Allowed lateness (watermark): <strong>{watermarkSec}s</strong>
              <input type="range" min={2} max={30} value={watermarkSec} onChange={(e) => setWatermarkSec(Number(e.target.value))} />
            </label>
            <label className="lw-fs-label">
              Mobile event network delay: <strong>{lateSec}s</strong>
              <input type="range" min={1} max={30} value={lateSec} onChange={(e) => setLateSec(Number(e.target.value))} />
            </label>
          </div>
          <div className={`lw-callout ${lateSec <= watermarkSec ? 'is-ok' : 'is-bad'}`}>
            {lateSec <= watermarkSec
              ? `Accepted into event-time window (${lateSec}s ≤ ${watermarkSec}s watermark). Window emits complete aggregate at T + ${watermarkSec}s.`
              : `Dropped / routed to dead-letter side output (${lateSec}s > ${watermarkSec}s watermark). Raising the watermark recovers late events at the cost of higher end-to-end latency.`}
          </div>
        </div>
      )}

      {mode === 'schema' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <button type="button" className={`lw-btn ${schemaChange === 'add-optional' ? 'is-primary' : ''}`} onClick={() => setSchemaChange('add-optional')}>
              + Add nullable field
            </button>
            <button type="button" className={`lw-btn ${schemaChange === 'rename-col' ? 'is-primary' : ''}`} onClick={() => setSchemaChange('rename-col')}>
              Rename feature column
            </button>
            <button type="button" className={`lw-btn ${schemaChange === 'narrow-type' ? 'is-primary' : ''}`} onClick={() => setSchemaChange('narrow-type')}>
              float64 → int32
            </button>
          </div>
          <div className={`lw-callout ${schemaResult.ok ? 'is-ok' : 'is-bad'}`}>
            <strong>{schemaResult.title}:</strong> {schemaResult.note}
          </div>
        </div>
      )}
    </WidgetShell>
  );
}

/* ── 3. LinearAlgLab: SVD Rank-k Energy, Condition Number & Cosine Sim ── */
export function LinearAlgLab({ spec }: { spec: WidgetSpec }) {
  const initMode =
    spec.preset === 'conditioning' ? 'cond' : spec.preset === 'cosine' ? 'cosine' : 'svd';
  const [mode, setMode] = useState<'svd' | 'cond' | 'cosine'>(initMode);
  const [rankK, setRankK] = useState(2);
  const [sigmaSmall, setSigmaSmall] = useState(0.05);
  const [angleDeg, setAngleDeg] = useState(25);

  const singularValues = [10.0, 5.2, 2.1, 0.8, 0.3, 0.1];
  const svdStats = useMemo(() => {
    const totalEnergy = singularValues.reduce((acc, s) => acc + s * s, 0);
    const keptEnergy = singularValues.slice(0, rankK).reduce((acc, s) => acc + s * s, 0);
    const pct = (keptEnergy / totalEnergy) * 100;
    const paramsFull = 100 * 100;
    const paramsLowRank = rankK * (100 + 100 + 1);
    return {
      pct: pct.toFixed(1),
      compression: (paramsFull / paramsLowRank).toFixed(1),
    };
  }, [rankK]);

  const condNum = +(10 / sigmaSmall).toFixed(0);
  const cosSim = Math.cos((angleDeg * Math.PI) / 180);

  return (
    <WidgetShell
      tag="Linear Algebra & Numerics"
      title={
        mode === 'svd'
          ? 'SVD & Low-Rank Approximation (PCA & LoRA Foundation)'
          : mode === 'cond'
            ? 'Condition Number κ(A) & Floating-Point Stability'
            : 'Cosine Similarity vs Dot Product Geometry'
      }
      subtitle="Linear algebra is the geometry of representations, compression, and optimization curvature."
      onReset={() => {
        setMode(initMode);
        setRankK(2);
        setSigmaSmall(0.05);
        setAngleDeg(25);
      }}
    >
      <div className="lw-tabs">
        <button type="button" className={`lw-tab ${mode === 'svd' ? 'is-active' : ''}`} onClick={() => setMode('svd')}>
          SVD Rank-k
        </button>
        <button type="button" className={`lw-tab ${mode === 'cond' ? 'is-active' : ''}`} onClick={() => setMode('cond')}>
          Conditioning κ(A)
        </button>
        <button type="button" className={`lw-tab ${mode === 'cosine' ? 'is-active' : ''}`} onClick={() => setMode('cosine')}>
          Cosine Geometry
        </button>
      </div>

      {mode === 'svd' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Kept singular values k: <strong>{rankK} / {singularValues.length}</strong>
              <input type="range" min={1} max={singularValues.length} value={rankK} onChange={(e) => setRankK(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-fs-bars">
            {singularValues.map((sv, i) => (
              <div key={i} className="lw-fs-bar-row">
                <span className="lw-fs-bar-label">σ{i + 1}</span>
                <div className="lw-fs-bar-track">
                  <div
                    className={`lw-fs-bar-fill ${i < rankK ? 'is-ok' : ''}`}
                    style={{ width: `${(sv / singularValues[0]) * 100}%`, opacity: i < rankK ? 1 : 0.25 }}
                  />
                </div>
                <span className="lw-fs-bar-val">{sv.toFixed(1)}</span>
              </div>
            ))}
          </div>
          <div className="lw-callout is-ok">
            Rank-{rankK} captures <strong>{svdStats.pct}%</strong> of matrix Frobenius energy (Σσᵢ²) while compressing a 100×100 weight matrix by <strong>{svdStats.compression}×</strong>.
          </div>
        </div>
      )}

      {mode === 'cond' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Smallest singular value σ_min: <strong>{sigmaSmall.toFixed(3)}</strong> (σ_max = 10)
              <input type="range" min={0.002} max={2} step={0.002} value={sigmaSmall} onChange={(e) => setSigmaSmall(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-fs-grid3">
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Condition κ(A)</div>
              <div className="lw-fs-card-v">{condNum}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">FP16 Precision</div>
              <div className="lw-fs-card-v">{condNum > 500 ? 'Unstable / NaN risk' : 'Safe'}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">GD Convergence</div>
              <div className="lw-fs-card-v">{condNum > 100 ? 'Severe zig-zag' : 'Smooth'}</div>
            </div>
          </div>
          <div className={`lw-callout ${condNum > 100 ? 'is-bad' : 'is-ok'}`}>
            {condNum > 100
              ? `High κ(A) = ${condNum} means features are nearly collinear or wildly different scales. Standardize inputs, add L2 regularization (λI), or precondition with Adam.`
              : `Well-conditioned matrix (κ = ${condNum}): contours are nearly spherical, so gradient steps point straight toward the minimum.`}
          </div>
        </div>
      )}

      {mode === 'cosine' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Angle θ between embeddings: <strong>{angleDeg}°</strong>
              <input type="range" min={0} max={180} value={angleDeg} onChange={(e) => setAngleDeg(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-fs-grid3">
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">cos(θ)</div>
              <div className="lw-fs-card-v">{cosSim.toFixed(3)}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Relationship</div>
              <div className="lw-fs-card-v">{cosSim > 0.7 ? 'Semantically close' : cosSim > 0.1 ? 'Weakly related' : cosSim > -0.1 ? 'Orthogonal' : 'Opposite'}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">L2-Normalized?</div>
              <div className="lw-fs-card-v">cos = dot product</div>
            </div>
          </div>
        </div>
      )}
    </WidgetShell>
  );
}

/* ── 4. ProbOptLab: Bayes Posterior, KL/Cross-Entropy & Gradient Descent ── */
export function ProbOptLab({ spec }: { spec: WidgetSpec }) {
  const initMode =
    spec.preset === 'opt' ? 'opt' : spec.preset === 'info' ? 'info' : 'bayes';
  const [mode, setMode] = useState<'bayes' | 'info' | 'opt'>(initMode);
  const [priorPct, setPriorPct] = useState(1);
  const [fprPct, setFprPct] = useState(5);
  const [predP, setPredP] = useState(0.8);
  const [lr, setLr] = useState(0.35);

  const posteriorPct = useMemo(() => {
    const p = priorPct / 100;
    const sens = 0.95;
    const fpr = fprPct / 100;
    const num = sens * p;
    const den = num + fpr * (1 - p);
    return ((num / den) * 100).toFixed(1);
  }, [priorPct, fprPct]);

  const ceBits = useMemo(() => {
    const p = Math.min(0.999, Math.max(0.001, predP));
    return {
      nll: (-Math.log(p)).toFixed(3),
      bits: (-Math.log2(p)).toFixed(3),
      perplexity: (1 / p).toFixed(2),
    };
  }, [predP]);

  // Simulate 6 steps on f(w) = 2w^2 (grad = 4w, optimal step = 0.25, diverges for lr >= 0.5)
  const gdTrace = useMemo(() => {
    let w = 4.0;
    const pts = [{ step: 0, w: +w.toFixed(2), loss: +(2 * w * w).toFixed(2) }];
    for (let s = 1; s <= 6; s++) {
      w = w - lr * (4 * w);
      pts.push({ step: s, w: +w.toFixed(2), loss: +(2 * w * w).toFixed(2) });
    }
    return pts;
  }, [lr]);

  const gdStatus = lr >= 0.5 ? 'diverging' : lr > 0.25 ? 'oscillating' : lr < 0.05 ? 'crawling' : 'optimal';

  return (
    <WidgetShell
      tag="Probability, Info Theory & Optimization"
      title={
        mode === 'bayes'
          ? 'Bayes Theorem: Why Base Rates Beat 95% Accuracy'
          : mode === 'info'
            ? 'Cross-Entropy Loss & Perplexity Explorer'
            : 'Gradient Descent Stability: LR vs Curvature (L = 2w²)'
      }
      subtitle="Build quantitative intuition for posteriors, log-loss penalties, and step-size divergence."
      onReset={() => {
        setMode(initMode);
        setPriorPct(1);
        setFprPct(5);
        setPredP(0.8);
        setLr(0.35);
      }}
    >
      <div className="lw-tabs">
        <button type="button" className={`lw-tab ${mode === 'bayes' ? 'is-active' : ''}`} onClick={() => setMode('bayes')}>
          Bayes Posterior
        </button>
        <button type="button" className={`lw-tab ${mode === 'info' ? 'is-active' : ''}`} onClick={() => setMode('info')}>
          Cross-Entropy
        </button>
        <button type="button" className={`lw-tab ${mode === 'opt' ? 'is-active' : ''}`} onClick={() => setMode('opt')}>
          Gradient Descent
        </button>
      </div>

      {mode === 'bayes' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Base rate P(Fraud): <strong>{priorPct}%</strong>
              <input type="range" min={0.5} max={25} step={0.5} value={priorPct} onChange={(e) => setPriorPct(Number(e.target.value))} />
            </label>
            <label className="lw-fs-label">
              False Positive Rate: <strong>{fprPct}%</strong>
              <input type="range" min={0.5} max={15} step={0.5} value={fprPct} onChange={(e) => setFprPct(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-callout is-ok">
            With 95% sensitivity, a flagged transaction has only a <strong>{posteriorPct}%</strong> posterior probability of actually being fraud! Low base rates amplify false alarms.
          </div>
        </div>
      )}

      {mode === 'info' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Model probability assigned to true token p(y): <strong>{predP.toFixed(2)}</strong>
              <input type="range" min={0.01} max={0.99} step={0.01} value={predP} onChange={(e) => setPredP(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-fs-grid3">
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Cross-Entropy (-ln p)</div>
              <div className="lw-fs-card-v">{ceBits.nll}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Surprisal (bits)</div>
              <div className="lw-fs-card-v">{ceBits.bits}</div>
            </div>
            <div className="lw-fs-card">
              <div className="lw-fs-card-k">Effective Branching</div>
              <div className="lw-fs-card-v">{ceBits.perplexity}</div>
            </div>
          </div>
          <div className={`lw-callout ${predP < 0.1 ? 'is-bad' : 'is-ok'}`}>
            {predP < 0.1
              ? 'Confident wrong predictions suffer explosive logarithmic loss — this sharp gradient is why cross-entropy trains classifiers far faster than MSE.'
              : 'Higher probability on the ground-truth token lowers surprisal and perplexity smoothly toward 1.0.'}
          </div>
        </div>
      )}

      {mode === 'opt' && (
        <div className="lw-fs-stack">
          <div className="lw-fs-row">
            <label className="lw-fs-label">
              Learning rate η: <strong>{lr.toFixed(2)}</strong> (stability ceiling η &lt; 2/L = 0.50)
              <input type="range" min={0.02} max={0.60} step={0.02} value={lr} onChange={(e) => setLr(Number(e.target.value))} />
            </label>
          </div>
          <div className="lw-fs-code">
            {gdTrace.map((pt) => `step ${pt.step}: w=${pt.w}, loss=${pt.loss}`).join('  →  ')}
          </div>
          <div className={`lw-callout ${gdStatus === 'diverging' ? 'is-bad' : 'is-ok'}`}>
            Status: <strong>{gdStatus.toUpperCase()}</strong> —{' '}
            {gdStatus === 'diverging'
              ? 'Step size exceeds 2/L (curvature): each update overshoots farther and loss explodes to infinity.'
              : gdStatus === 'oscillating'
                ? 'Overshoots the minimum and bounces across the valley, but still converges.'
                : gdStatus === 'crawling'
                  ? 'Stable but wastes compute budget taking tiny steps.'
                  : 'Hits the sweet spot near 1/L for rapid monotonic convergence.'}
          </div>
        </div>
      )}
    </WidgetShell>
  );
}
