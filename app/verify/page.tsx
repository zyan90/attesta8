import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/meta';
import Link from 'next/link';
import { robinhood } from '@/lib/chain';
import { ATTESTA_TOKEN, VERIFIER_CONTRACTS, explorerAddress, shortAddress } from '@/lib/protocol';

export const metadata: Metadata = pageMetadata({
  title: 'Attesta: Verify',
  description: 'How Attesta verifies GPU work: a 2-of-3 verifier panel, signed votes each interval and the AttestaRegistry contracts on Robinhood Chain.',
  path: '/verify',
});

// Live: the 2-of-3 panel (zyan90/attesta src/engine/market.ts). Deployed: the contracts in lib/protocol.ts.
// Design: the v5.4 protocol in zyan90/attesta-verifier docs/ARCHITECTURE.md. Each block says which it is.

const LIVE = [
  'Three seats check every Attesta job: seat 0 is Attesta, seats 1 and 2 are independent.',
  'Before a stream starts, every seat re-reads the lease and confirms the GPUs.',
  'An interval is released only with 2 of 3 signed votes. Every vote is kept in the job’s public receipt.',
];

const FLOW = [
  ['Attest', 'Provider and buyer agents each read the same rental and sign a report.'],
  ['Commit', 'Each posts a hash of its report onchain.'],
  ['Reveal', 'After the commit window, both reveal.'],
  ['Verdict', 'AttestaRegistry compares every field and stores the verdict.'],
];

const DESIGN = [
  '8 validator seats: 3 Attesta genesis seats and 5 open seats.',
  'Panels are drawn by a drand beacon the contract verifies.',
  'Validators add canary rentals, live probes and hardware re-probes.',
  'Attesta seats alone can never overturn an agreeing buyer and provider.',
  'Genesis seats retire within 90 days and are paid nothing.',
];

const CLASSES = [
  { name: 'aggregated', state: 'Open', text: 'Audited Akash supply. Every seat confirms the GPUs before the stream starts.' },
  { name: 'bonded_attested', state: 'Open', text: 'Bonded hosts prove the GPUs and their software measurement before each job.' },
  { name: 'confidential', state: 'Not open', text: 'Intel TDX, AMD SEV-SNP and NVIDIA CC evidence.' },
];

const SDK = [
  ['@attesta/market', 'Register jobs, hold the fee balance, read verdicts'],
  ['@attesta/provider', 'GPU telemetry, signed meters, commit and reveal'],
  ['@attesta/buyer', 'Independent telemetry, commit and reveal'],
  ['@attesta/validator', 'Seat, readings, seeds and claims'],
  ['@attesta/verify', 'Recompute a verdict from chain logs'],
  ['@attesta/client', 'Read verdicts, jobs, seats and fees'],
  ['@attesta/mcp', 'Read-only MCP tools for agents'],
];

export default function Page() {
  return (
    <main className="docs verify">
      <h1 className="h-page">Verification</h1>

      <section className="card docs-card">
        <div className="v-head">
          <span className="label">Verifier panel</span>
          <span className="pill pill-red">Live</span>
        </div>
        <ul className="docs-list">
          {LIVE.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <section className="card docs-card">
        <div className="v-head">
          <span className="label">AttestaRegistry</span>
          <span className="pill">Deployed · chain {robinhood.id}</span>
        </div>
        <div className="v-scroll">
          <table className="v-table">
            <tbody>
              {VERIFIER_CONTRACTS.map((c) => (
                <tr key={c.name}>
                  <th scope="row">{c.name}</th>
                  <td>{c.role}</td>
                  <td>
                    <a className="mono" href={explorerAddress(c.address)} target="_blank" rel="noreferrer" title={c.address}>
                      {shortAddress(c.address)}
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card docs-card">
        <div className="v-head">
          <span className="label">Protocol</span>
          <span className="pill pill-dim">v5.4 design</span>
        </div>
        <ol className="v-flow">
          {FLOW.map(([k, t]) => (
            <li key={k}>
              <b>{k}</b>
              <span>{t}</span>
            </li>
          ))}
        </ol>
        <ul className="docs-list">
          {DESIGN.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
      </section>

      <section>
        <span className="label trust-head">Trust classes</span>
        <div className="trust-classes">
          {CLASSES.map((c) => (
            <div className="card" key={c.name}>
              <span className={c.state === 'Open' ? 'pill' : 'pill pill-dim'}>{c.name}</span>
              <div className="k">{c.state}</div>
              <p>{c.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="v-tokens">
        <div className="card docs-card">
          <span className="label">USDG</span>
          <h2 className="v-h">Settles compute</h2>
          <p>Streamed through Timotheia on {robinhood.name}. Providers are paid directly.</p>
        </div>
        <div className="card docs-card">
          <span className="label">$ATTESTA</span>
          <h2 className="v-h">Pays for verification</h2>
          <p>By design, marketplaces pay 30% of each verification fee; the subsidy vault pays 70%. Of every fee, 70% pays validator work and 30% is burned. Never used for GPU time.</p>
          <a className="mono v-addr" href={explorerAddress(ATTESTA_TOKEN)} target="_blank" rel="noreferrer" title={ATTESTA_TOKEN}>
            {shortAddress(ATTESTA_TOKEN)}
          </a>
        </div>
      </section>

      <section className="card docs-card">
        <div className="v-head">
          <span className="label">SDK</span>
          <span className="pill pill-dim">Not on npm yet</span>
        </div>
        <ul className="v-sdk">
          {SDK.map(([n, t]) => (
            <li key={n}>
              <code>{n}</code>
              <span>{t}</span>
            </li>
          ))}
        </ul>
        <p className="v-more">
          Booking API and agent guide: <Link href="/docs">Docs</Link>
        </p>
      </section>
    </main>
  );
}
