import type { Metadata } from 'next';
import Link from 'next/link';
import { pageMetadata } from '@/lib/meta';
import { DEMO, utc } from '@/lib/demo';
import { Addr, ScanPage, TxTable } from './Scan';

export const metadata: Metadata = pageMetadata({
  title: 'Attesta Scan',
  description: 'The explorer for Attesta Testnet: every block, transaction and address of the recorded Attesta demo chain.',
  path: '/scan',
});

export default function Page() {
  const txs = [...DEMO.transactions].reverse();
  const head = DEMO.blocks[DEMO.blocks.length - 1]!;
  return (
    <ScanPage title="Attesta Scan">
      <section className="card docs-card scan-tiles">
        <div>
          <span className="label">Blocks</span>
          <div className="num">{DEMO.blocks.length}</div>
        </div>
        <div>
          <span className="label">Transactions</span>
          <div className="num">{DEMO.transactions.length}</div>
        </div>
        <div>
          <span className="label">Verdicts</span>
          <div className="num">{DEMO.scenarios.length}</div>
        </div>
        <div>
          <span className="label">Latest block</span>
          <div className="num">
            <Link href={`/scan/block/${head.number}`}>{head.number}</Link>
          </div>
          <div className="body-sm">{utc(head.timestamp)}</div>
        </div>
      </section>

      <section className="card docs-card">
        <span className="label">Your rentals</span>
        <p className="body-sm">
          Rentals you run on <Link href="/simulate">Simulate</Link> are worked out in your browser and listed on <Link href="/scan/yours">your rentals</Link>, for as long as the tab is open. The pages below are the recorded chain.
        </p>
      </section>

      <section className="card docs-card">
        <span className="label">Contracts</span>
        <div className="v-scroll">
          <table className="v-table scan-table">
            <tbody>
              {Object.entries(DEMO.contracts).map(([name, a]) => (
                <tr key={a}>
                  <th scope="row">{name}</th>
                  <td>
                    <Link href={`/scan/address/${a.toLowerCase()}`} className="mono">
                      {a}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card docs-card">
        <span className="label">Verdicts</span>
        <div className="v-scroll">
          <table className="v-table scan-table">
            <tbody>
              {DEMO.scenarios.map((s) => {
                const last = DEMO.steps.filter((x) => x.scenario === s.id).at(-1)?.txs.at(-1);
                return (
                  <tr key={s.id}>
                    <th scope="row">{s.title}</th>
                    <td>{s.verdict.state.replace('_', ' ')}</td>
                    <td>{last && <Link href={`/scan/tx/${last}`}>verdict transaction</Link>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card docs-card">
        <span className="label">Transactions, newest first</span>
        <TxTable txs={txs} />
      </section>
    </ScanPage>
  );
}
