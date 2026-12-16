// The FLOPX price check the API attaches to offers, quotes and jobs (zyan90/attesta docs/price-index.md).
// Shown as a pill on offers and the booking page, and as one line on the job page. Information only.

export interface ApiPriceCheck {
  source: 'flopx';
  status: 'fair' | 'above_index' | 'unavailable' | 'skipped';
  gpu: string | null;
  quoted_price: string;
  index_price: number | null;
  vs_index_pct: number | null;
  tolerance_pct: number;
  flopx_verdict: string | null;
  thin: boolean | null;
  flopx_updated_at: string | null;
  checked_at: string;
  response_hash: string | null;
  mode: 'off' | 'flag' | 'block';
  reason?: string;
}

export interface PriceChecks {
  quote: ApiPriceCheck | null;
  pre_funding: ApiPriceCheck | null;
}

const usd = (n: number) => `$${n.toFixed(n < 1 ? 4 : 2).replace(/0+$/, '').replace(/\.$/, '')}`;
const pct = (n: number) => `${n > 0 ? '+' : ''}${Number(n.toFixed(1))}%`;

/** "Fair price" or "Above index +N%"; null (no badge) when the check is unavailable, skipped or missing. */
export function priceBadge(c: ApiPriceCheck | null | undefined): { label: string; title: string; above: boolean } | null {
  if (!c || c.index_price == null || c.vs_index_pct == null) return null;
  if (c.status !== 'fair' && c.status !== 'above_index') return null;
  const title = `FLOPX index ${usd(c.index_price)} per GPU-hour (${pct(c.vs_index_pct)})`;
  return c.status === 'fair' ? { label: 'Fair price', title, above: false } : { label: `Above index ${pct(c.vs_index_pct)}`, title, above: true };
}

/** One line for the job page: the check stored before funding (or at quote time). */
export function priceLine(checks: PriceChecks | null | undefined): string | null {
  const c = checks?.pre_funding ?? checks?.quote;
  if (!c || c.status === 'skipped') return null;
  if (c.status === 'unavailable' || c.index_price == null || c.vs_index_pct == null) return 'Price check: the FLOPX index was unavailable when this job was funded.';
  const when = c === checks?.pre_funding ? 'before funding' : 'at quote time';
  const verdict = c.status === 'fair' ? 'fair' : 'above the index';
  return `Price check ${when}: ${c.quoted_price} USDG per GPU-hour vs FLOPX index ${usd(c.index_price)} (${pct(c.vs_index_pct)}), ${verdict}.`;
}
