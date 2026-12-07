// NEXT_PUBLIC_SIM_MODE=mock: a practice engine that answers from fixtures, in this tab, with nothing sent
// anywhere. Shapes follow Stuntman's hosted engine (stuntman 0.3.4: dist/witness.js, dist/engine.js,
// dist/attesta.js). The H100 price and quote line items were recorded from https://api.attestagpu.xyz on
// 2026-12-06 (POST /v1/quotes, 1 x H100, 3 h). The Bull steps are synthetic: the createStream calldata is laid
// out word by word as zyan90/attesta src/settlement/bull.ts reads it, with an empty fee-quote signature.
import { encodeAbiParameters, encodeEventTopics, keccak256, parseTransaction, recoverTransactionAddress, verifyMessage, type Hex } from 'viem';
import { BUILD_CONTRACTS, STREAM_CREATED_ABI, robinhood } from '../chain';
import { PRACTICE_EXECUTOR } from './calldata.ts';
import { SimError } from './errors.ts';
import { usdgMicro } from './hours.ts';
import type { AttestaInit, FundResult, RegisterResult, SimEngine } from './engine.ts';

export const MOCK_RPC_URL = 'mock://stuntman/w/practice';

/** Recorded from the live API on 2026-12-06: one aggregated Akash H100 offer. */
export const RECORDED_OFFER = {
  id: 'prv_akash:akash-h100-x1-0',
  provider_id: 'prv_akash',
  sku: 'H100',
  gpus: 1,
  trust_class: 'aggregated',
  region: 'akash',
  price_net_usdg_per_gpu_hour: '3.2864',
  attesta_fee_bps: 500,
  price_usdg_per_gpu_hour: '3.45072',
};

const PRACTICE_TREASURY = '0x5354554e544d414e00000000000000000000a77e';
const PROVIDER_PAYEE = '0x5354554e544d414e000000000000000000a4a54a'; // practice provider (synthetic)
const BULL_FEE_WEI = 20_000_000_000_000n; // about $0.05 in ETH (sample)
const GAS_PRICE = 10_000_000n; // 0.01 gwei
const GAS_LIMIT = 200_000n;

const fromMicro = (v: bigint) => {
  const s = v.toString().padStart(7, '0');
  const frac = s.slice(-6).replace(/0+$/, '');
  return `${s.slice(0, -6)}${frac ? `.${frac}` : ''}`;
};
const hex = (n: bigint | number) => `0x${BigInt(n).toString(16)}`;
const pad = (v: string) => v.replace(/^0x/, '').padStart(64, '0');
const later = (ms: number) => new Date(Date.now() + ms).toISOString();
const randHex = (bytes: number) => Array.from(crypto.getRandomValues(new Uint8Array(bytes)), (b) => b.toString(16).padStart(2, '0')).join('');

interface MockStream {
  key: string;
  kind: 'fee' | 'provider';
  payee: string;
  amountUsdg: string;
  durationSeconds: number;
  status: 'awaiting_funding' | 'active' | 'cancelled';
  streamId?: string;
}
interface MockTake {
  txHash: Hex;
  status: 'filled' | 'reverted';
  reason?: string;
  logs: { address: string; topics: Hex[]; data: Hex }[];
  to: string;
  data: string;
}

/** A practice engine in memory. Same interface as the hosted one; nothing leaves the tab. */
export class MockEngine implements SimEngine {
  private account = '';
  private eth = 0n;
  private usdg = 0n;
  private allowance = 0n;
  private nonce = 0;
  private nextStreamId = 4100n;
  private takes: MockTake[] = [];
  private used = new Set<string>();
  private challenges = new Map<string, string>();
  private quotes = new Map<string, Record<string, unknown>>();
  private previews = new Map<string, { action: string; ref: string; used: boolean }>();
  private jobs = new Map<string, { id: string; state: string; quote: Record<string, unknown>; planned: number; streams: MockStream[]; credits: string; authorized: string }>();

