import { createConfig, http } from 'wagmi';
import { injected, walletConnect } from 'wagmi/connectors';
import { CHAIN } from './chain';

/** WalletConnect (phone wallets by QR code) is on only when NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID is set. */
export const WC_PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID ?? '';

const origin = typeof window !== 'undefined' ? window.location.origin : 'https://localhost';

// Browser wallets (MetaMask, Rabby, Coinbase Wallet extension, wallet in-app browsers), plus WalletConnect.
export const wagmiConfig = createConfig({
  chains: [CHAIN],
  connectors: [
    injected(),
    ...(WC_PROJECT_ID
      ? [
          walletConnect({
            projectId: WC_PROJECT_ID,
            showQrModal: true,
            metadata: { name: 'Attesta', description: 'Verified GPU compute for agents', url: origin, icons: [`${origin}/mark.svg`] },
          }),
        ]
      : []),
  ],
  transports: { [CHAIN.id]: http() } as Record<typeof CHAIN.id, ReturnType<typeof http>>,
  ssr: true,
});

declare module 'wagmi' {
  interface Register {
    config: typeof wagmiConfig;
  }
}
