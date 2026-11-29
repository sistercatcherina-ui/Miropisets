import { beforeEach, describe, expect, it } from 'vitest';
import { db } from '../storage/db';
import { createDemoProject } from '../storage/demo';
import { loadProjectData } from '../storage/projectData';
import { buildProjectContext, renameRefs, resolveRefs } from './context';
import { getAiSettings, hasAiKey, saveAiSettings } from './settings';

beforeEach(async () => {
  await Promise.all([db.projects.clear(), db.cards.clear(), db.boards.clear(), db.boardNodes.clear(), db.boardEdges.clear()]);
  localStorage.clear();
});

describe('сводка проекта для ИИ', () => {
  it('описывает карточки с метками, связи и доски; метки превращаются в имена и id', async () => {
    const id = await createDemoProject();
    const data = (await loadProjectData(id))!;
    const ctx = buildProjectContext(data.project, data.cards, data.boards);
    expect(ctx.text).toContain('ПРОЕКТ: Демо-мир');
    expect(ctx.text).toMatch(/\[К\d+\] Персонаж: Мира Вельт/);
    expect(ctx.text).toContain('ДОСКА «Сюжет»');
    expect(ctx.text).toMatch(/Связь: дочь → \[К\d+\]/);
    const miraRef = [...ctx.titles].find(([, title]) => title === 'Мира Вельт')![0];
    expect(renameRefs(ctx, `Совет для ${miraRef}.`)).toBe('Совет для «Мира Вельт».');
    const miraId = data.cards.find((c) => c.title === 'Мира Вельт')!.id;
    expect(resolveRefs(ctx, [miraRef, 'К999', 'мусор'])).toEqual([miraId]);
  });

  it('метки карточек одинаковые при каждом запросе', async () => {
    const id = await createDemoProject();
    const a = buildProjectContext((await loadProjectData(id))!.project, (await loadProjectData(id))!.cards);
    const b = buildProjectContext((await loadProjectData(id))!.project, (await loadProjectData(id))!.cards);
    expect([...a.titles]).toEqual([...b.titles]);
  });
});

describe('настройки ИИ', () => {
  it('хранят ключи отдельно для каждого сервиса', () => {
    expect(hasAiKey()).toBe(false);
    const s = getAiSettings();
    saveAiSettings({ ...s, keys: { ...s.keys, deepseek: 'sk-1' } });
    expect(hasAiKey()).toBe(false); // выбран Claude, его ключа нет
    saveAiSettings({ ...getAiSettings(), provider: 'deepseek' });
    expect(hasAiKey()).toBe(true);
    expect(JSON.parse(localStorage.getItem('miropisets.ai')!).keys.deepseek).toBe('sk-1');
  });
});
