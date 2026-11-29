import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { newId } from './ids';
import type { Board, BoardNode, Card, CardType } from './types';

export function useCards(projectId: string | undefined): Card[] | undefined {
  return useLiveQuery(
    async () =>
      projectId
        ? (await db.cards.where('projectId').equals(projectId).toArray()).sort((a, b) =>
            a.title.localeCompare(b.title, 'ru'),
          )
        : [],
    [projectId],
  );
}

/** undefined — загружается, null — карточки нет. */
export function useCard(id: string | undefined): Card | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.cards.get(id)) ?? null) : null), [id]);
}

export async function createCard(
  projectId: string,
  type: CardType,
  title: string,
  extra: Partial<Pick<Card, 'values' | 'links' | 'customFields'>> = {},
): Promise<Card> {
  const now = Date.now();
  const card: Card = {
    id: newId(),
    projectId,
    type,
    title: title.trim(),
    values: extra.values ?? {},
    customFields: extra.customFields ?? [],
    links: extra.links ?? [],
    createdAt: now,
    updatedAt: now,
  };
  await db.transaction('rw', db.cards, db.projects, async () => {
    await db.cards.add(card);
    await db.projects.update(projectId, { updatedAt: now });
  });
  return card;
}

export async function updateCard(
  id: string,
  patch: Partial<Pick<Card, 'title' | 'values' | 'customFields' | 'links'>>,
): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.cards, db.projects, async () => {
    const card = await db.cards.get(id);
    if (!card) return;
    await db.cards.update(id, { ...patch, updatedAt: now });
    await db.projects.update(card.projectId, { updatedAt: now });
  });
}

/**
 * Удаляет карточку. Вместе с ней убираются её копии с досок (и стрелки к ним)
 * и ссылки на неё из других карточек. Вызывать только после подтверждения.
 */
export async function deleteCard(id: string): Promise<void> {
  await db.transaction('rw', db.cards, db.boardNodes, db.boardEdges, async () => {
    const card = await db.cards.get(id);
    if (!card) return;
    const nodes = await db.boardNodes.where('cardId').equals(id).toArray();
    const nodeIds = new Set(nodes.map((n) => n.id));
    if (nodeIds.size) {
      const edges = await db.boardEdges.where('projectId').equals(card.projectId).toArray();
      await db.boardEdges.bulkDelete(edges.filter((e) => nodeIds.has(e.source) || nodeIds.has(e.target)).map((e) => e.id));
      await db.boardNodes.bulkDelete([...nodeIds]);
    }
    const others = await db.cards.where('projectId').equals(card.projectId).toArray();
    for (const c of others) {
      if (c.links.some((l) => l.targetId === id)) {
        await db.cards.update(c.id, { links: c.links.filter((l) => l.targetId !== id) });
      }
    }
    await db.cards.delete(id);
  });
}

/** На каких досках лежит карточка. */
export function useCardBoards(cardId: string | undefined): Board[] | undefined {
  return useLiveQuery(async () => {
    if (!cardId) return [];
    const nodes = await db.boardNodes.where('cardId').equals(cardId).toArray();
    const ids = [...new Set(nodes.map((n) => n.boardId))];
    return (await db.boards.bulkGet(ids)).filter((b): b is Board => !!b);
  }, [cardId]);
}

/**
 * Кладёт карточку на доску (если её там ещё нет) — примерно в центр того места,
 * где доску оставили. Возвращает false, если карточка уже была на доске.
 */
export async function addCardToBoard(board: Board, cardId: string): Promise<boolean> {
  return db.transaction('rw', db.boardNodes, db.boards, async () => {
    const existing = await db.boardNodes.where('boardId').equals(board.id).toArray();
    if (existing.some((n) => n.cardId === cardId)) return false;
    const vp = board.viewport ?? { x: 40, y: 40, zoom: 1 };
    let x = Math.round((-vp.x + 160) / vp.zoom);
    let y = Math.round((-vp.y + 160) / vp.zoom);
    while (existing.some((n) => Math.abs(n.x - x) < 20 && Math.abs(n.y - y) < 20)) {
      x += 32;
      y += 32;
    }
    const node: BoardNode = {
      id: newId(),
      projectId: board.projectId,
      boardId: board.id,
      type: 'card',
      cardId,
      x,
      y,
      text: '',
      color: 'sky',
    };
    await db.boardNodes.add(node);
    await db.boards.update(board.id, { updatedAt: Date.now() });
    return true;
  });
}

/** Поиск без учёта регистра и разницы «е/ё». */
export function normalize(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е');
}

export function cardMatches(card: Card, query: string): boolean {
  const q = normalize(query.trim());
  if (!q) return true;
  const hay = [card.title, ...Object.values(card.values), ...card.customFields.flatMap((f) => [f.label, f.value])];
  return hay.some((s) => normalize(s).includes(q));
}
