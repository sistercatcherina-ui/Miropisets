import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Field, TextInput } from './Field';
import { t } from '../i18n';

interface Props {
  open: boolean;
  title: string;
  label: string;
  hint?: string;
  placeholder?: string;
  initial?: string;
  submitLabel: string;
  /** Можно ли сохранить пустое значение (например, стрелка без подписи). */
  allowEmpty?: boolean;
  /** Готовые варианты — нажатие сразу подставляет и сохраняет. */
  suggestions?: readonly string[];
  /** Дополнительная кнопка слева от «Сохранить» (например, «Без подписи»). */
  secondary?: { label: string; onClick: () => void };
  onSubmit: (value: string) => void | Promise<void>;
  onClose: () => void;
}

/** Окно с одним текстовым полем: название доски, подпись стрелки и т. п. */
export function NameDialog(p: Props) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (p.open) {
      setValue(p.initial ?? '');
      setError('');
    }
  }, [p.open, p.initial]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!p.allowEmpty && !value.trim()) return setError(t.projects.nameRequired);
    await p.onSubmit(value.trim());
  };

  return (
    <Modal open={p.open} title={p.title} onClose={p.onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label={p.label} hint={p.hint} error={error}>
          <TextInput
            autoFocus
            value={value}
            maxLength={120}
            placeholder={p.placeholder}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError('');
            }}
          />
        </Field>
        {p.suggestions && (
          <div className="flex flex-wrap gap-2">
            {p.suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void p.onSubmit(s)}
                className="min-h-11 rounded-full border border-line bg-surface-2 px-4 text-ink hover:border-primary"
              >
                {s}
              </button>
            ))}
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Button onClick={p.onClose}>{t.common.cancel}</Button>
          {p.secondary && <Button onClick={p.secondary.onClick}>{p.secondary.label}</Button>}
          <Button type="submit" variant="accent">
            {p.submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
