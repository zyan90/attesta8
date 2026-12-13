import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buyerSignable, safeSiteUrl, verdictUrl, verifierLine } from './verifier.ts';

const KEY = `0x${'ab'.repeat(32)}`;

test('nothing is shown when the link is off or the api has no verifier link', () => {
  assert.equal(verifierLine(null).show, false);
  assert.equal(verifierLine(undefined).show, false);
  assert.equal(verifierLine({ status: 'not_linked' }).show, false);
});

test('each link status reads in plain words', () => {
  assert.equal(verifierLine({ status: 'registered', job_key: KEY }).status, 'Registered');
  assert.equal(verifierLine({ status: 'closed', job_key: KEY }).status, 'Waiting for the verdict');
  assert.deepEqual(
    [verifierLine({ status: 'judged', verdict: 'match' }), verifierLine({ status: 'judged', verdict: 'insufficient_evidence' }), verifierLine({ status: 'judged', verdict: 'mismatch' })].map((l) => [l.status, l.tone]),
    [
      ['Match', 'ok'],
      ['Not enough evidence', 'warn'],
      ['Mismatch', 'bad'],
    ],
  );
  assert.match(verifierLine({ status: 'skipped', reason: 'node n-1 has no verifier node record' }).detail, /node n-1/);
  assert.match(verifierLine({ status: 'error' }).detail, /not affected/);
});

test('verdict links need a site and a 32-byte job key', () => {
  assert.equal(verdictUrl('https://verifier.example.com/', KEY), `https://verifier.example.com/verdict/?job=${KEY}`);
  assert.equal(verdictUrl('', KEY), null);
  assert.equal(verdictUrl('https://verifier.example.com', '0x1234'), null);
  assert.equal(verdictUrl('https://verifier.example.com', undefined), null);
});

test('only http(s) site addresses are used', () => {
  assert.equal(safeSiteUrl('https://verifier.example.com/'), 'https://verifier.example.com');
  assert.equal(safeSiteUrl('javascript:alert(1)'), '');
  assert.equal(safeSiteUrl(''), '');
  assert.equal(safeSiteUrl(undefined), '');
});

test('the buyer can sign only a closed job with a report ready and none committed', () => {
  const td = { domain: { chainId: 4663 } };
  assert.equal(buyerSignable({ status: 'closed', commit_deadline: 'T', buyer_report: { state: 'none', typed_data: td } }).can, true);
  assert.equal(buyerSignable({ status: 'closed', buyer_report: { state: 'committed' } }).can, false);
  assert.equal(buyerSignable({ status: 'registered', buyer_report: { state: 'none', typed_data: td } }).can, false);
  assert.equal(buyerSignable({ status: 'closed', buyer_report: { state: 'none', observed: false } }).can, false);
  assert.equal(buyerSignable(null).can, false);
});
