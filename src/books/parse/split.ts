/** Глава книги после разбора файла. */
export interface ParsedChapter {
  title: string;
  text: string;
}

export interface ParsedBook {
  title: string;
  author: string;
  chapters: ParsedChapter[];
}

/** Строка похожа на заголовок главы: «Глава 3», «ГЛАВА ПЕРВАЯ», «Часть II», «Пролог», «Chapter 1», «III». */
const HEADING = new RegExp(
  [
    '^(глава|часть|книга|chapter|part|book)\\s+([0-9]+|[ivxlcdm]+|[а-яё]+)\\b.{0,80}$',
    '^(пролог|эпилог|предисловие|послесловие|prologue|epilogue)\\b.{0,80}$',
    '^([ivxlcdm]{1,7}|[0-9]{1,3})\\.?$',
  ].join('|'),
  'i',
);

export function isHeading(line: string): boolean {
  const s = line.trim();
  return s.length > 0 && s.length <= 90 && HEADING.test(s);
}

/** Приводит текст к одному виду: переносы строк, лишние пробелы. */
export function cleanText(s: string): string {
  return s
    .replace(/\r\n?/g, '\n')
    .replace(/ /g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const PSEUDO_CHAPTER = 15_000;

/**
 * Делит сплошной текст на главы по заголовкам. Если заголовков нет —
 * режет на части примерно по 15 000 знаков (по границам абзацев).
 */
export function splitIntoChapters(text: string, fallbackTitle = 'Часть'): ParsedChapter[] {
  const lines = cleanText(text).split('\n');
  const chapters: ParsedChapter[] = [];
  let current: ParsedChapter | null = null;
  let preface: string[] = [];
  for (const line of lines) {
    if (isHeading(line)) {
      if (current) chapters.push(current);
      current = { title: line.trim(), text: '' };
    } else if (current) {
      current.text += `${line}\n`;
    } else {
      preface.push(line);
    }
  }
  if (current) chapters.push(current);

  const prefaceText = preface.join('\n').trim();
  if (chapters.length >= 2) {
    if (prefaceText.length > 300) chapters.unshift({ title: 'Начало', text: prefaceText });
    return chapters.map((c) => ({ ...c, text: c.text.trim() })).filter((c) => c.text);
  }

  // Заголовков не нашлось — режем на части.
  const all = cleanText(text);
  const paras = all.split(/\n\s*\n|\n/);
  const out: ParsedChapter[] = [];
  let buf = '';
  for (const p of paras) {
    if (buf.length + p.length > PSEUDO_CHAPTER && buf) {
      out.push({ title: `${fallbackTitle} ${out.length + 1}`, text: buf.trim() });
      buf = '';
    }
    buf += `${p}\n\n`;
  }
  if (buf.trim()) out.push({ title: `${fallbackTitle} ${out.length + 1}`, text: buf.trim() });
  return out;
}

/** Делит текст главы на фрагменты примерно по `size` знаков, не разрывая абзацы. */
export function splitIntoFragments(text: string, size = 1500): string[] {
  const paras = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  let buf = '';
  for (const p of paras) {
    if (p.length > size * 1.5) {
      if (buf) out.push(buf.trim());
      buf = '';
      // очень длинный абзац режем по предложениям
      let piece = '';
      for (const sentence of p.split(/(?<=[.!?…])\s+/)) {
        if (piece.length + sentence.length > size && piece) {
          out.push(piece.trim());
          piece = '';
        }
        piece += `${sentence} `;
      }
      if (piece.trim()) buf = piece;
      continue;
    }
    if (buf.length + p.length > size && buf) {
      out.push(buf.trim());
      buf = '';
    }
    buf += `${p}\n`;
  }
  if (buf.trim()) out.push(buf.trim());
  return out;
}

export function titleFromFileName(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim() || 'Книга';
}
