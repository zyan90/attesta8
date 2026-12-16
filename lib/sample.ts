import type { ApiPriceCheck } from './priceCheck';
// Sample data, shown only when NEXT_PUBLIC_API_MOCK=true and always labelled "Sample data".
// Offer fields follow the shape of GET /v1/offers so the real API can replace this file's data.
// `label`, `subtitle`, `city`, `verifiers` and `available` are display extras that the API does not return.

export type TrustClass = 'aggregated' | 'bonded_attested' | 'confidential';
/** H100 and H200, or any other id GET /v1/skus returns (e.g. the RTX4090 test GPU). */
export type Sku = 'H100' | 'H200' | (string & {});

export interface Offer {
  id: string;
  sku: Sku;
  gpus: number;
  trust_class: TrustClass;
  region: string;
  price_net_usdg_per_gpu_hour: string;
  attesta_fee_bps: number;
  label: string;
  subtitle: string;
  city: string;
  verifiers: string;
  verifiersOk: boolean;
  available: boolean;
  price_check?: ApiPriceCheck | null;
}

const o = (
  id: string,
  sku: Sku,
  label: string,
  gpus: number,
  subtitle: string,
  price: string,
  region: string,
  city: string,
  trust: TrustClass,
  verifiers = '3 of 3 online',
  available = true,
): Offer => ({
  id,
  sku,
  gpus,
  trust_class: trust,
  region,
  price_net_usdg_per_gpu_hour: price,
  attesta_fee_bps: trust === 'aggregated' ? 500 : 300,
  label,
  subtitle,
  city,
  verifiers,
  verifiersOk: verifiers.startsWith('3'),
  available,
});

export const SAMPLE_OFFERS: Offer[] = [
  o('s-01', 'H100', 'H100 SXM', 8, 'provider 0x7a3…e1f', '2.18', 'US-East', 'Virginia', 'bonded_attested'),
  o('s-02', 'H100', 'H100 SXM', 4, 'aggregated pool', '2.24', 'EU-West', 'Netherlands', 'aggregated'),
  o('s-03', 'H100', 'H100 PCIe', 4, 'provider 0x2c9…04a', '2.31', 'US-West', 'Oregon', 'bonded_attested'),
  o('s-04', 'H100', 'H100 SXM', 8, 'aggregated pool', '2.40', 'EU-Central', 'Germany', 'aggregated', '2 of 3 online'),
  o('s-05', 'H100', 'H100 SXM', 2, 'provider 0x91d…b77', '2.52', 'Asia-East', 'Singapore', 'bonded_attested'),
  o('s-06', 'H100', 'H100 SXM', 8, 'provider 0x5e0…c12', '2.58', 'US-East', 'Ohio', 'bonded_attested', 'Fully booked', false),
  o('s-07', 'H100', 'H100 SXM', 8, 'provider 0x3f1…a90', '2.72', 'US-East', 'Virginia', 'bonded_attested'),
  o('s-08', 'H100', 'H100 SXM', 4, 'aggregated pool', '2.85', 'EU-West', 'Ireland', 'aggregated'),
  o('s-09', 'H100', 'H100 PCIe', 2, 'provider 0x8b4…71c', '2.95', 'US-West', 'California', 'bonded_attested'),
  o('s-10', 'H100', 'H100 SXM', 8, 'aggregated pool', '3.10', 'Asia-East', 'Japan', 'aggregated'),
  o('s-11', 'H100', 'H100 SXM', 1, 'provider 0x46e…2d8', '3.40', 'EU-Central', 'Poland', 'bonded_attested'),
  o('s-12', 'H100', 'H100 SXM', 4, 'aggregated pool', '3.75', 'US-East', 'Georgia', 'aggregated'),
  o('s-13', 'H200', 'H200 SXM', 8, 'provider 0x7a3…e1f', '3.05', 'US-East', 'Virginia', 'bonded_attested'),
  o('s-14', 'H200', 'H200 SXM', 4, 'aggregated pool', '3.18', 'EU-West', 'Netherlands', 'aggregated'),
  o('s-15', 'H200', 'H200 SXM', 8, 'provider 0x2c9…04a', '3.29', 'US-West', 'Oregon', 'bonded_attested'),
  o('s-16', 'H200', 'H200 SXM', 4, 'aggregated pool', '3.44', 'EU-Central', 'Germany', 'aggregated', '2 of 3 online'),
  o('s-17', 'H200', 'H200 SXM', 2, 'provider 0x91d…b77', '3.52', 'Asia-East', 'Singapore', 'bonded_attested'),
  o('s-18', 'H200', 'H200 SXM', 8, 'aggregated pool', '3.70', 'US-East', 'Ohio', 'aggregated'),
  o('s-19', 'H200', 'H200 SXM', 8, 'provider 0x3f1…a90', '3.88', 'US-East', 'Virginia', 'bonded_attested', 'Fully booked', false),
  o('s-20', 'H200', 'H200 SXM', 4, 'aggregated pool', '3.95', 'EU-West', 'Ireland', 'aggregated'),
  o('s-21', 'H100', 'H100 SXM', 8, 'confidential pool', '2.90', 'EU-West', 'Netherlands', 'confidential'),
  o('s-22', 'H100', 'H100 SXM', 4, 'confidential pool', '3.20', 'US-East', 'Virginia', 'confidential'),
  o('s-23', 'H200', 'H200 SXM', 8, 'confidential pool', '3.90', 'EU-West', 'Netherlands', 'confidential'),
  o('s-24', 'H200', 'H200 SXM', 4, 'confidential pool', '3.99', 'US-East', 'Virginia', 'confidential'),
];

