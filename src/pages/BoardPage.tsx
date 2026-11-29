import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { ArrowLeftIcon, BoardIcon, ChevronDownIcon, PlusIcon } from '../components/Icons';
import { Menu } from '../components/Menu';
import { BoardCanvas } from '../board/BoardCanvas';
import { loadBoardContent, useBoards, type BoardContent } from '../storage/boards';
import { useProject } from '../storage/projects';
import { t } from '../i18n';
import { useBoardActions } from './useBoardActions';
import { ChatButton, ChatPanel } from '../ai/ui/ChatPanel';

export function BoardPage() {
  const { id, boardId } = useParams();
  const project = useProject(id);
  const boards = useBoards(id);
  const navigate = useNavigate();
  const board = boards?.find((b) => b.id === boardId);
  const [chat, setChat] = useState(false);
  const [content, setContent] = useState<{ boardId: string; data: BoardContent } | null>(null);
  const { menuItems, dialogs, askCreate } = useBoardActions(id!, {
    onDeleted: () => navigate(`/project/${id}`),
    onCreated: (b) => navigate(`/project/${id}/board/${b.id}`),
  });

  // Содержимое доски загружаем один раз при открытии; дальше им управляет сама доска.
  useEffect(() => {
    let alive = true;
    if (boardId) loadBoardContent(boardId).then((data) => alive && setContent({ boardId, data }));
    return () => {
      alive = false;
    };
  }, [boardId]);

  // Доска на весь экран: страницу под ней не прокручиваем.
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  const back = (
    <Link
      to={`/project/${id}`}
      aria-label={t.boards.toProject}
      className="inline-flex min-h-12 shrink-0 items-center gap-2 rounded-full px-2 text-ink hover:bg-surface-2 sm:px-3"
    >
      <ArrowLeftIcon />
      <span className="hidden max-w-48 truncate md:inline">{project?.name || t.boards.toProject}</span>
    </Link>
  );

  const notFound = project === null || (boards && !board);

  return (
    <div className="flex h-dvh flex-col">
      <AppHeader actions={id ? <ChatButton onClick={() => setChat(true)} /> : undefined}>
        {back}
        {board && boards && (
          <>
            <Menu
              label={t.boards.switchBoard}
              align="left"
              trigger={
                <>
                  <BoardIcon className="hidden shrink-0 text-muted sm:block" />
                  <span className="truncate font-serif text-base font-semibold text-heading sm:text-lg">{board.name}</span>
                  <ChevronDownIcon className="shrink-0 text-muted" width={20} height={20} />
                </>
              }
              items={[
                ...boards.map((b) => ({
                  label: b.name,
                  current: b.id === board.id,
                  onSelect: () => navigate(`/project/${id}/board/${b.id}`),
                })),
                { label: t.boards.newBoard, icon: <PlusIcon />, onSelect: askCreate },
              ]}
            />
            <Menu label={t.boards.actions} items={menuItems(board)} />
          </>
        )}
      </AppHeader>
      <main className="relative min-h-0 flex-1">
        {notFound ? (
          <p className="p-6 text-lg text-muted">{t.boards.notFound}</p>
        ) : (
          board &&
          content?.boardId === board.id && <BoardCanvas key={board.id} board={board} initial={content.data} />
        )}
      </main>
      {dialogs}
      {id && <ChatPanel open={chat} projectId={id} onClose={() => setChat(false)} />}
    </div>
  );
}
