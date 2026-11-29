import { useEffect, useMemo, useState } from 'react';
import { Modal } from '../components/Modal';
import { Button } from '../components/Button';
import { TextInput } from '../components/Field';
import { PlusIcon } from '../components/Icons';
import { cardMatches } from '../storage/cards';
import type { Card } from '../storage/types';
import { CardTypeBadge, cardTitle } from './cardStyle';
import { t } from '../i18n';

interface Props {
  open: boolean;
  title: string;
  cards: Card[];
  /** Карточки, которые нельзя выбрать, и пояснение рядом с ними. */
  disabledIds?: Set<string>;
  disabledNote?: string;
  onPick: (card: Card) => void;
  onCreateNew?: () => void;
  onClose: () => void;
}

/** Окно выбора карточки с поиском. */
export function CardPicker({ open, title, cards, disabledIds, disabledNote, onPick, onCreateNew, onClose }: Props) {
  const [q, setQ] = useState('');
  useEffect(() => {
    if (open) setQ('');
  }, [open]);
  const list = useMemo(() => cards.filter((c) => cardMatches(c, q)), [cards, q]);

  return (
    <Modal open={open} title={title} onClose={onClose}>
      {onCreateNew && (
        <Button variant="primary" icon={<PlusIcon />} onClick={onCreateNew} className="self-start">
          {t.cards.createNew}
        </Button>
      )}
      {cards.length > 0 ? (
        <>
          <TextInput
            type="search"
            aria-label={t.cards.search}
            placeholder={t.cards.searchPlaceholder}
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          <ul className="-mx-2 flex max-h-[50dvh] flex-col overflow-y-auto">
            {list.map((c) => {
              const disabled = disabledIds?.has(c.id);
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => onPick(c)}
                    className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left hover:bg-surface-2 disabled:cursor-default disabled:opacity-50 disabled:hover:bg-transparent"
                  >
                    <CardTypeBadge type={c.type} short />
                    <span className="min-w-0 flex-1 truncate font-medium text-ink">{cardTitle(c)}</span>
                    <span className="shrink-0 text-sm text-muted">
                      {disabled ? disabledNote : t.cards.types[c.type].name}
                    </span>
                  </button>
                </li>
              );
            })}
            {list.length === 0 && <li className="px-2 py-4 text-muted">{t.cards.nothingFound}</li>}
          </ul>
        </>
      ) : (
        <p className="text-muted">{t.cards.noCardsToLink}</p>
      )}
    </Modal>
  );
}
