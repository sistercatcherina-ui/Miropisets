import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ArrowLeftIcon, PencilIcon, TrashIcon } from '../components/Icons';
import { Menu } from '../components/Menu';
import { NameDialog } from '../components/NameDialog';
import { useToast } from '../components/Toast';
import { AnalysisTab } from '../books/ui/AnalysisTab';
import { AnalyticsTab } from '../books/ui/AnalyticsTab';
import { QaTab } from '../books/ui/QaTab';
import { TextTab } from '../books/ui/TextTab';
import { deleteBook, getBookChunk, loadBookChunks, updateBook, useBook, useBookChunks } from '../storage/books';
import { useProject } from '../storage/projects';
import { t } from '../i18n';

type Tab = 'analysis' | 'questions' | 'analytics' | 'text';
const TABS: Tab[] = ['analysis', 'questions', 'analytics', 'text'];

/** Страница книги: разбор, вопросы, аналитика, текст. */
export function BookPage() {
  const { id, bookId } = useParams();
  const book = useBook(bookId);
  const project = useProject(id);
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const tab = (TABS as string[]).includes(params.get('tab') ?? '') ? (params.get('tab') as Tab) : 'analysis';
  const chapter = params.get('chapter') ? Number(params.get('chapter')) : null;
  const highlight = params.get('chunk');
  const chunks = useBookChunks(tab === 'text' ? bookId : undefined);
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const go = (next: Record<string, string>) => setParams(next, { replace: false });

  return (
    <>
      <AppHeader>
        <Link
          to={`/project/${id}`}
          className="inline-flex min-h-12 min-w-0 items-center gap-2 rounded-full px-3 text-ink hover:bg-surface-2"
        >
          <ArrowLeftIcon className="shrink-0" />
          <span className="truncate">{project?.name || t.books.toProject}</span>
        </Link>
      </AppHeader>
      <main className="mx-auto flex max-w-4xl flex-col gap-5 px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
        {book === null ? (
          <p className="text-lg text-muted">{t.books.notFound}</p>
        ) : (
          book && (
            <>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h1 className="text-3xl font-semibold break-words">{book.title}</h1>
                  <p className="text-muted">
                    {book.author && `${book.author} · `}
                    {t.books.chapters(book.chapters.length)} · {t.books.chars(book.chars)}
                  </p>
                </div>
                <Menu
                  label={t.books.actions}
                  items={[
                    { label: t.common.rename, icon: <PencilIcon />, onSelect: () => setRenaming(true) },
                    { label: t.common.delete, icon: <TrashIcon />, danger: true, onSelect: () => setDeleting(true) },
                  ]}
                />
              </div>

              <div role="tablist" aria-label={book.title} className="flex flex-wrap gap-2">
                {TABS.map((k) => (
                  <button
                    key={k}
                    type="button"
                    role="tab"
                    aria-selected={tab === k}
                    onClick={() => go({ tab: k })}
                    className={`min-h-11 rounded-full border px-4 transition-colors ${
                      tab === k ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink hover:bg-surface-2'
                    }`}
                  >
                    {t.books.tabs[k]}
                  </button>
                ))}
              </div>

              <div role="tabpanel">
                {tab === 'analysis' && <AnalysisTab book={book} />}
                {tab === 'questions' && (
                  <QaTab
                    source={{
                      title: book.title,
                      chapters: book.chapters,
                      loadChunks: () => loadBookChunks(book.id),
                      entities: book.analysis?.entities ?? [],
                      summary: (book.analysis?.entities ?? [])
                        .filter((e) => e.type !== 'fact')
                        .slice(0, 60)
                        .map((e) => `${t.books.entityTypes[e.type]}: ${e.name}${e.aliases.length ? ` (${e.aliases.join(', ')})` : ''} — ${e.description.slice(0, 140)}; гл. ${e.chapters.join(', ')}`)
                        .join('\n'),
                    }}
                    onOpenChunk={async (chunkId) => {
                      const c = await getBookChunk(chunkId);
                      if (c) go({ tab: 'text', chapter: String(c.chapter), chunk: chunkId });
                    }}
                  />
                )}
                {tab === 'analytics' && <AnalyticsTab book={book} />}
                {tab === 'text' && (
                  <TextTab
                    book={book}
                    chunks={chunks}
                    chapter={chapter}
                    highlight={highlight}
                    onOpenChapter={(n) => go(n ? { tab: 'text', chapter: String(n) } : { tab: 'text' })}
                  />
                )}
              </div>

              <NameDialog
                open={renaming}
                title={t.common.rename}
                label={t.books.bookTitle}
                initial={book.title}
                submitLabel={t.common.save}
                onClose={() => setRenaming(false)}
                onSubmit={async (title) => {
                  await updateBook(book.id, { title });
                  setRenaming(false);
                }}
              />
              <ConfirmDialog
                open={deleting}
                title={t.books.deleteTitle}
                text={t.books.deleteText(book.title)}
                confirmLabel={t.books.deleteConfirm}
                onCancel={() => setDeleting(false)}
                onConfirm={async () => {
                  setDeleting(false);
                  await deleteBook(book.id);
                  toast(t.books.deleted);
                  navigate(`/project/${id}`, { replace: true });
                }}
              />
            </>
          )
        )}
      </main>
    </>
  );
}
