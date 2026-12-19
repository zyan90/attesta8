import type { Metadata } from 'next';
import { Yours } from './Yours';
import { ScanPage } from '../Scan';

export const metadata: Metadata = { title: 'Attesta Scan: your rentals', robots: { index: false } };

export default function Page() {
  return (
    <ScanPage local title="Your rentals" sub="Worked out in your browser and kept in this tab only. Nothing here was sent to a chain.">
      <Yours />
    </ScanPage>
  );
}
