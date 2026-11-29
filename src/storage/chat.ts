import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './db';
import { newId } from './ids';
import type { ChatMessage } from './types';

export function useChat(projectId: string | undefined): ChatMessage[] | undefined {
  return useLiveQuery(
    async () =>
      projectId ? (await db.chatMessages.where('projectId').equals(projectId).toArray()).sort((a, b) => a.createdAt - b.createdAt) : [],
    [projectId],
  );
}

export async function addChatMessage(projectId: string, role: ChatMessage['role'], content: string): Promise<ChatMessage> {
  const msg: ChatMessage = { id: newId(), projectId, role, content, createdAt: Date.now() };
  await db.chatMessages.add(msg);
  return msg;
}

/** Очищает переписку проекта. Только после подтверждения пользователя. */
export async function clearChat(projectId: string): Promise<void> {
  await db.chatMessages.where('projectId').equals(projectId).delete();
}
