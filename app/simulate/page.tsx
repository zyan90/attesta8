import type { Metadata } from 'next';
import { BlockField } from '@/components/BlockField';
import { Simulate } from './Simulate';

export const metadata: Metadata = {
  title: 'Attesta: simulate a rental',
  description: 'A practice GPU rental: a real Attesta quote, practice money, and nothing sent on chain.',
};

export default function Page() {
  return (
    <div className="page-simulate">
      <BlockField />
      <main className="sim-main">
        <span className="pill pill-eyebrow sim-practice">practice · no real usdg moves</span>
        <h1 className="h-display">simulate a rental</h1>
        <p className="subline">real quote. practice money. nothing is sent.</p>
        <Simulate />
      </main>
    </div>
  );
}
