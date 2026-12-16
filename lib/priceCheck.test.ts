import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceBadge, priceLine, type ApiPriceCheck } from './priceCheck.ts';

const pc = (o: Partial<ApiPriceCheck> = {}): ApiPriceCheck => ({
  source: 'flopx',
  status: 'fair',
  gpu: 'RTX4090',
  quoted_price: '0.357',
  index_price: 0.3788,
  vs_index_pct: -5.75,
  tolerance_pct: 10,
  flopx_verdict: 'cheaper-than-most',
  thin: false,
  flopx_updated_at: '2026-12-16T06:20:00.000Z',
  checked_at: '2026-12-16T06:21:00.000Z',
  response_hash: 'x',
  mode: 'flag',
  ...o,
});

test('badge: fair, above index with the percentage, nothing when unavailable or skipped', () => {
  assert.deepEqual(priceBadge(pc()), { label: 'Fair price', title: 'FLOPX index $0.3788 per GPU-hour (-5.8%)', above: false });
  const up = priceBadge(pc({ status: 'above_index', quoted_price: '3.5', index_price: 2.8, vs_index_pct: 25 }))!;
  assert.equal(up.label, 'Above index +25%');
  assert.equal(up.title, 'FLOPX index $2.8 per GPU-hour (+25%)');
  assert.equal(priceBadge(pc({ status: 'unavailable', index_price: null, vs_index_pct: null })), null);
  assert.equal(priceBadge(pc({ status: 'skipped', index_price: null, vs_index_pct: null })), null);
  assert.equal(priceBadge(null), null);
  assert.equal(priceBadge(undefined), null);
});

test('job line: the pre-funding check first, then the quote check; nothing when skipped', () => {
  assert.equal(
    priceLine({ quote: pc(), pre_funding: pc({ status: 'above_index', index_price: 0.3, vs_index_pct: 19 }) }),
    'Price check before funding: 0.357 USDG per GPU-hour vs FLOPX index $0.3 (+19%), above the index.',
  );
  assert.equal(priceLine({ quote: pc(), pre_funding: null }), 'Price check at quote time: 0.357 USDG per GPU-hour vs FLOPX index $0.3788 (-5.8%), fair.');
  assert.match(priceLine({ quote: null, pre_funding: pc({ status: 'unavailable', index_price: null, vs_index_pct: null }) })!, /unavailable/);
  assert.equal(priceLine({ quote: null, pre_funding: pc({ status: 'skipped' }) }), null);
  assert.equal(priceLine(null), null);
});
