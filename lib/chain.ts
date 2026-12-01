// Robinhood Chain settings, copied from the Attesta API (zyan90/attesta src/config.ts NETWORKS and
// LOCKED.bull). Do not change these addresses here; change them in the API first.
import { defineChain, type Address } from 'viem';

export const robinhood = defineChain({
  id: 4663,
  name: 'Robinhood Chain',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.mainnet.chain.robinhood.com'] } },
  blockExplorers: { default: { name: 'Blockscout', url: 'https://robinhoodchain.blockscout.com' } },
});

export const robinhoodTestnet = defineChain({
  id: 46630,
  name: 'Robinhood Chain Testnet',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: ['https://rpc.testnet.chain.robinhood.com'] } },
  blockExplorers: { default: { name: 'Explorer', url: 'https://explorer.testnet.chain.robinhood.com' } },
  testnet: true,
});

/** NEXT_PUBLIC_CHAIN: `robinhood` (mainnet) or `robinhood-testnet`. Anything else falls back to testnet. */
export const CHAIN = process.env.NEXT_PUBLIC_CHAIN === 'robinhood' ? robinhood : robinhoodTestnet;

/** Contracts the wallet may send Bull transactions to (mainnet only: Bull and USDG are not on the testnet). */
export const CONTRACTS = {
  usdg: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168' as Address,
  bullStreams: '0x80ad26c36aAcfC4b846B8B81AA2C7Acc762f9e39' as Address,
  createStreamSelector: '0x7257808e',
  approveSelector: '0x095ea7b3',
};

/** Bull Streams event, as proven in zyan90/attesta indexer/abis/bull.ts. The stream id is `id`. */
export const STREAM_CREATED_ABI = [
  {
    type: 'event',
    name: 'StreamCreated',
    inputs: [
      { name: 'id', type: 'uint256', indexed: true },
      { name: 'payer', type: 'address', indexed: true },
      { name: 'payee', type: 'address', indexed: true },
      { name: 'arbiter', type: 'address', indexed: false },
      { name: 'asset', type: 'address', indexed: false },
      { name: 'amount', type: 'uint256', indexed: false },
      { name: 'start', type: 'uint64', indexed: false },
      { name: 'end', type: 'uint64', indexed: false },
    ],
  },
] as const;

export const explorerTx = (hash: string) => `${CHAIN.blockExplorers.default.url}/tx/${hash}`;