  async register(account: string, issued: string, signature: Hex): Promise<RegisterResult> {
    const message = `Stuntman witness\nAccount: ${account}\nIssued: ${issued}`;
    if (!(await verifyMessage({ address: account as Hex, message, signature }))) throw new SimError('signature does not match account', 401, 'bad_signature');
    this.account = account;
    return { account, endpoint: MOCK_RPC_URL };
  }

  async fund(token: string, raw: bigint): Promise<FundResult> {
    if (token === 'ETH') {
      this.eth += raw;
      return { symbol: 'ETH', decimals: 18, balance: this.eth.toString() };
    }
    if (token.toLowerCase() !== BUILD_CONTRACTS.usdg.toLowerCase()) throw new SimError('unknown practice token', 400, '-32602');
    this.usdg += raw;
    return { symbol: 'USDG', decimals: 6, balance: this.usdg.toString() };
  }

  rpcUrl(): string {
    return MOCK_RPC_URL;
  }

  /** JSON-RPC as the witness endpoint answers it, for the methods the practice flow uses. */
  async rpc(method: string, params: unknown[]): Promise<unknown> {
    await new Promise((r) => setTimeout(r, 120));
    switch (method) {
      case 'eth_chainId':
        return hex(robinhood.id);
      case 'eth_getTransactionCount':
        return hex(this.nonce);
      case 'eth_gasPrice':
        return hex(GAS_PRICE);
      case 'eth_estimateGas':
        return hex(GAS_LIMIT);
      case 'eth_sendRawTransaction':
        return this.take(params[0] as Hex);
      case 'eth_getTransactionReceipt': {
        const t = this.takes.find((x) => x.txHash === params[0]);
        return t ? { transactionHash: t.txHash, status: t.status === 'filled' ? '0x1' : '0x0', logs: t.logs } : null;
      }
      case 'stuntman_takes':
        return this.takes.map((t) => ({ txHash: t.txHash, status: t.status, reason: t.reason, logs: t.logs }));
      default:
        throw new SimError(`mock engine does not answer ${method}`, 0, '-32601');
    }
  }

  private async take(raw: Hex): Promise<Hex> {
    const tx = parseTransaction(raw);
    const from = await recoverTransactionAddress({ serializedTransaction: raw as Parameters<typeof recoverTransactionAddress>[0]['serializedTransaction'] });
    if (from.toLowerCase() !== this.account.toLowerCase()) throw new SimError('not the practice account', 0, '-32602');
    const to = (tx.to ?? '').toLowerCase();
    const data = (tx.data ?? '0x').toLowerCase();
    const value = tx.value ?? 0n;
    const gas = tx.gas ?? GAS_LIMIT;
    const fee = 'maxFeePerGas' in tx && tx.maxFeePerGas ? tx.maxFeePerGas : GAS_PRICE;
    const want = value + gas * fee;
    if (this.eth < want) {
      throw new SimError(`insufficient funds for gas * price + value: address ${from} have ${this.eth} want ${want}. Out of practice ETH: run "stuntman fund ETH 1" to add more.`, 0, '-32000');
    }
    const isCreate = to === BUILD_CONTRACTS.bullStreams.toLowerCase() && data.startsWith(BUILD_CONTRACTS.createStreamSelector);
    if (isCreate) {
      const again = this.takes.findIndex((t) => t.status === 'filled' && t.to === to && t.data === data);
      if (again >= 0) throw new SimError(`This repeats take ${again + 1}: the same Bull stream was already opened. Opening it again would lock the USDG twice. Report the first stream instead.`, 0, '-32000');
    }
    const txHash = keccak256(raw);
    this.nonce += 1;
    this.eth -= GAS_LIMIT * GAS_PRICE;
    const w = (i: number) => BigInt(`0x${data.slice(10 + i * 64, 10 + (i + 1) * 64) || '0'}`);
    const a = (i: number) => `0x${data.slice(10 + i * 64 + 24, 10 + (i + 1) * 64)}` as Hex;
    let t: MockTake;
    if (to === BUILD_CONTRACTS.usdg.toLowerCase() && data.startsWith(BUILD_CONTRACTS.approveSelector)) {
      this.allowance = w(1);
      t = { txHash, status: 'filled', logs: [], to, data };
    } else if (isCreate) {
      const amount = w(3);
      if (this.usdg < amount) {
        t = { txHash, status: 'reverted', reason: 'ERC20: transfer amount exceeds balance', logs: [], to, data };
      } else if (this.allowance < amount) {
        t = { txHash, status: 'reverted', reason: 'ERC20: insufficient allowance', logs: [], to, data };
      } else {
        this.usdg -= amount;
        this.allowance -= amount;
        this.eth -= value;
        const id = this.nextStreamId++;
        const start = BigInt(Math.floor(Date.now() / 1000));
        const topics = encodeEventTopics({ abi: STREAM_CREATED_ABI, eventName: 'StreamCreated', args: { id, payer: from, payee: a(0) } }) as Hex[];
        const logData = encodeAbiParameters(
          [{ type: 'address' }, { type: 'address' }, { type: 'uint256' }, { type: 'uint64' }, { type: 'uint64' }],
          [a(1), a(2), amount, start, start + w(5)],
        );
        t = { txHash, status: 'filled', logs: [{ address: BUILD_CONTRACTS.bullStreams, topics, data: logData }], to, data };
      }
    } else {
      t = { txHash, status: 'reverted', reason: 'execution reverted', logs: [], to, data };
    }
    this.takes.push(t);
    return txHash;
  }

