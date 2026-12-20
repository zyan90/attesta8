// The checks every Bull transaction must pass before the wallet is asked to sign it (lib/fund.ts).
// Kept free of wagmi so they can be unit tested. The API runs the same checks on Bull's response
// (zyan90/attesta src/settlement/bull.ts verifyCreateStream); these repeat them in the browser against
// what the job itself says, so a wrong transaction is refused here even if the API were wrong.
import { isAddressEqual, parseUnits, type Address } from 'viem';
import type { Contracts } from './chain';
import type { BullStep, JobAction } from './api';

const USDG_DECIMALS = 6;
/** The chain the site targets (lib/chain.ts CHAIN), passed in so these checks load without the build env. */
export interface ChainRef {
  id: number;
  name: string;
}
/** Bull Streams cancel(uint256), the selector of Bull's own cancelTransaction (zyan90/attesta src/config.ts). */
export const CANCEL_SELECTOR = '0x40e58ee5';
/**
 * The most ETH a createStream may carry as Timotheia's stream fee: 0.02 ETH. Timotheia (formerly Bull)
 * charges no stream fee today (feeWei 0, checked 2026-12-20), so the value is normally 0; this cap stays
 * as a safety bound in case it ever quotes one.
 */
export const MAX_BULL_FEE_WEI = 20_000_000_000_000_000n;

/** What the job says this stream must be: who it pays, and how long it may run. */
export interface StreamExpect {
  /** The buyer's wallet: never the payee or the arbiter of their own stream. */
  buyer: Address;
  /** The payee the job lists for this stream (job.streams[].payee). */
  payee: Address;
  /** Provider streams run exactly one interval; fee streams a whole number of intervals, at most the planned total. */
  kind: 'provider' | 'fee';
  intervalSeconds: number;
  plannedIntervals: number;
}

// 32-byte ABI words after the 4-byte selector.
const word = (data: string, i: number) => data.slice(10 + i * 64, 10 + (i + 1) * 64);
const wordAddr = (data: string, i: number) => `0x${word(data, i).slice(24)}` as Address;
const wordInt = (data: string, i: number) => BigInt(`0x${word(data, i) || '0'}`);

/**
 * Refuse anything that is not exactly the approve / createStream Attesta prepared for this amount.
 * createStream words: 0 payee, 1 arbiter, 2 token, 3 amount, 4 start (0 = now), 5 duration (s),
 * 6 offset of the fee quote, 7 fee (wei), 8 quote expiry, then Bull's signature.
 */
export function checkStep(step: BullStep, me: Address, amountUsdg: string, CONTRACTS: Contracts, expect: StreamExpect, CHAIN: ChainRef) {
  const t = step.transaction;
  const no = (why: string) => new Error(`${why} Nothing was sent.`);
  const amountRaw = parseUnits(amountUsdg, USDG_DECIMALS);
  if (Number(t.chainId) !== CHAIN.id) throw no(`This Timotheia transaction is for chain ${t.chainId}, not ${CHAIN.name}.`);
  if (!isAddressEqual(t.from as Address, me)) throw no('This Timotheia transaction is not from your connected wallet.');
  if (step.name === 'approve') {
    if (!isAddressEqual(t.to as Address, CONTRACTS.usdg) || !t.data.startsWith(CONTRACTS.approveSelector)) throw no('Unexpected approve transaction.');
    if (!isAddressEqual(wordAddr(t.data, 0), CONTRACTS.bullStreams)) throw no('The approval is not for the Timotheia Streams contract.');
    if (wordInt(t.data, 1) > amountRaw) throw no('The approval is larger than this payment.');
    if (BigInt(t.value || 0) !== 0n) throw no('The approval carries ETH.');
  } else if (step.name === 'createStream') {
    if (!isAddressEqual(t.to as Address, CONTRACTS.bullStreams) || !t.data.startsWith(CONTRACTS.createStreamSelector)) throw no('Unexpected createStream transaction.');
    const payee = wordAddr(t.data, 0);
    const arbiter = wordAddr(t.data, 1);
    if (!isAddressEqual(payee, expect.payee)) throw no('The stream does not pay the payee this job lists.');
    if (isAddressEqual(payee, expect.buyer)) throw no('The stream pays your own wallet.');
    if (isAddressEqual(arbiter, expect.buyer) || isAddressEqual(arbiter, payee) || /^0x0{40}$/i.test(arbiter)) throw no('The stream has an unexpected arbiter.');
    if (!isAddressEqual(wordAddr(t.data, 2), CONTRACTS.usdg)) throw no('The stream is not paid in USDG.');
    if (wordInt(t.data, 3) !== amountRaw) throw no('The stream amount does not match the job.');
    if (wordInt(t.data, 4) !== 0n) throw no('The stream has an unexpected start time.');
    const duration = wordInt(t.data, 5);
    const interval = BigInt(expect.intervalSeconds);
    const okDuration =
      interval > 0n &&
      (expect.kind === 'provider' ? duration === interval : duration > 0n && duration % interval === 0n && duration <= interval * BigInt(expect.plannedIntervals));
    if (!okDuration) throw no('The stream duration does not match the job.');
    const value = BigInt(t.value || 0);
    if (value !== wordInt(t.data, 7)) throw no('The ETH sent is not the Timotheia fee the stream states.');
    if (value > MAX_BULL_FEE_WEI) throw no('The Timotheia fee is far higher than expected.');
  } else {
    throw no(`Unexpected Timotheia step "${step.name}".`);
  }
}

/** The stream a fund action pays, as the job lists it. */
export function streamExpect(job: { buyer: string; interval_seconds: number; planned_intervals: number; streams: { key: string; kind: 'provider' | 'fee'; payee: string }[] }, a: JobAction): StreamExpect {
  const s = job.streams.find((x) => x.key === a.stream_key);
  if (!s) throw new Error(`The job does not list stream ${a.stream_key}. Nothing was sent.`);
  return { buyer: job.buyer as Address, payee: s.payee as Address, kind: s.kind, intervalSeconds: job.interval_seconds, plannedIntervals: job.planned_intervals };
}

/** Refuse a cancel that is not cancel(streamId) on the Bull Streams contract, without ETH. */
export function checkCancel(t: NonNullable<JobAction['transaction']>, streamId: string, CONTRACTS: Contracts, CHAIN: ChainRef) {
  const no = (why: string) => new Error(`${why} Nothing was sent.`);
  if (!isAddressEqual(t.to as Address, CONTRACTS.bullStreams)) throw no('Unexpected cancel transaction.');
  if (t.chainId !== undefined && Number(t.chainId) !== CHAIN.id) throw no('This cancel transaction is for another chain.');
  if (BigInt(t.value || 0) !== 0n) throw no('This cancel transaction carries ETH.');
  if (!/^\d{1,77}$/.test(streamId)) throw no('The stream id is not a number.');
  const want = (CANCEL_SELECTOR + BigInt(streamId).toString(16).padStart(64, '0')).toLowerCase();
  if (t.data.toLowerCase() !== want) throw no('This is not a cancel of your stream.');
}
