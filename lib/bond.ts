'use client';

// Posting a provider's Bull performance bond from the provider's own wallet.
//
// Safety rules, as for buyer payments (lib/fund.ts):
//  - Simulated vs real is decided from a fresh GET /v1/health at the moment of sending.
//  - Every transaction is checked before the wallet is asked to sign: right chain, from the connected
//    wallet, no ETH attached, and either a USDG approve whose spender is Bull Agreements for no more than
//    the bond, or a call to Bull Agreements itself. Anything else is refused, and the provider can post the
//    bond on Bull directly and paste the agreement id instead.
//  - The agreement id is read from Bull's AgreementCreated event, payer = the connected wallet.
import { getConnection, sendTransaction, switchChain, waitForTransactionReceipt } from '@wagmi/core';
import { decodeEventLog, isAddressEqual, parseUnits, type Address, type Hex } from 'viem';
import { AGREEMENT_CREATED_ABI, CHAIN, type Contracts } from './chain';
import { paymentContracts } from './publicConfig';
import { paymentMode, type Progress } from './fund';
import { wagmiConfig } from './wagmi';
import { devSendBond, type BondStep } from './api';

const word = (data: string, i: number) => data.slice(10 + i * 64, 10 + (i + 1) * 64);
const wordAddr = (data: string, i: number) => `0x${word(data, i).slice(24)}` as Address;
const wordInt = (data: string, i: number) => BigInt(`0x${word(data, i) || '0'}`);

/** Refuse any bond transaction that is not an approve to Bull Agreements or a call on Bull Agreements. */
export function checkBondStep(step: BondStep, me: Address, bondUsdg: string, c: Contracts) {
  const no = (why: string) => new Error(`${why} Nothing was sent. You can post the bond on Bull directly and paste its agreement id below.`);
  const t = step.transaction;
  if (!t || typeof t.to !== 'string' || typeof t.data !== 'string') throw no('Bull returned a bond step without a transaction.');
  if (t.chainId !== undefined && Number(t.chainId) !== CHAIN.id) throw no(`This bond transaction is for chain ${t.chainId}, not ${CHAIN.name}.`);
  if (t.from && !isAddressEqual(t.from as Address, me)) throw no('This bond transaction is not from your connected wallet.');
  if (BigInt(t.value || 0) !== 0n) throw no('This bond transaction carries ETH.');
  if (isAddressEqual(t.to as Address, c.usdg)) {
    if (!t.data.toLowerCase().startsWith(c.approveSelector)) throw no('Unexpected USDG transaction.');
    if (!isAddressEqual(wordAddr(t.data, 0), c.bullAgreements)) throw no('The approval is not for the Bull Agreements contract.');
    if (wordInt(t.data, 1) > parseUnits(bondUsdg, 6)) throw no('The approval is larger than the bond.');
    return 'approve' as const;
  }
  if (isAddressEqual(t.to as Address, c.bullAgreements)) return 'agreement' as const;
  throw no(`This bond transaction goes to ${t.to}, which is neither USDG nor Bull Agreements.`);
}

/** Send the bond transactions Attesta returned at registration. Returns the Bull agreement id. */
export async function postBond(steps: BondStep[], bondUsdg: string, progress: Progress): Promise<string> {
  if (!steps.length) throw new Error('Attesta did not return bond transactions. Register again to get them.');
  const mode = await paymentMode();
  if (mode === 'simulated') {
    const ref = steps.find((s) => s.ref)?.ref;
    if (!ref) throw new Error('The simulated bond has no reference.');
    progress('Posting the simulated bond (nothing is sent on chain)');
    return (await devSendBond(ref)).agreement_id;
  }
  const me = getConnection(wagmiConfig).address;
  if (!me) throw new Error('Connect your wallet first.');
  const c = await paymentContracts();
  steps.forEach((s) => checkBondStep(s, me, bondUsdg, c));
  if (getConnection(wagmiConfig).chainId !== CHAIN.id) await switchChain(wagmiConfig, { chainId: CHAIN.id });
  let agreementId: string | undefined;
  for (const [i, s] of steps.entries()) {
    const t = s.transaction!;
    progress(`Confirm ${isAddressEqual(t.to as Address, c.usdg) ? 'the USDG approval' : 'the Bull bond'} in your wallet (${i + 1} of ${steps.length})`);
    const hash = await sendTransaction(wagmiConfig, { account: me, chainId: CHAIN.id, to: t.to as Address, data: t.data as Hex, value: 0n });
    progress('Waiting for Robinhood Chain to confirm');
    const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, chainId: CHAIN.id });
    if (receipt.status !== 'success') throw new Error('The transaction failed on chain. No bond was posted.');
    for (const log of receipt.logs) {
      if (!isAddressEqual(log.address, c.bullAgreements)) continue;
      try {
        const ev = decodeEventLog({ abi: AGREEMENT_CREATED_ABI, data: log.data, topics: log.topics });
        if (ev.eventName === 'AgreementCreated' && isAddressEqual(ev.args.payer, me)) agreementId = ev.args.id.toString();
      } catch {
        /* another event on the same contract */
      }
    }
  }
  if (!agreementId) throw new Error('The bond was sent but its agreement id was not found. Find it on Bull and paste it below.');
  return agreementId;
}
