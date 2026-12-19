// Attesta Testnet: a recording of the real Attesta contracts judging four rentals on a blank local chain (anvil,
// chain id 31337, not a fork). Recorded by zyan90/attesta-verifier scripts/record-demo.ts; that repository's CI
// reruns it and checks the file is unchanged. Copy demo/attesta-testnet.json from there to update this one.
// Nothing here talks to a network or a wallet: the Simulate page and the Attesta Scan pages replay this file.
import recording from './attesta-testnet.json' with { type: 'json' };

export type Hex = `0x${string}`;

export interface DemoLog {
  address: Hex;
  contract: string | null;
  event: string | null;
  args: Record<string, unknown> | null;
}

export interface DemoTx {
  hash: Hex;
  block: number;
  timestamp: number;
  from: Hex;
  fromLabel: string | null;
  to: Hex | null;
  toLabel: string | null;
  created: Hex | null;
  createdLabel: string | null;
  nonce: number;
  status: string;
  gasUsed: string;
  call: { contract: string | null; fn: string | null; args: unknown[] | null };
  logs: DemoLog[];
}

export interface DemoBlock {
  number: number;
  hash: Hex;
  timestamp: number;
  gasUsed: string;
  transactions: Hex[];
}

export interface DemoStep {
  scenario: string;
  label: string;
  actor: string;
  txs: Hex[];
}

export type VerdictState = 'match' | 'mismatch' | 'insufficient_evidence';
export type FieldResult = 'match' | 'mismatch' | 'insufficient_evidence';

export interface DemoScenario {
  id: string;
  title: string;
  summary: string;
  verdict: {
    jobKey: Hex;
    state: VerdictState;
    fields: { field: string; result: FieldResult; deviating: { provider: boolean; buyer: boolean } }[];
    missing: { provider: boolean; buyer: boolean };
    recomputedFromLogs: boolean;
  };
}

export interface Recording {
  chain: { id: number; name: string; note: string };
  recordedWith: string;
  contracts: Record<string, Hex>;
  accounts: Record<string, Hex>;
  scenarios: DemoScenario[];
  steps: DemoStep[];
  blocks: DemoBlock[];
  transactions: DemoTx[];
}

export const DEMO = recording as unknown as Recording;

const TX = new Map(DEMO.transactions.map((t) => [t.hash.toLowerCase(), t]));
const LABEL = new Map<string, string>();
for (const [name, a] of Object.entries(DEMO.contracts)) LABEL.set(a.toLowerCase(), name);
for (const t of DEMO.transactions) {
  if (t.fromLabel) LABEL.set(t.from.toLowerCase(), t.fromLabel);
  if (t.to && t.toLabel) LABEL.set(t.to.toLowerCase(), t.toLabel);
}

export const tx = (hash: string): DemoTx | undefined => TX.get(hash.toLowerCase());
export const block = (n: number): DemoBlock | undefined => DEMO.blocks[n];
export const labelOf = (a: string | null | undefined): string | null => (a ? (LABEL.get(a.toLowerCase()) ?? null) : null);
export const scenario = (id: string): DemoScenario | undefined => DEMO.scenarios.find((s) => s.id === id);
export const setupSteps = (): DemoStep[] => DEMO.steps.filter((s) => s.scenario === 'setup');
export const stepsOf = (id: string): DemoStep[] => DEMO.steps.filter((s) => s.scenario === id);

/** Every address that appears on the chain: contracts, senders and receivers. */
export function addresses(): Hex[] {
  const all = new Set<string>();
  for (const a of Object.values(DEMO.contracts)) all.add(a.toLowerCase());
  for (const t of DEMO.transactions) {
    all.add(t.from.toLowerCase());
    if (t.to) all.add(t.to.toLowerCase());
  }
  return [...all] as Hex[];
}

/** Transactions sent from, sent to, or creating `a`, oldest first. */
export const txsOf = (a: string): DemoTx[] => {
  const l = a.toLowerCase();
  return DEMO.transactions.filter((t) => t.from.toLowerCase() === l || t.to?.toLowerCase() === l || t.created?.toLowerCase() === l);
};

export const short = (h: string, head = 6, tail = 4) => (h.length > head + tail + 1 ? `${h.slice(0, head)}…${h.slice(-tail)}` : h);

/** UTC date and time of a block, like 2026-12-20 01:00:36 UTC. */
export const utc = (ts: number) => `${new Date(ts * 1000).toISOString().replace('T', ' ').slice(0, 19)} UTC`;

const E18 = 10n ** 18n;
/** 18-decimal token amount as whole tokens with thousands separators, e.g. 3,000,000 ATTESTA. */
export function attesta(raw: unknown): string {
  const v = BigInt(String(raw));
  const whole = v / E18;
  const frac = v % E18;
  return `${whole.toLocaleString('en-US')}${frac ? '.' + frac.toString().padStart(18, '0').replace(/0+$/, '').slice(0, 4) : ''} ATTESTA`;
}

const PARTY = ['provider', 'buyer'];

/** One line in plain words for a decoded event; null when there is nothing to say beyond its name. */
export function describe(l: DemoLog): string | null {
  const a = (l.args ?? {}) as Record<string, string | number>;
  switch (l.event) {
    case 'MarketplaceRegistered':
      return `Marketplace #${a.marketId} registered, signing key ${short(String(a.key))}`;
    case 'DepositLocked':
      return `${attesta(a.amount)} locked as the marketplace deposit (refundable)`;
    case 'CreditToppedUp':
      return `${attesta(a.amount)} of prepaid verification fees`;
    case 'Funded':
      return `Subsidy vault funded with ${attesta(a.amount)}`;
    case 'NodeRegistered':
      return `Node #${a.nodeIdx} registered for agent ${short(String(a.agent))}`;
    case 'JobRegistered':
      return `Rental registered as job ${short(String(a.jobKey), 10, 6)}`;
    case 'Drawn':
    case 'SubsidyApplied':
      return `Subsidy covers ${attesta(a.amount)} of the fee`;
    case 'FeeCharged':
      return `Verification fee ${attesta(a.amount)}: ${attesta(a.toPool)} to validator work, ${attesta(a.toBurn)} to burn`;
    case 'JobClosed':
      return `Rental closed at ${utc(Number(a.closedAt))}`;
    case 'Committed':
      return `The ${PARTY[Number(a.party)]} committed a hash of its report (hidden until the reveal)`;
    case 'Revealed':
      return `The ${PARTY[Number(a.party)]} revealed its report`;
    case 'VerdictFinalized':
      return `Verdict stored: ${(['match', 'insufficient_evidence', 'mismatch'] as const)[Number(a.state)]}`;
    case 'Transfer':
      return `${attesta(a.value)} from ${labelOf(String(a.from)) ?? short(String(a.from))} to ${labelOf(String(a.to)) ?? short(String(a.to))}`;
    case 'Approval':
      return `${labelOf(String(a.owner)) ?? short(String(a.owner))} lets ${labelOf(String(a.spender)) ?? short(String(a.spender))} spend ${attesta(a.value)}`;
    default:
      return null;
  }
}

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
