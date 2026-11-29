import { useState } from 'react';
import { Link } from 'react-router-dom';
import { isInstalled } from '../pwa/install';
import { t } from '../i18n';

const KEY = 'miropisets.installHintHidden';

function hidden(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

/** Подсказка на главной «Поставьте иконку на экран» — пока приложение открыто в браузере. Можно скрыть. */
export function InstallHint() {
  const [show, setShow] = useState(() => !isInstalled() && !hidden());
  if (!show) {
    return (
      <Link to="/install" className="self-start px-1 text-sm text-muted underline hover:text-ink">
        {t.install.link}
      </Link>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-accent/40 bg-accent-soft px-5 py-4">
      <p className="min-w-60 flex-1 text-ink">{t.install.hint}</p>
      <Link
        to="/install"
        className="inline-flex min-h-12 items-center rounded-xl bg-accent px-5 font-medium text-white hover:bg-accent-hover"
      >
        {t.install.hintButton}
      </Link>
      <button
        type="button"
        onClick={() => {
          try {
            localStorage.setItem(KEY, '1');
          } catch {
            /* не страшно */
          }
          setShow(false);
        }}
        className="min-h-12 rounded-xl px-3 text-muted hover:text-ink"
      >
        {t.install.hide}
      </button>
    </div>
  );
}
