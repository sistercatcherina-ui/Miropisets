import { useTheme, type ThemeChoice } from '../theme/theme';
import { MonitorIcon, MoonIcon, SunIcon } from './Icons';
import { t } from '../i18n';

const options: { value: ThemeChoice; label: string; icon: JSX.Element }[] = [
  { value: 'light', label: t.theme.light, icon: <SunIcon width={20} height={20} /> },
  { value: 'dark', label: t.theme.dark, icon: <MoonIcon width={20} height={20} /> },
  { value: 'system', label: t.theme.system, icon: <MonitorIcon width={20} height={20} /> },
];

/** Переключатель темы: три кнопки-иконки. */
export function ThemeToggle() {
  const [choice, setChoice] = useTheme();
  return (
    <div role="radiogroup" aria-label={t.theme.label} className="flex rounded-full border border-line bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={choice === o.value}
          aria-label={o.label}
          title={o.label}
          onClick={() => setChoice(o.value)}
          className={`inline-flex size-11 items-center justify-center rounded-full transition-colors ${
            choice === o.value ? 'bg-primary text-white' : 'text-muted hover:text-ink'
          }`}
        >
          {o.icon}
        </button>
      ))}
    </div>
  );
}
