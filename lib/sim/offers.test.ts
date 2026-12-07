import { test } from 'node:test';
import assert from 'node:assert/strict';
import { choicesFromOffers, pickOffer } from './offers.ts';

const OFFERS = [
  { sku: 'H100', gpus: 1, trust_class: 'aggregated', price_usdg_per_gpu_hour: '3.45072' },
  { sku: 'H100', gpus: 1, trust_class: 'aggregated', price_usdg_per_gpu_hour: '3.1' },
  { sku: 'H100', gpus: 8, trust_class: 'aggregated', price_usdg_per_gpu_hour: '2.9' },
  { sku: 'H200', gpus: 2, trust_class: 'bonded_attested', price_usdg_per_gpu_hour: '4' },
  { sku: 'RTX4090', gpus: 1, trust_class: 'aggregated', price_usdg_per_gpu_hour: '0.37128' },
];

test('the offer must have exactly the requested gpu count', () => {
  assert.equal(pickOffer(OFFERS, 'H100', 1)?.price_usdg_per_gpu_hour, '3.1');
  assert.equal(pickOffer(OFFERS, 'H100', 8)?.price_usdg_per_gpu_hour, '2.9');
  assert.equal(pickOffer(OFFERS, 'H100', 2), null);
  assert.equal(pickOffer(OFFERS, 'H200', 2), null, 'only aggregated offers are quoted here');
});

test('gpu choices come from what is on offer', () => {
  assert.deepEqual(choicesFromOffers(OFFERS), { H100: [1, 8], RTX4090: [1] });
  assert.deepEqual(choicesFromOffers([]), {});
});
