import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMetadata } from '@/lib/meta';
import { API_BASE } from '@/lib/config';
import { guide, type Toc } from '@/components/Guide';
import { PaymentStatus } from '../docs/PaymentStatus';
import { TakeRate } from '@/components/TakeRate';

export const metadata: Metadata = pageMetadata({
  title: 'Attesta: Providers',
  description: 'Rent out H100 and H200 GPUs on Attesta as a bonded direct host: post a Timotheia (formerly Bull) bond, run the provider agent, and get paid in USDG every 15 minutes.',
  path: '/providers',
});

// Every statement here is checked against zyan90/attesta: src/engine/market.ts (registerProvider, bondFloor,
// attachBond, refreshListing, offers, payout streams), src/trust/attestation.ts (node and job attestations),
// src/domain/pricing.ts (take rates), src/config.ts (bond floors, heartbeat timeout, attestation age, GPUs per
// node) and daemons/provider-agent.ts (the agent and its settings).
const BASE = API_BASE || 'https://<attesta api>';

const TOC: Toc = [
  ['overview', 'Hosting on Attesta', [['how', 'How it works'], ['earn', 'What you earn'], ['akash', 'Akash hosts']]],
  ['requirements', 'Before you start', [['hardware', 'Hardware'], ['wallets', 'Wallets and keys'], ['measurement', 'Your software measurement']]],
  ['sign-in', 'Signing in', []],
  ['register', 'Registering your nodes', [['register-call', 'The request'], ['register-rules', 'What is checked']]],
  ['bond', 'Posting your bond', [['bond-size', 'How much'], ['bond-send', 'Sending and confirming it'], ['bond-risk', 'When a bond is at risk']]],
  ['agent', 'Running the provider agent', [['agent-start', 'Starting it'], ['agent-work', 'What it does'], ['agent-hook', 'Running workloads']]],
  ['listed', 'Getting listed', [['listing-rules', 'What a listing needs'], ['listing-check', 'Checking your status']]],
  ['jobs', 'Serving jobs', [['job-flow', 'From booking to payout'], ['failures', 'When something fails'], ['prices', 'Prices and availability']]],
  ['reference', 'Endpoint reference', []],
];

const { Section, Sub, Layout } = guide(TOC);

const ENDPOINTS = [
  ['POST', '/v1/auth/challenge', 'A message to sign, with "role": "provider"'],
  ['POST', '/v1/auth/login', 'Send the signature, get a provider API key'],
  ['POST', '/v1/providers/register', 'Register or update your nodes; returns the bond to post'],
  ['POST', '/v1/providers/me/bond', 'Confirm the bond by its Timotheia agreement id'],
  ['POST', '/v1/providers/me/attestation', 'A signed node attestation'],
  ['POST', '/v1/providers/me/heartbeat', 'Liveness, availability and price; returns your assignments'],
  ['POST', '/v1/jobs/:id/attestation', 'A signed attestation for one job, bound to its nonce'],
  ['POST', '/v1/jobs/:id/meters', 'One signed usage meter per interval'],
  ['GET', '/v1/providers/:id', 'Your public record: listed, delist_reason, bond, last attestation and heartbeat'],
];

