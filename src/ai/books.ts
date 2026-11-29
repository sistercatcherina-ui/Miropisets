import { z } from 'zod';
import { getAdapter } from './index';
import type { BookChunk, BookEntity, BookEntityType, BookPartResult } from '../storage/types';

/**
 * ИИ и книги: разбор части текста, объединение дублей (один герой под разными именами),
 * ответы на вопросы по книге со ссылками на места в тексте.
 */
const BASE = `Ты — внимательный литературный аналитик. Ты читаешь книгу по частям и помогаешь автору собрать базу знаний.
Отвечай по-русски. Опирайся только на текст книги, ничего не выдумывай.`;

const Named = z.object({ name: z.string(), aliases: z.array(z.string()), description: z.string(), chapters: z.array(z.number()) });
const Simple = z.object({ name: z.string(), description: z.string(), chapters: z.array(z.number()) });

const PartSchema = z.object({
  characters: z.array(Named),
  places: z.array(Simple),
  events: z.array(Simple),
  rules: z.array(Simple),
  factions: z.array(Simple),
  facts: z.array(z.object({ text: z.string(), chapters: z.array(z.number()) })),
  relations: z.array(z.object({ a: z.string(), b: z.string(), label: z.string() })),
});

const PART_EXAMPLE = JSON.stringify({
  characters: [{ name: 'Полное имя', aliases: ['другое имя'], description: '…', chapters: [1] }],
  places: [{ name: '…', description: '…', chapters: [1] }],
  events: [{ name: 'Короткое название события', description: '…', chapters: [2] }],
  rules: [{ name: '…', description: '…', chapters: [1] }],
  factions: [{ name: '…', description: '…', chapters: [3] }],
  facts: [{ text: '…', chapters: [2] }],
  relations: [{ a: 'Имя 1', b: 'Имя 2', label: 'сестра' }],
});

/** Разбор одной части книги. */
export async function analyzePart(
  bookTitle: string,
  partText: string,
  partNo: number,
  total: number,
  signal?: AbortSignal,
): Promise<BookPartResult> {
  const adapter = await getAdapter();
  const r = await adapter.json({
    system: BASE,
    schema: PartSchema,
    shapeExample: PART_EXAMPLE,
    signal,
    messages: [
      {
        role: 'user',
        content: `Книга «${bookTitle}», часть ${partNo} из ${total}. Главы отмечены строками «=== Глава N: … ===».

ТЕКСТ:
${partText}

ЗАДАНИЕ: выпиши из этой части:
- characters — персонажи: полное имя (name), другие имена и прозвища (aliases), кто это и что о нём известно (description, 1–2 предложения);
- places — места; events — важные события (name — короткое название, description — что произошло);
- rules — правила мира: магия, технологии, законы, деньги, религия; factions — группы, организации, семьи;
- facts — до 5 самых важных фактов или коротких цитат этой части;
- relations — отношения между персонажами (a и b — имена, label — кем приходятся: «сестра», «враг», «учитель»).
Для каждого пункта в chapters укажи номера глав из меток, где это встречается в этой части.
Только значимое для сюжета; второстепенных прохожих не нужно. Если чего-то нет — пустой список.`,
      },
    ],
  });
  const ents: BookPartResult['entities'] = [];
  const push = (type: BookEntityType, name: string, aliases: string[], description: string, chapters: number[]) => {
    if (name.trim()) ents.push({ type, name: name.trim(), aliases: aliases.map((a) => a.trim()).filter(Boolean), description: description.trim(), chapters: chapters.filter((n) => Number.isFinite(n) && n > 0).map(Math.round) });
  };
  r.characters.forEach((c) => push('character', c.name, c.aliases, c.description, c.chapters));
  r.places.forEach((c) => push('place', c.name, [], c.description, c.chapters));
  r.events.forEach((c) => push('event', c.name, [], c.description, c.chapters));
  r.rules.forEach((c) => push('rule', c.name, [], c.description, c.chapters));
  r.factions.forEach((c) => push('faction', c.name, [], c.description, c.chapters));
  r.facts.forEach((c) => push('fact', c.text.slice(0, 120), [], c.text, c.chapters));
  return { entities: ents, relations: r.relations.filter((x) => x.a.trim() && x.b.trim()) };
}

const GroupsSchema = z.object({ groups: z.array(z.object({ ids: z.array(z.number()) })) });

/** Просит ИИ найти дубли: один и тот же герой (место, группа) под разными именами. Возвращает группы номеров. */
export async function findDuplicates(
  items: Pick<BookEntity, 'type' | 'name' | 'aliases' | 'description'>[],
  signal?: AbortSignal,
): Promise<number[][]> {
  if (items.length < 2) return [];
  const list = items
    .map((e, i) => `${i + 1}. [${e.type}] ${e.name}${e.aliases.length ? ` (${e.aliases.join(', ')})` : ''} — ${e.description.slice(0, 160)}`)
    .join('\n');
  const adapter = await getAdapter();
  const r = await adapter.json({
    system: BASE,
    schema: GroupsSchema,
    shapeExample: '{"groups":[{"ids":[1,4]},{"ids":[2,7,9]}]}',
    signal,
    messages: [
      {
        role: 'user',
        content: `Это находки из разных частей одной книги. Некоторые — один и тот же персонаж, место или группа под разными именами
(полное имя и прозвище, имя и должность, разное написание).

${list}

ЗАДАНИЕ: верни группы номеров, которые обозначают одно и то же (только одного типа). Каждый номер — не больше чем в одной группе.
Если сомневаешься — не объединяй. Если дублей нет — пустой список groups.`,
      },
    ],
  });
  return r.groups.map((g) => g.ids.filter((i) => i >= 1 && i <= items.length).map((i) => i - 1)).filter((g) => g.length > 1);
}

const AnswerSchema = z.object({
  answer: z.string(),
  citations: z.array(z.object({ fragment: z.number(), quote: z.string() })),
});

export interface BookAnswer {
  answer: string;
  citations: { chunk: BookChunk; quote: string }[];
}

/** Ответ на вопрос по книге по найденным фрагментам, со ссылками на места в тексте. */
export async function askBook(
  bookTitle: string,
  chapterTitles: string[],
  question: string,
  fragments: BookChunk[],
  summary: string,
  signal?: AbortSignal,
): Promise<BookAnswer> {
  const text = fragments
    .map((f, i) => `[Ф${i + 1}] (глава ${f.chapter}: ${chapterTitles[f.chapter - 1] ?? ''})\n${f.text}`)
    .join('\n\n');
  const adapter = await getAdapter();
  const r = await adapter.json({
    system: BASE,
    schema: AnswerSchema,
    shapeExample: '{"answer":"…","citations":[{"fragment":1,"quote":"короткая цитата"}]}',
    signal,
    messages: [
      {
        role: 'user',
        content: `Книга «${bookTitle}».
${summary ? `\nКРАТКО О КНИГЕ (из разбора):\n${summary}\n` : ''}
ФРАГМЕНТЫ ТЕКСТА:
${text}

ВОПРОС: ${question}

ЗАДАНИЕ: ответь на вопрос по этим фрагментам — понятно, 2–6 предложений; упомяни главы.
Если во фрагментах ответа нет — честно так и скажи.
citations — номера фрагментов, на которые опирается ответ, и короткая точная цитата из каждого (до 20 слов).`,
      },
    ],
  });
  return {
    answer: r.answer.trim(),
    citations: r.citations
      .filter((c) => c.fragment >= 1 && c.fragment <= fragments.length)
      .map((c) => ({ chunk: fragments[c.fragment - 1], quote: c.quote.trim() })),
  };
}
