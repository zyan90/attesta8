import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeAbiParameters, encodeEventTopics, type Hex } from 'viem';
import { STREAM_CREATED_ABI, forget, recall, remember, streamIdFromLogs, type KV } from './streamSent.ts';

const STREAMS = '0x80ad26c36aAcfC4b846B8B81AA2C7Acc762f9e39';
const ME = '0x1111111111111111111111111111111111111111';
const OTHER = '0x4444444444444444444444444444444444444444';
const PROVIDER = '0x2222222222222222222222222222222222222222';
const TX = ('0x' + 'ab'.repeat(32)) as Hex;
const mem = (): KV & { m: Map<string, string> } => {
  const m = new Map<string, string>();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const created = (id: bigint, payer: string, address = STREAMS) => ({
  address,
  topics: encodeEventTopics({ abi: STREAM_CREATED_ABI, eventName: 'StreamCreated', args: { id, payer: payer as Hex, payee: PROVIDER } }) as Hex[],
  data: encodeAbiParameters(
    [{ type: 'address' }, { type: 'address' }, { type: 'uint256' }, { type: 'uint64' }, { type: 'uint64' }],
    ['0x3333333333333333333333333333333333333333', '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168', 1_000_000n, 1n, 901n],
  ),
});

test('a createStream is remembered as pending the moment it is sent, so a retry reads it back instead of paying again', () => {
  const kv = mem();
  assert.equal(recall(kv, 'job_1', 'slice:0'), null);
  remember(kv, 'job_1', 'slice:0', { pending: TX, hashes: ['0x01', TX] });
  assert.deepEqual(recall(kv, 'job_1', 'slice:0'), { pending: TX, hashes: ['0x01', TX] });
  // once its id is read from the receipt, it is kept as a known stream until Attesta confirms it
  remember(kv, 'job_1', 'slice:0', { streamId: '42', hashes: ['0x01', TX] });
  assert.deepEqual(recall(kv, 'job_1', 'slice:0'), { streamId: '42', hashes: ['0x01', TX] });
  assert.equal(recall(kv, 'job_1', 'fee'), null, 'per stream key');
  assert.equal(recall(kv, 'job_2', 'slice:0'), null, 'per job');
  forget(kv, 'job_1', 'slice:0');
  assert.equal(recall(kv, 'job_1', 'slice:0'), null);
});

test('records in a shape this code did not write are ignored, and blocked storage never throws', () => {
  const kv = mem();
  const put = (v: string) => kv.setItem('attesta.stream.j.k', v);
  for (const bad of ['not json', 'null', '{}', '{"streamId":"42"}', '{"streamId":"4 2","hashes":[]}', '{"pending":"0x12","hashes":[]}', '{"pending":"' + TX + '","hashes":[1]}']) {
    put(bad);
    assert.equal(recall(kv, 'j', 'k'), null, bad);
  }
  const blocked: KV = { getItem: () => { throw new Error('SecurityError'); }, setItem: () => { throw new Error('QuotaExceeded'); }, removeItem: () => { throw new Error('SecurityError'); } };
  assert.doesNotThrow(() => remember(blocked, 'j', 'k', { pending: TX, hashes: [] }));
  assert.equal(recall(blocked, 'j', 'k'), null);
  assert.doesNotThrow(() => forget(blocked, 'j', 'k'));
  assert.equal(recall(undefined, 'j', 'k'), null);
});

test('the stream id comes only from a StreamCreated by this wallet on the Streams contract', () => {
  assert.equal(streamIdFromLogs([created(7n, ME)], STREAMS, ME), '7');
  assert.equal(streamIdFromLogs([created(7n, ME)], STREAMS, ME.toUpperCase().replace('0X', '0x') as Hex), '7', 'address case does not matter');
  assert.equal(streamIdFromLogs([created(7n, OTHER)], STREAMS, ME), undefined, 'another payer');
  assert.equal(streamIdFromLogs([created(7n, ME, OTHER)], STREAMS, ME), undefined, 'another contract');
  const transfer = { address: STREAMS, topics: ['0x' + 'dd'.repeat(32)] as Hex[], data: '0x' as Hex };
  assert.equal(streamIdFromLogs([transfer, created(9n, ME)], STREAMS, ME), '9', 'other events are skipped');
  assert.equal(streamIdFromLogs([], STREAMS, ME), undefined);
});
