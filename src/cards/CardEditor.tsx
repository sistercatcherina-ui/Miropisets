import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AutoTextArea, TextInput, TitleInput } from '../components/Field';
import { BoardIcon, CheckIcon, CloseIcon, PencilIcon, PlusIcon, SparkleIcon, TrashIcon } from '../components/Icons';
import { Menu } from '../components/Menu';
import { Modal } from '../components/Modal';
import { NameDialog } from '../components/NameDialog';
import { useToast } from '../components/Toast';
import { useBoards } from '../storage/boards';
import { addCardToBoard, deleteCard, updateCard, useCardBoards } from '../storage/cards';
import { newId } from '../storage/ids';
import type { Card, CardLink, CustomField } from '../storage/types';
import { useAutosave } from '../storage/useAutosave';
import { CardPicker } from './CardPicker';
import { CardTypeBadge, CardTypeIcon, cardTitle } from './cardStyle';
import { TEMPLATES } from './templates';
import { FindingsDialog } from '../ai/ui/FindingsDialog';
import { SuggestDialog, type SuggestField } from '../ai/ui/SuggestDialog';
import { t } from '../i18n';

type Draft = Pick<Card, 'id' | 'title' | 'values' | 'customFields' | 'links'>;

interface Props {
  card: Card;
  /** Все карточки проекта — для связей. */
  allCards: Card[];
  onOpenCard: (id: string) => void;
  onDeleted: () => void;
  /** Внутри доски кнопка «Положить на доску» не нужна. */
  hideBoardAction?: boolean;
}

