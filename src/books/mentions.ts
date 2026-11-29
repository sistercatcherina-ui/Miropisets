import type { BookChunk, BookEntity, TextChunk } from '../storage/types';

/** Слова-обращения, которые не считаем именем: «Капитан Ольга» → ищем «Ольга». */
const TITLES = new Set(
  (
    'капитан магистр старая старый старуха король королева принц принцесса господин госпожа мистер миссис мисс ' +
    'доктор профессор сэр леди лорд граф графиня князь княгиня барон баронесса отец мать брат сестра дядя тётя ' +
    'тетя бабушка дедушка святой святая мастер учитель'
  ).split(' '),
);

/** Основа слова для поиска с окончаниями: «Мира» → «Мир» (найдёт «Миры», «Мире», «Мирой»). */
function stem(word: string): string {
  return word.length >= 4 && /[аеёиоуыэюяйь]$/i.test(word) ? word.slice(0, -1) : word;
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Регулярное выражение для поиска героя по всем его именам (с учётом падежных окончаний). */
export function mentionPattern(entity: Pick<BookEntity, 'name' | 'aliases'>): RegExp | null {
  const stems = new Set<string>();
  // Из каждого имени берём первое слово-имя («Мира Вельт» → «Мира»): фамилия бывает общей у родственников.
  for (const name of [entity.name, ...entity.aliases]) {
    const word = name
      .split(/[\s«»"'(),.-]+/)
      .find((w) => w.length >= 3 && !TITLES.has(w.toLowerCase()) && w[0] !== w[0].toLowerCase());
    if (word) stems.add(stem(word));
  }
  if (!stems.size) return null;
  const alt = [...stems]
    .sort((a, b) => b.length - a.length)
    .map(escapeRe)
    .join('|');
  return new RegExp(`(?<!\\p{L})(?:${alt})\\p{Ll}{0,3}(?!\\p{L})`, 'gu');
}

/** Сколько раз герой встречается в каждой главе. Соседние слова одного имени («Ольга Стриж») — одно упоминание. */
export function countMentions(
  entity: Pick<BookEntity, 'name' | 'aliases'>,
  chunks: BookChunk[],
  chapters: number,
): number[] {
  const counts: number[] = new Array(chapters).fill(0);
  const re = mentionPattern(entity);
  if (!re) return counts;
  for (const c of chunks) {
    let prevEnd = -10;
    for (const m of c.text.matchAll(re)) {
      const start = m.index ?? 0;
      if (start > prevEnd + 2) counts[c.chapter - 1]++;
      prevEnd = start + m[0].length;
    }
  }
  return counts;
}

/** Нормализация для сравнения имён: регистр, «ё», лишние пробелы. */
export function normName(s: string): string {
  return s.toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
}

const STOP = new Set(
  (
    'как кто что где когда почему зачем какой какая какие каком какую чем чём это эта этот эти был была были было ' +
    'есть его она они оно ему ней них него для при про над под без или если тот той там тут так уже еще ещё все всё ' +
    'весь вся книге книга книги главе глава глав появился появилась появилось'
  ).split(' '),
);

/** Слова вопроса → основы для поиска фрагментов. */
export function queryStems(q: string): string[] {
  const words = normName(q)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 3 && !STOP.has(w));
  return [...new Set(words.map((w) => (w.length >= 5 ? w.slice(0, -2) : w.length === 4 ? w.slice(0, -1) : w)))];
}

/** Находит самые подходящие к вопросу фрагменты книги (поиск по словам с весами). */
export function searchChunks<C extends TextChunk>(question: string, chunks: C[], entities: BookEntity[], limit = 8): C[] {
  let stems = queryStems(question);
  // Если в вопросе есть имя героя — ищем и по другим его именам.
  const qStems = new Set(stems);
  for (const e of entities) {
    const names = [e.name, ...e.aliases];
    if (names.some((n) => queryStems(n).some((s) => qStems.has(s)))) {
      stems = [...stems, ...names.flatMap((n) => queryStems(n))];
    }
  }
  stems = [...new Set(stems)];
  if (!stems.length) return chunks.slice(0, limit);
  const texts = chunks.map((c) => normName(c.text));
  const df = stems.map((s) => texts.filter((t) => t.includes(s)).length);
  const n = chunks.length;
  const scored = chunks.map((c, i) => {
    let score = 0;
    stems.forEach((s, j) => {
      if (!df[j]) return;
      const hits = texts[i].split(s).length - 1;
      if (hits) score += (1 + Math.log(hits)) * Math.log(1 + n / df[j]);
    });
    return { c, score };
  });
  const top = scored
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  return (top.length ? top.map((x) => x.c) : chunks.slice(0, limit)).sort((a, b) => a.index - b.index);
}
