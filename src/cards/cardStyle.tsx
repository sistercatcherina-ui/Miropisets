import type { SVGProps } from 'react';
import { NOTE_STYLE } from '../board/constants';
import type { Card, CardType } from '../storage/types';
import { TEMPLATES } from './templates';
import { t } from '../i18n';

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({
  width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true, ...p,
});

const ICONS: Record<CardType, (p: P) => JSX.Element> = {
  character: (p) => (<svg {...base(p)}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4.5 4.2-7 8-7s7 2.5 8 7" /></svg>),
  place: (p) => (<svg {...base(p)}><path d="M12 22s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>),
  event: (p) => (<svg {...base(p)}><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></svg>),
  rule: (p) => (<svg {...base(p)}><path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3V4z" /><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6" /></svg>),
  faction: (p) => (<svg {...base(p)}><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>),
  note: (p) => (<svg {...base(p)}><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5M9 13h7M9 17h5" /></svg>),
};

/** Цвет типа карточки — из той же мягкой палитры, что и записки. */
const TYPE_COLOR: Record<CardType, keyof typeof NOTE_STYLE> = {
  character: 'fuchsia',
  place: 'azure',
  event: 'blue',
  rule: 'lilac',
  faction: 'pink',
  note: 'sky',
};

export function typeColor(type: CardType) {
  return NOTE_STYLE[TYPE_COLOR[type]];
}

export function CardTypeIcon({ type, ...p }: { type: CardType } & P) {
  const I = ICONS[type];
  return <I {...p} />;
}

/** Значок-ярлык типа: цветной кружок с иконкой и подписью. */
export function CardTypeBadge({ type, short }: { type: CardType; short?: boolean }) {
  const c = typeColor(type);
  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm"
      style={{ background: c.bg, borderColor: c.border, color: '#13284a' }}
    >
      <CardTypeIcon type={type} width={16} height={16} />
      {!short && t.cards.types[type].name}
    </span>
  );
}

export const cardTitle = (c: Card) => c.title || t.cards.untitled;

/** Первое заполненное поле — для краткого описания в списке и на доске. */
export function cardSnippet(c: Card): string {
  for (const f of TEMPLATES[c.type]) {
    const v = c.values[f.key]?.trim();
    if (v) return v;
  }
  return c.customFields.find((f) => f.value.trim())?.value.trim() ?? '';
}
