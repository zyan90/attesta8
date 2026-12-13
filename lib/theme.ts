'use client';

// Light and Dark mode. The choice is stored in localStorage; without one the system preference decides, and
// dark is the default when neither is available. THEME_SCRIPT runs in <head> before the first paint, so the
// page never flashes the other theme.
import { useCallback, useSyncExternalStore } from 'react';
import { THEME_KEY } from './themeScript';

export type Theme = 'light' | 'dark';

const listeners = new Set<() => void>();

function current(): Theme {
  return document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  // also follow changes made outside setTheme (another tab writing the stored choice, devtools)
  const mo = new MutationObserver(fn);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  const onStorage = (e: StorageEvent) => {
    if (e.key === THEME_KEY && (e.newValue === 'light' || e.newValue === 'dark')) document.documentElement.setAttribute('data-theme', e.newValue);
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(fn);
    mo.disconnect();
    window.removeEventListener('storage', onStorage);
  };
}

export function setTheme(t: Theme) {
  document.documentElement.setAttribute('data-theme', t);
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    // private mode: the choice lasts for this page only
  }
  listeners.forEach((fn) => fn());
}

/** The active theme; null during server rendering and hydration (the server cannot know it). */
export function useTheme(): { theme: Theme | null; toggle: () => void } {
  const theme = useSyncExternalStore(subscribe, current, () => null);
  const toggle = useCallback(() => setTheme(current() === 'light' ? 'dark' : 'light'), []);
  return { theme, toggle };
}
