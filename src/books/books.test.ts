import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../storage/db';
import { createProject, deleteProject } from '../storage/projects';
import { deleteBook, loadBookChunks, saveParsedBook } from '../storage/books';
import { createCardsFromBook } from '../storage/bookCards';
import { buildBackup, importBackup, parseBackup } from '../storage/backup';
import { decodeText, parseBookText } from './parse';
import { splitIntoChapters, splitIntoFragments } from './parse/split';
import { countMentions, searchChunks } from './mentions';
import { buildParts } from './parts';
import { mergeResults } from './analyze';
import type { BookPartResult } from '../storage/types';

// Поиск дублей через ИИ подменяем: «Мира» и «Мира Вельт» — одно лицо.
vi.mock('../ai/books', () => ({
  findDuplicates: vi.fn(async (items: { name: string }[]) => {
    const a = items.findIndex((i) => i.name === 'Мирка');
    const b = items.findIndex((i) => i.name === 'Мира Вельт');
    return a >= 0 && b >= 0 ? [[b, a]] : [];
  }),
}));

beforeEach(async () => {
  await Promise.all(['projects', 'books', 'bookChunks', 'cards'].map((n) => db.table(n).clear()));
});

const TEXT = `Хроники маяка

Глава 1. Буря
Мира Вельт поднялась на маяк. Отец ушёл в море.
Мире было страшно, но Мира не плакала.

Глава 2. Дневник
Корвин Дол приплыл на остров. Мирка спряталась.
Миру искали до утра.

Глава 3. Побег
Капитан Ольга Стриж забрала Миру на корабль.`;

describe('главы и фрагменты', () => {
  it('находит главы по заголовкам', () => {
    const ch = splitIntoChapters(TEXT);
    expect(ch.map((c) => c.title)).toEqual(['Глава 1. Буря', 'Глава 2. Дневник', 'Глава 3. Побег']);
    expect(ch[0].text).toContain('Мира Вельт');
  });

  it('без заголовков режет текст на части', () => {
    const long = Array.from({ length: 400 }, (_, i) => `Абзац номер ${i}, в нём немного текста про море и маяк.`).join('\n');
    const ch = splitIntoChapters(long);
    expect(ch.length).toBeGreaterThan(1);
    expect(ch[0].title).toBe('Часть 1');
  });

  it('фрагменты не длиннее заданного и не теряют текст', () => {
    const text = Array.from({ length: 50 }, (_, i) => `Предложение ${i}. `.repeat(10)).join('\n');
    const fr = splitIntoFragments(text, 500);
    expect(Math.max(...fr.map((f) => f.length))).toBeLessThan(800);
    expect(fr.join('').replace(/\s/g, '').length).toBe(text.replace(/\s/g, '').length);
  });

  it('читает текст в кодировке Windows-1251', () => {
    // «Привет» в cp1251
    const bytes = new Uint8Array([0xcf, 0xf0, 0xe8, 0xe2, 0xe5, 0xf2]);
    expect(decodeText(bytes.buffer)).toBe('Привет');
    expect(decodeText(new TextEncoder().encode('Ёлка').buffer as ArrayBuffer)).toBe('Ёлка');
  });
});

describe('книга в базе', () => {
  it('сохраняется фрагментами, попадает в копию и удаляется', async () => {
    const p = await createProject({ name: 'П', kind: 'book' });
    const book = await saveParsedBook(p.id, parseBookText(TEXT, 'Хроники'));
    const chunks = await loadBookChunks(book.id);
    expect(book.chapters).toHaveLength(3);
    expect(chunks.map((c) => c.chapter)).toEqual([1, 2, 3]);
    const backup = parseBackup(JSON.stringify(await buildBackup([p.id])));
    expect(backup.projects[0].tables.bookChunks).toHaveLength(3);
    const { projectIds } = await importBackup(backup);
    expect(await db.bookChunks.where('projectId').equals(projectIds[0]).count()).toBe(3);
    await deleteBook(book.id);
    expect(await db.bookChunks.where('bookId').equals(book.id).count()).toBe(0);
    await deleteProject(projectIds[0]);
    expect(await db.books.count()).toBe(0);
  });

  it('части для ИИ содержат метки глав', async () => {
    const p = await createProject({ name: 'П', kind: 'book' });
    const book = await saveParsedBook(p.id, parseBookText(TEXT, 'Хроники'));
    const parts = buildParts(book, await loadBookChunks(book.id));
    expect(parts).toHaveLength(1);
    expect(parts[0]).toContain('=== Глава 2: Глава 2. Дневник ===');
  });

  it('считает упоминания по главам с падежами и прозвищами, ищет фрагменты', async () => {
    const p = await createProject({ name: 'П', kind: 'book' });
    const book = await saveParsedBook(p.id, parseBookText(TEXT, 'Хроники'));
    const chunks = await loadBookChunks(book.id);
    const mira = { name: 'Мира Вельт', aliases: ['Мирка'] };
    // гл.1: «Мира Вельт» (одно упоминание), «Мире», «Мира»; гл.2: «Мирка», «Миру»; гл.3: «Миру»
    expect(countMentions(mira, chunks, 3)).toEqual([3, 2, 1]);
    expect(countMentions({ name: 'Капитан Ольга Стриж', aliases: [] }, chunks, 3)).toEqual([0, 0, 1]);
    const found = searchChunks('Кто такой Корвин?', chunks, []);
    expect(found[0].chapter).toBe(2);
  });
});

