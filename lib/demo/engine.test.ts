import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO } from './index.ts';
import { HONEST, PRESETS, STATE_NAME, fieldsOf, runRental } from './engine.ts';
import { reportDigest } from './twin/hashes.ts';

test('each preset gives the verdict the real contracts stored in the recording', () => {
  for (const s of DEMO.scenarios) {
    const run = runRental(PRESETS[s.id]!, 1);
    assert.equal(STATE_NAME[run.verdict.state], s.verdict.state, `${s.id} state`);
    assert.deepEqual(fieldsOf(run.verdict), s.verdict.fields, `${s.id} fields`);
    assert.deepEqual({ provider: !!(run.verdict.missing & 1), buyer: !!(run.verdict.missing & 2) }, s.verdict.missing, `${s.id} missing`);
    assert.equal(run.preset, s.id);
  }
});

test('visitor choices change the verdict the way the policy says', () => {
  const v = (c: Partial<typeof HONEST>) => runRental({ ...HONEST, ...c }, 2).verdict;
  const field = (c: Partial<typeof HONEST>, f: string) => fieldsOf(v(c)).find((x) => x.field === f)!;
  assert.equal(STATE_NAME[v({ hours: 4 }).state], 'match');
  // the reported price must equal the listing
  assert.equal(field({ providerPriceMicro: 2_500_000n }, 'price').result, 'mismatch');
  assert.ok(field({ providerPriceMicro: 2_500_000n }, 'price').deviating.provider);
  // billing 60 s extra is inside the tolerance (60 s or 2%); 30 minutes is not
  assert.equal(field({ providerExtraMin: 1 }, 'billed_seconds').result, 'match');
  assert.equal(field({ providerExtraMin: 30 }, 'billed_seconds').result, 'mismatch');
  assert.equal(field({ providerModel: 'H200' }, 'gpu_model').result, 'mismatch');
  // the buyer measured low uptime: below the 98% minimum the rental fails on uptime
  assert.equal(STATE_NAME[v({ buyerUptimeBps: 9_000 }).state], 'mismatch');
  assert.equal(STATE_NAME[v({ providerReports: false, buyerReports: false }).state], 'insufficient_evidence');
  assert.equal(runRental({ ...HONEST, hours: 2 }, 3).preset, null);
});

test('calls: commits hold the digest of the report revealed later, and a missing side means finalize', () => {
  const run = runRental(HONEST, 4);
  assert.deepEqual(run.calls.map((c) => c.fn), ['registerJob', 'closeJob', 'commit', 'commit', 'reveal', 'reveal']);
  assert.equal(run.calls[2]!.args[2], reportDigest(run.reports.provider!));
  assert.equal(run.calls[3]!.args[2], reportDigest(run.reports.buyer!));
  for (let i = 1; i < run.calls.length; i++) assert.ok(run.calls[i]!.at >= run.calls[i - 1]!.at, 'times move forward');
  assert.ok(run.calls[0]!.at > DEMO.blocks.at(-1)!.timestamp, 'after the recording');
  const lone = runRental({ ...HONEST, buyerReports: false }, 5);
  assert.equal(lone.calls.at(-1)!.fn, 'finalize');
  assert.equal(lone.calls.at(-1)!.args[3], 1);
});

test('fresh salts hide the reports: the same rental commits different digests', () => {
  const a = runRental(HONEST, 6);
  const b = runRental(HONEST, 6);
  assert.notEqual(a.calls[2]!.args[2], b.calls[2]!.args[2]);
  assert.deepEqual(a.verdict, b.verdict);
});

test('the page behaviours: fair matches, each cheat fails on its own field, a silent buyer leaves evidence short', async () => {
  const { BEHAVIORS, choiceFor } = await import('./engine.ts');
  const failing = (id: string) => fieldsOf(runRental(choiceFor(id, true), 7).verdict).filter((f) => f.result === 'mismatch').map((f) => f.field);
  assert.deepEqual(failing('fair'), []);
  assert.deepEqual(failing('overcharge'), ['price']);
  assert.deepEqual(failing('gpu-swap'), ['gpu_uuid_set']);
  assert.deepEqual(failing('fake-model'), ['gpu_model']);
  assert.deepEqual(failing('downtime'), ['uptime']);
  assert.ok(failing('extra-time').includes('billed_seconds'));
  assert.equal(BEHAVIORS.length, 6);
  assert.equal(runRental(choiceFor('fair', false), 7).preset, 'no-buyer-report');
  assert.equal(runRental(choiceFor('overcharge', true), 7).preset, 'overcharge');
});
