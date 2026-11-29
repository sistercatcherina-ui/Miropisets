import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { Button } from '../components/Button';
import { TextInput } from '../components/Field';
import { ArrowLeftIcon, PlusIcon } from '../components/Icons';
import { useToast } from '../components/Toast';
import { CardTypeBadge, CardTypeIcon, cardSnippet, cardTitle } from '../cards/cardStyle';
import { NewCardDialog } from '../cards/NewCardDialog';
import { cardMatches, createCard, useCards } from '../storage/cards';
import { useProject } from '../storage/projects';
import { CARD_TYPES, type CardType } from '../storage/types';
import { t } from '../i18n';

/** Список карточек проекта с фильтром по типу и поиском. */
export function CardsPage() {
  const { id } = useParams();
  const project = useProject(id);
  const cards = useCards(id);
  const navigate = useNavigate();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const type = (CARD_TYPES as string[]).includes(params.get('type') ?? '') ? (params.get('type') as CardType) : null;
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);

  const list = useMemo(
    () => (cards ?? []).filter((c) => (!type || c.type === type) && cardMatches(c, q)),
    [cards, type, q],
  );
  const counts = useMemo(() => {
    const m: Partial<Record<CardType, number>> = {};
    for (const c of cards ?? []) m[c.type] = (m[c.type] ?? 0) + 1;
    return m;
  }, [cards]);

  const setType = (k: CardType | null) => setParams(k ? { type: k } : {}, { replace: true });

  return (
    <>
      <AppHeader>
        <Link to={`/project/${id}`} className="inline-flex min-h-12 min-w-0 items-center gap-2 rounded-full px-3 text-ink hover:bg-surface-2">
          <ArrowLeftIcon className="shrink-0" />
          <span className="truncate">{project?.name || t.cards.toProject}</span>
        </Link>
      </AppHeader>
      <main className="mx-auto flex max-w-6xl flex-col gap-5 px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold">{t.cards.title}</h1>
          <Button variant="accent" icon={<PlusIcon />} onClick={() => setCreating(true)}>
            {t.cards.newCard}
          </Button>
        </div>

        <TextInput
          type="search"
          aria-label={t.cards.search}
          placeholder={t.cards.searchPlaceholder}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />

        <div role="radiogroup" aria-label={t.cards.title} className="flex flex-wrap gap-2">
          <FilterChip on={!type} onClick={() => setType(null)}>
            {t.cards.allTypes} · {cards?.length ?? 0}
          </FilterChip>
          {CARD_TYPES.map((k) => (
            <FilterChip key={k} on={type === k} onClick={() => setType(k)}>
              <CardTypeIcon type={k} width={18} height={18} />
              {t.cards.types[k].plural} · {counts[k] ?? 0}
            </FilterChip>
          ))}
        </div>

        {cards && cards.length === 0 ? (
          <p className="rounded-2xl border-2 border-dashed border-line p-6 text-lg text-muted">{t.cards.empty}</p>
        ) : list.length === 0 && cards ? (
          <p className="p-2 text-muted">{t.cards.nothingFound}</p>
        ) : (
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((c) => (
              <li key={c.id}>
                <Link
                  to={`/project/${id}/card/${c.id}`}
                  className="flex h-full flex-col gap-2 rounded-2xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-primary"
                >
                  <CardTypeBadge type={c.type} />
                  <span className="font-serif text-xl font-semibold break-words text-heading">{cardTitle(c)}</span>
                  {cardSnippet(c) && <span className="line-clamp-2 text-muted">{cardSnippet(c)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </main>
      <NewCardDialog
        open={creating}
        initialType={type ?? undefined}
        onClose={() => setCreating(false)}
        onCreate={async (k, title) => {
          const c = await createCard(id!, k, title);
          setCreating(false);
          toast(t.cards.created);
          navigate(`/project/${id}/card/${c.id}`);
        }}
      />
    </>
  );
}

function FilterChip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 transition-colors ${
        on ? 'border-primary bg-primary text-white' : 'border-line bg-surface text-ink hover:bg-surface-2'
      }`}
    >
      {children}
    </button>
  );
}
