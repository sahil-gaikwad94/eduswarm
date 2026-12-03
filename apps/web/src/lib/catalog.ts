/**
 * The canonical question bank, fetched once per universe and shared by every
 * practice surface (daily challenge, sprints, mocks, mistake repairs).
 */
import { apiGet } from './api';

export type CatalogQuestion = {
  id: string; course: string; source: string; year?: number;
  subject: string; topic: string; difficulty: string; marks: number;
  question: string; options: string[]; answer: number; explanation: string;
};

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
