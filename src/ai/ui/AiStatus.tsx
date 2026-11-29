import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/Button';
import { GearIcon } from '../../components/Icons';
import type { AiErrorCode } from '../types';
import { t } from '../../i18n';

/** Крутящийся значок «ИИ думает…» с кнопкой «Остановить». */
export function AiLoading({ onCancel, label = t.ai.thinking }: { onCancel?: () => void; label?: string }) {
  return (
    <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl bg-accent-soft px-4 py-3">
      <span className="size-5 animate-spin rounded-full border-3 border-accent border-t-transparent" aria-hidden />
      <span className="flex-1 text-ink">{label}</span>
      {onCancel && <Button onClick={onCancel}>{t.ai.cancel}</Button>}
    </div>
  );
}

/** Понятная ошибка ИИ по-русски и что с ней делать. */
export function AiErrorView({ code, onRetry }: { code: AiErrorCode; onRetry?: () => void }) {
  const navigate = useNavigate();
  const needsSettings = code === 'no-key' || code === 'auth';
  return (
    <div role="alert" className="flex flex-col gap-3 rounded-xl border border-danger/40 bg-danger-soft px-4 py-3">
      {code === 'no-key' && <p className="font-semibold text-heading">{t.ai.noKeyTitle}</p>}
      <p className="text-ink">{code === 'no-key' ? t.ai.noKey : t.ai.errors[code] ?? t.ai.errors.unknown}</p>
      <div className="flex flex-wrap gap-2">
        {needsSettings && (
          <Button variant="primary" icon={<GearIcon />} onClick={() => navigate('/settings')}>
            {t.ai.openSettings}
          </Button>
        )}
        {onRetry && code !== 'no-key' && <Button onClick={onRetry}>{t.ai.retry}</Button>}
      </div>
    </div>
  );
}
