import type { TextChunk } from '../storage/types';

/** Размер одной части книги для разбора ИИ (в знаках). */
export const PART_SIZE = 30_000;

/**
 * Делит книгу на части для ИИ. Внутри части вставлены метки глав «=== Глава N: название ===»,
 * чтобы ИИ мог указать, в каких главах что встречается.
 */
export function buildParts(book: { chapters: { title: string }[] }, chunks: TextChunk[]): string[] {
  const parts: string[] = [];
  let buf = '';
  let lastChapter = 0;
  for (const c of chunks) {
    let piece = '';
    if (c.chapter !== lastChapter) {
      piece += `\n=== Глава ${c.chapter}: ${book.chapters[c.chapter - 1]?.title ?? ''} ===\n`;
      lastChapter = c.chapter;
    }
    piece += `${c.text}\n`;
    if (buf.length + piece.length > PART_SIZE && buf) {
      parts.push(buf);
      // новая часть начинается с напоминания, какая сейчас глава
      buf = piece.startsWith('\n===') ? '' : `=== Глава ${c.chapter} (продолжение) ===\n`;
    }
    buf += piece;
  }
  if (buf.trim()) parts.push(buf);
  return parts;
}
