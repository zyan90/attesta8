// Runs a visitor's own rental in the browser. It builds the calls the marketplace, the provider agent and the buyer
// would send to AttestaRegistry, and judges the reports with the verifier's compare twin (lib/demo/twin, the
// TypeScript copy of Compare.sol). Nothing is sent anywhere: no network, no wallet, no chain. The node, the
// marketplace and the accounts are the ones in the Attesta Testnet recording (lib/demo/facts), and the run continues
// after its last block time.
import { keccak256, stringToHex } from 'viem';
import { FACTS } from './facts.ts';
import { compare, type SkuLimits } from './twin/compare.ts';
import { jobKey as jobKeyOf, modelHash, reportDigest } from './twin/hashes.ts';
import { FIELD_NAMES, type Bytes32, type JobInput, type NodeRecord, type Policy, type Report, type Verdict } from './twin/onchain.ts';
import { buildReport, type ReportInput } from './twin/report.ts';
import policyFile from './twin/policy-v1.json' with { type: 'json' };

const POLICY = policyFile.policy as Policy;
const SKUS: ReadonlyMap<number, SkuLimits> = new Map(policyFile.skus.map((s) => [s.skuId, { nominalVramMib: s.nominalVramMib, floorTflopsMilli: s.floorTflopsMilli }]));
const ALIASES: ReadonlyMap<string, number> = new Map(policyFile.aliases.map((a) => [modelHash(a.name), a.skuId]));
const ZERO32 = `0x${'0'.repeat(64)}` as Bytes32;
const MARKET_ID = 1;

/** The H100 node registered in the recording: the GPU the buyer rents. */
export const NODE: NodeRecord = { ...FACTS.node, priceMicroPerHour: BigInt(FACTS.node.priceMicroPerHour) };
/** The registered GPU (its UUID set hashes to the node's) and a different one, for the swap. */
export const REGISTERED_GPU = 'GPU-5f2c9a1e-7d3b-4c8a-9e61-0b4d2f8a7c35';
export const OTHER_GPU = 'GPU-0a1b2c3d-0000-4000-8000-000000000000';
const MARKETPLACE: Bytes32 = FACTS.marketplace;
const BUYER: Bytes32 = FACTS.buyer;
const REGISTRY: Bytes32 = FACTS.registry;
const LISTED = NODE.priceMicroPerHour; // 2 USDG per GPU-hour

/** What the visitor chooses. Money is in USDG per GPU-hour; times in minutes. */
export interface Choice {
  hours: number;
  providerReports: boolean;
  buyerReports: boolean;
  /** what the provider's report says it charged per GPU-hour, in micro-USDG */
  providerPriceMicro: bigint;
  /** extra minutes the provider bills beyond the real rental */
  providerExtraMin: number;
  /** whether the provider's report shows the registered GPU or a different one */
  providerGpu: 'registered' | 'other';
  /** the GPU model the provider's report names */
  providerModel: 'H100' | 'H200' | 'RTX 4090';
  /** uptime in basis points the buyer measured; the provider reports 100% */
  buyerUptimeBps: number;
}

export const HONEST: Choice = { hours: 1, providerReports: true, buyerReports: true, providerPriceMicro: LISTED, providerExtraMin: 0, providerGpu: 'registered', providerModel: 'H100', buyerUptimeBps: 10_000 };

/** The four recorded scenarios as choices: running one gives the verdict the real contracts stored. */
export const PRESETS: Record<string, Choice> = {
  honest: HONEST,
  overcharge: { ...HONEST, providerPriceMicro: 3_000_000n },
  'gpu-swap': { ...HONEST, providerGpu: 'other' },
  'no-buyer-report': { ...HONEST, buyerReports: false },
};

/** The simple version for the page: one thing the provider does, and whether the buyer reports. */
export const BEHAVIORS = [
  { id: 'fair', label: 'plays fair', choice: HONEST },
  { id: 'overcharge', label: 'overcharges', choice: PRESETS.overcharge! },
  { id: 'extra-time', label: 'bills 30 extra minutes', choice: { ...HONEST, providerExtraMin: 30 } },
  { id: 'gpu-swap', label: 'swaps the GPU', choice: PRESETS['gpu-swap']! },
  { id: 'fake-model', label: 'claims a better GPU', choice: { ...HONEST, providerModel: 'H200' } },
  { id: 'downtime', label: 'goes offline mid-rental', choice: { ...HONEST, buyerUptimeBps: 9_000 } },
] as const satisfies readonly { id: string; label: string; choice: Choice }[];

/** The choice for a provider behaviour, with or without the buyer's report. */
export const choiceFor = (behavior: string, buyerReports: boolean): Choice => ({ ...(BEHAVIORS.find((b) => b.id === behavior)?.choice ?? HONEST), buyerReports });

export interface Call {
  id: string;
  actor: 'Marketplace' | 'Provider agent' | 'Buyer' | 'Anyone';
  from: Bytes32;
  to: Bytes32;
  fn: string;
  args: unknown[];
  at: number;
  note: string;
}

export interface Run {
  id: string;
  createdAt: number;
  choice: Choice;
  jobKey: Bytes32;
  calls: Call[];
  reports: { provider: Report | null; buyer: Report | null };
  verdict: Verdict;
  /** the recorded scenario with the same choices, if any: its transactions ran on the real contracts */
  preset: string | null;
}

const sameChoice = (a: Choice, b: Choice) => (Object.keys(a) as (keyof Choice)[]).every((k) => a[k] === b[k]);

const zeroReport = (): Report => ({ salt: ZERO32, uuidSetHash: ZERO32, modelHash: ZERO32, outputHash: ZERO32, gpuCount: 0, digestOk: 0, vramMib: 0, tflopsMilli: 0, startedAt: 0, endedAt: 0, billedS: 0, uptimeBps: 0, priceMicroPerHour: 0n, chargedMicro: 0n });

