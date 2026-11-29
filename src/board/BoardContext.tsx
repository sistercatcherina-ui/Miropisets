import { createContext, useContext } from 'react';
import type { Card, NoteColor } from '../storage/types';

/** Действия доски, доступные записке и стрелке. */
export interface BoardApi {
  editingId: string | null;
  connectingFrom: string | null;
  startEditing: (id: string) => void;
  finishEditing: (id: string, text: string) => void;
  setColor: (id: string, color: NoteColor) => void;
  /** Убрать предмет с доски (карточка при этом остаётся в проекте). */
  removeNode: (id: string) => void;
  openCard: (cardId: string) => void;
  cardsById: Map<string, Card>;
  startConnect: (id: string) => void;
  editEdgeLabel: (id: string) => void;
  deleteEdge: (id: string) => void;
  selectEdge: (id: string) => void;
}

export const BoardCtx = createContext<BoardApi | null>(null);

export function useBoardApi(): BoardApi {
  const api = useContext(BoardCtx);
  if (!api) throw new Error('BoardCtx missing');
  return api;
}

export const noteInputId = (id: string) => `note-input-${id}`;
