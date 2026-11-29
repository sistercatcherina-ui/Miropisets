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
