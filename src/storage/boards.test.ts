import { beforeEach, describe, expect, it } from 'vitest';
import Dexie from 'dexie';
import { db } from './db';
import { createProject, deleteProject } from './projects';
import { createBoard, deleteBoard, loadBoardContent, saveBoardContent } from './boards';
import { buildBackup, importBackup, parseBackup } from './backup';
import type { BoardNode } from './types';

beforeEach(async () => {
  await Promise.all([db.projects.clear(), db.boards.clear(), db.boardNodes.clear(), db.boardEdges.clear()]);
});

const note = (id: string, text = ''): BoardNode => ({
  id, projectId: '', boardId: '', type: 'note', x: 0, y: 0, text, color: 'sky',
});

describe('доски', () => {
  it('сохраняет содержимое и удаляет то, чего больше нет', async () => {
    const p = await createProject({ name: 'П', kind: 'book' });
    const b = await createBoard(p.id, 'Сюжет');
    await saveBoardContent(b, {
      nodes: [note('a', 'Завязка'), note('b')],
      edges: [{ id: 'e', projectId: '', boardId: '', source: 'a', target: 'b', label: 'приводит к' }],
    });
    let c = await loadBoardContent(b.id);
    expect(c.nodes).toHaveLength(2);
    expect(c.nodes[0]).toMatchObject({ projectId: p.id, boardId: b.id });
    await saveBoardContent(b, { nodes: [note('a', 'Завязка')], edges: [] });
    c = await loadBoardContent(b.id);
    expect(c.nodes.map((n) => n.id)).toEqual(['a']);
    expect(c.edges).toHaveLength(0);
  });

  it('удаляет доску вместе с записками, а проект — вместе с досками', async () => {
    const p = await createProject({ name: 'П', kind: 'book' });
    const b1 = await createBoard(p.id, 'Сюжет');
    const b2 = await createBoard(p.id, 'Идеи');
    expect(b2.order).toBe(1);
    await saveBoardContent(b1, { nodes: [note('a')], edges: [] });
    await saveBoardContent(b2, { nodes: [note('b')], edges: [] });
    await deleteBoard(b1.id);
    expect(await db.boardNodes.count()).toBe(1);
    await deleteProject(p.id);
    expect(await db.boards.count()).toBe(0);
    expect(await db.boardNodes.count()).toBe(0);
  });

  it('копия проекта при импорте получает новые id, а стрелки ведут к новым запискам', async () => {
    const p = await createProject({ name: 'П', kind: 'book' });
    const b = await createBoard(p.id, 'Сюжет');
    await saveBoardContent(b, {
      nodes: [note('a'), note('b')],
      edges: [{ id: 'e', projectId: '', boardId: '', source: 'a', target: 'b', label: '' }],
    });
    const res = await importBackup(parseBackup(JSON.stringify(await buildBackup([p.id]))));
    const newPid = res.projectIds[0];
    const [nb] = await db.boards.where('projectId').equals(newPid).toArray();
    expect(nb.id).not.toBe(b.id);
    const c = await loadBoardContent(nb.id);
    const ids = c.nodes.map((n) => n.id);
    expect(ids).not.toContain('a');
    expect(ids).toContain(c.edges[0].source);
    expect(ids).toContain(c.edges[0].target);
    // оригинал не тронут
    expect((await loadBoardContent(b.id)).nodes.map((n) => n.id).sort()).toEqual(['a', 'b']);
  });
});

describe('миграция базы', () => {
  it('открывает базу версии 1 и сохраняет старые проекты', async () => {
    const name = 'migr-test';
    const old = new Dexie(name);
    old.version(1).stores({ projects: 'id, updatedAt' });
    await old.table('projects').add({ id: 'x', name: 'Старый', kind: 'book', description: '', createdAt: 1, updatedAt: 1 });
    old.close();
    const { MiropisetsDB } = await import('./db');
    const fresh = new MiropisetsDB(name);
    expect((await fresh.projects.get('x'))?.name).toBe('Старый');
    expect(await fresh.boards.count()).toBe(0);
    fresh.close();
  });
});
