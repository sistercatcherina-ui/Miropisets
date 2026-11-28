import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/Button';
import { DownloadIcon, UploadIcon } from '../components/Icons';
import { useToast } from '../components/Toast';
import { BackupError, buildBackup, downloadBackup, importBackup, parseBackup } from '../storage/backup';
import { t } from '../i18n';

/** Блок «Резервная копия»: сохранить все проекты в файл и загрузить из файла. */
export function BackupPanel({ hasProjects }: { hasProjects: boolean }) {
  const toast = useToast();
  const navigate = useNavigate();
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const exportAll = async () => {
    if (!hasProjects) return toast(t.backup.nothingToExport);
    downloadBackup(await buildBackup(), 'miropisets-vse-proekty');
    toast(t.backup.exported);
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const res = await importBackup(parseBackup(await file.text()));
      toast(t.backup.importDone(res.imported) + (res.copied ? `. ${t.backup.importCopyNote}` : ''));
      if (res.imported === 1) navigate(`/project/${res.projectIds[0]}`);
    } catch (e) {
      const newer = e instanceof BackupError && e.code === 'newer-version';
      toast(newer ? t.backup.importNewer : t.backup.importBadFile, 'error');
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <section aria-labelledby="backup-title" className="rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6">
      <h2 id="backup-title" className="text-xl font-semibold">
        {t.backup.title}
      </h2>
      <p className="mt-1 max-w-2xl text-muted">{t.backup.explain}</p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Button variant="primary" icon={<DownloadIcon />} onClick={exportAll}>
          {t.backup.exportAll}
        </Button>
        <Button icon={<UploadIcon />} disabled={busy} onClick={() => fileRef.current?.click()}>
          {t.backup.import}
        </Button>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          data-testid="import-input"
          onChange={(e) => onFile(e.target.files?.[0])}
        />
      </div>
    </section>
  );
}
