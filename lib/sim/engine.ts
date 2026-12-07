// The practice engine behind /simulate. StuntmanHosted talks to Stuntman's hosted engine (npm "stuntman",
// https://stuntmanhq.xyz): a witness endpoint <base>/w/<key> that answers JSON-RPC and plays every
// transaction out at the latest block with practice balances, never broadcasting it, and a practice copy of
// the Attesta API at <base>/w/<key>/attesta/v1/... whose quotes pass through to the real Attesta API.
// Every run on the hosted engine is on Stuntman's public record (stuntmanhq.xyz/a/<address>).
//
// NEXT_PUBLIC_SIM_ENGINE_BASE  engine origin, https and on lib/sim/hosts.ts's allowlist (default https://stuntmanhq.xyz)
// NEXT_PUBLIC_SIM_MODE=mock    answer from lib/sim/fixtures.ts in the tab instead; nothing is sent
import type { Hex } from 'viem';
import { checkEngineBase, checkWitnessEndpoint } from './hosts.ts';
import { SimError } from './errors.ts';
import { MockEngine } from './fixtures.ts';

export interface RegisterResult {
  account: string;
  endpoint: string;
}

/** stuntman_fund's answer: the new practice balance in the token's smallest unit. */
export interface FundResult {
  symbol: string;
  decimals: number;
  balance: string;
}

export interface AttestaInit {
  method?: 'GET' | 'POST';
  body?: unknown;
  /** The practice API key (atk_practice_...) from sign-in. */
  apiKey?: string;
  /** Required by signed-in POSTs, 8 characters or more. */
  idempotencyKey?: string;
}

export interface SimEngine {
  /** Sign up a practice account: signature over "Stuntman witness\nAccount: <account>\nIssued: <issued>". */
  register(account: string, issued: string, signature: Hex): Promise<RegisterResult>;
  /** Add practice money: token is "ETH" or a token address, raw is in the smallest unit. */
  fund(token: string, raw: bigint): Promise<FundResult>;
  /** The JSON-RPC endpoint transactions are sent to (only after register). */
  rpcUrl(): string;
  /** Call the practice Attesta API, e.g. attesta('/v1/quotes', { method: 'POST', body }). */
  attesta<T = unknown>(path: string, init?: AttestaInit): Promise<T>;
}

const TIMEOUT_MS = 20_000;

async function fetchJson(url: string, init: RequestInit): Promise<{ status: number; body: unknown }> {
  let res: Response;
  try {
    res = await fetch(url, { ...init, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    throw new SimError(`engine unreachable: ${e instanceof Error ? e.message : String(e)}`, 0, 'unreachable');
  }
  const text = await res.text();
  let body: unknown = null;
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = { error: { message: text.slice(0, 200) } };
  }
  return { status: res.status, body };
}

/** The API's { error: { code, message } } as a SimError. */
function apiError(status: number, body: unknown): SimError {
  const e = (body as { error?: { code?: string; message?: string } } | null)?.error;
  return new SimError(e?.message ?? `practice engine answered ${status}`, status, e?.code ?? '');
}

export class StuntmanHosted implements SimEngine {
  private base: string;
  private registerUrl: string;
  private endpoint = '';
  private rpcId = 0;

  /** registerUrl is this site's proxy (app/api/simulate/register): the engine's sign-up allows no cross-origin call. */
  constructor(base: string | undefined, registerUrl = '/api/simulate/register') {
    this.base = checkEngineBase(base);
    this.registerUrl = registerUrl;
  }

  async register(account: string, issued: string, signature: Hex): Promise<RegisterResult> {
    const { status, body } = await fetchJson(this.registerUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ account, issued, signature }),
    });
    if (status < 200 || status >= 300) throw apiError(status, body);
    const r = body as Partial<RegisterResult> | null;
    this.endpoint = checkWitnessEndpoint(r?.endpoint, this.base);
    return { account: String(r?.account ?? account), endpoint: this.endpoint };
  }

  rpcUrl(): string {
    if (!this.endpoint) throw new SimError('register first', 0, 'not_registered');
    return this.endpoint;
  }

  /** One JSON-RPC call to the witness endpoint. */
  async rpc(method: string, params: unknown[] = []): Promise<unknown> {
    const { status, body } = await fetchJson(this.rpcUrl(), {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: ++this.rpcId, method, params }),
    });
    const r = body as { result?: unknown; error?: { code?: number; message?: string } } | null;
    if (r?.error) throw new SimError(r.error.message ?? 'rpc error', status, String(r.error.code ?? ''));
    if (status < 200 || status >= 300) throw new SimError(`practice engine answered ${status}`, status, '');
    return r?.result ?? null;
  }

  async fund(token: string, raw: bigint): Promise<FundResult> {
    const r = (await this.rpc('stuntman_fund', [token, raw.toString()])) as FundResult;
    return { symbol: String(r?.symbol ?? token), decimals: Number(r?.decimals ?? 0), balance: String(r?.balance ?? '') };
  }

  async attesta<T = unknown>(path: string, init: AttestaInit = {}): Promise<T> {
    if (!path.startsWith('/v1/')) throw new SimError('not an attesta path', 0, 'bad_path');
    const headers: Record<string, string> = {};
    if (init.body !== undefined) headers['content-type'] = 'application/json';
    if (init.apiKey) headers.authorization = `Bearer ${init.apiKey}`;
    if (init.idempotencyKey) headers['idempotency-key'] = init.idempotencyKey;
    const { status, body } = await fetchJson(`${this.rpcUrl()}/attesta${path}`, {
      method: init.method ?? 'GET',
      headers,
      ...(init.body !== undefined ? { body: JSON.stringify(init.body) } : {}),
    });
    if (status < 200 || status >= 300) throw apiError(status, body);
    return body as T;
  }
}

/** JSON-RPC through whichever engine is in use (the mock answers in the tab). */
export function rpcCall(engine: SimEngine, method: string, params: unknown[] = []): Promise<unknown> {
  if (engine instanceof StuntmanHosted || engine instanceof MockEngine) return engine.rpc(method, params);
  throw new SimError('this engine has no rpc', 0, 'no_rpc');
}

export const SIM_MOCK = process.env.NEXT_PUBLIC_SIM_MODE === 'mock';

/** The engine this build uses. Throws if the configured base is not https or not on the allowlist. */
export function createEngine(): SimEngine {
  if (SIM_MOCK) return new MockEngine();
  return new StuntmanHosted(process.env.NEXT_PUBLIC_SIM_ENGINE_BASE);
}
