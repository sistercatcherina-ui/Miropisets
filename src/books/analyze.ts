import { analyzePart, findDuplicates } from '../ai/books';
import { getAiSettings } from '../ai/settings';
import { newId } from '../storage/ids';
import { loadBookChunks, updateBook } from '../storage/books';
import type { Book, BookAnalysis, BookEntity, BookPartResult, BookRelation } from '../storage/types';
import { normName } from './mentions';
import { buildParts } from './parts';

/** Сколько частей читаем одновременно — быстрее, но без перегрузки сервиса. */
const PARALLEL = 3;

export interface AnalysisProgress {
  done: number;
  total: number;
  stage: 'reading' | 'merging';
}

/**
 * Разбор книги: части по очереди (по 3 одновременно) → объединение находок → поиск дублей с ИИ.
 * Результат каждой части сразу сохраняется, поэтому прерванный разбор можно продолжить.
 */
export async function runAnalysis(
  book: Book,
  onProgress: (p: AnalysisProgress) => void,
  signal: AbortSignal,
): Promise<void> {
  const chunks = await loadBookChunks(book.id);
  const parts = buildParts(book, chunks);
  const results: (BookPartResult | null)[] =
    book.progress?.parts.length === parts.length ? [...book.progress.parts] : new Array(parts.length).fill(null);

  let done = results.filter(Boolean).length;
  onProgress({ done, total: parts.length, stage: 'reading' });

  // Если один запрос упал — останавливаем и остальные.
  const inner = new AbortController();
  const abort = () => inner.abort();
  signal.addEventListener('abort', abort);
  let next = 0;
  const worker = async () => {
    while (next < parts.length) {
      const i = next++;
      if (results[i]) continue;
      results[i] = await analyzePart(book.title, parts[i], i + 1, parts.length, inner.signal);
      await updateBook(book.id, { progress: { parts: results } });
      onProgress({ done: ++done, total: parts.length, stage: 'reading' });
    }
  };
  try {
    await Promise.all(
      Array.from({ length: PARALLEL }, () =>
        worker().catch((e) => {
          inner.abort();
          throw e;
        }),
      ),
    );
  } finally {
    signal.removeEventListener('abort', abort);
  }

  onProgress({ done, total: parts.length, stage: 'merging' });
  const analysis = await mergeResults(results.filter((r): r is BookPartResult => !!r), signal);
  // Карточки, уже созданные по прошлому разбору, остаются привязанными.
  for (const e of analysis.entities) {
    const old = book.analysis?.entities.find((o) => o.type === e.type && normName(o.name) === normName(e.name) && o.cardId);
    if (old) e.cardId = old.cardId;
  }
  await updateBook(book.id, { analysis, progress: null });
}

/** Объединяет находки всех частей: сначала совпадающие имена, потом дубли, которые нашёл ИИ. */
export async function mergeResults(parts: BookPartResult[], signal?: AbortSignal): Promise<BookAnalysis> {
  let entities: BookEntity[] = [];
  for (const p of parts) for (const e of p.entities) addEntity(entities, { ...e, id: newId() });

  // Один герой под разными именами — спрашиваем ИИ (персонажи, места, группы).
  const candidates = entities.filter((e) => e.type === 'character' || e.type === 'place' || e.type === 'faction').slice(0, 250);
  if (candidates.length > 1) {
    const groups = await findDuplicates(candidates, signal);
    const gone = new Set<string>();
    for (const g of groups) {
      const items = g.map((i) => candidates[i]).filter((e) => !gone.has(e.id));
      if (items.length < 2 || items.some((e) => e.type !== items[0].type)) continue;
      const [main, ...rest] = items;
      for (const r of rest) {
        mergeInto(main, r);
        gone.add(r.id);
      }
    }
    entities = entities.filter((e) => !gone.has(e.id));
  }

  // Отношения: имена → находки.
  const byName = new Map<string, string>();
  for (const e of entities) {
    if (e.type === 'event' || e.type === 'fact' || e.type === 'rule') continue;
    for (const n of [e.name, ...e.aliases]) if (!byName.has(normName(n))) byName.set(normName(n), e.id);
  }
  const relations: BookRelation[] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    for (const r of p.relations) {
      const a = byName.get(normName(r.a));
      const b = byName.get(normName(r.b));
      if (!a || !b || a === b) continue;
      const key = [a, b].sort().join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      relations.push({ a, b, label: r.label.trim() });
    }
  }

  const facts = entities.filter((e) => e.type === 'fact').slice(0, 30);
  entities = [...entities.filter((e) => e.type !== 'fact'), ...facts];
  const s = getAiSettings();
  return { entities, relations, finishedAt: Date.now(), model: s.models[s.provider] };
}

function names(e: Pick<BookEntity, 'name' | 'aliases'>): Set<string> {
  return new Set([e.name, ...e.aliases].map(normName).filter(Boolean));
}

/** Добавляет находку: если такая уже есть (то же имя или прозвище того же типа) — объединяет. */
export function addEntity(list: BookEntity[], e: BookEntity): void {
  const n = names(e);
  const same = list.find((x) => {
    if (x.type !== e.type) return false;
    if (e.type === 'event' || e.type === 'fact') return normName(x.name) === normName(e.name);
    for (const k of names(x)) if (n.has(k)) return true;
    return false;
  });
  if (same) mergeInto(same, e);
  else list.push({ ...e, aliases: [...new Set(e.aliases)].filter((a) => normName(a) !== normName(e.name)) });
}

function mergeInto(main: BookEntity, other: BookEntity): void {
  // Основным именем делаем более полное («Мира Вельт», а не «Мира»).
  if (other.name.split(' ').length > main.name.split(' ').length) {
    main.aliases.push(main.name);
    main.name = other.name;
  } else {
    main.aliases.push(other.name);
  }
  const all = [...main.aliases, ...other.aliases];
  const uniq = new Map<string, string>();
  for (const a of all) if (normName(a) !== normName(main.name) && !uniq.has(normName(a))) uniq.set(normName(a), a);
  main.aliases = [...uniq.values()];
  if (other.description && !main.description.includes(other.description) && main.description.length < 500) {
    main.description = `${main.description} ${other.description}`.trim();
  }
  main.chapters = [...new Set([...main.chapters, ...other.chapters])].sort((a, b) => a - b);
  main.cardId ??= other.cardId;
}
