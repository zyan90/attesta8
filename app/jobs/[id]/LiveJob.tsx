'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { CantReach, Loading, Soon } from '@/components/Chrome';
import { ConfirmSpend } from '@/components/ConfirmSpend';
import { API_BASE, VERIFIER_URL } from '@/lib/config';
import { ApiError, closeJob, commitJobVerifier, extendJob, getJob, getJobVerifier, preview, useApi, type ApiJob, type ApiPreview } from '@/lib/api';
import { buyerSignable, verdictUrl, verifierLine } from '@/lib/verifier';
import { cancelPending, fundPending } from '@/lib/fund';
import { useSession } from '@/lib/session';

const POLL_MS = 15_000;
const LIVE = new Set(['funded', 'provisioning', 'attesting', 'running', 'streaming', 'slice_verified', 'degraded']);
const sum = (xs: string[]) => xs.reduce((a, b) => a + Number(b), 0);
const short = (id: string) => (id.length > 16 ? `${id.slice(0, 10)}…${id.slice(-4)}` : id);
const utc = (iso: string | null) => (iso ? `${iso.slice(11, 16)} UTC` : '');

function Countdown({ end }: { end: string | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!end) return null;
  const left = Math.max(0, Math.floor((Date.parse(end) - now) / 1000));
  return (
    <span className="pill" style={{ marginBottom: 4 }}>
      Next settle in {String(Math.floor(left / 60)).padStart(2, '0')}:{String(left % 60).padStart(2, '0')}
    </span>
  );
}

