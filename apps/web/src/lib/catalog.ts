/**
 * The canonical question bank, fetched once per universe and shared by every
 * practice surface (daily challenge, sprints, mocks, mistake repairs).
 */
import { apiGet } from './api';
import type { Topic } from './api';

export type CatalogQuestion = {
  id: string; course: string; source: string; year?: number;
  subject: string; topic: string; difficulty: string; marks: number;
  question: string; options: string[];
  /** 'msq' = multiple-select (answers: number[]); absent or 'mcq' = single answer. */
  kind?: 'mcq' | 'msq';
  /** Catalog payloads are answer-free (audit M2): grading is server-side. Present only on post-attempt review rows. */
  answer?: number; explanation?: string;
};

export type CatalogFilters = { subjects: string[]; topics: string[]; years: number[]; difficulties: string[] };

const cache = new Map<string, Promise<CatalogQuestion[]>>();

export function loadCatalog(goal: string): Promise<CatalogQuestion[]> {
  let pending = cache.get(goal);
  if (!pending) {
    pending = apiGet(`/api/quiz/catalog?course=${encodeURIComponent(goal)}&source=all`)
      .then((data) => (data.questions || []) as CatalogQuestion[])
      .catch((error) => { cache.delete(goal); throw error; });
    cache.set(goal, pending);
  }
  return pending;
}

/**
 * Bank questions carry a subject and a topic name, not a syllabus id. Attribute
 * an attempt to the closest syllabus topic so mastery lands in the right place.
 */
export function topicForQuestion(question: { subject?: string; topic?: string }, topics: Topic[], fallback?: string): string {
  const name = (question.topic || '').toLowerCase();
  const module = (question.subject || '').toLowerCase();
  const byTitle = topics.find((topic) => topic.title.toLowerCase() === name)
    || topics.find((topic) => name && (topic.title.toLowerCase().includes(name) || name.includes(topic.title.toLowerCase())));
  if (byTitle) return byTitle.id;
  const byModule = topics.find((topic) => topic.module.toLowerCase() === module);
  if (byModule) return byModule.id;
  return fallback || topics[0]?.id || '';
}
