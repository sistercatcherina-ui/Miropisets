import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  ReactFlow,
  ReactFlowProvider,
  applyEdgeChanges,
  applyNodeChanges,
  useReactFlow,
  type Connection,
  type EdgeChange,
  type NodeChange,
  type Viewport,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Button, IconButton } from '../components/Button';
import { FitIcon, MinusIcon, PlusIcon, RedoIcon, UndoIcon } from '../components/Icons';
import { NameDialog } from '../components/NameDialog';
import { useToast } from '../components/Toast';
import { saveBoardContent, saveBoardViewport, type BoardContent } from '../storage/boards';
import { newId } from '../storage/ids';
import type { Board, NoteColor } from '../storage/types';
import { useAutosave } from '../storage/useAutosave';
import { BoardCtx, noteInputId, type BoardApi } from './BoardContext';
import { NOTE_MIN_HEIGHT, NOTE_WIDTH } from './constants';
import { FloatingEdge } from './FloatingEdge';
import { toContent, toFlow, toFlowEdge, type BoardFlowNode, type FlowEdge, type NoteFlowNode } from './model';
import { NoteNode } from './NoteNode';
import { CardNode } from './CardNode';
import { CardPicker } from '../cards/CardPicker';
import { NewCardDialog } from '../cards/NewCardDialog';
import { CardTypeIcon } from '../cards/cardStyle';
import { CardEditor } from '../cards/CardEditor';
import { Modal } from '../components/Modal';
import { createCard, useCards } from '../storage/cards';
import type { Card } from '../storage/types';
import { t } from '../i18n';

const nodeTypes = { note: NoteNode, card: CardNode };
const edgeTypes = { floating: FloatingEdge };
const HISTORY_LIMIT = 100;

export function BoardCanvas(props: { board: Board; initial: BoardContent }) {
  return (
    <ReactFlowProvider>
      <Canvas {...props} />
    </ReactFlowProvider>
  );
}

