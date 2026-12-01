import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Book } from './Book';

export const metadata: Metadata = { title: 'Attesta: Book GPUs' };

export default function Page() {
  return (
    <Suspense>
      <Book />
    </Suspense>
  );
}
