import { Link } from 'react-router-dom';
import { GearIcon } from './Icons';
import { t } from '../i18n';

/** Шестерёнка «Настройки» в шапке. */
export function SettingsLink() {
  return (
    <Link
      to="/settings"
      aria-label={t.settings.open}
      title={t.settings.open}
      className="inline-flex size-12 items-center justify-center rounded-full text-ink hover:bg-surface-2"
    >
      <GearIcon />
    </Link>
  );
}
