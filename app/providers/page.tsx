import type { Metadata } from 'next';
import { Providers } from './Providers';

export const metadata: Metadata = { title: 'Attesta: Providers' };

export default function Page() {
  return <Providers />;
}
