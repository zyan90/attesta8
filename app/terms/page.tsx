import type { Metadata } from 'next';
import { LegalPage } from '@/components/Legal';

export const metadata: Metadata = { title: 'Attesta: Terms (draft)' };

// Plain-English placeholder, pending legal review. Facts match zyan90/attesta: src/config.ts (take rates,
// job cap, bond floors), src/trust/ofac.ts and src/trust/screening.ts (sanctions and country checks).
export default function Page() {
  return (
    <LegalPage
      title="Terms of use"
      updated="3 December 2026"
      intro="These terms explain how renting GPUs through Attesta works, what you pay, and what happens when something goes wrong."
      sections={[
        {
          h: 'What Attesta is',
          items: [
            'Attesta is a marketplace for renting NVIDIA H100 and H200 GPUs by the 15-minute interval, for people and for software agents.',
            'Attesta matches you with a provider, checks the GPUs, and releases payment one interval at a time. It does not run your workload itself.',
          ],
        },
        {
          h: 'Who can use it',
          items: [
            'There is no business verification (no KYB) and no account form: you sign in with a wallet.',
            'Every buyer wallet and provider payout wallet is screened against the US Treasury OFAC sanctions list. Listed wallets are refused.',
            'Requests from blocked countries are refused, and so are requests whose country cannot be determined. The list of blocked countries is set by Attesta on legal advice and can change.',
            'You must not use Attesta if you are a sanctioned person, act for one, or are in a blocked country.',
          ],
        },
        {
          h: 'How you pay',
          items: [
            'You pay in USDG on Robinhood Chain, from your own wallet, through Bull escrow streams. Attesta never holds your funds.',
            'Each job is funded one 15-minute interval at a time. A provider is paid for an interval only after a 2-of-3 verifier panel has checked it.',
            'A single job is capped at $1,000 USDG while Bull’s contracts are unaudited.',
            'Bull charges its own protocol fee, paid by you in ETH on Robinhood Chain, plus network gas. These are separate from Attesta’s fee.',
          ],
        },
        {
          h: 'Fees',
          items: [
            'Attesta’s fee is 5% of the compute price.',
            'It is 3% for direct providers whose GPUs are hardware attested (NVIDIA attestation verified by Attesta). Bonded providers without verified hardware attestation pay the 5% rate.',
            'The fee is paid through its own stream, so stopping early also stops the fee.',
          ],
        },
        {
          h: 'Refunds',
          items: [
            'You can stop a job at any time. You then cancel its streams from your wallet and get back every USDG that has not vested, including unused fee.',
            'If an attestation fails, a heartbeat is missed or a usage meter does not check out, payments pause within seconds and the job moves to another provider or closes.',
            'If a job cannot start, Attesta issues a credit for what you paid, usable on a later job.',
            'At most the interval in progress is at risk. Intervals the panel has verified are final.',
          ],
        },
        {
          h: 'Providers',
          items: [
            'Providers post a Bull performance bond: 500 USDG for single-GPU machines, 2,000 USDG for multi-GPU machines, 5,000 USDG for confidential computing. A provider that fails its obligations can lose part of its bond.',
            'Providers are paid directly by the buyer’s streams to their payout wallet.',
          ],
        },
        {
          h: 'Your responsibilities',
          items: [
            'You are responsible for your workload, your data on the rented machine, and complying with the law.',
            'You are responsible for your wallet and its keys. Transactions on chain cannot be reversed by Attesta.',
          ],
        },
        {
          h: 'No warranty',
          items: ['Attesta is provided as is. GPUs, networks, blockchains and third-party services (Bull, providers, RPCs) can fail. Attesta’s liability is limited to the fees you paid Attesta for the affected job.'],
        },
      ]}
    />
  );
}
