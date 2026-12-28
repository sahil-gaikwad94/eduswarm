/**
 * Curated Space templates over the existing curriculum universes. Templates
 * reference topic IDs only (no curriculum copies); creating from a template
 * is fully deterministic — zero LLM.
 */
import { getCatalog, type CurriculumGoal } from '../curriculum.js';
import type { MissionPlan, PlanStep } from '../missions/schemas.js';
import type { SpaceConfig } from './schemas.js';
import { DEFAULT_WEEKLY_MINUTES } from './schemas.js';

export type SpaceTemplate = {
  templateId: string;
  title: string;
  goal: CurriculumGoal;
  goalText: string;
  level: SpaceConfig['level'];
  weeklyMinutes: number;
  keywords: string[];
  /** Phase 3 studio kind for spaces created from this template. */
  kind?: SpaceConfig['kind'];
  simulatorPreset?: SpaceConfig['simulatorPreset'];
};

export const SPACE_TEMPLATES: SpaceTemplate[] = [
  {
    templateId: 'tpl-gate-cs',
    title: 'GATE CSE',
    goal: 'gate-cs',
    goalText: 'Crack GATE Computer Science with structured topic coverage, retrieval practice and mock assessment.',
    level: 'beginner',
    weeklyMinutes: DEFAULT_WEEKLY_MINUTES,
    keywords: ['gate', 'cse', 'cs exam', 'exam', 'programming and data structures', 'operating systems', 'dbms'],
  },
  {
    templateId: 'tpl-fullstack',
    title: 'Full-Stack Web Development',
    goal: 'web-dev',
    goalText: 'Become a job-ready full-stack developer: web foundations, JavaScript/TypeScript, React, Node backends, data and production engineering.',
    level: 'beginner',
    weeklyMinutes: DEFAULT_WEEKLY_MINUTES,
    keywords: ['full-stack', 'fullstack', 'web dev', 'frontend', 'backend', 'react', 'node', 'javascript', 'developer'],
  },
  {
    templateId: 'tpl-ai-ml',
    title: 'AI / ML Engineering',
    goal: 'ai-ml',
    goalText: 'Build real AI/ML skill: Python and data foundations, classical ML, deep learning, LLM applications and MLOps.',
    level: 'beginner',
    weeklyMinutes: DEFAULT_WEEKLY_MINUTES,
    keywords: ['ai', 'ml', 'machine learning', 'deep learning', 'data science', 'llm', 'artificial intelligence'],
  },
  {
    templateId: 'tpl-algorithms-lab',
    title: 'Algorithms Lab',
    goal: 'gate-cs',
    goalText: 'Master core algorithms by stepping through live simulators: binary search, sorting, BFS and learning curves, invariant by invariant.',
    level: 'beginner',
    weeklyMinutes: DEFAULT_WEEKLY_MINUTES,
    keywords: ['algorithms lab', 'simulator', 'binary search', 'sorting', 'graph', 'bfs'],
    kind: 'live_simulator',
    simulatorPreset: 'binary-search',
  },
];

export function getTemplate(templateId: string): SpaceTemplate | null {
  return SPACE_TEMPLATES.find((t) => t.templateId === templateId) || null;
}

export function templateGoal(templateId: string): CurriculumGoal | null {
  return getTemplate(templateId)?.goal || null;
}

/** Goal slug of the catalog containing a topic id (null when unknown). */
export function goalForTopic(topicId: string): CurriculumGoal | null {
  for (const goal of ['gate-cs', 'web-dev', 'ai-ml'] as CurriculumGoal[]) {
    if (getCatalog(goal).some((t) => t.id === topicId)) return goal;
  }
  return null;
}

export function templateConfig(template: SpaceTemplate): SpaceConfig {
  const domains = [...new Set(getCatalog(template.goal).map((t) => t.module))];
  const config: SpaceConfig = {
    title: template.title,
    goal: template.goalText,
    domains,
    level: template.level,
    weeklyMinutes: template.weeklyMinutes,
    templateId: template.templateId,
    ...(template.kind ? { kind: template.kind } : {}),
    ...(template.simulatorPreset ? { simulatorPreset: template.simulatorPreset } : {}),
  };
  return config;
}

/** Deterministic goal-text → template match (the honest no-LLM fallback). */
export function matchTemplate(goalText: string, fallbackGoal?: string | null): SpaceTemplate {
  const text = ` ${String(goalText || '').toLowerCase()} `;
  let best: SpaceTemplate | null = null;
  let bestScore = 0;
  for (const template of SPACE_TEMPLATES) {
    let score = 0;
    for (const kw of template.keywords) {
      if (text.includes(kw)) score += kw.includes(' ') ? 2 : 1;
    }
    if (score > bestScore) { bestScore = score; best = template; }
  }
  if (best) return best;
  const byGoal = SPACE_TEMPLATES.find((t) => t.goal === fallbackGoal);
  return byGoal || SPACE_TEMPLATES[0];
}

function stepMinutes(topicMinutes: number): { minMinutes: number; maxMinutes: number; confidence: number } {
  const base = Math.max(20, Math.round(topicMinutes));
  return { minMinutes: base, maxMinutes: Math.round(base * 1.5), confidence: 0.8 };
}

/**
 * Starter mission for a template, built programmatically from the catalog:
 * diagnose(assess) → learn×2 over the first incomplete topics of the first
 * incomplete module → retrieve → learn → teach-back(optional) → mock assess.
 * Respects catalog prerequisite order; at most 8 steps. Deterministic.
 */
