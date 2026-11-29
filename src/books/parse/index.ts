import { splitIntoChapters, titleFromFileName, cleanText, isHeading, type ParsedBook } from './split';

export type { ParsedBook, ParsedChapter } from './split';

export class ParseError extends Error {
  constructor(public readonly code: 'unsupported' | 'empty' | 'scan' | 'broken') {
    super(code);
  }
}

/** Читает файл книги (.txt, .docx, .epub, .pdf) и делит его на главы. Библиотеки грузятся по требованию. */
export async function parseBookFile(file: File): Promise<ParsedBook> {
  const ext = file.name.toLowerCase().split('.').pop();
  const fallbackTitle = titleFromFileName(file.name);
  let book: ParsedBook;
  try {
    if (ext === 'txt' || ext === 'md' || file.type === 'text/plain') {
      const text = decodeText(await file.arrayBuffer());
      book = { title: titleFromText(text) ?? fallbackTitle, author: '', chapters: splitIntoChapters(text) };
    } else if (ext === 'docx') {
      book = await (await import('./docx')).parseDocx(await file.arrayBuffer(), fallbackTitle);
    } else if (ext === 'epub') {
      book = await (await import('./epub')).parseEpub(await file.arrayBuffer(), fallbackTitle);
    } else if (ext === 'pdf') {
      book = await (await import('./pdf')).parsePdf(await file.arrayBuffer(), fallbackTitle);
    } else {
      throw new ParseError('unsupported');
    }
  } catch (e) {
    if (e instanceof ParseError) throw e;
    console.error(e);
    throw new ParseError('broken');
  }
  return finish(book);
}

export function parseBookText(text: string, title: string): ParsedBook {
  return finish({ title: title.trim() || titleFromText(text) || 'Текст', author: '', chapters: splitIntoChapters(text) });
}

/** Если первая строка текста короткая и это не «Глава 1» — скорее всего, это название книги. */
function titleFromText(text: string): string | null {
  const first = text.replace(/^\uFEFF/, '').trim().split('\n')[0]?.trim() ?? '';
  return first && first.length <= 80 && !isHeading(first) && !/[.!?…]$/.test(first) ? first : null;
}

function finish(book: ParsedBook): ParsedBook {
  const chapters = book.chapters.map((c) => ({ title: c.title.trim(), text: cleanText(c.text) })).filter((c) => c.text);
  if (!chapters.length) throw new ParseError('empty');
  return { ...book, chapters };
}

/** Текстовые файлы на русском бывают в UTF-8 или в старой кодировке Windows-1251. */
export function decodeText(buf: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buf).replace(/^﻿/, '');
  } catch {
    return new TextDecoder('windows-1251').decode(buf);
  }
}
