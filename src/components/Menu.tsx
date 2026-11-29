import { useEffect, useRef, useState, type ReactNode } from 'react';
import { DotsIcon } from './Icons';
import { IconButton } from './Button';

export interface MenuItem {
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  /** Отметка «вы здесь» (например, текущая доска). */
  current?: boolean;
  onSelect: () => void;
}

interface Props {
  label: string;
  items: MenuItem[];
  /** Своё содержимое кнопки вместо «⋯». */
  trigger?: ReactNode;
  align?: 'left' | 'right';
}

/** Кнопка с выпадающим списком действий. */
export function Menu({ label, items, trigger, align = 'right' }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = () => setOpen((v) => !v);

  return (
    <div ref={ref} className="relative min-w-0">
      {trigger ? (
        <button
          type="button"
          aria-label={label}
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={toggle}
          className="inline-flex min-h-12 max-w-full items-center gap-2 rounded-full px-3 text-ink hover:bg-surface-2"
        >
          {trigger}
        </button>
      ) : (
        <IconButton label={label} aria-haspopup="menu" aria-expanded={open} onClick={toggle}>
          <DotsIcon />
        </IconButton>
      )}
      {open && (
        <div
          role="menu"
          className={`absolute z-40 mt-1 max-h-[60dvh] min-w-60 max-w-[calc(100vw-2rem)] overflow-y-auto rounded-xl border border-line bg-surface py-1 shadow-card ${
            align === 'right' ? 'right-0' : 'left-0'
          }`}
        >
          {items.map((it, i) => (
            <button
              key={`${i}-${it.label}`}
              role="menuitem"
              type="button"
              aria-current={it.current || undefined}
              onClick={() => {
                setOpen(false);
                it.onSelect();
              }}
              className={`flex min-h-12 w-full items-center gap-3 px-4 text-left hover:bg-surface-2 ${
                it.danger ? 'text-danger dark:text-[#f3a29a]' : 'text-ink'
              } ${it.current ? 'bg-primary-soft font-semibold' : ''}`}
            >
              {it.icon}
              <span className="truncate">{it.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
