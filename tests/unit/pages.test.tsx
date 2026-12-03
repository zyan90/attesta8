// Book (max spend locked in live mode, the $1,000 cap), Marketplace and Jobs wired to the API, and the
// "Sample data" labels in mock mode.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({ mock: false, search: new URLSearchParams() }));
vi.mock('@/lib/config', () => ({ get MOCK() { return h.mock; }, API_BASE: 'https://api.example.test', SOCIAL_LINKS: { github: '', x: '' } }));
vi.mock('@/lib/wagmi', () => ({ wagmiConfig: {}, WC_PROJECT_ID: '' }));
vi.mock('next/navigation', () => ({ useSearchParams: () => h.search, useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/session', () => ({
  useSession: () => ({ connected: false, apiKey: 'atk_buyer', busy: null, ensureSignedIn: vi.fn(), forgetSignIn: vi.fn() }),
  shortAddr: (a?: string) => a ?? '',
}));
const api = vi.hoisted(() => ({ getOffers: vi.fn(), createQuote: vi.fn(), getJob: vi.fn() }));
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<typeof import('@/lib/api')>()), ...api }));

const { Book } = await import('@/app/book/Book');
const { Marketplace } = await import('@/app/marketplace/Marketplace');
const { Job } = await import('@/app/jobs/[id]/Job');

const offer = { id: 'prv_1:node-1', provider_id: 'prv_1', node_id: 'node-1', sku: 'H100', gpus: 8, trust_class: 'bonded_attested', source: 'direct', region: 'us-east', price_net_usdg_per_gpu_hour: '3.00', attesta_fee_bps: 300, price_usdg_per_gpu_hour: '3.09', last_attested_at: null };
const quote = (total: string) => ({
  quote_id: 'q1',
  expires_at: '',
  offer_id: offer.id,
  sku: 'H100',
  gpus: 8,
  trust_class: 'bonded_attested',
  region: 'us-east',
  hours: 2,
  interval_minutes: 15,
  planned_intervals: 8,
  line_items: { providerNetUsdg: total, attestaFeeUsdg: '0', attestaFeeBps: 300, totalUsdg: total, bullFeeEstimateUsd: '0.05', bullStreams: 9 },
  max_exposure_usdg: '10',
  notes: [],
});

beforeEach(() => {
  h.mock = false;
  h.search = new URLSearchParams({ offer: offer.id, sku: 'H100', gpus: '8', trust: 'bonded_attested' });
  for (const f of Object.values(api)) f.mockReset();
  api.getOffers.mockResolvedValue([offer]);
});

describe('Book', () => {
  it('live: the max-spend input is disabled', async () => {
    api.createQuote.mockResolvedValue(quote('48.00'));
    render(<Book />);
    expect(await screen.findByLabelText('Max spend in USDG')).toBeDisabled();
  });

  it('live: a quote over the $1,000 cap blocks funding', async () => {
    api.createQuote.mockResolvedValue(quote('1000.01'));
    render(<Book />);
    expect(await screen.findByText(/over the \$1,000 cap/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Fund escrow/ })).toBeDisabled();
  });

  it('live: a quote at the cap can be funded', async () => {
    api.createQuote.mockResolvedValue(quote('1000.00'));
    render(<Book />);
    await waitFor(() => expect(screen.getByRole('button', { name: /Fund escrow · 1000.00 USDG/ })).toBeEnabled());
    expect(screen.queryByText(/over the \$1,000 cap/)).not.toBeInTheDocument();
  });

  it('sample mode: max spend is editable and the page is labelled', () => {
    h.mock = true;
    render(<Book />);
    expect(screen.getByLabelText('Max spend in USDG')).toBeEnabled();
    expect(screen.getByText(/Sample data/)).toBeInTheDocument();
    expect(api.getOffers).not.toHaveBeenCalled();
  });
});

describe('Marketplace', () => {
  it('live: asks GET /v1/offers with the default filters and lists the result', async () => {
    render(<Marketplace />);
    await waitFor(() => expect(api.getOffers).toHaveBeenCalled());
    expect(api.getOffers.mock.calls[0]![0]).toMatchObject({ sku: 'H100', gpus: 1, max_usd_per_hour: '4.00' });
    expect((await screen.findAllByText(/us-east/)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Sample data/)).not.toBeInTheDocument();
  });

  it('sample mode: shows sample offers, labelled, without calling the API', () => {
    h.mock = true;
    render(<Marketplace />);
    expect(screen.getByText(/Sample data/)).toBeInTheDocument();
    expect(api.getOffers).not.toHaveBeenCalled();
  });
});

describe('Jobs', () => {
  it('live: loads the job with the buyer key and shows its state', async () => {
    api.getJob.mockResolvedValue({
      id: 'job_1',
      state: 'credit_issued',
      sku: 'H100',
      gpus: 1,
      trust_class: 'bonded_attested',
      region: 'us-east',
      provider_id: 'prv_1',
      buyer: '0x1',
      interval_seconds: 900,
      planned_intervals: 1,
      verified_intervals: 0,
      current_interval: null,
      authorized_usdg: '10',
      credits_usdg: '10',
      streams: [],
      next_actions: [],
      close_reason: 'no audited bid',
      receipt_url: null,
      created_at: null,
    });
    render(<Job id="job_1" />);
    await waitFor(() => expect(api.getJob).toHaveBeenCalledWith('atk_buyer', 'job_1'));
    expect((await screen.findAllByText('credit issued')).length).toBeGreaterThan(0);
  });

  it('sample mode: the sample job is labelled and the API is not called', () => {
    h.mock = true;
    render(<Job id="sample" />);
    expect(screen.getAllByText(/Sample data/).length).toBeGreaterThan(0);
    expect(api.getJob).not.toHaveBeenCalled();
  });
});
