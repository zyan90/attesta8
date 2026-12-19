import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.attestagpu.xyz';
// public pages only; /jobs/:id is per buyer
const PAGES: [string, number][] = [
  ['/', 1],
  ['/verify', 0.9],
  ['/marketplace', 0.8],
  ['/book', 0.6],
  ['/docs', 0.8],
  ['/trust', 0.7],
  ['/providers', 0.6],
  ['/simulate', 0.6],
  ['/scan', 0.4],
  ['/terms', 0.3],
  ['/privacy', 0.3],
  ['/llms.txt', 0.4],
  ['/skill.md', 0.4],
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PAGES.map(([path, priority]) => ({ url: `${SITE_URL}${path === '/' ? '' : path}`, changeFrequency: 'weekly', priority }));
}
