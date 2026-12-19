// TypeScript mirrors of the onchain structs (docs/ARCHITECTURE.md 5.2, 9.1 and 11). uint64 values are
// bigint; every narrower integer is a number. Field order matches the Solidity structs, because
// abi.encode depends on it.
import type { Hex } from 'viem';

export type Address = Hex;
export type Bytes32 = Hex;

export interface NodeRecord {
  agent: Address;
  marketId: number;
  uuidSetHash: Bytes32;
  modelHash: Bytes32;
  gpuCount: number;
  vramMib: number;
  priceMicroPerHour: bigint;
  nonce: number;
}

export interface JobInput {
  jobId: Bytes32;
  segment: number;
  nodeIdx: number;
  buyer: Address;
  skuId: number;
  gpuCount: number;
  listedPriceMicroPerHour: bigint;
  maxEnd: number;
  validated: boolean;
}

export const Party = { Provider: 0, Buyer: 1 } as const;
export type Party = (typeof Party)[keyof typeof Party];

/** The same struct for both sides. digestOk: canary buyers only (0 n/a, 1 ok, 2 bad). */
export interface Report {
  salt: Bytes32;
  uuidSetHash: Bytes32;
  modelHash: Bytes32;
  outputHash: Bytes32;
  gpuCount: number;
  digestOk: number;
  vramMib: number;
  tflopsMilli: number;
  startedAt: number;
  endedAt: number;
  billedS: number;
  uptimeBps: number;
  priceMicroPerHour: bigint;
  chargedMicro: bigint;
}

export const ReadingKind = { Live: 0, Hardware: 1 } as const;

/** Submitted by a selected validator: kind 0 fills the live values, kind 1 the hardware values. */
export interface Reading {
  jobKey: Bytes32;
  kind: number;
  upBps: number;
  observedUpS: number;
  firstUpAt: number;
  coverageBps: number;
  uuidSetHash: Bytes32;
  modelHash: Bytes32;
  gpuCount: number;
  vramMib: number;
  tflopsMilli: number;
}

export interface OracleReading {
  asOf: number;
  fieldMask: number;
  uuidSetHash: Bytes32;
  modelHash: Bytes32;
  gpuCount: number;
  vramMib: number;
  tflopsMilli: number;
  upBps: number;
  observedUpS: number;
  firstUpAt: number;
  coverageBps: number;
}

/** One storage slot onchain. */
export interface Verdict {
  state: number;
  field: number;
  results: number;
  independent: number;
  deviating: number;
  missing: number;
  flags: number;
  policyVersion: number;
  finalizedAt: number;
}

export interface Policy {
  version: number;
  commitWindowS: number;
  revealWindowS: number;
  billedAbsS: number;
  billedRelBps: number;
  priceAbsMicro: number;
  priceRelBps: number;
  uptimeMinBps: number;
  uptimeAgreeBps: number;
  vramMinBps: number;
  vramAgreeBps: number;
  tflopsAgreeBps: number;
  startS: number;
  coverageMinBps: number;
  voiceUptimeBps: number;
  canaryRateBps: number;
  t1Min: number;
  t2Min: number;
  maxOpenJobsPerMarket: number;
}

export const FeeKind = { Base: 0, LiveAddOn: 1, Dispute: 2 } as const;

/** Field indices of Compare (5.2). */
export const FIELD = {
  gpu_uuid_set: 0,
  gpu_model: 1,
  gpu_count: 2,
  vram: 3,
  throughput: 4,
  output_hash: 5,
  billed_seconds: 6,
  price: 7,
  uptime: 8,
  start_time: 9,
} as const;
export const FIELD_NAMES = Object.keys(FIELD) as (keyof typeof FIELD)[];
export const FIELD_COUNT = 10;
/** Fields that must match for a `match` verdict. */
export const REQUIRED_FIELDS: readonly number[] = [0, 1, 6, 7, 8];
/** Fields independent voices may speak to: hardware 0 to 4, live 8 and 9. */
export const HARDWARE_FIELDS: readonly number[] = [0, 1, 2, 3, 4];
export const LIVE_FIELDS: readonly number[] = [8, 9];
export const VOICE_FIELD_MASK = 0b11_0001_1111;

