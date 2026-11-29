import type { ReactNode } from 'react';
import { ThemeToggle } from './ThemeToggle';

/** Верхняя полоса: слева — заголовок/навигация, справа — переключатель темы. */
export function AppHeader({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-1 px-2 py-2 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-1 sm:gap-2">{children}</div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          {actions}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
