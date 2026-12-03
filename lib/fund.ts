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
//  - A stream created on chain is remembered in this browser until Attesta confirms it, so a retry
//    confirms that same stream instead of paying for a second one.
import { getConnection, sendTransaction, switchChain, waitForTransactionReceipt } from '@wagmi/core';
import { decodeEventLog, isAddressEqual, parseUnits, type Address, type Hex } from 'viem';
import { CHAIN, STREAM_CREATED_ABI, type Contracts } from './chain';
import { paymentContracts } from './publicConfig';
import { wagmiConfig } from './wagmi';
import { ApiError, confirmFunded, devCancelStream, devSendStream, getHealth, type ApiJob, type BullStep, type JobAction } from './api';

export type Progress = (text: string) => void;
const USDG_DECIMALS = 6;

/** Ask the API, right now, whether Bull is simulated. Throws (nothing is sent) if it cannot tell. */
export async function paymentMode(): Promise<'simulated' | 'real'> {
  let h;
  try {
    h = await getHealth();
  } catch {
    throw new Error("Can't reach Attesta to check how payments run right now, so nothing was sent. Try again in a moment.");
  }
  if (h.bullMode === 'fake') return 'simulated';
  if (h.bullMode !== 'http') throw new Error('Attesta reported an unknown payment mode, so nothing was sent.');
  if (Number(h.chainId) !== CHAIN.id) throw new Error(`Attesta runs on chain ${h.chainId}, but this site is set to ${CHAIN.name} (${CHAIN.id}). Nothing was sent.`);
  if (CHAIN.testnet) throw new Error('Bull is not on Robinhood Chain testnet, so real payments only work on mainnet. Nothing was sent.');
  return 'real';
}

// 32-byte ABI words after the 4-byte selector.
const word = (data: string, i: number) => data.slice(10 + i * 64, 10 + (i + 1) * 64);
const wordAddr = (data: string, i: number) => `0x${word(data, i).slice(24)}` as Address;
const wordInt = (data: string, i: number) => BigInt(`0x${word(data, i) || '0'}`);

/** Refuse anything that is not exactly the approve / createStream Attesta prepared for this amount. */
export function checkStep(step: BullStep, me: Address, amountUsdg: string, CONTRACTS: Contracts) {
  const t = step.transaction;
  const no = (why: string) => new Error(`${why} Nothing was sent.`);
  const amountRaw = parseUnits(amountUsdg, USDG_DECIMALS);
  if (Number(t.chainId) !== CHAIN.id) throw no(`This Bull transaction is for chain ${t.chainId}, not ${CHAIN.name}.`);
  if (!isAddressEqual(t.from as Address, me)) throw no('This Bull transaction is not from your connected wallet.');
  if (step.name === 'approve') {
    if (!isAddressEqual(t.to as Address, CONTRACTS.usdg) || !t.data.startsWith(CONTRACTS.approveSelector)) throw no('Unexpected approve transaction.');
    if (!isAddressEqual(wordAddr(t.data, 0), CONTRACTS.bullStreams)) throw no('The approval is not for the Bull Streams contract.');
    if (wordInt(t.data, 1) > amountRaw) throw no('The approval is larger than this payment.');
    if (BigInt(t.value || 0) !== 0n) throw no('The approval carries ETH.');
  } else if (step.name === 'createStream') {
    if (!isAddressEqual(t.to as Address, CONTRACTS.bullStreams) || !t.data.startsWith(CONTRACTS.createStreamSelector)) throw no('Unexpected createStream transaction.');
    if (!isAddressEqual(wordAddr(t.data, 2), CONTRACTS.usdg)) throw no('The stream is not paid in USDG.');
    if (wordInt(t.data, 3) !== amountRaw) throw no('The stream amount does not match the job.');
    if (wordInt(t.data, 4) !== 0n) throw no('The stream has an unexpected start time.');
  } else {
    throw no(`Unexpected Bull step "${step.name}".`);
  }
}

// ---------------------------------------------------------------- streams waiting for Attesta's confirmation
const memKey = (jobId: string, streamKey: string) => `attesta.stream.${jobId}.${streamKey}`;
function remember(jobId: string, streamKey: string, v: { streamId: string; hashes: string[] }) {
  try {
    localStorage.setItem(memKey(jobId, streamKey), JSON.stringify(v));
  } catch {
    /* storage blocked: the confirm below is retried in place instead */
  }
}
function recall(jobId: string, streamKey: string): { streamId: string; hashes: string[] } | null {
  try {
    return JSON.parse(localStorage.getItem(memKey(jobId, streamKey)) ?? 'null');
  } catch {
    return null;
  }
}
function forget(jobId: string, streamKey: string) {
  try {
    localStorage.removeItem(memKey(jobId, streamKey));
  } catch {
    /* nothing stored */
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Tell Attesta about a sent stream. Retries while its chain index catches up (about a minute). */
async function confirmWithRetry(key: string, jobId: string, a: JobAction, streamId: string, hashes: string[], progress: Progress) {
  for (let attempt = 1; ; attempt++) {
    try {
      const v = await confirmFunded(key, jobId, a.stream_key, streamId, hashes);
      forget(jobId, a.stream_key);
      return v;
    } catch (e) {
      const waiting = e instanceof ApiError && (e.code === 'indexer_lagging' || e.code === 'stream_not_found');
      if (e instanceof ApiError && e.code === 'already_funded') {
        forget(jobId, a.stream_key);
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

async function sendStepsWithWallet(steps: BullStep[], amountUsdg: string, progress: Progress) {
  const me = getConnection(wagmiConfig).address;
  if (!me) throw new Error('Connect your wallet first.');
  const CONTRACTS = await paymentContracts();
  steps.forEach((s) => checkStep(s, me, amountUsdg, CONTRACTS));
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
          if (ev.eventName === 'StreamCreated' && isAddressEqual(ev.args.payer, me)) streamId = ev.args.id.toString();
        } catch {
          /* another event on the same contract */
        }
      }
    }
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
    let sent = recall(job.id, a.stream_key);
    if (!sent) {
      if (mode === 'simulated') {
        const r = await devSendStream(a.steps);
        sent = { streamId: r.stream_id, hashes: r.tx_hashes };
      } else {
        if (!a.amount_usdg) throw new Error('Attesta did not say how much this stream is for. Nothing was sent.');
        sent = await sendStepsWithWallet(a.steps, a.amount_usdg, progress);
      }
      remember(job.id, a.stream_key, sent);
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
    if (!isAddressEqual(t.to as Address, CONTRACTS.bullStreams)) throw new Error('Unexpected cancel transaction. Nothing was sent.');
    if (t.chainId !== undefined && Number(t.chainId) !== CHAIN.id) throw new Error('This cancel transaction is for another chain. Nothing was sent.');
    if (BigInt(t.value || 0) !== 0n) throw new Error('This cancel transaction carries ETH. Nothing was sent.');
    if (getConnection(wagmiConfig).chainId !== CHAIN.id) await switchChain(wagmiConfig, { chainId: CHAIN.id });
    const hash = await sendTransaction(wagmiConfig, { account: me, chainId: CHAIN.id, to: t.to as Address, data: t.data as Hex, value: 0n });
    const r = await waitForTransactionReceipt(wagmiConfig, { hash, chainId: CHAIN.id });
    if (r.status !== 'success') throw new Error('The cancel transaction failed on chain.');
  }
}
