import type { Metadata } from 'next';
import { ComingSoon } from '@/components/Chrome';

export const metadata: Metadata = { title: 'Attesta: Providers' };

export default function Page() {
  return <ComingSoon title="Providers" text="Provider onboarding opens soon. For now, every GPU on Attesta comes from audited Akash providers." />;
}
