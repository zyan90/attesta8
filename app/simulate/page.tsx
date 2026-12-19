import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/meta';
import { Demo } from './Demo';

export const metadata: Metadata = pageMetadata({
  title: 'Attesta: Simulate a verified rental',
  description: 'Watch the real Attesta contracts verify a GPU rental on Attesta Testnet: every step is a transaction you can inspect on Attesta Scan. Test tokens only.',
  path: '/simulate',
});

export default function Page() {
  return (
    <div className="page-simulate">
      <main className="sim-main">
        <span className="pill pill-eyebrow sim-practice">attesta testnet · recorded run · test tokens only</span>
        <h1 className="h-display">watch a rental get verified</h1>
        <p className="subline">the real attesta contracts, on a test chain. every step is a transaction you can inspect.</p>
        <Demo />
      </main>
    </div>
  );
}
