import { z } from 'zod';
import { getAdapter } from './index';
import { buildProjectContext, describeCard, renameRefs, resolveRefs } from './context';
import type { SchemeId } from './schemes';
import { guideContext } from './guides';
import { loadProjectData } from '../storage/projectData';
import type { Card, ChatMessage } from '../storage/types';
import { TEMPLATES } from '../cards/templates';
import { t } from '../i18n';

/**
 * Функции ИИ-помощника. Каждая собирает сводку проекта, отправляет задание выбранному сервису
 * и возвращает проверенный результат. Ничего в проекте не меняют — только предлагают.
 */
/** Учебники (если есть) — отдельным блоком перед заданием. */
const withGuides = (g: string) => (g ? `\n\n${g}` : '');

const BASE = `Ты — опытный литературный редактор и консультант по сюжету, устройству вымышленных миров и персонажам.
Ты помогаешь автору (писателю, сценаристу или блогеру) с его проектом.
Отвечай по-русски, тепло, конкретно и по делу.
Опирайся на то, что уже записано в проекте, и не выдумывай факты о нём; если чего-то нет — так и скажи.
Ты ничего не меняешь сам: только предлагаешь, решает автор.
Когда говоришь о карточке проекта, указывай её метку вида [К3].`;

export interface AiFinding {
  title: string;
  detail: string;
  cardIds: string[];
}

const FindingsSchema = z.object({
  items: z.array(z.object({ title: z.string(), detail: z.string(), cardRefs: z.array(z.string()) })),
});
const FINDINGS_EXAMPLE = '{"items":[{"title":"…","detail":"…","cardRefs":["[К1]"]}]}';

async function context(projectId: string) {
  const data = await loadProjectData(projectId);
  if (!data) throw new Error('project not found');
  return buildProjectContext(data.project, data.cards, data.boards);
}

/** «Чего не хватает?» — для всего проекта или для одной карточки. */
export async function findMissing(projectId: string, card?: Card, signal?: AbortSignal): Promise<AiFinding[]> {
  const ctx = await context(projectId);
  const refOf = (id: string) => [...ctx.refs].find(([, v]) => v === id)?.[0];
  const target = card
    ? `\n\nКАРТОЧКА, КОТОРУЮ НУЖНО ПРОВЕРИТЬ:\n${describeCard(card, refOf(card.id) ?? '[?]', refOf)}`
    : '';
  const task = card
    ? 'Найди, чего не хватает в этой карточке, чтобы она была живой и полезной для истории: пустые важные поля, неясная мотивация, нет связей, нет конфликта, нет роли в сюжете.'
    : 'Найди главные пробелы в проекте: персонажи без мотивации или цели, необъяснённые правила мира (откуда деньги, как работает магия), места без роли в сюжете, провисающие сюжетные линии, нет конфликта или антагониста, нет связей между важными персонажами.';
  const guides = await guideContext(card ? `${target} ${task}` : `структура сюжета конфликт мотивация персонаж цель арка ${task}`);
  const adapter = await getAdapter();
  const res = await adapter.json({
    system: BASE,
    schema: FindingsSchema,
    shapeExample: FINDINGS_EXAMPLE,
    signal,
    messages: [
      {
        role: 'user',
        content: `${ctx.text}${target}${withGuides(guides)}\n\nЗАДАНИЕ: ${task}
Дай от 3 до 8 пунктов, самые важные первыми.
title — суть пробела коротко (до 8 слов).
detail — 1–3 предложения: почему это важно и с какого вопроса автору начать.
cardRefs — метки карточек, к которым относится пункт (может быть пустым списком).`,
      },
    ],
  });
  return res.items.map((i) => ({
    title: renameRefs(ctx, i.title),
    detail: renameRefs(ctx, i.detail),
    cardIds: resolveRefs(ctx, i.cardRefs),
  }));
}

/** «Проверить противоречия» по всему проекту. */
export async function findContradictions(projectId: string, signal?: AbortSignal): Promise<AiFinding[]> {
  const ctx = await context(projectId);
  const adapter = await getAdapter();
  const res = await adapter.json({
    system: BASE,
    schema: FindingsSchema,
    shapeExample: FINDINGS_EXAMPLE,
    signal,
    messages: [
      {
        role: 'user',
        content: `${ctx.text}

ЗАДАНИЕ: Найди нестыковки и противоречия между карточками, записками и связями проекта: возраст и даты, хронология событий, кто где находится, правила мира (магия, законы, деньги), характер и поступки персонажей, родственные связи.
Указывай только настоящие противоречия, которые видны из записанного. Ничего не придумывай. Если противоречий нет — верни пустой список items.
title — суть противоречия коротко (до 10 слов).
detail — 1–3 предложения: что именно не сходится (с цитатами-фактами) и как это можно поправить.
cardRefs — метки всех карточек, где встречаются противоречащие факты.`,
      },
    ],
  });
  return res.items.map((i) => ({
    title: renameRefs(ctx, i.title),
    detail: renameRefs(ctx, i.detail),
    cardIds: resolveRefs(ctx, i.cardRefs),
  }));
}

