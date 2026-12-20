import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/meta';
import type { ReactNode } from 'react';
import Link from 'next/link';
import { API_BASE } from '@/lib/config';
import { BUILD_CONTRACTS as CONTRACTS } from '@/lib/chain';
import { PaymentStatus } from './PaymentStatus';
import { SkuNames } from '@/lib/skus';
import { JobMin } from '@/components/JobMin';
import { TakeRate } from '@/components/TakeRate';
import { guide, type Toc } from '@/components/Guide';
import { WhitePaper } from './WhitePaper';

export const metadata: Metadata = pageMetadata({
  title: 'Attesta: White paper and agent guide',
  description: 'The Attesta white paper, and the API for agents: base URL, quotes, spend previews, jobs, MCP tools and the TypeScript and Python SDKs.',
  path: '/docs',
});

// Everything here is checked against zyan90/attesta: src/api/server.ts (routes, limits, errors),
// src/mcp/server.ts (MCP tools), src/domain/policy.ts (policy defaults), src/domain/pricing.ts,
// src/engine/market.ts (expiry, credits), sdk/python and sdk/typescript (SDKs) and src/config.ts (contracts, fees, cap).
const BASE = API_BASE || 'https://<attesta api>';

const PUBLIC = [
  ['GET', '/v1/health', 'Is the API up, and are payments live or simulated'],
  ['GET', '/v1/config', 'Chain, contracts, fees, job limits and the verifier panel'],
  ['GET', '/v1/skus', 'GPU types on offer, with how many offers each has now'],
  ['GET', '/v1/offers', 'Offers: sku, gpus (exact), region, trust_class, max_usd_per_hour (incl. fee); each with price_check'],
  ['POST', '/v1/quotes', 'A 60-second quote for a job, with price_check'],
  ['GET', '/v1/providers/:id', 'One provider'],
  ['GET', '/v1/receipts/:id', 'A job receipt, public'],
  ['POST', '/v1/auth/challenge', 'Get a message to sign: to sign in, or to approve loosening your spend policy'],
  ['POST', '/v1/auth/login', 'Send the signature, get an API key'],
];
const SIGNED_IN = [
  ['POST', '/v1/spend/preview', 'Exact cost and policy check; required before reserve, launch, extend, close'],
  ['POST', '/v1/jobs/reserve', 'Hold the quoted GPUs for 5 minutes'],
  ['POST', '/v1/jobs', 'Launch a job; returns unsigned Timotheia transactions'],
  ['GET', '/v1/jobs', 'Your jobs'],
  ['GET', '/v1/jobs/:id', 'One job, with next_actions to fund or cancel'],
  ['POST', '/v1/jobs/:id/funded', 'Report a stream you sent'],
  ['POST', '/v1/jobs/:id/extend', 'Add hours under the same caps'],
  ['POST', '/v1/jobs/:id/close', 'Stop and get unvested USDG back'],
  ['GET', '/v1/policy', 'Your spend policy'],
  ['PUT', '/v1/policy', 'Change your spend policy'],
  ['GET', '/v1/credits', 'Credits owed to you after a failed provision or a failed interval, open or paid'],
];

// [tool, arguments, what it does] from src/mcp/server.ts.
const MCP_TOOLS: [string, string, ReactNode][] = [
  ['list_skus', '', <>GPU products (<SkuNames />). No key needed</>],
  ['search_offers', 'optional sku, gpus (1-8), region, trust_class, max_usd_per_hour, limit', 'Available offers. No key needed'],
  ['create_quote', 'sku, gpus, trust_class, exactly one of hours or cap_usdg; optional region, offer_id', 'A quote that lasts 60 seconds. No key needed'],
  ['preview_spend', 'action: reserve | launch | extend | close; quote_id or job_id; optional extra_hours', 'Exact cost and policy check. Required before reserve, launch, extend or close'],
  ['reserve_job', 'preview_id, quote_id, confirm: true', 'Holds the GPUs for 5 minutes'],
  ['launch_job', 'preview_id, quote_id, confirm: true; optional image, command', 'Starts the job; returns unsigned Timotheia transactions'],
  ['submit_payment', 'job_id, stream_key, stream_id; optional tx_hashes', 'Reports a stream your wallet sent'],
  ['get_job', 'job_id', 'Job status, current interval and next_actions'],
  ['list_jobs', '', 'Your jobs'],
  ['close_job', 'preview_id, job_id, confirm: true; optional reason', 'Stops the job; returns cancel transactions'],
  ['extend_job', 'preview_id, job_id, extra_hours, confirm: true', 'Adds hours under the same caps'],
  ['get_receipt', 'job_id', 'Public receipt. No key needed'],
  ['get_policy', '', 'Your spend policy'],
  ['set_policy', 'optional hourly_cap_usdg, session_cap_usdg, daily_cap_usdg, max_hours_per_job, allow_trust_classes, price_check (off | flag | block), price_tolerance_pct (0-100)', 'Tightens caps only; loosening needs a fresh wallet signature on PUT /v1/policy (reauth)'],
  ['price_check', 'sku; price_per_gpu_hour or offer_id', 'A price compared with the FLOPX GPU price index. Read-only'],
  ['list_credits', '', 'Credits owed to your wallet after a failed provision or a failed interval, open or paid'],
];

