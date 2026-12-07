// Practice sign-up, server to server: the browser posts here and this route forwards to
// <engine base>/api/witness/register, which allows no cross-origin call. Only a body that is exactly
// { account, issued, signature }, issued in the last 10 minutes and signed by the account over
// "Stuntman witness\nAccount: <account>\nIssued: <iso>", is forwarded. Nothing from the body is logged.
// POST only: Next answers 405 for any other method.
import { NextResponse } from 'next/server';
import { checkEngineBase, checkWitnessEndpoint } from '@/lib/sim/hosts';
import { checkRegisterBody, failureKind, fetchWithRetry, rateLimiter } from '@/lib/sim/register';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_BODY = 2_048;
const allow = rateLimiter(5, 10 * 60_000); // 5 sign-ups per IP per 10 minutes, per server instance

const fail = (status: number, code: string, message: string) => NextResponse.json({ error: { code, message } }, { status, headers: { 'cache-control': 'no-store' } });

function clientIp(req: Request): string {
  const fwd = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  return fwd || req.headers.get('x-real-ip')?.trim() || 'unknown';
}

export async function POST(req: Request) {
  if (!allow(clientIp(req))) return fail(429, 'rate_limited', 'too many practice sign-ups, try again later');
  if (!(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) return fail(415, 'bad_content_type', 'json body required');
  const text = await req.text();
  if (text.length > MAX_BODY) return fail(413, 'too_large', 'body too large');
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return fail(400, 'bad_json', 'body is not json');
  }
  const check = await checkRegisterBody(body);
  if (!check.ok) return fail(400, 'bad_request', check.error);

  let base: string;
  try {
    base = checkEngineBase(process.env.NEXT_PUBLIC_SIM_ENGINE_BASE);
  } catch {
    return fail(500, 'engine_not_allowed', 'practice engine is not configured');
  }
  let res: Response;
  try {
    // one more try if the connection drops before any answer; only the failure kind is logged, never the body
    res = await fetchWithRetry(
      () =>
        fetch(`${base}/api/witness/register`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ account: check.account, issued: check.issued, signature: check.signature }),
          cache: 'no-store',
          redirect: 'error',
          signal: AbortSignal.timeout(15_000),
        }),
      (kind) => console.warn(`simulate register: engine fetch failed (${kind}), retrying once`),
    );
  } catch (e) {
    console.warn(`simulate register: engine fetch failed again (${failureKind(e)})`);
    return fail(502, 'unreachable', 'practice engine unreachable');
  }
  const out = (await res.json().catch(() => null)) as { endpoint?: unknown } | null;
  if (res.status === 429) return fail(429, 'rate_limited', 'practice engine is rate limiting sign-ups');
  if (!res.ok) {
    console.warn(`simulate register: engine answered ${res.status}`);
    const status = res.status === 400 || res.status === 401 ? res.status : 502;
    return fail(status, 'engine_refused', `practice engine refused the sign-up (${res.status})`);
  }
  let endpoint: string;
  try {
    endpoint = checkWitnessEndpoint(out?.endpoint, base);
  } catch {
    return fail(502, 'bad_engine_answer', 'practice engine returned an unexpected endpoint');
  }
  return NextResponse.json({ account: check.account, endpoint }, { status: 201, headers: { 'cache-control': 'no-store' } });
}
