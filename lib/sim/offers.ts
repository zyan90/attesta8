// Which GPU choices can actually be quoted. Attesta matches a quote to an offer with exactly the requested
// GPU count on one node (zyan90/attesta src/engine/market.ts offers(): n.gpus === q.gpus), so a count no
// offer has always ends in inventory_unavailable.

export interface OfferLite {
  sku: string;
  gpus: number;
  trust_class?: string;
  price_usdg_per_gpu_hour: string;
}

/** The cheapest aggregated offer for exactly this SKU and GPU count, or null. */
export function pickOffer<T extends OfferLite>(offers: readonly T[], sku: string, gpus: number): T | null {
  let best: T | null = null;
  for (const o of offers) {
    if (o.sku !== sku || o.gpus !== gpus || (o.trust_class && o.trust_class !== 'aggregated')) continue;
    if (!best || Number(o.price_usdg_per_gpu_hour) < Number(best.price_usdg_per_gpu_hour)) best = o;
  }
  return best;
}

/** GPU counts on offer per SKU, ascending, from GET /v1/offers. */
export function choicesFromOffers(offers: readonly OfferLite[]): Record<string, number[]> {
  const out: Record<string, number[]> = {};
  for (const o of offers) {
    if (o.trust_class && o.trust_class !== 'aggregated') continue;
    if (!Number.isInteger(o.gpus) || o.gpus < 1) continue;
    const list = (out[o.sku] ??= []);
    if (!list.includes(o.gpus)) list.push(o.gpus);
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a - b);
  return out;
}
