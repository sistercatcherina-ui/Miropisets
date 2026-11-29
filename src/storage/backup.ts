import { db, PROJECT_TABLES } from './db';
import { newId } from './ids';
import { PROJECT_KINDS, type Project } from './types';

/**
 * Резервная копия — обычный JSON-файл.
 * В него попадают проекты и все их таблицы. Настройки устройства
 * (тема, а позже — ключ ИИ) в файл НЕ попадают.
 */
export const BACKUP_APP = 'miropisets';
export const BACKUP_FORMAT_VERSION = 1;

export interface ProjectBundle {
  project: Project;
  /** Строки из таблиц проекта: имя таблицы → строки. */
  tables: Record<string, Record<string, unknown>[]>;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  formatVersion: number;
  exportedAt: string;
  projects: ProjectBundle[];
}

export class BackupError extends Error {
  constructor(public readonly code: 'bad-file' | 'newer-version') {
    super(code);
  }
}

export async function buildBackup(projectIds?: string[]): Promise<BackupFile> {
  const tableNames = ['projects', ...PROJECT_TABLES];
  return db.transaction('r', tableNames, async () => {
    const projects = projectIds
      ? ((await db.projects.bulkGet(projectIds)).filter(Boolean) as Project[])
      : await db.projects.toArray();
    const bundles: ProjectBundle[] = [];
    for (const project of projects) {
      const tables: ProjectBundle['tables'] = {};
      for (const name of PROJECT_TABLES) {
        tables[name] = await db.table(name).where('projectId').equals(project.id).toArray();
      }
      bundles.push({ project, tables });
    }
    return {
      app: BACKUP_APP,
      formatVersion: BACKUP_FORMAT_VERSION,
      exportedAt: new Date().toISOString(),
      projects: bundles,
    };
  });
}

/** Проверяет, что файл похож на нашу резервную копию, и приводит его к нужному виду. */
export function parseBackup(text: string): BackupFile {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new BackupError('bad-file');
  }
  if (!isObj(data) || data.app !== BACKUP_APP || typeof data.formatVersion !== 'number') {
    throw new BackupError('bad-file');
  }
  if (data.formatVersion > BACKUP_FORMAT_VERSION) throw new BackupError('newer-version');
  if (!Array.isArray(data.projects)) throw new BackupError('bad-file');

  const projects: ProjectBundle[] = data.projects.map((b: unknown) => {
    if (!isObj(b) || !isObj(b.project)) throw new BackupError('bad-file');
    const p = b.project;
    if (typeof p.id !== 'string' || !p.id) throw new BackupError('bad-file');
    const now = Date.now();
    const project: Project = {
      id: p.id,
      name: typeof p.name === 'string' ? p.name : '',
      kind: PROJECT_KINDS.includes(p.kind as Project['kind']) ? (p.kind as Project['kind']) : 'other',
      description: typeof p.description === 'string' ? p.description : '',
      createdAt: typeof p.createdAt === 'number' ? p.createdAt : now,
      updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : now,
    };
    const tables: ProjectBundle['tables'] = {};
    if (isObj(b.tables)) {
      for (const name of PROJECT_TABLES) {
        const rows = b.tables[name];
        if (Array.isArray(rows)) tables[name] = rows.filter((r): r is Record<string, unknown> => isObj(r) && typeof r.id === 'string');
      }
    }
    return { project, tables };
  });

  return {
    app: BACKUP_APP,
    formatVersion: data.formatVersion,
    exportedAt: typeof data.exportedAt === 'string' ? data.exportedAt : '',
    projects,
  };
}

export interface ImportResult {
  imported: number;
  /** Сколько проектов уже было на устройстве и добавлено копией. */
  copied: number;
  projectIds: string[];
}

/**
 * Загружает проекты из резервной копии. Существующие данные НИКОГДА не перезаписываются:
 * если такой проект уже есть, он добавляется как копия с новыми идентификаторами.
 */
export async function importBackup(backup: BackupFile, copySuffix = ' (копия)'): Promise<ImportResult> {
  const tableNames = ['projects', ...PROJECT_TABLES];
  return db.transaction('rw', tableNames, async () => {
    let copied = 0;
    const projectIds: string[] = [];
    for (const bundle of backup.projects) {
      const exists = await db.projects.get(bundle.project.id);
      let { project, tables } = bundle;
      if (exists) {
        ({ project, tables } = withNewIds(bundle));
        project = { ...project, name: project.name + copySuffix };
        copied++;
      }
      await db.projects.add(project);
      for (const name of PROJECT_TABLES) {
        const rows = tables[name];
        if (rows?.length) await db.table(name).bulkAdd(rows.map((r) => ({ ...r, projectId: project.id })));
      }
      projectIds.push(project.id);
    }
    return { imported: projectIds.length, copied, projectIds };
  });
}

/** Делает копию проекта с новыми id у проекта и всех строк, обновляя все ссылки на них. */
function withNewIds(bundle: ProjectBundle): ProjectBundle {
  const map = new Map<string, string>();
  map.set(bundle.project.id, newId());
  for (const rows of Object.values(bundle.tables)) {
    for (const row of rows) if (typeof row.id === 'string') map.set(row.id, newId());
  }
  const remap = (v: unknown): unknown => {
    if (typeof v === 'string') return map.get(v) ?? v;
    if (Array.isArray(v)) return v.map(remap);
    if (isObj(v)) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, remap(x)]));
    return v;
  };
  return remap(bundle) as ProjectBundle;
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Скачивает резервную копию файлом. */
export function downloadBackup(backup: BackupFile, baseName: string): void {
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const date = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `${safeFileName(baseName)}-${date}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

function safeFileName(s: string): string {
  return (
    s
      .replace(/[\\/:*?"<>|]+/g, '')
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'miropisets'
  );
}
