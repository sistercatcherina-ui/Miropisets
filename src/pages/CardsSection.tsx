import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { PlusIcon } from '../components/Icons';
import { useToast } from '../components/Toast';
import { CardTypeIcon, typeColor } from '../cards/cardStyle';
import { NewCardDialog } from '../cards/NewCardDialog';
import { createCard, useCards } from '../storage/cards';
import { CARD_TYPES, type CardType } from '../storage/types';
import { t } from '../i18n';

/** Блок «Карточки» на странице проекта: сколько каких карточек и быстрый переход. */
export function CardsSection({ projectId }: { projectId: string }) {
  const cards = useCards(projectId);
  const navigate = useNavigate();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const counts = useMemo(() => {
    const m: Partial<Record<CardType, number>> = {};
    for (const c of cards ?? []) m[c.type] = (m[c.type] ?? 0) + 1;
    return m;
  }, [cards]);

  if (!cards) return null;
  return (
    <section aria-labelledby="cards-title" className="px-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="cards-title" className="text-2xl font-semibold">
            {t.cards.title}
          </h2>
          <p className="text-muted">{t.cards.explain}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {cards.length > 0 && (
            <Link
              to={`/project/${projectId}/cards`}
              className="inline-flex min-h-12 items-center rounded-xl border border-line bg-surface px-5 font-medium text-ink hover:bg-surface-2"
            >
              {t.cards.all} · {cards.length}
            </Link>
          )}
          <Button variant="primary" icon={<PlusIcon />} onClick={() => setCreating(true)}>
            {t.cards.newCard}
          </Button>
        </div>
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {CARD_TYPES.map((k) => {
          const c = typeColor(k);
          return (
            <li key={k}>
              <Link
                to={`/project/${projectId}/cards?type=${k}`}
                className="flex min-h-14 items-center gap-2 rounded-xl border px-3 transition-shadow hover:shadow-card"
                style={{ background: c.bg, borderColor: c.border, color: '#13284a' }}
              >
                <CardTypeIcon type={k} />
                <span className="min-w-0 flex-1 truncate font-medium">{t.cards.types[k].plural}</span>
                <span className="text-lg font-semibold">{counts[k] ?? 0}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <NewCardDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreate={async (k, title) => {
          const card = await createCard(projectId, k, title);
          setCreating(false);
          toast(t.cards.created);
          navigate(`/project/${projectId}/card/${card.id}`);
        }}
      />
    </section>
  );
}
