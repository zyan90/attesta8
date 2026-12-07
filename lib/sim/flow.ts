// One practice rental, step by step, as typed events: register, quote, fund, sign in, launch, approve,
// createStream, funded, extend, close. The practice wallet is a fresh key made here with viem and kept in
// memory only; it signs locally and every transaction goes to the practice engine's JSON-RPC endpoint, which
// plays it out and never broadcasts it. Nothing here touches the connected wallet or the real payment path.
import { decodeEventLog, parseUnits, type Hex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { BUILD_CONTRACTS, STREAM_CREATED_ABI, robinhood } from '../chain';
import { checkSimStep, type SimStep } from './calldata.ts';
import { rpcCall, type SimEngine } from './engine.ts';
import { classify, simMessage, SimError, type SimErrorKind } from './errors.ts';
import { fitHours } from './hours.ts';
import { pickOffer } from './offers.ts';

export type StepName = 'register' | 'quote' | 'fund' | 'signin' | 'launch' | 'approve' | 'createStream' | 'funded' | 'extend' | 'close';
export const STEP_ORDER: StepName[] = ['register', 'quote', 'fund', 'signin', 'launch', 'approve', 'createStream', 'funded', 'extend', 'close'];

/** What to break on purpose, to see the guard that catches it. */
export type BreakIt = 'none' | 'low_eth' | 'no_usdg' | 'duplicate';

export interface SimInput {
  sku: string;
  gpus: number;
  hours: number;
  breakIt?: BreakIt;
}

export interface FundedStream {
  key: string;
  streamId: string;
  amountUsdg: string;
  txHashes: string[];
}

export interface SimResult {
  account: string;
  quoteId: string;
  hours: number;
  totalUsdg: string;
  jobId: string;
  streams: FundedStream[];
  extendedHours: number;
  creditsUsdg: string;
  checks: string[];
}

export type SimEvent =
  | { type: 'step'; step: StepName; status: 'running' | 'done' | 'skipped'; detail?: string; streamKey?: string; txHash?: string }
  | { type: 'failed'; step: StepName; kind: SimErrorKind; message: string; detail: string; streamKey?: string }
  | { type: 'result'; result: SimResult };

/** keccak256("StreamCreated(uint256,address,address,address,address,uint256,uint64,uint64)") */
export const STREAM_CREATED_TOPIC = '0x11329d7d55d43657768c9720255d640f43a18c79f1564b25e33492456fe95cc8';

export const PRACTICE_ETH_WEI = parseUnits('0.01', 18);
const LOW_ETH_WEI = 1_000n; // "break it: low eth": far less than gas plus the Bull fee
const RECEIPT_TIMEOUT_MS = 60_000;
const EXTEND_HOURS = 0.25;

interface Quote {
  quote_id: string;
  expires_at: string;
  hours: number | null;
  planned_intervals: number;
  line_items: { totalUsdg: string; providerNetUsdg: string; attestaFeeUsdg: string };
}
interface Offer {
  sku: string;
  gpus: number;
  trust_class?: string;
  price_usdg_per_gpu_hour: string;
}
interface JobView {
  id: string;
  state: string;
  interval_seconds?: number;
  planned_intervals?: number;
  credits_usdg?: string;
  streams: { key: string; kind: string; payee: string; amount_usdg: string; stream_id: string | null }[];
  next_actions?: { kind: string; stream_key: string; amount_usdg: string; steps?: SimStep[] }[];
}
interface Preview {
  preview_id: string;
  allowed: boolean;
  denials?: string[];
}

const idem = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

class StepFailure extends Error {
  step: StepName;
  cause: unknown;
  streamKey?: string;
  constructor(step: StepName, cause: unknown, streamKey?: string) {
    super(cause instanceof Error ? cause.message : String(cause));
    this.step = step;
    this.cause = cause;
    this.streamKey = streamKey;
  }
}

/** Run one practice rental. Yields each step as it starts and ends; stops at the first failure. */
export async function* runSimulation(engine: SimEngine, input: SimInput): AsyncGenerator<SimEvent, void, void> {
  const breakIt = input.breakIt ?? 'none';
  const checks: string[] = [];
  let current: StepName = 'register';
  let streamKey: string | undefined;
  const at = (s: StepName, key?: string) => {
    current = s;
    streamKey = key;
  };
  try {
    // ---- register: a fresh practice wallet, signed up with the engine
    at('register');
    yield { type: 'step', step: 'register', status: 'running' };
    const account = privateKeyToAccount(generatePrivateKey());
    const issued = new Date().toISOString();
    const signature = await account.signMessage({ message: `Stuntman witness\nAccount: ${account.address}\nIssued: ${issued}` });
    await engine.register(account.address, issued, signature);
    const chainId = Number(BigInt(String(await rpcCall(engine, 'eth_chainId'))));
    if (chainId !== robinhood.id) throw new SimError(`practice engine is on chain ${chainId}, not ${robinhood.id}`);
    checks.push(`practice chain is robinhood (${chainId})`);
    yield { type: 'step', step: 'register', status: 'done', detail: `practice wallet ${account.address.slice(0, 6)}…${account.address.slice(-4)}` };

    // ---- quote: a real price from Attesta, at least the 10 USDG minimum job
    at('quote');
    yield { type: 'step', step: 'quote', status: 'running' };
    const offers = await engine.attesta<{ offers: Offer[] }>(`/v1/offers?sku=${encodeURIComponent(input.sku)}&gpus=${input.gpus}`);
    // the price of an offer Attesta can actually quote: same SKU, exactly this many GPUs
    const price = pickOffer(offers.offers ?? [], input.sku, input.gpus)?.price_usdg_per_gpu_hour;
    if (!price) throw new SimError('no matching offer is available right now', 409, 'inventory_unavailable');
    const hours = fitHours(input.hours, price, input.gpus);
    if (hours === null) throw new SimError('no length fits the minimum job', 400, 'below_min_job');
    const getQuote = () => engine.attesta<Quote>('/v1/quotes', { method: 'POST', body: { sku: input.sku, gpus: input.gpus, trust_class: 'aggregated', hours } });
    let quote = await getQuote();
    const raised = hours !== input.hours ? ` (raised to ${hours} h for the 10 usdg minimum)` : '';
    yield { type: 'step', step: 'quote', status: 'done', detail: `${quote.line_items.totalUsdg} usdg for ${hours} h${raised}` };

    // ---- fund: practice ETH for gas and Bull fees, practice USDG for the job plus 1
    at('fund');
    yield { type: 'step', step: 'fund', status: 'running' };
    await engine.fund('ETH', breakIt === 'low_eth' ? LOW_ETH_WEI : PRACTICE_ETH_WEI);
    let fundedUsdg = 0n;
    const topUp = async (q: Quote) => {
      const need = parseUnits(q.line_items.totalUsdg, 6) + parseUnits('1', 6);
      if (breakIt === 'no_usdg' || need <= fundedUsdg) return;
      await engine.fund(BUILD_CONTRACTS.usdg, need - fundedUsdg);
      fundedUsdg = need;
    };
    await topUp(quote);
    yield {
      type: 'step',
      step: 'fund',
      status: 'done',
      detail: `${breakIt === 'low_eth' ? '0.000000000000001' : '0.01'} eth${breakIt === 'no_usdg' ? ', no usdg' : `, ${Number(fundedUsdg) / 1e6} usdg`} (practice)`,
    };

    // ---- sign in to the practice API as the practice wallet
    at('signin');
    yield { type: 'step', step: 'signin', status: 'running' };
    const ch = await engine.attesta<{ nonce: string; message: string }>('/v1/auth/challenge', { method: 'POST', body: { wallet: account.address, role: 'buyer' } });
    const login = await engine.attesta<{ api_key: string }>('/v1/auth/login', { method: 'POST', body: { nonce: ch.nonce, signature: await account.signMessage({ message: ch.message }) } });
    const apiKey = login.api_key;
    if (!/^atk_practice_/.test(apiKey ?? '')) throw new SimError('engine returned a key that is not a practice key');
    checks.push('api key is a practice key');
    yield { type: 'step', step: 'signin', status: 'done', detail: 'practice api key' };
    const post = <T>(path: string, body: unknown) => engine.attesta<T>(path, { method: 'POST', body, apiKey, idempotencyKey: idem() });

    // ---- launch: spend preview, then the job (a new quote once if this one expired)
    at('launch');
    yield { type: 'step', step: 'launch', status: 'running' };
    let job: JobView | undefined;
    for (let attempt = 0; !job; attempt++) {
      try {
        const pv = await post<Preview>('/v1/spend/preview', { action: 'launch', quote_id: quote.quote_id });
        if (!pv.allowed) throw new SimError((pv.denials ?? []).join('; ') || 'policy denied', 403, 'policy_denied');
        job = await post<JobView>('/v1/jobs', { preview_id: pv.preview_id, quote_id: quote.quote_id });
      } catch (e) {
        if (attempt > 0 || classify(e) !== 'quote_expired') throw e;
        quote = await getQuote();
        await topUp(quote);
        yield { type: 'step', step: 'launch', status: 'running', detail: `quote expired, new quote ${quote.line_items.totalUsdg} usdg` };
      }
    }
    checks.push('spend preview allowed by the default policy');
    yield { type: 'step', step: 'launch', status: 'done', detail: `job ${job.id}` };

    // ---- fund each stream Attesta asks for: approve, createStream, then report it
    let nonce = Number(BigInt(String(await rpcCall(engine, 'eth_getTransactionCount', [account.address, 'pending']))));
    const send = async (step: SimStep): Promise<Hex> => {
      const t = step.transaction;
      const value = BigInt(t.value === undefined || t.value === '' ? 0 : t.value);
      const call = { from: account.address, to: t.to, data: t.data, value: `0x${value.toString(16)}` };
      let gas: bigint;
      try {
        gas = (BigInt(String(await rpcCall(engine, 'eth_estimateGas', [call]))) * 13n) / 10n;
      } catch (e) {
        if (classify(e) !== 'other') throw e;
        gas = step.name === 'approve' ? 120_000n : 600_000n;
      }
      const gasPrice = BigInt(String(await rpcCall(engine, 'eth_gasPrice')));
      const raw = await account.signTransaction({
        type: 'eip1559',
        chainId: robinhood.id,
        nonce,
        to: t.to as Hex,
        data: t.data as Hex,
        value,
        gas,
        maxFeePerGas: gasPrice * 2n,
        maxPriorityFeePerGas: 0n,
      });
      const hash = String(await rpcCall(engine, 'eth_sendRawTransaction', [raw])) as Hex;
      nonce += 1;
      return hash;
    };
    const receipt = async (hash: Hex) => {
      const until = Date.now() + RECEIPT_TIMEOUT_MS;
      for (;;) {
        const r = (await rpcCall(engine, 'eth_getTransactionReceipt', [hash])) as { status?: string; logs?: { address: string; topics: Hex[]; data: Hex }[] } | null;
        if (r) {
          if (r.status !== '0x1') {
            const takes = (await rpcCall(engine, 'stuntman_takes', [50]).catch(() => [])) as { txHash?: string; reason?: string }[];
            const why = (Array.isArray(takes) ? takes : []).find((x) => x.txHash?.toLowerCase() === hash.toLowerCase())?.reason;
            throw new SimError(why ?? 'execution reverted');
          }
          return r;
        }
        if (Date.now() > until) throw new SimError('timed out waiting for the practice receipt', 0, 'unreachable');
        await sleep(1_000);
      }
    };

    const funded: FundedStream[] = [];
    const contracts = BUILD_CONTRACTS;
    const actions = (job.next_actions ?? []).filter((a) => a.kind === 'fund');
    if (!actions.length) throw new SimError('the practice job asked for no funding');
    for (const a of actions) {
      const s = job.streams.find((x) => x.key === a.stream_key);
      const steps = a.steps ?? [];
      const amountRaw = parseUnits(a.amount_usdg, 6);
      const interval = job.interval_seconds ?? 900;
      const durationSeconds = s?.kind === 'fee' ? interval * (job.planned_intervals ?? 0) : interval;
      const want = { chainId: robinhood.id, from: account.address, amountRaw, payee: s?.payee, durationSeconds: job.planned_intervals ? durationSeconds : undefined };
      const approve = steps.find((x) => x.name === 'approve');
      const create = steps.find((x) => x.name === 'createStream');
      if (!create) throw new SimError(`no createStream step for ${a.stream_key}`);
      const hashes: Hex[] = [];

      at('approve', a.stream_key);
      yield { type: 'step', step: 'approve', status: 'running', streamKey: a.stream_key };
      if (approve) {
        for (const c of checkSimStep(approve, want, contracts)) if (!checks.includes(c)) checks.push(c);
        const h = await send(approve);
        await receipt(h);
        hashes.push(h);
        yield { type: 'step', step: 'approve', status: 'done', streamKey: a.stream_key, txHash: h, detail: `${a.amount_usdg} usdg to bull streams` };
      } else {
        yield { type: 'step', step: 'approve', status: 'skipped', streamKey: a.stream_key, detail: 'allowance already set' };
      }

      at('createStream', a.stream_key);
      yield { type: 'step', step: 'createStream', status: 'running', streamKey: a.stream_key };
      for (const c of checkSimStep(create, want, contracts)) if (!checks.includes(c)) checks.push(c);
      const ch2 = await send(create);
      const r = await receipt(ch2);
      hashes.push(ch2);
      let streamId = '';
      for (const log of r.logs ?? []) {
        if (log.address.toLowerCase() !== contracts.bullStreams.toLowerCase() || log.topics[0]?.toLowerCase() !== STREAM_CREATED_TOPIC) continue;
        const ev = decodeEventLog({ abi: STREAM_CREATED_ABI, data: log.data, topics: log.topics as [Hex, ...Hex[]] });
        if (ev.args.payer.toLowerCase() !== account.address.toLowerCase()) continue;
        streamId = ev.args.id.toString();
      }
      if (!streamId) throw new SimError('no StreamCreated event in the practice receipt');
      yield { type: 'step', step: 'createStream', status: 'done', streamKey: a.stream_key, txHash: ch2, detail: `stream ${streamId}` };

      at('funded', a.stream_key);
      yield { type: 'step', step: 'funded', status: 'running', streamKey: a.stream_key };
      job = await post<JobView>(`/v1/jobs/${encodeURIComponent(job.id)}/funded`, { stream_key: a.stream_key, stream_id: streamId, tx_hashes: hashes });
      funded.push({ key: a.stream_key, streamId, amountUsdg: a.amount_usdg, txHashes: hashes });
      yield { type: 'step', step: 'funded', status: 'done', streamKey: a.stream_key, detail: `attesta matched stream ${streamId}` };

      if (breakIt === 'duplicate') {
        // the same createStream again: Stuntman refuses to open the same Bull stream twice
        const again = `${a.stream_key} again`;
        at('createStream', again);
        yield { type: 'step', step: 'createStream', status: 'running', streamKey: again, detail: 'sending the same stream again' };
        await send(create);
        throw new SimError('the engine accepted a repeated stream');
      }
    }
    checks.push(`attesta confirmed ${funded.length} streams from their stream created events`);

    // ---- extend by 15 minutes (the new fee stream is not funded in practice)
    at('extend');
    yield { type: 'step', step: 'extend', status: 'running' };
    const ev = await post<Preview>('/v1/spend/preview', { action: 'extend', job_id: job.id, extra_hours: EXTEND_HOURS });
    if (!ev.allowed) throw new SimError((ev.denials ?? []).join('; ') || 'policy denied', 403, 'policy_denied');
    job = await post<JobView>(`/v1/jobs/${encodeURIComponent(job.id)}/extend`, { preview_id: ev.preview_id, extra_hours: EXTEND_HOURS });
    const added = (job.next_actions ?? []).find((x) => x.stream_key.startsWith('fee:'));
    yield { type: 'step', step: 'extend', status: 'done', detail: `+15 min${added ? `, ${added.stream_key} left unfunded` : ''}` };

    // ---- close: unvested USDG goes back to the practice balance
    at('close');
    yield { type: 'step', step: 'close', status: 'running' };
    const cv = await post<Preview>('/v1/spend/preview', { action: 'close', job_id: job.id });
    if (!cv.allowed) throw new SimError((cv.denials ?? []).join('; ') || 'policy denied', 403, 'policy_denied');
    job = await post<JobView>(`/v1/jobs/${encodeURIComponent(job.id)}/close`, { preview_id: cv.preview_id });
    const credits = job.credits_usdg ?? '0';
    yield { type: 'step', step: 'close', status: 'done', detail: `${credits} usdg back · ${job.state}` };

    yield {
      type: 'result',
      result: { account: account.address, quoteId: quote.quote_id, hours, totalUsdg: quote.line_items.totalUsdg, jobId: job.id, streams: funded, extendedHours: EXTEND_HOURS, creditsUsdg: credits, checks },
    };
  } catch (e) {
    const f = e instanceof StepFailure ? e : new StepFailure(current, e, streamKey);
    yield { type: 'failed', step: f.step, kind: classify(f.cause), message: simMessage(f.cause), detail: f.message.slice(0, 240), ...(f.streamKey ? { streamKey: f.streamKey } : {}) };
  }
}
