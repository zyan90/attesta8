// Signs the buyer's usage report for the onchain verifier with the connected wallet (EIP-712, no transaction, no
// gas). Attesta relays the signed commit. Kept apart from lib/verifier.ts so the practice pages never load wagmi.
import { getConnection, signTypedData, switchChain } from '@wagmi/core';
import { wagmiConfig } from './wagmi';

export async function signBuyerReport(td: { domain: { chainId: number }; types: any; primaryType: string; message: any }, buyer: string): Promise<string> {
  const c = getConnection(wagmiConfig);
  if (!c.address) throw new Error('Connect the wallet that booked this rental.');
  if (c.address.toLowerCase() !== buyer.toLowerCase()) throw new Error(`Switch to the wallet that booked this rental (${buyer.slice(0, 6)}…${buyer.slice(-4)}).`);
  if (c.chainId !== td.domain.chainId) await switchChain(wagmiConfig, { chainId: td.domain.chainId as never });
  const { EIP712Domain: _drop, ...types } = td.types ?? {};
  return signTypedData(wagmiConfig, { account: c.address, domain: td.domain, types, primaryType: td.primaryType, message: td.message } as never);
}
