import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeConfig, verifierDrift } from './configCheck.ts';

const PINS = { registry: '0xB2c9002fC057d5A7499b7402dB18DB44440b73C0', fees: '0x3F46c7Ab4bf94312e0b6223a1764c36078AcDE6A', subsidy: '0x52DB7bC46a2963FcD9D175EE4d285AcaF21cE766', panel: { size: 3, threshold: 2 } };
const GOOD = {
  chain_id: 4663,
  usdg: { address: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168', decimals: 6 },
  bull: { mode: 'http', stream: '0x80ad26c36aAcfC4b846B8B81AA2C7Acc762f9e39', selectors: { approve: '0x095ea7b3', create_stream: '0x7257808e' } },
  verifier: { registry: PINS.registry, fees: PINS.fees, subsidy: PINS.subsidy },
  tiers: [{ id: 'aggregated', fee_bps: 500 }],
  caps: { max_job_usdg: '1000', min_job_usdg: '10', interval_seconds: 900, max_gpus: 8 },
  panel: { size: 3, threshold: 2 },
};

test('a well-formed config passes unchanged and agrees with the pins', () => {
  assert.deepEqual(sanitizeConfig(GOOD), GOOD);
  assert.deepEqual(verifierDrift(GOOD, PINS), []);
});

test('malformed display fields are dropped so the build values apply; payment fields are never touched', () => {
  const bad = { ...GOOD, tiers: [{ id: 'vip', fee_bps: 1 }], caps: { max_job_usdg: 'lots', min_job_usdg: '10', interval_seconds: 900, max_gpus: 8 }, verifier: { registry: '0x1' }, panel: { size: 3, threshold: 5 }, usdg: { address: 'nope' } };
  const out = sanitizeConfig(bad) as Record<string, unknown>;
  assert.equal(out.tiers, undefined);
  assert.equal(out.caps, undefined);
  assert.equal(out.verifier, undefined);
  assert.equal(out.panel, undefined);
  assert.deepEqual(out.usdg, { address: 'nope' }, 'left for resolveContracts to refuse');
  assert.equal(sanitizeConfig(null), null);
  assert.equal((sanitizeConfig({ ...GOOD, caps: { ...GOOD.caps, min_job_usdg: '2000' } }) as Record<string, unknown>).caps, undefined, 'min above max');
});

test('verifier drift is reported, case-insensitively, and a chain without a verifier is fine', () => {
  assert.deepEqual(verifierDrift({ ...GOOD, verifier: { ...GOOD.verifier, registry: GOOD.verifier.registry.toLowerCase() } }, PINS), []);
  const d = verifierDrift({ ...GOOD, verifier: { ...GOOD.verifier, fees: '0x' + '1'.repeat(40) }, panel: { size: 5, threshold: 3 } }, PINS);
  assert.equal(d.length, 2);
  assert.match(d[0]!, /verifier fees/);
  assert.match(d[1]!, /3 of 5/);
  assert.deepEqual(verifierDrift({ ...GOOD, verifier: null, panel: undefined }, PINS), []);
  assert.deepEqual(verifierDrift(null, PINS), []);
});