/** Runs one rental. `n` numbers the run; `salt` hides the reports until they are revealed (random by default). */
export function runRental(c: Choice, n: number, salts?: { provider: Bytes32; buyer: Bytes32 }): Run {
  const head = FACTS.headTimestamp;
  const registeredAt = head + 60 + n * 10_000;
  const closedAt = registeredAt + c.hours * 3600;
  const id = `run-${n}`;
  const job: JobInput = {
    jobId: keccak256(stringToHex(`attesta testnet visitor rental ${n} ${registeredAt}`)),
    segment: 0,
    nodeIdx: 0,
    buyer: BUYER,
    skuId: 1,
    gpuCount: NODE.gpuCount,
    listedPriceMicroPerHour: LISTED,
    maxEnd: registeredAt + 6 * 3600,
    validated: false,
  };
  const key = jobKeyOf(MARKET_ID, job.jobId, job.segment);

  // what really happened: the buyer measures this; an honest provider reports the same
  const truth: ReportInput = { uuids: [REGISTERED_GPU], gpuName: 'H100', vramMib: NODE.vramMib, tflopsMilli: 700_000, startedAt: registeredAt, endedAt: closedAt, billedS: closedAt - registeredAt, uptimeBps: 10_000, priceMicroPerHour: LISTED, outputHash: keccak256(stringToHex('demo output')) };
  const provider = c.providerReports
    ? buildReport({
        ...truth,
        uuids: [c.providerGpu === 'registered' ? REGISTERED_GPU : OTHER_GPU],
        gpuName: c.providerModel,
        billedS: truth.billedS + c.providerExtraMin * 60,
        priceMicroPerHour: c.providerPriceMicro,
        ...(salts && { salt: salts.provider }),
      })
    : null;
  const buyer = c.buyerReports ? buildReport({ ...truth, uptimeBps: c.buyerUptimeBps, ...(salts && { salt: salts.buyer }) }) : null;

  const calls: Call[] = [];
  const call = (actor: Call['actor'], from: Bytes32, fn: string, args: unknown[], at: number, note: string) => calls.push({ id: `${id}-${calls.length + 1}`, actor, from, to: REGISTRY, fn, args, at, note });
  call('Marketplace', MARKETPLACE, 'registerJob', [MARKET_ID, job, [], '2000000000000000000000'], registeredAt, 'Register the rental and pay the 2,000 ATTESTA verification fee');
  call('Marketplace', MARKETPLACE, 'closeJob', [key], closedAt, `Close the rental after ${c.hours} hour${c.hours > 1 ? 's' : ''}`);
  let t = closedAt;
  if (provider) call('Provider agent', NODE.agent, 'commit', [key, 0, reportDigest(provider)], (t += 2), 'Provider commits a hash of its report');
  if (buyer) call('Buyer', BUYER, 'commit', [key, 1, reportDigest(buyer)], (t += 2), 'Buyer commits a hash of its report');
  t = closedAt + POLICY.commitWindowS + 1;
  if (provider) call('Provider agent', NODE.agent, 'reveal', [key, 0, provider, zeroReport(), false], t, 'Provider reveals its report');
  if (buyer) call('Buyer', BUYER, 'reveal', [key, 1, buyer, provider ?? zeroReport(), !!provider], (t += 2), provider ? 'Buyer reveals its report; the registry compares both and stores the verdict' : 'Buyer reveals its report');
  let finalizedAt = t;
  if (!provider || !buyer) {
    finalizedAt = closedAt + POLICY.commitWindowS + POLICY.revealWindowS + 1;
    call('Anyone', MARKETPLACE, 'finalize', [key, provider ?? zeroReport(), buyer ?? zeroReport(), (provider ? 1 : 0) | (buyer ? 2 : 0)], finalizedAt, 'The reveal window is over: anyone finalizes, and the registry stores the verdict');
  }

  const verdict = compare({ ...(provider && { p: provider }), ...(buyer && { b: buyer }), n: NODE, j: job, policy: POLICY, skus: SKUS, aliases: ALIASES, finalizedAt });
  const preset = Object.entries(PRESETS).find(([, p]) => sameChoice(p, c))?.[0] ?? null;
  return { id, createdAt: Date.now(), choice: c, jobKey: key, calls, reports: { provider, buyer }, verdict, preset };
}

export const STATE_NAME = ['match', 'insufficient_evidence', 'mismatch'] as const;

/** The verdict as the field table the page shows. */
export function fieldsOf(v: Verdict) {
  return FIELD_NAMES.map((f, i) => ({
    field: f as string,
    result: (['match', 'mismatch', 'insufficient_evidence'] as const)[(v.results >> (2 * i)) & 3]!,
    deviating: { provider: !!((v.deviating >> (3 * i)) & 1), buyer: !!((v.deviating >> (3 * i)) & 2) },
  }));
}

// ---------------------------------------------------------------- the visitor's runs, kept in this tab only

const KEY = 'attesta-testnet-runs';
const replacer = (_: string, v: unknown) => (typeof v === 'bigint' ? `${v}n` : v);
const reviver = (_: string, v: unknown) => (typeof v === 'string' && /^\d+n$/.test(v) ? BigInt(v.slice(0, -1)) : v);

export function loadRuns(): Run[] {
  try {
    const s = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(KEY) : null;
    return s ? (JSON.parse(s, reviver) as Run[]) : [];
  } catch {
    return [];
  }
}

export function saveRun(r: Run): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify([r, ...loadRuns()].slice(0, 20), replacer));
  } catch {
    // storage full or blocked: the run still shows on the page
  }
}

export const toJson = (v: unknown) => JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? x.toString() : x), 2);
