/** Page router. Each destination is a pure view over the store. */
import { useApp } from '../app/store';
import type { Page } from '../app/types';
import { Empty } from '../components/primitives';
import { Stage3D } from '../components/Stage3D';
import { Flashcards } from './Flashcards';
import { Home } from './Home';
import { Lesson } from './Lesson';
import { Mistakes } from './Mistakes';
import { Practice } from './Practice';
import { Mission } from './Mission';
import type { SceneKey } from '../three/scenes';

const INFO: Record<Page, { title: string; scene: SceneKey; text: string }> = {
  dashboard: { title: 'Home', scene: 'home', text: 'Your universe, syllabus and the next best step.' },
  plan: { title: 'Mission', scene: 'mission', text: 'A time-boxed plan for today, with a focus timer.' },
  lesson: { title: 'Lesson', scene: 'lesson', text: 'The study kit: notes, code, diagrams and a quick check.' },
  practice: { title: 'Practice', scene: 'sprint', text: 'PYQ sprints, timed mocks and adaptive drills.' },
  'kit-practice': { title: 'Kit practice', scene: 'sprint', text: 'Questions that belong to the lesson you just read.' },
  flashcards: { title: 'Flashcards', scene: 'cards', text: 'Spaced repetition, one card at a time.' },
  mistakes: { title: 'Mistakes', scene: 'mistakes', text: 'Every wrong answer, with a repair lesson.' },
  library: { title: 'Reading', scene: 'reading', text: 'Curated resources, read in-app.' },
  discussions: { title: 'Discuss', scene: 'discuss', text: 'Questions, answers and study threads.' },
  progress: { title: 'Progress', scene: 'progress', text: 'Mastery, XP, achievements and weekly momentum.' },
  profile: { title: 'Profile', scene: 'profile', text: 'Your avatar, goals and settings.' },
};

/** Temporary stand-in while a page is rebuilt (phases 3–5). */
export function Pages() {
  const { page } = useApp();
  if (page === 'dashboard') return <Home />;
  if (page === 'plan') return <Mission />;
  if (page === 'lesson') return <Lesson />;
  if (page === 'practice' || page === 'kit-practice') return <Practice />;
  if (page === 'flashcards') return <Flashcards />;
  if (page === 'mistakes') return <Mistakes />;
  const info = INFO[page] || INFO.dashboard;
  return (
    <>
      <Stage3D scene={info.scene} className="page-stage">
        <div className="stage-content">
          <p className="stage-eyebrow">eduSwarm</p>
          <h1 className="stage-title">{info.title}</h1>
        </div>
      </Stage3D>
      <Empty title={`${info.title} is next in the build`} text={info.text} />
    </>
  );
}
