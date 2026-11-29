import { useState } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { NameDialog } from '../components/NameDialog';
import { PencilIcon, TrashIcon } from '../components/Icons';
import type { MenuItem } from '../components/Menu';
import { useToast } from '../components/Toast';
import { createBoard, deleteBoard, renameBoard } from '../storage/boards';
import type { Board } from '../storage/types';
import { t } from '../i18n';

/** Действия с досками: создать, переименовать, удалить (с подтверждением). */
export function useBoardActions(
  projectId: string,
  opts: { onDeleted?: (b: Board) => void; onCreated?: (b: Board) => void } = {},
) {
  const toast = useToast();
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState<Board | null>(null);
  const [deleting, setDeleting] = useState<Board | null>(null);

  const create = async (name: string) => {
    const b = await createBoard(projectId, name);
    setCreating(false);
    toast(t.boards.created);
    opts.onCreated?.(b);
  };

  const menuItems = (b: Board): MenuItem[] => [
    { label: t.common.rename, icon: <PencilIcon />, onSelect: () => setRenaming(b) },
    { label: t.common.delete, icon: <TrashIcon />, danger: true, onSelect: () => setDeleting(b) },
  ];

  const dialogs = (
    <>
      <NameDialog
        open={creating}
        title={t.boards.newBoard}
        label={t.boards.nameLabel}
        hint={t.boards.nameHint}
        placeholder={t.boards.namePlaceholder}
        suggestions={t.boards.suggestions}
        submitLabel={t.common.create}
        onSubmit={create}
        onClose={() => setCreating(false)}
      />
      <NameDialog
        open={!!renaming}
        title={t.common.rename}
        label={t.boards.nameLabel}
        initial={renaming?.name}
        submitLabel={t.common.save}
        onSubmit={async (name) => {
          if (renaming) await renameBoard(renaming.id, name);
          setRenaming(null);
        }}
        onClose={() => setRenaming(null)}
      />
      <ConfirmDialog
        open={!!deleting}
        title={t.boards.deleteTitle}
        text={deleting ? t.boards.deleteText(deleting.name) : ''}
        confirmLabel={t.boards.deleteConfirm}
        onCancel={() => setDeleting(null)}
        onConfirm={async () => {
          const b = deleting;
          setDeleting(null);
          if (!b) return;
          await deleteBoard(b.id);
          toast(t.boards.deleted);
          opts.onDeleted?.(b);
        }}
      />
    </>
  );

  return { menuItems, dialogs, askCreate: () => setCreating(true), create };
}
