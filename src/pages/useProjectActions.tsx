import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ProjectFormDialog } from '../components/ProjectFormDialog';
import { DownloadIcon, PencilIcon, TrashIcon } from '../components/Icons';
import type { MenuItem } from '../components/Menu';
import { useToast } from '../components/Toast';
import { buildBackup, downloadBackup } from '../storage/backup';
import { deleteProject, updateProject } from '../storage/projects';
import type { Project } from '../storage/types';
import { t } from '../i18n';

/** Общие действия с проектом (переименовать, сохранить в файл, удалить) — для списка и для страницы проекта. */
export function useProjectActions(onDeleted?: () => void) {
  const toast = useToast();
  const [renaming, setRenaming] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);

  const menuItems = (p: Project): MenuItem[] => [
    { label: t.common.rename, icon: <PencilIcon />, onSelect: () => setRenaming(p) },
    {
      label: t.projects.exportOne,
      icon: <DownloadIcon />,
      onSelect: async () => {
        downloadBackup(await buildBackup([p.id]), p.name || 'proekt');
        toast(t.backup.exported);
      },
    },
    { label: t.common.delete, icon: <TrashIcon />, danger: true, onSelect: () => setDeleting(p) },
  ];

  const dialogs = (
    <>
      <ProjectFormDialog
        open={!!renaming}
        nameOnly
        title={t.common.rename}
        submitLabel={t.common.save}
        initial={renaming ?? undefined}
        onClose={() => setRenaming(null)}
        onSubmit={async (v) => {
          if (renaming) await updateProject(renaming.id, { name: v.name });
          setRenaming(null);
          toast(t.projects.renamed);
        }}
      />
      <ConfirmDialog
        open={!!deleting}
        title={t.projects.deleteTitle}
        text={deleting ? t.projects.deleteText(deleting.name || t.projects.untitled) : ''}
        confirmLabel={t.projects.deleteConfirm}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          if (deleting) await deleteProject(deleting.id);
          setDeleting(null);
          toast(t.projects.deleted);
          onDeleted?.();
        }}
      />
    </>
  );

  return { menuItems, dialogs };
}
