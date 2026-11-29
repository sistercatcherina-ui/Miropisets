import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { newId } from './ids';
import type { Book, BookChunk } from './types';
import { splitIntoFragments, type ParsedBook } from '../books/parse/split';

export function useBooks(projectId: string | undefined): Book[] | undefined {
  return useLiveQuery(
    async () =>
      projectId ? (await db.books.where('projectId').equals(projectId).toArray()).sort((a, b) => a.createdAt - b.createdAt) : [],
    [projectId],
  );
}

/** undefined — загружается, null — книги нет. */
export function useBook(id: string | undefined): Book | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.books.get(id)) ?? null) : null), [id]);
}

/** Сохраняет разобранную книгу: описание + текст фрагментами по ~1500 знаков. */
export async function saveParsedBook(projectId: string, parsed: ParsedBook): Promise<Book> {
  const now = Date.now();
  const id = newId();
  const chunks: BookChunk[] = [];
  parsed.chapters.forEach((ch, ci) => {
    for (const text of splitIntoFragments(ch.text)) {
      chunks.push({ id: newId(), projectId, bookId: id, index: chunks.length, chapter: ci + 1, text });
    }
  });
  const book: Book = {
    id,
    projectId,
    title: parsed.title,
    author: parsed.author,
    chapters: parsed.chapters.map((c) => ({ title: c.title, chars: c.text.length })),
    chars: parsed.chapters.reduce((n, c) => n + c.text.length, 0),
    createdAt: now,
    updatedAt: now,
    analysis: null,
    progress: null,
  };
  await db.transaction('rw', db.books, db.bookChunks, db.projects, async () => {
    await db.books.add(book);
    await db.bookChunks.bulkAdd(chunks);
    await db.projects.update(projectId, { updatedAt: now });
  });
  return book;
}

export async function updateBook(id: string, patch: Partial<Omit<Book, 'id' | 'projectId'>>): Promise<void> {
  await db.books.update(id, { ...patch, updatedAt: Date.now() });
}

export async function loadBookChunks(bookId: string): Promise<BookChunk[]> {
  return (await db.bookChunks.where('bookId').equals(bookId).toArray()).sort((a, b) => a.index - b.index);
}

export function useBookChunks(bookId: string | undefined): BookChunk[] | undefined {
  return useLiveQuery(async () => (bookId ? loadBookChunks(bookId) : []), [bookId]);
}

/** Удаляет книгу вместе с текстом. Карточки, созданные из неё, остаются. Только после подтверждения. */
export async function deleteBook(id: string): Promise<void> {
  await db.transaction('rw', db.books, db.bookChunks, async () => {
    await db.bookChunks.where('bookId').equals(id).delete();
    await db.books.delete(id);
  });
}

export async function getBookChunk(id: string): Promise<BookChunk | undefined> {
  return db.bookChunks.get(id);
}
