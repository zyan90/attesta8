import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DEMO, block, tx, utc, type DemoTx } from '@/lib/demo';
import { ScanPage, TxTable } from '../../Scan';

export const dynamicParams = false;
export const generateStaticParams = () => DEMO.blocks.map((b) => ({ n: String(b.number) }));

export async function generateMetadata({ params }: { params: Promise<{ n: string }> }): Promise<Metadata> {
  const { n } = await params;
  return { title: `Attesta Scan: block ${n}`, robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ n: string }> }) {
  const { n } = await params;
  const num = Number(n);
  const b = Number.isInteger(num) ? block(num) : undefined;
  if (!b) notFound();
  const txs = b.transactions.map((h) => tx(h)).filter((t): t is DemoTx => !!t);
  return (
    <ScanPage title={`Block ${b.number}`} sub={b.hash}>
      <section className="card docs-card">
        <div className="v-scroll">
          <table className="v-table scan-table">
            <tbody>
              <tr>
                <th scope="row">Time</th>
                <td className="mono">{utc(b.timestamp)}</td>
              </tr>
              <tr>
                <th scope="row">Transactions</th>
                <td>{b.transactions.length}</td>
              </tr>
              <tr>
                <th scope="row">Gas used</th>
                <td className="mono">{Number(b.gasUsed).toLocaleString('en-US')}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="scan-nav">
          {b.number > 0 && <Link href={`/scan/block/${b.number - 1}`}>← block {b.number - 1}</Link>}
          {b.number < DEMO.blocks.length - 1 && <Link href={`/scan/block/${b.number + 1}`}>block {b.number + 1} →</Link>}
        </p>
      </section>
      {txs.length > 0 && (
        <section className="card docs-card">
          <span className="label">Transactions</span>
          <TxTable txs={txs} />
        </section>
      )}
    </ScanPage>
  );
}
