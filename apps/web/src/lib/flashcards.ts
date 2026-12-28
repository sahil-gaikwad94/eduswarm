/**
 * Pure flashcard-ticket model (Phase 1): normalizes runtime-proposed cards
 * and applies the learner's per-card checkbox selection. Kept dependency-free
 * so it is unit-testable outside Vite (ChatWidgets renders it).
 */

export type FlashcardDraft = { cardKey: string; topicId: string; question: string; answer: string };

type CardCarrier = { cards?: unknown; [key: string]: unknown };

export function flashcardsOf(widget: CardCarrier): FlashcardDraft[] {
  const raw: any[] = Array.isArray(widget?.cards) ? (widget.cards as any[]) : [];
  return raw
    .map((item) => {
      const topicId = String(item?.topicId || item?.topic_id || '');
      const question = String(item?.question || '').trim();
      const answer = String(item?.answer || '').trim();
      return { cardKey: String(item?.cardKey || `${topicId}:${question}`), topicId, question, answer };
    })
    .filter((card) => card.question && card.answer);
}

export function selectedFlashcards(widget: CardCarrier, selected: Set<string>): FlashcardDraft[] {
  return flashcardsOf(widget).filter((card) => selected.has(card.cardKey));
}