/** Редактор карточки: имя, поля шаблона с подсказками, свои поля, связи. Сохраняет сам. */
export function CardEditor({ card, allCards, onOpenCard, onDeleted, hideBoardAction }: Props) {
  const toast = useToast();
  const [stored, setDraft] = useState<Draft | null>(null);
  const draft = stored?.id === card.id ? stored : null;
  const { schedule, flush, status } = useAutosave<Draft>(({ id, ...patch }) => updateCard(id, patch));

  useEffect(() => {
    if (!draft) {
      setDraft({ id: card.id, title: card.title, values: card.values, customFields: card.customFields, links: card.links });
    }
  }, [card, draft]);

  // При переключении на другую карточку сразу сохраняем то, что успели написать в этой.
  useEffect(() => () => void flush(), [card.id, flush]);

  const [fieldDialog, setFieldDialog] = useState<{ mode: 'add' } | { mode: 'rename'; field: CustomField } | null>(null);
  const [deletingField, setDeletingField] = useState<CustomField | null>(null);
  const [linkPicker, setLinkPicker] = useState(false);
  const [linkLabelFor, setLinkLabelFor] = useState<{ targetId: string; linkId?: string; initial: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [missing, setMissing] = useState(false);
  const [suggest, setSuggest] = useState<(SuggestField & { custom?: boolean }) | null>(null);
  const [boardChooser, setBoardChooser] = useState(false);
  const boards = useBoards(card.projectId);
  const onBoards = useCardBoards(card.id);

  if (!draft) return null;

  const change = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    schedule(next);
  };
  const setValue = (key: string, value: string) => change({ values: { ...draft.values, [key]: value } });

  const tt = t.cards.types[card.type];
  const byId = new Map(allCards.map((c) => [c.id, c]));
  const backlinks = allCards.flatMap((c) =>
    c.id === card.id ? [] : c.links.filter((l) => l.targetId === card.id).map((l) => ({ card: c, label: l.label })),
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Шапка карточки */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <CardTypeBadge type={card.type} />
          <div className="flex items-center gap-2">
            {status !== 'idle' && (
              <span role="status" className="inline-flex items-center gap-1 text-sm text-muted">
                {status === 'saved' && <CheckIcon width={18} height={18} />}
                {status === 'saving' ? t.common.saving : t.common.saved}
              </span>
            )}
            <Menu
              label={t.cards.actions}
              items={[
                ...(hideBoardAction
                  ? []
                  : [{ label: t.cards.putOnBoard, icon: <BoardIcon />, onSelect: () => setBoardChooser(true) }]),
                { label: t.common.delete, icon: <TrashIcon />, danger: true, onSelect: () => setDeleting(true) },
              ]}
            />
          </div>
        </div>
        <TitleInput
          aria-label={tt.title}
          value={draft.title}
          maxLength={120}
          placeholder={tt.titlePlaceholder}
          onChange={(e) => change({ title: e.target.value })}
          onBlur={() => void flush()}
          className="text-3xl"
        />
        <Button variant="ai" icon={<SparkleIcon />} onClick={() => setMissing(true)} className="self-start">
          {t.ai.missing}
        </Button>
      </div>

      {/* Поля шаблона */}
      <div className="flex flex-col gap-5">
        {TEMPLATES[card.type].map((f) => {
          const meta = (tt.fields as Record<string, { label: string; hint: string }>)[f.key];
          const value = draft.values[f.key] ?? '';
          const inputId = `field-${card.id}-${f.key}`;
          return (
            <div key={f.key} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={inputId} className="font-medium text-heading">
                  {meta.label}
                </label>
                <SuggestBtn onClick={() => setSuggest({ key: f.key, label: meta.label, hint: meta.hint, short: f.short })} />
              </div>
              <span className="text-sm text-muted">{meta.hint}</span>
              {f.short ? (
                <TextInput id={inputId} value={value} onChange={(e) => setValue(f.key, e.target.value)} onBlur={() => void flush()} />
              ) : (
                <AutoTextArea id={inputId} value={value} onChange={(e) => setValue(f.key, e.target.value)} onBlur={() => void flush()} />
              )}
              {f.options && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {f.options.map((o) => (
                    <button
                      key={o}
                      type="button"
                      aria-pressed={value === o}
                      onClick={() => setValue(f.key, o)}
                      className={`min-h-10 rounded-full border px-3 ${
                        value === o ? 'border-primary bg-primary text-white' : 'border-line bg-surface-2 text-ink'
                      }`}
                    >
                      {o}
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {/* Свои поля */}
        {draft.customFields.map((f) => {
          const inputId = `field-${card.id}-${f.id}`;
          return (
            <div key={f.id} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={inputId} className="font-medium text-heading">
                  {f.label}
                </label>
                <span className="flex-1" />
                <SuggestBtn onClick={() => setSuggest({ key: f.id, label: f.label, hint: '', custom: true })} />
                <Menu
                  label={t.cards.fieldActions}
                  items={[
                    { label: t.cards.renameField, icon: <PencilIcon />, onSelect: () => setFieldDialog({ mode: 'rename', field: f }) },
                    {
                      label: t.cards.deleteField,
                      icon: <TrashIcon />,
                      danger: true,
                      onSelect: () =>
                        f.value.trim()
                          ? setDeletingField(f)
                          : change({ customFields: draft.customFields.filter((x) => x.id !== f.id) }),
                    },
                  ]}
                />
              </div>
              <AutoTextArea
                id={inputId}
                value={f.value}
                placeholder={t.cards.fieldPlaceholder}
                onChange={(e) =>
                  change({ customFields: draft.customFields.map((x) => (x.id === f.id ? { ...x, value: e.target.value } : x)) })
                }
                onBlur={() => void flush()}
              />
            </div>
          );
        })}
        <Button icon={<PlusIcon />} onClick={() => setFieldDialog({ mode: 'add' })} className="self-start">
          {t.cards.addField}
        </Button>
      </div>

      {/* Связи */}
      <section className="flex flex-col gap-2 border-t border-line pt-5">
        <h3 className="text-xl font-semibold">{t.cards.links}</h3>
        <p className="text-sm text-muted">{t.cards.linksHint}</p>
        <ul className="flex flex-col gap-2">
          {draft.links.map((l) => {
            const target = byId.get(l.targetId);
            if (!target) return null;
            return (
              <li key={l.id} className="flex items-center gap-1 rounded-xl border border-line bg-surface-2">
                <button
                  type="button"
                  onClick={() => onOpenCard(target.id)}
                  className="flex min-h-12 min-w-0 flex-1 items-center gap-2 px-3 text-left"
                >
                  <CardTypeIcon type={target.type} className="shrink-0 text-muted" />
                  <span className="truncate font-medium text-ink">{cardTitle(target)}</span>
                  {l.label && <span className="shrink-0 truncate text-muted">— {l.label}</span>}
                </button>
                <button
                  type="button"
                  aria-label={t.board.editLabel}
                  title={t.board.editLabel}
                  onClick={() => setLinkLabelFor({ targetId: l.targetId, linkId: l.id, initial: l.label })}
                  className="grid size-12 shrink-0 place-items-center rounded-xl text-muted hover:text-ink"
                >
                  <PencilIcon width={20} height={20} />
                </button>
                <button
                  type="button"
                  aria-label={t.cards.removeLink}
                  title={t.cards.removeLink}
                  onClick={() => change({ links: draft.links.filter((x) => x.id !== l.id) })}
                  className="grid size-12 shrink-0 place-items-center rounded-xl text-muted hover:text-ink"
                >
                  <CloseIcon width={20} height={20} />
                </button>
              </li>
            );
          })}
        </ul>
        <Button icon={<PlusIcon />} onClick={() => setLinkPicker(true)} className="self-start">
          {t.cards.addLink}
        </Button>

        {backlinks.length > 0 && (
          <div className="mt-3 flex flex-col gap-2">
            <h4 className="font-medium text-heading">{t.cards.backlinks}</h4>
            <ul className="flex flex-wrap gap-2">
              {backlinks.map((b, i) => (
                <li key={`${b.card.id}-${i}`}>
                  <button
                    type="button"
                    onClick={() => onOpenCard(b.card.id)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-line bg-surface px-3 text-ink hover:border-primary"
                  >
                    <CardTypeIcon type={b.card.type} width={18} height={18} className="text-muted" />
                    {cardTitle(b.card)}
                    {b.label && <span className="text-muted">— {b.label}</span>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {onBoards && onBoards.length > 0 && (
        <p className="text-sm text-muted">
          {t.cards.onBoards}:{' '}
          {onBoards.map((b, i) => (
            <span key={b.id}>
              {i > 0 && ', '}
              <Link to={`/project/${card.projectId}/board/${b.id}`} className="text-accent-text underline">
                {b.name}
              </Link>
            </span>
          ))}
        </p>
      )}

      {/* Окна */}
      <NameDialog
        open={!!fieldDialog}
        title={fieldDialog?.mode === 'rename' ? t.cards.renameField : t.cards.addField}
        label={t.cards.fieldName}
        hint={t.cards.fieldNameHint}
        initial={fieldDialog?.mode === 'rename' ? fieldDialog.field.label : ''}
        submitLabel={fieldDialog?.mode === 'rename' ? t.common.save : t.common.create}
        onClose={() => setFieldDialog(null)}
        onSubmit={(label) => {
          if (fieldDialog?.mode === 'rename') {
            const id = fieldDialog.field.id;
            change({ customFields: draft.customFields.map((x) => (x.id === id ? { ...x, label } : x)) });
          } else {
            change({ customFields: [...draft.customFields, { id: newId(), label, value: '' }] });
          }
          setFieldDialog(null);
        }}
      />
      <ConfirmDialog
        open={!!deletingField}
        title={t.cards.deleteFieldTitle}
        text={deletingField ? t.cards.deleteFieldText(deletingField.label) : ''}
        confirmLabel={t.common.delete}
        onCancel={() => setDeletingField(null)}
        onConfirm={() => {
          const id = deletingField?.id;
          setDeletingField(null);
          change({ customFields: draft.customFields.filter((x) => x.id !== id) });
        }}
      />
      <CardPicker
        open={linkPicker}
        title={t.cards.pickCard}
        cards={allCards.filter((c) => c.id !== card.id)}
        onClose={() => setLinkPicker(false)}
        onPick={(c) => {
          setLinkPicker(false);
          setLinkLabelFor({ targetId: c.id, initial: '' });
        }}
      />
      <NameDialog
        open={!!linkLabelFor}
        title={t.cards.linkLabel}
        label={t.cards.linkLabel}
        hint={t.cards.linkLabelHint}
        initial={linkLabelFor?.initial ?? ''}
        suggestions={t.cards.linkSuggestions}
        allowEmpty
        submitLabel={t.common.save}
        onClose={() => setLinkLabelFor(null)}
        onSubmit={(label) => {
          const l = linkLabelFor;
          setLinkLabelFor(null);
          if (!l) return;
          const links: CardLink[] = l.linkId
            ? draft.links.map((x) => (x.id === l.linkId ? { ...x, label } : x))
            : [...draft.links, { id: newId(), targetId: l.targetId, label }];
          change({ links });
        }}
      />
      <Modal open={boardChooser} title={t.cards.chooseBoard} onClose={() => setBoardChooser(false)}>
        {boards && boards.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {boards.map((b) => (
              <li key={b.id}>
                <button
                  type="button"
                  onClick={async () => {
                    setBoardChooser(false);
                    const added = await addCardToBoard(b, card.id);
                    toast(added ? t.cards.putDone(b.name) : t.cards.alreadyOnBoard(b.name));
                  }}
                  className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-line px-4 text-left hover:border-primary"
                >
                  <BoardIcon className="text-muted" />
                  <span className="font-medium text-ink">{b.name}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted">{t.cards.noBoards}</p>
        )}
      </Modal>
      <FindingsDialog
        open={missing}
        kind="missing"
        projectId={card.projectId}
        card={card}
        allCards={allCards}
        onOpenCard={(id) => {
          setMissing(false);
          if (id !== card.id) onOpenCard(id);
        }}
        onClose={() => setMissing(false)}
      />
      <SuggestDialog
        open={!!suggest}
        projectId={card.projectId}
        card={{ ...card, ...draft }}
        field={suggest}
        current={
          suggest
            ? suggest.custom
              ? draft.customFields.find((x) => x.id === suggest.key)?.value ?? ''
              : draft.values[suggest.key] ?? ''
            : ''
        }
        onClose={() => setSuggest(null)}
        onApply={(value) => {
          const s = suggest;
          setSuggest(null);
          if (!s) return;
          if (s.custom) change({ customFields: draft.customFields.map((x) => (x.id === s.key ? { ...x, value } : x)) });
          else setValue(s.key, value);
          toast(t.ai.inserted);
        }}
      />
      <ConfirmDialog
        open={deleting}
        title={t.cards.deleteTitle}
        text={t.cards.deleteText(cardTitle(card))}
        confirmLabel={t.cards.deleteConfirm}
        onCancel={() => setDeleting(false)}
        onConfirm={async () => {
          setDeleting(false);
          await deleteCard(card.id);
          toast(t.cards.deleted);
          onDeleted();
        }}
      />
    </div>
  );
}

/** Маленькая кнопка ✨ «Предложи варианты» рядом с полем. */
function SuggestBtn({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t.ai.suggest}
      title={t.ai.suggest}
      className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full px-2.5 text-sm text-accent-text hover:bg-accent-soft"
    >
      <SparkleIcon width={18} height={18} />
      <span className="hidden sm:inline">{t.ai.suggest}</span>
    </button>
  );
}