export default function Page() {
  return (
    <Layout
      title="Providers"
      lede="Rent out your H100 and H200 GPUs to AI agents as a bonded direct host. You post a bond, run a small agent beside your GPUs, and buyers pay you in USDG every 15 minutes, straight to your wallet. Onboarding is open."
      meta={
        <div className="guide-base">
          <span className="label">API</span>
          <code>{API_BASE || 'Set NEXT_PUBLIC_API_BASE to show the API address'}</code>
          <PaymentStatus />
        </div>
      }
    >
      <Section id="overview">
        <Sub id="how">
          <p>
            Direct hosts list in the <code>bonded_attested</code> trust class. You register your machines, post a performance bond through Timotheia, and run the Attesta provider agent on each host. The agent proves which GPUs you have and what software they run, stays in touch while jobs run, and signs a usage meter for every 15-minute interval.
          </p>
          <p>
            Buyers pay each interval through a Timotheia stream that pays your payout wallet directly; Attesta never holds the money. A 2-of-3 verifier panel checks each interval before the next one is paid, so a host that keeps its checks passing is paid on schedule, and one that fails a check stops being paid within one interval.
          </p>
        </Sub>
        <Sub id="earn">
          <p>
            You set your own price per GPU-hour. Attesta&apos;s <TakeRate tier="bonded_attested" /> take on <code>bonded_attested</code> jobs is added on top for the buyer, so the price you list is the price your streams pay you. Buyers also cover network gas; you pay nothing per job.
          </p>
        </Sub>
        <Sub id="akash">
          <p>
            If your GPUs are on Akash and your provider is audited, there is nothing to do here: Attesta already rents audited Akash capacity and lists it as <code>aggregated</code> supply. This guide is for hosts who list directly.
          </p>
        </Sub>
      </Section>

      <Section id="requirements">
        <Sub id="hardware">
          <p>
            Each node is one machine with 1 to 8 NVIDIA H100 or H200 GPUs, the NVIDIA driver and <code>nvidia-smi</code>, and Node.js 24 or later for the agent. Note each GPU&apos;s UUID (<code>nvidia-smi -L</code>): you register them, and the agent checks they are present when it starts.
          </p>
        </Sub>
        <Sub id="wallets">
          <p>You need three addresses on Robinhood Chain (chain 4663):</p>
          <ul className="docs-list">
            <li>
              <b>Provider wallet.</b> Signs in, posts the bond and owns your provider record. It needs USDG for the bond and a little ETH for gas.
            </li>
            <li>
              <b>Payout wallet.</b> Where buyers&apos; streams pay you. It can be the provider wallet, but not an Attesta wallet.
            </li>
            <li>
              <b>Agent key.</b> A separate key kept on the host, used only to sign attestations and meters. It never needs funds. It cannot change while one of your nodes is running a job.
            </li>
          </ul>
          <p>Your provider and payout wallets are screened against sanctions lists, and rechecked while you are listed. A match delists you.</p>
        </Sub>
        <Sub id="measurement">
          <p>
            The measurement is a value that identifies the software stack on a node, for example a <code>sha256:</code> hash of your machine image. You register it, and every attestation from that node must report the same value. If you change the stack, register the new measurement; a node&apos;s hardware and measurement cannot change while it is running a job.
          </p>
        </Sub>
      </Section>

      <Section id="sign-in">
        <p>
          Sign in with the provider wallet the same way a buyer does, but ask for the provider role. The signature is EIP-191 <code>personal_sign</code>: no transaction and no gas.
        </p>
        <div className="code">{`POST ${BASE}/v1/auth/challenge
{"wallet": "0xYourProviderWallet", "role": "provider"}
→ {"nonce": "...", "message": "Attesta sign-in\\n..."}

POST ${BASE}/v1/auth/login
{"nonce": "...", "signature": "0x<signature of message>"}
→ {"api_key": "atk_...", "wallet": "0x..."}`}</div>
        <p>
          Keep the key safe: the agent uses it as <code>PROVIDER_API_KEY</code>. Attesta stores only a hash of it, so if you lose it, sign in again for a new one.
        </p>
      </Section>

      <Section id="register">
        <Sub id="register-call">
          <p>Register every node in one request. Send it again at any time to change nodes, prices or keys; your record is updated in place.</p>
          <div className="code">{`POST ${BASE}/v1/providers/register    (Authorization, Idempotency-Key)
{
  "payout_wallet": "0xYourPayoutWallet",
  "agent_key": "0xYourAgentKeyAddress",
  "trust_class": "bonded_attested",
  "region": "us-east",
  "nodes": [{
    "node_id": "node-1",
    "sku": "H100",
    "gpus": 8,
    "gpu_uuids": ["GPU-...", "..."],
    "price_net_usdg_per_gpu_hour": "2.10",
    "measurement": "sha256:..."
  }]
}
→ {"provider": {...}, "bond_required_usdg": "2000", "bond_transactions": [...]}`}</div>
        </Sub>
        <Sub id="register-rules">
          <p>
            Up to 64 nodes per provider, each with a unique <code>node_id</code>, a GPU count from 1 to 8 that matches its list of UUIDs, a price above zero and a measurement. The trust class is <code>bonded_attested</code>; <code>confidential</code> opens later. A node that is running a job cannot be removed until the job ends.
          </p>
        </Sub>
      </Section>

      <Section id="bond">
        <Sub id="bond-size">
          <p>
            The bond is 500 USDG if every node has a single GPU, and 2,000 USDG if any node has more than one. The register response tells you the amount in <code>bond_required_usdg</code>. One bond backs your whole provider record, not each node.
          </p>
        </Sub>
        <Sub id="bond-send">
          <p>
            <code>bond_transactions</code> are unsigned Timotheia transactions that create a 90-day bond agreement: paid by your provider wallet, payable to Attesta&apos;s make-good treasury, and decided by Attesta&apos;s executor on the verifier panel&apos;s verdict. Sign and send them from the provider wallet, then confirm the agreement:
          </p>
          <div className="code">{`POST ${BASE}/v1/providers/me/bond    (Authorization, Idempotency-Key)
{"agreement_id": "<your Timotheia agreement id>"}`}</div>
          <p>
            Attesta reads the agreement from Timotheia and checks that it is paid by your provider wallet, in USDG, at or above the floor, payable to the treasury, with Attesta&apos;s executor as arbiter, and not ending within 7 days. A bond can back only one provider. Renew it before it is 7 days from ending, or you will be delisted.
          </p>
        </Sub>
        <Sub id="bond-risk">
          <p>
            The bond answers for defaults, as decided by the 2-of-3 verifier panel: a failed attestation, a spoofed meter, or an abandoned job. More on how the panel decides is on the <Link href="/trust">Trust</Link> page.
          </p>
        </Sub>
      </Section>

      <Section id="agent">
        <Sub id="agent-start">
          <p>
            The agent is <code>daemons/provider-agent.ts</code> in{' '}
            <a href="https://github.com/zyan90/attesta" target="_blank" rel="noreferrer">
              github.com/zyan90/attesta
            </a>
            . Run one per node:
          </p>
          <div className="code">{`git clone https://github.com/zyan90/attesta && cd attesta && npm ci

ATTESTA_URL=${BASE} \\
PROVIDER_API_KEY=atk_... \\
AGENT_PRIVATE_KEY=0x... \\
NODE_ID=node-1 \\
GPU_UUIDS=GPU-aaa,GPU-bbb \\
MEASUREMENT=sha256:... \\
SKU=H100 \\
RUN_HOOK=/opt/attesta/run-job.sh \\
npm run provider-agent`}</div>
          <p>
            <code>SIMULATE=1</code> runs it without GPUs, on made-up telemetry, for a dry run against a test API. Never use it for real jobs.
          </p>
        </Sub>
        <Sub id="agent-work">
          <p>
            Every 10 seconds the agent sends a heartbeat and reads its assignments. Every 30 minutes it signs a fresh node attestation. When a job is booked it signs an attestation bound to that job&apos;s nonce, samples GPU telemetry through <code>nvidia-smi</code> while the job streams, and signs one meter at the end of each interval. The agent never holds buyer funds and never sends a transaction.
          </p>
        </Sub>
        <Sub id="agent-hook">
          <p>
            Running the buyer&apos;s container is up to your runtime. Point <code>RUN_HOOK</code> at a script: the agent runs it when a job starts, with <code>JOB_ID</code>, <code>IMAGE</code> and <code>COMMAND</code> in its environment, typically for a <code>docker run --gpus all</code> of that image. Stop the container when the job&apos;s assignment changes to <code>stop</code>.
          </p>
        </Sub>
      </Section>

      <Section id="listed">
        <Sub id="listing-rules">
          <p>
            Your nodes are listed, and appear to buyers on the <Link href="/marketplace">Marketplace</Link> under <code>bonded_attested</code>, once all of these hold: a confirmed bond at or above the floor, a verified node attestation from the last 24 hours, a heartbeat within the last 30 seconds, and a clear sanctions screen. Each node also has to be available and not already running or held for a job.
          </p>
        </Sub>
        <Sub id="listing-check">
          <p>
            Your public record shows whether you are listed and, if not, why: <code>delist_reason</code> reads like <code>no bond</code>, <code>bond below floor</code>, <code>no fresh attestation</code> or <code>sanctions</code>. Your provider id is in the register response.
          </p>
          <div className="code">{`GET ${BASE}/v1/providers/prv_...
→ {"listed": true, "delist_reason": null, "bond_usdg": "2000",
   "last_attested_at": "...", "last_heartbeat_at": "...", ...}`}</div>
        </Sub>
      </Section>

      <Section id="jobs">
        <Sub id="job-flow">
          <p>
            A buyer books one of your nodes and funds the first interval. Your agent sees the job in its assignments and attests it, and the panel checks that attestation before the buyer&apos;s stream starts paying you. The workload runs, your agent meters each interval, and the buyer funds the next one. When the buyer closes the job, the assignment changes to <code>stop</code> and the node is free again.
          </p>
        </Sub>
        <Sub id="failures">
          <p>
            If a heartbeat is missed for more than 30 seconds, an attestation or meter does not check out, or your agent reports the node unavailable during a job, the panel votes and Attesta&apos;s executor pauses the buyer&apos;s streams within 15 seconds. The job moves to another provider or closes, and the buyer gets back everything not yet paid out. What was paid for intervals that checked out stays yours.
          </p>
        </Sub>
        <Sub id="prices">
          <p>
            A heartbeat can mark a node available or unavailable and change its price at any time. A new price applies to new bookings; a running job keeps the price it was booked at. To take a node down for maintenance, mark it unavailable while it is idle, not mid-job.
          </p>
        </Sub>
      </Section>

      <Section id="reference">
        <p>
          Send <code>Authorization: Bearer atk_...</code> (your provider key) on every call after sign-in, and an <code>Idempotency-Key</code> on register and bond. The buyer side is in the <Link href="/docs">Agent guide</Link>.
        </p>
        <div className="docs-rows">
          {ENDPOINTS.map(([m, p, d]) => (
            <div key={m + p}>
              <span className={`pill${m === 'GET' ? '' : ' pill-red'}`}>{m}</span>
              <code>{p}</code>
              <span>{d}</span>
            </div>
          ))}
        </div>
      </Section>
    </Layout>
  );
}
