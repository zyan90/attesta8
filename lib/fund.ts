'use client';

// Funding a job's Bull streams. Attesta never holds funds: the API returns unsigned Bull
// transactions and the buyer's own wallet signs and sends them to Bull's contracts.
//
// Safety rules:
//  - Simulated vs real is decided from a fresh GET /v1/health at the moment of paying. If that
//    answer is missing, nothing is sent. When the API simulates Bull (bullMode "fake") its
//    transactions still name the real mainnet contracts, so they are never sent from a wallet.
//  - Every transaction is checked (chain, sender, contract, selector, spender, token, exact amount)
//    before the wallet is asked to sign, against contracts the API's /v1/config and this build agree on.
//  - A createStream is remembered in this browser the moment the wallet sends it, before its receipt,
//    and kept until Attesta confirms the stream (lib/streamSent.ts). A retry reads that same
//    transaction back instead of sending a second one, so a lost receipt never means paying twice.
import { getConnection, sendTransaction, switchChain, waitForTransactionReceipt } from '@wagmi/core';
import { isAddressEqual, type Address, type Hex } from 'viem';
import { CHAIN } from './chain';
import { paymentContracts } from './publicConfig';
import { wagmiConfig } from './wagmi';
import { ApiError, confirmFunded, devCancelStream, devSendStream, getHealth, type ApiJob, type BullStep, type JobAction } from './api';
import { checkCancel, checkStep, streamExpect, type StreamExpect } from './fundChecks';
import { forget, recall, remember, streamIdFromLogs, type KV } from './streamSent';

export { checkStep } from './fundChecks';
export type Progress = (text: string) => void;

/** Ask the API, right now, whether Bull is simulated. Throws (nothing is sent) if it cannot tell. */
async function paymentMode(): Promise<'simulated' | 'real'> {
  let h;
  try {
    h = await getHealth();
  } catch {
    throw new Error("Can't reach Attesta to check how payments run right now, so nothing was sent. Try again in a moment.");
  }
  if (h.bullMode === 'fake') return 'simulated';
  if (h.bullMode !== 'http') throw new Error('Attesta reported an unknown payment mode, so nothing was sent.');
  if (Number(h.chainId) !== CHAIN.id) throw new Error(`Attesta runs on chain ${h.chainId}, but this site is set to ${CHAIN.name} (${CHAIN.id}). Nothing was sent.`);
  if (CHAIN.testnet) throw new Error('Timotheia is not on Robinhood Chain testnet, so real payments only work on mainnet. Nothing was sent.');
  return 'real';
}

/** This browser's localStorage, or undefined where it is blocked. */
function kv(): KV | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tell Attesta about a sent stream. Retries while its chain index catches up (about a minute). */
async function confirmWithRetry(key: string, jobId: string, a: JobAction, streamId: string, hashes: string[], progress: Progress) {
  for (let attempt = 1; ; attempt++) {
    try {
      const v = await confirmFunded(key, jobId, a.stream_key, streamId, hashes);
      forget(kv(), jobId, a.stream_key);
      return v;
    } catch (e) {
      const waiting = e instanceof ApiError && (e.code === 'indexer_lagging' || e.code === 'stream_not_found');
      if (e instanceof ApiError && e.code === 'already_funded') {
        forget(kv(), jobId, a.stream_key);
        throw new Error('This stream was already confirmed. Reload the page.');
      }
      if (!waiting || attempt >= 12) {
        if (waiting) throw new Error('Your stream is on chain, but Attesta has not seen it yet. Press Fund now again in a minute: it confirms the same stream and does not pay twice.');
        throw e;
      }
      progress('Waiting for Attesta to see your stream on chain');
      await sleep(5000);
    }
  }
}

/** The connected wallet, which must be the job's buyer. */
function buyerWallet(buyer: Address): Address {
  const me = getConnection(wagmiConfig).address;
  if (!me) throw new Error('Connect your wallet first.');
  if (!isAddressEqual(buyer, me)) throw new Error('This job belongs to another wallet. Nothing was sent.');
  return me;
}

/**
 * Read back a createStream sent earlier whose receipt was never read. Returns its stream id, or null if
 * it failed on chain (no stream was created, so it is safe to send again). Throws, keeping it
 * remembered, while it cannot be read yet: nothing new is sent meanwhile.
 */
async function readSentStream(pending: Hex, buyer: Address, progress: Progress): Promise<string | null> {
  const me = buyerWallet(buyer);
  const CONTRACTS = await paymentContracts();
  progress('Checking the stream you already sent');
  let receipt;
  try {
    receipt = await waitForTransactionReceipt(wagmiConfig, { hash: pending, chainId: CHAIN.id });
  } catch {
    throw new Error(`Your earlier stream transaction ${pending} is not confirmed yet, so nothing new was sent. Press Fund now again in a minute: it checks that same transaction and does not pay twice.`);
  }
  if (receipt.status !== 'success') return null;
  const id = streamIdFromLogs(receipt.logs, CONTRACTS.bullStreams, me);
  if (!id) throw new Error(`Your earlier stream transaction ${pending} succeeded but created no stream from this wallet. Nothing new was sent.`);
  return id;
}

