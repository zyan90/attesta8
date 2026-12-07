import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { checkRegisterBody, failureKind, fetchWithRetry, rateLimiter, registerMessage } from './register.ts';

const signed = async (issued = new Date().toISOString()) => {
  const a = privateKeyToAccount(generatePrivateKey());
  return { account: a.address, issued, signature: await a.signMessage({ message: registerMessage(a.address, issued) }) };
};

test('a fresh, correctly signed sign-up passes', async () => {
  const r = await checkRegisterBody(await signed());
  assert.equal(r.ok, true);
});

test('bad shapes are refused', async () => {
  const good = await signed();
  for (const bad of [null, [], 'x', {}, { ...good, extra: 1 }, { account: good.account, issued: good.issued }]) {
    assert.equal((await checkRegisterBody(bad)).ok, false, JSON.stringify(bad));
  }
  assert.equal((await checkRegisterBody({ ...good, account: '0x1234' })).ok, false);
  assert.equal((await checkRegisterBody({ ...good, issued: 'yesterday' })).ok, false);
  assert.equal((await checkRegisterBody({ ...good, signature: '0xdead' })).ok, false);
});

test('an old or future issued time is refused', async () => {
  const now = Date.now();
  const old = await signed(new Date(now - 11 * 60_000).toISOString());
  assert.equal((await checkRegisterBody(old, now)).ok, false);
  const future = await signed(new Date(now + 5 * 60_000).toISOString());
  assert.equal((await checkRegisterBody(future, now)).ok, false);
});

test('a signature over another message or by another key is refused', async () => {
  const a = await signed();
  const b = await signed(a.issued);
  assert.equal((await checkRegisterBody({ ...a, signature: b.signature })).ok, false);
  const other = new Date(Date.parse(a.issued) - 1000).toISOString();
  assert.equal((await checkRegisterBody({ ...a, issued: other })).ok, false);
});

test('the rate limiter allows the limit per window, per key', () => {
  const allow = rateLimiter(2, 1000);
  assert.equal(allow('a', 0), true);
  assert.equal(allow('a', 1), true);
  assert.equal(allow('a', 2), false);
  assert.equal(allow('b', 2), true);
  assert.equal(allow('a', 1001), true);
});

test('a fetch that throws is tried once more; an http answer is not retried', async () => {
  let calls = 0;
  const logged: string[] = [];
  const flaky = async () => {
    calls += 1;
    if (calls === 1) throw Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } });
    return new Response('{}', { status: 201 });
  };
  assert.equal((await fetchWithRetry(flaky, (k) => logged.push(k), 1)).status, 201);
  assert.equal(calls, 2);
  assert.deepEqual(logged, ['TypeError/ECONNRESET']);

  calls = 0;
  const refused = async () => (calls++, new Response('{}', { status: 503 }));
  assert.equal((await fetchWithRetry(refused, () => {}, 1)).status, 503);
  assert.equal(calls, 1);

  const down = async () => {
    throw new TypeError('fetch failed');
  };
  await assert.rejects(fetchWithRetry(down, () => {}, 1));
});

test('failure kinds carry no url or message text', () => {
  const e = Object.assign(new TypeError('fetch failed for https://stuntmanhq.xyz/secret?x=1'), { cause: { code: 'ENOTFOUND' } });
  assert.equal(failureKind(e), 'TypeError/ENOTFOUND');
  assert.equal(failureKind(new DOMException('The operation timed out', 'TimeoutError')), 'TimeoutError');
  assert.equal(failureKind(null), 'Error');
});
