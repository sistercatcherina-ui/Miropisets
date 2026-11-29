import { useEffect } from 'react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/Button';
import type { Card } from '../../storage/types';
import { AiErrorView, AiLoading } from './AiStatus';
import { useAiRun } from './useAiRun';
import { t } from '../../i18n';

export interface SuggestField {
  key: string;
  label: string;
  hint: string;
  short?: boolean;
}

interface Props {
  open: boolean;
  projectId: string;
  card: Card;
  field: SuggestField | null;
  current: string;
  onApply: (value: string) => void;
  onClose: () => void;
}

/** «Предложи варианты»: 3 идеи для поля, вставка одним нажатием. */
export function SuggestDialog({ open, projectId, card, field, current, onApply, onClose }: Props) {
  const { state, run, cancel } = useAiRun<string[]>();
  const start = () =>
    field &&
    run(async (signal) => {
      const f = await import('../features');
      return f.suggestField(projectId, card, { ...field, current }, signal);
    });

  useEffect(() => {
    if (open) void start();
    else cancel();
  }, [open]);

  const hasText = !!current.trim();
  return (
    <Modal open={open} title={field ? t.ai.suggestTitle(field.label) : ''} onClose={onClose} wide>
      {state.status === 'loading' && <AiLoading onCancel={cancel} />}
      {state.status === 'error' && <AiErrorView code={state.error} onRetry={start} />}
      {state.status === 'done' && (
        <>
          <ul className="flex flex-col gap-3">
            {state.result.map((o, i) => (
              <li key={i} className="flex flex-col gap-3 rounded-xl border border-line bg-surface-2 p-4">
                <p className="whitespace-pre-wrap text-ink">{o}</p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="accent" onClick={() => onApply(o)}>
                    {hasText ? t.ai.replace : t.ai.insert}
                  </Button>
                  {hasText && (
                    <Button onClick={() => onApply(`${current.trimEnd()}${field?.short ? ' ' : '\n'}${o}`)}>{t.ai.append}</Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div className="flex justify-end">
            <Button onClick={start}>{t.ai.another}</Button>
          </div>
        </>
      )}
    </Modal>
  );
}
