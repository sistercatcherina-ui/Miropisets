import { db } from './db';
import { newId } from './ids';
import type { Book, BookEntityType, Card, CardType, CustomField } from './types';

const TYPE_MAP: Record<BookEntityType, CardType> = {
  character: 'character',
  place: 'place',
  event: 'event',
  rule: 'rule',
  faction: 'faction',
  fact: 'note',
};

/** В какое поле карточки кладём описание из книги. */
const MAIN_FIELD: Record<CardType, string> = {
  character: 'notes',
  place: 'description',
  event: 'what',
  rule: 'description',
  faction: 'goals',
  note: 'text',
};

/**
 * Превращает выбранные находки из книги в карточки проекта. Между созданными карточками
 * персонажей добавляются связи из разбора («сестра», «враг»). Возвращает число созданных карточек.
 */
export async function createCardsFromBook(book: Book, entityIds: string[]): Promise<number> {
  if (!book.analysis) return 0;
  const now = Date.now();
  const analysis = structuredClone(book.analysis);
  const chosen = analysis.entities.filter((e) => entityIds.includes(e.id) && !e.cardId);
  const cards: Card[] = chosen.map((e) => {
    const type = TYPE_MAP[e.type];
    const chapters = e.chapters.length ? `, главы: ${e.chapters.join(', ')}` : '';
    const custom: CustomField[] = [{ id: newId(), label: 'Из книги', value: `«${book.title}»${chapters}` }];
    if (e.aliases.length) custom.unshift({ id: newId(), label: 'Другие имена', value: e.aliases.join(', ') });
    const values: Record<string, string> = { [MAIN_FIELD[type]]: e.description };
    if (type === 'event' && e.chapters.length) values.time = `Глава ${e.chapters[0]}`;
    const card: Card = {
      id: newId(),
      projectId: book.projectId,
      type,
      title: type === 'note' ? e.name.slice(0, 80) : e.name,
      values,
      customFields: custom,
      links: [],
      createdAt: now,
      updatedAt: now,
    };
    e.cardId = card.id;
    return card;
  });

  // Связи между карточками (если обе стороны теперь есть в карточках).
  const cardOf = new Map(analysis.entities.filter((e) => e.cardId).map((e) => [e.id, e.cardId!]));
  const newCards = new Map(cards.map((c) => [c.id, c]));
  const existingUpdates = new Map<string, Card>();
  await db.transaction('rw', db.cards, db.books, db.projects, async () => {
    for (const r of analysis.relations) {
      const from = cardOf.get(r.a);
      const to = cardOf.get(r.b);
      if (!from || !to) continue;
      if (!newCards.has(from) && !newCards.has(to)) continue; // обе карточки старые — не трогаем
      let card = newCards.get(from) ?? existingUpdates.get(from) ?? (await db.cards.get(from));
      if (!card) continue;
      if (card.links.some((l) => l.targetId === to)) continue;
      card = { ...card, links: [...card.links, { id: newId(), targetId: to, label: r.label }] };
      if (newCards.has(from)) newCards.set(from, card);
      else existingUpdates.set(from, card);
    }
    await db.cards.bulkAdd([...newCards.values()]);
    if (existingUpdates.size) await db.cards.bulkPut([...existingUpdates.values()]);
    await db.books.update(book.id, { analysis, updatedAt: now });
    await db.projects.update(book.projectId, { updatedAt: now });
  });
  return cards.length;
}