/** `onCreateSent` runs the moment the wallet has sent the createStream, before its receipt is read. */
async function sendStepsWithWallet(steps: BullStep[], amountUsdg: string, expect: StreamExpect, progress: Progress, onCreateSent: (hash: Hex, hashes: string[]) => void) {
  const me = buyerWallet(expect.buyer);
  const CONTRACTS = await paymentContracts();
  steps.forEach((s) => checkStep(s, me, amountUsdg, CONTRACTS, expect, CHAIN));
  if (getConnection(wagmiConfig).chainId !== CHAIN.id) await switchChain(wagmiConfig, { chainId: CHAIN.id });

  const hashes: Hex[] = [];
  let streamId: string | undefined;
  for (const [i, s] of steps.entries()) {
    progress(`Confirm ${s.name === 'approve' ? 'the USDG approval' : 'the Timotheia stream'} in your wallet (${i + 1} of ${steps.length})`);
    const hash = await sendTransaction(wagmiConfig, {
      account: me,
      chainId: CHAIN.id,
      to: s.transaction.to as Address,
      data: s.transaction.data as Hex,
      value: BigInt(s.transaction.value || 0),
    });
    hashes.push(hash);
    if (s.name === 'createStream') onCreateSent(hash, [...hashes]);
    progress('Waiting for Robinhood Chain to confirm');
    const receipt = await waitForTransactionReceipt(wagmiConfig, { hash, chainId: CHAIN.id });
    if (receipt.status !== 'success') throw new Error('The transaction failed on chain. No stream was created.');
    if (s.name === 'createStream') streamId = streamIdFromLogs(receipt.logs, CONTRACTS.bullStreams, me);
  }
  if (!streamId) throw new Error(`The stream was sent but its id was not found. Transaction: ${hashes.at(-1)}`);
  return { streamId, hashes: hashes as string[] };
}

/** Fund every pending stream of a job, then tell Attesta. Returns the updated job. */
export async function fundPending(key: string, job: ApiJob, progress: Progress): Promise<ApiJob> {
  const todo = job.next_actions.filter((a): a is JobAction & { steps: BullStep[] } => a.kind === 'fund' && Array.isArray(a.steps));
  if (todo.length === 0) return job;
  const mode = await paymentMode();
  let current = job;
  for (const [i, a] of todo.entries()) {
    progress(`Funding ${a.why} (${i + 1} of ${todo.length})`);
    let sent: { streamId: string; hashes: string[] } | null = null;
    const mem = recall(kv(), job.id, a.stream_key);
    if (mem && 'streamId' in mem) sent = mem;
    else if (mem) {
      // a createStream was sent before but its receipt was never read: read it, never send another
      const id = await readSentStream(mem.pending, job.buyer as Address, progress);
      if (id) {
        sent = { streamId: id, hashes: mem.hashes };
        remember(kv(), job.id, a.stream_key, sent);
      } else forget(kv(), job.id, a.stream_key); // it failed on chain: nothing was paid, send again below
    }
    if (!sent) {
      if (mode === 'simulated') {
        const r = await devSendStream(a.steps);
        sent = { streamId: r.stream_id, hashes: r.tx_hashes };
      } else {
        if (!a.amount_usdg) throw new Error('Attesta did not say how much this stream is for. Nothing was sent.');
        sent = await sendStepsWithWallet(a.steps, a.amount_usdg, streamExpect(job, a), progress, (hash, hashes) => remember(kv(), job.id, a.stream_key, { pending: hash, hashes }));
      }
      remember(kv(), job.id, a.stream_key, sent);
    }
    progress('Attesta is checking the stream on chain');
    current = await confirmWithRetry(key, job.id, a, sent.streamId, sent.hashes, progress);
  }
  return current;
}

/** Send the cancel transactions that recover unvested USDG after a stop. */
export async function cancelPending(job: ApiJob, progress: Progress) {
  const todo = job.next_actions.filter((a) => a.kind === 'cancel' && a.stream_id);
  if (todo.length === 0) return;
  const mode = await paymentMode();
  for (const [i, a] of todo.entries()) {
    progress(`Recovering unvested USDG (${i + 1} of ${todo.length})`);
    if (mode === 'simulated') {
      await devCancelStream(a.stream_id!, job.buyer);
      continue;
    }
    const me = getConnection(wagmiConfig).address;
    const t = a.transaction;
    if (!me || !t) throw new Error('Connect your wallet first.');
    const CONTRACTS = await paymentContracts();
    checkCancel(t, a.stream_id!, CONTRACTS, CHAIN);
    if (getConnection(wagmiConfig).chainId !== CHAIN.id) await switchChain(wagmiConfig, { chainId: CHAIN.id });
    const hash = await sendTransaction(wagmiConfig, { account: me, chainId: CHAIN.id, to: t.to as Address, data: t.data as Hex, value: 0n });
    const r = await waitForTransactionReceipt(wagmiConfig, { hash, chainId: CHAIN.id });
    if (r.status !== 'success') throw new Error('The cancel transaction failed on chain.');
  }
}
