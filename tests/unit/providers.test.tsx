// /providers onboarding: H100/H200-only registration, bond floors, the bond transaction checks, the status
// labels, and the sample-data mode.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { encodeFunctionData, parseAbi, type Address } from 'viem';

const h = vi.hoisted(() => ({ mock: false }));
vi.mock('@/lib/config', () => ({ get MOCK() { return h.mock; }, API_BASE: 'https://api.example.test', SOCIAL_LINKS: { github: '', x: '' } }));
vi.mock('@/lib/wagmi', () => ({ wagmiConfig: {} }));
const session = {
  address: '0x1111111111111111111111111111111111111111' as `0x${string}`,
  connected: true,
  providerKey: 'atk_provider' as string | undefined,
  busy: null as string | null,
  ensureProviderSignedIn: vi.fn(async () => 'atk_provider'),
};
vi.mock('@/lib/session', () => ({ useSession: () => session, shortAddr: (a?: string) => (a ? `${a.slice(0, 5)}…${a.slice(-3)}` : '') }));
const api = vi.hoisted(() => ({
  registerProvider: vi.fn(),
  confirmBond: vi.fn(),
  getProvider: vi.fn(),
  submitAttestation: vi.fn(),
}));
vi.mock('@/lib/api', async (orig) => ({ ...(await orig<typeof import('@/lib/api')>()), ...api }));
vi.mock('@/lib/publicConfig', async (orig) => ({ ...(await orig<typeof import('@/lib/publicConfig')>()), usePublicConfig: () => ({ config: null }) }));

const { Providers, validateNodes } = await import('@/app/providers/Providers');
const { checkBondStep } = await import('@/lib/bond');
const { BUILD_CONTRACTS } = await import('@/lib/chain');

const provider = (status: 'pending' | 'bonded' | 'bonded_attested', extra = {}) => ({
  id: 'prv_1',
  source: 'direct',
  trust_class: 'bonded_attested',
  region: 'us-east',
  listed: status !== 'pending',
  delist_reason: null,
  skus: ['H100'],
  bond_usdg: '0',
  bond_agreement_id: null,
  status,
  nodes: [{ node_id: 'node-1', sku: 'H100', gpus: 1, hardware_attested: status === 'bonded_attested', last_attested_at: null }],
  last_attested_at: null,
  last_heartbeat_at: null,
  ...extra,
});

async function fillOneNode(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText('Region'), 'us-east');
  await user.type(screen.getByLabelText('Agent key address'), '0x2222222222222222222222222222222222222222');
  await user.type(screen.getByLabelText('GPU UUIDs'), 'GPU-aaaa');
  await user.type(screen.getByLabelText('Software measurement'), 'sha256:abc');
}

beforeEach(() => {
  h.mock = false;
  for (const f of Object.values(api)) f.mockReset();
  try {
    localStorage.clear();
  } catch {
    /* jsdom */
  }
});

describe('node checks', () => {
  const node = { node_id: 'n1', sku: 'H100' as const, gpus: 2, gpu_uuids: 'GPU-a, GPU-b', price: '2.5', measurement: 'sha256:x' };
  it('accepts H100/H200 nodes whose UUID count matches the GPU count', () => {
    expect(validateNodes([node])).toEqual({ ok: true, nodes: [{ node_id: 'n1', sku: 'H100', gpus: 2, gpu_uuids: ['GPU-a', 'GPU-b'], price_net_usdg_per_gpu_hour: '2.5', measurement: 'sha256:x' }] });
  });
  it('refuses other GPUs, a UUID mismatch, duplicate ids and a zero price', () => {
    expect(validateNodes([{ ...node, sku: 'A100' as never }])).toMatchObject({ ok: false, problem: expect.stringMatching(/Only H100 and H200/) });
    expect(validateNodes([{ ...node, gpu_uuids: 'GPU-a' }])).toMatchObject({ ok: false, problem: expect.stringMatching(/exactly 2 GPU UUIDs/) });
    expect(validateNodes([node, node])).toMatchObject({ ok: false, problem: expect.stringMatching(/unique node id/) });
    expect(validateNodes([{ ...node, price: '0' }])).toMatchObject({ ok: false, problem: expect.stringMatching(/above zero/) });
  });
});

describe('bond transactions', () => {
  const me = '0x1111111111111111111111111111111111111111' as Address;
  const approve = (spender: Address, amount: bigint) => ({ name: 'approve', transaction: { chainId: 4663, from: me, to: BUILD_CONTRACTS.usdg, data: encodeFunctionData({ abi: parseAbi(['function approve(address,uint256)']), args: [spender, amount] }) } });
  it('accepts an approve to Bull Agreements up to the bond, and a call on Bull Agreements', () => {
    expect(checkBondStep(approve(BUILD_CONTRACTS.bullAgreements, 500_000_000n), me, '500', BUILD_CONTRACTS)).toBe('approve');
    expect(checkBondStep({ transaction: { chainId: 4663, from: me, to: BUILD_CONTRACTS.bullAgreements, data: '0xdeadbeef' } }, me, '500', BUILD_CONTRACTS)).toBe('agreement');
  });
  it('refuses a larger approval, another spender, another contract, ETH and another sender', () => {
    expect(() => checkBondStep(approve(BUILD_CONTRACTS.bullAgreements, 500_000_001n), me, '500', BUILD_CONTRACTS)).toThrow(/larger than the bond/);
    expect(() => checkBondStep(approve(BUILD_CONTRACTS.bullStreams, 1n), me, '500', BUILD_CONTRACTS)).toThrow(/not for the Bull Agreements/);
    expect(() => checkBondStep({ transaction: { to: '0x3333333333333333333333333333333333333333', data: '0x00' } }, me, '500', BUILD_CONTRACTS)).toThrow(/neither USDG nor Bull Agreements/);
    expect(() => checkBondStep({ transaction: { to: BUILD_CONTRACTS.bullAgreements, data: '0x00', value: '1' } }, me, '500', BUILD_CONTRACTS)).toThrow(/carries ETH/);
    expect(() => checkBondStep({ transaction: { from: '0x4444444444444444444444444444444444444444', to: BUILD_CONTRACTS.bullAgreements, data: '0x00' } }, me, '500', BUILD_CONTRACTS)).toThrow(/not from your connected wallet/);
  });
});