describe('объединение находок', () => {
  it('склеивает одинаковые имена и дубли, найденные ИИ; переносит связи', async () => {
    const parts: BookPartResult[] = [
      {
        entities: [
          { type: 'character', name: 'Мира Вельт', aliases: ['Мира'], description: 'Дочь смотрителя.', chapters: [1] },
          { type: 'character', name: 'Корвин Дол', aliases: [], description: 'Глава гильдии.', chapters: [2] },
        ],
        relations: [{ a: 'Мира', b: 'Корвин Дол', label: 'враг' }],
      },
      {
        entities: [
          { type: 'character', name: 'Мира', aliases: [], description: 'Смелая девочка.', chapters: [3] },
          { type: 'character', name: 'Мирка', aliases: [], description: 'Прячется.', chapters: [2] },
          { type: 'event', name: 'Побег', aliases: [], description: 'Мира уплывает.', chapters: [3] },
        ],
        relations: [],
      },
    ];
    const a = await mergeResults(parts);
    const chars = a.entities.filter((e) => e.type === 'character');
    expect(chars).toHaveLength(2);
    const mira = chars.find((e) => e.name === 'Мира Вельт')!;
    expect(mira.chapters).toEqual([1, 2, 3]);
    expect(mira.aliases).toEqual(expect.arrayContaining(['Мира', 'Мирка']));
    expect(a.relations).toHaveLength(1);
    expect(a.relations[0].a).toBe(mira.id);
  });

  it('создаёт карточки из выбранных находок со связями', async () => {
    const p = await createProject({ name: 'П', kind: 'book' });
    const book = await saveParsedBook(p.id, parseBookText(TEXT, 'Хроники'));
    const analysis = await mergeResults([
      {
        entities: [
          { type: 'character', name: 'Мира Вельт', aliases: ['Мирка'], description: 'Дочь смотрителя.', chapters: [1, 2] },
          { type: 'character', name: 'Корвин Дол', aliases: [], description: 'Глава гильдии.', chapters: [2] },
          { type: 'event', name: 'Буря', aliases: [], description: 'Маяк гаснет.', chapters: [1] },
        ],
        relations: [{ a: 'Мира Вельт', b: 'Корвин Дол', label: 'враг' }],
      },
    ]);
    await db.books.update(book.id, { analysis });
    const fresh = (await db.books.get(book.id))!;
    const n = await createCardsFromBook(fresh, fresh.analysis!.entities.map((e) => e.id));
    expect(n).toBe(3);
    const cards = await db.cards.where('projectId').equals(p.id).toArray();
    const mira = cards.find((c) => c.title === 'Мира Вельт')!;
    expect(mira.values.notes).toBe('Дочь смотрителя.');
    expect(mira.customFields.map((f) => f.label)).toEqual(['Другие имена', 'Из книги']);
    expect(mira.links[0]).toMatchObject({ label: 'враг', targetId: cards.find((c) => c.title === 'Корвин Дол')!.id });
    expect(cards.find((c) => c.type === 'event')!.values.time).toBe('Глава 1');
    // повторно те же карточки не создаются
    expect(await createCardsFromBook((await db.books.get(book.id))!, fresh.analysis!.entities.map((e) => e.id))).toBe(0);
  });
});
