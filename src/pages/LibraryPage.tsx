import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { ArrowLeftIcon, PlusIcon } from '../components/Icons';
import { useToast } from '../components/Toast';
import { UploadBookDialog } from '../books/ui/UploadBookDialog';
import { saveParsedGuide, updateGuide, useGuides } from '../storage/guides';
import { t } from '../i18n';

/** «Учебники по мастерству» — общие для всех проектов. */
export function LibraryPage() {
  const guides = useGuides();
  const navigate = useNavigate();
  const toast = useToast();
  const [uploading, setUploading] = useState(false);

  return (
    <>
      <AppHeader>
        <button
          type="button"
          onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
          className="inline-flex min-h-12 items-center gap-2 rounded-full px-3 text-ink hover:bg-surface-2"
        >
          <ArrowLeftIcon />
          <span>{t.common.goBack}</span>
        </button>
      </AppHeader>
      <main className="mx-auto flex max-w-3xl flex-col gap-5 px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold">{t.guides.title}</h1>
          <Button variant="accent" icon={<PlusIcon />} onClick={() => setUploading(true)}>
            {t.guides.upload}
          </Button>
        </div>
        <p className="text-ink">{t.guides.explain}</p>

        {guides && guides.length === 0 && (
          <p className="rounded-2xl border-2 border-dashed border-line p-6 text-muted">{t.guides.empty}</p>
        )}
        <ul className="flex flex-col gap-3">
          {guides?.map((g) => (
            <li key={g.id} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card sm:flex-row sm:items-center">
              <Link to={`/library/${g.id}`} className="min-w-0 flex-1 rounded-xl hover:text-primary">
                <span className="block font-serif text-lg font-semibold break-words text-heading">{g.title}</span>
                <span className="block text-sm text-muted">
                  {g.author && `${g.author} · `}
                  {t.books.chapters(g.chapters.length)} · {g.summary ? t.guides.summaryReady : t.guides.noSummary}
                  {!g.enabled && ` · ${t.guides.off}`}
                </span>
              </Link>
              <label className="flex min-h-12 shrink-0 cursor-pointer items-center gap-2 rounded-xl px-2 text-ink">
                <input
                  type="checkbox"
                  checked={g.enabled}
                  onChange={(e) => void updateGuide(g.id, { enabled: e.target.checked })}
                  className="size-6 accent-[var(--accent)]"
                />
                {t.guides.enabled}
              </label>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted">{t.guides.deviceNote}</p>
      </main>
      <UploadBookDialog
        open={uploading}
        title={t.guides.uploadTitle}
        onClose={() => setUploading(false)}
        onSave={async (parsed) => {
          const g = await saveParsedGuide(parsed);
          setUploading(false);
          toast(t.guides.saved);
          navigate(`/library/${g.id}`);
        }}
      />
    </>
  );
}