export function LiveJob({ id }: { id: string }) {
  const s = useSession();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), POLL_MS);
    return () => clearInterval(t);
  }, []);
  const job = useApi(s.apiKey ? `job:${id}:${s.apiKey}:${tick}` : null, () => getJob(s.apiKey!, id));
  // the onchain verifier's record (log-only); a failure or an API without the link just hides the card
  const ver = useApi(s.apiKey ? `jobver:${id}:${s.apiKey}:${Math.floor(tick / 4)}` : null, () => getJobVerifier(s.apiKey!, id).catch(() => null));
  const [act, setAct] = useState<{ stage: 'idle' | 'confirm' | 'working'; kind?: 'extend' | 'close'; pv?: ApiPreview; note?: string; error?: string }>({ stage: 'idle' });
  // funding that did not finish on the booking page (the job exists; Fund now continues it)
  useEffect(() => {
    try {
      const k = `attesta.fundError.${id}`;
      const m = sessionStorage.getItem(k);
      if (m !== null) {
        sessionStorage.removeItem(k);
        setAct({ stage: 'idle', error: `Funding did not finish: ${(m || 'unknown error').replace(/[.\s]*$/, '.')} Press Fund now to continue.` });
      }
    } catch {
      /* storage blocked */
    }
  }, [id]);
  const [fresh, setFresh] = useState<ApiJob>();
  // the answer of our own last action, until the next poll replaces it
  const j = fresh ?? job.data;
  useEffect(() => setFresh(undefined), [job.data]);

  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.status === 401) s.forgetSignIn();
    const m = e instanceof ApiError ? e.message : ((e as { shortMessage?: string })?.shortMessage ?? (e as Error)?.message ?? 'Something went wrong');
    setAct({ stage: 'idle', error: /rejected|denied/i.test(m) ? 'You cancelled the request in your wallet. Nothing was sent.' : m });
  };
  const ask = async (kind: 'extend' | 'close') => {
    try {
      setAct({ stage: 'working', note: 'Checking your spend limits' });
      const key = await s.ensureSignedIn();
      const pv = await preview(key, kind === 'extend' ? { action: 'extend', job_id: id, extra_hours: 1 } : { action: 'close', job_id: id });
      setAct({ stage: 'confirm', kind, pv });
    } catch (e) {
      fail(e);
    }
  };
  const confirm = async () => {
    const { kind, pv } = act;
    if (!kind || !pv) return;
    try {
      const key = await s.ensureSignedIn();
      setAct({ stage: 'working', note: kind === 'extend' ? 'Adding an hour' : 'Stopping the job' });
      let v = kind === 'extend' ? await extendJob(key, id, pv.preview_id, 1) : await closeJob(key, id, pv.preview_id);
      if (kind === 'extend') v = await fundPending(key, v, (note) => setAct({ stage: 'working', note }));
      else await cancelPending(v, (note) => setAct({ stage: 'working', note }));
      setFresh(v);
      setAct({ stage: 'idle' });
      job.reload();
    } catch (e) {
      fail(e);
    }
  };
  const fundNext = async () => {
    if (!j) return;
    try {
      const key = await s.ensureSignedIn();
      const v = await fundPending(key, j, (note) => setAct({ stage: 'working', note }));
      setFresh(v);
      setAct({ stage: 'idle' });
      job.reload();
    } catch (e) {
      fail(e);
    }
  };
  const recover = async () => {
    if (!j) return;
    try {
      await cancelPending(j, (note) => setAct({ stage: 'working', note }));
      setAct({ stage: 'idle' });
      job.reload();
    } catch (e) {
      fail(e);
    }
  };

  const head = (
    <div className="job-top">
      <h1 className="h-page">Job {short(id)}</h1>
      {j && <span className={`pill${LIVE.has(j.state) ? ' pill-red pill-live' : ''}`}>{LIVE.has(j.state) ? 'Live' : j.state.replace(/_/g, ' ')}</span>}
      {j && (
        <span className="meta">
          {j.sku} × {j.gpus} · {j.region} · {j.trust_class} · started {utc(j.created_at)}
        </span>
      )}
      {j && LIVE.has(j.state) && (
        <div className="acts">
          <button type="button" className="btn" disabled={act.stage !== 'idle'} onClick={() => ask('extend')}>
            Extend
          </button>
          <button type="button" className="btn" disabled={act.stage !== 'idle'} onClick={() => ask('close')}>
            Stop and refund rest
          </button>
        </div>
      )}
    </div>
  );

  if (!s.apiKey) {
    return (
      <Shell>
        {head}
        <section className="card stream" style={{ marginTop: 24 }}>
          <p className="subline" style={{ margin: 0 }}>
            Connect the wallet that booked this job and sign in to see it. Jobs are private to their buyer.
          </p>
          <button type="button" className="btn btn-primary" style={{ marginTop: 20 }} disabled={!!s.busy} onClick={() => s.ensureSignedIn().catch(() => {})}>
            {s.busy ? `${s.busy}…` : s.connected ? 'Sign in' : 'Connect wallet'}
          </button>
          {s.error && <p className="fineprint warn">{s.error}</p>}
        </section>
      </Shell>
    );
  }
  if (job.error && !j) {
    const notMine = job.error.status === 404 || job.error.status === 403;
    return (
      <Shell>
        {head}
        {notMine ? (
          <section className="card stream" style={{ marginTop: 24 }}>
            <p className="subline" style={{ margin: 0 }}>
              No job with this id belongs to your wallet. <Link href="/marketplace">Back to the marketplace</Link>
            </p>
          </section>
        ) : job.error.status === 401 ? (
          <section className="card stream" style={{ marginTop: 24 }}>
            <p className="subline" style={{ margin: 0 }}>Your sign-in expired.</p>
            <button type="button" className="btn btn-primary" style={{ marginTop: 20 }} onClick={() => (s.forgetSignIn(), s.signIn().catch(() => {}))}>
              Sign in again
            </button>
          </section>
        ) : (
          <CantReach onRetry={job.reload} detail={job.error.kind === 'http' ? job.error.message : undefined} />
        )}
      </Shell>
    );
  }
  if (!j) {
    return (
      <Shell>
        {head}
        <Loading text="Loading your job" />
      </Shell>
    );
  }

  const provider = j.streams.filter((x) => x.kind === 'provider');
  const fee = j.streams.find((x) => x.kind === 'fee');
  const funded = sum(provider.filter((x) => x.stream_id).map((x) => x.amount_usdg));
  const settled = provider.filter((x) => x.status === 'completed');
  const cur = j.current_interval;
  const fundActions = j.next_actions.filter((a) => a.kind === 'fund');
  const cancelActions = j.next_actions.filter((a) => a.kind === 'cancel');

  return (
    <Shell>
      {head}
      {(act.stage !== 'idle' || act.error || fundActions.length > 0 || cancelActions.length > 0 || s.simulated) && (
        <section className="card job-actions">
          {s.simulated && <p className="fineprint sim">Test mode: the Attesta API simulates Bull. Nothing is sent on chain and no money moves.</p>}
          {act.stage === 'working' && <Loading text={`${act.note ?? 'Working'}…`} />}
          {act.stage === 'confirm' && act.pv && <ConfirmSpend pv={act.pv} simulated={s.simulated} confirmText={act.kind === 'close' ? 'Stop the job' : undefined} onConfirm={confirm} onCancel={() => setAct({ stage: 'idle' })} />}
          {act.error && (
            <p className="fineprint warn" role="alert">
              {act.error}
            </p>
          )}
          {act.stage === 'idle' && fundActions.length > 0 && (
            <div className="ja-row">
              <span>
                {fundActions.length === 1 ? fundActions[0].why : `${fundActions.length} streams`} need funding
                {fundActions[0].deadline ? ` before ${utc(fundActions[0].deadline)}` : ''}.
              </span>
              <button type="button" className="btn btn-primary btn-sm" onClick={fundNext}>
                Fund now
              </button>
            </div>
          )}
          {act.stage === 'idle' && cancelActions.length > 0 && (
            <div className="ja-row">
              <span>Unused USDG can be recovered from {cancelActions.length} stream{cancelActions.length > 1 ? 's' : ''}.</span>
              <button type="button" className="btn btn-sm" onClick={recover}>
                Recover USDG
              </button>
            </div>
          )}
        </section>
      )}

      <div className="grid">
        <div className="left">
          <section className="card stream">
            <div className="stream-head">
              <div>
                <div className="label">Stream progress</div>
                <div className="big num">
                  {funded.toFixed(2)}
                  <small>of {j.authorized_usdg} USDG funded · cap 1,000</small>
                </div>
              </div>
              {cur && LIVE.has(j.state) && <Countdown end={cur.end} />}
            </div>
            <div className="ibar">
              {Array.from({ length: j.planned_intervals }, (_, i) => (
                <i key={i} className={i < j.verified_intervals ? 'done' : cur && i === cur.index ? 'now' : undefined}></i>
              ))}
            </div>
            <div className="ilabels" style={{ gridTemplateColumns: `repeat(${j.planned_intervals}, 1fr)` }}>
              {Array.from({ length: j.planned_intervals }, (_, i) => (
                <span key={i} className={cur && i === cur.index ? 'now' : undefined}>
                  {j.planned_intervals <= 16 || i % 4 === 0 ? (cur && i === cur.index ? `${i + 1} · now` : i + 1) : ''}
                </span>
              ))}
            </div>
            <div className="metrics">
              <div className="tile">
                <div className="label">GPU util</div>
                <div className="hint">
                  <Soon />
                </div>
              </div>
              <div className="tile">
                <div className="label">GPU-hours</div>
                <div className="hint">
                  <Soon />
                </div>
              </div>
              <div className="tile">
                <div className="label">VRAM / GPU</div>
                <div className="hint">
                  <Soon />
                </div>
              </div>
              <div className="tile">
                <div className="label">Exposure</div>
                <div className="v">
                  {cur?.net_usdg ?? '0'}
                  <small>USDG</small>
                </div>
                <div className="hint">one interval at most</div>
              </div>
            </div>
          </section>

          <div className="pair">
            <section className="card">
              <div className="label">Pause state</div>
              <div className="pause">
                <span className={`toggle${LIVE.has(j.state) ? ' on' : ''}`} role="img" aria-label={j.state}></span>
                <div>
                  <div className="t">{LIVE.has(j.state) ? 'Running' : j.state === 'paused' ? 'Paused' : j.state.replace(/_/g, ' ')}</div>
                  <p>Pauses on its own within 15 s if a check fails or the panel drops below 2 of 3.</p>
                </div>
              </div>
            </section>
            <section className="card settled">
              <div className="label">Settled to provider</div>
              <div className="v num">
                {sum(settled.map((x) => x.amount_usdg)).toFixed(2)}
                <small>
                  USDG · {settled.length} interval{settled.length === 1 ? '' : 's'}
                </small>
              </div>
              <p>Attesta fee {fee?.amount_usdg ?? '0'} · paid by Bull stream, never held</p>
            </section>
          </div>

          <section className="card usage">
            <div className="usage-head">
              <span className="label">Metered usage · GPU util per minute</span>
              <Soon />
            </div>
          </section>
        </div>

        <aside className="card panel">
          <div className="panel-head">
            <span className="label">Verifier panel</span>
            <span className="pill" style={{ height: 26, fontSize: 10.5 }}>
              2-of-3
            </span>
          </div>
          <div className="thresh">
            <span>{j.verified_intervals} intervals verified</span>
            <Soon />
          </div>
          <div className="label" style={{ marginTop: 30 }}>
            Bull streams
          </div>
          <div className="log">
            {j.streams.map((x) => (
              <div key={x.key}>
                <span className="ts">{x.key}</span>
                <span>{x.kind}</span>
                <span>{x.status.replace(/_/g, ' ')}</span>
                <span className="tx">{x.amount_usdg}</span>
              </div>
            ))}
          </div>
          {j.receipt_url && (
            <a className="btn btn-sm" style={{ marginTop: 18 }} href={`${API_BASE}${j.receipt_url}`} target="_blank" rel="noreferrer">
              Public receipt
            </a>
          )}
          <VerifierCard v={ver.data ?? null} buyer={j.buyer} apiKey={s.apiKey} jobId={id} onDone={ver.reload} />
        </aside>
      </div>
      <div className="corner-note left">Times in UTC</div>
    </Shell>
  );
}

