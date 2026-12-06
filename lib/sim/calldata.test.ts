import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toEventSelector } from 'viem';
import { checkSimStep, PRACTICE_EXECUTOR, bullFeeWei, type SimStep } from './calldata.ts';

const C = {
  usdg: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168',
  bullStreams: '0x80ad26c36aAcfC4b846B8B81AA2C7Acc762f9e39',
  createStreamSelector: '0x7257808e',
  approveSelector: '0x095ea7b3',
};
const ME = '0x1111111111111111111111111111111111111111';
const PAYEE = '0x5354554e544d414e00000000000000000000a77e';
const pad = (v: string) => v.replace(/^0x/, '').toLowerCase().padStart(64, '0');
const hex = (n: bigint | number) => `0x${BigInt(n).toString(16)}`;
const AMOUNT = 492_960n; // 0.49296 USDG
const FEE = 20_000_000_000_000n;

const approve = (spender = C.bullStreams, amount = AMOUNT, value = '0'): SimStep => ({
  name: 'approve',
  transaction: { chainId: 4663, from: ME, to: C.usdg, value, data: C.approveSelector + pad(spender) + pad(hex(amount)) },
});
const create = (o: { payee?: string; arbiter?: string; token?: string; amount?: bigint; start?: bigint; duration?: number; value?: bigint } = {}): SimStep => ({
  name: 'createStream',
  transaction: {
    chainId: 4663,
    from: ME,
    to: C.bullStreams,
    value: (o.value ?? FEE).toString(),
    data:
      C.createStreamSelector +
      [o.payee ?? PAYEE, o.arbiter ?? PRACTICE_EXECUTOR, o.token ?? C.usdg, hex(o.amount ?? AMOUNT), hex(o.start ?? 0n), hex(o.duration ?? 10_800), hex(288), hex(FEE), hex(1_765_000_000), '0x0']
        .map(pad)
        .join(''),
  },
});
const want = { chainId: 4663, from: ME, amountRaw: AMOUNT, payee: PAYEE, durationSeconds: 10_800 };

test('StreamCreated topic matches the event signature', () => {
  assert.equal(
    toEventSelector('StreamCreated(uint256,address,address,address,address,uint256,uint64,uint64)'),
    '0x11329d7d55d43657768c9720255d640f43a18c79f1564b25e33492456fe95cc8',
  );
});

test('a correct approve and createStream pass and say what was checked', () => {
  assert.ok(checkSimStep(approve(), want, C).includes('spender is bull streams'));
  const done = checkSimStep(create(), want, C);
  assert.ok(done.includes('eth attached = bull fee'));
  assert.ok(done.includes('payee matches the job'));
  assert.equal(bullFeeWei(create()), FEE);
});

test('approve: wrong spender, too much, eth attached, wrong token, wrong chain, wrong sender', () => {
  assert.throws(() => checkSimStep(approve('0x2222222222222222222222222222222222222222'), want, C), /spender/);
  assert.throws(() => checkSimStep(approve(C.bullStreams, AMOUNT + 1n), want, C), /larger/);
  assert.throws(() => checkSimStep(approve(C.bullStreams, AMOUNT, '1'), want, C), /eth/);
  const s = approve();
  assert.throws(() => checkSimStep({ ...s, transaction: { ...s.transaction, to: PAYEE } }, want, C), /usdg approve/);
  assert.throws(() => checkSimStep({ ...s, transaction: { ...s.transaction, chainId: 1 } }, want, C), /chain/);
  assert.throws(() => checkSimStep({ ...s, transaction: { ...s.transaction, from: PAYEE } }, want, C), /practice wallet/);
});

test('createStream: each field that differs is refused', () => {
  assert.throws(() => checkSimStep(create({ token: PAYEE }), want, C), /usdg/);
  assert.throws(() => checkSimStep(create({ amount: AMOUNT + 1n }), want, C), /amount/);
  assert.throws(() => checkSimStep(create({ start: 5n }), want, C), /start/);
  assert.throws(() => checkSimStep(create({ payee: ME }), want, C), /payee/);
  assert.throws(() => checkSimStep(create({ arbiter: ME }), want, C), /arbiter/);
  assert.throws(() => checkSimStep(create({ duration: 900 }), want, C), /duration/);
  assert.throws(() => checkSimStep(create({ value: FEE + 1n }), want, C), /bull fee/);
  const s = create();
  assert.throws(() => checkSimStep({ ...s, transaction: { ...s.transaction, to: C.usdg } }, want, C), /createStream/);
  assert.throws(() => checkSimStep({ ...s, transaction: { ...s.transaction, data: s.transaction.data.slice(0, 200) } }, want, C), /short/);
  assert.throws(() => checkSimStep({ ...s, name: 'transfer' }, want, C), /unexpected step/);
});
