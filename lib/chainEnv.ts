// Which chain this build targets, from NEXT_PUBLIC_CHAIN. Shared by the app and next.config.ts (build guard).
//   robinhood          mainnet (4663)
//   robinhood-testnet  testnet (46630)
// Unset: mainnet in production builds, testnet in development. A Vercel production build with it unset
// fails, so mainnet is always a deliberate setting there.
export type ChainName = 'robinhood' | 'robinhood-testnet';

export interface ChainEnv {
  NEXT_PUBLIC_CHAIN?: string;
  NODE_ENV?: string;
  VERCEL_ENV?: string;
}

export function chainNameFromEnv(env: ChainEnv): ChainName {
  const v = (env.NEXT_PUBLIC_CHAIN ?? '').trim();
  if (v === 'robinhood' || v === 'robinhood-testnet') return v;
  if (v) throw new Error(`NEXT_PUBLIC_CHAIN must be "robinhood" or "robinhood-testnet", got "${v}"`);
  if (env.VERCEL_ENV === 'production') throw new Error('NEXT_PUBLIC_CHAIN is not set for this Vercel production build: set it to "robinhood" (mainnet) in Project > Settings > Environment Variables');
  return env.NODE_ENV === 'production' ? 'robinhood' : 'robinhood-testnet';
}
