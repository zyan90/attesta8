'use client';

// The GPU products on sale, from the API's public GET /v1/skus. H100 and H200 are the fallback when the
// API cannot be reached, answers with something unusable, or NEXT_PUBLIC_API_MOCK is on.
// RTX4090 is the API's optional test GPU (ENABLE_TEST_SKU=1 on the API): shown as "RTX 4090 (test)", 24 GB.
import { useEffect, useState } from 'react';
import { API_BASE, MOCK } from './config';

/** One row of GET /v1/skus (zyan90/attesta Market.skus). */
export interface SkuInfo {
  id: string;
  vram_gb: number;
  gpus_min: number;
  gpus_max: number;
  /** offers listed for this SKU right now (GET /v1/skus `available`; absent on older APIs) */
  available?: number;
}

export const FALLBACK_SKUS: SkuInfo[] = [
  { id: 'H100', vram_gb: 80, gpus_min: 1, gpus_max: 8 },
  { id: 'H200', vram_gb: 141, gpus_min: 1, gpus_max: 8 },
];

const TEST_SKU = 'RTX4090';

/** Display name: "RTX 4090 (test)" for the test GPU, otherwise the id (H100, H200). */
export function skuLabel(id: string): string {
  return id === TEST_SKU ? 'RTX 4090 (test)' : id;
}

/** VRAM per GPU, e.g. "80 GB". */
export function skuVram(id: string, skus: SkuInfo[]): string {
  const gb = id === TEST_SKU ? 24 : skus.find((s) => s.id === id)?.vram_gb ?? FALLBACK_SKUS.find((s) => s.id === id)?.vram_gb;
  return gb ? `${gb} GB` : '';
}

/** "H100 and H200", "H100, H200 and RTX 4090 (test)". */
export function skuNames(skus: SkuInfo[], joiner: 'and' | 'or' = 'and'): string {
  const n = skus.map((s) => skuLabel(s.id));
  return n.length > 1 ? `${n.slice(0, -1).join(', ')} ${joiner} ${n[n.length - 1]}` : n.join('');
}

/** Validate the API's answer; anything unusable gives the fallback. Pure, for tests. */
export function parseSkus(body: unknown): SkuInfo[] {
  const rows = (body as { skus?: unknown })?.skus;
  if (!Array.isArray(rows)) return FALLBACK_SKUS;
  const out: SkuInfo[] = [];
  for (const r of rows as Record<string, unknown>[]) {
    const id = typeof r?.id === 'string' && /^[A-Z0-9]{2,16}$/.test(r.id) ? r.id : null;
    const vram = Number(r?.vram_gb);
    const min = Number(r?.gpus_min ?? 1);
    const max = Number(r?.gpus_max ?? 1);
    if (!id || out.some((s) => s.id === id) || !Number.isInteger(min) || !Number.isInteger(max) || min < 1 || max < min || max > 64) continue;
    const available = Number(r?.available);
    out.push({ id, vram_gb: id === TEST_SKU ? 24 : Number.isFinite(vram) && vram > 0 ? vram : 0, gpus_min: min, gpus_max: max, ...(Number.isInteger(available) && available >= 0 ? { available } : {}) });
  }
  return out.length ? out : FALLBACK_SKUS;
}

let cached: Promise<SkuInfo[]> | null = null;

/** GET /v1/skus once per page load; the fallback in mock mode, without an API, or on any error. */
export function fetchSkus(f: typeof fetch = fetch): Promise<SkuInfo[]> {
  if (MOCK || !API_BASE) return Promise.resolve(FALLBACK_SKUS);
  cached ??= f(`${API_BASE}/v1/skus`, { headers: { accept: 'application/json' } })
    .then(async (r) => (r.ok ? parseSkus(await r.json()) : FALLBACK_SKUS))
    .catch(() => FALLBACK_SKUS);
  return cached;
}

/** React: the SKUs on sale (the fallback until the API answers) and whether the answer is in. */
export function useSkus(): { skus: SkuInfo[]; loaded: boolean } {
  const [state, setState] = useState<{ skus: SkuInfo[]; loaded: boolean }>({ skus: FALLBACK_SKUS, loaded: MOCK || !API_BASE });
  useEffect(() => {
    let live = true;
    void fetchSkus().then((skus) => live && setState({ skus, loaded: true }));
    return () => {
      live = false;
    };
  }, []);
  return state;
}

/** Offers per SKU right now; null when unknown (mock mode, no API, or no answer). */
export type SkuCounts = Record<string, number> | null;

let countsCached: Promise<SkuCounts> | null = null;

/**
 * Offers per SKU, once per page load: from GET /v1/skus `available` when the API sends it, otherwise one
 * GET /v1/offers per SKU (all GPU counts), made together and only once. Unknown (null) on any failure.
 */
export function fetchSkuCounts(f: typeof fetch = fetch): Promise<SkuCounts> {
  if (MOCK || !API_BASE) return Promise.resolve(null);
  countsCached ??= fetchSkus(f).then(async (skus) => {
    if (skus.every((s) => s.available !== undefined)) return Object.fromEntries(skus.map((s) => [s.id, s.available!]));
    try {
      const counts = await Promise.all(
        skus.map(async (s) => {
          const r = await f(`${API_BASE}/v1/offers?sku=${encodeURIComponent(s.id)}&limit=100`, { headers: { accept: 'application/json' } });
          const body = r.ok ? ((await r.json()) as { offers?: unknown }) : null;
          if (!Array.isArray(body?.offers)) throw new Error('offers unavailable');
          return [s.id, body.offers.length] as const;
        }),
      );
      return Object.fromEntries(counts);
    } catch {
      return null;
    }
  });
  return countsCached;
}

/** React: offers per SKU (null until known, or when unknown). */
export function useSkuCounts(): SkuCounts {
  const [counts, setCounts] = useState<SkuCounts>(null);
  useEffect(() => {
    let live = true;
    void fetchSkuCounts().then((c) => live && setCounts(c));
    return () => {
      live = false;
    };
  }, []);
  return counts;
}

/** For server-rendered pages: the SKU names, H100 and H200 until the API answers. */
export function SkuNames({ joiner = 'and', sep }: { joiner?: 'and' | 'or'; sep?: string }) {
  const { skus } = useSkus();
  return <>{sep ? skus.map((s) => skuLabel(s.id)).join(sep) : skuNames(skus, joiner)}</>;
}
