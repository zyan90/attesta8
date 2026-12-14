// Per-page metadata: title, description, canonical URL and the matching Open Graph and Twitter fields.
// URLs are relative to metadataBase (app/layout.tsx); the share image comes from app/opengraph-image.tsx.
import type { Metadata } from 'next';

// A page's own openGraph/twitter blocks replace the root's, image included, so the share image is named here.
export const SHARE_IMAGE_ALT = 'Attesta: GPUs, verified onchain. Signed verdicts for agents and compute networks.';
const IMAGE = { width: 1200, height: 630, alt: SHARE_IMAGE_ALT };

export function pageMetadata({ title, description, path }: { title: string; description: string; path: `/${string}` }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', siteName: 'Attesta', url: path, title, description, images: [{ url: '/opengraph-image', ...IMAGE }] },
    twitter: { card: 'summary_large_image', title, description, images: [{ url: '/twitter-image', ...IMAGE }] },
  };
}
