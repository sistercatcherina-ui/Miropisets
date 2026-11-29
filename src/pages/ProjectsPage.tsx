import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppHeader } from '../components/AppHeader';
import { SettingsLink } from '../components/SettingsLink';
import { Button } from '../components/Button';
import { LogoIcon, PlusIcon } from '../components/Icons';
import { Menu } from '../components/Menu';
import { ProjectFormDialog } from '../components/ProjectFormDialog';
import { useToast } from '../components/Toast';
import { createProject, useProjects } from '../storage/projects';
import { createDemoProject, demoWasCreated } from '../storage/demo';
import type { Project } from '../storage/types';
import { formatDate, t } from '../i18n';
import { BackupPanel } from './BackupPanel';
import { InstallHint } from './InstallHint';
import { useProjectActions } from './useProjectActions';

export function ProjectsPage() {
  const projects = useProjects();
  const navigate = useNavigate();
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const { menuItems, dialogs } = useProjectActions();

  // При самом первом запуске (проектов нет) сразу добавляем пример «Демо-мир».
  const demoStarted = useRef(false);
  useEffect(() => {
    if (projects && projects.length === 0 && !demoWasCreated() && !demoStarted.current) {
      demoStarted.current = true;
      void createDemoProject();
    }
  }, [projects]);

  const addDemo = async () => {
    const id = await createDemoProject();
    toast(t.demo.created);
    navigate(`/project/${id}`);
  };

  return (
    <>
      <AppHeader actions={<SettingsLink />}>
        <LogoIcon className="shrink-0" />
        <div className="min-w-0">
          <div className="font-serif text-xl font-semibold leading-tight text-heading">{t.appName}</div>
          <div className="hidden truncate text-sm text-muted sm:block">{t.appTagline}</div>
        </div>
      </AppHeader>

      <main className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-6 pb-[max(2rem,env(safe-area-inset-bottom))] sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-semibold">{t.projects.title}</h1>
          <Button variant="accent" icon={<PlusIcon />} onClick={() => setCreating(true)}>
            {t.projects.newProject}
          </Button>
        </div>

        {projects === undefined ? null : projects.length === 0 ? (
          <div className="rounded-2xl border-2 border-dashed border-line px-6 py-12 text-center">
            <p className="mx-auto max-w-md text-lg text-muted">{t.projects.empty}</p>
            <Button variant="accent" icon={<PlusIcon />} className="mt-5" onClick={() => setCreating(true)}>
              {t.projects.newProject}
            </Button>
          </div>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((p) => (
              <li key={p.id}>
                <ProjectCard project={p} menu={<Menu label={t.projects.actions} items={menuItems(p)} />} />
              </li>
            ))}
          </ul>
        )}

        {projects && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-dashed border-line px-5 py-4">
            <Button variant="ghost" onClick={addDemo} className="border border-line">
              {t.demo.offer}
            </Button>
            <span className="text-sm text-muted">{t.demo.offerHint}</span>
          </div>
        )}

        <BackupPanel hasProjects={!!projects?.length} />

        <InstallHint />
      </main>

      <ProjectFormDialog
        open={creating}
        title={t.projects.newProject}
        submitLabel={t.common.create}
        onClose={() => setCreating(false)}
        onSubmit={async (v) => {
          const p = await createProject(v);
          setCreating(false);
          toast(t.projects.created);
          navigate(`/project/${p.id}`);
        }}
      />
      {dialogs}
    </>
  );
}

function ProjectCard({ project: p, menu }: { project: Project; menu: React.ReactNode }) {
  return (
    <article className="relative flex h-full flex-col gap-2 rounded-2xl border border-line bg-surface p-5 shadow-card transition-colors hover:border-primary">
      <div className="flex items-start justify-between gap-2">
        <span className="rounded-full bg-primary-soft px-3 py-0.5 text-sm text-heading">{t.kinds[p.kind]}</span>
        {/* меню над ссылкой-«подложкой», чтобы нажатие на ⋯ не открывало проект */}
        <div className="relative z-10 -mr-2 -mt-2">{menu}</div>
      </div>
      <h2 className="text-xl font-semibold break-words">
        <Link to={`/project/${p.id}`} className="after:absolute after:inset-0 after:rounded-2xl focus-visible:outline-none focus-visible:after:ring-4 focus-visible:after:ring-accent/50">
          {p.name || t.projects.untitled}
        </Link>
      </h2>
      {p.description && <p className="line-clamp-3 text-muted">{p.description}</p>}
      <p className="mt-auto pt-2 text-sm text-muted">
        {t.projects.updated}: {formatDate(p.updatedAt)}
      </p>
    </article>
  );
}
