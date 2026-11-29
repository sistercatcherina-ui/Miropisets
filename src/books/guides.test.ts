import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../storage/db';
import { deleteGuide, loadGuideChunks, saveParsedGuide, updateGuide } from '../storage/guides';
import { guideContext } from '../ai/guides';
import { parseBookText } from './parse';
import { mergePrinciples } from './summarizeGuide';

const GUIDE = `Как спасти сюжет

Глава 1. Катализатор
Катализатор — событие, которое запускает историю. Он должен случиться в первые десять процентов текста.

Глава 2. Середина
В середине истории герой получает ложную победу или ложное поражение, и ставки растут.`;

beforeEach(async () => {
  await Promise.all([db.guides.clear(), db.guideChunks.clear()]);
});

describe('учебники', () => {
  it('без учебников советы не меняются', async () => {
    expect(await guideContext('катализатор')).toBe('');
  });

  it('подмешивают правила из конспекта и отрывки; выключенный учебник не используется', async () => {
    const g = await saveParsedGuide(parseBookText(GUIDE, ''));
    expect(g.title).toBe('Как спасти сюжет');
    expect(await loadGuideChunks(g.id)).toHaveLength(2);
    await updateGuide(g.id, {
      summary: {
        principles: [
          { id: '1', title: 'Катализатор', text: 'Событие, запускающее историю, — в первых 10%.', chapters: [1] },
          { id: '2', title: 'Ложная победа', text: 'В середине ставки растут.', chapters: [2] },
        ],
        finishedAt: 1,
        model: 'm',
      },
    });
    const ctx = await guideContext('Где поставить катализатор?');
    expect(ctx).toContain('ОПОРНЫЕ УЧЕБНИКИ');
    expect(ctx).toContain('«Как спасти сюжет», гл. 1: Катализатор');
    expect(ctx).toContain('[«Как спасти сюжет», гл. 1] Катализатор — событие');
    // подходящее правило — первым
    expect(ctx.indexOf('Катализатор.')).toBeLessThan(ctx.indexOf('Ложная победа'));

    await updateGuide(g.id, { enabled: false });
    expect(await guideContext('катализатор')).toBe('');
    await deleteGuide(g.id);
    expect(await db.guideChunks.count()).toBe(0);
  });

  it('объединяют одинаковые правила из разных частей', () => {
    const merged = mergePrinciples([
      { principles: [{ title: 'Катализатор', text: 'Запускает историю.', chapters: [1] }] },
      null,
      { principles: [{ title: 'катализатор', text: 'Рано.', chapters: [3] }, { title: 'Арка', text: 'Герой меняется.', chapters: [4] }] },
    ]);
    expect(merged).toHaveLength(2);
    expect(merged[0].chapters).toEqual([1, 3]);
    expect(merged[0].text).toBe('Запускает историю. Рано.');
  });
});
