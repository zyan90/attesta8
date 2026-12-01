import type { Metadata } from 'next';
import { ComingSoon } from '@/components/Chrome';

export const metadata: Metadata = { title: 'Attesta: Providers' };

export default function Page() {
  return <ComingSoon title="Providers" text="A home for GPU providers: bond, attest your H100 and H200 nodes and list offers. This page is on its way." />;
}
