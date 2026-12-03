'use client';

// Provider onboarding: sign in as a provider, register H100/H200 nodes, post the Bull bond, attest, and see
// the status (pending, bonded, bonded+attested). Live mode calls the Attesta API; with NEXT_PUBLIC_API_MOCK
// the same steps run on sample data, labelled as such, and nothing is sent anywhere.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { isAddress } from 'viem';
import { SampleNote } from '@/components/Chrome';
import { MOCK } from '@/lib/config';
import { ApiError, confirmBond, getProvider, registerProvider, submitAttestation, type ApiProvider, type BondStep, type ProviderNodeInput, type ProviderStatus } from '@/lib/api';
import { postBond } from '@/lib/bond';
import { usePublicConfig } from '@/lib/publicConfig';
import { shortAddr, useSession } from '@/lib/session';

const SKUS = ['H100', 'H200'] as const;
const DEFAULT_FLOORS = { single: '500', multi: '2000', confidential: '5000' };
const usd = (v: string) => `$${Number(v).toLocaleString('en-US')}`;

export const STATUS_LABEL: Record<ProviderStatus, string> = { pending: 'Pending', bonded: 'Bonded', bonded_attested: 'Bonded + attested' };
const STATUS_TEXT: Record<ProviderStatus, string> = {
  pending: 'Not listed yet: post a bond that meets the floor and send a first attestation.',
  bonded: 'Listed with a bond. Your GPUs are not hardware attested, so the Attesta fee on your offers is 5%.',
  bonded_attested: 'Listed with a bond and NVIDIA-verified GPUs. The Attesta fee on your offers is 3%.',
};

interface NodeForm {
  node_id: string;
  sku: (typeof SKUS)[number];
  gpus: number;
  gpu_uuids: string;
  price: string;
  measurement: string;
}
const emptyNode = (i: number): NodeForm => ({ node_id: `node-${i + 1}`, sku: 'H100', gpus: 1, gpu_uuids: '', price: '2.50', measurement: '' });

/** Client-side checks that mirror POST /v1/providers/register. Returns the request nodes or a problem. */
export function validateNodes(nodes: NodeForm[]): { ok: true; nodes: ProviderNodeInput[] } | { ok: false; problem: string } {
  if (!nodes.length) return { ok: false, problem: 'Add at least one node.' };
  const ids = new Set<string>();
  const out: ProviderNodeInput[] = [];
  for (const n of nodes) {
    const id = n.node_id.trim();
    if (!id || ids.has(id)) return { ok: false, problem: 'Each node needs a unique node id.' };
    ids.add(id);
    if (!SKUS.includes(n.sku)) return { ok: false, problem: 'Only H100 and H200 GPUs can be listed.' };
    if (!(Number.isInteger(n.gpus) && n.gpus >= 1 && n.gpus <= 8)) return { ok: false, problem: `${id}: 1 to 8 GPUs per node.` };
    const uuids = n.gpu_uuids.split(/[\s,]+/).filter(Boolean);
    if (uuids.length !== n.gpus) return { ok: false, problem: `${id}: list exactly ${n.gpus} GPU UUID${n.gpus > 1 ? 's' : ''} (from nvidia-smi -L).` };
    if (!(Number(n.price) > 0)) return { ok: false, problem: `${id}: the price per GPU-hour must be above zero.` };
    if (!n.measurement.trim()) return { ok: false, problem: `${id}: the software measurement is required.` };
    out.push({ node_id: id, sku: n.sku, gpus: n.gpus, gpu_uuids: uuids, price_net_usdg_per_gpu_hour: n.price, measurement: n.measurement.trim() });
  }
  return { ok: true, nodes: out };
}

const providerSlot = (wallet: string) => `attesta.provider.${wallet.toLowerCase()}`;
const remember = (wallet: string, id: string) => {
  try {
    localStorage.setItem(providerSlot(wallet), id);
  } catch {
    /* storage blocked */
  }
};
const recall = (wallet?: string) => {
  try {
    return wallet ? localStorage.getItem(providerSlot(wallet)) : null;
  } catch {
    return null;
  }
};

