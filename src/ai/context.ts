import { TEMPLATES } from '../cards/templates';
import type { Board, BoardEdge, BoardNode, Card, Project } from '../storage/types';
import { t } from '../i18n';

/**
 * Сжатое содержание проекта для ИИ. Карточкам даются короткие метки [К1], [К2]…,
 * по которым ИИ ссылается на них в ответе, а мы находим нужную карточку.
 */
export interface ProjectContext {
  text: string;
  refs: Map<string, string>; // метка → id карточки
  titles: Map<string, string>; // метка → название карточки
}

const FIELD_LIMIT = 600;
const TOTAL_LIMIT = 60_000;

const cut = (s: string, n = FIELD_LIMIT) => (s.length > n ? `${s.slice(0, n)}…` : s);

export function describeCard(card: Card, ref: string, refOf: (id: string) => string | undefined): string {
  const tt = t.cards.types[card.type];
  const lines = [`${ref} ${tt.name}: ${card.title || t.cards.untitled}`];
  for (const f of TEMPLATES[card.type]) {
    const v = card.values[f.key]?.trim();
    if (v) lines.push(`  ${(tt.fields as Record<string, { label: string }>)[f.key].label}: ${cut(v)}`);
  }
  for (const f of card.customFields) if (f.value.trim()) lines.push(`  ${f.label}: ${cut(f.value.trim())}`);
  for (const l of card.links) {
    const r = refOf(l.targetId);
    if (r) lines.push(`  Связь: ${l.label || 'связан с'} → ${r}`);
  }
  return lines.join('\n');
}

export function buildProjectContext(
  project: Project,
  cards: Card[],
  boards: { board: Board; nodes: BoardNode[]; edges: BoardEdge[] }[] = [],
): ProjectContext {
  const refs = new Map<string, string>();
  const titles = new Map<string, string>();
  const refById = new Map<string, string>();
  cards.forEach((c, i) => {
    const r = `[К${i + 1}]`;
    refs.set(r, c.id);
    titles.set(r, c.title || t.cards.untitled);
    refById.set(c.id, r);
  });
  const refOf = (id: string) => refById.get(id);

  const parts = [
    `ПРОЕКТ: ${project.name || t.projects.untitled} (${t.kinds[project.kind]})`,
    project.description ? `О проекте: ${cut(project.description, 1500)}` : '',
    '',
    `КАРТОЧКИ (${cards.length}):`,
    ...cards.map((c) => describeCard(c, refById.get(c.id)!, refOf)),
  ];

  for (const { board, nodes, edges } of boards) {
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const label = (n: BoardNode) =>
      n.type === 'card' ? refById.get(n.cardId ?? '') ?? '(карточка)' : `«${cut(n.text.replace(/\s+/g, ' '), 200)}»`;
    parts.push('', `ДОСКА «${board.name}»:`);
    for (const n of nodes) if (n.type === 'note' && n.text.trim()) parts.push(`  Записка ${label(n)}`);
    for (const e of edges) {
      const a = byId.get(e.source);
      const b = byId.get(e.target);
      if (a && b) parts.push(`  ${label(a)} —${e.label ? ` ${e.label} ` : ''}→ ${label(b)}`);
    }
  }

  let text = parts.filter((p, i) => p !== '' || parts[i - 1] !== '').join('\n');
  if (text.length > TOTAL_LIMIT) text = `${text.slice(0, TOTAL_LIMIT)}\n…(дальше обрезано: проект очень большой)`;
  return { text, refs, titles };
}

/** Переводит метки [К3] из ответа ИИ в id карточек. */
export function resolveRefs(ctx: ProjectContext, refs: string[]): string[] {
  return refs.flatMap((r) => {
    const m = r.match(/К?\s*(\d+)/i);
    const id = m ? ctx.refs.get(`[К${m[1]}]`) : undefined;
    return id ? [id] : [];
  });
}

/** Заменяет метки [К3] в тексте ИИ на названия карточек: «Мира Вельт». */
export function renameRefs(ctx: ProjectContext, text: string): string {
  return text.replace(/\[К\s*(\d+)\]/g, (m, n) => {
    const title = ctx.titles.get(`[К${n}]`);
    return title ? `«${title}»` : m;
  });
}
