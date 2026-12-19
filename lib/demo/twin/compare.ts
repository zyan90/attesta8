// The TypeScript twin of Compare.sol (docs/ARCHITECTURE.md 6). Pure and deterministic: the same inputs
// give the same Verdict bits as the contract, checked against the shared vectors in
// packages/core/vectors/compare-v1.json. Every choice the document leaves open is in docs/DECISIONS.md.
import {
  DEVIATING,
  FIELD_COUNT,
  FLAG,
  LIVE_FIELDS,
  MISSING,
  REQUIRED_FIELDS,
  RESULT,
  STATE,
  VOICE_FIELD_MASK,
  type Bytes32,
  type JobInput,
  type NodeRecord,
  type OracleReading,
  type Policy,
  type Reading,
  type Report,
  type Verdict,
} from './onchain.ts';

/** Where a voice comes from. Only `genesis` (an Attesta seat) is an Attesta voice. */
export type VoiceSource = 'open' | 'genesis' | 'oracle';

/** One independent voice, already checked by the caller to be fresh and authorised. */
export interface Voice {
  source: VoiceSource;
  /** Bit per field the voice speaks to; only fields 0 to 4, 8 and 9 are ever read. */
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

export interface SkuLimits {
  nominalVramMib: number;
  floorTflopsMilli: number;
}

export interface CompareInput {
  p?: Report;
  b?: Report;
  n: NodeRecord;
  j: JobInput;
  voices?: readonly Voice[];
  policy: Policy;
  /** skuId -> nominal VRAM and throughput floor (setSku). */
  skus: ReadonlyMap<number, SkuLimits>;
  /** modelHash -> skuId (setAlias). */
  aliases: ReadonlyMap<string, number>;
  finalizedAt?: number;
}

const HW_MASK = 0b00_0001_1111;
const LIVE_MASK = 0b11_0000_0000;
const ZERO32 = `0x${'0'.repeat(64)}`;

/** A validator reading as a voice: kind 0 speaks to the live fields, kind 1 to the hardware fields. */
export const voiceFromReading = (r: Reading, seat: 'open' | 'genesis'): Voice => ({ ...pickValues(r), source: seat, fieldMask: r.kind === 0 ? LIVE_MASK : r.kind === 1 ? HW_MASK : 0 });

/** An oracle reading as a voice, limited to the fields its slot allows. */
export const voiceFromOracle = (o: OracleReading, slotMask: number): Voice => ({ ...pickValues(o), source: 'oracle', fieldMask: o.fieldMask & slotMask & VOICE_FIELD_MASK });

function pickValues(x: Reading | OracleReading): Omit<Voice, 'source' | 'fieldMask'> {
  return { uuidSetHash: x.uuidSetHash, modelHash: x.modelHash, gpuCount: x.gpuCount, vramMib: x.vramMib, tflopsMilli: x.tflopsMilli, upBps: x.upBps, observedUpS: x.observedUpS, firstUpAt: x.firstUpAt, coverageBps: x.coverageBps };
}

/** bytes32 equality regardless of hex case. */
const same = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
const absDiff = (a: number, b: number): number => (a > b ? a - b : b - a);
/** |a - b| within `bps` of the larger value. */
const withinRel = (a: number, b: number, bps: number): boolean => absDiff(a, b) * 10_000 <= Math.max(a, b) * bps;
/** |a - b| within max(abs, rel bps of the larger), integer division as in Solidity. */
function withinAbsRel(a: number, b: number, abs: number, relBps: number): boolean {
  const tol = Math.max(abs, Math.floor((Math.max(a, b) * relBps) / 10_000));
  return absDiff(a, b) <= tol;
}
function withinAbsRelBig(a: bigint, b: bigint, abs: bigint, relBps: bigint): boolean {
  const larger = a > b ? a : b;
  const rel = (larger * relBps) / 10_000n;
  const tol = abs > rel ? abs : rel;
  return (a > b ? a - b : b - a) <= tol;
}

/** The value a party's report gives for comparison with a voice on a field. */
interface Side {
  uuidSetHash: Bytes32;
  sku: number;
  gpuCount: number;
  vramMib: number;
  tflopsMilli: number;
  upBps: number;
  observedUpS: number;
  startedAt: number;
}

export function compare(input: CompareInput): Verdict {
  const { p, b, n, j, policy: pol, skus, aliases } = input;
  const skuOf = (h: Bytes32): number => aliases.get(h.toLowerCase()) ?? 0;
  const limits = skus.get(j.skuId);
  const results = new Array<number>(FIELD_COUNT).fill(RESULT.insufficient);
  const dev = new Array<number>(FIELD_COUNT).fill(0);
  let independent = 0;
  let flags = j.validated ? FLAG.validated : 0;
  const missing = (p ? 0 : MISSING.provider) | (b ? 0 : MISSING.buyer);
  const P = DEVIATING.provider;
  const B = DEVIATING.buyer;
  const BOTH = P | B;

  const vramOk = (v: number): boolean => limits !== undefined && v * 10_000 >= limits.nominalVramMib * pol.vramMinBps;
  const tflopsOk = (v: number): boolean => limits !== undefined && v >= limits.floorTflopsMilli;
  const expectedCharge = (r: Report): bigint => (r.priceMicroPerHour * BigInt(r.billedS)) / 3600n;
  const chargeOk = (a: bigint, c: bigint): boolean => withinAbsRelBig(a, c, BigInt(pol.priceAbsMicro), BigInt(pol.priceRelBps));

  // Two-party checks: objective failures (against the job, node, sku limits or the price) name the
  // failing side; a pure disagreement between the two sides names both.
  if (p && b) {
    const check = (f: number, objective: number, disagree: boolean): void => {
      const d = objective !== 0 ? objective : disagree ? BOTH : 0;
      results[f] = d !== 0 ? RESULT.mismatch : RESULT.match;
      dev[f] = d;
    };
    const side = (bit: number, fails: boolean): number => (fails ? bit : 0);

    check(0, side(P, !same(p.uuidSetHash, n.uuidSetHash)) | side(B, !same(b.uuidSetHash, n.uuidSetHash)), !same(p.uuidSetHash, b.uuidSetHash));
    {
      const skuN = skuOf(n.modelHash);
      const jobNode = j.skuId === 0 || skuN !== j.skuId ? BOTH : 0;
      const skuP = skuOf(p.modelHash);
      const skuB = skuOf(b.modelHash);
      check(1, jobNode | side(P, skuP === 0 || skuP !== j.skuId) | side(B, skuB === 0 || skuB !== j.skuId), skuP !== skuB);
    }
    check(2, (j.gpuCount !== n.gpuCount ? BOTH : 0) | side(P, p.gpuCount !== j.gpuCount) | side(B, b.gpuCount !== j.gpuCount), p.gpuCount !== b.gpuCount);
    check(3, limits === undefined ? BOTH : side(P, !vramOk(p.vramMib)) | side(B, !vramOk(b.vramMib)), !withinRel(p.vramMib, b.vramMib, pol.vramAgreeBps));
    check(4, limits === undefined ? BOTH : side(P, !tflopsOk(p.tflopsMilli)) | side(B, !tflopsOk(b.tflopsMilli)), !withinRel(p.tflopsMilli, b.tflopsMilli, pol.tflopsAgreeBps));
    check(6, 0, !withinAbsRel(p.billedS, b.billedS, pol.billedAbsS, pol.billedRelBps));
    check(
      7,
      side(P, p.priceMicroPerHour !== j.listedPriceMicroPerHour || !chargeOk(p.chargedMicro, expectedCharge(p))) | side(B, b.priceMicroPerHour !== j.listedPriceMicroPerHour || !chargeOk(b.chargedMicro, expectedCharge(b))),
      p.priceMicroPerHour !== b.priceMicroPerHour || !chargeOk(p.chargedMicro, b.chargedMicro),
    );
    check(8, side(P, p.uptimeBps < pol.uptimeMinBps) | side(B, b.uptimeBps < pol.uptimeMinBps), absDiff(p.uptimeBps, b.uptimeBps) > pol.uptimeAgreeBps);
    check(9, 0, absDiff(p.startedAt, b.startedAt) > pol.startS);
  }

  // Field 5: a canary buyer's bad digest is a mismatch on its own (the provider's output failed);
  // otherwise both hashes must be present and equal; a canary buyer's good digest is a match.
  if (b && b.digestOk === 2) {
    results[5] = RESULT.mismatch;
    dev[5] = P;
  } else if (p && b && !same(p.outputHash, ZERO32) && !same(b.outputHash, ZERO32)) {
    results[5] = same(p.outputHash, b.outputHash) ? RESULT.match : RESULT.mismatch;
    dev[5] = same(p.outputHash, b.outputHash) ? 0 : BOTH;
  } else if (b && b.digestOk === 1) {
    results[5] = RESULT.match;
  }

  // Independent voices.
  const voices = input.voices ?? [];
  const speaks = (v: Voice, f: number): boolean => ((v.fieldMask & VOICE_FIELD_MASK) >> f) & 1 ? !LIVE_FIELDS.includes(f) || v.coverageBps >= pol.coverageMinBps : false;
  const sideOf = (r: Report): Side => ({
    uuidSetHash: r.uuidSetHash,
    sku: skuOf(r.modelHash),
    gpuCount: r.gpuCount,
    vramMib: r.vramMib,
    tflopsMilli: r.tflopsMilli,
    upBps: r.uptimeBps,
    observedUpS: Math.floor((r.billedS * r.uptimeBps) / 10_000),
    startedAt: r.startedAt,
  });
  const sideOfVoice = (v: Voice): Side => ({ uuidSetHash: v.uuidSetHash, sku: skuOf(v.modelHash), gpuCount: v.gpuCount, vramMib: v.vramMib, tflopsMilli: v.tflopsMilli, upBps: v.upBps, observedUpS: v.observedUpS, startedAt: v.firstUpAt });
  // Does voice value `v` agree with value `x` on field f? Voices must also pass the absolute rules.
  const agrees = (v: Side, x: Side, f: number): boolean => {
    switch (f) {
      case 0:
        return same(v.uuidSetHash, x.uuidSetHash);
      case 1:
        return v.sku !== 0 && v.sku === x.sku;
      case 2:
        return v.gpuCount === x.gpuCount;
      case 3:
        return vramOk(v.vramMib) && withinRel(v.vramMib, x.vramMib, pol.vramAgreeBps);
      case 4:
        return tflopsOk(v.tflopsMilli) && withinRel(v.tflopsMilli, x.tflopsMilli, pol.tflopsAgreeBps);
      case 8:
        return absDiff(v.upBps, x.upBps) <= pol.voiceUptimeBps && withinAbsRel(v.observedUpS, x.observedUpS, pol.billedAbsS, pol.billedRelBps);
      case 9:
        return absDiff(v.startedAt, x.startedAt) <= pol.startS;
      default:
        return false;
    }
  };
  // The lower median of each value of a set of mutually agreeing voices.
  const median = (vs: Side[]): Side => {
    const mid = (k: (s: Side) => number): number => vs.map(k).sort((x, y) => x - y)[Math.floor((vs.length - 1) / 2)]!;
    return { ...vs[0]!, vramMib: mid((s) => s.vramMib), tflopsMilli: mid((s) => s.tflopsMilli), upBps: mid((s) => s.upBps), observedUpS: mid((s) => s.observedUpS), startedAt: mid((s) => s.startedAt) };
  };

  let counted = 0;
  let countedGenesis = 0;
  for (const v of voices) {
    let any = false;
    for (let f = 0; f < FIELD_COUNT; f++) if (speaks(v, f)) any = true;
    if (!any) continue;
    counted++;
    if (v.source === 'genesis') countedGenesis++;
    if (v.source === 'oracle') flags |= FLAG.oracleVoiceUsed;
  }
  if (counted > 0 && counted === countedGenesis) flags |= FLAG.attestaOnlyEvidence;

  for (let f = 0; f < FIELD_COUNT; f++) {
    const vs = voices.filter((v) => speaks(v, f));
    if (!vs.length) continue;
    if (vs.some((v) => v.source !== 'genesis')) independent |= 1 << f;
    if (!p || !b) continue; // a field a party never reported stays insufficient
    const ps = sideOf(p);
    const bs = sideOf(b);
    if (results[f] === RESULT.match) {
      let a = 0;
      let c = 0;
      let cNonAttesta = 0;
      for (const v of vs) {
        const vv = sideOfVoice(v);
        if (agrees(vv, ps, f) && agrees(vv, bs, f)) a++;
        else {
          c++;
          if (v.source !== 'genesis') cNonAttesta++;
        }
      }
      if (c >= 2 && c > a && cNonAttesta >= 1) {
        results[f] = RESULT.mismatch;
        dev[f] = BOTH;
        flags |= FLAG.contradictedByIndependentVoices;
      } else if (c >= 1) {
        dev[f] |= DEVIATING.voices;
        if (c >= 2 && c > a) flags |= FLAG.attestaOnlyDissent;
        else if (c === 1) flags |= FLAG.loneDissent;
      }
    } else if (results[f] === RESULT.mismatch) {
      // Attribution only: never changes the state, needs a non-Attesta voice and voices that agree.
      if (!vs.some((v) => v.source !== 'genesis')) continue;
      const sides = vs.map(sideOfVoice);
      const together = sides.every((x) => sides.every((y) => agrees(x, y, f)));
      if (!together) continue;
      const m = median(sides);
      const d = (agrees(m, ps, f) ? 0 : P) | (agrees(m, bs, f) ? 0 : B);
      if (d !== 0) dev[f] = d;
    }
  }

  let state: number = STATE.match;
  let field = 0;
  const first = results.findIndex((r) => r === RESULT.mismatch);
  if (first >= 0) {
    state = STATE.mismatch;
    field = first;
  } else if (REQUIRED_FIELDS.some((f) => results[f] === RESULT.insufficient)) {
    state = STATE.insufficient_evidence;
  }
  let packedResults = 0;
  let deviating = 0;
  for (let f = 0; f < FIELD_COUNT; f++) {
    packedResults |= results[f]! << (2 * f);
    deviating |= dev[f]! << (3 * f);
  }
  return { state, field, results: packedResults >>> 0, independent, deviating: deviating >>> 0, missing, flags, policyVersion: pol.version, finalizedAt: input.finalizedAt ?? 0 };
}
