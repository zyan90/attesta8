import { createConfig, http } from 'wagmi';
import { injected } from 'wagmi/connectors';
import { CHAIN } from './chain';

// Browser wallets only (MetaMask, Rabby, Coinbase Wallet extension, wallet in-app browsers).
export const wagmiConfig = createConfig({
  chains: [CHAIN],
  connectors: [injected()],
  transports: { [CHAIN.id]: http() } as Record<typeof CHAIN.id, ReturnType<typeof http>>,
  ssr: true,
});

declare module 'wagmi' {
  interface Register {
    config: typeof wagmiConfig;
  }
}
