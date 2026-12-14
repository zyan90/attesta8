import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/meta';
import { Marketplace } from './Marketplace';

export const metadata: Metadata = pageMetadata({
  title: 'Attesta: Marketplace',
  description: 'Live GPU offers on Attesta: price per GPU-hour, trust class and the 2-of-3 verifier panel, paid in USDG on Robinhood Chain.',
  path: '/marketplace',
});

export default function Page() {
  return <Marketplace />;
}
