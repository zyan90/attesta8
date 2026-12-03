import type { Metadata } from 'next';
import Link from 'next/link';
import { BUILD_CONTRACTS as CONTRACTS, robinhood } from '@/lib/chain';
import { PaymentStatus } from '../docs/PaymentStatus';

export const metadata: Metadata = { title: 'Attesta: Trust' };

// Every statement here is checked against zyan90/attesta: src/config.ts (take rates, bond floors, job cap,
// pins), src/engine/market.ts (panel, failover, receipts), src/settlement/confirmer.ts (15 s pause deadline),
// src/trust/ofac.ts (sanctions screen) and docs/keys.md (what Attesta's keys may sign).
const explorer = (a: string) => `${robinhood.blockExplorers.default.url}/address/${a}`;

const CLASSES = [
  {
    name: 'aggregated',
    take: '5% take',
    pill: 'pill',
    text: 'Pooled supply from audited Akash providers, run by Attesta. Before your stream starts, every verifier seat re-reads the Akash lease and confirms the GPUs it found. A lost lease fails over to another audited provider.',
  },
  {
    name: 'bonded_attested',
    take: '3% take when hardware attested, 5% otherwise',
    pill: 'pill pill-red',
    text: 'A direct GPU host that posts a Bull bond: 500 USDG for single-GPU machines, 2,000 USDG for multi-GPU machines. Its agent proves the GPUs and their software measurement before each job, and heartbeats while it runs. Hosts whose GPUs pass NVIDIA attestation, checked by Attesta with NVIDIA, show as bonded + attested at a 3% take; bonded hosts without that check pay 5%. A host without a valid bond is not listed.',
  },
  {
    name: 'confidential',
    take: 'Not open yet',
    pill: 'pill pill-dim',
    text: 'Hosts with confidential-computing hardware (Intel TDX, AMD SEV-SNP, NVIDIA CC) and a 5,000 USDG bond. It opens once that evidence can be verified.',
  },
];

const FAILURE = [
  'A GPU attestation fails, a heartbeat is missed, a usage meter does not check out, or the panel drops below 2 of 3.',
  "Attesta's executor pauses your Bull streams within 15 seconds.",
  'The job moves to another provider, or it closes.',
  'You cancel the paused streams and get back every unvested USDG, including unused Attesta fee.',
];

export default function Page() {
  return (
    <main className="docs trust">
      <div className="glow-soft" aria-hidden="true"></div>
      <span className="pill pill-eyebrow" style={{ justifySelf: 'start' }}>
        How Attesta keeps you safe
      </span>
      <h1 className="h-page">Trust</h1>
      <p className="subline">
        Attesta never holds your funds. Your USDG goes from your own wallet into Bull streams, one 15-minute interval at a time, and each interval is paid only after a 2-of-3 verifier panel checks the GPUs.
      </p>

      <section className="card docs-card">
        <span className="label">Live status</span>
        <PaymentStatus />
      </section>

      <section>
        <span className="label trust-head">Trust classes</span>
        <div className="trust-classes">
          {CLASSES.map((c) => (
            <div className="card" key={c.name}>
              <span className={c.pill}>{c.name}</span>
              <div className="k">{c.take}</div>
              <p>{c.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card docs-card">
        <span className="label">The verifier panel</span>
        <ul className="docs-list">
          <li>Three seats vote on every interval: seat 0 is Attesta, disclosed; seats 1 and 2 are for independent operators.</li>
          <li>An interval is released only with 2 of 3 votes. Every vote is signed and kept in the job&apos;s public receipt.</li>
          <li>In live mode the API refuses to start unless all three seats are reachable.</li>
        </ul>
      </section>

      <section className="card docs-card">
        <span className="label">When something goes wrong</span>
        <ol className="trust-steps">
          {FAILURE.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
        <p>At most one interval, the one in progress, is ever at risk.</p>
      </section>

      <section className="card docs-card">
        <span className="label">Where the money goes</span>
        <ul className="docs-list">
          <li>Provider streams pay the provider directly. A separate stream pays Attesta&apos;s fee, so an early stop refunds unused fee too.</li>
          <li>
            Attesta&apos;s executor key can only pause and resume streams on the Bull Streams contract. It is held in a key vault whose policy allows nothing else, and it can never move your USDG.
          </li>
          <li>Jobs are capped at $1,000 until Bull&apos;s contracts are audited. The minimum job is $10.</li>
        </ul>
      </section>

      <section className="card docs-card">
        <span className="label">Screening</span>
        <ul className="docs-list">
          <li>Buyer wallets and provider payout wallets are screened against the US Treasury OFAC sanctions list.</li>
          <li>In live mode, requests reach the API only through Cloudflare, which tells Attesta the country; blocked countries are refused.</li>
        </ul>
      </section>

      <section className="card docs-card">
        <span className="label">Check it yourself</span>
        <ul className="docs-list">
          <li>
            Every job has a public receipt at <code>GET /v1/receipts/&lt;job id&gt;</code>: its Bull streams, the GPU attestation, the signed usage meters and every panel vote.
          </li>
          <li>
            Bull Streams contract:{' '}
            <a href={explorer(CONTRACTS.bullStreams)} target="_blank" rel="noreferrer">
              <code>{CONTRACTS.bullStreams}</code>
            </a>
          </li>
          <li>
            USDG token:{' '}
            <a href={explorer(CONTRACTS.usdg)} target="_blank" rel="noreferrer">
              <code>{CONTRACTS.usdg}</code>
            </a>
          </li>
          <li>Both on {robinhood.name} (chain {robinhood.id}). Attesta re-checks Bull&apos;s published contracts before every release.</li>
        </ul>
      </section>

      <p className="body-sm">
        Building an agent? Read the <Link href="/docs">Agent guide</Link>. Ready to rent? <Link href="/marketplace">Browse GPUs</Link>
      </p>
    </main>
  );
}