/** The onchain verifier's record of this rental. Log-only: it never changes billing, pauses or refunds. */
function VerifierCard({ v, buyer, apiKey, jobId, onDone }: { v: Parameters<typeof verifierLine>[0]; buyer: string; apiKey: string | null; jobId: string; onDone: () => void }) {
  const line = verifierLine(v);
  const sign = buyerSignable(v);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  if (!line.show) return null;
  const doSign = async () => {
    setBusy(true);
    setErr('');
    try {
      const { signBuyerReport } = await import('@/lib/verifierSign');
      const signature = await signBuyerReport(v!.buyer_report!.typed_data, buyer);
      await commitJobVerifier(apiKey!, jobId, signature);
      onDone();
    } catch (e) {
      setErr((e as Error)?.message?.split('\n')[0] || 'Signing did not finish.');
    } finally {
      setBusy(false);
    }
  };
  const href = verdictUrl(VERIFIER_URL, v?.job_key);
  const color = line.tone === 'ok' ? '#7bd88f' : line.tone === 'bad' ? 'var(--red-2)' : line.tone === 'warn' ? '#e8b04b' : undefined;
  return (
    <div style={{ marginTop: 30 }}>
      <div className="panel-head">
        <span className="label">Onchain verifier</span>
        <span className="pill" style={{ height: 26, fontSize: 10.5, ...(color ? { color, borderColor: color } : {}) }}>
          {line.status}
        </span>
      </div>
      <p style={{ fontSize: 13, opacity: 0.8, margin: '10px 0 0' }}>{line.detail}</p>
      <p style={{ fontSize: 12, opacity: 0.6, margin: '6px 0 0' }}>For information only: it does not change what you pay.</p>
      {sign.state !== 'none' && <p style={{ fontSize: 13, margin: '10px 0 0' }}>Your usage report: {sign.state}.</p>}
      {sign.can && apiKey && (
        <>
          <p style={{ fontSize: 13, margin: '10px 0 0' }}>
            Sign your usage report{sign.deadline ? ` before ${sign.deadline.slice(11, 16)} UTC` : ''} so the verifier can compare it with the provider&apos;s. It is a signature only: no transaction, no gas.
          </p>
          <button className="btn btn-sm" style={{ marginTop: 10 }} disabled={busy} onClick={doSign}>
            {busy ? 'Signing…' : 'Sign your usage report'}
          </button>
        </>
      )}
      {err && <p style={{ fontSize: 12, color: 'var(--red-2)', margin: '8px 0 0' }}>{err}</p>}
      {href && (
        <a className="btn btn-sm" style={{ marginTop: 14 }} href={href} target="_blank" rel="noreferrer">
          Check on the verifier
        </a>
      )}
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="pg-job">
      <div className="glow-soft" aria-hidden="true"></div>
      <div className="wrap">{children}</div>
    </div>
  );
}
