import { PROJECT_KINDS, type ProjectKind } from '../storage/types';
import { t } from '../i18n';

/** Выбор типа проекта крупными «таблетками» — удобнее пальцем, чем выпадающий список. */
export function KindPicker({ value, onChange }: { value: ProjectKind; onChange: (k: ProjectKind) => void }) {
  return (
    <div role="radiogroup" aria-label={t.projects.kindLabel} className="flex flex-wrap gap-2">
      {PROJECT_KINDS.map((k) => (
        <button
          key={k}
          type="button"
          role="radio"
          aria-checked={value === k}
          onClick={() => onChange(k)}
          className={`min-h-11 rounded-full border px-4 transition-colors ${
            value === k
              ? 'border-primary bg-primary text-white'
              : 'border-line bg-surface text-ink hover:bg-surface-2'
          }`}
        >
          {t.kinds[k]}
        </button>
      ))}
    </div>
  );
}
