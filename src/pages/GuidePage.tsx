import { useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ArrowLeftIcon, SparkleIcon, TrashIcon } from '../components/Icons';
import { Menu } from '../components/Menu';
import { useToast } from '../components/Toast';
import { QaTab } from '../books/ui/QaTab';
import { TextTab } from '../books/ui/TextTab';
import { buildParts } from '../books/parts';
import { estimateAnalysis, formatDollars } from '../books/estimate';
import type { AnalysisProgress } from '../books/analyze';
import { getAiSettings, hasAiKey, useAiSettings } from '../ai/settings';
import { AiError, type AiErrorCode } from '../ai/types';
import { AiErrorView } from '../ai/ui/AiStatus';
import { deleteGuide, getGuideChunk, loadGuideChunks, updateGuide, useGuide, useGuideChunks } from '../storage/guides';
import type { Guide } from '../storage/types';
import { t } from '../i18n';

type Tab = 'summary' | 'questions' | 'text';
const TABS: Tab[] = ['summary', 'questions', 'text'];

/** Страница учебника: конспект, вопросы, текст. */
export function GuidePage() {
  const { guideId } = useParams();
  const guide = useGuide(guideId);
  const chunks = useGuideChunks(guideId);
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = (TABS as string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as Tab) : 'summary';
  const chapter = params.get('chapter') ? Number(params.get('chapter')) : null;
  const [deleting, setDeleting] = useState(false);

  return (
    <>
      <AppHeader>
        <Link to="/library" className="inline-flex min-h-12 items-center gap-2 rounded-full px-3 text-ink hover:bg-surface-2">
          <ArrowLeftIcon />
          <span>{t.guides.toLibrary}</span>
        </Link>
      </AppHeader>
      <main className="mx-auto flex max-w-4xl flex-col gap-5 px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
        {guide === null ? (
          <p className="text-lg text-muted">{t.guides.notFound}</p>
        ) : (
          guide && (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h1 className="text-3xl font-semibold break-words">{guide.title}</h1>
                  <p className="text-muted">
                    {guide.author && `${guide.author} · `}
                    {t.books.chapters(guide.chapters.length)} · {t.books.chars(guide.chars)}
                  </p>
                </div>
                <Menu
                  label={t.guides.actions}
                  items={[{ label: t.common.delete, icon: <TrashIcon />, danger: true, onSelect: () => setDeleting(true) }]}
                />
              </div>
              <label className="flex min-h-12 cursor-pointer items-center gap-2 self-start rounded-xl text-ink">
                <input
                  type="checkbox"
                  checked={guide.enabled}
                  onChange={(e) => void updateGuide(guide.id, { enabled: e.target.checked })}
                  className="size-6 accent-[var(--accent)]"
                />
                {t.guides.enabled}
              </label>

              <div role="tablist" aria-label={guide.title} className="flex flex-wrap gap-2">
                {TABS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => setParams({ tab: k })}
                    className={`min-h-11 rounded-full border px-4 transition-colors ${
                      tab === k ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink hover:bg-surface-2'
                    }`}
                  >
                    {t.guides.tabs[k]}
                  </button>
                ))}
              </div>

              <div role="tabpanel">
                {tab === 'summary' && <SummaryTab guide={guide} parts={chunks ? buildParts(guide, chunks).length : null} />}
                {tab === 'questions' && (
                  <QaTab
                    source={{
                      title: guide.title,
                      chapters: guide.chapters,
                      loadChunks: () => loadGuideChunks(guide.id),
                      summary: (guide.summary?.principles ?? [])
                        .slice(0, 60)
                        .map((p) => `${p.title}: ${p.text} (гл. ${p.chapters.join(', ')})`)
                        .join('\n'),
                      examples: t.guides.askExamples,
                      placeholder: t.guides.askPlaceholder,
                    }}
                    onOpenChunk={async (id) => {
                      const c = await getGuideChunk(id);
                      if (c) setParams({ tab: 'text', chapter: String(c.chapter), chunk: id });
                    }}
                  />
                )}
                {tab === 'text' && (
                  <TextTab
                    book={guide}
                    chunks={chunks}
                    chapter={chapter}
                    highlight={params.get('chunk')}
                    onOpenChapter={(n) => setParams(n ? { tab: 'text', chapter: String(n) } : { tab: 'text' })}
                  />
                )}
              </div>

              <ConfirmDialog
                open={deleting}
                title={t.guides.deleteTitle}
                text={t.guides.deleteText(guide.title)}
                confirmLabel={t.guides.deleteConfirm}
                onCancel={() => setDeleting(false)}
                onConfirm={async () => {
                  setDeleting(false);
                  await deleteGuide(guide.id);
                  toast(t.guides.deleted);
                  navigate('/library', { replace: true });
                }}
              />
            </>
          )
        )}
      </main>
    </>
  );
}

