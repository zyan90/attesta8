// Public settings, read at build time from NEXT_PUBLIC_* variables. Never put secrets here.
export const MOCK = process.env.NEXT_PUBLIC_API_MOCK === 'true';
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/+$/, '');

// Footer links. The contact email is still a placeholder.
export const PLACEHOLDER_LINKS = {
  github: 'https://github.com/zyan90/attesta8',
  x: 'https://x.com/attesta_',
  email: 'hello@example.com',
};
