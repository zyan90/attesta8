import type { Metadata } from 'next';
import Link from 'next/link';
import { API_BASE } from '@/lib/config';

export const metadata: Metadata = { title: 'Attesta: Docs' };

// Only endpoints that exist in the Attesta API (zyan90/attesta, src/api/server.ts).
const PUBLIC = [
  ['GET', '/v1/health', 'Is the API up'],
  ['GET', '/v1/skus', 'GPU types on offer'],
  ['GET', '/v1/offers', 'Offers: sku, gpus, region, trust_class, max_usd_per_hour'],
  ['POST', '/v1/quotes', 'A 60-second quote for a job'],
  ['GET', '/v1/providers/:id', 'One provider'],
  ['GET', '/v1/receipts/:id', 'A job receipt'],
];
const SIGNED_IN = [
  ['POST', '/v1/auth/challenge', 'Get a message to sign with your wallet'],
  ['POST', '/v1/auth/login', 'Send the signature, get an API key'],
  ['POST', '/v1/spend/preview', 'Check a spend against your policy'],
  ['POST', '/v1/jobs/reserve', 'Reserve capacity for a quote'],
  ['POST', '/v1/jobs', 'Launch a job'],
  ['GET', '/v1/jobs', 'Your jobs'],
  ['GET', '/v1/jobs/:id', 'One job'],
  ['POST', '/v1/jobs/:id/funded', 'Tell Attesta the Bull stream is funded'],
  ['POST', '/v1/jobs/:id/extend', 'Add time'],
  ['POST', '/v1/jobs/:id/close', 'Stop and refund the rest'],
];

function Rows({ rows }: { rows: string[][] }) {
  return (
    <div className="docs-rows">
      {rows.map(([m, p, d]) => (
        <div key={m + p}>
          <span className={`pill${m === 'POST' ? ' pill-red' : ''}`}>{m}</span>
          <code>{p}</code>
          <span>{d}</span>
        </div>
      ))}
    </div>
  );
}

export default function Page() {
  return (
    <main className="docs">
      <div className="glow-soft" aria-hidden="true"></div>
      <h1 className="h-page">Docs</h1>
      <p className="subline">Attesta speaks REST /v1, MCP, TypeScript and Python. Every price is in USDG on Robinhood Chain.</p>
      <section className="card docs-card">
        <span className="label">Base URL</span>
        <div className="code">{API_BASE || 'Set NEXT_PUBLIC_API_BASE to show the API address'}</div>
      </section>
      <section className="card docs-card">
        <span className="label">Open endpoints</span>
        <Rows rows={PUBLIC} />
      </section>
      <section className="card docs-card">
        <span className="label">Signed-in endpoints · send your API key as a Bearer token</span>
        <Rows rows={SIGNED_IN} />
      </section>
      <p className="body-sm">
        Rules: 15-minute intervals, $10 minimum job, $1,000 cap per job. <Link href="/marketplace">Browse GPUs</Link>
      </p>
    </main>
  );
}
