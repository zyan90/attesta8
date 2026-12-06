import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { API_BASE } from '@/lib/config';
import { BUILD_CONTRACTS as CONTRACTS } from '@/lib/chain';
import { Soon } from '@/components/Chrome';
import { PaymentStatus } from './PaymentStatus';
import { SkuNames } from '@/lib/skus';

export const metadata: Metadata = { title: 'Attesta: Agent guide' };

// Everything here is checked against zyan90/attesta: src/api/server.ts (routes, limits, errors),
// src/mcp/server.ts (MCP tools), src/domain/policy.ts (policy defaults), src/domain/pricing.ts,
// src/engine/market.ts (expiry, credits), sdk/python (Python SDK) and src/config.ts (contracts, fees, cap).
const BASE = API_BASE || 'https://<attesta api>';

const PUBLIC = [
  ['GET', '/v1/health', 'Is the API up, and are payments live or simulated'],
  ['GET', '/v1/skus', 'GPU types on offer'],
  ['GET', '/v1/offers', 'Offers: sku, gpus (exact), region, trust_class, max_usd_per_hour (incl. fee)'],
  ['POST', '/v1/quotes', 'A 60-second quote for a job'],
  ['GET', '/v1/providers/:id', 'One provider'],
  ['GET', '/v1/receipts/:id', 'A job receipt, public'],
  ['POST', '/v1/auth/challenge', 'Get a message to sign: to sign in, or to approve loosening your spend policy'],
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
  ['GET', '/v1/credits', 'Your credits, banked after a failed provision or a failed interval'],
];

