import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CANCEL_SELECTOR, MAX_BULL_FEE_WEI, checkCancel, checkStep, streamExpect, type StreamExpect } from './fundChecks.ts';
import type { BullStep } from './api.ts';
import type { Contracts } from './chain.ts';

// the mainnet pins (lib/chain.ts BUILD_CONTRACTS), repeated so this test loads without the build env
const C: Contracts = { usdg: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168', bullStreams: '0x80ad26c36aAcfC4b846B8B81AA2C7Acc762f9e39', createStreamSelector: '0x7257808e', approveSelector: '0x095ea7b3' };
const CHAIN = { id: 4663, name: 'Robinhood Chain' };

const ME = '0x1111111111111111111111111111111111111111';
const PROVIDER = '0x2222222222222222222222222222222222222222';
const EXECUTOR = '0x3333333333333333333333333333333333333333';
const w = (v: bigint | string) => (typeof v === 'bigint' ? v.toString(16) : v.toLowerCase().replace(/^0x/, '')).padStart(64, '0');
const FEE = 1_500_000_000_000_000n; // 0.0015 ETH

function create(o: { payee?: string; arbiter?: string; amount?: bigint; duration?: bigint; feeWord?: bigint; value?: bigint } = {}): BullStep {
  const data = C.createStreamSelector + w(o.payee ?? PROVIDER) + w(o.arbiter ?? EXECUTOR) + w(C.usdg) + w(o.amount ?? 2_500_000n) + w(0n) + w(o.duration ?? 900n) + w(0x120n) + w(o.feeWord ?? FEE) + w(9_999_999_999n);
  return { name: 'createStream', transaction: { chainId: CHAIN.id, from: ME, to: C.bullStreams, value: String(o.value ?? FEE), data } };
}
const provider: StreamExpect = { buyer: ME, payee: PROVIDER, kind: 'provider', intervalSeconds: 900, plannedIntervals: 6 };
const fee: StreamExpect = { ...provider, kind: 'fee' };
const ok = (s: BullStep, e: StreamExpect = provider) => checkStep(s, ME, '2.5', C, e, CHAIN);
const refuses = (s: BullStep, re: RegExp, e: StreamExpect = provider) => assert.throws(() => checkStep(s, ME, '2.5', C, e, CHAIN), re);

test('a createStream that matches the job passes', () => {
  ok(create());
  ok(create({ duration: 5400n }), fee); // a fee stream may cover all planned intervals
});

test('createStream: payee, arbiter, duration and ETH fee are checked', () => {
  refuses(create({ payee: '0x4444444444444444444444444444444444444444' }), /payee this job lists/);
  refuses(create({ payee: ME }), /own wallet/, { ...provider, payee: ME });
  refuses(create({ arbiter: ME }), /arbiter/);
  refuses(create({ arbiter: PROVIDER }), /arbiter/);
  refuses(create({ arbiter: '0x0000000000000000000000000000000000000000' }), /arbiter/);
  refuses(create({ duration: 1800n }), /duration/); // a provider stream is exactly one interval
  refuses(create({ duration: 6300n }), /duration/, fee); // more than the planned 6 intervals
  refuses(create({ duration: 1000n }), /duration/, fee); // not whole intervals
  refuses(create({ value: FEE + 1n }), /Timotheia fee the stream states/);
  refuses(create({ value: MAX_BULL_FEE_WEI + 1n, feeWord: MAX_BULL_FEE_WEI + 1n }), /far higher/);
  refuses(create({ amount: 2_500_001n }), /amount/);
});

test('streamExpect reads the payee and kind the job lists for the action', () => {
  const job = { buyer: ME, interval_seconds: 900, planned_intervals: 6, streams: [{ key: 'fee', kind: 'fee' as const, payee: EXECUTOR }, { key: 'slice:0', kind: 'provider' as const, payee: PROVIDER }] };
  assert.deepEqual(streamExpect(job, { kind: 'fund', stream_key: 'slice:0', why: '' }), provider);
  assert.throws(() => streamExpect(job, { kind: 'fund', stream_key: 'slice:9', why: '' }), /does not list/);
});

test('cancel must be cancel(streamId) on Bull Streams, without ETH', () => {
  const data = CANCEL_SELECTOR + w(42n);
  checkCancel({ chainId: CHAIN.id, to: C.bullStreams, data, value: '0' }, '42', C, CHAIN);
  assert.throws(() => checkCancel({ to: C.bullStreams, data: CANCEL_SELECTOR + w(43n) }, '42', C, CHAIN), /not a cancel of your stream/);
  assert.throws(() => checkCancel({ to: C.bullStreams, data: C.createStreamSelector + w(42n) }, '42', C, CHAIN), /not a cancel of your stream/);
  assert.throws(() => checkCancel({ to: C.usdg, data }, '42', C, CHAIN), /Unexpected cancel/);
  assert.throws(() => checkCancel({ to: C.bullStreams, data, value: '1' }, '42', C, CHAIN), /carries ETH/);
});
