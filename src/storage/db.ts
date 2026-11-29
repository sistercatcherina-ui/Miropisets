import Dexie, { type EntityTable } from 'dexie';
import type { Board, BoardEdge, BoardNode, Book, BookChunk, Card, ChatMessage, Guide, GuideChunk, Project } from './types';

/**
 * База данных в браузере (IndexedDB).
 *
 * ПРАВИЛО МИГРАЦИЙ: старые версии не меняем и не удаляем.
 * Чтобы изменить структуру, добавляем новую версию: this.version(2).stores({...}).upgrade(...)
 * Dexie сам аккуратно переведёт данные пользователя на новую версию.
 *
 * Таблицы, принадлежащие проекту (доски, карточки и т. д.), должны иметь поле projectId
 * и быть перечислены в PROJECT_TABLES — тогда они автоматически попадут
 * в резервную копию и удалятся вместе с проектом.
 */
export class MiropisetsDB extends Dexie {
  projects!: EntityTable<Project, 'id'>;
  boards!: EntityTable<Board, 'id'>;
  boardNodes!: EntityTable<BoardNode, 'id'>;
  boardEdges!: EntityTable<BoardEdge, 'id'>;
  cards!: EntityTable<Card, 'id'>;
  chatMessages!: EntityTable<ChatMessage, 'id'>;
  books!: EntityTable<Book, 'id'>;
  bookChunks!: EntityTable<BookChunk, 'id'>;
  guides!: EntityTable<Guide, 'id'>;
  guideChunks!: EntityTable<GuideChunk, 'id'>;

  constructor(name = 'miropisets') {
    super(name);
    this.version(1).stores({
      projects: 'id, updatedAt',
    });
    // Этап 2: доски, записки и стрелки. Старые данные не меняются — только добавляются таблицы.
    this.version(2).stores({
      boards: 'id, projectId',
      boardNodes: 'id, projectId, boardId',
      boardEdges: 'id, projectId, boardId',
    });
    // Этап 3: карточки; у предметов доски появляется индекс по карточке.
    this.version(3).stores({
      cards: 'id, projectId, type',
      boardNodes: 'id, projectId, boardId, cardId',
    });
    // Этап 4: переписка с ИИ-редактором.
    this.version(4).stores({
      chatMessages: 'id, projectId, createdAt',
    });
    // Этап 5: книги и их текст фрагментами.
    this.version(5).stores({
      books: 'id, projectId',
      bookChunks: 'id, projectId, bookId',
    });
    // Учебники по мастерству — общие для всех проектов (не входят в PROJECT_TABLES).
    this.version(6).stores({
      guides: 'id',
      guideChunks: 'id, guideId',
    });
  }
}

export const db = new MiropisetsDB();

/** Таблицы с данными проекта (с полем projectId): попадают в резервную копию и удаляются вместе с проектом. */
export const PROJECT_TABLES: readonly string[] = [
  'boards',
  'boardNodes',
  'boardEdges',
  'cards',
  'chatMessages',
  'books',
  'bookChunks',
];

/** Просим браузер не стирать данные при нехватке места (особенно важно на iPad). */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage?.persisted && (await navigator.storage.persisted())) return true;
    if (navigator.storage?.persist) return await navigator.storage.persist();
  } catch {
    /* браузер не поддерживает — не страшно */
  }
  return false;
}
