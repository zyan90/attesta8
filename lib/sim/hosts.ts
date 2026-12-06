// Practice engines the simulate page may talk to. Anything else is refused before a request is made.
// stuntmanhq.xyz is Stuntman's hosted engine (npm "stuntman"): it plays transactions out at the latest
// block with practice money and never broadcasts them.
export const ALLOWED_ENGINE_HOSTS: readonly string[] = ['stuntmanhq.xyz'];

export const DEFAULT_ENGINE_BASE = 'https://stuntmanhq.xyz';

/** The engine base as a URL with no trailing slash, or an error if it is not https on an allowed host. */
export function checkEngineBase(raw: string | undefined): string {
  const value = (raw ?? '').trim() || DEFAULT_ENGINE_BASE;
  let u: URL;
  try {
    u = new URL(value);
  } catch {
    throw new Error('practice engine address is not a url');
  }
  if (u.protocol !== 'https:') throw new Error('practice engine must use https');
  if (!ALLOWED_ENGINE_HOSTS.includes(u.hostname)) throw new Error(`practice engine ${u.hostname} is not on the allowlist`);
  if (u.username || u.password || u.port || u.search || u.hash || (u.pathname !== '/' && u.pathname !== '')) {
    throw new Error('practice engine address must be a bare origin');
  }
  return u.origin;
}

/** The witness endpoint register returned: https, the same allowed host as the base, path /w/<48 hex>. */
export function checkWitnessEndpoint(raw: unknown, base: string): string {
  if (typeof raw !== 'string') throw new Error('practice engine returned no endpoint');
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error('practice engine returned a bad endpoint');
  }
  const b = new URL(base);
  if (u.protocol !== 'https:' || u.hostname !== b.hostname || !ALLOWED_ENGINE_HOSTS.includes(u.hostname) || u.port || u.username || u.password || u.search || u.hash) {
    throw new Error('practice engine returned an endpoint on another host');
  }
  if (!/^\/w\/[0-9a-f]{48}$/.test(u.pathname)) throw new Error('practice engine returned an unexpected endpoint path');
  return `${u.origin}${u.pathname}`;
}
