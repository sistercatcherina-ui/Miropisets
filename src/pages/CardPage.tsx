import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { ArrowLeftIcon } from '../components/Icons';
import { CardEditor } from '../cards/CardEditor';
import { useCard, useCards } from '../storage/cards';
import { t } from '../i18n';
import { useState } from 'react';
import { ChatButton, ChatPanel } from '../ai/ui/ChatPanel';

/** Карточка на отдельной странице. */
export function CardPage() {
  const { id, cardId } = useParams();
  const card = useCard(cardId);
  const cards = useCards(id);
  const navigate = useNavigate();
  const [chat, setChat] = useState(false);

  return (
    <>
      <AppHeader actions={id ? <ChatButton onClick={() => setChat(true)} /> : undefined}>
        <Link
          to={`/project/${id}/cards`}
          className="inline-flex min-h-12 items-center gap-2 rounded-full px-3 text-ink hover:bg-surface-2"
        >
          <ArrowLeftIcon />
          <span>{t.cards.toList}</span>
        </Link>
      </AppHeader>
      <main className="mx-auto max-w-3xl px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
        {card === null ? (
          <p className="text-lg text-muted">{t.cards.notFound}</p>
        ) : (
          card &&
          cards && (
            <CardEditor
              key={card.id}
              card={card}
              allCards={cards}
              onOpenCard={(cid) => navigate(`/project/${id}/card/${cid}`)}
              onDeleted={() => navigate(`/project/${id}/cards`, { replace: true })}
            />
          )
        )}
      </main>
      {id && <ChatPanel open={chat} projectId={id} onClose={() => setChat(false)} />}
    </>
  );
}
