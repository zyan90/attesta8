'use client';

// Attesta API client. Only endpoints that exist in zyan90/attesta (src/api/server.ts) are used:
//   GET  /v1/offers   listings
//   POST /v1/quotes   prices, fees and intervals for a booking
import { useCallback, useEffect, useRef, useState } from 'react';
import { API_BASE } from './config';
import type { Sku } from './sample';

export type ApiTrustClass = 'aggregated' | 'bonded_attested' | 'confidential';

/** One row of GET /v1/offers. */
export interface ApiOffer {
  id: string;
  provider_id: string;
  node_id: string;
  sku: Sku;
  gpus: number;
  trust_class: ApiTrustClass;
  source: string;
  region: string;
  price_net_usdg_per_gpu_hour: string;
  attesta_fee_bps: number;
  price_usdg_per_gpu_hour: string;
  last_attested_at: string | null;
}

/** POST /v1/quotes response. */
export interface ApiQuote {
  quote_id: string;
  expires_at: string;
  offer_id: string;
  sku: Sku;
  gpus: number;
  trust_class: ApiTrustClass;
  region: string;
  hours: number | null;
  interval_minutes: number;
  planned_intervals: number;
  line_items: {
    providerNetUsdg: string;
    attestaFeeUsdg: string;
    attestaFeeBps: number;
    totalUsdg: string;
    bullFeeEstimateUsd: string;
    bullStreams: number;
  };
  max_exposure_usdg: string;
  notes: string[];
}

export class ApiError extends Error {
  /** `unreachable` covers no network, a timeout, CORS refusal and a missing API address. */
  kind: 'unreachable' | 'http';
  status: number;
  code: string;
  constructor(kind: 'unreachable' | 'http', message: string, status = 0, code = '') {
    super(message);
    this.kind = kind;
    this.status = status;
    this.code = code;
  }
}

