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