describe('live flow', () => {
  it('shows the bond floors and offers only H100 and H200', () => {
    render(<Providers />);
    expect(screen.getByText('$500')).toBeInTheDocument();
    expect(screen.getByText('$2,000')).toBeInTheDocument();
    expect(screen.getByText('$5,000')).toBeInTheDocument();
    const options = Array.from((screen.getByLabelText('GPU') as HTMLSelectElement).options).map((o) => o.value);
    expect(options).toEqual(['H100', 'H200']);
    expect(screen.queryByText(/Sample data/)).not.toBeInTheDocument();
  });

  it('registers as bonded_attested with the provider key and shows Pending, then the bond step', async () => {
    const user = userEvent.setup();
    api.registerProvider.mockResolvedValue({ provider: provider('pending'), bond_required_usdg: '500', bond_transactions: [{ name: 'createAgreement', transaction: { to: BUILD_CONTRACTS.bullAgreements, data: '0x00' } }] });
    render(<Providers />);
    await fillOneNode(user);
    await user.click(screen.getByRole('button', { name: 'Register GPUs' }));
    await waitFor(() => expect(api.registerProvider).toHaveBeenCalled());
    const [key, body] = api.registerProvider.mock.calls[0]!;
    expect(key).toBe('atk_provider');
    expect(body).toMatchObject({ trust_class: 'bonded_attested', region: 'us-east', payout_wallet: session.address, nodes: [{ sku: 'H100', gpus: 1, gpu_uuids: ['GPU-aaaa'] }] });
    expect(await screen.findByTestId('provider-status')).toHaveTextContent('Pending');
    expect(screen.getByRole('button', { name: 'Post $500 bond' })).toBeInTheDocument();
  });

  it('attaching a Bull agreement id confirms the bond and shows Bonded', async () => {
    const user = userEvent.setup();
    api.registerProvider.mockResolvedValue({ provider: provider('pending'), bond_required_usdg: '500', bond_transactions: [] });
    api.confirmBond.mockResolvedValue(provider('bonded', { bond_agreement_id: '42', bond_usdg: '500' }));
    render(<Providers />);
    await fillOneNode(user);
    await user.click(screen.getByRole('button', { name: 'Register GPUs' }));
    await screen.findByTestId('provider-status');
    await user.type(screen.getByLabelText(/Agreement id/), '42');
    await user.click(screen.getByRole('button', { name: 'Attach bond' }));
    await waitFor(() => expect(api.confirmBond).toHaveBeenCalledWith('atk_provider', '42'));
    expect(await screen.findByTestId('provider-status')).toHaveTextContent('Bonded');
  });

  it('shows the API error when registration is refused', async () => {
    const user = userEvent.setup();
    const { ApiError } = await import('@/lib/api');
    api.registerProvider.mockRejectedValue(new ApiError('http', 'payout wallet cannot be an Attesta wallet', 400, 'bad_wallet'));
    render(<Providers />);
    await fillOneNode(user);
    await user.click(screen.getByRole('button', { name: 'Register GPUs' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('payout wallet cannot be an Attesta wallet');
  });

  it('labels each status', async () => {
    const { ProviderStatusView } = await import('@/app/providers/Providers');
    for (const [s, label] of [['pending', 'Pending'], ['bonded', 'Bonded'], ['bonded_attested', 'Bonded + attested']] as const) {
      const { unmount } = render(<ProviderStatusView p={provider(s) as never} />);
      expect(screen.getByTestId('provider-status')).toHaveTextContent(new RegExp(`^${label.replace('+', '\\+')}$`));
      unmount();
    }
  });
});

describe('sample mode (NEXT_PUBLIC_API_MOCK=true)', () => {
  it('is labelled as sample data and walks pending -> bonded -> bonded + attested without calling the API', async () => {
    h.mock = true;
    const user = userEvent.setup();
    render(<Providers />);
    expect(screen.getByRole('note')).toHaveTextContent('Sample data');
    await user.click(screen.getByRole('button', { name: 'Sign in (sample)' }));
    await fillOneNode(user);
    await user.click(screen.getByRole('button', { name: 'Register GPUs' }));
    expect(await screen.findByTestId('provider-status')).toHaveTextContent('Pending');
    await user.click(screen.getByRole('button', { name: 'Post $500 bond' }));
    expect(await screen.findByTestId('provider-status')).toHaveTextContent(/^Bonded$/);
    await user.click(screen.getByText('Send a signed report by hand'));
    await user.click(screen.getByLabelText('Report (JSON)'));
    await user.paste('{"node_id":"node-1"}');
    await user.type(screen.getByLabelText('Signature'), '0xabc');
    await user.click(screen.getByRole('button', { name: 'Send attestation' }));
    expect(await screen.findByTestId('provider-status')).toHaveTextContent('Bonded + attested');
    expect(api.registerProvider).not.toHaveBeenCalled();
    expect(api.confirmBond).not.toHaveBeenCalled();
  });
});
