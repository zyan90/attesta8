import type { Metadata } from 'next';
import { Job } from './Job';

export const metadata: Metadata = { title: 'Attesta: Job' };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Job id={id} />;
}
