import { memo, useEffect, useRef, useState } from 'react';
import { Handle, NodeToolbar, Position, type NodeProps } from '@xyflow/react';
import { NOTE_COLORS } from '../storage/types';
import { ArrowRightIcon, CheckIcon, PaletteIcon, PencilIcon, TrashIcon } from '../components/Icons';
import { noteInputId, useBoardApi } from './BoardContext';
import { NOTE_MIN_HEIGHT, NOTE_STYLE, NOTE_TEXT, NOTE_WIDTH } from './constants';
import type { NoteFlowNode } from './model';
import { t } from '../i18n';

export const SIDES = [Position.Top, Position.Right, Position.Bottom, Position.Left];

/** Записка-стикер на доске. */
export const NoteNode = memo(function NoteNode({ id, data, selected }: NodeProps<NoteFlowNode>) {
  const api = useBoardApi();
  const editing = api.editingId === id;
  const [draft, setDraft] = useState(data.text);
  const [palette, setPalette] = useState(false);
  const down = useRef<{ x: number; y: number; wasSelected: boolean } | null>(null);
  const style = NOTE_STYLE[data.color] ?? NOTE_STYLE.sky;

  useEffect(() => {
    if (editing) setDraft(data.text);
  }, [editing, data.text]);
  useEffect(() => {
    if (!selected) setPalette(false);
  }, [selected]);

  const finish = () => api.finishEditing(id, draft);

  return (
    <>
      <NodeToolbar isVisible={selected && !api.connectingFrom} position={Position.Top} offset={12}>
        <div className="nodrag nopan flex items-center gap-1 rounded-2xl border border-line bg-surface p-1 shadow-card">
          {editing ? (
            <ToolBtn label={t.board.done} onClick={finish} wide>
              <CheckIcon /> <span>{t.board.done}</span>
            </ToolBtn>
          ) : palette ? (
            NOTE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={t.board.colors[c]}
                title={t.board.colors[c]}
                aria-pressed={data.color === c}
                onClick={() => {
                  api.setColor(id, c);
                  setPalette(false);
                }}
                className="grid size-12 place-items-center rounded-xl hover:bg-surface-2"
              >
                <span
                  className={`block size-8 rounded-full border-2 ${data.color === c ? 'ring-3 ring-accent ring-offset-2 ring-offset-surface' : ''}`}
                  style={{ background: NOTE_STYLE[c].bg, borderColor: NOTE_STYLE[c].border }}
                />
              </button>
            ))
          ) : (
            <>
              <ToolBtn label={t.board.edit} onClick={() => api.startEditing(id)}>
                <PencilIcon />
              </ToolBtn>
              <ToolBtn label={t.board.color} onClick={() => setPalette(true)}>
                <PaletteIcon />
              </ToolBtn>
              <ToolBtn label={t.board.connect} onClick={() => api.startConnect(id)}>
                <ArrowRightIcon />
              </ToolBtn>
              <ToolBtn label={t.board.deleteNote} onClick={() => api.removeNode(id)} danger>
                <TrashIcon />
              </ToolBtn>
            </>
          )}
        </div>
      </NodeToolbar>

      <div
        data-testid="note"
        onPointerDown={(e) => {
          down.current = { x: e.clientX, y: e.clientY, wasSelected: !!selected };
        }}
        onClick={(e) => {
          // Повторное нажатие на уже выбранную записку (без перетаскивания) — начать писать.
          const d = down.current;
          if (!editing && d?.wasSelected && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8) api.startEditing(id);
        }}
        onDoubleClick={() => !editing && api.startEditing(id)}
        className={`note-card rounded-md border-2 px-4 py-3 text-[17px] leading-snug shadow-[0_2px_6px_rgb(15_42_87/0.18)] transition-shadow ${
          selected ? 'outline-3 outline-offset-2 outline-[var(--ring)]' : ''
        } ${api.connectingFrom && api.connectingFrom !== id ? 'cursor-crosshair' : ''}`}
        style={{ width: NOTE_WIDTH, minHeight: NOTE_MIN_HEIGHT, background: style.bg, borderColor: style.border, color: NOTE_TEXT }}
      >
        {editing ? (
          <textarea
            id={noteInputId(id)}
            autoFocus
            value={draft}
            placeholder={t.board.notePlaceholder}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={finish}
            onKeyDown={(e) => {
              if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) {
                e.preventDefault();
                finish();
              }
            }}
            rows={Math.max(3, draft.split('\n').length + 1)}
            className="nodrag nopan nowheel nokey block w-full resize-none bg-transparent outline-none placeholder:text-[#4a5f80]"
            style={{ color: NOTE_TEXT }}
          />
        ) : data.text ? (
          <div className="whitespace-pre-wrap break-words">{data.text}</div>
        ) : (
          <div className="italic opacity-60">{t.board.emptyNote}</div>
        )}
      </div>

      {/* Точки по краям: из них можно протянуть стрелку к другой записке. */}
      {SIDES.map((p) => (
        <Handle key={p} id={p} type="source" position={p} className="note-handle" />
      ))}
    </>
  );
});

export function ToolBtn({
  label,
  onClick,
  danger,
  wide,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onPointerDown={(e) => e.preventDefault() /* не терять фокус текста до нажатия */}
      onClick={onClick}
      className={`inline-flex h-12 items-center justify-center gap-2 rounded-xl hover:bg-surface-2 ${wide ? 'px-4 font-medium' : 'w-12'} ${
        danger ? 'text-danger dark:text-[#f3a29a]' : 'text-ink'
      }`}
    >
      {children}
    </button>
  );
}
