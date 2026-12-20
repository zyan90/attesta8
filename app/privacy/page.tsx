import type { Metadata } from 'next';
import { pageMetadata } from '@/lib/meta';
import { LegalPage } from '@/components/Legal';

export const metadata: Metadata = pageMetadata({
  title: 'Attesta: Privacy',
  description: 'What Attesta collects and why: no account form, no name and no email. You are your wallet address.',
  path: '/privacy',
});

// Plain-English placeholder, pending legal review. What is logged matches zyan90/attesta: API keys stored
// as sha256 hashes, per-IP rate-limit counters pruned after minutes, the country from Cloudflare used for
// the geo check, the audit table, jobs and public receipts, OFAC screening.
export default function Page() {
  return (
    <LegalPage
      title="Privacy"
      updated="3 December 2026"
      intro="Attesta collects as little as it can. There is no account form, no name, no email and no business verification: you are your wallet address."
      sections={[
        {
          h: 'What we record',
          items: [
            'Your wallet address, and the API keys you create to sign in. Keys are stored only as a one-way hash, with the label you give them.',
            'Your spend policy, quotes, jobs and their history: GPU type and count, region, amounts, stream ids and transaction hashes.',
            'An audit log of money-related actions (job launches, stream pauses and resumes, credits) with time and wallet.',
            'Usage meters from the provider for each interval (GPU utilization, memory, health) and the verifier panel’s signed votes.',
          ],
        },
        {
          h: 'What is public',
          items: [
            'Each job’s receipt is public: wallet addresses, amounts, stream ids, attestation and meter data, and panel votes. Anyone with the job id can read it.',
            'Everything you do on chain (USDG approvals, Timotheia streams, cancellations) is public on Robinhood Chain, as on any blockchain.',
          ],
        },
        {
          h: 'Screening and location',
          items: [
            'Your wallet address is checked against the US Treasury OFAC sanctions list before you can book or provide.',
            'Requests reach Attesta through Cloudflare, which tells us your country. We use it to refuse blocked countries; we do not build a location history.',
            'Your IP address is used for rate limits. The counters are kept for a few minutes and then deleted.',
          ],
        },
        {
          h: 'What we do not do',
          items: [
            'No advertising, no tracking pixels, no selling data.',
            'We do not see inside your workload. What runs on the rented GPU is between you and the provider.',
          ],
        },
        {
          h: 'Who else sees data',
          items: [
            'Timotheia (escrow streams) and Robinhood Chain, for payments.',
            'The provider running your job sees the workload you send it.',
            'Our hosting (Railway for the API, Vercel for this site, Cloudflare in front) processes requests to run the service.',
          ],
        },
        {
          h: 'Keeping and deleting',
          items: [
            'Job, payment and audit records are kept so receipts stay checkable and disputes can be resolved. On-chain data cannot be deleted by anyone.',
            'You can stop using an API key at any time. You will be able to ask us to remove what is not needed for payment records; contact details are added here before launch.',
          ],
        },
      ]}
    />
  );
}
