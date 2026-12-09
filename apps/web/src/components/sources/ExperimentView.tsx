/** Declarative experiment spec renderer. Controls only — no code execution, no arbitrary HTML. */
import { useState } from 'react';
import { Field } from '../primitives';
import { CitationChips } from './shared';
import type { ExperimentControl, PublicArtifact } from './types';

const VISUAL_LABEL: Record<string, string> = {
  simulation: 'Simulation', chart: 'Chart', diagram: 'Diagram', graph: 'Graph', timeline: 'Timeline',
};

type Values = Record<string, string | number | boolean>;

function numericOptions(control: ExperimentControl): number[] | null {
  if (typeof control.min !== 'number' || typeof control.max !== 'number') return null;
  const step = typeof control.step === 'number' && control.step > 0 ? control.step : 1;
  const values: number[] = [];
  for (let v = control.min; v <= control.max + 1e-9 && values.length <= 25; v += step) values.push(Math.round(v * 1000) / 1000);
  return values.length && values.length <= 25 ? values : null;
}

export function ExperimentView({ artifact, onCitation }: {
  artifact: PublicArtifact;
  onCitation?: (ref: string) => void;
}) {
  const spec = artifact.content?.spec;
  const [values, setValues] = useState<Values>(() => ({ ...(spec?.initialState || {}) }));
  if (!spec) {
    return <p className="muted">This experiment did not include a usable spec. Open the source to read the underlying material.</p>;
  }
  const setValue = (id: string, value: string | number | boolean) => setValues((prev) => ({ ...prev, [id]: value }));

  return (
    <div className="src-experiment">
      {artifact.content?.summary && <p className="src-exp-summary">{artifact.content.summary}</p>}
      <div className="src-exp-meta">
        <span className="pill src-exp-visual">Visual model: {VISUAL_LABEL[spec.visualModel] || spec.visualModel}</span>
        <CitationChips refs={artifact.content?.claimRefs} onCitation={onCitation} label="Source passages for this experiment" />
      </div>

      <h3>Try the controls</h3>
      <div className="src-exp-controls">
        {spec.controls.map((control) => {
          const value = values[control.id] ?? control.min ?? '';
          const options = control.kind === 'select' ? numericOptions(control) : null;
          return (
            <Field key={control.id} label={control.label} className="src-exp-control">
              {control.kind === 'toggle' ? (
                <label className="src-check-row">
                  <input type="checkbox" checked={Boolean(value)} onChange={(e) => setValue(control.id, e.target.checked)} />
                  <span>{control.label}: {value ? 'on' : 'off'}</span>
                </label>
              ) : control.kind === 'select' && options ? (
                <select className="select" value={String(value)} onChange={(e) => setValue(control.id, Number(e.target.value))}>
                  {options.map((v) => <option key={v} value={v}>{v}</option>)}
                </select>
              ) : control.kind === 'slider' ? (
                <span className="src-exp-slider">
                  <input
                    type="range"
                    min={control.min ?? 0}
                    max={control.max ?? 100}
                    step={control.step ?? 1}
                    value={typeof value === 'number' ? value : control.min ?? 0}
                    onChange={(e) => setValue(control.id, Number(e.target.value))}
                    aria-valuetext={String(value)}
                  />
                  <output aria-live="polite">{String(value)}</output>
                </span>
              ) : (
                <input
                  className="input"
                  type="number"
                  min={control.min}
                  max={control.max}
                  step={control.step ?? 1}
                  value={typeof value === 'number' || typeof value === 'string' ? value : ''}
                  onChange={(e) => setValue(control.id, e.target.value === '' ? '' : Number(e.target.value))}
                />
              )}
            </Field>
          );
        })}
      </div>

      {spec.transitions.length > 0 && (
        <>
          <h3>What the controls are linked to</h3>
          <ul className="src-exp-list">
            {spec.transitions.map((t, i) => (
              <li key={i}>
                <b>{spec.controls.find((c) => c.id === t.controlId)?.label || t.controlId}</b>
                {t.when ? ` — when ${t.when}: ` : ': '}{t.effect}
              </li>
            ))}
          </ul>
        </>
      )}

      <h3>You should notice…</h3>
      <ul className="src-exp-list">
        {spec.observations.map((obs, i) => <li key={i}>{obs}</li>)}
      </ul>

      <h3>Check yourself</h3>
      <p className="src-exp-assessment">{spec.assessment}</p>

      {Object.keys(spec.initialState).length > 0 && (
        <p className="muted src-exp-initial">
          Starting state: {Object.entries(spec.initialState).map(([k, v]) => `${k} = ${String(v)}`).join(' · ')}
        </p>
      )}
    </div>
  );
}