const OptionsSchema = z.object({ options: z.array(z.string()) });

/** «Предложи варианты» для поля карточки: ровно 3 готовых текста для вставки. */
export async function suggestField(
  projectId: string,
  card: Card,
  field: { key: string; label: string; hint: string; short?: boolean; current: string },
  signal?: AbortSignal,
): Promise<string[]> {
  const ctx = await context(projectId);
  const refOf = (id: string) => [...ctx.refs].find(([, v]) => v === id)?.[0];
  const guides = await guideContext(`${field.label} ${field.hint} ${card.title}`);
  const adapter = await getAdapter();
  const res = await adapter.json({
    system: BASE,
    schema: OptionsSchema,
    shapeExample: '{"options":["вариант 1","вариант 2","вариант 3"]}',
    signal,
    messages: [
      {
        role: 'user',
        content: `${ctx.text}

КАРТОЧКА:
${describeCard(card, refOf(card.id) ?? '[?]', refOf)}${withGuides(guides)}

ЗАДАНИЕ: Предложи ровно 3 заметно разных варианта для поля «${field.label}» (${field.hint}).
${field.current.trim() ? `Сейчас в поле написано: «${field.current.trim()}». Предложи варианты, которые его развивают или улучшают.` : 'Поле пока пустое.'}
Каждый вариант — готовый текст для вставки в поле, согласованный с остальным проектом, ${
          field.short ? 'очень коротко (несколько слов)' : '1–3 предложения'
        }. Без нумерации и без кавычек вокруг.`,
      },
    ],
  });
  return res.options.map((o) => renameRefs(ctx, o.trim())).filter(Boolean).slice(0, 3);
}

/** Чат с ИИ-редактором: onUpdate получает весь написанный на данный момент текст. */
export async function chatReply(
  projectId: string,
  history: Pick<ChatMessage, 'role' | 'content'>[],
  onUpdate: (textSoFar: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const ctx = await context(projectId);
  const recent = history.slice(-30);
  const guides = await guideContext(recent.at(-1)?.content ?? '');
  const adapter = await getAdapter();
  let acc = '';
  const raw = await adapter.text({
    system: `${BASE}
Пиши короткими абзацами. Списки — строками, начинающимися с «— » или с номера «1.». Без таблиц.
Если автор просит идеи — предлагай 2–4 варианта на выбор.

СОДЕРЖАНИЕ ПРОЕКТА:
${ctx.text}`,
    messages: recent.map((m, i) =>
      // К последнему вопросу добавляем подходящие правила из учебников (историю переписки не меняем).
      i === recent.length - 1 && m.role === 'user' && guides
        ? { role: m.role, content: `${guides}\n\nВОПРОС АВТОРА: ${m.content}` }
        : { role: m.role, content: m.content },
    ),
    onText: (d) => {
      acc += d;
      onUpdate(renameRefs(ctx, acc));
    },
    signal,
  });
  return renameRefs(ctx, raw);
}

const PlotSchema = z.object({ beats: z.array(z.object({ text: z.string() })) });

/** Советник по сюжету: что написать в каждом шаге схемы, опираясь на карточки проекта. */
export async function fillScheme(projectId: string, scheme: SchemeId, signal?: AbortSignal): Promise<string[]> {
  const ctx = await context(projectId);
  const sc = t.ai.schemes[scheme];
  const list = sc.beats.map(([name, about], i) => `${i + 1}. ${name} — ${about}`).join('\n');
  const guides = await guideContext(`${sc.name} ${sc.beats.map(([n]) => n).join(' ')} структура акт`);
  const adapter = await getAdapter();
  const res = await adapter.json({
    system: BASE,
    schema: PlotSchema,
    shapeExample: '{"beats":[{"text":"…"},{"text":"…"}]}',
    signal,
    messages: [
      {
        role: 'user',
        content: `${ctx.text}${withGuides(guides)}

ЗАДАНИЕ: Разложи историю автора по схеме «${sc.name}». Шаги схемы:
${list}

Для каждого шага, строго в этом порядке (всего ${sc.beats.length}), предложи, что может происходить в истории автора: 1–3 предложения, с именами персонажей и местами из проекта.
Если материала в проекте мало, предложи правдоподобную идею в духе проекта.
Не пиши название шага в тексте — только содержание.`,
      },
    ],
  });
  const texts = res.beats.map((b) => renameRefs(ctx, b.text.trim()));
  return sc.beats.map((_, i) => texts[i] ?? '');
}

/** Какие поля шаблона есть у карточки — для подсказок «Предложи варианты». */
export function fieldMeta(card: Card, key: string) {
  const f = TEMPLATES[card.type].find((x) => x.key === key);
  const meta = (t.cards.types[card.type].fields as Record<string, { label: string; hint: string }>)[key];
  return { key, label: meta?.label ?? key, hint: meta?.hint ?? '', short: f?.short };
}
