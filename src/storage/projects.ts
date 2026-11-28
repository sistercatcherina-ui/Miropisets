import { useLiveQuery } from 'dexie-react-hooks';
import { db, PROJECT_TABLES, requestPersistentStorage } from './db';
import { newId } from './ids';
import type { Project, ProjectKind } from './types';

export function useProjects(): Project[] | undefined {
  return useLiveQuery(() => db.projects.orderBy('updatedAt').reverse().toArray(), []);
}

/** undefined — ещё загружается, null — проекта нет. */
export function useProject(id: string | undefined): Project | null | undefined {
  return useLiveQuery(async () => (id ? ((await db.projects.get(id)) ?? null) : null), [id]);
}

export async function createProject(input: {
  name: string;
  kind: ProjectKind;
  description?: string;
}): Promise<Project> {
  const now = Date.now();
  const project: Project = {
    id: newId(),
    name: input.name.trim(),
    kind: input.kind,
    description: (input.description ?? '').trim(),
    createdAt: now,
    updatedAt: now,
  };
  await db.projects.add(project);
  void requestPersistentStorage();
  return project;
}

export async function updateProject(
  id: string,
  patch: Partial<Pick<Project, 'name' | 'kind' | 'description'>>,
): Promise<void> {
  await db.projects.update(id, { ...patch, updatedAt: Date.now() });
}

/** Удаляет проект и всё, что к нему относится. Вызывать только после подтверждения пользователя. */
export async function deleteProject(id: string): Promise<void> {
  const tables = [db.projects, ...PROJECT_TABLES.map((n) => db.table(n))];
  await db.transaction('rw', tables, async () => {
    for (const name of PROJECT_TABLES) {
      await db.table(name).where('projectId').equals(id).delete();
    }
    await db.projects.delete(id);
  });
}
