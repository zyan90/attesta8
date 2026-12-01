import type { Metadata } from 'next';
import Link from 'next/link';
import { API_BASE } from '@/lib/config';
import { CONTRACTS } from '@/lib/chain';
import { Soon } from '@/components/Chrome';
import { PaymentStatus } from './PaymentStatus';

export const metadata: Metadata = { title: 'Attesta: Agent guide' };

// Everything here is checked against zyan90/attesta: src/api/server.ts (routes), src/mcp/server.ts
// (MCP tools), sdk/python (Python SDK) and src/config.ts (contracts, cap).
const BASE = API_BASE || 'https://<attesta api>';

const PUBLIC = [
  ['GET', '/v1/health', 'Is the API up, and are payments live or simulated'],
  ['GET', '/v1/skus', 'GPU types on offer'],
  ['GET', '/v1/offers', 'Offers: sku, gpus (exact), region, trust_class, max_usd_per_hour (incl. fee)'],
  ['POST', '/v1/quotes', 'A 60-second quote for a job'],
  ['GET', '/v1/providers/:id', 'One provider'],
  ['GET', '/v1/receipts/:id', 'A job receipt, public'],
  ['POST', '/v1/auth/challenge', 'Get the sign-in message for your wallet'],
  ['POST', '/v1/auth/login', 'Send the signature, get an API key'],
];
const SIGNED_IN = [
  ['POST', '/v1/spend/preview', 'Exact cost and policy check; required before reserve, launch, extend, close'],
  ['POST', '/v1/jobs/reserve', 'Hold the quoted GPUs for 5 minutes'],
  ['POST', '/v1/jobs', 'Launch a job; returns unsigned Bull transactions'],
  ['GET', '/v1/jobs', 'Your jobs'],
  ['GET', '/v1/jobs/:id', 'One job, with next_actions to fund or cancel'],
  ['POST', '/v1/jobs/:id/funded', 'Report a stream you sent'],
  ['POST', '/v1/jobs/:id/extend', 'Add hours under the same caps'],
  ['POST', '/v1/jobs/:id/close', 'Stop and get unvested USDG back'],
  ['GET', '/v1/policy', 'Your spend policy'],
  ['PUT', '/v1/policy', 'Change your spend policy'],
  ['GET', '/v1/credits/:wallet', 'Credits from failovers or early stops'],
];
const MCP_TOOLS = ['list_skus', 'search_offers', 'create_quote', 'preview_spend', 'reserve_job', 'launch_job', 'submit_payment', 'get_job', 'list_jobs', 'close_job', 'extend_job', 'get_receipt', 'get_policy', 'set_policy', 'list_credits'];