/** Конспект: оценка → чтение по частям (можно остановить и продолжить) → список правил. */
function SummaryTab({ guide, parts }: { guide: Guide; parts: number | null }) {
  const toast = useToast();
  const settings = useAiSettings();
  const [progress, setProgress] = useState<AnalysisProgress | null>(null);
  const [error, setError] = useState<AiErrorCode | null>(null);
  const [confirmRedo, setConfirmRedo] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  const model = settings.models[settings.provider];
  const n = parts ?? 1;
  const est = estimateAnalysis(guide.chars, n, model);
  const doneParts = guide.progress?.parts.filter(Boolean).length ?? 0;

  const start = async (fresh: boolean) => {
    setError(null);
    if (!hasAiKey(getAiSettings())) return setError('no-key');
    const c = new AbortController();
    ctrl.current = c;
    try {
      const { runGuideSummary } = await import('../books/summarizeGuide');
      await runGuideSummary(fresh ? { ...guide, progress: null } : guide, setProgress, c.signal);
      toast(t.guides.done);
    } catch (e) {
      if (!c.signal.aborted) setError(e instanceof AiError ? e.code : 'unknown');
    } finally {
      setProgress(null);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {!guide.summary && !progress && (
        <>
          <p className="text-ink">{t.guides.summaryExplain}</p>
          <div className="rounded-2xl border border-line bg-surface-2 p-4">
            <p className="font-semibold text-heading">{t.books.estimateTitle}</p>
            <ul className="mt-1 flex flex-col gap-0.5 text-ink">
              <li>{t.books.estimateParts(n)}</li>
              <li>{t.books.estimateTime(est.minutes)}</li>
              <li>{est.dollars !== null ? t.books.estimateCost(formatDollars(est.dollars), model) : t.books.estimateUnknown(model)}</li>
            </ul>
          </div>
          {guide.progress && doneParts > 0 && (
            <p className="rounded-xl bg-accent-soft px-4 py-3 text-ink">{t.books.partial(doneParts, guide.progress.parts.length)}</p>
          )}
          <div className="flex flex-wrap gap-3">
            {guide.progress && doneParts > 0 ? (
              <>
                <Button variant="accent" icon={<SparkleIcon />} onClick={() => void start(false)}>
                  {t.books.continue}
                </Button>
                <Button onClick={() => void start(true)}>{t.books.restart}</Button>
              </>
            ) : (
              <Button variant="accent" icon={<SparkleIcon />} onClick={() => void start(true)}>
                {t.guides.start}
              </Button>
            )}
          </div>
        </>
      )}
      {progress && (
        <div role="status" className="flex flex-col gap-3 rounded-2xl bg-accent-soft p-4">
          <div className="flex items-center gap-3">
            <span className="size-5 animate-spin rounded-full border-3 border-accent border-t-transparent" aria-hidden />
            <span className="flex-1 text-ink">{t.books.progressReading(Math.min(progress.done + 1, progress.total), progress.total)}</span>
            <Button onClick={() => ctrl.current?.abort()}>{t.ai.cancel}</Button>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-surface" aria-hidden>
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${Math.round((progress.done / progress.total) * 100)}%` }} />
          </div>
        </div>
      )}
      {error && <AiErrorView code={error} onRetry={() => void start(false)} />}
      {guide.summary && !progress && (
        <>
          <h3 className="text-xl font-semibold">{t.guides.principles(guide.summary.principles.length)}</h3>
          <ul className="flex flex-col gap-2">
            {guide.summary.principles.map((p) => (
              <li key={p.id} className="rounded-xl border border-line bg-surface p-3">
                <p className="font-semibold text-heading">{p.title}</p>
                <p className="text-ink">{p.text}</p>
                {p.chapters.length > 0 && (
                  <p className="text-sm text-muted">
                    {t.books.chaptersShort} {p.chapters.join(', ')}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <Button variant="ghost" onClick={() => setConfirmRedo(true)} className="self-start">
            {t.guides.redo}
          </Button>
        </>
      )}
      <ConfirmDialog
        open={confirmRedo}
        title={t.guides.redoTitle}
        text={t.guides.redoText}
        confirmLabel={t.guides.redo}
        onCancel={() => setConfirmRedo(false)}
        onConfirm={() => {
          setConfirmRedo(false);
          void start(true);
        }}
      />
    </div>
  );
}
