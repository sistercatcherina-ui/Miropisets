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
    <div role="radiogroup" aria-label={t.theme.label} className="flex shrink-0 rounded-full border border-line bg-surface p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={choice === o.value}
          aria-label={o.label}
          title={o.label}
          onClick={() => {
            // На узком экране видна только текущая тема — нажатие переключает на следующую.
            if (choice === o.value && window.matchMedia('(max-width: 639px)').matches) {
              const i = options.findIndex((x) => x.value === choice);
              setChoice(options[(i + 1) % options.length].value);
            } else setChoice(o.value);
          }}
          className={`size-11 items-center justify-center rounded-full transition-colors ${
            choice === o.value ? 'inline-flex bg-primary text-white' : 'hidden text-muted hover:text-ink sm:inline-flex'
          }`}
        >
          {o.icon}
        </button>
      ))}
    </div>
  );
}