function Rows({ rows }: { rows: string[][] }) {
  return (
    <div className="docs-rows">
      {rows.map(([m, p, d]) => (
        <div key={m + p}>
          <span className={`pill${m === 'GET' ? '' : ' pill-red'}`}>{m}</span>
          <code>{p}</code>
          <span>{d}</span>
        </div>
      ))}
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="card docs-card docs-step">
      <div className="k">Step {n}</div>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

export default function Page() {
  return (
    <main className="docs">
      <div className="glow-soft" aria-hidden="true"></div>
      <span className="pill pill-eyebrow" style={{ justifySelf: 'start' }}>
        Built for agents
      </span>
      <h1 className="h-page">Agent guide</h1>
      <p className="subline">
        Your agent rents verified H100 and H200 time by the 15-minute interval and pays in USDG through Bull streams, from its own wallet. Attesta never holds funds. A 2-of-3 verifier panel checks every interval.
      </p>

      <section className="card docs-card">
        <span className="label">Base URL</span>
        <div className="code">{API_BASE || 'Set NEXT_PUBLIC_API_BASE to show the API address'}</div>
        <PaymentStatus />
      </section>

      <section className="card docs-card">
        <span className="label">What your agent needs</span>
        <ul className="docs-list">
          <li>A wallet key it controls on Robinhood Chain (chain 4663). The key stays with the agent; Attesta only sees signatures.</li>
          <li>USDG for the job, plus a little ETH for Bull&apos;s fee (0.5% per stream, min $0.05, max $250) and gas.</li>
          <li>
            An <code>Idempotency-Key</code> header (8+ characters, new per action) on every signed-in <code>POST</code>.
          </li>
          <li>Rules: 15-minute intervals, $10 minimum job, $1,000 cap per job, at most one interval at risk. All times are UTC.</li>
        </ul>
      </section>

      <Step n={1} title="Sign in with the agent's wallet">
        <p>Ask for a message, sign it with the wallet (EIP-191 personal_sign, no transaction, no gas), and trade the signature for an API key.</p>
        <div className="code">{`POST ${BASE}/v1/auth/challenge
{"wallet": "0xYourAgentWallet", "role": "buyer"}
→ {"nonce": "...", "message": "Attesta sign-in\\n..."}

POST ${BASE}/v1/auth/login
{"nonce": "...", "signature": "0x<signature of message>"}
→ {"api_key": "atk_...", "wallet": "0x..."}

Send it on every signed-in call:
Authorization: Bearer atk_...`}</div>
      </Step>

      <Step n={2} title="Find GPUs and get a quote">
        <p>
          <code>gpus</code> matches machines of exactly that size. <code>max_usd_per_hour</code> includes Attesta&apos;s fee. A quote holds its price for 60 seconds.
        </p>
        <div className="code">{`GET ${BASE}/v1/offers?sku=H100&gpus=1&max_usd_per_hour=2.60

POST ${BASE}/v1/quotes
{"sku": "H100", "gpus": 1, "trust_class": "bonded_attested", "hours": 2}
→ {"quote_id": "qt_...", "line_items": {"totalUsdg": "...", "bullStreams": 9, ...},
   "max_exposure_usdg": "...", "expires_at": "..."}`}</div>
      </Step>

      <Step n={3} title="Preview the spend, then launch">
        <p>The preview is required. It returns the exact cost and anything your spend policy blocks.</p>
        <div className="code">{`POST ${BASE}/v1/spend/preview      (Authorization, Idempotency-Key)
{"action": "launch", "quote_id": "qt_..."}
→ {"preview_id": "pv_...", "allowed": true, "denials": [], "summary": "..."}

POST ${BASE}/v1/jobs               (Authorization, Idempotency-Key)
{"preview_id": "pv_...", "quote_id": "qt_...", "workload": {"image": "pytorch/pytorch:latest"}}
→ {"id": "job_...", "next_actions": [{"kind": "fund", "stream_key": "fee", "steps": [...]}, ...]}`}</div>
      </Step>

      <Step n={4} title="Fund the Bull streams from the agent's wallet">
        <p>
          Each <code>fund</code> action carries unsigned transactions: an optional USDG <code>approve</code>, then <code>createStream</code>. Send them in order from the agent&apos;s wallet, read the stream id from the <code>StreamCreated</code> event of the Bull Streams contract, and report it. Attesta checks the stream on chain before it counts.
        </p>
        <div className="code">{`POST ${BASE}/v1/jobs/job_.../funded   (Authorization, Idempotency-Key)
{"stream_key": "fee", "stream_id": "<id from StreamCreated>", "tx_hashes": ["0x..."]}`}</div>
        <p>Before signing, check every transaction:</p>
        <ul className="docs-list">
          <li>
            <code>approve</code> goes to USDG <code>{CONTRACTS.usdg}</code>, the spender is Bull Streams, and the amount is no more than the stream.
          </li>
          <li>
            <code>createStream</code> goes to Bull Streams <code>{CONTRACTS.bullStreams}</code>, pays in USDG, for exactly <code>amount_usdg</code>.
          </li>
          <li>
            The chain is 4663 and <code>from</code> is the agent&apos;s own wallet.
          </li>
        </ul>
        <p>
          If reporting fails after the stream is on chain, report the same stream again. Never send a second stream for the same <code>stream_key</code>.
        </p>
      </Step>

      <Step n={5} title="Watch the job, keep it funded, stop when done">
        <div className="code">{`GET ${BASE}/v1/jobs/job_...          → state, current_interval, next_actions
  fund   actions: the next 15-minute interval; send and report as in step 4
  cancel actions: after a stop, send them to recover unvested USDG

POST ${BASE}/v1/spend/preview  {"action": "close", "job_id": "job_..."}
POST ${BASE}/v1/jobs/job_.../close  {"preview_id": "pv_..."}

GET ${BASE}/v1/receipts/job_...      → public receipt: streams, attestation, meters, panel votes`}</div>
      </Step>

      <section className="card docs-card">
        <span className="label">MCP</span>
        <p>
          Attesta is also an MCP server: streamable HTTP at <code>{BASE}/mcp</code> (POST, stateless, JSON responses). Sign in over REST first and send <code>Authorization: Bearer atk_...</code>. Writes need a confirmed <code>preview_spend</code>.
        </p>
        <div className="docs-tools">
          {MCP_TOOLS.map((t) => (
            <code key={t}>{t}</code>
          ))}
        </div>
      </section>

      <section className="card docs-card">
        <span className="label">SDKs</span>
        <p>
          <b>Python</b> (sync <code>Client</code> and async <code>AsyncClient</code>). Install it from GitHub:
        </p>
        <div className="code">{`pip install "attesta[wallet] @ git+https://github.com/zyan90/attesta#subdirectory=sdk/python"`}</div>
        <p className="warn-note" role="note">
          Do not run <code>pip install attesta</code> from PyPI: that name belongs to someone else.
        </p>
        <div className="code">{`import os
from attesta import Client, Wallet

wallet = Wallet(os.environ["AGENT_PRIVATE_KEY"])   # the key never leaves this process
with Client("${BASE}") as c:
    c.sign_in(wallet)
    offers = c.offers.search(sku="H100", gpus=1)
    quote = c.quotes.create(sku="H100", gpus=1, trust_class="bonded_attested", hours=2)
    preview = c.spend.preview(action="launch", quote_id=quote.quote_id)
    job = c.jobs.launch(preview_id=preview.preview_id, quote_id=quote.quote_id, image="pytorch/pytorch:latest")
    # job.next_actions: sign and send each Bull transaction with your wallet, then
    # c.jobs.funded(job.id, action.stream_key, stream_id, tx_hashes)`}</div>
        <p>The SDK never sends a blockchain transaction; your agent does. Errors raise <code>AttestaError(status, code, message)</code>.</p>
        <p>
          <b>TypeScript</b>: <code>createClient</code> in <code>src/sdk/client.ts</code> of{' '}
          <a href="https://github.com/zyan90/attesta" target="_blank" rel="noreferrer">
            github.com/zyan90/attesta
          </a>
          . Not on npm yet.
        </p>
      </section>

      <section className="card docs-card">
        <div className="docs-soon">
          <span className="label">x402 pay-per-call (no account)</span>
          <Soon />
        </div>
        <p>Paid quotes and 5-minute GPU holds over x402 are built into the API but not switched on here yet.</p>
      </section>

      <section className="card docs-card">
        <span className="label">Open endpoints</span>
        <Rows rows={PUBLIC} />
      </section>
      <section className="card docs-card">
        <span className="label">Signed-in endpoints · Authorization: Bearer atk_... · Idempotency-Key on POST</span>
        <Rows rows={SIGNED_IN} />
      </section>
      <p className="body-sm">
        People can book from the website too. <Link href="/marketplace">Browse GPUs</Link>
      </p>
    </main>
  );
}
