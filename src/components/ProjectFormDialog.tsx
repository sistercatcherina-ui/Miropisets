import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from './Modal';
import { Button } from './Button';
import { Field, TextArea, TextInput } from './Field';
import { KindPicker } from './KindPicker';
import type { ProjectKind } from '../storage/types';
import { t } from '../i18n';

export interface ProjectFormValues {
  name: string;
  kind: ProjectKind;
  description: string;
}

interface Props {
  open: boolean;
  title: string;
  submitLabel: string;
  initial?: Partial<ProjectFormValues>;
  /** Только название (для «Переименовать»). */
  nameOnly?: boolean;
  onSubmit: (v: ProjectFormValues) => void | Promise<void>;
  onClose: () => void;
}

export function ProjectFormDialog({ open, title, submitLabel, initial, nameOnly, onSubmit, onClose }: Props) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<ProjectKind>('book');
  const [description, setDescription] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName(initial?.name ?? '');
      setKind(initial?.kind ?? 'book');
      setDescription(initial?.description ?? '');
      setError('');
    }
  }, [open]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(t.projects.nameRequired);
      return;
    }
    await onSubmit({ name: name.trim(), kind, description: description.trim() });
  };

  return (
    <Modal open={open} title={title} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <Field label={t.projects.nameLabel} hint={t.projects.nameHint} error={error}>
          <TextInput
            autoFocus
            value={name}
            maxLength={120}
            placeholder={t.projects.namePlaceholder}
            onChange={(e) => {
              setName(e.target.value);
              if (error) setError('');
            }}
          />
        </Field>
        {!nameOnly && (
          <>
            <div className="flex flex-col gap-1.5">
              <span className="font-medium text-heading">{t.projects.kindLabel}</span>
              <KindPicker value={kind} onChange={setKind} />
            </div>
            <Field label={t.projects.descriptionLabel} hint={t.projects.descriptionHint}>
              <TextArea
                value={description}
                rows={3}
                placeholder={t.projects.descriptionPlaceholder}
                onChange={(e) => setDescription(e.target.value)}
              />
            </Field>
          </>
        )}
        <div className="flex flex-wrap justify-end gap-3">
          <Button onClick={onClose}>{t.common.cancel}</Button>
          <Button type="submit" variant="accent">
            {submitLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
