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

async function request<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
  if (!API_BASE) throw new ApiError('unreachable', 'NEXT_PUBLIC_API_BASE is not set');
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  let res: Response;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers: body === undefined ? { accept: 'application/json' } : { accept: 'application/json', 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: ctl.signal,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError('unreachable', "Can't reach Attesta right now");
  } finally {
    clearTimeout(timer);
  }
  let json: any = null;
  try {
    json = await res.json();
  } catch {
    /* empty or non-JSON body */
  }
  if (!res.ok) {
    if (res.status >= 500) throw new ApiError('unreachable', "Can't reach Attesta right now", res.status);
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

/** Run an API call when `key` changes, after `delayMs`. Old answers are ignored. */
export function useApi<T>(key: string | null, fn: () => Promise<T>, delayMs = 0) {
  const [state, setState] = useState<{ data?: T; error?: ApiError; loading: boolean }>({ loading: key !== null });
  const [nonce, setNonce] = useState(0);
  const run = useRef(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;

  useEffect(() => {
    if (key === null) {
      setState({ loading: false });
      return;
    }
    const id = ++run.current;
    setState((s) => ({ data: s.data, loading: true }));
    const t = setTimeout(() => {
      fnRef
        .current()
        .then((data) => id === run.current && setState({ data, loading: false }))
        .catch((e) => id === run.current && setState({ error: e instanceof ApiError ? e : new ApiError('unreachable', "Can't reach Attesta right now"), loading: false }));
    }, delayMs);
    return () => clearTimeout(t);
  }, [key, nonce, delayMs]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { ...state, reload };
}

/** Short form of a long id, e.g. prv_9krkqSJb…943mg. */
export const shortId = (s: string) => (s.length > 14 ? `${s.slice(0, 8)}…${s.slice(-4)}` : s);
