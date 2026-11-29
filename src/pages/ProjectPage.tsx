import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { ArrowLeftIcon, CheckIcon } from '../components/Icons';
import { KindPicker } from '../components/KindPicker';
import { Menu } from '../components/Menu';
import { TextArea, TitleInput } from '../components/Field';
import { updateProject, useProject } from '../storage/projects';
import type { Project } from '../storage/types';
import { useAutosave, type SaveStatus } from '../storage/useAutosave';
import { formatDate, t } from '../i18n';
import { useProjectActions } from './useProjectActions';
import { BoardsSection } from './BoardsSection';
import { CardsSection } from './CardsSection';
import { AiSection } from './AiSection';
import { SettingsLink } from '../components/SettingsLink';
import { ChatButton, ChatPanel } from '../ai/ui/ChatPanel';

type Draft = Pick<Project, 'id' | 'name' | 'kind' | 'description'>;

export function ProjectPage() {
  const { id } = useParams();
  const project = useProject(id);
  const navigate = useNavigate();
  const { menuItems, dialogs } = useProjectActions(() => navigate('/'));

  const [chat, setChat] = useState(false);
  const [stored, setDraft] = useState<Draft | null>(null);
  const draft = stored?.id === id ? stored : null;
  const { schedule, flush, status } = useAutosave<Draft>(({ id: pid, ...patch }) => updateProject(pid, patch));

  // Черновик берём из базы один раз при открытии проекта, дальше его меняет пользователь.
  useEffect(() => {
    if (project && project.id === id && !draft) {
      setDraft({ id: project.id, name: project.name, kind: project.kind, description: project.description });
    }
  }, [project, id, draft]);

  const change = (patch: Partial<Draft>) => {
    if (!draft) return;
    const next = { ...draft, ...patch };
    setDraft(next);
    schedule(next);
  };

  const back = (
    <Link
      to="/"
      onClick={() => void flush()}
      className="inline-flex min-h-12 items-center gap-2 rounded-full pl-2 pr-4 text-ink hover:bg-surface-2"
    >
      <ArrowLeftIcon />
      <span>{t.common.back}</span>
    </Link>
  );

  if (project === null) {
    return (
      <>
        <AppHeader>{back}</AppHeader>
        <main className="mx-auto max-w-3xl px-4 py-10 text-lg text-muted">{t.project.notFound}</main>
      </>
    );
  }
  if (!project || !draft) return <AppHeader>{back}</AppHeader>;

  return (
    <>
      <AppHeader
        actions={
          <>
            <ChatButton onClick={() => setChat(true)} />
            <SettingsLink />
          </>
        }
      >
        {back}
      </AppHeader>
      <main className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="flex items-start gap-2">
          <TitleInput
            aria-label={t.projects.nameLabel}
            value={draft.name}
            maxLength={120}
            placeholder={t.projects.untitled}
            onChange={(e) => change({ name: e.target.value })}
            onBlur={() => void flush()}
            className="min-w-0 flex-1 text-3xl sm:text-4xl"
          />
          <Menu label={t.projects.actions} items={menuItems(project).filter((i) => i.label !== t.common.rename)} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-2">
          <KindPicker value={draft.kind} onChange={(kind) => change({ kind })} />
          <SaveBadge status={status} />
        </div>

        <label className="flex flex-col gap-1.5 px-2">
          <span className="font-medium text-heading">{t.project.descriptionLabel}</span>
          <TextArea
            value={draft.description}
            rows={4}
            placeholder={t.projects.descriptionPlaceholder}
            onChange={(e) => change({ description: e.target.value })}
            onBlur={() => void flush()}
          />
          <span className="text-sm text-muted">{t.projects.descriptionHint}</span>
        </label>

        <BoardsSection projectId={project.id} />

        <CardsSection projectId={project.id} />

        <AiSection projectId={project.id} onOpenChat={() => setChat(true)} />

        <section className="px-2">
          <h2 className="text-xl font-semibold">{t.project.comingSoon}</h2>
          <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {t.project.modules.map((m) => (
              <li key={m.title} className="rounded-2xl border border-dashed border-line bg-surface/60 p-4">
                <div className="font-semibold text-heading">{m.title}</div>
                <div className="text-muted">{m.text}</div>
              </li>
            ))}
          </ul>
        </section>

        <p className="px-2 text-sm text-muted">
          {t.project.created}: {formatDate(project.createdAt)} · {t.projects.updated}: {formatDate(project.updatedAt)}
        </p>
      </main>
      {dialogs}
      <ChatPanel open={chat} projectId={project.id} onClose={() => setChat(false)} />
    </>
  );
}

function SaveBadge({ status }: { status: SaveStatus }) {
  if (status === 'idle') return null;
  return (
    <span role="status" className="inline-flex items-center gap-1 text-sm text-muted">
      {status === 'saved' && <CheckIcon width={18} height={18} />}
      {status === 'saving' ? t.common.saving : t.common.saved}
    </span>
  );
}
