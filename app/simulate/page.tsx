import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/meta';
import { Simulate } from './Simulate';

export const metadata: Metadata = pageMetadata({
  title: 'Attesta: Simulate a rental',
  description: 'A practice GPU rental: a real Attesta quote, practice money, and nothing sent on chain.',
  path: '/simulate',
});

export default function Page() {
  return (
    <div className="page-simulate">
      <main className="sim-main">
        <span className="pill pill-eyebrow sim-practice">practice · no real usdg moves</span>
        <h1 className="h-display">simulate a rental</h1>
        <p className="subline">real quote. practice money. nothing is sent.</p>
        <Simulate />
      </main>
    </div>
  );
}