const SAMPLE_WALLET = '0x5a3e00000000000000000000000000000000c0de';

export function Providers() {
  const s = useSession();
  const { config } = usePublicConfig();
  const floors = config?.bond_floor_usdg ?? DEFAULT_FLOORS;

  const [nodes, setNodes] = useState<NodeForm[]>([emptyNode(0)]);
  const [region, setRegion] = useState('');
  const [payout, setPayout] = useState('');
  const [agentKey, setAgentKey] = useState('');
  const [provider, setProvider] = useState<ApiProvider | null>(null);
  const [bond, setBond] = useState<{ required: string; steps: BondStep[] } | null>(null);
  const [agreementId, setAgreementId] = useState('');
  const [report, setReport] = useState('');
  const [signature, setSignature] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [sampleSignedIn, setSampleSignedIn] = useState(false);

  const wallet = MOCK ? SAMPLE_WALLET : s.address;
  const signedIn = MOCK ? sampleSignedIn : !!s.providerKey;
  const multi = nodes.some((n) => n.gpus > 1);
  const floorKey: keyof typeof floors = multi ? 'multi' : 'single';

  // a provider registered earlier from this browser: show its status
  useEffect(() => {
    if (MOCK) return;
    const id = recall(s.address);
    if (!id) return;
    let live = true;
    getProvider(id).then(
      (p) => live && setProvider(p),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [s.address]);

  const run = async (what: string, fn: () => Promise<void>) => {
    setError(null);
    setNote(null);
    setBusy(what);
    try {
      await fn();
    } catch (e) {
      const m = e instanceof ApiError ? e.message : ((e as { shortMessage?: string })?.shortMessage ?? (e as Error)?.message ?? 'Something went wrong');
      setError(/rejected|denied/i.test(m) ? 'You cancelled the request in your wallet.' : m);
    } finally {
      setBusy(null);
    }
  };

  const signIn = () =>
    run('Signing in', async () => {
      if (MOCK) {
        setSampleSignedIn(true);
        return;
      }
      await s.ensureProviderSignedIn();
    });

  const register = () =>
    run('Registering your GPUs', async () => {
      const v = validateNodes(nodes);
      if (!v.ok) throw new Error(v.problem);
      const pay = payout.trim() || wallet || '';
      if (!isAddress(pay)) throw new Error('The payout wallet must be a 0x address.');
      if (!isAddress(agentKey.trim())) throw new Error('The agent key must be the 0x address of the key your provider agent signs with.');
      if (!region.trim()) throw new Error('Enter the region your GPUs are in.');
      if (MOCK) {
        setProvider(sampleProvider(v.nodes, 'pending', region.trim()));
        setBond({ required: floors[floorKey], steps: [] });
        return;
      }
      const key = await s.ensureProviderSignedIn();
      const r = await registerProvider(key, { payout_wallet: pay, agent_key: agentKey.trim(), trust_class: 'bonded_attested', region: region.trim(), nodes: v.nodes });
      setProvider(r.provider);
      if (s.address) remember(s.address, r.provider.id);
      setBond(r.bond_transactions.length ? { required: r.bond_required_usdg, steps: r.bond_transactions } : null);
      if (!r.bond_transactions.length) setNote('Your existing bond already meets the floor.');
    });

  const sendBond = () =>
    run('Posting your bond', async () => {
      if (!bond) return;
      if (MOCK) {
        setProvider((p) => p && { ...p, status: 'bonded', listed: true, bond_usdg: bond.required, bond_agreement_id: 'sample-1' });
        setBond(null);
        return;
      }
      const id = await postBond(bond.steps, bond.required, setBusy);
      setAgreementId(id);
      setProvider(await confirmBond(await s.ensureProviderSignedIn(), id));
      setBond(null);
    });

  const attachBond = () =>
    run('Checking your bond', async () => {
      if (!/^\d{1,78}$/.test(agreementId.trim())) throw new Error('Paste the numeric Bull agreement id.');
      if (MOCK) {
        setProvider((p) => p && { ...p, status: 'bonded', listed: true, bond_agreement_id: agreementId.trim() });
        return;
      }
      setProvider(await confirmBond(await s.ensureProviderSignedIn(), agreementId.trim()));
      setBond(null);
    });

  const attest = () =>
    run('Sending your attestation', async () => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(report);
      } catch {
        throw new Error('The report must be the JSON your provider agent signed.');
      }
      if (!signature.trim()) throw new Error('Paste the signature that goes with the report.');
      if (MOCK) {
        setProvider((p) => p && { ...p, status: p.bond_agreement_id ? 'bonded_attested' : 'pending', nodes: p.nodes.map((n) => ({ ...n, hardware_attested: true, last_attested_at: new Date().toISOString() })) });
        return;
      }
      const r = (await submitAttestation(await s.ensureProviderSignedIn(), parsed, signature.trim())) as { verified?: boolean; reason?: string | null };
      if (r.verified === false) throw new Error(`The attestation was not accepted: ${r.reason ?? 'no reason given'}`);
      if (provider) setProvider(await getProvider(provider.id));
      setNote('Attestation accepted.');
    });

  const refresh = () =>
    run('Refreshing', async () => {
      if (MOCK || !provider) return;
      setProvider(await getProvider(provider.id));
    });

  const setNode = (i: number, patch: Partial<NodeForm>) => setNodes((ns) => ns.map((n, j) => (j === i ? { ...n, ...patch } : n)));

  return (
    <main className="docs providers">
      <span className="pill pill-eyebrow" style={{ justifySelf: 'start' }}>
        For GPU providers
      </span>
      <h1 className="h-page">List your H100 and H200 GPUs</h1>
      <p className="subline">Sign in with your wallet, register your nodes, post a Bull bond and attest your GPUs. Buyers pay you directly, one verified 15-minute interval at a time.</p>
      {MOCK && (
        <p className="pill pill-dim sample-label" role="note">
          Sample data: nothing on this page is sent to Attesta or to a chain.
        </p>
      )}

      {error && (
        <div className="raised api-state" role="alert">
          <span className="dot red"></span>
          <div className="t">{error}</div>
        </div>
      )}
      {(busy || s.busy) && (
        <div className="api-loading" role="status">
          <span className="dot dim"></span>
          {s.busy ?? busy}
        </div>
      )}
      {note && <p className="provider-note">{note}</p>}

      <ol className="provider-steps">
        <li className="card docs-card" aria-labelledby="step-signin">
          <h2 className="label" id="step-signin">
            1 · Sign in as a provider
          </h2>
          {signedIn ? (
            <p>
              Signed in as provider <code className="num">{shortAddr(wallet)}</code>.
            </p>
          ) : (
            <>
              <p>Your wallet signs Attesta&apos;s sign-in message. No transaction, no gas. This wallet owns your provider record and posts your bond.</p>
              <button type="button" className="btn btn-primary" onClick={signIn} disabled={!!busy}>
                {MOCK ? 'Sign in (sample)' : s.connected ? 'Sign in as provider' : 'Connect wallet and sign in'}
              </button>
            </>
          )}
        </li>

        <li className="card docs-card" aria-labelledby="step-gpus">
          <h2 className="label" id="step-gpus">
            2 · Register your GPUs
          </h2>
          <p>H100 and H200 only. List each machine as a node with its GPU UUIDs (from <code>nvidia-smi -L</code>) and the software measurement your agent reports.</p>
          <div className="provider-form">
            <label>
              Region
              <input value={region} onChange={(e) => setRegion(e.target.value)} placeholder="us-east" maxLength={64} />
            </label>
            <label>
              Payout wallet
              <input className="num" value={payout} onChange={(e) => setPayout(e.target.value)} placeholder={wallet ?? '0x…'} />
            </label>
            <label>
              Agent key address
              <input className="num" value={agentKey} onChange={(e) => setAgentKey(e.target.value)} placeholder="0x… (the key your provider agent signs with)" />
            </label>
          </div>
          {nodes.map((n, i) => (
            <fieldset className="provider-node" key={i}>
              <legend>Node {i + 1}</legend>
              <label>
                Node id
                <input value={n.node_id} onChange={(e) => setNode(i, { node_id: e.target.value })} maxLength={100} />
              </label>
              <label>
                GPU
                <select value={n.sku} onChange={(e) => setNode(i, { sku: e.target.value as NodeForm['sku'] })}>
                  {SKUS.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
              <label>
                GPUs
                <input type="number" min={1} max={8} value={n.gpus} onChange={(e) => setNode(i, { gpus: Math.trunc(Number(e.target.value)) })} />
              </label>
              <label>
                Price per GPU-hour (USDG, before fee)
                <input className="num" inputMode="decimal" value={n.price} onChange={(e) => setNode(i, { price: e.target.value })} />
              </label>
              <label className="wide">
                GPU UUIDs
                <textarea className="num" rows={2} value={n.gpu_uuids} onChange={(e) => setNode(i, { gpu_uuids: e.target.value })} placeholder="GPU-1f2e…, GPU-9a0b…" />
              </label>
              <label className="wide">
                Software measurement
                <input className="num" value={n.measurement} onChange={(e) => setNode(i, { measurement: e.target.value })} placeholder="sha256:…" />
              </label>
              {nodes.length > 1 && (
                <button type="button" className="btn btn-sm" onClick={() => setNodes((ns) => ns.filter((_, j) => j !== i))}>
                  Remove node
                </button>
              )}
            </fieldset>
          ))}
          <div className="provider-actions">
            <button type="button" className="btn" onClick={() => setNodes((ns) => [...ns, emptyNode(ns.length)])} disabled={nodes.length >= 64}>
              Add a node
            </button>
            <button type="button" className="btn btn-primary" onClick={register} disabled={!signedIn || !!busy}>
              Register GPUs
            </button>
          </div>
        </li>

        <li className="card docs-card" aria-labelledby="step-bond">
          <h2 className="label" id="step-bond">
            3 · Post your bond
          </h2>
          <p>A Bull performance bond in USDG, from your wallet. It stays yours unless the verifier panel finds a failed attestation, a spoofed meter or an abandoned job.</p>
          <table className="provider-floors">
            <caption className="sr-only">Bond floors</caption>
            <thead>
              <tr>
                <th scope="col">Machine</th>
                <th scope="col">Bond floor</th>
              </tr>
            </thead>
            <tbody>
              <tr className={!multi ? 'on' : undefined}>
                <td>Single-GPU nodes</td>
                <td className="num">{usd(floors.single)}</td>
              </tr>
              <tr className={multi ? 'on' : undefined}>
                <td>Any multi-GPU node</td>
                <td className="num">{usd(floors.multi)}</td>
              </tr>
              <tr>
                <td>Confidential computing (not open yet)</td>
                <td className="num">{usd(floors.confidential)}</td>
              </tr>
            </tbody>
          </table>
          {bond ? (
            <div className="provider-actions">
              <button type="button" className="btn btn-primary" onClick={sendBond} disabled={!!busy}>
                Post {usd(bond.required)} bond
              </button>
            </div>
          ) : (
            <p className="provider-hint">{provider ? (provider.bond_agreement_id ? `Bond ${provider.bond_agreement_id} attached (${provider.bond_usdg} USDG).` : 'Register to get your bond transactions.') : 'Register your GPUs first.'}</p>
          )}
          <div className="provider-form">
            <label>
              Already bonded on Bull? Agreement id
              <input className="num" value={agreementId} onChange={(e) => setAgreementId(e.target.value)} inputMode="numeric" />
            </label>
          </div>
          <button type="button" className="btn" onClick={attachBond} disabled={!provider || !!busy}>
            Attach bond
          </button>
        </li>

        <li className="card docs-card" aria-labelledby="step-attest">
          <h2 className="label" id="step-attest">
            4 · Attest your GPUs
          </h2>
          <p>
            Run the Attesta provider agent on each node. It signs reports with your agent key and, with <code>GPU_EVIDENCE_CMD</code> set, attaches NVIDIA GPU evidence that Attesta verifies with NVIDIA. Verified GPUs make you <b>bonded + attested</b> at a 3% fee; without hardware evidence you stay <b>bonded</b> at 5%.
          </p>
          <details>
            <summary>Send a signed report by hand</summary>
            <div className="provider-form">
              <label className="wide">
                Report (JSON)
                <textarea className="num" rows={5} value={report} onChange={(e) => setReport(e.target.value)} placeholder='{"node_id":"node-1","platform":"gpu",…}' />
              </label>
              <label className="wide">
                Signature
                <input className="num" value={signature} onChange={(e) => setSignature(e.target.value)} placeholder="0x…" />
              </label>
            </div>
            <button type="button" className="btn" onClick={attest} disabled={!provider || !!busy}>
              Send attestation
            </button>
          </details>
        </li>

        <li className="card docs-card" aria-labelledby="step-status">
          <h2 className="label" id="step-status">
            5 · Status
          </h2>
          {provider ? (
            <ProviderStatusView p={provider} onRefresh={MOCK ? undefined : refresh} />
          ) : (
            <p className="provider-hint">No provider registered from this browser yet.</p>
          )}
        </li>
      </ol>

      <p className="provider-hint">
        How payment, verification and failover work: <Link href="/trust">Trust</Link>. Fees and bonds in full: <Link href="/terms">Terms</Link>.
      </p>
      <SampleNote />
    </main>
  );
}

export function ProviderStatusView({ p, onRefresh }: { p: ApiProvider; onRefresh?: () => void }) {
  const tone = p.status === 'bonded_attested' ? 'pill pill-red' : p.status === 'bonded' ? 'pill' : 'pill pill-dim';
  return (
    <div className="provider-status">
      <div className="provider-status-head">
        <span className={tone} data-testid="provider-status">
          {STATUS_LABEL[p.status]}
        </span>
        <code className="num">{p.id}</code>
        {onRefresh && (
          <button type="button" className="btn btn-sm" onClick={onRefresh}>
            Refresh
          </button>
        )}
      </div>
      <p>{STATUS_TEXT[p.status]}</p>
      {p.delist_reason && <p className="provider-hint">Not listed: {p.delist_reason}</p>}
      <ul className="docs-list">
        {p.nodes.map((n) => (
          <li key={n.node_id}>
            <code>{n.node_id}</code> · {n.gpus} × {n.sku} · {n.hardware_attested ? 'hardware attested' : 'not hardware attested'}
          </li>
        ))}
      </ul>
    </div>
  );
}

function sampleProvider(nodes: ProviderNodeInput[], status: ProviderStatus, region: string): ApiProvider {
  return {
    id: 'prv_sample',
    source: 'direct',
    trust_class: 'bonded_attested',
    region,
    listed: false,
    delist_reason: null,
    skus: [...new Set(nodes.map((n) => n.sku))],
    bond_usdg: '0',
    bond_agreement_id: null,
    status,
    nodes: nodes.map((n) => ({ node_id: n.node_id, sku: n.sku, gpus: n.gpus, hardware_attested: false, last_attested_at: null })),
    last_attested_at: null,
    last_heartbeat_at: null,
  };
}
