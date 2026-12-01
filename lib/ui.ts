import type { KeyboardEvent } from 'react';

/** Props that make a design <span> behave like a button (the design CSS targets spans). */
export function press(fn: () => void, label?: string) {
  return {
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': label,
    onClick: fn,
    onKeyDown: (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn();
      }
    },
  };
}

export const money = (n: number) => n.toFixed(2);
