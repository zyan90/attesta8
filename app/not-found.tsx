import type { Metadata } from 'next';
import { ComingSoon } from '@/components/Chrome';

export const metadata: Metadata = { title: 'Attesta: Page not found' };

export default function NotFound() {
  return <ComingSoon title="Page not found" text="This page does not exist." />;
}
