import { useEffect } from 'react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/Button';
import { CardTypeIcon, cardTitle } from '../../cards/cardStyle';
import type { Card } from '../../storage/types';
import type { AiFinding } from '../features';
import { AiErrorView, AiLoading } from './AiStatus';
import { useAiRun } from './useAiRun';
import { t } from '../../i18n';

interface Props {
  open: boolean;
  kind: 'missing' | 'contradictions';
  projectId: string;
  /** Для «Чего не хватает?» в одной карточке. */
  card?: Card;
  allCards: Card[];
  onOpenCard?: (id: string) => void;
  onClose: () => void;
}

/** Окно с результатом «Чего не хватает?» или «Проверить противоречия». Только советы — ничего не меняет. */
export function FindingsDialog({ open, kind, projectId, card, allCards, onOpenCard, onClose }: Props) {
  const { state, run, cancel } = useAiRun<AiFinding[]>();
  const start = () =>
    run(async (signal) => {
      const f = await import('../features');
      return kind === 'missing' ? f.findMissing(projectId, card, signal) : f.findContradictions(projectId, signal);
    });

  useEffect(() => {
    if (open) void start();
    else cancel();
  }, [open]);

  const byId = new Map(allCards.map((c) => [c.id, c]));
  const title =
    kind === 'contradictions'
      ? t.ai.contradictionsTitle
      : card
        ? `${t.ai.missingCardTitle} «${cardTitle(card)}»`
        : t.ai.missingProjectTitle;

  return (
    <Modal open={open} title={title} onClose={onClose} wide>
      {state.status === 'loading' && <AiLoading onCancel={cancel} />}
      {state.status === 'error' && <AiErrorView code={state.error} onRetry={start} />}
      {state.status === 'done' &&
        (state.result.length === 0 ? (
          <p className="rounded-xl bg-surface-2 p-4 text-ink">
            {kind === 'contradictions' ? t.ai.noContradictions : t.ai.nothingMissing}
          </p>
        ) : (
          <ol className="flex flex-col gap-3">
            {state.result.map((f, i) => (
              <li key={i} className="rounded-xl border border-line bg-surface-2 p-4">
                <p className="font-semibold text-heading">
                  {i + 1}. {f.title}
                </p>
                <p className="mt-1 text-ink">{f.detail}</p>
                {onOpenCard && f.cardIds.some((id) => byId.has(id)) && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {f.cardIds
                      .filter((id, j, a) => byId.has(id) && a.indexOf(id) === j)
                      .map((id) => {
                        const c = byId.get(id)!;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => onOpenCard(id)}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-ink hover:border-primary"
                          >
                            <CardTypeIcon type={c.type} width={18} height={18} className="text-muted" />
                            {cardTitle(c)}
                          </button>
                        );
                      })}
                  </div>
                )}
              </li>
            ))}
          </ol>
        ))}
      {state.status === 'done' && (
        <div className="flex justify-end">
          <Button onClick={start}>{t.ai.retry}</Button>
        </div>
      )}
    </Modal>
  );
}
