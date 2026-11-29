import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/Button';
import { Select, AutoTextArea } from '../../components/Field';
import { SparkleIcon } from '../../components/Icons';
import { useToast } from '../../components/Toast';
import { createBoard, useBoards } from '../../storage/boards';
import { appendNoteChain } from '../../storage/projectData';
import type { NoteColor } from '../../storage/types';
import { SCHEMES, type SchemeId } from '../schemes';
import { AiErrorView, AiLoading } from './AiStatus';
import { useAiRun } from './useAiRun';
import { t } from '../../i18n';

const ACT_COLORS: NoteColor[] = ['blue', 'lilac', 'fuchsia'];
const VIDEO_COLORS: NoteColor[] = ['fuchsia', 'blue', 'lilac', 'pink'];

/** Советник по сюжету: схема → записки на доске; ИИ может предложить заполнение. */
export function PlotAdvisorDialog({ open, projectId, onClose }: { open: boolean; projectId: string; onClose: () => void }) {
  const boards = useBoards(projectId);
  const navigate = useNavigate();
  const toast = useToast();
  const [scheme, setScheme] = useState<SchemeId>('threeAct');
  const [target, setTarget] = useState<string>('new');
  const [texts, setTexts] = useState<string[] | null>(null);
  const { state, run, cancel } = useAiRun<string[]>();

  useEffect(() => {
    if (open) {
      setTexts(null);
      setTarget('new');
    } else cancel();
  }, [open, cancel]);
  useEffect(() => {
    if (state.status === 'done') setTexts(state.result);
  }, [state]);

  const sc = t.ai.schemes[scheme];
  const ask = () => run(async (signal) => (await import('../features')).fillScheme(projectId, scheme, signal));

  const apply = async (filled: string[] | null) => {
    const board = target === 'new' ? await createBoard(projectId, sc.name) : boards?.find((b) => b.id === target);
    if (!board) return;
    const n = sc.beats.length;
    const notes = sc.beats.map(([name, about], i) => ({
      text: `${name}\n${filled?.[i]?.trim() || about}`,
      color: scheme === 'video' ? VIDEO_COLORS[i % 4] : ACT_COLORS[Math.min(2, Math.floor((i * 3) / n))],
    }));
    await appendNoteChain(board, notes);
    toast(t.ai.plotDone);
    onClose();
    navigate(`/project/${projectId}/board/${board.id}`);
  };

  return (
    <Modal open={open} title={t.ai.plotTitle} onClose={onClose} wide>
      <p className="text-muted">{t.ai.plotExplain}</p>

      <div className="flex flex-col gap-2">
        <span className="font-medium text-heading">{t.ai.plotScheme}</span>
        <div role="radiogroup" aria-label={t.ai.plotScheme} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {SCHEMES.map((k) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={scheme === k}
              onClick={() => {
                setScheme(k);
                setTexts(null);
                cancel();
              }}
              className={`flex min-h-16 flex-col items-start rounded-xl border-2 p-3 text-left ${
                scheme === k ? 'border-accent bg-accent-soft' : 'border-line bg-surface-2'
              }`}
            >
              <span className="font-semibold text-heading">{t.ai.schemes[k].name}</span>
              <span className="text-sm text-muted">{t.ai.schemes[k].about}</span>
            </button>
          ))}
        </div>
      </div>

      <label className="flex flex-col gap-1.5">
        <span className="font-medium text-heading">{t.ai.plotBoard}</span>
        <Select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="new">{t.ai.plotNewBoard(sc.name)}</option>
          {boards?.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </Select>
      </label>

      {state.status === 'loading' && <AiLoading onCancel={cancel} />}
      {state.status === 'error' && <AiErrorView code={state.error} onRetry={ask} />}

      {texts ? (
        <>
          <p className="font-medium text-heading">{t.ai.plotPreview}</p>
          <ol className="flex flex-col gap-3">
            {sc.beats.map(([name], i) => (
              <li key={name} className="flex flex-col gap-1">
                <span className="font-semibold text-heading">
                  {i + 1}. {name}
                </span>
                <AutoTextArea
                  aria-label={name}
                  value={texts[i] ?? ''}
                  onChange={(e) => setTexts(texts.map((x, j) => (j === i ? e.target.value : x)))}
                />
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap justify-end gap-3">
            <Button variant="ai" icon={<SparkleIcon />} onClick={ask}>
              {t.ai.plotAgain}
            </Button>
            <Button variant="accent" onClick={() => void apply(texts)}>
              {t.ai.plotApply}
            </Button>
          </div>
        </>
      ) : (
        state.status !== 'loading' && (
          <div className="flex flex-wrap justify-end gap-3">
            <Button onClick={() => void apply(null)}>{t.ai.plotWithoutAi}</Button>
            <Button variant="ai" icon={<SparkleIcon />} onClick={ask}>
              {t.ai.plotWithAi}
            </Button>
          </div>
        )
      )}
    </Modal>
  );
}
