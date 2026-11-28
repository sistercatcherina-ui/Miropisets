import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { createProject, deleteProject, updateProject } from './projects';
import { BackupError, buildBackup, importBackup, parseBackup } from './backup';

beforeEach(async () => {
  await db.projects.clear();
});

describe('проекты', () => {
  it('создаёт, переименовывает и удаляет', async () => {
    const p = await createProject({ name: '  Хроники  ', kind: 'book' });
    expect(p.name).toBe('Хроники');
    await updateProject(p.id, { name: 'Новое имя' });
    expect((await db.projects.get(p.id))?.name).toBe('Новое имя');
    await deleteProject(p.id);
    expect(await db.projects.count()).toBe(0);
  });
});

describe('резервная копия', () => {
  it('сохраняет и восстанавливает проекты', async () => {
    const p = await createProject({ name: 'Мир', kind: 'world', description: 'Описание' });
    const text = JSON.stringify(await buildBackup());
    await db.projects.clear();
    const res = await importBackup(parseBackup(text));
    expect(res).toMatchObject({ imported: 1, copied: 0 });
    expect(await db.projects.get(p.id)).toMatchObject({ name: 'Мир', description: 'Описание' });
  });

  it('не перезаписывает существующий проект, а добавляет копию', async () => {
    const p = await createProject({ name: 'Мир', kind: 'world' });
    const backup = parseBackup(JSON.stringify(await buildBackup([p.id])));
    const res = await importBackup(backup);
    expect(res.copied).toBe(1);
    expect(res.projectIds[0]).not.toBe(p.id);
    const all = await db.projects.toArray();
    expect(all.map((x) => x.name).sort()).toEqual(['Мир', 'Мир (копия)']);
  });

  it('отклоняет чужие и повреждённые файлы', () => {
    expect(() => parseBackup('не json')).toThrow(BackupError);
    expect(() => parseBackup('{"foo":1}')).toThrow(BackupError);
    try {
      parseBackup(JSON.stringify({ app: 'miropisets', formatVersion: 99, projects: [] }));
    } catch (e) {
      expect((e as BackupError).code).toBe('newer-version');
    }
  });

  it('подставляет безопасные значения для неполных данных', () => {
    const b = parseBackup(
      JSON.stringify({ app: 'miropisets', formatVersion: 1, projects: [{ project: { id: 'x', kind: '???' } }] }),
    );
    expect(b.projects[0].project).toMatchObject({ id: 'x', name: '', kind: 'other' });
  });
});
