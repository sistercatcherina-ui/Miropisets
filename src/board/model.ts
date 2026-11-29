import { MarkerType, type Edge, type Node } from '@xyflow/react';
import type { BoardContent } from '../storage/boards';
import type { NoteColor } from '../storage/types';

export type NoteData = { text: string; color: NoteColor };
export type NoteFlowNode = Node<NoteData, 'note'>;
export type EdgeData = { label: string };
export type FlowEdge = Edge<EdgeData, 'floating'>;

export function toFlow(c: BoardContent): { nodes: NoteFlowNode[]; edges: FlowEdge[] } {
  return {
    nodes: c.nodes.map((n) => ({
      id: n.id,
      type: 'note',
      position: { x: n.x, y: n.y },
      data: { text: n.text, color: n.color },
    })),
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
export function toContent(nodes: NoteFlowNode[], edges: FlowEdge[]): BoardContent {
  return {
    nodes: nodes.map((n) => ({
      id: n.id,
      projectId: '',
      boardId: '',
      type: 'note',
      x: Math.round(n.position.x),
      y: Math.round(n.position.y),
      text: n.data.text,
      color: n.data.color,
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
