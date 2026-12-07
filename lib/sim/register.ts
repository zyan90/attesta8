// Checks on a practice sign-up before this site forwards it to the engine (app/api/simulate/register).
// The engine's own rules (stuntman 0.3.4 dist/witness.js): the message is exactly
// "Stuntman witness\nAccount: <account>\nIssued: <iso>", signed by the account, issued within 10 minutes.
import { verifyMessage, type Hex } from 'viem';

export const REGISTER_WINDOW_MS = 10 * 60_000;
const FUTURE_SLACK_MS = 60_000;

export const registerMessage = (account: string, issued: string) => `Stuntman witness\nAccount: ${account}\nIssued: ${issued}`;

export type RegisterCheck = { ok: true; account: Hex; issued: string; signature: Hex } | { ok: false; error: string };

/** Shape, time window and signature of a sign-up body. Never echoes the body back. */
export async function checkRegisterBody(body: unknown, now = Date.now()): Promise<RegisterCheck> {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return { ok: false, error: 'json object required' };
  const b = body as Record<string, unknown>;
  const keys = Object.keys(b);
  if (keys.length !== 3 || !['account', 'issued', 'signature'].every((k) => keys.includes(k))) return { ok: false, error: 'body must be account, issued and signature only' };
  const { account, issued, signature } = b;
  if (typeof account !== 'string' || !/^0x[0-9a-fA-F]{40}$/.test(account)) return { ok: false, error: 'account must be a 0x address' };
  if (typeof issued !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(issued)) return { ok: false, error: 'issued must be an iso time in utc' };
  const t = Date.parse(issued);
  if (!Number.isFinite(t) || t > now + FUTURE_SLACK_MS || now - t > REGISTER_WINDOW_MS) return { ok: false, error: 'issued must be within the last 10 minutes' };
  if (typeof signature !== 'string' || !/^0x[0-9a-fA-F]{130}$/.test(signature)) return { ok: false, error: 'signature must be 65 bytes of hex' };
  let good = false;
  try {
    good = await verifyMessage({ address: account as Hex, message: registerMessage(account, issued), signature: signature as Hex });
  } catch {
    good = false;
  }
  if (!good) return { ok: false, error: 'signature does not match the message for this account' };
  return { ok: true, account: account as Hex, issued, signature: signature as Hex };
}

/** Fixed-window counter per key, in memory (one server instance). */
export function rateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, { start: number; n: number }>();
  return (key: string, now = Date.now()): boolean => {
    if (hits.size > 5_000) for (const [k, v] of hits) if (now - v.start >= windowMs) hits.delete(k);
    const h = hits.get(key);
    if (!h || now - h.start >= windowMs) {
      hits.set(key, { start: now, n: 1 });
      return true;
    }
    h.n += 1;
    return h.n <= limit;
  };
}

/** What kind of network failure this was, for logs: the error name and its cause's code only, never a URL or body. */
export function failureKind(e: unknown): string {
  const err = e as { name?: unknown; cause?: { code?: unknown; name?: unknown } } | null;
  const name = typeof err?.name === 'string' ? err.name : 'Error';
  const cause = err?.cause && typeof err.cause === 'object' ? (typeof err.cause.code === 'string' ? err.cause.code : typeof err.cause.name === 'string' ? err.cause.name : '') : '';
  return (cause ? `${name}/${cause}` : name).replace(/[^A-Za-z0-9_/.-]/g, '').slice(0, 60);
}

/**
 * fetch, tried once more after a short pause if it throws before any answer (a dropped connection or a
 * timeout). An HTTP answer, even an error, is never retried. onRetry gets the failure kind for logging.
 */
export async function fetchWithRetry(doFetch: () => Promise<Response>, onRetry: (kind: string) => void, pauseMs = 400): Promise<Response> {
  try {
    return await doFetch();
  } catch (e) {
    onRetry(failureKind(e));
    await new Promise((r) => setTimeout(r, pauseMs));
    return doFetch();
  }
}
