import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/meta';
import { Suspense } from 'react';
import { Book } from './Book';

export const metadata: Metadata = pageMetadata({
  title: 'Attesta: Book GPUs',
  description: 'Book attested GPU time paid in USDG through Timotheia, released interval by interval as the verifier panel signs.',
  path: '/book',
});

export default function Page() {
  // The booking screen reads the offer from the URL, so it renders in the browser. The fallback holds the
  // page's height meanwhile, so the footer does not jump when it appears.
  return (
    <Suspense fallback={<main className="pg-book book-fallback" aria-busy="true"></main>}>
      <Book />
    </Suspense>
  );
}
