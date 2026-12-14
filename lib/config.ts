// Public settings, read at build time from NEXT_PUBLIC_* variables. Never put secrets here.
import { safeSiteUrl } from './verifier';

export const MOCK = process.env.NEXT_PUBLIC_API_MOCK === 'true';
/** Set NEXT_PUBLIC_API_CONFIG=on once the API serves GET /v1/config (zyan90/attesta#19). Until then this site
 * uses its build-time contract pins and limits and makes no request that would only 404. */
export const API_HAS_CONFIG = process.env.NEXT_PUBLIC_API_CONFIG === 'on';
export const API_BASE = (process.env.NEXT_PUBLIC_API_BASE ?? '').replace(/\/+$/, '');
// The onchain verifier's public site (zyan90/attesta-verifier apps/site); the Verifier link is hidden while empty.
export const VERIFIER_URL = safeSiteUrl(process.env.NEXT_PUBLIC_VERIFIER_URL);

// Footer social links. These must be confirmed as Attesta's own, owned accounts before launch.
export const SOCIAL_LINKS = {
  github: 'https://github.com/zyan90/attesta8',
  x: 'https://x.com/attesta_',
};
