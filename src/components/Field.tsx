import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';

const inputCls =
  'w-full rounded-xl border border-line bg-surface px-4 py-3 text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30';

/** Поле формы с подписью и подсказкой «что сюда писать». */
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="font-medium text-heading">{label}</span>
      {children}
      {error ? (
        <span className="text-sm text-danger dark:text-[#f3a29a]">{error}</span>
      ) : (
        hint && <span className="text-sm text-muted">{hint}</span>
      )}
    </label>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`${inputCls} min-h-12 ${props.className ?? ''}`} />;
}

export function TextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={4} {...props} className={`${inputCls} resize-y ${props.className ?? ''}`} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`${inputCls} min-h-12 ${props.className ?? ''}`} />;
}

/** Многострочное поле, которое само растёт по мере ввода текста. */
export function AutoTextArea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const fit = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  };
  return (
    <textarea
      rows={2}
      {...props}
      ref={fit}
      onInput={(e) => fit(e.currentTarget)}
      className={`${inputCls} resize-none overflow-hidden ${props.className ?? ''}`}
    />
  );
}

/** Крупное поле заголовка: переносит длинное название на новую строку, Enter не добавляет строку. */
export function TitleInput({ className = '', ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const fit = (el: HTMLTextAreaElement | null) => {
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight}px`;
  };
  return (
    <textarea
      rows={1}
      {...props}
      ref={fit}
      onInput={(e) => fit(e.currentTarget)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          e.currentTarget.blur();
        }
        props.onKeyDown?.(e);
      }}
      className={`block w-full resize-none overflow-hidden rounded-xl border border-transparent bg-transparent px-2 py-1 font-serif font-semibold text-heading hover:border-line focus:border-accent focus:outline-none ${className}`}
    />
  );
}
