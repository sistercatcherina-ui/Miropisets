import { summarizeGuidePart } from '../ai/guides';
import { getAiSettings } from '../ai/settings';
import { newId } from '../storage/ids';
import { loadGuideChunks, updateGuide } from '../storage/guides';
import type { Guide, GuidePartResult, GuidePrinciple } from '../storage/types';
import type { AnalysisProgress } from './analyze';
import { normName } from './mentions';
import { buildParts } from './parts';

const PARALLEL = 3;
const MAX_PRINCIPLES = 80;

/** Конспект учебника по частям (по 3 одновременно); прогресс сохраняется — можно продолжить. */
export async function runGuideSummary(
  guide: Guide,
  onProgress: (p: AnalysisProgress) => void,
  signal: AbortSignal,
): Promise<void> {
  const parts = buildParts(guide, await loadGuideChunks(guide.id));
  const results: (GuidePartResult | null)[] =
    guide.progress?.parts.length === parts.length ? [...guide.progress.parts] : new Array(parts.length).fill(null);
  let done = results.filter(Boolean).length;
  onProgress({ done, total: parts.length, stage: 'reading' });

  const inner = new AbortController();
  const abort = () => inner.abort();
  signal.addEventListener('abort', abort);
  let next = 0;
  const worker = async () => {
    while (next < parts.length) {
      const i = next++;
      if (results[i]) continue;
      results[i] = await summarizeGuidePart(guide.title, parts[i], i + 1, parts.length, inner.signal);
      await updateGuide(guide.id, { progress: { parts: results } });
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

  const s = getAiSettings();
  await updateGuide(guide.id, {
    summary: { principles: mergePrinciples(results), finishedAt: Date.now(), model: s.models[s.provider] },
    progress: null,
  });
}

/** Склеивает правила из всех частей: одинаковые названия объединяются. */
export function mergePrinciples(results: (GuidePartResult | null)[]): GuidePrinciple[] {
  const out: GuidePrinciple[] = [];
  for (const r of results) {
    for (const p of r?.principles ?? []) {
      const same = out.find((x) => normName(x.title) === normName(p.title));
      if (same) {
        same.chapters = [...new Set([...same.chapters, ...p.chapters])].sort((a, b) => a - b);
        if (!same.text.includes(p.text) && same.text.length < 400) same.text = `${same.text} ${p.text}`;
      } else {
        out.push({ id: newId(), title: p.title, text: p.text, chapters: [...p.chapters] });
      }
    }
  }
  return out.slice(0, MAX_PRINCIPLES);
}
