// Public settings, read at build time from NEXT_PUBLIC_* variables. Never put secrets here.
export const MOCK = process.env.NEXT_PUBLIC_API_MOCK === 'true';
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/+$/, '');

// Footer social links. These must be confirmed as Attesta's own, owned accounts before launch.
export const SOCIAL_LINKS = {
  github: 'https://github.com/zyan90/attesta8',
  x: 'https://x.com/attesta_',
};
