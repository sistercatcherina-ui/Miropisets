import { useMemo, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { SparkleIcon } from '../../components/Icons';
import { useToast } from '../../components/Toast';
import { getAiSettings, hasAiKey, useAiSettings } from '../../ai/settings';
import { AiError, type AiErrorCode } from '../../ai/types';
import { AiErrorView } from '../../ai/ui/AiStatus';
import { createCardsFromBook } from '../../storage/bookCards';
import { useCards } from '../../storage/cards';
import { BOOK_ENTITY_TYPES, type Book, type BookEntity } from '../../storage/types';
import type { AnalysisProgress } from '../analyze';
import { estimateAnalysis, formatDollars } from '../estimate';
import { buildParts, PART_SIZE } from '../parts';
import { useBookChunks } from '../../storage/books';
import { t } from '../../i18n';

/** Вкладка «Разбор»: оценка стоимости → чтение по частям → выбор находок галочками → карточки. */
export function AnalysisTab({ book }: { book: Book }) {
  const toast = useToast();
  const settings = useAiSettings();
  const cards = useCards(book.projectId);
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [error, setError] = useState<AiErrorCode | null>(null);
  const [confirmRerun, setConfirmRerun] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const ctrl = useRef<AbortController | null>(null);

  const model = settings.models[settings.provider];
  const chunks = useBookChunks(book.id);
  const parts = chunks ? Math.max(1, buildParts(book, chunks).length) : Math.max(1, Math.ceil(book.chars / PART_SIZE));
  const est = estimateAnalysis(book.chars, parts, model);
  const cardIds = useMemo(() => new Set((cards ?? []).map((c) => c.id)), [cards]);
  const inCards = (e: BookEntity) => !!e.cardId && cardIds.has(e.cardId);

  const start = async (fresh: boolean) => {
    setError(null);
    if (!hasAiKey(getAiSettings())) return setError('no-key');
    const c = new AbortController();
    ctrl.current = c;
    try {
      const { runAnalysis } = await import('../analyze');
      await runAnalysis(fresh ? { ...book, progress: null } : book, setProgress, c.signal);
      setSelected(new Set());
      toast(t.books.done);
    } catch (e) {
      if (!c.signal.aborted) setError(e instanceof AiError ? e.code : 'unknown');
      if (!(e instanceof AiError)) console.error(e);
    } finally {
      setProgress(null);
    }
  };

  const running = progress !== null;
  const doneParts = book.progress?.parts.filter(Boolean).length ?? 0;

  return (
    <div className="flex flex-col gap-5">
      {!book.analysis && !running && (
        <>
          <p className="text-ink">{t.books.analysisExplain}</p>
          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <p className="font-semibold text-heading">{t.books.estimateTitle}</p>
            <ul className="mt-1 flex flex-col gap-0.5 text-ink">
              <li>{t.books.estimateParts(parts)}</li>
              <li>{t.books.estimateTime(est.minutes)}</li>
              <li>
                {est.dollars !== null ? t.books.estimateCost(formatDollars(est.dollars), model) : t.books.estimateUnknown(model)}
              </li>
            </ul>
            <p className="mt-2 text-sm text-muted">{t.books.estimateNote}</p>
          </div>
          {book.progress && doneParts > 0 && (
            <p className="rounded-xl bg-accent-soft px-4 py-3 text-ink">{t.books.partial(doneParts, book.progress.parts.length)}</p>
          )}
          <div className="flex flex-wrap gap-3">
            {book.progress && doneParts > 0 ? (
              <>
                <Button variant="accent" icon={<SparkleIcon />} onClick={() => void start(false)}>
                  {t.books.continue}
                </Button>
                <Button onClick={() => void start(true)}>{t.books.restart}</Button>
              </>
            ) : (
              <Button variant="accent" icon={<SparkleIcon />} onClick={() => void start(true)}>
                {t.books.start}
              </Button>
            )}
          </div>
        </>
      )}

      {running && (
        <div role="status" className="flex flex-col gap-3 rounded-2xl bg-accent-soft p-4">
          <div className="flex items-center gap-3">
            <span className="size-5 animate-spin rounded-full border-3 border-accent border-t-transparent" aria-hidden />
            <span className="flex-1 text-ink">
              {progress.stage === 'merging' ? t.books.progressMerging : t.books.progressReading(Math.min(progress.done + 1, progress.total), progress.total)}
            </span>
            <Button onClick={() => ctrl.current?.abort()}>{t.ai.cancel}</Button>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-surface" aria-hidden>
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${progress.stage === 'merging' ? 100 : Math.round((progress.done / progress.total) * 100)}%` }}
            />
          </div>
        </div>
      )}

      {error && <AiErrorView code={error} onRetry={() => void start(false)} />}

      {book.analysis && !running && (
        <Results
          book={book}
          inCards={inCards}
          selected={selected}
          setSelected={setSelected}
          onCreate={async () => {
            const n = await createCardsFromBook(book, [...selected]);
            setSelected(new Set());
            toast(t.books.created(n));
          }}
          onRerun={() => setConfirmRerun(true)}
        />
      )}

      <ConfirmDialog
        open={confirmRerun}
        title={t.books.rerunTitle}
        text={t.books.rerunText}
        confirmLabel={t.books.rerun}
        onCancel={() => setConfirmRerun(false)}
        onConfirm={() => {
          setConfirmRerun(false);
          void start(true);
        }}
      />
    </div>
  );
}

function Results({
  book,
  inCards,
  selected,
  setSelected,
  onCreate,
  onRerun,
}: {
  book: Book;
  inCards: (e: BookEntity) => boolean;
  selected: Set<string>;
  setSelected: (s: Set<string>) => void;
  onCreate: () => void;
  onRerun: () => void;
}) {
  const entities = book.analysis!.entities;
  const toggle = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setSelected(next);
  };
  if (!entities.length) return <p className="text-muted">{t.books.nothing}</p>;

  return (
    <>
      <p className="text-muted">{t.books.resultsHint}</p>
      {BOOK_ENTITY_TYPES.map((type) => {
        const list = entities.filter((e) => e.type === type);
        if (!list.length) return null;
        const free = list.filter((e) => !inCards(e));
        const allOn = free.length > 0 && free.every((e) => selected.has(e.id));
        return (
          <section key={type} className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xl font-semibold">
                {t.books.entityTypes[type]} · {list.length}
              </h3>
              {free.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const next = new Set(selected);
                    free.forEach((e) => (allOn ? next.delete(e.id) : next.add(e.id)));
                    setSelected(next);
                  }}
                  className="min-h-10 rounded-full px-3 text-accent-text hover:bg-accent-soft"
                >
                  {allOn ? t.books.selectNone : t.books.selectAll}
                </button>
              )}
            </div>
            <ul className="flex flex-col gap-2">
              {list.map((e) => {
                const done = inCards(e);
                return (
                  <li key={e.id}>
                    <label
                      className={`flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border p-3 ${
                        selected.has(e.id) ? 'border-accent bg-accent-soft' : 'border-line bg-surface'
                      } ${done ? 'cursor-default opacity-70' : ''}`}
                    >
                      <input
                        type="checkbox"
                        checked={done || selected.has(e.id)}
                        disabled={done}
                        onChange={() => toggle(e.id)}
                        className="mt-1 size-6 shrink-0 accent-[var(--accent)]"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold text-heading">{type === 'fact' ? '' : e.name}</span>
                        {e.aliases.length > 0 && <span className="text-muted"> ({e.aliases.join(', ')})</span>}
                        {done && <span className="ml-2 rounded-full bg-primary-soft px-2 py-0.5 text-sm text-heading">✓ {t.books.inCards}</span>}
                        <span className="block text-ink">{e.description}</span>
                        {e.chapters.length > 0 && (
                          <span className="block text-sm text-muted">
                            {t.books.chaptersShort} {e.chapters.join(', ')}
                          </span>
                        )}
                      </span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      <div className="sticky bottom-0 -mx-2 flex flex-wrap items-center justify-between gap-3 border-t border-line bg-bg/95 px-2 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
        <Button variant="ghost" onClick={onRerun}>
          {t.books.rerun}
        </Button>
        <Button variant="accent" disabled={!selected.size} onClick={onCreate}>
          {t.books.createCards(selected.size)}
        </Button>
      </div>
    </>
  );
}
