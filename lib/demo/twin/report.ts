// Builds the onchain Report (docs/ARCHITECTURE.md 5.2) that a provider or a buyer commits and reveals. Both sides use
// the same builder from their own observations, so a disagreement is in the numbers, never in the encoding.
import { modelHash, uuidSetHash } from './hashes.ts';
import type { Bytes32, Report } from './onchain.ts';

const ZERO32 = `0x${'0'.repeat(64)}` as Bytes32;

export interface ReportInput {
  uuids: readonly string[];
  /** the nvidia-smi name, hashed lowercased and trimmed */
  gpuName: string;
  gpuCount?: number;
  vramMib: number;
  tflopsMilli: number;
  startedAt: number;
  endedAt: number;
  billedS: number;
  uptimeBps: number;
  priceMicroPerHour: bigint;
  outputHash?: Bytes32;
  /** canary buyers only: 0 n/a, 1 ok, 2 bad */
  digestOk?: 0 | 1 | 2;
  salt?: Bytes32;
}

/** 32 random bytes: hides a committed report until it is revealed. */
export function randomSalt(): Bytes32 {
  const b = crypto.getRandomValues(new Uint8Array(32));
  return `0x${Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('')}` as Bytes32;
}

/** The charge the price implies for the billed seconds, rounded down as Compare.sol does. */
export const chargeFor = (priceMicroPerHour: bigint, billedS: number): bigint => (priceMicroPerHour * BigInt(billedS)) / 3600n;

export function buildReport(i: ReportInput): Report {
  if (i.endedAt < i.startedAt) throw new Error('endedAt is before startedAt');
  if (i.uptimeBps < 0 || i.uptimeBps > 10_000) throw new Error('uptimeBps must be 0 to 10,000');
  return {
    salt: i.salt ?? randomSalt(),
    uuidSetHash: uuidSetHash(i.uuids),
    modelHash: modelHash(i.gpuName),
    outputHash: i.outputHash ?? ZERO32,
    gpuCount: i.gpuCount ?? i.uuids.length,
    digestOk: i.digestOk ?? 0,
    vramMib: i.vramMib,
    tflopsMilli: i.tflopsMilli,
    startedAt: i.startedAt,
    endedAt: i.endedAt,
    billedS: i.billedS,
    uptimeBps: i.uptimeBps,
    priceMicroPerHour: i.priceMicroPerHour,
    chargedMicro: chargeFor(i.priceMicroPerHour, i.billedS),
  };
}

/** Uptime over a window from covered intervals [start, end): merged, clipped to the window, in basis points. */
export function uptimeOf(intervals: readonly (readonly [number, number])[], startedAt: number, endedAt: number): { coveredS: number; uptimeBps: number } {
  const span = endedAt - startedAt;
  if (span <= 0) return { coveredS: 0, uptimeBps: 0 };
  const xs = intervals.map(([a, b]) => [Math.max(a, startedAt), Math.min(b, endedAt)] as const).filter(([a, b]) => b > a).sort((x, y) => x[0] - y[0]);
  let covered = 0;
  let cur: [number, number] | null = null;
  for (const [a, b] of xs) {
    if (cur && a <= cur[1]) cur[1] = Math.max(cur[1], b);
    else {
      if (cur) covered += cur[1] - cur[0];
      cur = [a, b];
    }
  }
  if (cur) covered += cur[1] - cur[0];
  return { coveredS: covered, uptimeBps: Math.floor((covered * 10_000) / span) };
}
