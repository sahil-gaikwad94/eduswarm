export type SkillLevel = 'beginner' | 'intermediate' | 'advanced';
export type GoalType = 'gate-cs' | 'web-dev' | 'ai-ml' | 'other';
export type JobStatus = 'queued' | 'running' | 'completed' | 'failed';

/**
 * Learner-facing generation intent. Kept separate from explanation style
 * (`ReadingLevel`) so beginner-friendly language never silently shortens a
 * chapter.
 */
export type GenerationMode = 'complete_chapter' | 'quick_revision' | 'deep_mastery';
export type ReadingLevel = 'beginner' | 'intermediate' | 'advanced';
/** Legacy depth control kept only for backward compatibility. */
export type LegacyDepth = 'eli5' | 'standard' | 'deep';

export type VerificationStatus = 'pending' | 'approved' | 'rejected';
export interface Evidence { id: string; title: string; url: string; excerpt: string; }
export interface Claim { text: string; evidenceIds: string[]; }

/** Explicit provenance for practice items: never invent a PYQ year. */
export interface VerifiedPyq {
  sourceType: 'verified_pyq';
  paper: string;
  exam: string;
  year: number;
  session: string;
  questionNumber: string;
  marks: number;
  sourceUrl: string;
  evidence: string;
  question: string;
  difficulty: string;
  claimIds?: number[];
}
export interface GeneratedPractice {
  sourceType: 'generated_practice';
  label: string;
  question: string;
  difficulty: string;
  claimIds?: number[];
}
export type PracticeItem = VerifiedPyq | GeneratedPractice;

export interface ChapterObjective {
  id: string;
  statement: string;
  importance: 'critical' | 'core' | 'extension';
  sourceConceptIds: string[];
}
export interface ChapterSectionSpec {
  id: string;
  title: string;
  objectiveIds: string[];
  sourceConceptIds: string[];
  intent: string;
  prerequisites: string[];
  requiredTerms: string[];
  requiredComponents: string[];
  sourceQueries: string[];
  targetWords: { min: number; ideal: number; max: number };
  acceptanceChecks: string[];
}
export interface ChapterBlueprint {
  topicId: string;
  sourceEditionId: string;
  mode: GenerationMode;
  readingLevel: ReadingLevel;
  objectives: ChapterObjective[];
  sections: ChapterSectionSpec[];
  excludedScope: string[];
  promptVersion: string;
}
export interface SectionDraft {
  sectionId: string;
  markdown: string;
  claims: Array<{ id: string; text: string; evidenceIds: string[] }>;
  workedExamples: Array<{ id: string; title: string; steps: string[]; result: string }>;
  definedTerms: string[];
  openIssues: string[];
}
export interface ReviewIssue {
  id: string;
  severity: 'blocker' | 'major' | 'minor';
  sectionId?: string;
  claimId?: string;
  category: 'coverage' | 'accuracy' | 'evidence' | 'pedagogy' | 'repetition' | 'format';
  evidence: string;
  fix: string;
}
export interface EditionMetadata {
  editionId: string;
  version: number;
  parentEditionId?: string | null;
  generationMode?: GenerationMode | 'authored_baseline';
  readingLevel?: ReadingLevel;
  createdAt?: string;
  model?: string;
  promptVersion?: string;
  kind?: 'authored_baseline' | 'ai';
  quality?: Record<string, unknown>;
  /** snake_case aliases are stored alongside for runtime interoperability. */
  edition_id?: string;
  parent_edition_id?: string | null;
  generation_mode?: string;
  reading_level?: string;
  created_at?: string;
  prompt_version?: string;
}

