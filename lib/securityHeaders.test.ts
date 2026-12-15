import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contentSecurityPolicy, originOf, securityHeaders } from './securityHeaders.ts';

const RPC = ['https://rpc.mainnet.chain.robinhood.com'];
const directive = (csp: string, name: string) => csp.split('; ').find((d) => d.startsWith(`${name} `)) ?? '';

test('the four headers the security checks look for are all set', () => {
  const h = Object.fromEntries(securityHeaders({ apiBase: 'https://api.attestagpu.xyz', rpcUrls: RPC }).map((x) => [x.key, x.value]));
  assert.ok(h['Content-Security-Policy']);
  assert.equal(h['X-Frame-Options'], 'DENY');
  assert.equal(h['X-Content-Type-Options'], 'nosniff');
  assert.equal(h['Referrer-Policy'], 'strict-origin-when-cross-origin');
});

test('production CSP: API, RPC and practice engine origins, no framing, no eval', () => {
  const csp = contentSecurityPolicy({ apiBase: 'https://api.attestagpu.xyz/', rpcUrls: RPC, simEngineBase: undefined });
  const connect = directive(csp, 'connect-src');
  for (const o of ["'self'", 'https://api.attestagpu.xyz', 'https://rpc.mainnet.chain.robinhood.com', 'https://stuntmanhq.xyz', 'wss://relay.walletconnect.org']) assert.ok(connect.split(' ').includes(o), `connect-src has ${o}`);
  assert.equal(directive(csp, 'frame-ancestors'), "frame-ancestors 'none'");
  assert.equal(directive(csp, 'object-src'), "object-src 'none'");
  assert.ok(!csp.includes('unsafe-eval'));
  assert.ok(!connect.includes('ws: '), 'no open websocket rule in production');
  assert.ok(csp.endsWith('upgrade-insecure-requests'));
});

test('dev CSP allows the dev server hot reload only', () => {
  const csp = contentSecurityPolicy({ rpcUrls: RPC, dev: true });
  assert.ok(directive(csp, 'script-src').includes("'unsafe-eval'"));
  assert.ok(directive(csp, 'connect-src').split(' ').includes('ws:'));
  assert.ok(!csp.includes('upgrade-insecure-requests'));
});

test('only http(s) addresses become origins', () => {
  assert.equal(originOf('https://api.example.com/v1/'), 'https://api.example.com');
  for (const bad of [undefined, '', '/relative', 'javascript:alert(1)', 'not a url']) assert.equal(originOf(bad), null);
});
