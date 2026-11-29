import { db } from './db';
import { newId } from './ids';
import type { Board, BoardEdge, BoardNode, Card, NoteColor, Project } from './types';

export interface ProjectData {
  project: Project;
  cards: Card[];
  boards: { board: Board; nodes: BoardNode[]; edges: BoardEdge[] }[];
}

/** Всё содержимое проекта одним махом — для сводки, которую видит ИИ. */
export async function loadProjectData(projectId: string): Promise<ProjectData | null> {
  return db.transaction('r', [db.projects, db.cards, db.boards, db.boardNodes, db.boardEdges], async () => {
    const project = await db.projects.get(projectId);
    if (!project) return null;
    const cards = (await db.cards.where('projectId').equals(projectId).toArray()).sort(
      (a, b) => a.createdAt - b.createdAt || a.title.localeCompare(b.title, 'ru') || a.id.localeCompare(b.id),
    );
    const boards = (await db.boards.where('projectId').equals(projectId).toArray()).sort((a, b) => a.order - b.order);
    const nodes = await db.boardNodes.where('projectId').equals(projectId).toArray();
    const edges = await db.boardEdges.where('projectId').equals(projectId).toArray();
    return {
      project,
      cards,
      boards: boards.map((board) => ({
        board,
        nodes: nodes.filter((n) => n.boardId === board.id),
        edges: edges.filter((e) => e.boardId === board.id),
      })),
    };
  });
}

/**
 * Добавляет на доску цепочку записок (схема сюжета): ниже всего, что на доске уже есть,
 * по 4 в ряд, соединённых стрелками «→». Существующее содержимое не трогается.
 */
export async function appendNoteChain(
  board: Board,
  notes: { text: string; color: NoteColor }[],
  perRow = 4,
): Promise<void> {
  await db.transaction('rw', db.boardNodes, db.boardEdges, db.boards, async () => {
    const existing = await db.boardNodes.where('boardId').equals(board.id).toArray();
    const top = existing.length ? Math.max(...existing.map((n) => n.y)) + 360 : 0;
    const left = existing.length ? Math.min(...existing.map((n) => n.x)) : 0;
    const nodes: BoardNode[] = notes.map((n, i) => ({
      id: newId(),
      projectId: board.projectId,
      boardId: board.id,
      type: 'note',
      x: left + (i % perRow) * 300,
      y: top + Math.floor(i / perRow) * 260,
      text: n.text,
      color: n.color,
    }));
    const edges: BoardEdge[] = nodes.slice(1).map((n, i) => ({
      id: newId(),
      projectId: board.projectId,
      boardId: board.id,
      source: nodes[i].id,
      target: n.id,
      label: '',
    }));
    await db.boardNodes.bulkAdd(nodes);
    await db.boardEdges.bulkAdd(edges);
    // Сбрасываем запомненный вид, чтобы доска при открытии показала всё целиком.
    await db.boards.update(board.id, { updatedAt: Date.now(), viewport: undefined });
  });
}
