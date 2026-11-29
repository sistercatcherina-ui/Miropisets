import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { newId } from './ids';
import type { Board, BoardEdge, BoardNode } from './types';

export function useBoards(projectId: string | undefined): Board[] | undefined {
  return useLiveQuery(
    async () => (projectId ? sortBoards(await db.boards.where('projectId').equals(projectId).toArray()) : []),
    [projectId],
  );
}

/** Сколько записок на каждой доске проекта. */
export function useBoardNoteCounts(projectId: string | undefined): Record<string, number> | undefined {
  return useLiveQuery(async () => {
    const counts: Record<string, number> = {};
    if (!projectId) return counts;
    await db.boardNodes.where('projectId').equals(projectId).each((n) => {
      counts[n.boardId] = (counts[n.boardId] ?? 0) + 1;
    });
    return counts;
  }, [projectId]);
}

const sortBoards = (b: Board[]) => b.sort((x, y) => x.order - y.order || x.createdAt - y.createdAt);

export async function createBoard(projectId: string, name: string): Promise<Board> {
  const now = Date.now();
  const existing = await db.boards.where('projectId').equals(projectId).toArray();
  const board: Board = {
    id: newId(),
    projectId,
    name: name.trim(),
    order: existing.reduce((m, b) => Math.max(m, b.order), -1) + 1,
    createdAt: now,
    updatedAt: now,
  };
  await db.transaction('rw', db.boards, db.projects, async () => {
    await db.boards.add(board);
    await db.projects.update(projectId, { updatedAt: now });
  });
  return board;
}

export async function renameBoard(id: string, name: string): Promise<void> {
  await db.boards.update(id, { name: name.trim(), updatedAt: Date.now() });
}

export async function saveBoardViewport(id: string, viewport: Board['viewport']): Promise<void> {
  await db.boards.update(id, { viewport });
}

/** Удаляет доску со всеми записками и стрелками. Только после подтверждения пользователя. */
export async function deleteBoard(id: string): Promise<void> {
  await db.transaction('rw', db.boards, db.boardNodes, db.boardEdges, async () => {
    await db.boardNodes.where('boardId').equals(id).delete();
    await db.boardEdges.where('boardId').equals(id).delete();
    await db.boards.delete(id);
  });
}

export interface BoardContent {
  nodes: BoardNode[];
  edges: BoardEdge[];
}

export async function loadBoardContent(boardId: string): Promise<BoardContent> {
  return db.transaction('r', db.boardNodes, db.boardEdges, async () => ({
    nodes: await db.boardNodes.where('boardId').equals(boardId).toArray(),
    edges: await db.boardEdges.where('boardId').equals(boardId).toArray(),
  }));
}

/**
 * Сохраняет всё содержимое доски целиком: то, чего больше нет, удаляется, остальное записывается.
 * Так проще и надёжнее при отмене действий; доски небольшие, это быстро.
 */
export async function saveBoardContent(board: Pick<Board, 'id' | 'projectId'>, content: BoardContent): Promise<void> {
  const now = Date.now();
  await db.transaction('rw', db.boardNodes, db.boardEdges, db.boards, db.projects, async () => {
    const nodeIds = new Set(content.nodes.map((n) => n.id));
    const edgeIds = new Set(content.edges.map((e) => e.id));
    const oldNodes = await db.boardNodes.where('boardId').equals(board.id).primaryKeys();
    const oldEdges = await db.boardEdges.where('boardId').equals(board.id).primaryKeys();
    await db.boardNodes.bulkDelete(oldNodes.filter((id) => !nodeIds.has(id)));
    await db.boardEdges.bulkDelete(oldEdges.filter((id) => !edgeIds.has(id)));
    await db.boardNodes.bulkPut(content.nodes.map((n) => ({ ...n, boardId: board.id, projectId: board.projectId })));
    await db.boardEdges.bulkPut(content.edges.map((e) => ({ ...e, boardId: board.id, projectId: board.projectId })));
    await db.boards.update(board.id, { updatedAt: now });
    await db.projects.update(board.projectId, { updatedAt: now });
  });
}