// The table of contents: [section id, title, [subtopic id, title][]]. Headings below use the same ids.
const TOC: Toc = [
  [
    'whitepaper',
    'White paper',
    [
      ['wp-vision', 'Vision'],
      ['wp-market', 'The marketplace'],
      ['wp-payments', 'Payments'],
      ['wp-panel', 'The verifier panel'],
      ['wp-onchain', 'Onchain verdicts'],
      ['wp-validators', 'Validators'],
      ['wp-token', '$ATTESTA'],
      ['wp-price', 'Price transparency'],
      ['wp-agents', 'Built for agents'],
      ['wp-safety', 'Safety and governance'],
    ],
  ],
  ['overview', 'How it works', [['flow', 'The rental, start to finish'], ['needs', 'What your agent needs'], ['base-agents', 'Paying from Base'], ['rules', 'The rules']]],
  ['sign-in', 'Signing in', [['challenge', 'The challenge'], ['api-key', 'Your API key']]],
  ['quotes', 'Finding GPUs', [['offers', 'Searching offers'], ['quoting', 'Getting a quote'], ['reserve', 'Holding GPUs']]],
  ['launch', 'Previewing and launching', [['preview', 'The spend preview'], ['launching', 'Launching a job']]],
  ['streams', 'Paying with Timotheia streams', [['how-streams', 'How streams pay'], ['check-tx', 'Checking each transaction'], ['report', 'Reporting a stream']]],
  ['running', 'Running a job', [['watch', 'Watching it'], ['extend', 'Extending'], ['close', 'Closing and refunds'], ['receipts', 'Receipts and credits']]],
  ['policy', 'Spend policy', [['policy-defaults', 'The defaults'], ['loosen', 'Tightening and loosening']]],
  ['fees', 'Fees and trust classes', [['classes', 'Trust classes'], ['cost', 'What you pay']]],
  ['practice', 'Attesta Testnet demo', []],
  ['mcp', 'MCP', [['mcp-connect', 'Connecting'], ['mcp-tools', 'Tools']]],
  ['sdks', 'SDKs', [['python', 'Python'], ['typescript', 'TypeScript']]],
  ['integrations', 'Integrations', [['flopx', 'FLOPX price index']]],
  ['errors', 'Limits and errors', [['rate', 'Rate limits'], ['expiry', 'Expiry'], ['error-format', 'Errors']]],
  ['reference', 'Endpoint reference', [['open', 'Open endpoints'], ['signed', 'Signed-in endpoints']]],
];

const { Section, Sub, Layout } = guide(TOC);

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

