'use client';

import { useTheme } from '@/lib/theme';

/** Light/Dark switch: a sun and a moon in one pill, the active one on a raised knob. */
export function ThemeToggle() {
  const { theme, toggle } = useTheme();
  const next = theme === 'light' ? 'dark' : 'light';
  return (
    <button type="button" className="theme-toggle" onClick={toggle} aria-label={theme ? `Switch to ${next} mode` : 'Switch theme'} title={theme ? `Switch to ${next} mode` : undefined}>
      <span className={theme === 'light' ? 'on' : undefined}>
        <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
          <circle cx="9" cy="9" r="3.2" />
          <path d="M9 1.8v1.6M9 14.6v1.6M1.8 9h1.6M14.6 9h1.6M3.9 3.9l1.1 1.1M13 13l1.1 1.1M3.9 14.1L5 13M13 5l1.1-1.1" />
        </svg>
      </span>
      <span className={theme === 'dark' ? 'on' : undefined}>
        <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M14.8 10.8A6.2 6.2 0 0 1 7.2 3.2a6.2 6.2 0 1 0 7.6 7.6z" />
        </svg>
      </span>
    </button>
  );
}
