import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { addresses, labelOf, txsOf } from '@/lib/demo';
import { ScanPage, TxTable } from '../../Scan';

export const dynamicParams = false;
export const generateStaticParams = () => addresses().map((a) => ({ addr: a }));

export async function generateMetadata({ params }: { params: Promise<{ addr: string }> }): Promise<Metadata> {
  const { addr } = await params;
  return { title: `Attesta Scan: ${labelOf(addr) ?? addr}`, robots: { index: false } };
}

export default async function Page({ params }: { params: Promise<{ addr: string }> }) {
  const { addr } = await params;
  const a = addr.toLowerCase();
  if (!addresses().includes(a as `0x${string}`)) notFound();
  const txs = txsOf(a);
  return (
    <ScanPage title={labelOf(a) ?? 'Address'} sub={a}>
      <section className="card docs-card">
        <span className="label">Transactions ({txs.length})</span>
        {txs.length ? <TxTable txs={txs} /> : <p className="body-sm">No transactions sent from or to this address.</p>}
      </section>
    </ScanPage>
  );
}
