/** Shapes the API returns. Contracts live in packages/contracts; these are the web-side views of them. */
import type { Pack, Page, Topic } from '../lib/api';

export type { Pack, Page, Topic };

export type UniverseId = 'gate-cs' | 'web-dev' | 'ai-ml';
export type SkillLevel = 'beginner' | 'intermediate' | 'advanced';

export type AvatarSpec = { base: string; color: string; accessory?: string; /** Uploaded profile picture, JPEG data URL (≤512 px). */ photo?: string };

/**
 * Cover — the band of atmosphere behind a profile. Either an uploaded photo or
 * a generated field (pattern + two colours). It is never drawn as a card: the
 * renderer dissolves it into the page with a radial mask, so there is no edge.
 */
export type CoverPattern = 'aurora' | 'mesh' | 'grain' | 'rings' | 'orbit' | 'dawn';
export type CoverSpec = {
  source: 'field' | 'image';
  /** Uploaded banner, JPEG data URL (≤1600 px wide). */
  image?: string;
  pattern: CoverPattern;
  a: string;
  b: string;
  /** Softness of the field, 0–24 px. */
  blur?: number;
};

export type Goal = { id: string; type: string; title: string; progress: number; paused: boolean };

export type User = {
  id: string;
  name: string;
  handle?: string;
  bio?: string;
  private?: boolean;
  skillLevel: SkillLevel;
  dailyMinutes: number;
  targetDate?: string | null;
  avatar: AvatarSpec;
  cover?: CoverSpec;
  goals: Goal[];
  activeGoal?: string;
  createdAt: string;
  updatedAt: string;
};

export type AuthStatus = {
  mode?: 'demo' | 'google' | string;
  /** Minimal unauthenticated shape (item 3): full `ai` detail is authed-only. */
  authMode?: 'demo' | 'google' | string;
  configured?: { google: boolean; llm: boolean };
  tokenAuth?: boolean;
  ai?: { runtimeUrl: string; runtimeKeyConfigured: boolean; models: string[] };
};

export type ProgressRow = {
  topicId: string;
  completed: boolean;
  solvedQuestions?: number;
  reviewedFlashcards?: number;
  updatedAt?: string;
};

export type ModuleMastery = { module: string; score: number; completed: number; topics: number };

export type TopicMastery = {
  topicId: string;
  score: number;
  band: 'nascent' | 'learning' | 'solid' | 'mastered' | string;
  attempts: number;
  accuracy: number;
  completed: boolean;
};

export type NextAction = {
  kind: 'review' | 'repair' | 'learn' | 'drill' | 'mock' | 'explore';
  icon: string;
  title: string;
  detail: string;
  page: Page;
  topicId?: string;
};

export type WeekDay = { date: string; attempts: number; correct: number; xp: number };

export type Level = { level: number; into: number; needed: number; progress: number };
export type Streak = { current: number; longest: number; activeToday: boolean; activeDays: number };

export type MemorySummary = {
  dueToday: number;
  averageRetrievability: number;
  targetRetention: number;
  projectedExamRetention: number;
  projectedIfDueCleared?: number;
  examDate: string | null;
  horizonDays: number;
  examForecast?: {
    message: string;
    projectedRetention: number;
    projectedIfDueCleared: number;
    dueToday: number;
    horizonDays: number;
    examDate: string | null;
  };
};

export type Dashboard = {
  goal: string;
  xp: number;
  level: Level;
  streak: Streak;
  completedTopics: number;
  totalTopics: number;
  accuracy: number;
  totalAttempts: number;
  dueReviews: number;
  mistakes: number;
  mastery: ModuleMastery[];
  topicMastery: TopicMastery[];
  nextActions: NextAction[];
  insights: string[];
  week: WeekDay[];
  memory?: MemorySummary;
  misconceptions?: Array<Record<string, any>>;
  weakPrerequisites?: Array<Record<string, any>>;
};

export type PlanBlock = {
  id?: string;
  kind?: string;
  title: string;
  detail?: string;
  minutes?: number;
  topicId?: string;
  page?: Page;
  done?: boolean;
};

export type StudyPlan = {
  goal?: string;
  date?: string;
  totalMinutes?: number;
  blocks?: PlanBlock[];
  items?: PlanBlock[];
  [key: string]: unknown;
};

export type Job = {
  id: string;
  topicId: string;
  depth?: string;
  regenerate?: boolean;
  status: 'queued' | 'running' | 'completed' | 'failed';
  stage?: string;
  message?: string;
  package?: unknown;
  createdAt?: string;
  updatedAt?: string;
};

export type OnboardingPayload = {
  name: string;
  goal: UniverseId;
  goalTitle: string;
  skillLevel: SkillLevel;
  dailyMinutes: number;
  targetDate: string | null;
  avatar: AvatarSpec;
};
