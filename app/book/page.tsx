import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Book } from './Book';

export const metadata: Metadata = { title: 'Attesta: Book GPUs' };

export default function Page() {
  // The booking screen reads the offer from the URL, so it renders in the browser. The fallback holds the
  // page's height meanwhile, so the footer does not jump when it appears.
  return (
    <Suspense fallback={<main className="pg-book book-fallback" aria-busy="true"></main>}>
      <Book />
    </Suspense>
  );
}
