import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/meta';
import { Demo } from './Demo';

export const metadata: Metadata = pageMetadata({
  title: 'Attesta: Simulate a verified rental',
  description: 'Run your own GPU rental on Attesta Testnet: make the provider overcharge, swap the GPU or skip a report, and see the verdict Attesta stores. Test tokens only.',
  path: '/simulate',
});

export default function Page() {
  return (
    <div className="page-simulate">
      <main className="sim-main">
        <span className="pill pill-eyebrow sim-practice">attesta testnet · nothing is sent</span>
        <h1 className="h-display">try to cheat the verifier</h1>
        <p className="subline">set up a gpu rental, bend the provider&apos;s report, and see the verdict attesta would store.</p>
        <Demo />
      </main>
    </div>
  );
}
