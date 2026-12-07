import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, simMessage, SimError, SIM_MESSAGES } from './errors.ts';

test('engine texts map to short lowercase messages', () => {
  const cases: [unknown, string][] = [
    [new SimError('insufficient funds for gas * price + value: address 0xabc have 1000 want 99999', 0, '-32000'), 'low eth for bull fee'],
    [new Error('Out of practice ETH: run "stuntman fund ETH 1" to add more.'), 'low eth for bull fee'],
    [new SimError('ERC20: transfer amount exceeds balance'), 'not enough usdg'],
    [new SimError('ERC20InsufficientBalance(0x1, 0, 10)'), 'not enough usdg'],
    [new SimError('This repeats take 3: the same Bull stream was already opened (x).', 0, '-32000'), 'duplicate stream'],
    [new SimError('stream id already used', 409, 'stream_reused'), 'duplicate stream'],
    [new SimError('quote expired; create a new one', 400, 'quote_expired'), 'quote expired'],
    [new SimError('engine unreachable: Failed to fetch', 0, 'unreachable'), 'engine unreachable'],
    [new SimError('unknown endpoint', 200, '-32001'), 'engine unreachable'],
    [new SimError('Bull could not prepare the stream', 502, 'bull_error'), 'engine unreachable'],
    [new TypeError('fetch failed'), 'engine unreachable'],
    [new SimError('too many requests', 429, 'rate_limited'), 'rate limited'],
    [new SimError('This agent is busy with another take. Try again.', 503), 'rate limited'],
    [new SimError('no matching offer is available right now', 409, 'inventory_unavailable'), 'no gpu available right now'],
    [new SimError('policy_denied: 30 USDG/hour exceeds hourly cap 100', 403, 'policy_denied'), 'policy refused'],
    [new SimError('below_min_job: 9.4 is below the minimum job of 10 USDG', 403, 'policy_denied'), 'policy refused'],
    [new SimError('signature does not match wallet', 403, 'bad_signature'), 'sign-in failed'],
    [new SimError('practice engine refused the sign-up (401)', 401, 'engine_refused'), 'sign-in failed'],
    [new SimError('funding window closed', 409, 'funding_deadline_passed'), 'funding window closed'],
    [new SimError('stream 20 does not match: payee mismatch', 400, 'stream_mismatch'), 'stream not accepted'],
    [new SimError('no StreamCreated event in the practice receipt'), 'stream not accepted'],
    [new SimError('practice engine returned an unexpected endpoint', 502, 'bad_engine_answer'), 'unexpected engine answer'],
    [new Error('practice engine returned an endpoint on another host'), 'unexpected engine answer'],
    [new Error('something odd'), 'something went wrong'],
    ['a string', 'something went wrong'],
  ];
  for (const [e, want] of cases) assert.equal(simMessage(e), want, String(e instanceof Error ? e.message : e));
});

test('every message is short and lowercase', () => {
  for (const m of Object.values(SIM_MESSAGES)) {
    assert.equal(m, m.toLowerCase());
    assert.ok(m.length <= 30, m);
  }
});

test('the api code wins over the text', () => {
  assert.equal(classify(new SimError('whatever', 409, 'stream_reused')), 'duplicate_stream');
  assert.equal(classify(new SimError('whatever', 400, 'quote_expired')), 'quote_expired');
});
