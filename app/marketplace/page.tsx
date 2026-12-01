import type { Metadata } from 'next';
import { Marketplace } from './Marketplace';

export const metadata: Metadata = { title: 'Attesta: Marketplace' };

export default function Page() {
  return <Marketplace />;
}
