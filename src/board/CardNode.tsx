import { memo, useRef } from 'react';
import { Handle, NodeToolbar, Position, type NodeProps } from '@xyflow/react';
import { ArrowRightIcon, TrashIcon } from '../components/Icons';
import { CardTypeIcon, cardSnippet, cardTitle, typeColor } from '../cards/cardStyle';
import { useBoardApi } from './BoardContext';
import { NOTE_WIDTH } from './constants';
import type { CardFlowNode } from './model';
import { SIDES, ToolBtn } from './NoteNode';
import { t } from '../i18n';

const OpenIcon = () => (
  <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />
  </svg>
);

/** Карточка из проекта, положенная на доску: видно тип и имя, по нажатию открывается целиком. */
export const CardNode = memo(function CardNode({ id, data, selected }: NodeProps<CardFlowNode>) {
  const api = useBoardApi();
  const card = api.cardsById.get(data.cardId);
  const down = useRef<{ x: number; y: number; wasSelected: boolean } | null>(null);
  const color = card ? typeColor(card.type) : { bg: 'var(--surface-2)', border: 'var(--border)' };
  const snippet = card ? cardSnippet(card) : '';

  return (
    <>
      <NodeToolbar isVisible={selected && !api.connectingFrom} position={Position.Top} offset={18}>
        <div className="nodrag nopan flex items-center gap-1 rounded-2xl border border-line bg-surface p-1 shadow-card">
          {card && (
            <ToolBtn label={t.board.openCard} onClick={() => api.openCard(card.id)} wide>
              <OpenIcon /> <span>{t.board.openCard}</span>
            </ToolBtn>
          )}
          <ToolBtn label={t.board.connect} onClick={() => api.startConnect(id)}>
            <ArrowRightIcon />
          </ToolBtn>
          <ToolBtn label={t.board.removeFromBoard} onClick={() => api.removeNode(id)} danger>
            <TrashIcon />
          </ToolBtn>
        </div>
      </NodeToolbar>

      <div
        data-testid="card-node"
        onPointerDown={(e) => {
          down.current = { x: e.clientX, y: e.clientY, wasSelected: !!selected };
        }}
        onClick={(e) => {
          const d = down.current;
          if (card && d?.wasSelected && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) api.openCard(card.id);
        }}
        onDoubleClick={() => card && api.openCard(card.id)}
        className={`overflow-hidden rounded-xl border-2 bg-surface text-ink shadow-[0_2px_8px_rgb(15_42_87/0.18)] ${
          selected ? 'outline-3 outline-offset-2 outline-[var(--ring)]' : ''
        }`}
        style={{ width: NOTE_WIDTH, borderColor: color.border }}
      >
        <div className="flex items-center gap-2 px-3 py-1.5 text-sm" style={{ background: color.bg, color: '#13284a' }}>
          {card && <CardTypeIcon type={card.type} width={18} height={18} />}
          <span className="font-medium">{card ? t.cards.types[card.type].name : t.board.cardMissing}</span>
        </div>
        <div className="px-3 py-2">
          <div className="font-serif text-lg font-semibold leading-snug break-words text-heading">
            {card ? cardTitle(card) : '—'}
          </div>
          {snippet && <div className="mt-1 line-clamp-2 text-[15px] leading-snug text-muted">{snippet}</div>}
        </div>
      </div>

      {SIDES.map((p) => (
        <Handle key={p} id={p} type="source" position={p} className="note-handle" />
      ))}
    </>
  );
});