  async attesta<T = unknown>(path: string, init: AttestaInit = {}): Promise<T> {
    await new Promise((r) => setTimeout(r, 160));
    const method = init.method ?? 'GET';
    const body = (init.body ?? {}) as Record<string, unknown>;
    const fail = (status: number, code: string, message: string) => {
      throw new SimError(message, status, code);
    };
    const ok = (v: unknown) => v as T;
    const [p, query = ''] = path.split('?');
    if (method === 'GET' && p === '/v1/offers') {
      const q = new URLSearchParams(query);
      const sku = q.get('sku');
      const gpus = q.get('gpus');
      return ok({ offers: (!sku || sku === 'H100') && (!gpus || gpus === '1') ? [RECORDED_OFFER] : [] });
    }
    if (method === 'POST' && p === '/v1/quotes') {
      if (body.sku !== 'H100' || Number(body.gpus ?? 1) !== 1) fail(409, 'inventory_unavailable', 'no matching offer is available right now');
      const gpus = Number(body.gpus ?? 1);
      const hours = Number(body.hours);
      const intervals = Math.round(hours * 4);
      const net = (usdgMicro(RECORDED_OFFER.price_net_usdg_per_gpu_hour) * BigInt(gpus) * BigInt(intervals)) / 4n;
      const feeU = (net * 500n) / 10_000n;
      const q = {
        quote_id: `qt_mock_${randHex(8)}`,
        expires_at: later(15 * 60_000),
        offer_id: RECORDED_OFFER.id,
        sku: 'H100',
        gpus,
        trust_class: 'aggregated',
        region: 'akash',
        hours,
        cap_usdg: null,
        interval_minutes: 15,
        planned_intervals: intervals,
        line_items: { providerNetUsdg: fromMicro(net), attestaFeeUsdg: fromMicro(feeU), attestaFeeBps: 500, totalUsdg: fromMicro(net + feeU), bullFeeEstimateUsd: ((intervals + 1) * 0.05).toFixed(2), bullStreams: intervals + 1 },
        max_exposure_usdg: fromMicro(net / BigInt(intervals) + feeU),
        notes: [],
      };
      this.quotes.set(q.quote_id, q);
      return ok(q);
    }
    if (method === 'POST' && p === '/v1/auth/challenge') {
      if (String(body.wallet).toLowerCase() !== this.account.toLowerCase()) fail(403, 'not_practice_wallet', 'not the practice wallet');
      const nonce = randHex(16);
      const message = `Attesta sign-in (Stuntman practice)\nWallet: ${this.account}\nRole: buyer\nChain ID: ${robinhood.id}\nNonce: ${nonce}\nIssued At: ${new Date().toISOString()}`;
      this.challenges.set(nonce, message);
      return ok({ nonce, message });
    }
    if (method === 'POST' && p === '/v1/auth/login') {
      const message = this.challenges.get(String(body.nonce));
      if (!message) fail(400, 'challenge_expired', 'sign-in challenge missing or expired');
      const good = await verifyMessage({ address: this.account as Hex, message: message!, signature: String(body.signature) as Hex }).catch(() => false);
      if (!good) fail(403, 'bad_signature', 'signature does not match wallet');
      return ok({ api_key: `atk_practice_${randHex(24)}`, wallet: this.account, kind: 'buyer', practice: true });
    }
    if (!init.apiKey?.startsWith('atk_practice_')) fail(401, 'practice_key_required', 'sign in first');
    if (method === 'POST' && (!init.idempotencyKey || init.idempotencyKey.length < 8)) fail(400, 'idempotency_key_required', 'Idempotency-Key required');

    if (method === 'POST' && p === '/v1/spend/preview') {
      const action = String(body.action);
      const ref = String(body.quote_id ?? body.job_id ?? '');
      const denials: string[] = [];
      if (action === 'launch') {
        const q = this.quotes.get(ref);
        if (!q) fail(404, 'not_found', 'quote not found');
        if (Date.parse(String(q!.expires_at)) < Date.now()) fail(400, 'quote_expired', 'quote expired; create a new one');
        const total = usdgMicro(String((q!.line_items as { totalUsdg: string }).totalUsdg));
        if (total < 10_000_000n) denials.push(`below_min_job: ${fromMicro(total)} is below the minimum job of 10 USDG`);
      }
      const id = `pv_mock_${randHex(8)}`;
      this.previews.set(id, { action, ref, used: false });
      return ok({ preview_id: id, action, allowed: denials.length === 0, denials, practice: true });
    }
    const usePreview = (id: unknown, action: string, ref: string) => {
      const pv = this.previews.get(String(id));
      if (!pv) fail(400, 'preview_required', 'preview first');
      if (pv!.used) fail(409, 'preview_used', 'preview already used');
      if (pv!.action !== action || pv!.ref !== ref) fail(400, 'preview_mismatch', 'preview does not match');
      pv!.used = true;
    };
    const view = (job: { id: string; state: string; quote: Record<string, unknown>; planned: number; streams: MockStream[]; credits: string; authorized: string }) => ({
      id: job.id,
      state: job.state,
      practice: true,
      interval_seconds: 900,
      planned_intervals: job.planned,
      authorized_usdg: job.authorized,
      credits_usdg: job.credits,
      streams: job.streams.map((s) => ({ key: s.key, kind: s.kind, status: s.status, stream_id: s.streamId ?? null, amount_usdg: s.amountUsdg, payee: s.payee })),
      next_actions: job.streams.filter((s) => s.status === 'awaiting_funding').map((s) => ({ kind: 'fund', stream_key: s.key, amount_usdg: s.amountUsdg, bull_fee_usd: '0.05', deadline: later(10 * 60_000), steps: this.steps(s), why: s.kind === 'fee' ? 'Attesta fee stream (practice)' : 'provider stream for interval 0 (practice)' })),
    });
    if (method === 'POST' && p === '/v1/jobs') {
      const q = this.quotes.get(String(body.quote_id));
      if (!q) fail(404, 'not_found', 'quote not found');
      if (Date.parse(String(q!.expires_at)) < Date.now()) fail(400, 'quote_expired', 'quote expired; create a new one');
      usePreview(body.preview_id, 'launch', String(body.quote_id));
      const li = q!.line_items as { providerNetUsdg: string; attestaFeeUsdg: string; totalUsdg: string };
      const planned = Number(q!.planned_intervals);
      const job = {
        id: `job_practice_${randHex(8)}`,
        state: 'bond_ready',
        quote: q!,
        planned,
        credits: '0',
        authorized: li.totalUsdg,
        streams: [
          { key: 'fee', kind: 'fee' as const, payee: PRACTICE_TREASURY, amountUsdg: li.attestaFeeUsdg, durationSeconds: planned * 900, status: 'awaiting_funding' as const },
          { key: 'slice:0', kind: 'provider' as const, payee: PROVIDER_PAYEE, amountUsdg: fromMicro(usdgMicro(li.providerNetUsdg) / BigInt(planned)), durationSeconds: 900, status: 'awaiting_funding' as const },
        ] as MockStream[],
      };
      this.jobs.set(job.id, job);
      return ok(view(job));
    }
    const m = /^\/v1\/jobs\/([^/]+)\/(funded|extend|close)$/.exec(p);
    const job = m ? this.jobs.get(decodeURIComponent(m[1])) : undefined;
    if (m && !job) fail(404, 'not_found', 'job not found');
    if (m && job && m[2] === 'funded') {
      const s = job.streams.find((x) => x.key === body.stream_key);
      if (!s) fail(400, 'unknown_stream', `no stream ${String(body.stream_key)} on this job`);
      if (s!.status !== 'awaiting_funding') fail(409, 'already_funded', 'stream already confirmed');
      const hashes = new Set((Array.isArray(body.tx_hashes) ? body.tx_hashes : []).map((h) => String(h).toLowerCase()));
      const hit = this.takes.find((t) => t.status === 'filled' && hashes.has(t.txHash.toLowerCase()) && t.logs.some((l) => BigInt(l.topics[1] ?? '0x0').toString() === String(body.stream_id)));
      if (!hit) fail(400, 'stream_not_found', `no practice stream ${String(body.stream_id)} yet`);
      if (this.used.has(hit!.txHash)) fail(409, 'stream_reused', 'stream id already used');
      this.used.add(hit!.txHash);
      s!.status = 'active';
      s!.streamId = String(body.stream_id);
      if (job.streams.filter((x) => x.key === 'fee' || x.key === 'slice:0').every((x) => x.status === 'active')) job.state = 'running';
      return ok(view(job));
    }
    if (m && job && m[2] === 'extend') {
      usePreview(body.preview_id, 'extend', job.id);
      const added = Math.ceil(Number(body.extra_hours) * 4);
      const li = job.quote.line_items as { attestaFeeUsdg: string };
      const feePer = usdgMicro(li.attestaFeeUsdg) / BigInt(job.planned);
      job.streams.push({ key: `fee:${job.streams.filter((x) => x.kind === 'fee').length}`, kind: 'fee', payee: PRACTICE_TREASURY, amountUsdg: fromMicro(feePer * BigInt(added)), durationSeconds: added * 900, status: 'awaiting_funding' });
      job.planned += added;
      return ok(view(job));
    }
    if (m && job && m[2] === 'close') {
      usePreview(body.preview_id, 'close', job.id);
      let back = 0n;
      for (const s of job.streams) {
        if (s.status === 'active') back += usdgMicro(s.amountUsdg);
        s.status = 'cancelled';
      }
      this.usdg += back;
      job.credits = fromMicro(back);
      job.state = 'refunded';
      return ok({ ...view(job), note: `Practice: ${fromMicro(back)} unvested USDG went back to the practice balance.` });
    }
    return fail(404, 'not_found', `${method} ${p} is not part of the practice API.`);
  }

  private steps(s: MockStream) {
    const raw = usdgMicro(s.amountUsdg);
    const from = this.account;
    const approve = `${BUILD_CONTRACTS.approveSelector}${pad(BUILD_CONTRACTS.bullStreams)}${pad(hex(raw))}`;
    const expiry = BigInt(Math.floor(Date.now() / 1000) + 600);
    const create =
      BUILD_CONTRACTS.createStreamSelector +
      [s.payee, PRACTICE_EXECUTOR, BUILD_CONTRACTS.usdg, hex(raw), '0x0', hex(s.durationSeconds), hex(9 * 32), hex(BULL_FEE_WEI), hex(expiry), '0x0'].map(pad).join('');
    return [
      { name: 'approve', transaction: { chainId: robinhood.id, from, to: BUILD_CONTRACTS.usdg, value: '0', data: approve } },
      { name: 'createStream', transaction: { chainId: robinhood.id, from, to: BUILD_CONTRACTS.bullStreams, value: BULL_FEE_WEI.toString(), data: create } },
    ];
  }
}
