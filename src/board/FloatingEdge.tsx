import { memo } from 'react';
import {
  BaseEdge,
  EdgeLabelRenderer,
  getStraightPath,
  useInternalNode,
  type EdgeProps,
  type InternalNode,
} from '@xyflow/react';
import { PencilIcon, TagIcon, TrashIcon } from '../components/Icons';
import { useBoardApi } from './BoardContext';
import type { FlowEdge } from './model';
import { t } from '../i18n';

/** Точка на краю прямоугольника записки, через которую проходит линия к другой записке. */
function borderPoint(node: InternalNode, other: InternalNode) {
  const w = (node.measured.width ?? 0) / 2;
  const h = (node.measured.height ?? 0) / 2;
  const cx = node.internals.positionAbsolute.x + w;
  const cy = node.internals.positionAbsolute.y + h;
  const ox = other.internals.positionAbsolute.x + (other.measured.width ?? 0) / 2;
  const oy = other.internals.positionAbsolute.y + (other.measured.height ?? 0) / 2;
  const dx = ox - cx;
  const dy = oy - cy;
  if (!dx && !dy) return { x: cx, y: cy };
  const scale = 1 / Math.max(Math.abs(dx) / (w + 6), Math.abs(dy) / (h + 6));
  return { x: cx + dx * scale, y: cy + dy * scale };
}

/** Стрелка, которая всегда соединяет записки по кратчайшему пути, с подписью посередине. */
export const FloatingEdge = memo(function FloatingEdge({ id, source, target, data, selected, markerEnd }: EdgeProps<FlowEdge>) {
  const api = useBoardApi();
  const s = useInternalNode(source);
  const tg = useInternalNode(target);
  if (!s || !tg || !s.measured.width || !tg.measured.width) return null;

  const a = borderPoint(s, tg);
  const b = borderPoint(tg, s);
  const [path, labelX, labelY] = getStraightPath({ sourceX: a.x, sourceY: a.y, targetX: b.x, targetY: b.y });
  const label = data?.label ?? '';

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        interactionWidth={36}
        style={{ stroke: selected ? 'var(--accent)' : 'var(--edge)', strokeWidth: selected ? 3.5 : 2.5 }}
      />
      <EdgeLabelRenderer>
        <div
          className="nodrag nopan absolute flex flex-col items-center gap-1"
          style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`, pointerEvents: 'all' }}
        >
          {label && (
            <button
              type="button"
              data-testid="edge-label"
              onClick={() => api.selectEdge(id)}
              className={`max-w-48 rounded-full border px-3 py-1 text-[15px] leading-tight shadow-sm ${
                selected ? 'border-accent bg-accent-soft text-ink' : 'border-line bg-surface text-ink'
              }`}
            >
              {label}
            </button>
          )}
          {selected && (
            <div className="flex gap-1 rounded-2xl border border-line bg-surface p-1 shadow-card">
              <button
                type="button"
                onClick={() => api.editEdgeLabel(id)}
                className="inline-flex h-11 items-center gap-2 rounded-xl px-3 text-ink hover:bg-surface-2"
              >
                {label ? <PencilIcon width={20} height={20} /> : <TagIcon width={20} height={20} />}
                {t.board.editLabel}
              </button>
              <button
                type="button"
                aria-label={t.board.deleteEdge}
                title={t.board.deleteEdge}
                onClick={() => api.deleteEdge(id)}
                className="inline-flex size-11 items-center justify-center rounded-xl text-danger hover:bg-surface-2 dark:text-[#f3a29a]"
              >
                <TrashIcon width={20} height={20} />
              </button>
            </div>
          )}
        </div>
      </EdgeLabelRenderer>
    </>
  );
});
