import { useEffect, useState, type FormEvent } from 'react';
import { Modal } from '../components/Modal';
import { Button } from '../components/Button';
import { Field, TextInput } from '../components/Field';
import { CARD_TYPES, type CardType } from '../storage/types';
import { CardTypeIcon, typeColor } from './cardStyle';
import { t } from '../i18n';

interface Props {
  open: boolean;
  initialType?: CardType;
  onCreate: (type: CardType, title: string) => void | Promise<void>;
  onClose: () => void;
}

/** Создание карточки: выбрать тип крупной плиткой и ввести имя. */
export function NewCardDialog({ open, initialType, onCreate, onClose }: Props) {
  const [type, setType] = useState<CardType>('character');
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setType(initialType ?? 'character');
      setTitle('');
      setError('');
    }
  }, [open, initialType]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError(t.cards.titleRequired);
    await onCreate(type, title.trim());
  };

  const tt = t.cards.types[type];
  return (
    <Modal open={open} title={t.cards.newCard} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="font-medium text-heading">{t.cards.chooseType}</span>
          <div role="radiogroup" aria-label={t.cards.chooseType} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {CARD_TYPES.map((k) => {
              const c = typeColor(k);
              const on = k === type;
              return (
                <button
                  key={k}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setType(k)}
                  className={`flex min-h-20 flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition-colors ${
                    on ? 'border-accent' : 'border-transparent'
                  }`}
                  style={{ background: c.bg, color: '#13284a' }}
                >
                  <span className="flex items-center gap-2 font-semibold">
                    <CardTypeIcon type={k} width={20} height={20} />
                    {t.cards.types[k].name}
                  </span>
                  <span className="text-sm leading-snug opacity-80">{t.cards.types[k].about}</span>
                </button>
              );
            })}
          </div>
        </div>
        <Field label={tt.title} error={error}>
          <TextInput
            value={title}
            maxLength={120}
            placeholder={tt.titlePlaceholder}
            onChange={(e) => {
              setTitle(e.target.value);
              if (error) setError('');
            }}
          />
        </Field>
        <div className="flex flex-wrap justify-end gap-3">
          <Button onClick={onClose}>{t.common.cancel}</Button>
          <Button type="submit" variant="accent">
            {t.common.create}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
