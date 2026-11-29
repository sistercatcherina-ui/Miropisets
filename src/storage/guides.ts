import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { newId } from './ids';
import type { Guide, GuideChunk } from './types';
import { splitIntoFragments, type ParsedBook } from '../books/parse/split';

export function useGuides(): Guide[] | undefined {
  return useLiveQuery(async () => (await db.guides.toArray()).sort((a, b) => a.createdAt - b.createdAt), []);
}

export function useGuide(id: string | undefined): Guide | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.guides.get(id)) ?? null) : null), [id]);
}

export async function saveParsedGuide(parsed: ParsedBook): Promise<Guide> {
  const now = Date.now();
  const id = newId();
  const chunks: GuideChunk[] = [];
  parsed.chapters.forEach((ch, ci) => {
    for (const text of splitIntoFragments(ch.text)) chunks.push({ id: newId(), guideId: id, index: chunks.length, chapter: ci + 1, text });
  });
  const guide: Guide = {
    id,
    title: parsed.title,
    author: parsed.author,
    chapters: parsed.chapters.map((c) => ({ title: c.title, chars: c.text.length })),
    chars: parsed.chapters.reduce((n, c) => n + c.text.length, 0),
    createdAt: now,
    updatedAt: now,
    enabled: true,
    summary: null,
    progress: null,
  };
  await db.transaction('rw', db.guides, db.guideChunks, async () => {
    await db.guides.add(guide);
    await db.guideChunks.bulkAdd(chunks);
  });
  return guide;
}

export async function updateGuide(id: string, patch: Partial<Omit<Guide, 'id'>>): Promise<void> {
  await db.guides.update(id, { ...patch, updatedAt: Date.now() });
}

export async function loadGuideChunks(guideId: string): Promise<GuideChunk[]> {
  return (await db.guideChunks.where('guideId').equals(guideId).toArray()).sort((a, b) => a.index - b.index);
}

export function useGuideChunks(guideId: string | undefined): GuideChunk[] | undefined {
  return useLiveQuery(async () => (guideId ? loadGuideChunks(guideId) : []), [guideId]);
}

export async function getGuideChunk(id: string): Promise<GuideChunk | undefined> {
  return db.guideChunks.get(id);
}

/** Удаляет учебник с текстом. Только после подтверждения. */
export async function deleteGuide(id: string): Promise<void> {
  await db.transaction('rw', db.guides, db.guideChunks, async () => {
    await db.guideChunks.where('guideId').equals(id).delete();
    await db.guides.delete(id);
  });
}

/** Включённые учебники и все их фрагменты — для советов ИИ. */
export async function loadEnabledGuides(): Promise<{ guides: Guide[]; chunks: GuideChunk[] }> {
  const guides = (await db.guides.toArray()).filter((g) => g.enabled);
  if (!guides.length) return { guides, chunks: [] };
  const ids = new Set(guides.map((g) => g.id));
  const chunks = (await db.guideChunks.toArray()).filter((c) => ids.has(c.guideId));
  return { guides, chunks };
}
