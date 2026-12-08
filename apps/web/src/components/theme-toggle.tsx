'use client';

import { useTheme } from './theme-provider';

export function ThemeToggle({ className }: { className?: string }) {
  const { dark, toggle } = useTheme();
  return (
    <button
      className={className}
      type="button"
      suppressHydrationWarning
      onClick={toggle}
      aria-label={dark ? 'Switch to day mode' : 'Switch to night mode'}
      title={dark ? 'Switch to day mode' : 'Switch to night mode'}
    >
      {dark ? '☀' : '☾'}
    </button>
  );
}
