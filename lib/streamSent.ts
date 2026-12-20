// A stream the buyer's wallet sent for a job, remembered in this browser until Attesta confirms it, so a
// retry confirms that same stream instead of paying for a second one (lib/fund.ts). The createStream
// hash is remembered the moment the wallet sends it, before its receipt, so a lost receipt (an RPC
// error, a closed tab) cannot lead to a second stream. Kept free of wagmi and the build env so it can
// be unit tested.
import { decodeEventLog, isAddressEqual, type Address, type Hex } from 'viem';

/** Timotheia Streams event, as proven in zyan90/attesta indexer/abis/bull.ts. The stream id is `id`. */
export const STREAM_CREATED_ABI = [
  {
    type: 'event',
    name: 'StreamCreated',
    inputs: [
      { name: 'id', type: 'uint256', indexed: true },
      { name: 'payer', type: 'address', indexed: true },
      { name: 'payee', type: 'address', indexed: true },
      { name: 'arbiter', type: 'address', indexed: false },
      { name: 'asset', type: 'address', indexed: false },
      { name: 'amount', type: 'uint256', indexed: false },
      { name: 'start', type: 'uint64', indexed: false },
      { name: 'end', type: 'uint64', indexed: false },
    ],
  },
] as const;

/**
 * Either a stream whose id is known (`streamId`), or a createStream that was sent but not yet read
 * back (`pending`, its transaction hash). `hashes` are every transaction sent for it, in order.
 */
export type SentStream = { streamId: string; hashes: string[] } | { pending: Hex; hashes: string[] };

/** The part of Storage used here (localStorage in the browser). */
export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

const memKey = (jobId: string, streamKey: string) => `attesta.stream.${jobId}.${streamKey}`;
const STREAM_ID = /^[A-Za-z0-9_-]{1,80}$/; // what POST /v1/jobs/:id/funded accepts
const TX_HASH = /^0x[0-9a-fA-F]{64}$/;

export function remember(kv: KV | undefined, jobId: string, streamKey: string, v: SentStream) {
  try {
    kv?.setItem(memKey(jobId, streamKey), JSON.stringify(v));
  } catch {
    /* storage blocked: nothing is remembered */
  }
}

/** The remembered stream, or null if there is none or it is not in a shape this code wrote. */
export function recall(kv: KV | undefined, jobId: string, streamKey: string): SentStream | null {
  try {
    const v = JSON.parse(kv?.getItem(memKey(jobId, streamKey)) ?? 'null');
    if (!v || typeof v !== 'object' || !Array.isArray(v.hashes) || !v.hashes.every((h: unknown) => typeof h === 'string')) return null;
    if (typeof v.streamId === 'string' && STREAM_ID.test(v.streamId)) return { streamId: v.streamId, hashes: v.hashes };
    if (typeof v.pending === 'string' && TX_HASH.test(v.pending)) return { pending: v.pending as Hex, hashes: v.hashes };
    return null;
  } catch {
    return null;
  }
}

export function forget(kv: KV | undefined, jobId: string, streamKey: string) {
  try {
    kv?.removeItem(memKey(jobId, streamKey));
  } catch {
    /* nothing stored */
  }
}

/** The id of the stream `me` created, from a createStream receipt's logs on the Streams contract. */
export function streamIdFromLogs(logs: readonly { address: string; data: Hex; topics: readonly Hex[] }[], streams: Address, me: Address): string | undefined {
  let id: string | undefined;
  for (const log of logs) {
    if (!isAddressEqual(log.address as Address, streams)) continue;
    try {
      const ev = decodeEventLog({ abi: STREAM_CREATED_ABI, data: log.data, topics: log.topics as [Hex, ...Hex[]] });
      if (ev.eventName === 'StreamCreated' && isAddressEqual(ev.args.payer, me)) id = ev.args.id.toString();
    } catch {
      /* another event on the same contract */
    }
  }
  return id;
}
