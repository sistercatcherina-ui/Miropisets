import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { PlusIcon } from '../components/Icons';
import { useToast } from '../components/Toast';
import { UploadBookDialog } from '../books/ui/UploadBookDialog';
import { saveParsedBook, useBooks } from '../storage/books';
import { t } from '../i18n';

const BookIcon = () => (
  <svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-1 shrink-0 text-primary dark:text-[#8fb0e3]">
    <path d="M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zm0 0a2 2 0 0 0 2 2h13" />
    <path d="M9 7h6" />
  </svg>
);

/** Блок «Книги» на странице проекта. */
export function BooksSection({ projectId }: { projectId: string }) {
  const books = useBooks(projectId);
  const navigate = useNavigate();
  const toast = useToast();
  const [uploading, setUploading] = useState(false);
  if (!books) return null;

  return (
    <section aria-labelledby="books-title" className="px-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="books-title" className="text-2xl font-semibold">
            {t.books.title}
          </h2>
          <p className="text-muted">{t.books.explain}</p>
        </div>
        <Button variant="primary" icon={<PlusIcon />} onClick={() => setUploading(true)}>
          {t.books.upload}
        </Button>
      </div>
      {books.length > 0 && (
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {books.map((b) => (
            <li key={b.id}>
              <Link
                to={`/project/${projectId}/book/${b.id}`}
                className="flex min-h-24 items-start gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-primary"
              >
                <BookIcon />
                <span className="min-w-0 flex-1">
                  <span className="block font-serif text-lg font-semibold break-words text-heading">{b.title}</span>
                  {b.author && <span className="block text-muted">{b.author}</span>}
                  <span className="block text-sm text-muted">
                    {t.books.chapters(b.chapters.length)} · {t.books.chars(b.chars)} ·{' '}
                    {b.analysis ? t.books.analyzed : b.progress ? t.books.inProgress : t.books.notAnalyzed}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <UploadBookDialog
        open={uploading}
        onClose={() => setUploading(false)}
        onSave={async (parsed) => {
          const book = await saveParsedBook(projectId, parsed);
          setUploading(false);
          toast(t.books.saved);
          navigate(`/project/${projectId}/book/${book.id}`);
        }}
      />
    </section>
  );
}
