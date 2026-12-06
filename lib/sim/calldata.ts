// Checks on the Bull steps the practice API hands back, before the practice wallet signs them. Same rules as
// the real payment path (lib/fund.ts checkStep), written again here so the practice code never imports it,
// plus the payee, the arbiter and the ETH fee. Word layout of createStream (selector 0x7257808e), from
// zyan90/attesta src/settlement/bull.ts: w0 payee, w1 arbiter, w2 token, w3 amount, w4 start (0),
// w5 duration in seconds, w6 offset of the fee quote, w7 fee in wei, w8 fee quote expiry. tx.value = fee in wei.

/** One step of a Bull stream, as Attesta's next_actions[].steps carries it. */
export interface SimStep {
  name: string;
  transaction: { chainId: number | string; from: string; to: string; value?: string | number; data: string };
}

export interface SimContracts {
  usdg: string;
  bullStreams: string;
  approveSelector: string;
  createStreamSelector: string;
}

/** The arbiter Stuntman's practice API puts on every practice stream (stuntman dist/attesta.js PRACTICE_EXECUTOR). */
export const PRACTICE_EXECUTOR = '0x5354554e544d414e00000000000000000000e1ec';

export interface StepExpectation {
  chainId: number;
  from: string;
  amountRaw: bigint;
  /** The payee Attesta's job lists for this stream. */
  payee?: string;
  /** Stream length in seconds, when known. */
  durationSeconds?: number;
  arbiter?: string;
}

const lc = (s: string) => s.toLowerCase();
const word = (data: string, i: number) => data.slice(10 + i * 64, 10 + (i + 1) * 64);
export const wordAddr = (data: string, i: number) => `0x${word(data, i).slice(24)}`;
export const wordInt = (data: string, i: number) => BigInt(`0x${word(data, i) || '0'}`);
const isHex = (s: string) => /^0x([0-9a-fA-F]{2})*$/.test(s);
const toBig = (v: string | number | undefined) => BigInt(v === undefined || v === '' ? 0 : v);

/** Throws with a short lowercase reason if the step is not exactly what this stream needs; returns what was checked. */
export function checkSimStep(step: SimStep, want: StepExpectation, c: SimContracts): string[] {
  const t = step.transaction;
  const no = (why: string) => new Error(`refused ${step.name}: ${why}. nothing was signed`);
  if (!t || typeof t.data !== 'string' || !isHex(t.data)) throw no('no calldata');
  if (Number(t.chainId) !== want.chainId) throw no(`chain ${t.chainId}, not ${want.chainId}`);
  if (lc(t.from) !== lc(want.from)) throw no('not from the practice wallet');
  const value = toBig(t.value);
  if (step.name === 'approve') {
    if (lc(t.to) !== lc(c.usdg) || !lc(t.data).startsWith(lc(c.approveSelector))) throw no('not a usdg approve');
    if (t.data.length !== 10 + 2 * 64) throw no('unexpected calldata length');
    if (lc(wordAddr(t.data, 0)) !== lc(c.bullStreams)) throw no('spender is not bull streams');
    if (wordInt(t.data, 1) > want.amountRaw) throw no('approval larger than the stream');
    if (value !== 0n) throw no('approval carries eth');
    return ['approve is on usdg', 'spender is bull streams', 'approval ≤ stream amount', 'no eth attached'];
  }
  if (step.name === 'createStream') {
    if (lc(t.to) !== lc(c.bullStreams) || !lc(t.data).startsWith(lc(c.createStreamSelector))) throw no('not a bull createStream');
    if (t.data.length < 10 + 9 * 64) throw no('calldata too short');
    if (lc(wordAddr(t.data, 2)) !== lc(c.usdg)) throw no('not paid in usdg');
    if (wordInt(t.data, 3) !== want.amountRaw) throw no('amount does not match the job');
    if (wordInt(t.data, 4) !== 0n) throw no('unexpected start time');
    if (want.payee && lc(wordAddr(t.data, 0)) !== lc(want.payee)) throw no('payee does not match the job');
    if (lc(wordAddr(t.data, 1)) !== lc(want.arbiter ?? PRACTICE_EXECUTOR)) throw no('arbiter is not the executor');
    if (want.durationSeconds !== undefined && wordInt(t.data, 5) !== BigInt(want.durationSeconds)) throw no('duration does not match');
    if (value !== wordInt(t.data, 7)) throw no('eth attached is not the bull fee');
    return ['stream is on bull streams', 'paid in usdg', 'amount matches the job', 'payee matches the job', 'arbiter is the executor', 'eth attached = bull fee'];
  }
  throw no('unexpected step');
}

/** The Bull fee in wei a createStream step carries. */
export function bullFeeWei(step: SimStep): bigint {
  return wordInt(step.transaction.data, 7);
}
