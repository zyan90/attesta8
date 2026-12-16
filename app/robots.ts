import type { MetadataRoute } from 'next';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.attestagpu.xyz';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/jobs/'] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
