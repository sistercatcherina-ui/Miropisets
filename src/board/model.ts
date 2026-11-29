import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { BoardContent } from '../storage/boards';
import type { NoteColor } from '../storage/types';

export type NoteData = { text: string; color: NoteColor };
export type CardNodeData = { cardId: string };
export type NoteFlowNode = Node<NoteData, 'note'>;
export type CardFlowNode = Node<CardNodeData, 'card'>;
export type BoardFlowNode = NoteFlowNode | CardFlowNode;
export type EdgeData = { label: string };
export type FlowEdge = Edge<EdgeData, 'floating'>;

export function toFlow(c: BoardContent): { nodes: BoardFlowNode[]; edges: FlowEdge[] } {
  return {
    nodes: c.nodes.map((n): BoardFlowNode =>
      n.type === 'card' && n.cardId
        ? { id: n.id, type: 'card', position: { x: n.x, y: n.y }, data: { cardId: n.cardId } }
        : { id: n.id, type: 'note', position: { x: n.x, y: n.y }, data: { text: n.text, color: n.color } },
    ),
    edges: c.edges.map((e) => toFlowEdge(e.id, e.source, e.target, e.label)),
  };
}

export function toFlowEdge(id: string, source: string, target: string, label: string): FlowEdge {
  return {
    id,
    source,
    target,
    type: 'floating',
    data: { label },
    markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--edge)', width: 18, height: 18 },
  };
}

/** Снимок доски для сохранения и для истории «Отменить». projectId/boardId заполняет слой хранения. */
export function toContent(nodes: BoardFlowNode[], edges: FlowEdge[]): BoardContent {
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      projectId: '',
      boardId: '',
      x: Math.round(n.position.x),
      y: Math.round(n.position.y),
      ...(n.type === 'card'
        ? { type: 'card' as const, cardId: n.data.cardId, text: '', color: 'sky' as const }
        : { type: 'note' as const, text: n.data.text, color: n.data.color }),
    })),
    edges: edges.map((e) => ({
      id: e.id,
      projectId: '',
      boardId: '',
      source: e.source,
      target: e.target,
      label: e.data?.label ?? '',
    })),
  };
}
