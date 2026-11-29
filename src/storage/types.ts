export type ProjectKind = 'book' | 'world' | 'script' | 'video' | 'other';

export const PROJECT_KINDS: ProjectKind[] = ['book', 'world', 'script', 'video', 'other'];

/** Проект — одна книга, один мир или один сценарий. */
export interface Project {
  id: string;
  name: string;
  kind: ProjectKind;
  description: string;
  createdAt: number;
  updatedAt: number;
}

/** Доска проекта («Сюжет», «Карта мира», «Идеи»…). */
export interface Board {
  id: string;
  projectId: string;
  name: string;
  order: number;
  createdAt: number;
  updatedAt: number;
  /** Где пользователь оставил доску: сдвиг и масштаб. */
  viewport?: { x: number; y: number; zoom: number };
}

export type NoteColor = 'sky' | 'blue' | 'azure' | 'lilac' | 'pink' | 'fuchsia';
export const NOTE_COLORS: NoteColor[] = ['sky', 'blue', 'azure', 'lilac', 'pink', 'fuchsia'];

/** Предмет на доске: записка (type: 'note') или карточка из проекта (type: 'card', cardId). */
export interface BoardNode {
  id: string;
  projectId: string;
  boardId: string;
  type: 'note' | 'card';
  x: number;
  y: number;
  text: string;
  color: NoteColor;
  /** Для type: 'card' — какая карточка лежит на доске. */
  cardId?: string;
}

/** Стрелка-связь между предметами на доске. */
export interface BoardEdge {
  id: string;
  projectId: string;
  boardId: string;
  source: string;
  target: string;
  label: string;
}

export type CardType = 'character' | 'place' | 'event' | 'rule' | 'faction' | 'note';
export const CARD_TYPES: CardType[] = ['character', 'place', 'event', 'rule', 'faction', 'note'];

/** Поле, которое пользователь добавил сам. */
export interface CustomField {
  id: string;
  label: string;
  value: string;
}

/** Ссылка из одной карточки на другую, с подписью («сестра», «живёт в»…). */
export interface CardLink {
  id: string;
  targetId: string;
  label: string;
}

/** Карточка персонажа, места, события, правила мира, фракции или свободная заметка. */
export interface Card {
  id: string;
  projectId: string;
  type: CardType;
  /** Имя персонажа или название. */
  title: string;
  /** Значения полей шаблона: ключ поля → текст. */
  values: Record<string, string>;
  customFields: CustomField[];
  links: CardLink[];
  createdAt: number;
  updatedAt: number;
}

/** Реплика в переписке с ИИ-редактором (хранится в проекте). */
export interface ChatMessage {
  id: string;
  projectId: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

/** Что ИИ нашёл в книге. «fact» — важный факт или цитата. */
export type BookEntityType = 'character' | 'place' | 'event' | 'rule' | 'faction' | 'fact';
export const BOOK_ENTITY_TYPES: BookEntityType[] = ['character', 'place', 'event', 'rule', 'faction', 'fact'];

export interface BookEntity {
  id: string;
  type: BookEntityType;
  name: string;
  /** Другие имена того же героя/места: «Мира», «Мирка», «дочь смотрителя». */
  aliases: string[];
  description: string;
  /** Номера глав (с 1), где встречается. */
  chapters: number[];
  /** Карточка, созданная из этой находки. */
  cardId?: string;
}

export interface BookRelation {
  a: string; // id находки
  b: string;
  label: string;
}

/** Сырые находки одной части книги — сохраняются по ходу разбора, чтобы его можно было продолжить. */
export interface BookPartResult {
  entities: { type: BookEntityType; name: string; aliases: string[]; description: string; chapters: number[] }[];
  relations: { a: string; b: string; label: string }[];
}

export interface BookAnalysis {
  entities: BookEntity[];
  relations: BookRelation[];
  finishedAt: number;
  model: string;
}

/** Загруженная книга. Сам текст хранится фрагментами в таблице bookChunks. */
export interface Book {
  id: string;
  projectId: string;
  title: string;
  author: string;
  chapters: { title: string; chars: number }[];
  chars: number;
  createdAt: number;
  updatedAt: number;
  analysis: BookAnalysis | null;
  /** Незаконченный разбор: результаты готовых частей. */
  progress: { parts: (BookPartResult | null)[] } | null;
}

/** Фрагмент текста книги (~1500 знаков) с номером главы — для чтения, поиска и ответов на вопросы. */
export interface BookChunk {
  id: string;
  projectId: string;
  bookId: string;
  index: number;
  /** Номер главы с 1. */
  chapter: number;
  text: string;
}

/** Правило или приём из учебника по мастерству (конспект ИИ). */
export interface GuidePrinciple {
  id: string;
  title: string;
  text: string;
  chapters: number[];
}

export interface GuidePartResult {
  principles: { title: string; text: string; chapters: number[] }[];
}

/**
 * Учебник по сценарному/писательскому мастерству. Общий для всех проектов:
 * ИИ опирается на него в советах. Текст хранится фрагментами в guideChunks.
 */
export interface Guide {
  id: string;
  title: string;
  author: string;
  chapters: { title: string; chars: number }[];
  chars: number;
  createdAt: number;
  updatedAt: number;
  /** Использовать ли учебник в советах ИИ. */
  enabled: boolean;
  summary: { principles: GuidePrinciple[]; finishedAt: number; model: string } | null;
  progress: { parts: (GuidePartResult | null)[] } | null;
}

export interface GuideChunk {
  id: string;
  guideId: string;
  index: number;
  chapter: number;
  text: string;
}

/** Общее у фрагментов книг и учебников — для поиска и чтения. */
export interface TextChunk {
  id: string;
  index: number;
  chapter: number;
  text: string;
}