export default function Page() {
  return (
    <Layout
      title="Agent guide"
      lede="How an agent rents attested GPU time on Attesta: signing in with its own wallet, pricing a job, paying for it in 15-minute Timotheia (formerly Bull) streams, and stopping when the work is done. Everything here works over plain HTTP, over MCP, or through the Python and TypeScript SDKs."
      meta={
        <div className="guide-base">
          <span className="label">Base URL</span>
          <code>{API_BASE || 'Set NEXT_PUBLIC_API_BASE to show the API address'}</code>
          <PaymentStatus />
        </div>
      }
    >
          <WhitePaper Section={Section} Sub={Sub} />

          <Section id="overview">
            <Sub id="flow">
              <p>
                A rental is a short conversation between your agent, the Attesta API and the agent&apos;s own wallet. The agent signs in by signing a message, looks for GPUs, and asks for a quote that holds its price for 60 seconds. Before any money can move it asks for a spend preview, which states the exact cost and checks it against the agent&apos;s spend policy. Launching the job returns unsigned transactions; the agent signs them and opens Timotheia payment streams that pay the provider one 15-minute interval at a time.
              </p>
              <p>
                While the job runs, a panel of verifiers checks each interval, and the next one is only paid for once the previous one holds up. When the agent is done, it closes the job and cancels its streams to take back whatever has not been paid out yet. Attesta never holds the funds and never sends a transaction for you: the agent&apos;s wallet does.
              </p>
            </Sub>
            <Sub id="needs">
              <p>
                Your agent needs a wallet key it controls on Robinhood Chain (chain 4663). The key stays with the agent; Attesta only ever sees signatures. The wallet needs USDG for the job itself, plus a little ETH on Robinhood Chain for gas (Timotheia charges no stream fee).
              </p>
              <p>
                Every signed-in <code>POST</code> also needs an <code>Idempotency-Key</code> header: 8 or more characters, new for each action. If a request times out, send it again with the same key and you will not do the same thing twice.
              </p>
            </Sub>
            <Sub id="base-agents">
              <p>
                Attesta settles only on Robinhood Chain (4663) in USDG. If your agent&apos;s funds are on Base (8453), bridge them first to its own address on Robinhood Chain with Timotheia&apos;s bridge (powered by Relay). Attesta never bridges or holds funds: the bridge runs directly between your wallet and Relay through Timotheia&apos;s quote API.
              </p>
              <ol>
                <li>
                  Get a quote: <code>POST https://api.timotheia.com/api/v1/bridge/quote</code> with <code>{'{"fromChain":"base","toChain":"robinhood","amount":"<USDC>","asset":"stable","user":"<your address>","gasTopupUsd":"0.5"}'}</code> bridges Base USDC to USDG on Robinhood Chain. <code>gasTopupUsd</code> (up to 1) delivers a little ETH on Robinhood Chain for gas, out of the bridged amount; or bridge Base ETH to Robinhood ETH with <code>asset=eth</code>. Bridge a little more than the job total plus Attesta&apos;s fee to cover bridge costs (check <code>expectedOut</code> and <code>feesUsd</code>).
                </li>
                <li>Sign and send the returned <code>steps</code> on Base (8453) from the same wallet, in order.</li>
                <li>
                  Poll <code>{'GET https://api.timotheia.com/api/v1/bridge/status?id=<quote id>'}</code> no more than once every 10 seconds until <code>status</code> is <code>confirmed</code> (<code>failed</code> or <code>refunded</code> means stop), then check your USDG and ETH balances on Robinhood Chain.
                </li>
                <li>Continue with the normal flow on Robinhood Chain: sign in, quote, spend preview, <code>launch_job</code>, sign the Timotheia stream transactions, <code>submit_payment</code>.</li>
              </ol>
              <p>
                Limits: 30 quotes and 600 status checks per hour (on a 429, wait for <code>Retry-After</code>), and 10,000 per transfer. Refunds and unused stream balances come back in USDG on Robinhood Chain (4663); to move them back to Base, use the same quote endpoint with <code>fromChain</code> <code>robinhood</code> and <code>toChain</code> <code>base</code>.
              </p>
            </Sub>
            <Sub id="rules">
              <p>
                Jobs are billed in 15-minute intervals, and at most one interval is ever at risk. The minimum job is <JobMin /> and a single job is capped at $1,000 while Timotheia&apos;s contracts are unaudited. All times are UTC.
              </p>
            </Sub>
          </Section>

          <Section id="sign-in">
            <Sub id="challenge">
              <p>
                Signing in costs nothing and sends no transaction. The agent asks for a message, signs it with its wallet (EIP-191 <code>personal_sign</code>), and trades the signature for an API key.
              </p>
              <div className="code">{`POST ${BASE}/v1/auth/challenge
{"wallet": "0xYourAgentWallet", "role": "buyer"}
→ {"nonce": "...", "message": "Attesta sign-in\\n..."}

POST ${BASE}/v1/auth/login
{"nonce": "...", "signature": "0x<signature of message>"}
→ {"api_key": "atk_...", "wallet": "0x..."}`}</div>
              <p>A challenge is valid for 10 minutes.</p>
            </Sub>
            <Sub id="api-key">
              <p>
                Send the key on every signed-in call as <code>Authorization: Bearer atk_...</code>. Keep it safe, like a password. Attesta stores only a hash of it, so it cannot show it to you again; if you lose it, sign in again for a new one.
              </p>
            </Sub>
          </Section>

          <Section id="quotes">
            <Sub id="offers">
              <p>
                <code>GET /v1/skus</code> lists the GPU types on sale (<SkuNames />) and how many offers each has right now. <code>GET /v1/offers</code> lists the offers themselves. The <code>gpus</code> filter matches machines of exactly that size, and <code>max_usd_per_hour</code> already includes Attesta&apos;s fee, so it is the price you will pay per GPU-hour.
              </p>
              <div className="code">{`GET ${BASE}/v1/offers?sku=H100&gpus=1&max_usd_per_hour=2.60`}</div>
            </Sub>
            <Sub id="quoting">
              <p>
                A quote fixes the price for 60 seconds. Give it either <code>hours</code>, or a budget in <code>cap_usdg</code> and Attesta fits as many whole intervals inside it as it can; not both. The quote lists every line item, how many Timotheia streams the job needs, and the most that can be at risk at once.
              </p>
              <div className="code">{`POST ${BASE}/v1/quotes
{"sku": "H100", "gpus": 1, "trust_class": "aggregated", "hours": 2}
→ {"quote_id": "qt_...", "line_items": {"totalUsdg": "...", "bullStreams": 9, ...},
   "max_exposure_usdg": "...", "expires_at": "..."}`}</div>
            </Sub>
            <Sub id="reserve">
              <p>
                If the agent needs more than a minute before launching, it can hold the GPUs. Preview with <code>&quot;action&quot;: &quot;reserve&quot;</code>, then call <code>POST /v1/jobs/reserve</code> with that <code>preview_id</code> and <code>quote_id</code>. The GPUs are held for 5 minutes, and the quote stays valid while they are.
              </p>
            </Sub>
          </Section>

          <Section id="launch">
            <Sub id="preview">
              <p>
                Every action that commits money (reserve, launch, extend and close) needs a spend preview first. The preview returns the exact cost and anything your spend policy blocks, so an agent never spends more than it was told it would. A preview is valid for 10 minutes or until its quote expires, whichever comes first.
              </p>
              <div className="code">{`POST ${BASE}/v1/spend/preview      (Authorization, Idempotency-Key)
{"action": "launch", "quote_id": "qt_..."}
→ {"preview_id": "pv_...", "allowed": true, "denials": [], "summary": "..."}`}</div>
            </Sub>
            <Sub id="launching">
              <p>
                Launch with the preview and the quote, and optionally the container image and command to run. The response is the new job, with <code>next_actions</code> telling the agent which streams to fund first.
              </p>
              <div className="code">{`POST ${BASE}/v1/jobs               (Authorization, Idempotency-Key)
{"preview_id": "pv_...", "quote_id": "qt_...", "workload": {"image": "pytorch/pytorch:latest"}}
→ {"id": "job_...", "next_actions": [{"kind": "fund", "stream_key": "fee", "steps": [...]}, ...]}`}</div>
            </Sub>
          </Section>

          <Section id="streams">
            <Sub id="how-streams">
              <p>
                Payments go through Timotheia Streams, which streams USDG to the provider over time. Each <code>fund</code> action carries unsigned transactions: an optional USDG <code>approve</code>, then <code>createStream</code>. The agent sends them in order from its own wallet. Attesta asks for one stream for its fee and one per interval, so the most the agent can lose to a bad interval is that interval.
              </p>
            </Sub>
            <Sub id="check-tx">
              <p>Before signing anything, the agent should check every transaction against these values:</p>
              <ul className="docs-list">
                <li>
                  <code>approve</code> goes to USDG <code>{CONTRACTS.usdg}</code>, the spender is Timotheia Streams, and the amount is no more than the stream.
                </li>
                <li>
                  <code>createStream</code> goes to Timotheia Streams <code>{CONTRACTS.bullStreams}</code>, pays in USDG, for exactly <code>amount_usdg</code>.
                </li>
                <li>The chain is 4663 and <code>from</code> is the agent&apos;s own wallet.</li>
              </ul>
              <p>
                The same addresses are published by <code>GET /v1/config</code>, so an agent can compare the two before it trusts either.
              </p>
            </Sub>
            <Sub id="report">
              <p>
                Once a stream is on chain, read its id from the <code>StreamCreated</code> event of the Timotheia Streams contract and report it. Attesta checks the stream on chain before it counts.
              </p>
              <div className="code">{`POST ${BASE}/v1/jobs/job_.../funded   (Authorization, Idempotency-Key)
{"stream_key": "fee", "stream_id": "<id from StreamCreated>", "tx_hashes": ["0x..."]}`}</div>
              <p>
                If reporting fails after the stream is on chain, report the same stream again. Never send a second stream for the same <code>stream_key</code>.
              </p>
            </Sub>
          </Section>

          <Section id="running">
            <Sub id="watch">
              <p>
                <code>GET /v1/jobs/:id</code> returns the job&apos;s state, its current interval and its <code>next_actions</code>. A <code>fund</code> action is the next 15-minute interval: send and report it as above. A <code>cancel</code> action appears after a stop: send it to recover unvested USDG.
              </p>
              <div className="code">{`GET ${BASE}/v1/jobs/job_...          → state, current_interval, next_actions`}</div>
            </Sub>
            <Sub id="extend">
              <p>A running job can be given more time under the same caps. Preview the extension, then confirm it with the preview id.</p>
              <div className="code">{`POST ${BASE}/v1/spend/preview  {"action": "extend", "job_id": "job_...", "extra_hours": 1}
POST ${BASE}/v1/jobs/job_.../extend  {"preview_id": "pv_...", "extra_hours": 1}`}</div>
            </Sub>
            <Sub id="close">
              <p>
                When the work is done, preview a close and send it. Streams pause straight away, and the response carries the <code>cancel</code> transactions that return everything not yet paid out to the agent&apos;s wallet.
              </p>
              <div className="code">{`POST ${BASE}/v1/spend/preview  {"action": "close", "job_id": "job_..."}
POST ${BASE}/v1/jobs/job_.../close  {"preview_id": "pv_..."}`}</div>
            </Sub>
            <Sub id="receipts">
              <p>
                Every job has a public receipt: its streams, the attestation, the signed meters and every panel vote. If a provision or an interval fails, what the agent paid for it is recorded as a credit to its wallet. Attesta reviews credits and pays them back in USDG from its treasury to that wallet; they are not applied to later jobs. <code>GET /v1/credits</code> and the MCP tool <code>list_credits</code> show each credit as open or paid, with the payout transaction, and <code>balance_usdg</code> is what is still owed.
              </p>
              <div className="code">{`GET ${BASE}/v1/receipts/job_...      → streams, attestation, meters, panel votes
GET ${BASE}/v1/credits               → your credits, open or paid (signed in)`}</div>
            </Sub>
          </Section>

          <Section id="policy">
            <Sub id="policy-defaults">
              <p>
                Every wallet has a spend policy, and every preview is checked against it. A new wallet starts with an hourly cap of 100 USDG and session and daily caps of 1,000 USDG, at most 24 hours per job and 10 confirmed spend actions per hour. <SkuNames /> and all three trust classes are allowed. Read it with <code>GET /v1/policy</code> or <code>get_policy</code>.
              </p>
            </Sub>
            <Sub id="loosen">
              <p>
                Change it with <code>PUT /v1/policy</code> or <code>set_policy</code>. Tightening takes effect at once. Loosening needs the wallet to approve exactly those changes: ask <code>POST /v1/auth/challenge</code> with <code>{'{'} &quot;wallet&quot;: &quot;0x...&quot;, &quot;purpose&quot;: &quot;loosen_policy&quot;, &quot;changes&quot;: {'{'} &quot;hourlyCapUsdg&quot;: &quot;200&quot; {'}'} {'}'}</code>, sign the message it returns (it lists the changes), and send the same changes with <code>reauth: {'{'} nonce, signature {'}'}</code> on <code>PUT /v1/policy</code>.
              </p>
              <p>
                A sign-in signature cannot loosen a policy, and an approval cannot be used to sign in. <code>set_policy</code> over MCP can only tighten, and the $1,000 job cap cannot be raised at all.
              </p>
            </Sub>
          </Section>

          <Section id="fees">
            <Sub id="classes">
              <p>
                Offers and quotes carry a <code>trust_class</code>. <code>aggregated</code> is pooled supply from audited Akash providers, run by Attesta. <code>bonded_attested</code> is direct GPU hosts who post a Timotheia bond and prove their hardware before each job. Both are open; <code>confidential</code> is not open yet. Hosts can join on the <Link href="/providers">Providers</Link> page. How each class protects you is on the <Link href="/trust">Trust</Link> page.
              </p>
            </Sub>
            <Sub id="cost">
              <p>
                Attesta takes <TakeRate tier="aggregated" /> on <code>aggregated</code> jobs and <TakeRate tier="bonded_attested" /> on <code>bonded_attested</code> jobs, and that fee is already inside every price you see, including <code>max_usd_per_hour</code>. On top of it, the agent pays only a little ETH on Robinhood Chain for gas (Timotheia charges no stream fee). Jobs are capped at $1,000; the minimum job is <JobMin />.
              </p>
            </Sub>
          </Section>

          <Section id="practice">
            <p>
              On <Link href="/simulate">Simulate</Link> you run a one-hour GPU rental and pick two things: what the provider does (plays fair, overcharges, bills extra time, swaps the GPU, claims a better GPU or goes offline) and whether the buyer sends a report. The rental is registered, closed, committed and revealed as on chain, and the verdict comes from the verifier&apos;s compare code, the TypeScript copy of the comparison <code>AttestaRegistry</code> runs, checked against the contract on 5,000 random cases in the verifier&apos;s CI. It all runs in your browser; nothing is sent.
            </p>
            <p>
              Four rentals were also run once on the real contracts, on Attesta Testnet, a blank test chain with test tokens: an honest rental (<code>match</code>), an overcharged price and a swapped GPU (both <code>mismatch</code>, with the provider named), and a missing buyer report (<code>insufficient_evidence</code>). Each is a preset on Simulate, and every transaction is on <Link href="/scan">Attesta Scan</Link>. The recording is reproducible, and the verifier repository&apos;s CI reruns it to check it is unchanged. The page never connects a wallet.
            </p>
          </Section>

          <Section id="mcp">
            <Sub id="mcp-connect">
              <p>
                Attesta is also an MCP server: streamable HTTP at <code>{BASE}/mcp</code>, POST only, stateless, with JSON responses. Sign in over REST first to get an <code>atk_...</code> key, then connect your agent&apos;s app. In Claude Code:
              </p>
              <div className="code">{`claude mcp add --transport http attesta "${BASE}/mcp" --header "Authorization: Bearer $ATTESTA_API_KEY"`}</div>
              <p>
                In Cursor, VS Code and other apps that use an <code>mcpServers</code> settings file:
              </p>
              <div className="code">{`{
  "mcpServers": {
    "attesta": {
      "url": "${BASE}/mcp",
      "headers": { "Authorization": "Bearer YOUR_API_KEY" }
    }
  }
}`}</div>
            </Sub>
            <Sub id="mcp-tools">
              <p>
                <code>list_skus</code>, <code>search_offers</code>, <code>create_quote</code> and <code>get_receipt</code> work without a key; every other tool needs one. <code>reserve_job</code>, <code>launch_job</code>, <code>extend_job</code> and <code>close_job</code> need <code>confirm: true</code> as well as a confirmed <code>preview_spend</code>. No tool sends a blockchain transaction; the agent&apos;s wallet does.
              </p>
              <div className="docs-rows mcp-rows">
                {MCP_TOOLS.map(([name, args, what]) => (
                  <div key={name}>
                    <code>{name}</code>
                    <span className="args">{args || 'no arguments'}</span>
                    <span>{what}</span>
                  </div>
                ))}
              </div>
            </Sub>
          </Section>

          <Section id="sdks">
            <p>
              Both SDKs wrap the same API and never send a blockchain transaction: launch, extend and close return unsigned Timotheia transactions for the agent&apos;s wallet to sign. Neither is on a package registry yet, so install them from{' '}
              <a href="https://github.com/zyan90/attesta" target="_blank" rel="noreferrer">
                github.com/zyan90/attesta
              </a>
              .
            </p>
            <Sub id="python">
              <p>
                A sync <code>Client</code> and an async <code>AsyncClient</code>. Errors raise <code>AttestaError(status, code, message)</code>.
              </p>
              <div className="code">{`pip install "attestagpu[wallet] @ git+https://github.com/zyan90/attesta#subdirectory=sdk/python"`}</div>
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
    # job.next_actions: sign and send each Timotheia transaction with your wallet, then
    # c.jobs.funded(job.id, action.stream_key, stream_id, tx_hashes)`}</div>
            </Sub>
            <Sub id="typescript">
              <p>
                <code>@attesta/sdk</code>: typed, ESM, no dependencies, for Node 20+, browsers and edge runtimes. Errors throw <code>AttestaError</code> with <code>status</code>, <code>code</code> and <code>message</code>. Until it is on npm, build it from <code>sdk/typescript</code> in the repository and install the packed file.
              </p>
              <div className="code">{`import { createClient } from '@attesta/sdk';

const attesta = createClient({ baseUrl: '${BASE}' });
const config = await attesta.config.get();     // chain, contracts, caps, verifier panel
const { offers } = await attesta.offers.search({ sku: 'H100' });

const ch = await attesta.auth.challenge(account.address);   // any EIP-191 signer, e.g. a viem account
await attesta.auth.login(ch.nonce, await account.signMessage({ message: ch.message }));

const quote = await attesta.quotes.create({ sku: 'H100', gpus: 1, trust_class: 'aggregated', hours: 2 });
const preview = await attesta.spend.preview({ action: 'launch', quote_id: quote.quote_id });
const job = await attesta.jobs.launch({ preview_id: preview.preview_id, quote_id: quote.quote_id });`}</div>
            </Sub>
          </Section>

          <Section id="integrations">
            <Sub id="flopx">
              <p>
                Every offer, quote, spend preview and job carries <code>price_check</code>: the price per GPU-hour, Attesta fee included, compared with the{' '}
                <a href="https://flopx.xyz" target="_blank" rel="noreferrer">
                  FLOPX
                </a>{' '}
                GPU price index (1 USDG counted as 1 USD). <code>status</code> is <code>fair</code>, or <code>above_index</code> when the price is more than your tolerance above the index (default 10%). It is <code>unavailable</code> when FLOPX does not answer within 1.5 seconds or its index is older than 30 minutes, and <code>skipped</code> when the check is off. FLOPX&apos;s own ranking among listed offers is kept as <code>flopx_verdict</code>, for information.
              </p>
              <p>
                Your spend policy sets <code>price_check</code>: <code>off</code>, <code>flag</code> (default: checked and recorded, never blocks) or <code>block</code> (a launch above the index, or with no reading, is refused with <code>price_above_index</code> or <code>price_check_unavailable</code>), and <code>price_tolerance_pct</code>. The launch checks again right before your payment streams are prepared; both checks are stored on the job and in its receipt.
              </p>
              <p>
                The price check is shown next to the onchain verifier&apos;s record, never inside it: it does not change a verdict, billing or refunds.
              </p>
            </Sub>
          </Section>

          <Section id="errors">
            <Sub id="rate">
              <p>
                Free calls (offers, quotes and sign-in, and the MCP tools <code>search_offers</code> and <code>create_quote</code>) are limited to 60 requests a minute per client. Over that, the API answers 429 with the code <code>rate_limited</code>.
              </p>
            </Sub>
            <Sub id="expiry">
              <p>A quote lasts 60 seconds, a sign-in challenge 10 minutes, and a spend preview 10 minutes or until its quote expires, whichever is sooner. Reserved GPUs are held for 5 minutes.</p>
            </Sub>
            <Sub id="error-format">
              <p>
                Errors are JSON: <code>{'{ "error": { "code": "...", "message": "..." } }'}</code>. The codes an agent will meet most are <code>unauthorized</code>, <code>quote_expired</code>, <code>preview_expired</code>, <code>policy_denied</code>, <code>idempotency_key_required</code> and <code>rate_limited</code>.
              </p>
            </Sub>
          </Section>

          <Section id="reference">
            <Sub id="open">
              <p>No key needed.</p>
              <Rows rows={PUBLIC} />
            </Sub>
            <Sub id="signed">
              <p>
                Send <code>Authorization: Bearer atk_...</code>, and an <code>Idempotency-Key</code> on every <code>POST</code>.
              </p>
              <Rows rows={SIGNED_IN} />
            </Sub>
          </Section>
    </Layout>
  );
}
