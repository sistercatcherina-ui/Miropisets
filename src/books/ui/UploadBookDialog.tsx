import { useEffect, useRef, useState } from 'react';
import { Modal } from '../../components/Modal';
import { Button } from '../../components/Button';
import { Field, TextArea, TextInput } from '../../components/Field';
import { UploadIcon } from '../../components/Icons';
import { parseBookFile, parseBookText, ParseError, type ParsedBook } from '../parse';
import { t } from '../../i18n';

interface Props {
  open: boolean;
  /** Заголовок окна (по умолчанию «Загрузить книгу»). */
  title?: string;
  onSave: (book: ParsedBook) => void | Promise<void>;
  onClose: () => void;
}

/** Загрузка книги: файл или вставленный текст → проверка глав → сохранение. */
export function UploadBookDialog({ open, title: dialogTitle, onSave, onClose }: Props) {
  const [mode, setMode] = useState<'file' | 'text'>('file');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [parsed, setParsed] = useState<ParsedBook | null>(null);
  const [title, setTitle] = useState('');
  const [pasted, setPasted] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setMode('file');
      setBusy(false);
      setError('');
      setParsed(null);
      setTitle('');
      setPasted('');
    }
  }, [open]);

  const onFile = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const book = await parseBookFile(file);
      setParsed(book);
      setTitle(book.title);
    } catch (e) {
      setError(t.books.errors[e instanceof ParseError ? e.code : 'broken']);
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const fromText = () => {
    try {
      const book = parseBookText(pasted, title);
      setParsed(book);
      setTitle(book.title);
    } catch {
      setError(t.books.errors.empty);
    }
  };

  return (
    <Modal open={open} title={dialogTitle ?? t.books.uploadTitle} onClose={onClose} wide>
      {!parsed ? (
        <>
          <div role="radiogroup" aria-label={t.books.uploadTitle} className="flex gap-2">
            {(['file', 'text'] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={mode === m}
                onClick={() => {
                  setMode(m);
                  setError('');
                }}
                className={`min-h-11 rounded-full border px-4 ${
                  mode === m ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink'
                }`}
              >
                {m === 'file' ? t.books.fromFile : t.books.fromText}
              </button>
            ))}
          </div>
          {mode === 'file' ? (
            <div className="flex flex-col gap-2">
              <Button variant="primary" icon={<UploadIcon />} disabled={busy} onClick={() => fileRef.current?.click()} className="self-start">
                {busy ? t.books.reading : t.books.chooseFile}
              </Button>
              <span className="text-sm text-muted">{t.books.fileHint}</span>
              <input
                ref={fileRef}
                type="file"
                accept=".txt,.md,.docx,.epub,.pdf,text/plain,application/pdf,application/epub+zip,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                data-testid="book-input"
                onChange={(e) => void onFile(e.target.files?.[0])}
              />
            </div>
          ) : (
            <>
              <Field label={t.books.bookTitle}>
                <TextInput value={title} onChange={(e) => setTitle(e.target.value)} />
              </Field>
              <Field label={t.books.pasteLabel}>
                <TextArea rows={8} value={pasted} placeholder={t.books.pastePlaceholder} onChange={(e) => setPasted(e.target.value)} />
              </Field>
              <Button variant="primary" disabled={!pasted.trim()} onClick={fromText} className="self-start">
                {t.books.save}
              </Button>
            </>
          )}
          {error && (
            <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-ink">
              {error}
            </p>
          )}
        </>
      ) : (
        <>
          <Field label={t.books.bookTitle}>
            <TextInput value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <p className="rounded-xl bg-primary-soft px-4 py-3 text-ink">
            {t.books.found(parsed.chapters.length, parsed.chapters.reduce((n, c) => n + c.text.length, 0))}
          </p>
          <details className="rounded-xl border border-line px-4 py-2">
            <summary className="min-h-10 cursor-pointer py-2 font-medium text-heading">{t.books.chapterList}</summary>
            <ol className="max-h-60 list-decimal overflow-y-auto pb-2 pl-6 text-ink">
              {parsed.chapters.map((c, i) => (
                <li key={i}>{c.title}</li>
              ))}
            </ol>
          </details>
          <div className="flex flex-wrap justify-end gap-3">
            <Button onClick={() => setParsed(null)}>{t.common.cancel}</Button>
            <Button
              variant="accent"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await onSave({ ...parsed, title: title.trim() || parsed.title });
                setBusy(false);
              }}
            >
              {t.books.save}
            </Button>
          </div>
        </>
      )}
    </Modal>
  );
}
