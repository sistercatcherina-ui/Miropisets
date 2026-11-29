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

/** Предмет на доске. Сейчас только записка; на этапе 3 появится карточка (type: 'card'). */
export interface BoardNode {
  id: string;
  projectId: string;
  boardId: string;
  type: 'note';
  x: number;
  y: number;
  text: string;
  color: NoteColor;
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
