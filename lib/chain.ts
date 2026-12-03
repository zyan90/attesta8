// Robinhood Chain settings. Contract addresses are read at runtime from the API's GET /v1/config
// (lib/publicConfig.ts); the copies here, from zyan90/attesta src/config.ts LOCKED.bull, are the build-time
// fallback and cross-check. Change them in the API first, then here.
import { defineChain, type Address } from 'viem';
import { chainNameFromEnv } from './chainEnv';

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

/**
 * NEXT_PUBLIC_CHAIN: `robinhood` (mainnet) or `robinhood-testnet`. Unset means mainnet in production
 * builds (and a Vercel production build fails without it, see next.config.ts), testnet in development.
 * The variable is read literally so Next inlines it into the browser bundle.
 */
export const CHAIN_NAME = chainNameFromEnv({ NEXT_PUBLIC_CHAIN: process.env.NEXT_PUBLIC_CHAIN, NODE_ENV: process.env.NODE_ENV });
export const CHAIN = CHAIN_NAME === 'robinhood' ? robinhood : robinhoodTestnet;

export interface Contracts {
  usdg: Address;
  bullStreams: Address;
  /** Bull Agreements: provider performance bonds */
  bullAgreements: Address;
  createStreamSelector: string;
  approveSelector: string;
}

/**
 * Contracts built into this site: the fallback when GET /v1/config cannot be reached, and the cross-check
 * when it can (lib/publicConfig.ts refuses payments if the two disagree). Mainnet only: Bull and USDG are
 * not on the testnet.
 */
export const BUILD_CONTRACTS: Contracts = {
  usdg: '0x5fc5360D0400a0Fd4f2af552ADD042D716F1d168',
  bullStreams: '0x80ad26c36aAcfC4b846B8B81AA2C7Acc762f9e39',
  bullAgreements: '0x68EA365B103f98392B1e5Be9f38d4AD47B5178Ed',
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

/** Bull Agreements event, as proven in zyan90/attesta indexer/abis/bull.ts. The agreement id is `id`. */
export const AGREEMENT_CREATED_ABI = [
  {
    type: 'event',
    name: 'AgreementCreated',
    inputs: [
      { name: 'id', type: 'uint256', indexed: true },
      { name: 'payer', type: 'address', indexed: true },
      { name: 'payee', type: 'address', indexed: true },
      { name: 'asset', type: 'address', indexed: false },
      { name: 'amount', type: 'uint256', indexed: false },
      { name: 'expiry', type: 'uint64', indexed: false },
      { name: 'termsHash', type: 'bytes32', indexed: false },
    ],
  },
] as const;

export const explorerTx = (hash: string) => `${CHAIN.blockExplorers.default.url}/tx/${hash}`;