function Canvas({ board, initial }: { board: Board; initial: BoardContent }) {
  const rf = useReactFlow<BoardFlowNode, FlowEdge>();
  const toast = useToast();
  const wrapper = useRef<HTMLDivElement>(null);
  const start = useMemo(() => toFlow(initial), [initial]);

  // Состояние доски. Ссылки (ref) держат самое свежее значение для обработчиков.
  const [nodes, setNodesState] = useState(start.nodes);
  const [edges, setEdgesState] = useState(start.edges);
  const nodesRef = useRef(nodes);
  const edgesRef = useRef(edges);
  const setBoth = useCallback((n: BoardFlowNode[], e: FlowEdge[]) => {
    nodesRef.current = n;
    edgesRef.current = e;
    setNodesState(n);
    setEdgesState(e);
  }, []);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [connectingFrom, setConnectingFrom] = useState<string | null>(null);
  const [labelFor, setLabelFor] = useState<string | null>(null);
  const lastColor = useRef<NoteColor>('sky');
  // Карточки проекта: для показа на доске и для выбора
  const cards = useCards(board.projectId);
  const cardsById = useMemo(() => new Map((cards ?? []).map((c) => [c.id, c])), [cards]);
  const [openCardId, setOpenCardId] = useState<string | null>(null);
  const [cardPicker, setCardPicker] = useState(false);
  const [newCard, setNewCard] = useState(false);
  /** Записка или стрелка, только что созданная: её первое заполнение не считается отдельным шагом отмены. */
  const fresh = useRef<string | null>(null);

  // Автосохранение
  const { schedule } = useAutosave<BoardContent>((c) => saveBoardContent(board, c), 400);
  const viewportSave = useAutosave<Viewport>((v) => saveBoardViewport(board.id, v), 800);

  // История для «Отменить» / «Вернуть»
  const past = useRef<BoardContent[]>([]);
  const future = useRef<BoardContent[]>([]);
  const [, setHistVer] = useState(0);
  const snapshot = useCallback(() => toContent(nodesRef.current, edgesRef.current), []);

  const commit = useCallback(
    (n: BoardFlowNode[], e: FlowEdge[], before: BoardContent = snapshot()) => {
      past.current.push(before);
      if (past.current.length > HISTORY_LIMIT) past.current.shift();
      future.current = [];
      fresh.current = null;
      setBoth(n, e);
      schedule(toContent(n, e));
      setHistVer((v) => v + 1);
    },
    [schedule, setBoth, snapshot],
  );

  /** Изменение без нового шага истории (дописываем только что созданное). */
  const amend = useCallback(
    (n: BoardFlowNode[], e: FlowEdge[]) => {
      setBoth(n, e);
      schedule(toContent(n, e));
    },
    [schedule, setBoth],
  );

  const restore = useCallback(
    (c: BoardContent) => {
      const f = toFlow(c);
      // Сохраняем уже измеренные размеры записок — иначе React Flow спрячет их до повторного измерения.
      const measured = new Map(nodesRef.current.map((n) => [n.id, n.measured]));
      f.nodes = f.nodes.map((n) => (measured.get(n.id) ? { ...n, measured: measured.get(n.id) } : n));
      setEditingId(null);
      setConnectingFrom(null);
      fresh.current = null;
      setBoth(f.nodes, f.edges);
      schedule(c);
      setHistVer((v) => v + 1);
    },
    [schedule, setBoth],
  );

  const undo = useCallback(() => {
    const prev = past.current.pop();
    if (!prev) return toast(t.board.nothingToUndo);
    future.current.push(snapshot());
    restore(prev);
  }, [restore, snapshot, toast]);

  const redo = useCallback(() => {
    const next = future.current.pop();
    if (!next) return;
    past.current.push(snapshot());
    restore(next);
  }, [restore, snapshot]);

  // Ctrl+Z / Ctrl+Shift+Z на компьютере
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, [contenteditable=true], dialog')) return;
      if (!(e.ctrlKey || e.metaKey)) return;
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if ((k === 'z' && e.shiftKey) || k === 'y' || k === 'я') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  const focusNote = (id: string) => {
    const el = document.getElementById(noteInputId(id)) as HTMLTextAreaElement | null;
    if (el) {
      el.focus({ preventScroll: true });
      el.setSelectionRange(el.value.length, el.value.length);
    }
  };

  const selectOnly = (n: BoardFlowNode[], id: string | null) => n.map((x) => ({ ...x, selected: x.id === id }));

  const connect = useCallback(
    (source: string, target: string) => {
      if (source === target) return;
      const dup = edgesRef.current.some(
        (e) => (e.source === source && e.target === target) || (e.source === target && e.target === source),
      );
      if (dup) return;
      const edge = { ...toFlowEdge(newId(), source, target, ''), selected: true };
      commit(
        nodesRef.current.map((n) => ({ ...n, selected: false })),
        [...edgesRef.current.map((e) => ({ ...e, selected: false })), edge],
      );
      fresh.current = edge.id;
      setLabelFor(edge.id);
    },
    [commit],
  );

  // Действия, доступные записке и стрелке
  const api: BoardApi = useMemo(
    () => ({
      editingId,
      connectingFrom,
      startEditing: (id) => {
        // flushSync + focus в том же нажатии — иначе на iPad не появится клавиатура
        flushSync(() => {
          setEditingId(id);
          setBoth(selectOnly(nodesRef.current, id), edgesRef.current);
        });
        focusNote(id);
      },
      finishEditing: (id, text) => {
        setEditingId((cur) => (cur === id ? null : cur));
        const wasFresh = fresh.current === id;
        if (wasFresh) fresh.current = null;
        const node = nodesRef.current.find((n) => n.id === id);
        if (!node || node.type !== 'note' || node.data.text === text) return;
        const next = nodesRef.current.map((n) => (n.id === id && n.type === 'note' ? { ...n, data: { ...n.data, text } } : n));
        if (wasFresh) amend(next, edgesRef.current);
        else commit(next, edgesRef.current);
      },
      setColor: (id, color) => {
        lastColor.current = color;
        commit(
          nodesRef.current.map((n) => (n.id === id && n.type === 'note' ? { ...n, data: { ...n.data, color } } : n)),
          edgesRef.current,
        );
      },
      openCard: (cardId) => setOpenCardId(cardId),
      cardsById,
      removeNode: (id) => {
        commit(
          nodesRef.current.filter((n) => n.id !== id),
          edgesRef.current.filter((e) => e.source !== id && e.target !== id),
        );
      },
      startConnect: (id) => setConnectingFrom(id),
      selectEdge: (id) =>
        setBoth(
          nodesRef.current.map((n) => ({ ...n, selected: false })),
          edgesRef.current.map((e) => ({ ...e, selected: e.id === id })),
        ),
      editEdgeLabel: (id) => setLabelFor(id),
      deleteEdge: (id) => commit(nodesRef.current, edgesRef.current.filter((e) => e.id !== id)),
    }),
    [editingId, connectingFrom, amend, commit, setBoth, cardsById],
  );

  /** Свободное место в центре экрана для нового предмета. */
  const freeCenter = () => {
    const r = wrapper.current!.getBoundingClientRect();
    const c = rf.screenToFlowPosition({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    let pos = { x: c.x - NOTE_WIDTH / 2, y: c.y - NOTE_MIN_HEIGHT / 2 };
    while (nodesRef.current.some((n) => Math.abs(n.position.x - pos.x) < 20 && Math.abs(n.position.y - pos.y) < 20)) {
      pos = { x: pos.x + 32, y: pos.y + 32 };
    }
    return pos;
  };

  const placeCard = (card: Card) => {
    const node: BoardFlowNode = {
      id: newId(),
      type: 'card',
      position: freeCenter(),
      data: { cardId: card.id },
      selected: true,
      initialWidth: NOTE_WIDTH,
      initialHeight: 96,
    };
    commit([...nodesRef.current.map((n) => ({ ...n, selected: false })), node], edgesRef.current);
    setConnectingFrom(null);
  };

  const cardsOnBoard = useMemo(
    () => new Set(nodes.flatMap((n) => (n.type === 'card' ? [n.data.cardId] : []))),
    [nodes],
  );

  // Если карточку удалили, убираем её с доски (вместе со стрелками).
  useEffect(() => {
    if (!cards) return;
    const gone = new Set(
      nodesRef.current.filter((n) => n.type === 'card' && !cardsById.has(n.data.cardId)).map((n) => n.id),
    );
    if (!gone.size) return;
    amend(
      nodesRef.current.filter((n) => !gone.has(n.id)),
      edgesRef.current.filter((e) => !gone.has(e.source) && !gone.has(e.target)),
    );
  }, [cardsById]);

  const addNote = () => {
    const pos = freeCenter();
    const node: NoteFlowNode = {
      id: newId(),
      type: 'note',
      position: pos,
      data: { text: '', color: lastColor.current },
      selected: true,
      // размеры заранее — чтобы записка сразу была видна и в неё можно было писать
      initialWidth: NOTE_WIDTH,
      initialHeight: NOTE_MIN_HEIGHT,
    };
    flushSync(() => {
      commit([...nodesRef.current.map((n) => ({ ...n, selected: false })), node], edgesRef.current);
      fresh.current = node.id;
      setEditingId(node.id);
      setConnectingFrom(null);
    });
    focusNote(node.id);
  };

  // События React Flow
  const onNodesChange = useCallback(
    (changes: NodeChange<BoardFlowNode>[]) => {
      // удаление обрабатываем в onDelete, чтобы его можно было отменить
      const next = applyNodeChanges(
        changes.filter((c) => c.type !== 'remove'),
        nodesRef.current,
      );
      nodesRef.current = next;
      setNodesState(next);
    },
    [],
  );
  const onEdgesChange = useCallback((changes: EdgeChange<FlowEdge>[]) => {
    const next = applyEdgeChanges(
      changes.filter((c) => c.type !== 'remove'),
      edgesRef.current,
    );
    edgesRef.current = next;
    setEdgesState(next);
  }, []);

  const dragBefore = useRef<BoardContent | null>(null);

  const labelEdge = edges.find((e) => e.id === labelFor);
  const saveLabel = (label: string) => {
    const id = labelFor;
    setLabelFor(null);
    if (!id) return;
    const edge = edgesRef.current.find((e) => e.id === id);
    if (!edge || (edge.data?.label ?? '') === label) return;
    const next = edgesRef.current.map((e) => (e.id === id ? { ...e, data: { label } } : e));
    if (fresh.current === id) amend(nodesRef.current, next);
    else commit(nodesRef.current, next);
    fresh.current = null;
  };

  return (
    <BoardCtx.Provider value={api}>
      <div ref={wrapper} className="board relative h-full w-full">
        <ReactFlow<BoardFlowNode, FlowEdge>
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onDelete={({ nodes: dn, edges: de }) => {
            const gone = new Set(dn.map((n) => n.id));
            const goneE = new Set(de.map((e) => e.id));
            commit(
              nodesRef.current.filter((n) => !gone.has(n.id)),
              edgesRef.current.filter((e) => !goneE.has(e.id) && !gone.has(e.source) && !gone.has(e.target)),
            );
          }}
          onConnect={(c: Connection) => connect(c.source, c.target)}
          onNodeClick={(_, node) => {
            if (connectingFrom && node.id !== connectingFrom) {
              connect(connectingFrom, node.id);
              setConnectingFrom(null);
            }
          }}
          onPaneClick={() => setConnectingFrom(null)}
          onNodeDragStart={() => {
            dragBefore.current = snapshot();
          }}
          onNodeDragStop={() => {
            const before = dragBefore.current;
            dragBefore.current = null;
            if (!before) return;
            const moved = nodesRef.current.some((n) => {
              const b = before.nodes.find((x) => x.id === n.id);
              return b && (Math.round(n.position.x) !== b.x || Math.round(n.position.y) !== b.y);
            });
            if (moved) commit(nodesRef.current, edgesRef.current, before);
          }}
          onMoveEnd={(_, vp) => viewportSave.schedule(vp)}
          defaultViewport={board.viewport ?? { x: 40, y: 40, zoom: 1 }}
          fitView={!board.viewport && start.nodes.length > 0}
          fitViewOptions={{ maxZoom: 1, padding: 0.2 }}
          minZoom={0.15}
          maxZoom={2.5}
          zoomOnDoubleClick={false}
          connectionMode={ConnectionMode.Loose}
          connectionRadius={40}
          deleteKeyCode={['Backspace', 'Delete']}
          selectNodesOnDrag
          attributionPosition="top-right"
        >
          <Background variant={BackgroundVariant.Dots} gap={28} size={2} />
        </ReactFlow>

        {nodes.length === 0 && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center p-6">
            <div className="max-w-sm rounded-2xl bg-surface/90 p-5 text-center shadow-card">
              <p className="text-lg text-heading">{t.board.emptyHint}</p>
              <p className="mt-2 text-muted">{t.board.gestures}</p>
            </div>
          </div>
        )}

        {connectingFrom && (
          <div className="absolute inset-x-0 top-3 z-10 flex justify-center px-3">
            <div className="flex items-center gap-3 rounded-2xl border border-accent bg-surface py-2 pl-4 pr-2 shadow-card">
              <span className="text-ink">{t.board.connectHint}</span>
              <Button onClick={() => setConnectingFrom(null)}>{t.board.connectCancel}</Button>
            </div>
          </div>
        )}

        {/* Нижняя панель: добавить, отменить, вернуть */}
        <div className="absolute bottom-0 left-0 z-10 flex gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button variant="accent" icon={<PlusIcon />} onClick={addNote} aria-label={t.board.addNoteFull} className="px-4 sm:px-5">
            {t.board.addNote}
          </Button>
          <Button
            variant="secondary"
            icon={<CardTypeIcon type="character" />}
            onClick={() => setCardPicker(true)}
            aria-label={t.board.addCardFull}
            title={t.board.addCardFull}
            className="px-3 shadow-card sm:px-5"
          >
            <span className="hidden sm:inline">{t.board.addCard}</span>
          </Button>
          <div className="flex rounded-xl border border-line bg-surface shadow-card">
            <IconButton label={t.board.undo} onClick={undo} disabled={!past.current.length} className="rounded-xl disabled:opacity-40">
              <UndoIcon />
            </IconButton>
            <IconButton label={t.board.redo} onClick={redo} disabled={!future.current.length} className="rounded-xl disabled:opacity-40">
              <RedoIcon />
            </IconButton>
          </div>
        </div>

        {/* Масштаб */}
        {/* на телефоне — над нижней панелью, чтобы кнопки не наезжали друг на друга */}
        <div className="absolute bottom-[4.5rem] right-0 z-10 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:bottom-0">
          <div className="flex flex-col rounded-xl border border-line bg-surface shadow-card">
            <IconButton label={t.board.zoomIn} onClick={() => rf.zoomIn({ duration: 200 })} className="rounded-xl">
              <PlusIcon />
            </IconButton>
            <IconButton label={t.board.zoomOut} onClick={() => rf.zoomOut({ duration: 200 })} className="rounded-xl">
              <MinusIcon />
            </IconButton>
            <IconButton label={t.board.fitView} onClick={() => rf.fitView({ duration: 300, maxZoom: 1, padding: 0.2 })} className="rounded-xl">
              <FitIcon />
            </IconButton>
          </div>
        </div>
      </div>

      <NameDialog
        open={!!labelFor}
        title={t.board.edgeLabelTitle}
        label={t.board.edgeLabel}
        hint={t.board.edgeLabelHint}
        placeholder={t.board.edgeLabelPlaceholder}
        initial={labelEdge?.data?.label ?? ''}
        suggestions={t.board.edgeLabelSuggestions}
        allowEmpty
        submitLabel={t.common.save}
        secondary={{ label: t.board.noLabel, onClick: () => saveLabel('') }}
        onSubmit={saveLabel}
        onClose={() => {
          setLabelFor(null);
          fresh.current = null;
        }}
      />
      <CardPicker
        open={cardPicker}
        title={t.board.addCardFull}
        cards={cards ?? []}
        disabledIds={cardsOnBoard}
        disabledNote={t.cards.onThisBoard}
        onClose={() => setCardPicker(false)}
        onPick={(c) => {
          setCardPicker(false);
          placeCard(c);
        }}
        onCreateNew={() => {
          setCardPicker(false);
          setNewCard(true);
        }}
      />
      <NewCardDialog
        open={newCard}
        onClose={() => setNewCard(false)}
        onCreate={async (type, title) => {
          const c = await createCard(board.projectId, type, title);
          setNewCard(false);
          placeCard(c);
          setOpenCardId(c.id);
        }}
      />
      <Modal
        open={!!openCardId}
        wide
        title={openCardId && cardsById.get(openCardId) ? t.cards.types[cardsById.get(openCardId)!.type].name : ''}
        onClose={() => setOpenCardId(null)}
      >
        {openCardId && cardsById.get(openCardId) && cards && (
          <CardEditor
            card={cardsById.get(openCardId)!}
            allCards={cards}
            hideBoardAction
            onOpenCard={setOpenCardId}
            onDeleted={() => setOpenCardId(null)}
          />
        )}
      </Modal>
    </BoardCtx.Provider>
  );
}
