// Shared pieces of Attesta Scan: the explorer for the Attesta Testnet recording (lib/demo). Server components only.
import type { ReactNode } from 'react';
import Link from 'next/link';
import { DEMO, describe, labelOf, short, utc, type DemoTx } from '@/lib/demo';

export function ScanPage({ title, sub, local, children }: { title: string; sub?: ReactNode; local?: boolean; children: ReactNode }) {
  return (
    <main className="docs scan">
      <nav className="scan-crumbs" aria-label="Attesta Scan">
        <Link href="/scan">Attesta Scan</Link>
        <span aria-hidden="true">/</span>
        <Link href="/scan/yours">Your rentals</Link>
        <span aria-hidden="true">/</span>
        <Link href="/simulate">Simulate</Link>
      </nav>
      <h1 className="h-page">{title}</h1>
      {sub && <p className="scan-sub mono">{sub}</p>}
      {!local && (
      <p className="scan-banner">
        <span className="pill pill-dim">{DEMO.chain.name} · chain {DEMO.chain.id}</span> A recorded test chain: the real Attesta contracts, test tokens only. Nothing here is on a public network.
      </p>
      )}
      {children}
    </main>
  );
}

export function Addr({ a }: { a: string | null | undefined }) {
  if (!a) return <span>—</span>;
  const l = labelOf(a);
  return (
    <Link href={`/scan/address/${a.toLowerCase()}`} className="scan-addr">
      {l ? <span>{l}</span> : null} <span className="mono">{short(a)}</span>
    </Link>
  );
}

export function TxLink({ hash, full }: { hash: string; full?: boolean }) {
  return (
    <Link href={`/scan/tx/${hash}`} className="mono">
      {full ? hash : short(hash, 10, 6)}
    </Link>
  );
}

/** What a transaction did, in a few words. */
export function action(t: DemoTx): string {
  if (t.call.fn === 'create') return `Create ${t.createdLabel ?? 'contract'}`;
  if (t.call.contract === 'CREATE2 deployer') return `Create ${String(t.call.args?.[0] ?? 'library')}`;
  return t.call.fn ? `${t.call.contract ?? 'Contract'}.${t.call.fn}` : 'Call';
}

export function TxTable({ txs }: { txs: DemoTx[] }) {
  return (
    <div className="v-scroll">
      <table className="v-table scan-table">
        <thead>
          <tr>
            <th scope="col">Transaction</th>
            <th scope="col">Block</th>
            <th scope="col">Time (UTC)</th>
            <th scope="col">From</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {txs.map((t) => (
            <tr key={t.hash}>
              <td>
                <TxLink hash={t.hash} />
              </td>
              <td>
                <Link href={`/scan/block/${t.block}`} className="mono">
                  {t.block}
                </Link>
              </td>
              <td className="mono">{utc(t.timestamp).slice(0, 19)}</td>
              <td>
                <Addr a={t.from} />
              </td>
              <td>{action(t)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Events({ t }: { t: DemoTx }) {
  if (!t.logs.length) return <p className="body-sm">No events.</p>;
  return (
    <ol className="scan-events">
      {t.logs.map((l, i) => (
        <li key={i}>
          <div>
            <b>{l.event ?? 'Unknown event'}</b> <span className="scan-dim">from</span> <Addr a={l.address} />
          </div>
          {describe(l) && <div className="body-sm">{describe(l)}</div>}
          {l.args && (
            <details>
              <summary className="scan-dim">arguments</summary>
              <pre className="code">{JSON.stringify(l.args, null, 2)}</pre>
            </details>
          )}
        </li>
      ))}
    </ol>
  );
}