// The booking screen in the design shows this offer.
export const SAMPLE_BOOK_OFFER: Offer = o('s-book', 'H100', 'H100 SXM', 8, 'aggregated pool', '2.20', 'EU-West', 'Netherlands', 'aggregated');

export const SAMPLE_WALLET = { short: '0x71c…3a9', chain: 'Robinhood Chain', balance: '412.50' };

export const SAMPLE_JOB = {
  id: '0x4f2a…c91',
  title: 'H100 SXM × 4 · EU-West · aggregated',
  started: '12:51 UTC',
  streamed: '6.93',
  planned: '18.48',
  nextSettle: '07:42',
  interval: 3,
  intervals: 8,
  gpuUtil: '94',
  gpuHours: '2.48',
  gpuHoursPlanned: '8.00',
  vram: '71',
  exposure: '2.31',
  settled: '4.40',
  settledIntervals: 2,
  fee: '0.22',
  seats: [
    { name: 'Seat 0 · Attesta', addr: '0xa11…7e0', state: 'Attested', attesta: true },
    { name: 'Seat 1 · Independent', addr: '0x9c1…d42', state: 'Attested', attesta: false },
    { name: 'Seat 2 · Independent', addr: '0x2b7…a03', state: 'Voting', attesta: false },
  ],
  log: [
    { t: '13:21:04', int: 'Int 3', what: 'Seat 1 attested', tx: '0x8e4…11b' },
    { t: '13:21:02', int: 'Int 3', what: 'Seat 0 attested', tx: '0x3d0…9fa' },
    { t: '13:21:00', int: 'Int 2', what: 'Interval settled', tx: '0xc71…e05' },
    { t: '13:06:03', int: 'Int 2', what: 'Quorum 3 of 3', tx: '0x5a2…b30' },
  ],
  usage: [24, 54, 82, 84, 86, 84, 88, 84, 82, 86, 88, 84, 86, 84, 82, 84, 86, 80, 84, 86, 84, 82, 84, 86, 84, 82, 88, 86, 84, 82],
  usageRedFrom: 23,
  toast: { title: 'Interval 2 settled', body: '2.20 USDG to provider · tx 0xc71…e05' },
};
