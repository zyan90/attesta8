import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/meta';
import { ComingSoon } from '@/components/Chrome';

export const metadata: Metadata = pageMetadata({
  title: 'Attesta: Providers',
  description: 'Run GPUs on Attesta as a direct host or through Akash. Provider onboarding opens soon.',
  path: '/providers',
});

export default function Page() {
  return <ComingSoon title="Providers" text="Onboarding opens soon." />;
}