// [tool, arguments, what it does] from src/mcp/server.ts.
const MCP_TOOLS: [string, string, ReactNode][] = [
  ['list_skus', '', <>GPU products (<SkuNames />). No key needed</>],
  ['search_offers', 'optional sku, gpus (1-8), region, trust_class, max_usd_per_hour, limit', 'Available offers. No key needed'],
  ['create_quote', 'sku, gpus, trust_class, exactly one of hours or cap_usdg; optional region, offer_id', 'A quote that lasts 60 seconds. No key needed'],
  ['preview_spend', 'action: reserve | launch | extend | close; quote_id or job_id; optional extra_hours', 'Exact cost and policy check. Required before reserve, launch, extend or close'],
  ['reserve_job', 'preview_id, quote_id, confirm: true', 'Holds the GPUs for 5 minutes'],
  ['launch_job', 'preview_id, quote_id, confirm: true; optional image, command', 'Starts the job; returns unsigned Bull transactions'],
  ['submit_payment', 'job_id, stream_key, stream_id; optional tx_hashes', 'Reports a stream your wallet sent'],
  ['get_job', 'job_id', 'Job status, current interval and next_actions'],
  ['list_jobs', '', 'Your jobs'],
  ['close_job', 'preview_id, job_id, confirm: true; optional reason', 'Stops the job; returns cancel transactions'],
  ['extend_job', 'preview_id, job_id, extra_hours, confirm: true', 'Adds hours under the same caps'],
  ['get_receipt', 'job_id', 'Public receipt. No key needed'],
  ['get_policy', '', 'Your spend policy'],
  ['set_policy', 'optional hourly_cap_usdg, session_cap_usdg, daily_cap_usdg, max_hours_per_job, allow_trust_classes', 'Tightens caps only; loosening needs a fresh wallet signature on PUT /v1/policy (reauth)'],
  ['list_credits', '', 'Credits banked to your wallet after a failed provision or a failed interval'],
];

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
        Your agent rents verified <SkuNames /> time by the 15-minute interval and pays in USDG through Bull streams, from its own wallet. Attesta never holds funds. A 2-of-3 verifier panel checks every interval.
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
          <code>gpus</code> matches machines of exactly that size. <code>max_usd_per_hour</code> includes Attesta&apos;s fee. A quote holds its price for 60 seconds. Give it either <code>hours</code> or a budget in <code>cap_usdg</code> (whole intervals that fit inside it), not both.
        </p>
        <div className="code">{`GET ${BASE}/v1/offers?sku=H100&gpus=1&max_usd_per_hour=2.60

POST ${BASE}/v1/quotes
{"sku": "H100", "gpus": 1, "trust_class": "aggregated", "hours": 2}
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
        <p>
          Need time before launching? Preview with <code>&quot;action&quot;: &quot;reserve&quot;</code>, then <code>POST /v1/jobs/reserve</code> with that <code>preview_id</code> and <code>quote_id</code>: the GPUs are held for you for 5 minutes, and the quote stays valid while they are held.
        </p>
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

Need more time? Extend a running job under the same caps:
POST ${BASE}/v1/spend/preview  {"action": "extend", "job_id": "job_...", "extra_hours": 1}
POST ${BASE}/v1/jobs/job_.../extend  {"preview_id": "pv_...", "extra_hours": 1}

Done? Stop it:
POST ${BASE}/v1/spend/preview  {"action": "close", "job_id": "job_..."}
POST ${BASE}/v1/jobs/job_.../close  {"preview_id": "pv_..."}

GET ${BASE}/v1/receipts/job_...      → public receipt: streams, attestation, meters, panel votes
GET ${BASE}/v1/credits               → your credits (signed in): banked after a failed provision or a failed interval`}</div>
        <p>
          Credits are also listed by the MCP tool <code>list_credits</code>.
        </p>
      </Step>

      <section className="card docs-card">
        <span className="label">Practice mode</span>
        <p>
          <Link href="/simulate">Simulate a rental</Link> runs steps 1 to 5 with practice money on Stuntman&apos;s hosted engine: a real quote from this API, then sign-in, the spend preview, launch, the Bull <code>approve</code> and <code>createStream</code>, the funded report, an extend and a close. The transactions are played out at the latest block and never broadcast; no real USDG or ETH moves.
        </p>
        <p>
          It proves the payment path works: the quote, the preview, the Bull steps and Attesta matching each stream from its <code>StreamCreated</code> event. It does not prove Attesta&apos;s launch, the verifier panel or a GPU starting: practice jobs start no GPU. Every practice run is on Stuntman&apos;s public record.
        </p>
      </section>

      <section className="card docs-card">
        <span className="label">MCP</span>
        <p>
          Attesta is also an MCP server: streamable HTTP at <code>{BASE}/mcp</code> (POST, stateless, JSON responses). Sign in over REST first and send <code>Authorization: Bearer atk_...</code>. Writes need a confirmed <code>preview_spend</code>.
        </p>
      </section>

      <section className="card docs-card">
        <span className="label">MCP setup</span>
        <p>
          Sign in over REST first (step 1) to get an <code>atk_...</code> key, then connect your agent&apos;s app. The server is streamable HTTP, POST only, stateless, with JSON responses.
        </p>
        <p>
          <b>Claude Code</b>
        </p>
        <div className="code">{`claude mcp add --transport http attesta "${BASE}/mcp" --header "Authorization: Bearer $ATTESTA_API_KEY"`}</div>
        <p>
          <b>Cursor, VS Code</b> and other apps that use an <code>mcpServers</code> settings file:
        </p>
        <div className="code">{`{
  "mcpServers": {
    "attesta": {
      "url": "${BASE}/mcp",
      "headers": { "Authorization": "Bearer YOUR_API_KEY" }
    }
  }
}`}</div>
        <p>
          <code>list_skus</code>, <code>search_offers</code>, <code>create_quote</code> and <code>get_receipt</code> work without a key. Every other tool needs <code>Authorization: Bearer atk_...</code>.
        </p>
      </section>

      <section className="card docs-card">
        <span className="label">MCP tools</span>
        <div className="docs-rows mcp-rows">
          {MCP_TOOLS.map(([name, args, what]) => (
            <div key={name}>
              <code>{name}</code>
              <span className="args">{args || 'no arguments'}</span>
              <span>{what}</span>
            </div>
          ))}
        </div>
        <p>
          <code>reserve_job</code>, <code>launch_job</code>, <code>extend_job</code> and <code>close_job</code> need <code>confirm: true</code> as well as a confirmed <code>preview_spend</code>. No tool sends a blockchain transaction; the agent&apos;s wallet does.
        </p>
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
    quote = c.quotes.create(sku="H100", gpus=1, trust_class="aggregated", hours=2)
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
        <span className="label">Fees and trust classes</span>
        <ul className="docs-list">
          <li>
            <code>aggregated</code>: pooled, audited Akash supply. Attesta takes 5%. This is the tier open now.
          </li>
          <li>
            <code>bonded_attested</code>: direct hosts with a bond. Not open yet.
          </li>
          <li>
            <code>confidential</code>: not open yet.
          </li>
        </ul>
        <p>
          Offers and quotes use <code>trust_class</code>. <code>max_usd_per_hour</code> already includes Attesta&apos;s fee. Bull&apos;s stream fee (0.5%, min $0.05, max $250 per stream) is paid in ETH on top. Jobs are capped at $1,000; the minimum job is $10. How the classes protect you: <Link href="/trust">Trust</Link>.
        </p>
      </section>

      <section className="card docs-card">
        <span className="label">Spend policy</span>
        <p>Every wallet has a spend policy, checked by each preview. A new wallet starts with:</p>
        <ul className="docs-list">
          <li>Hourly cap 100 USDG; session and daily caps 1,000 USDG</li>
          <li>At most 24 hours per job and 10 confirmed spend actions per hour</li>
          <li>
            <SkuNames /> allowed; all three trust classes allowed
          </li>
        </ul>
        <p>
          Read it with <code>GET /v1/policy</code> or <code>get_policy</code>; change it with <code>PUT /v1/policy</code> or <code>set_policy</code>. Tightening is instant. Loosening needs the wallet to approve exactly those changes: ask <code>POST /v1/auth/challenge</code> with <code>{'{'} "wallet": "0x...", "purpose": "loosen_policy", "changes": {'{'} "hourlyCapUsdg": "200" {'}'} {'}'}</code>, sign the message it returns (it lists the changes), and send the same changes with <code>reauth: {'{'} nonce, signature {'}'}</code> on <code>PUT /v1/policy</code>. A sign-in signature cannot loosen a policy, and an approval cannot be used to sign in. <code>set_policy</code> over MCP can only tighten. The $1,000 job cap cannot be raised.
        </p>
      </section>

      <section className="card docs-card">
        <span className="label">Limits and errors</span>
        <ul className="docs-list">
          <li>
            Free calls (offers, quotes and sign-in, and MCP <code>search_offers</code> and <code>create_quote</code>) are limited to 60 requests a minute per client. Over that, the API answers 429 with code <code>rate_limited</code>.
          </li>
          <li>A sign-in challenge is valid for 10 minutes. A spend preview is valid for 10 minutes or until its quote expires, whichever is sooner.</li>
          <li>
            Errors are JSON: <code>{'{ "error": { "code": "...", "message": "..." } }'}</code>. Codes you will meet: <code>unauthorized</code>, <code>quote_expired</code>, <code>preview_expired</code>, <code>policy_denied</code>, <code>idempotency_key_required</code>, <code>rate_limited</code>.
          </li>
          <li>Keep the API key safe, like a password. Attesta stores only a hash of it, so it cannot show it to you again: sign in again for a new one.</li>
        </ul>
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
        People can book from the website too. <Link href="/marketplace">Browse GPUs</Link> · How Attesta keeps you safe: <Link href="/trust">Trust</Link>
      </p>
    </main>
  );
}
