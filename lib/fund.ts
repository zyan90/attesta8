'use client';

// Funding a job's Bull streams. Attesta never holds funds: the API returns unsigned Bull
// transactions and the buyer's own wallet signs and sends them to Bull's contracts.
//
// When the API runs Bull in simulated mode (BULL_MODE=fake), its transactions still point at the
// real mainnet contracts, so they are NEVER sent from a real wallet; the API's simulator stands in.
import { getConnection, sendTransaction, switchChain, waitForTransactionReceipt } from '@wagmi/core';
import { decodeEventLog, isAddressEqual, type Address, type Hex } from 'viem';
import { CHAIN, CONTRACTS, STREAM_CREATED_ABI } from './chain';
import { wagmiConfig } from './wagmi';
import { confirmFunded, devCancelStream, devSendStream, type ApiJob, type BullStep, type JobAction } from './api';

export type Progress = (text: string) => void;

/** Refuse anything that is not exactly an approve on USDG or a createStream on Bull Streams, on our chain, from us. */
function checkStep(step: BullStep, me: Address) {
  const t = step.transaction;
  if (Number(t.chainId) !== CHAIN.id) throw new Error(`Bull transaction is for chain ${t.chainId}, but this site uses ${CHAIN.name} (${CHAIN.id}).`);
  if (!isAddressEqual(t.from as Address, me)) throw new Error('Bull transaction is not from your connected wallet.');
  if (step.name === 'approve') {
    if (!isAddressEqual(t.to as Address, CONTRACTS.usdg) || !t.data.startsWith(CONTRACTS.approveSelector)) throw new Error('Unexpected approve transaction. Nothing was sent.');
    if (BigInt(t.value || 0) !== 0n) throw new Error('Approve transaction carries ETH. Nothing was sent.');
  } else if (step.name === 'createStream') {
    if (!isAddressEqual(t.to as Address, CONTRACTS.bullStreams) || !t.data.startsWith(CONTRACTS.createStreamSelector)) throw new Error('Unexpected createStream transaction. Nothing was sent.');
  } else {
    throw new Error(`Unexpected Bull step "${step.name}". Nothing was sent.`);
  }
}

async function sendStepsWithWallet(steps: BullStep[], progress: Progress) {
  const me = getConnection(wagmiConfig).address;
  if (!me) throw new Error('Connect your wallet first.');
  if (CHAIN.testnet) throw new Error('Bull is not on Robinhood Chain testnet, so real funding only works on mainnet.');
  steps.forEach((s) => checkStep(s, me));
  if (getConnection(wagmiConfig).chainId !== CHAIN.id) await switchChain(wagmiConfig, { chainId: CHAIN.id });

  const hashes: Hex[] = [];
  let streamId: string | undefined;
  for (const [i, s] of steps.entries()) {
    progress(`Confirm ${s.name === 'approve' ? 'the USDG approval' : 'the Bull stream'} in your wallet (${i + 1} of ${steps.length})`);
    const hash = await sendTransaction(wagmiConfig, {
      account: me,
      chainId: CHAIN.id,
      to: s.transaction.to as Address,
      data: s.transaction.data as Hex,
      value: BigInt(s.transaction.value || 0),
    });
    hashes.push(hash);
    progress('Waiting for Robinhood Chain to confirm');
    const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, chainId: CHAIN.id });
    if (receipt.status !== 'success') throw new Error('The transaction failed on chain. No stream was created.');
    if (s.name === 'createStream') {
      for (const log of receipt.logs) {
        if (!isAddressEqual(log.address, CONTRACTS.bullStreams)) continue;
        try {
          const ev = decodeEventLog({ abi: STREAM_CREATED_ABI, data: log.data, topics: log.topics });
          if (ev.eventName === 'StreamCreated') streamId = ev.args.id.toString();
        } catch {
          /* another event on the same contract */
        }
      }
    }
  }
  if (!streamId) throw new Error('The stream was sent but its id was not found in the receipt.');
  return { streamId, hashes: hashes as string[] };
}

/** Fund every pending stream of a job, then tell Attesta. Returns the updated job. */
export async function fundPending(key: string, job: ApiJob, simulated: boolean, progress: Progress): Promise<ApiJob> {
  let current = job;
  const todo = job.next_actions.filter((a): a is JobAction & { steps: BullStep[] } => a.kind === 'fund' && Array.isArray(a.steps));
  for (const [i, a] of todo.entries()) {
    progress(`Funding ${a.why} (${i + 1} of ${todo.length})`);
    let streamId: string;
    let hashes: string[];
    if (simulated) {
      const r = await devSendStream(a.steps);
      streamId = r.stream_id;
      hashes = r.tx_hashes;
    } else {
      const r = await sendStepsWithWallet(a.steps, progress);
      streamId = r.streamId;
      hashes = r.hashes;
    }
    progress('Attesta is checking the stream on chain');
    current = await confirmFunded(key, job.id, a.stream_key, streamId, hashes);
  }
  return current;
}

/** Send the cancel transactions that recover unvested USDG after a stop. */
export async function cancelPending(job: ApiJob, simulated: boolean, progress: Progress) {
  const todo = job.next_actions.filter((a) => a.kind === 'cancel' && a.stream_id);
  for (const [i, a] of todo.entries()) {
    progress(`Recovering unvested USDG (${i + 1} of ${todo.length})`);
    if (simulated) {
      await devCancelStream(a.stream_id!, job.buyer);
      continue;
    }
    const me = getConnection(wagmiConfig).address;
    const t = a.transaction;
    if (!me || !t) throw new Error('Connect your wallet first.');
    if (CHAIN.testnet) throw new Error('Bull is not on Robinhood Chain testnet.');
    if (!isAddressEqual(t.to as Address, CONTRACTS.bullStreams)) throw new Error('Unexpected cancel transaction. Nothing was sent.');
    if (t.chainId !== undefined && Number(t.chainId) !== CHAIN.id) throw new Error('Cancel transaction is for another chain. Nothing was sent.');
    if (getConnection(wagmiConfig).chainId !== CHAIN.id) await switchChain(wagmiConfig, { chainId: CHAIN.id });
    const hash = await sendTransaction(wagmiConfig, { account: me, chainId: CHAIN.id, to: t.to as Address, data: t.data as Hex, value: BigInt(t.value || 0) });
    await waitForTransactionReceipt(wagmiConfig, { hash, chainId: CHAIN.id });
  }
}
