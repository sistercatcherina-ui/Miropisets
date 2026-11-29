import { useState } from 'react';
import { Button } from '../../components/Button';
import { SparkleIcon } from '../../components/Icons';
import { AiErrorView, AiLoading } from '../../ai/ui/AiStatus';
import { useAiRun } from '../../ai/ui/useAiRun';
import type { BookAnswer } from '../../ai/books';
import type { BookEntity, TextChunk } from '../../storage/types';
import { searchChunks } from '../mentions';
import { t } from '../../i18n';

interface QA {
  question: string;
  answer: BookAnswer;
}

/** Откуда берём текст: книга проекта или учебник. */
export interface QaSource {
  title: string;
  chapters: { title: string }[];
  loadChunks: () => Promise<TextChunk[]>;
  entities?: BookEntity[];
  /** Короткая сводка (разбор книги или конспект учебника) — помогает ИИ понять общий контекст. */
  summary?: string;
  examples?: readonly string[];
  placeholder?: string;
}

/** Вкладка «Вопросы»: поиск подходящих мест в тексте → ответ ИИ со ссылками на главы. */
export function QaTab({ source, onOpenChunk }: { source: QaSource; onOpenChunk: (chunkId: string) => void }) {
  const book = source;
  const [q, setQ] = useState('');
  const [history, setHistory] = useState<QA[]>([]);
  const { state, run, cancel } = useAiRun<QA>();

  const ask = (question: string) => {
    const text = question.trim();
    if (!text) return;
    void run(async (signal) => {
      const chunks = await source.loadChunks();
      const found = searchChunks(text, chunks, source.entities ?? []);
      const summary = source.summary ?? '';
      const { askBook } = await import('../../ai/books');
      const answer = await askBook(book.title, book.chapters.map((c) => c.title), text, found, summary, signal);
      return { question: text, answer };
    });
  };

  // Готовый ответ — в историю (сверху самый новый).
  if (state.status === 'done' && history[0] !== state.result) {
    setHistory([state.result, ...history]);
    setQ('');
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-ink">{t.books.askExplain}</p>
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
      >
        <input
          aria-label={source.placeholder ?? t.books.askPlaceholder}
          value={q}
          placeholder={source.placeholder ?? t.books.askPlaceholder}
          onChange={(e) => setQ(e.target.value)}
          className="min-h-12 flex-1 rounded-xl border border-line bg-surface px-4 text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none"
        />
        <Button type="submit" variant="accent" icon={<SparkleIcon />} disabled={!q.trim() || state.status === 'loading'}>
          {t.books.ask}
        </Button>
      </form>
      {history.length === 0 && state.status !== 'loading' && (
        <div className="flex flex-wrap gap-2">
          {(source.examples ?? t.books.askExamples).map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => ask(ex)}
              className="min-h-11 rounded-full border border-line bg-surface-2 px-3 text-ink hover:border-accent"
            >
              {ex}
            </button>
          ))}
        </div>
      )}
      {state.status === 'loading' && <AiLoading onCancel={cancel} />}
      {state.status === 'error' && <AiErrorView code={state.error} onRetry={() => ask(q)} />}
      {history.map((item, i) => (
        <article key={i} className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
          <p className="font-semibold text-heading">{item.question}</p>
          <p className="whitespace-pre-wrap text-ink">{item.answer.answer}</p>
          {item.answer.citations.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium text-muted">{t.books.sources}</p>
              {item.answer.citations.map((c, j) => (
                <button
                  key={j}
                  type="button"
                  onClick={() => onOpenChunk(c.chunk.id)}
                  className="flex flex-col items-start gap-1 rounded-xl border border-line bg-surface-2 px-3 py-2 text-left hover:border-primary"
                >
                  <span className="text-sm font-medium text-heading">
                    {t.books.chapter(c.chunk.chapter, book.chapters[c.chunk.chapter - 1]?.title ?? '')}
                  </span>
                  {c.quote && <span className="text-ink italic">«{c.quote}»</span>}
                  <span className="text-sm text-accent-text">{t.books.openInText} →</span>
                </button>
              ))}
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
