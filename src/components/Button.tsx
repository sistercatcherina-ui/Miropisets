import type { ButtonHTMLAttributes, ReactNode } from 'react';

type Variant = 'accent' | 'primary' | 'secondary' | 'ghost' | 'danger' | 'ai';

const styles: Record<Variant, string> = {
  // фуксия — только для главного действия на экране
  accent: 'bg-accent text-white hover:bg-accent-hover shadow-sm',
  primary: 'bg-primary text-white hover:bg-primary-hover shadow-sm',
  secondary: 'bg-surface text-ink border border-line hover:bg-surface-2',
  ghost: 'bg-transparent text-ink hover:bg-surface-2',
  danger: 'bg-danger text-white hover:brightness-110 shadow-sm',
  // кнопки ИИ — фуксия контуром, чтобы не спорить с главной кнопкой экрана
  ai: 'bg-accent-soft text-accent-text border border-accent/50 hover:bg-accent hover:text-white',
};

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  icon?: ReactNode;
}

/** Кнопка с крупной областью нажатия (не меньше 48 px) — удобно пальцем. */
export function Button({ variant = 'secondary', icon, className = '', children, type = 'button', ...rest }: Props) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-xl px-5 py-2 font-medium transition-colors select-none disabled:cursor-not-allowed disabled:opacity-50 ${styles[variant]} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

/** Круглая кнопка-иконка 48×48 с обязательной подписью для экранных дикторов. */
export function IconButton({
  label,
  className = '',
  children,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex size-12 shrink-0 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-2 ${className}`}
      {...rest}
    >
      {children}
    </button>
  );
}
