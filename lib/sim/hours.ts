// Attesta's job limits (zyan90/attesta src/config.ts, and the default policy Stuntman's practice API uses):
// a job costs at least 10 USDG, is billed in 15-minute intervals and runs at most 24 hours.
export const MIN_JOB_USDG = 10;
export const INTERVAL_HOURS = 0.25;
export const MAX_HOURS = 24;

/** USDG (6 decimals) as integer micro-units, from a decimal string like "3.45072". */
export function usdgMicro(v: string): bigint {
  const m = /^(\d+)(?:\.(\d{0,6})\d*)?$/.exec(v.trim());
  if (!m) throw new Error(`not a usdg amount: ${v}`);
  return BigInt(m[1]) * 1_000_000n + BigInt((m[2] ?? '').padEnd(6, '0') || '0');
}

/**
 * The fewest hours, in whole 15-minute intervals, for which gpus x pricePerGpuHour reaches the minimum job.
 * Null when even 24 hours would not reach it, or the price is not positive.
 */
export function minHours(pricePerGpuHour: string, gpus: number, minUsdg = MIN_JOB_USDG): number | null {
  const perHour = usdgMicro(pricePerGpuHour) * BigInt(gpus);
  if (perHour <= 0n || !Number.isInteger(gpus) || gpus < 1) return null;
  const need = BigInt(Math.round(minUsdg * 1_000_000));
  // the smallest whole number of 15-minute intervals n with perHour * n / 4 >= need
  let intervals = (need * 4n + perHour - 1n) / perHour;
  if (intervals < 1n) intervals = 1n;
  const hours = Number(intervals) * INTERVAL_HOURS;
  return hours > MAX_HOURS ? null : hours;
}

/** hours, raised to the minimum if it is below it, on the 15-minute grid. Null if no length fits. */
export function fitHours(hours: number, pricePerGpuHour: string, gpus: number): number | null {
  const min = minHours(pricePerGpuHour, gpus);
  if (min === null) return null;
  const onGrid = Math.ceil(hours / INTERVAL_HOURS) * INTERVAL_HOURS;
  return Math.min(MAX_HOURS, Math.max(min, onGrid));
}
