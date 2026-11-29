import type { CardType } from '../storage/types';

/** Поле шаблона. Подписи и подсказки — в src/i18n/ru.ts (cards.types[тип].fields[ключ]). */
export interface TemplateField {
  key: string;
  /** Короткое поле в одну строку (возраст, время). */
  short?: boolean;
  /** Готовые варианты, которые подставляются нажатием. */
  options?: readonly string[];
}

export const TEMPLATES: Record<CardType, TemplateField[]> = {
  character: [
    { key: 'age', short: true },
    { key: 'appearance' },
    { key: 'personality' },
    { key: 'goal' },
    { key: 'fear' },
    { key: 'secret' },
    { key: 'backstory' },
    { key: 'arc' },
    { key: 'notes' },
  ],
  place: [{ key: 'description' }, { key: 'climate' }, { key: 'inhabitants' }, { key: 'plotRole' }],
  event: [
    { key: 'what' },
    { key: 'participants' },
    { key: 'location', short: true },
    { key: 'time', short: true },
    { key: 'consequences' },
  ],
  rule: [
    { key: 'area', short: true, options: ['магия', 'технологии', 'законы', 'религия', 'экономика'] },
    { key: 'description' },
    { key: 'limits' },
  ],
  faction: [{ key: 'goals' }, { key: 'leader', short: true }, { key: 'allies' }, { key: 'enemies' }],
  note: [{ key: 'text' }],
};
