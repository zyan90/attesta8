// Chain selection and the build guard, and contract addresses from GET /v1/config cross-checked with the build.
import { describe, expect, it, vi } from 'vitest';
import { encodeFunctionData, parseAbi, type Address } from 'viem';
import { chainNameFromEnv } from '@/lib/chainEnv';
import { BUILD_CONTRACTS } from '@/lib/chain';
import { resolveContracts, type PublicConfig } from '@/lib/publicConfig';

vi.mock('@/lib/wagmi', () => ({ wagmiConfig: {} }));

describe('NEXT_PUBLIC_CHAIN', () => {
  it('accepts the two chains', () => {
    expect(chainNameFromEnv({ NEXT_PUBLIC_CHAIN: 'robinhood' })).toBe('robinhood');
    expect(chainNameFromEnv({ NEXT_PUBLIC_CHAIN: 'robinhood-testnet', VERCEL_ENV: 'production' })).toBe('robinhood-testnet');
  });
  it('defaults to mainnet in production builds and testnet in development', () => {
    expect(chainNameFromEnv({ NODE_ENV: 'production' })).toBe('robinhood');
    expect(chainNameFromEnv({ NODE_ENV: 'development' })).toBe('robinhood-testnet');
  });
  it('fails a Vercel production build when unset, and any build with an unknown value', () => {
    expect(() => chainNameFromEnv({ NODE_ENV: 'production', VERCEL_ENV: 'production' })).toThrow(/not set for this Vercel production build/);
    expect(() => chainNameFromEnv({ NEXT_PUBLIC_CHAIN: 'mainet' })).toThrow(/must be "robinhood" or "robinhood-testnet"/);
  });
});

const api = (over: Partial<PublicConfig> = {}): PublicConfig => ({
  network: 'robinhood',
  chain_id: 4663,
  testnet: false,
  usdg: { address: BUILD_CONTRACTS.usdg.toLowerCase(), decimals: 6 },
  bull: { mode: 'http', stream: BUILD_CONTRACTS.bullStreams.toLowerCase(), agreement: BUILD_CONTRACTS.bullAgreements, selectors: { approve: '0x095ea7b3', create_stream: '0x7257808e' } },
  job: { max_usdg: '1000', min_usdg: '1', interval_seconds: 900, max_gpus: 8 },
  take_bps: { default: 500, hardware_attested_direct: 300 },
  bond_floor_usdg: { single: '500', multi: '2000', confidential: '5000' },
  ...over,
});

describe('contracts from /v1/config', () => {
  it('uses the API values when they agree with this build', () => {
    const r = resolveContracts(api(), BUILD_CONTRACTS, 4663);
    expect(r.source).toBe('api');
    expect(r.mismatch).toBeNull();
    expect(r.contracts.usdg.toLowerCase()).toBe(BUILD_CONTRACTS.usdg.toLowerCase());
  });
  it('falls back to the build values when the API is unreachable', () => {
    expect(resolveContracts(null, BUILD_CONTRACTS, 4663)).toEqual({ contracts: BUILD_CONTRACTS, source: 'build', mismatch: null });
  });
  it('refuses payments when the API reports other contracts or another chain', () => {
    const other = '0x1111111111111111111111111111111111111111';
    expect(resolveContracts(api({ usdg: { address: other, decimals: 6 } }), BUILD_CONTRACTS, 4663).mismatch).toMatch(/USDG .* differs/);
    expect(resolveContracts(api({ bull: { mode: 'http', stream: other, agreement: BUILD_CONTRACTS.bullAgreements, selectors: { approve: '0x095ea7b3', create_stream: '0x7257808e' } } }), BUILD_CONTRACTS, 4663).mismatch).toMatch(/Bull Streams .* differs/);
    expect(resolveContracts(api({ chain_id: 46630 }), BUILD_CONTRACTS, 4663).mismatch).toMatch(/chain 46630/);
    expect(resolveContracts(api({ usdg: { address: 'nope', decimals: 6 } }), BUILD_CONTRACTS, 4663).mismatch).toMatch(/malformed/);
  });
});

describe('payment checks use the resolved contracts', async () => {
  const { checkStep } = await import('@/lib/fund');
  const me = '0x2222222222222222222222222222222222222222' as Address;
  const approve = (spender: Address) => ({
    name: 'approve',
    transaction: { chainId: 4663, from: me, to: BUILD_CONTRACTS.usdg, data: encodeFunctionData({ abi: parseAbi(['function approve(address,uint256)']), args: [spender, 5_000_000n] }), value: '0' },
  });
  it('accepts an approval to Bull Streams for no more than the payment', () => {
    expect(() => checkStep(approve(BUILD_CONTRACTS.bullStreams) as never, me, '5', BUILD_CONTRACTS)).not.toThrow();
  });
  it('refuses an approval to any other spender', () => {
    expect(() => checkStep(approve('0x3333333333333333333333333333333333333333') as never, me, '5', BUILD_CONTRACTS)).toThrow(/not for the Bull Streams contract/);
  });
});