export const STATE = { match: 0, insufficient_evidence: 1, mismatch: 2 } as const;
/** Two bits per field in Verdict.results. */
export const RESULT = { match: 0, mismatch: 1, insufficient: 2 } as const;
/** Three bits per field in Verdict.deviating. */
export const DEVIATING = { provider: 1, buyer: 2, voices: 4 } as const;
export const MISSING = { provider: 1, buyer: 2 } as const;

export const FLAG = {
  validated: 1 << 0,
  contradictedByIndependentVoices: 1 << 1,
  validationIncomplete: 1 << 2,
  oracleVoiceUsed: 1 << 3,
  loneDissent: 1 << 4,
  oracleMissing: 1 << 5,
  refined: 1 << 6,
  attestaOnlyEvidence: 1 << 7,
  attestaOnlyDissent: 1 << 8,
  attestaMajorityPanel: 1 << 9,
} as const;

/** ABI shapes, for abi.encode digests and EIP-712. */
export const REPORT_ABI = {
  type: 'tuple',
  components: [
    { name: 'salt', type: 'bytes32' },
    { name: 'uuidSetHash', type: 'bytes32' },
    { name: 'modelHash', type: 'bytes32' },
    { name: 'outputHash', type: 'bytes32' },
    { name: 'gpuCount', type: 'uint8' },
    { name: 'digestOk', type: 'uint8' },
    { name: 'vramMib', type: 'uint32' },
    { name: 'tflopsMilli', type: 'uint32' },
    { name: 'startedAt', type: 'uint32' },
    { name: 'endedAt', type: 'uint32' },
    { name: 'billedS', type: 'uint32' },
    { name: 'uptimeBps', type: 'uint16' },
    { name: 'priceMicroPerHour', type: 'uint64' },
    { name: 'chargedMicro', type: 'uint64' },
  ],
} as const;

export const POLICY_ABI = {
  type: 'tuple',
  components: [
    { name: 'version', type: 'uint16' },
    { name: 'commitWindowS', type: 'uint16' },
    { name: 'revealWindowS', type: 'uint16' },
    { name: 'billedAbsS', type: 'uint16' },
    { name: 'billedRelBps', type: 'uint16' },
    { name: 'priceAbsMicro', type: 'uint32' },
    { name: 'priceRelBps', type: 'uint16' },
    { name: 'uptimeMinBps', type: 'uint16' },
    { name: 'uptimeAgreeBps', type: 'uint16' },
    { name: 'vramMinBps', type: 'uint16' },
    { name: 'vramAgreeBps', type: 'uint16' },
    { name: 'tflopsAgreeBps', type: 'uint16' },
    { name: 'startS', type: 'uint16' },
    { name: 'coverageMinBps', type: 'uint16' },
    { name: 'voiceUptimeBps', type: 'uint16' },
    { name: 'canaryRateBps', type: 'uint16' },
    { name: 't1Min', type: 'uint16' },
    { name: 't2Min', type: 'uint16' },
    { name: 'maxOpenJobsPerMarket', type: 'uint16' },
  ],
} as const;

export const READING_ABI = {
  type: 'tuple',
  components: [
    { name: 'jobKey', type: 'bytes32' },
    { name: 'kind', type: 'uint8' },
    { name: 'upBps', type: 'uint16' },
    { name: 'observedUpS', type: 'uint32' },
    { name: 'firstUpAt', type: 'uint32' },
    { name: 'coverageBps', type: 'uint32' },
    { name: 'uuidSetHash', type: 'bytes32' },
    { name: 'modelHash', type: 'bytes32' },
    { name: 'gpuCount', type: 'uint8' },
    { name: 'vramMib', type: 'uint32' },
    { name: 'tflopsMilli', type: 'uint32' },
  ],
} as const;

export const ORACLE_READING_ABI = {
  type: 'tuple',
  components: [
    { name: 'asOf', type: 'uint32' },
    { name: 'fieldMask', type: 'uint16' },
    { name: 'uuidSetHash', type: 'bytes32' },
    { name: 'modelHash', type: 'bytes32' },
    { name: 'gpuCount', type: 'uint8' },
    { name: 'vramMib', type: 'uint32' },
    { name: 'tflopsMilli', type: 'uint32' },
    { name: 'upBps', type: 'uint16' },
    { name: 'observedUpS', type: 'uint32' },
    { name: 'firstUpAt', type: 'uint32' },
    { name: 'coverageBps', type: 'uint32' },
  ],
} as const;
