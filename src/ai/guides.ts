import { z } from 'zod';
import { getAdapter } from './index';
import { normName, queryStems, searchChunks } from '../books/mentions';
import { loadEnabledGuides } from '../storage/guides';
import type { GuidePartResult } from '../storage/types';

/**
 * Учебники по мастерству: конспект (правила и приёмы с главами) и подбор подходящих правил
 * и отрывков к вопросу автора — чтобы ИИ советовал, опираясь на них, и называл источник.
 */
const PrinciplesSchema = z.object({
  principles: z.array(z.object({ title: z.string(), text: z.string(), chapters: z.array(z.number()) })),
});

/** Конспект одной части учебника. */
export async function summarizeGuidePart(
  title: string,
  partText: string,
  partNo: number,
  total: number,
  signal?: AbortSignal,
): Promise<GuidePartResult> {
  const adapter = await getAdapter();
  const r = await adapter.json({
    system:
      'Ты — опытный преподаватель сценарного и писательского мастерства. Ты конспектируешь учебник для начинающего автора. Отвечай по-русски, ничего не выдумывай — только то, что есть в тексте.',
    schema: PrinciplesSchema,
    shapeExample: '{"principles":[{"title":"Катализатор","text":"…","chapters":[3]}]}',
    signal,
    messages: [
      {
        role: 'user',
        content: `Учебник «${title}», часть ${partNo} из ${total}. Главы отмечены строками «=== Глава N: … ===».

ТЕКСТ:
${partText}

ЗАДАНИЕ: выпиши главные правила, приёмы, термины и структурные схемы из этой части — то, что поможет автору строить сюжет, сцены и персонажей.
title — название правила или приёма (2–6 слов), text — суть простыми словами, 1–3 предложения (как применять),
chapters — номера глав из меток. Не больше 12 пунктов, самое полезное. Примеры и пересказ фильмов не нужны.`,
      },
    ],
  });
  return {
    principles: r.principles
      .filter((p) => p.title.trim() && p.text.trim())
      .map((p) => ({ title: p.title.trim(), text: p.text.trim(), chapters: p.chapters.filter((n) => n > 0).map(Math.round) })),
  };
}

const CONTEXT_LIMIT = 9000;

/**
 * Подбирает к теме вопроса правила из конспектов и отрывки из включённых учебников.
 * Пустая строка — если учебников нет (тогда советы работают как раньше).
 */
export async function guideContext(topic: string): Promise<string> {
  const { guides, chunks } = await loadEnabledGuides();
  if (!guides.length) return '';
  const stems = queryStems(topic);
  const byId = new Map(guides.map((g) => [g.id, g]));

  // Правила из конспектов: сначала подходящие по словам, остальные — по порядку.
  const principles = guides.flatMap((g) => (g.summary?.principles ?? []).map((p) => ({ g, p })));
  const scored = principles
    .map((x) => {
      const hay = normName(`${x.p.title} ${x.p.text}`);
      return { ...x, score: stems.reduce((n, s) => n + (hay.includes(s) ? 1 : 0), 0) };
    })
    .sort((a, b) => b.score - a.score);
  const topPrinciples = scored.slice(0, 14);

  // Отрывки из самих учебников по словам вопроса.
  const fragments = stems.length ? searchChunks(topic, chunks, [], 4) : [];

  const lines: string[] = [
    'ОПОРНЫЕ УЧЕБНИКИ ПО МАСТЕРСТВУ (их выбрал автор). Если к вопросу подходит правило отсюда — опирайся на него',
    'и коротко называй источник в скобках: (по «Название», гл. N). Не выдумывай того, чего в учебниках нет.',
    `Учебники: ${guides.map((g) => `«${g.title}»${g.author ? ` (${g.author})` : ''}`).join(', ')}.`,
  ];
  if (topPrinciples.length) {
    lines.push('', 'Правила из конспектов:');
    for (const { g, p } of topPrinciples) {
      lines.push(`— «${g.title}»${p.chapters.length ? `, гл. ${p.chapters.join(', ')}` : ''}: ${p.title}. ${p.text}`);
    }
  }
  if (fragments.length) {
    lines.push('', 'Отрывки:');
    for (const f of fragments) lines.push(`[«${byId.get(f.guideId)?.title ?? ''}», гл. ${f.chapter}] ${f.text}`);
  }
  let text = lines.join('\n');
  if (text.length > CONTEXT_LIMIT) text = `${text.slice(0, CONTEXT_LIMIT)}…`;
  return text;
}