const TIMEOUT_MS = 12_000;

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown, opts: { key?: string; idem?: boolean } = {}): Promise<T> {
  if (!API_BASE) throw new ApiError('unreachable', 'NEXT_PUBLIC_API_BASE is not set');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers: {
        accept: 'application/json',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        ...(opts.key ? { authorization: `Bearer ${opts.key}` } : {}),
        ...(opts.idem ? { 'idempotency-key': newIdemKey() } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctl.signal,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('unreachable', "Can't reach Attesta right now");
  } finally {
    clearTimeout(timer);
  }
  let json: { error?: { code?: string; message?: string } } | null = null;
  try {
    json = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  if (!res.ok) {
    // a 5xx with an Attesta error body (e.g. 503 indexer_lagging) is a real answer; anything else is "down"
    if (res.status >= 500 && !json?.error?.code) throw new ApiError('unreachable', "Can't reach Attesta right now", res.status);
    throw new ApiError('http', json?.error?.message ?? `Request failed (${res.status})`, res.status, json?.error?.code ?? '');
  }
  return json as T;
}

export interface OfferQuery {
  sku: Sku;
  gpus?: number;
  trust_class?: ApiTrustClass;
  region?: string;
  max_usd_per_hour?: string;
  limit?: number;
}

export function offersPath(q: OfferQuery) {
  const p = new URLSearchParams();
  p.set('sku', q.sku);
  if (q.gpus) p.set('gpus', String(q.gpus));
  if (q.trust_class) p.set('trust_class', q.trust_class);
  if (q.region) p.set('region', q.region);
  if (q.max_usd_per_hour) p.set('max_usd_per_hour', q.max_usd_per_hour);
  if (q.limit) p.set('limit', String(q.limit));
  return `/v1/offers?${p.toString()}`;
}

export const getOffers = (q: OfferQuery) => request<{ offers: ApiOffer[] }>('GET', offersPath(q)).then((r) => r.offers ?? []);

export interface QuoteRequest {
  sku: Sku;
  gpus: number;
  trust_class: ApiTrustClass;
  hours: number;
  region?: string;
  offer_id?: string;
}

export const createQuote = (q: QuoteRequest) => request<ApiQuote>('POST', '/v1/quotes', q);

const newIdemKey = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

// ---------------------------------------------------------------- public: health
export interface ApiHealth {
  status: string;
  bullMode: 'fake' | 'http';
  chainId: number;
}
export const getHealth = () => request<ApiHealth>('GET', '/v1/health');

// ---------------------------------------------------------------- sign in with a wallet
export const getChallenge = (wallet: string, role: 'buyer' | 'provider' = 'buyer') => request<{ nonce: string; message: string }>('POST', '/v1/auth/challenge', { wallet, role });
export const login = (nonce: string, signature: string) => request<{ api_key: string; wallet: string }>('POST', '/v1/auth/login', { nonce, signature, label: 'website' });

// ---------------------------------------------------------------- signed in: spend, jobs
export interface ApiPreview {
  preview_id: string;
  action: string;
  allowed: boolean;
  denials: string[];
  summary: string;
  line_items: ApiQuote['line_items'] | null;
  max_exposure_usdg: string;
  expires_at: string;
}
export interface BullStep {
  name: string;
  transaction: { chainId: number; from: string; to: string; value: string | number; data: string };
}
export interface JobAction {
  kind: 'fund' | 'cancel';
  stream_key: string;
  stream_id?: string;
  amount_usdg?: string;
  bull_fee_usd?: string;
  deadline?: string;
  steps?: BullStep[];
  transaction?: { chainId?: number; to: string; data: string; value?: string | number; from?: string };
  why: string;
}
export interface ApiJob {
  id: string;
  state: string;
  sku: Sku;
  gpus: number;
  trust_class: ApiTrustClass;
  region: string;
  provider_id: string;
  buyer: string;
  interval_seconds: number;
  planned_intervals: number;
  verified_intervals: number;
  current_interval: { index: number; state: string; start: string | null; end: string | null; net_usdg: string; metered: boolean } | null;
  authorized_usdg: string;
  credits_usdg: string;
  streams: { key: string; kind: 'provider' | 'fee'; status: string; stream_id: string | null; amount_usdg: string; payee: string }[];
  next_actions: JobAction[];
  close_reason: string | null;
  receipt_url: string | null;
  created_at: string | null;
}

export const preview = (key: string, body: { action: 'launch' | 'extend' | 'close'; quote_id?: string; job_id?: string; extra_hours?: number }) =>
  request<ApiPreview>('POST', '/v1/spend/preview', body, { key, idem: true });
export const launchJob = (key: string, preview_id: string, quote_id: string) => request<ApiJob>('POST', '/v1/jobs', { preview_id, quote_id }, { key, idem: true });
export const getJob = (key: string, id: string) => request<ApiJob>('GET', `/v1/jobs/${encodeURIComponent(id)}`, undefined, { key });
export const confirmFunded = (key: string, id: string, stream_key: string, stream_id: string, tx_hashes: string[]) =>
  request<ApiJob>('POST', `/v1/jobs/${encodeURIComponent(id)}/funded`, { stream_key, stream_id, tx_hashes }, { key, idem: true });
export const extendJob = (key: string, id: string, preview_id: string, extra_hours: number) =>
  request<ApiJob>('POST', `/v1/jobs/${encodeURIComponent(id)}/extend`, { preview_id, extra_hours }, { key, idem: true });
export const closeJob = (key: string, id: string, preview_id: string) => request<ApiJob>('POST', `/v1/jobs/${encodeURIComponent(id)}/close`, { preview_id }, { key, idem: true });

// ---------------------------------------------------------------- simulated Bull (only when the API runs BULL_MODE=fake)
export const devSendStream = (steps: BullStep[]) => request<{ stream_id: string; tx_hashes: string[] }>('POST', '/dev/wallet/send-stream', { steps });
export const devCancelStream = (stream_id: string, from: string) => request<{ ok: boolean }>('POST', '/dev/wallet/cancel-stream', { stream_id, from });

/** Run an API call when `key` changes, after `delayMs`. Old answers are ignored. */
export function useApi<T>(key: string | null, fn: () => Promise<T>, delayMs = 0) {
  // the last answer, tagged with the request it answers; loading = the current request has no answer yet
  const [res, setRes] = useState<{ tag?: string; data?: T; error?: ApiError }>({});
  const [nonce, setNonce] = useState(0);
  const latest = useRef<string | null>(null);
  const fnRef = useRef(fn);
  useEffect(() => {
    fnRef.current = fn;
  });
  const tag = key === null ? null : `${nonce}#${key}`;

  useEffect(() => {
    latest.current = tag;
    if (tag === null) return;
    const t = setTimeout(() => {
      fnRef
        .current()
        .then((data) => latest.current === tag && setRes({ tag, data }))
        .catch((e) => latest.current === tag && setRes((r) => ({ tag, data: r.data, error: e instanceof ApiError ? e : new ApiError('unreachable', "Can't reach Attesta right now") })));
    }, delayMs);
    return () => clearTimeout(t);
  }, [tag, delayMs]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  if (tag === null) return { data: undefined, error: undefined, loading: false, reload };
  // while a new request runs, the previous data stays on screen (as before) and its error is cleared
  return { data: res.error && res.tag === tag ? undefined : res.data, error: res.tag === tag ? res.error : undefined, loading: res.tag !== tag, reload };
}

// ---------------------------------------------------------------- providers (direct GPU hosts)
export type ProviderStatus = 'pending' | 'bonded' | 'bonded_attested';

/** GET /v1/providers/:id (zyan90/attesta Market.publicProvider). */
export interface ApiProvider {
  id: string;
  source: string;
  trust_class: ApiTrustClass;
  region: string;
  listed: boolean;
  delist_reason: string | null;
  skus: Sku[];
  bond_usdg: string;
  bond_agreement_id: string | null;
  status: ProviderStatus;
  nodes: { node_id: string; sku: Sku; gpus: number; hardware_attested: boolean; last_attested_at: string | null }[];
  last_attested_at: string | null;
  last_heartbeat_at: string | null;
}

export interface ProviderNodeInput {
  node_id: string;
  sku: Sku;
  gpus: number;
  gpu_uuids: string[];
  price_net_usdg_per_gpu_hour: string;
  measurement: string;
}

export interface RegisterProviderRequest {
  payout_wallet: string;
  agent_key: string;
  trust_class: 'bonded_attested';
  region: string;
  nodes: ProviderNodeInput[];
}

/** One Bull bond transaction (POST /api/v1/templates performance_bond steps, passed through by Attesta). */
export interface BondStep {
  name?: string;
  ref?: string;
  transaction?: { chainId?: number | string; from?: string; to: string; data: string; value?: string | number };
}

export interface RegisterProviderResponse {
  provider: ApiProvider;
  bond_required_usdg: string;
  bond_transactions: BondStep[];
}

export const registerProvider = (key: string, body: RegisterProviderRequest) => request<RegisterProviderResponse>('POST', '/v1/providers/register', body, { key, idem: true });
export const confirmBond = (key: string, agreement_id: string) => request<ApiProvider>('POST', '/v1/providers/me/bond', { agreement_id }, { key, idem: true });
export const submitAttestation = (key: string, report: unknown, signature: string) => request<unknown>('POST', '/v1/providers/me/attestation', { report, signature }, { key });
export const getProvider = (id: string) => request<ApiProvider>('GET', `/v1/providers/${encodeURIComponent(id)}`);
export const devSendBond = (ref: string) => request<{ agreement_id: string }>('POST', '/dev/wallet/send-bond', { ref });

/** Short form of a long id, e.g. prv_9krkqSJb…943mg. */
export const shortId = (s: string) => (s.length > 14 ? `${s.slice(0, 8)}…${s.slice(-4)}` : s);
