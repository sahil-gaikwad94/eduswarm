/** Dev-only gallery: one 3D scene at a time, for visual QA. */
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Stage from '../three/Stage';
import type { SceneKey } from '../three/scenes';
import '../design/fonts.css';
import '../design/tokens.css';
import '../design/base.css';
import '../design/components.css';
import '../design/shell.css';

const SCENES: SceneKey[] = [
  'landing', 'welcome', 'home', 'mission', 'lesson', 'sprint', 'mocks', 'cards',
  'mistakes', 'reading', 'discuss', 'progress', 'profile', 'code', 'ai', 'exam',
];

const params = new URLSearchParams(location.search);
const accent = params.get('accent') || undefined;
const theme = params.get('theme');
if (theme) document.documentElement.dataset.theme = theme;
const universe = params.get('universe');
if (universe) document.documentElement.dataset.universe = universe;

function Gallery() {
  const [scene, setScene] = useState<SceneKey>((params.get('scene') as SceneKey) || 'landing');
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 640px) 1fr', gap: 24, padding: 24, alignItems: 'start' }}>
      <Stage scene={scene} accent={accent} className="gallery-stage" />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {SCENES.map((key) => (
          <button key={key} type="button" className="chip" data-scene-btn={key} aria-pressed={scene === key} onClick={() => setScene(key)}>
            {key}
          </button>
        ))}
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<Gallery />);
