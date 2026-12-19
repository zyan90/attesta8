import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { DEMO, tx, utc } from '@/lib/demo';
import { Addr, Events, ScanPage, action } from '../../Scan';

export const dynamicParams = false;
export const generateStaticParams = () => DEMO.transactions.map((t) => ({ hash: t.hash }));

export async function generateMetadata({ params }: { params: Promise<{ hash: string }> }): Promise<Metadata> {
  const { hash } = await params;
  const t = tx(hash);
  return { title: t ? `Attesta Scan: ${action(t)}` : 'Attesta Scan', robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  const t = tx(hash);
  if (!t) notFound();
  const step = DEMO.steps.find((s) => s.txs.some((h) => h.toLowerCase() === t.hash.toLowerCase()));
  const sc = step && DEMO.scenarios.find((s) => s.id === step.scenario);
  return (
    <ScanPage title="Transaction" sub={t.hash}>
      <section className="card docs-card">
        <div className="v-scroll">
          <table className="v-table scan-table">
            <tbody>
              <tr>
                <th scope="row">Status</th>
                <td>{t.status === 'success' ? 'Success' : 'Failed'}</td>
              </tr>
              <tr>
                <th scope="row">Block</th>
                <td>
                  <Link href={`/scan/block/${t.block}`} className="mono">
                    {t.block}
                  </Link>
                </td>
              </tr>
              <tr>
                <th scope="row">Time</th>
                <td className="mono">{utc(t.timestamp)}</td>
              </tr>
              <tr>
                <th scope="row">From</th>
                <td>
                  <Addr a={t.from} />
                </td>
              </tr>
              <tr>
                <th scope="row">{t.created ? 'Created' : 'To'}</th>
                <td>
                  <Addr a={t.created ?? t.to} />
                </td>
              </tr>
              <tr>
                <th scope="row">Action</th>
                <td>{action(t)}</td>
              </tr>
              <tr>
                <th scope="row">Gas used</th>
                <td className="mono">{Number(t.gasUsed).toLocaleString('en-US')}</td>
              </tr>
              <tr>
                <th scope="row">Nonce</th>
                <td className="mono">{t.nonce}</td>
              </tr>
              {step && (
                <tr>
                  <th scope="row">Demo step</th>
                  <td>
                    {step.label}
                    {sc ? ` (${sc.title})` : step.scenario === 'setup' ? ' (setup)' : ''}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {t.call.args && t.call.args.length > 0 && (
        <section className="card docs-card">
          <span className="label">Input</span>
          <pre className="code">{JSON.stringify(t.call.args, null, 2)}</pre>
        </section>
      )}

      <section className="card docs-card">
        <span className="label">Events</span>
        <Events t={t} />
      </section>
    </ScanPage>
  );
}
