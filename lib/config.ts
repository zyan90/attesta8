// Public settings, read at build time from NEXT_PUBLIC_* variables. Never put secrets here.
export const MOCK = process.env.NEXT_PUBLIC_API_MOCK === 'true';
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/+$/, '');

// Footer links are placeholders until the real accounts exist.
export const PLACEHOLDER_LINKS = {
  github: '#',
  x: '#',
  email: 'hello@example.com',
};
