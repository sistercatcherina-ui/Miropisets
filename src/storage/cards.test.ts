import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { createProject } from './projects';
import { createBoard, loadBoardContent, saveBoardContent } from './boards';
import { addCardToBoard, cardMatches, createCard, deleteCard, updateCard } from './cards';
import { buildBackup, importBackup, parseBackup } from './backup';
import { createDemoProject } from './demo';

beforeEach(async () => {
  await Promise.all([db.projects.clear(), db.boards.clear(), db.boardNodes.clear(), db.boardEdges.clear(), db.cards.clear()]);
  localStorage.clear();
});

describe('карточки', () => {
  it('создаёт, меняет и ищет по слову (без учёта ё)', async () => {
    const p = await createProject({ name: 'П', kind: 'book' });
    const c = await createCard(p.id, 'character', 'Алёна');
    await updateCard(c.id, { values: { goal: 'Найти Ёлку' }, customFields: [{ id: 'f', label: 'Оружие', value: 'посох' }] });
    const saved = (await db.cards.get(c.id))!;
    expect(saved.values.goal).toBe('Найти Ёлку');
    expect(cardMatches(saved, 'алена')).toBe(true);
    expect(cardMatches(saved, 'елку')).toBe(true);
    expect(cardMatches(saved, 'посох')).toBe(true);
    expect(cardMatches(saved, 'дракон')).toBe(false);
  });

  it('удаление убирает карточку с досок, стрелки к ней и ссылки на неё', async () => {
    const p = await createProject({ name: 'П', kind: 'book' });
    const hero = await createCard(p.id, 'character', 'Герой');
    const sister = await createCard(p.id, 'character', 'Сестра', {
      links: [{ id: 'l1', targetId: hero.id, label: 'сестра' }],
    });
    const b = await createBoard(p.id, 'Сюжет');
    expect(await addCardToBoard(b, hero.id)).toBe(true);
    expect(await addCardToBoard(b, hero.id)).toBe(false);
    const content = await loadBoardContent(b.id);
    const cardNode = content.nodes[0];
    await saveBoardContent(b, {
      nodes: [...content.nodes, { id: 'n', projectId: '', boardId: '', type: 'note', x: 0, y: 0, text: 'x', color: 'sky' }],
      edges: [{ id: 'e', projectId: '', boardId: '', source: 'n', target: cardNode.id, label: '' }],
    });
    await deleteCard(hero.id);
    const after = await loadBoardContent(b.id);
    expect(after.nodes.map((n) => n.id)).toEqual(['n']);
    expect(after.edges).toHaveLength(0);
    expect((await db.cards.get(sister.id))!.links).toHaveLength(0);
  });

  it('копия проекта при импорте сохраняет связи карточек и карточки на доске', async () => {
    const id = await createDemoProject();
    const backup = parseBackup(JSON.stringify(await buildBackup([id])));
    const { projectIds } = await importBackup(backup);
    const copyId = projectIds[0];
    const cards = await db.cards.where('projectId').equals(copyId).toArray();
    const ids = new Set(cards.map((c) => c.id));
    expect(cards.length).toBeGreaterThan(10);
    for (const c of cards) for (const l of c.links) expect(ids.has(l.targetId)).toBe(true);
    const nodes = await db.boardNodes.where('projectId').equals(copyId).toArray();
    for (const n of nodes) if (n.type === 'card') expect(ids.has(n.cardId!)).toBe(true);
    // оригинал не затронут
    expect(await db.cards.where('projectId').equals(id).count()).toBe(cards.length);
  });
});

describe('Демо-мир', () => {
  it('содержит персонажей, места, события, правила и сюжетную доску; все ссылки целые', async () => {
    const id = await createDemoProject();
    const cards = await db.cards.where('projectId').equals(id).toArray();
    const count = (t: string) => cards.filter((c) => c.type === t).length;
    expect(count('character')).toBeGreaterThanOrEqual(5);
    expect(count('place')).toBeGreaterThanOrEqual(2);
    expect(count('event')).toBeGreaterThanOrEqual(3);
    expect(count('rule')).toBeGreaterThanOrEqual(2);
    expect(count('faction')).toBeGreaterThanOrEqual(1);
    const ids = new Set(cards.map((c) => c.id));
    for (const c of cards) for (const l of c.links) expect(ids.has(l.targetId)).toBe(true);
    const boards = await db.boards.where('projectId').equals(id).toArray();
    expect(boards.map((b) => b.name)).toContain('Сюжет');
    for (const b of boards) {
      const c = await loadBoardContent(b.id);
      const nodeIds = new Set(c.nodes.map((n) => n.id));
      for (const e of c.edges) expect(nodeIds.has(e.source) && nodeIds.has(e.target)).toBe(true);
    }
    expect(localStorage.getItem('miropisets.demoCreated')).toBe('1');
  });
});
