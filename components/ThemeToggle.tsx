'use client';

import { useTheme } from '@/lib/theme';

/** Light/Dark switch. Before hydration the theme is unknown, so the button shows no icon until then. */
export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const next = theme === 'light' ? 'dark' : 'light';
  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label={theme ? `Switch to ${next} mode` : 'Switch theme'} title={theme ? `Switch to ${next} mode` : undefined}>
      {theme === 'light' ? (
        <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 10.6A6.5 6.5 0 0 1 7.4 3a6.5 6.5 0 1 0 7.6 7.6z" />
        </svg>
      ) : theme === 'dark' ? (
        <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <circle cx="9" cy="9" r="3.4" />
          <path d="M9 1.5v1.8M9 14.7v1.8M1.5 9h1.8M14.7 9h1.8M3.7 3.7l1.3 1.3M13 13l1.3 1.3M3.7 14.3L5 13M13 5l1.3-1.3" />
        </svg>
      ) : null}
    </button>
  );
}