/** One row of `GET /api/learning/editions/:topicId` (metadata only). */
export interface EditionSummary extends EditionMetadata {
  id: string;
  active: boolean;
  wordCount?: number;
  sectionCount?: number;
  verificationStatus?: string;
}
/** `GET /api/learning/editions/:topicId/compare?from=&to=`. */
export interface EditionComparison {
  topicId: string;
  from: EditionSummary;
  to: EditionSummary;
  sections: {
    added: Array<{ id: string; heading: string; words: number }>;
    removed: Array<{ id: string; heading: string; words: number }>;
    changed: Array<{ id: string; heading: string; words: number }>;
    unchanged: number;
  };
  words: { from: number; to: number };
}

export interface UserGoal { id: string; type: GoalType; title: string; progress: number; paused: boolean; }
export interface Topic { id: string; title: string; description: string; prerequisites: string[]; status: 'locked' | 'available' | 'complete'; }
export interface AgentEvent { jobId: string; stage: string; agent: string; message: string; status: JobStatus; timestamp: string; }
export interface TopicPackage {
  topicId: string; title: string;
  verification: { status: 'approved' | 'rejected' | 'local'; sources: string[]; claimsChecked: number; [key: string]: unknown };
  notes: { sections: { heading: string; body: string; claimIds?: number[]; sectionId?: string }[] };
  videos: { title: string; url: string; timestamp?: string; kind?: string }[];
  flashcards: { question: string; answer: string; claimIds?: number[] }[];
  quiz: { question: string; options: string[]; answer?: number; explanation?: string; claimIds?: number[] }[];
  pyqs: PracticeItem[];
  generationMode?: GenerationMode;
  readingLevel?: ReadingLevel;
  manifest?: ChapterBlueprint;
  edition?: EditionMetadata;
}

// ---------------------------------------------------------------- platform
export type MasteryBand = 'nascent' | 'developing' | 'strong' | 'mastered';
export interface TopicMastery { topicId: string; score: number; band: MasteryBand; attempts: number; accuracy: number; completed: boolean; }
export interface ModuleMastery { module: string; score: number; completed: number; topics: number; }
export interface LevelInfo { level: number; into: number; needed: number; progress: number; }
export interface StreakInfo { current: number; longest: number; activeToday: boolean; activeDays: number; }
export interface NextAction { kind: string; icon: string; title: string; detail: string; page: string; topicId?: string; }
export interface Dashboard {
  goal: string; xp: number; level: LevelInfo; streak: StreakInfo;
  completedTopics: number; totalTopics: number; accuracy: number; totalAttempts: number;
  dueReviews: number; mistakes: number; mastery: ModuleMastery[]; topicMastery: TopicMastery[];
  nextActions: NextAction[]; insights: string[];
  week: Array<{ date: string; attempts: number; correct: number; xp: number }>;
}
export interface PlanBlock { kind: string; title: string; detail: string; minutes: number; topicId?: string; page?: string; }
export interface StudyPlan { goal: string; date: string; provider: string; totalMinutes: number; intensity: string; blocks: PlanBlock[]; }
export interface QuizQuestion {
  id: string; course: string; source: string; year: number; subject: string; topic: string;
  difficulty: 'easy' | 'medium' | 'hard'; marks: number; question: string; options: string[]; answer: number; explanation: string;
  /** 'msq' = select-all-that-apply. `answers` is the sorted key and `answer`
   *  mirrors its first index for legacy readers; `distractorNotes` explains
   *  wrong picks. All three are stripped before delivery (audit M2). */
  kind?: 'mcq' | 'msq';
  answers?: number[];
  distractorNotes?: Partial<Record<number, string>>;
}
export interface MockResult {
  score: number; maxMarks: number; correct: number; wrong: number; skipped: number;
  accuracy: number; pct: number; timeUsedSec: number;
  perQuestion: Array<{ id: string; selected: number | number[] | null; correctAnswer: number; correctAnswers?: number[]; isCorrect: boolean; skipped: boolean; marks: number; delta: number }>;
}
export interface Achievement { id: string; title: string; desc: string; unlocked: boolean; current: number; target: number; }
export interface FlashcardDue { cardKey: string; topicId: string; question: string; answer: string; fresh: boolean; }

