import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEMO, addresses, attesta, block, describe, labelOf, setupSteps, stepsOf, tx, txsOf } from './index.ts';

test('the recording is Attesta Testnet with four judged scenarios', () => {
  assert.equal(DEMO.chain.id, 31337);
  assert.equal(DEMO.chain.name, 'Attesta Testnet');
  assert.deepEqual(
    DEMO.scenarios.map((s) => [s.id, s.verdict.state]),
    [
      ['honest', 'match'],
      ['overcharge', 'mismatch'],
      ['gpu-swap', 'mismatch'],
      ['no-buyer-report', 'insufficient_evidence'],
    ],
  );
  for (const s of DEMO.scenarios) assert.ok(s.verdict.recomputedFromLogs, `${s.id} verdict recomputed from logs`);
});

test('mismatches name the provider on the right field', () => {
  const dev = (id: string) => DEMO.scenarios.find((s) => s.id === id)!.verdict.fields.filter((f) => f.result === 'mismatch');
  assert.deepEqual(dev('overcharge').map((f) => [f.field, f.deviating.provider, f.deviating.buyer]), [['price', true, false]]);
  assert.deepEqual(dev('gpu-swap').map((f) => [f.field, f.deviating.provider, f.deviating.buyer]), [['gpu_uuid_set', true, false]]);
});

test('every step points at recorded, successful transactions in recorded blocks', () => {
  assert.ok(setupSteps().length > 0);
  for (const s of DEMO.steps) {
    assert.ok(s.txs.length > 0, `${s.label} has transactions`);
    for (const h of s.txs) {
      const t = tx(h);
      assert.ok(t, `${h} recorded`);
      assert.equal(t.status, 'success');
      assert.ok(block(t.block)?.transactions.includes(t.hash), `${h} in block ${t.block}`);
    }
  }
  for (const sc of DEMO.scenarios) {
    const last = stepsOf(sc.id).at(-1)!.txs.at(-1)!;
    assert.ok(tx(last)!.logs.some((l) => l.event === 'VerdictFinalized'), `${sc.id} ends with the verdict`);
  }
});

test('blocks are numbered in order and every transaction is in one', () => {
  DEMO.blocks.forEach((b, i) => assert.equal(b.number, i));
  const inBlocks = DEMO.blocks.flatMap((b) => b.transactions);
  assert.equal(inBlocks.length, DEMO.transactions.length);
});

test('addresses, labels and history', () => {
  const reg = DEMO.contracts.AttestaRegistry!;
  assert.equal(labelOf(reg.toUpperCase().replace('0X', '0x')), 'AttestaRegistry');
  assert.ok(addresses().includes(reg.toLowerCase() as `0x${string}`));
  assert.ok(txsOf(reg).length >= 20, 'the registry has the job transactions');
  for (const a of addresses()) assert.equal(a, a.toLowerCase());
});

test('amounts and event lines read in whole tokens', () => {
  assert.equal(attesta('3000000000000000000000000'), '3,000,000 ATTESTA');
  assert.equal(attesta('1400000000000000000000'), '1,400 ATTESTA');
  assert.equal(attesta('1500000000000000000'), '1.5 ATTESTA');
  const deposit = DEMO.transactions.flatMap((t) => t.logs).find((l) => l.event === 'DepositLocked')!;
  assert.equal(describe(deposit), '3,000,000 ATTESTA locked as the marketplace deposit (refundable)');
});

test('the slim facts the browser loads match the recording', async () => {
  const { FACTS } = await import('./facts.ts');
  assert.deepEqual(FACTS.chain, { id: DEMO.chain.id, name: DEMO.chain.name });
  assert.equal(FACTS.registry, DEMO.contracts.AttestaRegistry);
  assert.equal(FACTS.marketplace, DEMO.accounts.deployer);
  assert.equal(FACTS.buyer, DEMO.accounts.buyer);
  assert.equal(FACTS.agent, DEMO.accounts.agent);
  assert.equal(FACTS.headTimestamp, DEMO.blocks.at(-1)!.timestamp);
  assert.deepEqual(FACTS.node, DEMO.transactions.find((t) => t.call.fn === 'registerNode')!.call.args![0]);
  assert.deepEqual(
    FACTS.scenarios.map((s) => ({ ...s })),
    DEMO.scenarios.map((s) => ({ id: s.id, title: s.title, verdictTx: stepsOf(s.id).at(-1)!.txs.at(-1) })),
  );
});