export function buildStarterMissionPlan(
  template: SpaceTemplate,
  opts: { completedTopicIds?: string[]; outcome?: string } = {},
): MissionPlan {
  const catalog = getCatalog(template.goal);
  const completed = new Set(opts.completedTopicIds || []);
  // First module with an incomplete topic; topics stay in catalog order so
  // each step's concept prerequisites chain naturally.
  const modulesInOrder: string[] = [];
  for (const topic of catalog) if (!modulesInOrder.includes(topic.module)) modulesInOrder.push(topic.module);
  let topics = catalog.filter((t) => !completed.has(t.id));
  for (const mod of modulesInOrder) {
    const inModule = topics.filter((t) => t.module === mod);
    if (inModule.length) { topics = inModule; break; }
  }
  const [ta, tb, tc] = topics;
  if (!ta || !tb || !tc) {
    // Catalog exhausted for this user: a single-topic review starter.
    const only = catalog[catalog.length - 1];
    return {
      outcome: opts.outcome || `Starter mission: review ${only.title}`,
      successCriteria: ['Answer a mixed retrieval set covering the completed catalog.'],
      steps: [
        {
          stepId: 'diagnose', kind: 'assess', title: 'Diagnose your starting point',
          outcome: `Measure current mastery of ${only.title}.`,
          conceptIds: [only.id], prerequisites: [], sourceRefs: [],
          expectedOutputs: { accepts: ['text'] },
          validation: { type: 'quiz', params: { questionCount: 5, passPct: 70 } },
          effort: stepMinutes(only.minutes),
          optional: true, // diagnose informs, never gates (item 7c)
        },
        {
          stepId: 'learn-review', kind: 'learn', title: `Review ${only.title}`,
          outcome: `Re-study ${only.title} and note the gaps the diagnosis exposed.`,
          conceptIds: [only.id], prerequisites: ['diagnose'], sourceRefs: [],
          expectedOutputs: { accepts: ['text'], minChars: 50 },
          validation: { type: 'manual_ack' },
          effort: stepMinutes(only.minutes),
        },
        {
          stepId: 'final-assess', kind: 'assess', title: 'Final assessment',
          outcome: `Pass a retrieval assessment on ${only.title}.`,
          conceptIds: [only.id], prerequisites: ['learn-review'], sourceRefs: [],
          expectedOutputs: { accepts: ['text'] },
          validation: { type: 'quiz', params: { questionCount: 5, passPct: 70 } },
          effort: stepMinutes(only.minutes),
        },
      ],
    };
  }
  const learn = (stepId: string, topic: typeof ta, prerequisites: string[], extra?: Partial<PlanStep>): PlanStep => ({
    stepId,
    kind: 'learn',
    title: `Learn ${topic.title}`,
    outcome: `Study ${topic.module}: ${topic.title}. ${topic.description}`,
    conceptIds: [topic.id],
    prerequisites,
    sourceRefs: [],
    expectedOutputs: { accepts: ['text', 'source'], minChars: 50 },
    validation: { type: 'manual_ack' },
    effort: stepMinutes(topic.minutes),
    ...extra,
  });
  const steps: PlanStep[] = [
    {
      stepId: 'diagnose',
      kind: 'assess',
      title: 'Diagnose your starting point',
      outcome: `Measure current mastery before studying ${ta.title}.`,
      conceptIds: [ta.id],
      prerequisites: [],
      sourceRefs: [],
      expectedOutputs: { accepts: ['text'] },
      validation: { type: 'quiz', params: { questionCount: 5, passPct: 70 } },
      effort: stepMinutes(ta.minutes),
      optional: true, // diagnose informs, never gates (item 7c)
    },
    learn('learn-first', ta, ['diagnose']),
    learn('learn-second', tb, ['learn-first']),
    {
      stepId: 'retrieve-first',
      kind: 'retrieve',
      title: `Retrieval practice: ${ta.module}`,
      outcome: `Answer practice questions on ${ta.title} and ${tb.title} from memory.`,
      conceptIds: [ta.id, tb.id],
      prerequisites: ['learn-second'],
      sourceRefs: [],
      expectedOutputs: { accepts: ['text'] },
      validation: { type: 'quiz', params: { questionCount: 5, passPct: 70 } },
      effort: stepMinutes(tb.minutes),
    },
    learn('learn-third', tc, ['retrieve-first']),
    {
      stepId: 'teach-back',
      kind: 'explain',
      title: `Teach back: ${tb.title}`,
      outcome: `Explain ${tb.title} in your own words as if teaching a peer.`,
      conceptIds: [tb.id, tc.id],
      prerequisites: ['learn-third'],
      sourceRefs: [],
      expectedOutputs: { accepts: ['text'], minChars: 100 },
      validation: { type: 'teach_back', params: { rubricThreshold: 70 } },
      effort: stepMinutes(tc.minutes),
      optional: true,
    },
    {
      stepId: 'final-assess',
      kind: 'assess',
      title: 'Mock assessment',
      outcome: `Pass a mixed assessment covering ${ta.title}, ${tb.title} and ${tc.title}.`,
      conceptIds: [ta.id, tb.id, tc.id],
      prerequisites: ['retrieve-first', 'learn-third', 'teach-back'],
      sourceRefs: [],
      expectedOutputs: { accepts: ['text'] },
      validation: { type: 'quiz', params: { questionCount: 5, passPct: 70 } },
      effort: stepMinutes(tc.minutes),
    },
  ];
  return {
    outcome: opts.outcome || `Starter mission: begin ${template.title} with ${ta.module}`,
    successCriteria: [
      `Complete a diagnostic on ${ta.title}.`,
      `Study ${ta.title}, ${tb.title} and ${tc.title} from linked lessons or sources.`,
      'Pass retrieval and the final mock assessment at 70% or above.',
    ],
    steps,
  };
}
