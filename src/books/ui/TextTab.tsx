import { useEffect, useRef } from 'react';
import { Button } from '../../components/Button';
import { ArrowLeftIcon } from '../../components/Icons';
import { useBookChunks } from '../../storage/books';
import type { Book } from '../../storage/types';
import { t } from '../../i18n';

interface Props {
  book: Book;
  /** Открытая глава (с 1) или null — список глав. */
  chapter: number | null;
  /** Фрагмент, который надо показать и подсветить (переход из ответа на вопрос). */
  highlight: string | null;
  onOpenChapter: (n: number | null) => void;
}

/** Вкладка «Текст»: список глав и чтение главы. */
export function TextTab({ book, chapter, highlight, onOpenChapter }: Props) {
  const chunks = useBookChunks(book.id);
  const target = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (highlight) target.current?.scrollIntoView({ block: 'center' });
  }, [highlight, chunks, chapter]);

  if (chapter === null) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-muted">{t.books.textHint}</p>
        <ol className="flex flex-col gap-2">
          {book.chapters.map((c, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onOpenChapter(i + 1)}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-line bg-surface px-4 text-left hover:border-primary"
              >
                <span className="text-ink">
                  <span className="text-muted">{i + 1}.</span> {c.title}
                </span>
                <span className="shrink-0 text-sm text-muted">{Math.max(1, Math.round(c.chars / 1000))} тыс.</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    );
  }

  const list = (chunks ?? []).filter((c) => c.chapter === chapter);
  return (
    <div className="flex flex-col gap-4">
      <Button icon={<ArrowLeftIcon />} onClick={() => onOpenChapter(null)} className="self-start">
        {t.books.back}
      </Button>
      <h3 className="text-2xl font-semibold">{t.books.chapter(chapter, book.chapters[chapter - 1]?.title ?? '')}</h3>
      <div className="flex flex-col gap-3 font-serif text-[19px] leading-relaxed text-ink">
        {list.map((c) => (
          <div
            key={c.id}
            ref={c.id === highlight ? target : undefined}
            className={c.id === highlight ? '-mx-3 rounded-xl bg-accent-soft px-3 py-2 ring-2 ring-accent/40' : ''}
          >
            {c.text.split('\n').map((p, i) => (
              <p key={i} className="mb-2 indent-6">
                {p}
              </p>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
