import type { ReactNode } from 'react';
import { ThemeToggle } from './ThemeToggle';

/** Верхняя полоса: слева — заголовок/навигация, справа — переключатель темы. */
export function AppHeader({ children }: { children: ReactNode }) {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-2">{children}</div>
        <ThemeToggle />
      </div>
    </header>
  );
}
