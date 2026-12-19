// Formatting shared by the Simulate page and Attesta Scan. No data in here, so the browser can load it alone.
export type Hex = `0x${string}`;
export type VerdictState = 'match' | 'mismatch' | 'insufficient_evidence';
export type FieldResult = 'match' | 'mismatch' | 'insufficient_evidence';

export const short = (h: string, head = 6, tail = 4) => (h.length > head + tail + 1 ? `${h.slice(0, head)}…${h.slice(-tail)}` : h);

/** UTC date and time of a block, like 2026-12-20 01:00:36 UTC. */
export const utc = (ts: number) => `${new Date(ts * 1000).toISOString().replace('T', ' ').slice(0, 19)} UTC`;

export const VERDICT_TEXT: Record<VerdictState, string> = {
  match: 'match',
  mismatch: 'mismatch',
  insufficient_evidence: 'insufficient evidence',
};

/** What a field means in a report, for the verdict table. */
export const FIELD_TEXT: Record<string, string> = {
  gpu_uuid_set: 'the exact GPUs',
  gpu_model: 'GPU model',
  gpu_count: 'GPU count',
  vram: 'memory',
  throughput: 'measured throughput',
  output_hash: 'output hash',
  billed_seconds: 'time billed',
  price: 'price',
  uptime: 'uptime',
  start_time: 'start time',
};
