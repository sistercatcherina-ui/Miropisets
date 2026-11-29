import { Link, useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { BoardIcon, PlusIcon } from '../components/Icons';
import { Menu } from '../components/Menu';
import { useBoardNoteCounts, useBoards } from '../storage/boards';
import { t } from '../i18n';
import { useBoardActions } from './useBoardActions';

/** Блок «Доски» на странице проекта. */
export function BoardsSection({ projectId }: { projectId: string }) {
  const boards = useBoards(projectId);
  const counts = useBoardNoteCounts(projectId);
  const navigate = useNavigate();
  const { menuItems, dialogs, askCreate, create } = useBoardActions(projectId, {
    onCreated: (b) => navigate(`/project/${projectId}/board/${b.id}`),
  });

  if (!boards) return null;

  return (
    <section aria-labelledby="boards-title" className="px-2">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="boards-title" className="text-2xl font-semibold">
            {t.boards.title}
          </h2>
          <p className="text-muted">{t.boards.explain}</p>
        </div>
        {boards.length > 0 && (
          <Button variant="primary" icon={<PlusIcon />} onClick={askCreate}>
            {t.boards.newBoard}
          </Button>
        )}
      </div>

      {boards.length === 0 ? (
        <div className="mt-3 rounded-2xl border-2 border-dashed border-line p-5">
          <p className="text-ink">{t.boards.empty}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {t.boards.suggestions.map((s) => (
              <Button key={s} variant="secondary" icon={<PlusIcon />} onClick={() => void create(s)}>
                {s}
              </Button>
            ))}
            <Button variant="ghost" onClick={askCreate}>
              {t.boards.newBoard}…
            </Button>
          </div>
        </div>
      ) : (
        <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {boards.map((b) => (
            <li key={b.id}>
              <article className="relative flex min-h-24 items-start gap-3 rounded-2xl border border-line bg-surface p-4 shadow-card transition-colors hover:border-primary">
                <BoardIcon className="mt-1 shrink-0 text-primary dark:text-[#8fb0e3]" />
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-semibold break-words">
                    <Link
                      to={`/project/${projectId}/board/${b.id}`}
                      className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-4 focus-visible:after:ring-accent/50"
                    >
                      {b.name}
                    </Link>
                  </h3>
                  <p className="text-sm text-muted">{t.boards.notesCount(counts?.[b.id] ?? 0)}</p>
                </div>
                <div className="relative z-10 -mr-2 -mt-2">
                  <Menu label={t.boards.actions} items={menuItems(b)} />
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
      {dialogs}
    </section>
  );
}
