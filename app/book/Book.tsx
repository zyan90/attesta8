'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { ChipIcon, WalletIcon } from '@/components/icons';
import { ConfirmSpend } from '@/components/ConfirmSpend';
import { CantReach, SampleNote, Soon } from '@/components/Chrome';
import { MOCK } from '@/lib/config';
import { ApiError, createQuote, getOffers, launchJob, preview, shortId, useApi, type ApiPreview, type ApiTrustClass, type QuoteRequest } from '@/lib/api';
import { CHAIN } from '@/lib/chain';
import { fundPending } from '@/lib/fund';
import { shortAddr, useSession } from '@/lib/session';
import { SAMPLE_BOOK_OFFER, SAMPLE_OFFERS, SAMPLE_WALLET, type Sku } from '@/lib/sample';
import { skuLabel, skuVram, useSkus } from '@/lib/skus';
import { money, press } from '@/lib/ui';

const MAX_INTERVALS = 96; // 24 h of 15-minute intervals
const JOB_CAP = 1000;
const JOB_MIN = 10;
const QUOTE_REFRESH_MS = 50_000; // quotes are valid for 60 seconds

function duration(intervals: number) {
  const m = intervals * 15;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m`;
}

/** Everything the booking screen shows, from sample data or from the API. */
interface View {
  title: string;
  subtitle: string;
  trust: string;
  vram: string;
  gpusNote: string;
  canChangeGpus: boolean;
  computeLabel: string;
  compute: string;
  feeLabel: string;
  fee: string;
  perInterval: string;
  streams: string;
  total: string;
  totalNum: number | null;
  extra?: string;
  problem?: ReactNode;
}

export function Book() {
  return MOCK ? <SampleBook /> : <LiveBook />;
}

function SampleBook() {
  const q = useSearchParams();
  const offer = SAMPLE_OFFERS.find((o) => o.id === q.get('offer')) ?? SAMPLE_BOOK_OFFER;
  const { skus } = useSkus();
  const [gpus, setGpus] = useState(() => Math.min(offer.gpus, Math.max(1, Number(q.get('gpus')) || 4)));
  const [intervals, setIntervals] = useState(8);
  const price = Number(offer.price_net_usdg_per_gpu_hour);
  const hours = intervals / 4;
  const compute = gpus * hours * price;
  const fee = (compute * offer.attesta_fee_bps) / 10_000;
  const total = compute + fee;
  const view: View = {
    title: `${offer.label} · ${offer.region}`,
    subtitle: `${offer.subtitle} · ${offer.price_net_usdg_per_gpu_hour} USDG per GPU-hour · verifiers ${offer.verifiers}`,
    trust: offer.trust_class,
    vram: skuVram(offer.sku, skus),
    gpusNote: `up to ${offer.gpus}`,
    canChangeGpus: true,
    computeLabel: `Compute · ${gpus} GPU × ${hours.toFixed(2)} h × ${offer.price_net_usdg_per_gpu_hour}`,
    compute: money(compute),
    feeLabel: `Attesta fee · ${offer.attesta_fee_bps / 100}%`,
    fee: money(fee),
    perInterval: money(total / intervals),
    streams: String(intervals + 1),
    total: money(total),
    totalNum: total,
  };
  return (
    <Screen
      view={view}
      gpus={gpus}
      setGpus={(g) => setGpus(Math.min(offer.gpus, Math.max(1, g)))}
      intervals={intervals}
      setIntervals={setIntervals}
      wallet={
        <>
          <div>
            <div className="t">{SAMPLE_WALLET.short}</div>
            <div className="s">
              {SAMPLE_WALLET.chain} · {SAMPLE_WALLET.balance} USDG
            </div>
          </div>
          <span className="pill">
            <span className="dot"></span>Connected
          </span>
        </>
      }
      fundHref="/jobs/sample"
    />
  );
}

function LiveBook() {
  const q = useSearchParams();
  const offerId = q.get('offer') ?? '';
  // only a GPU the API sells (GET /v1/skus); anything else falls back to the first one, as before
  const { skus, loaded: skusLoaded } = useSkus();
  const skuInfo = skus.find((s) => s.id === q.get('sku')) ?? skus[0]!;
  const sku = skuInfo.id as Sku;
  const gpus = Math.max(1, Math.min(skuInfo.gpus_max, Number(q.get('gpus')) || 1));
  const trust = (q.get('trust') ?? 'aggregated') as ApiTrustClass;
  const region = q.get('region') ?? '';
  const [intervals, setIntervals] = useState(8);

  // The offer itself (price, fee, provider) from GET /v1/offers.
  const offerQ = { sku, gpus, trust_class: trust, region: region || undefined, limit: 100 };
  const offers = useApi(offerId && skusLoaded ? `offer:${offerId}` : null, () => getOffers(offerQ));
  const offer = offers.data?.find((o) => o.id === offerId);

  // The price for this duration from POST /v1/quotes. Quotes expire after 60 s, so it refreshes.
  const quoteReq: QuoteRequest = { sku, gpus, trust_class: trust, hours: intervals / 4, region: region || undefined, offer_id: offerId };
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), QUOTE_REFRESH_MS);
    return () => clearInterval(t);
  }, []);
  const quote = useApi(offer ? `quote:${offerId}:${intervals}:${tick}` : null, () => createQuote(quoteReq), 350);

  // Funding: sign in -> fresh quote -> spend preview (you confirm) -> launch -> wallet funds the Bull streams.
  const session = useSession();
  const router = useRouter();
  const [flow, setFlow] = useState<{ stage: 'idle' | 'preview' | 'working'; pv?: ApiPreview; quoteId?: string; key?: string; note?: string; error?: string }>({ stage: 'idle' });
  const fail = (e: unknown) => {
    if (e instanceof ApiError && e.status === 401) session.forgetSignIn();
    const m = e instanceof ApiError ? (e.status === 401 ? 'Your sign-in expired. Press Fund escrow to sign in again.' : e.message) : ((e as { shortMessage?: string })?.shortMessage ?? (e as Error)?.message ?? 'Something went wrong');
    setFlow({ stage: 'idle', error: /rejected|denied/i.test(m) ? 'You cancelled the request in your wallet. Nothing was sent.' : m });
  };
  const startFund = async () => {
    try {
      setFlow({ stage: 'working', note: 'Connecting your wallet' });
      const key = await session.ensureSignedIn();
      setFlow({ stage: 'working', note: 'Getting a fresh quote' });
      const fresh = await createQuote(quoteReq);
      setFlow({ stage: 'working', note: 'Checking your spend limits' });
      const pv = await preview(key, { action: 'launch', quote_id: fresh.quote_id });
      setFlow({ stage: 'preview', pv, quoteId: fresh.quote_id, key });
    } catch (e) {
      fail(e);
    }
  };
  const confirmFund = async () => {
    const { pv, quoteId, key } = flow;
    if (!pv || !quoteId || !key) return;
    try {
      setFlow({ stage: 'working', note: 'Opening the job' });
      const job = await launchJob(key, pv.preview_id, quoteId);
      try {
        const funded = await fundPending(key, job, (note) => setFlow({ stage: 'working', note }));
        router.push(`/jobs/${encodeURIComponent(funded.id)}`);
      } catch (e) {
        // the job exists now: finish funding from its page instead of opening a second job
        const m = e instanceof Error ? e.message : '';
        try {
          sessionStorage.setItem(`attesta.fundError.${job.id}`, /rejected|denied/i.test(m) ? 'You cancelled the request in your wallet. Nothing was sent.' : m);
        } catch {
          /* the job page still shows Fund now */
        }
        router.push(`/jobs/${encodeURIComponent(job.id)}`);
      }
    } catch (e) {
      fail(e);
    }
  };

  if (!offerId) {
    return (
      <Message>
        Pick an offer in the marketplace first. <Link href="/marketplace">Browse GPUs</Link>
      </Message>
    );
  }
  if (offers.error) {
    return (
      <div className="pg-book">
        <div className="glow-soft" aria-hidden="true"></div>
        <div className="wrap" style={{ paddingTop: 40 }}>
          <CantReach onRetry={offers.reload} detail={offers.error.kind === 'http' ? offers.error.message : undefined} />
        </div>
      </div>
    );
  }
  if (!skusLoaded || (offers.loading && !offers.data)) return <Message>Loading the offer…</Message>;
  if (!offer) {
    return (
      <Message>
        This offer is no longer available. It may have been booked. <Link href="/marketplace">Back to the marketplace</Link>
      </Message>
    );
  }

  const li = quote.data?.line_items;
  const dash = '…';
  let problem: ReactNode;
  if (quote.error) {
    problem = quote.error.kind === 'unreachable' ? <CantReach onRetry={quote.reload} /> : <p className="fineprint warn" role="alert">{quote.error.message}</p>;
  }
  const view: View = {
    title: `${skuLabel(offer.sku)} · ${offer.region}`,
    subtitle: `${offer.source === 'direct' ? `provider ${shortId(offer.provider_id)}` : 'aggregated pool'} · ${offer.price_net_usdg_per_gpu_hour} USDG per GPU-hour`,
    trust: offer.trust_class,
    vram: skuVram(offer.sku, skus),
    gpusNote: `${offer.gpus} on this machine`,
    canChangeGpus: false,
    computeLabel: `Compute · ${offer.gpus} GPU × ${(intervals / 4).toFixed(2)} h × ${offer.price_net_usdg_per_gpu_hour}`,
    compute: li?.providerNetUsdg ?? dash,
    feeLabel: `Attesta fee · ${(li?.attestaFeeBps ?? offer.attesta_fee_bps) / 100}%`,
    fee: li?.attestaFeeUsdg ?? dash,
    perInterval: quote.data?.max_exposure_usdg ?? dash,
    streams: li ? String(li.bullStreams) : dash,
    total: li?.totalUsdg ?? dash,
    totalNum: li ? Number(li.totalUsdg) : null,
    extra: li ? `Plus about $${li.bullFeeEstimateUsd} Bull fee, paid in ETH, and gas.` : undefined,
    problem,
  };
  return (
    <Screen
      view={view}
      gpus={offer.gpus}
      setGpus={() => {}}
      intervals={intervals}
      setIntervals={setIntervals}
      wallet={
        session.connected ? (
          <>
            <div>
              <div className="t">{shortAddr(session.address)}</div>
              <div className="s">{session.wrongChain ? `Switch to ${CHAIN.name}` : `${CHAIN.name} · USDG`}</div>
            </div>
            <span className={`pill${session.wrongChain ? ' pill-red' : ''}`}>
              <span className={`dot${session.wrongChain ? ' red' : ''}`}></span>
              {session.wrongChain ? 'Wrong network' : session.apiKey ? 'Signed in' : 'Connected'}
            </span>
          </>
        ) : (
          <>
            <div>
              <div className="t">No wallet connected</div>
              <div className="s">{CHAIN.name} · USDG</div>
            </div>
            <span className="pill pill-dim">
              <span className="dot dim"></span>Not connected
            </span>
          </>
        )
      }
      fundHref={null}
      onFund={flow.stage === 'idle' ? startFund : undefined}
      fundLabel={flow.stage === 'working' ? `${flow.note ?? 'Working'}…` : undefined}
      panel={
        <>
          {session.simulated && (
            <p className="fineprint sim" role="note">
              Test mode: the Attesta API simulates Bull. Your wallet signs you in, but nothing is sent on chain and no money moves.
            </p>
          )}
          {flow.error && (
            <p className="fineprint warn" role="alert">
              {flow.error}
            </p>
          )}
          {flow.stage === 'preview' && flow.pv && <ConfirmSpend pv={flow.pv} simulated={session.simulated} onConfirm={confirmFund} onCancel={() => setFlow({ stage: 'idle' })} />}
        </>
      }
    />
  );
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="pg-book">
      <div className="glow-soft" aria-hidden="true"></div>
      <div className="wrap">
        <section className="card config" style={{ marginTop: 40 }}>
          <p className="subline book-msg" style={{ margin: 0 }}>
            {children}
          </p>
        </section>
      </div>
    </div>
  );
}

function Screen(props: {
  view: View;
  gpus: number;
  setGpus: (g: number) => void;
  intervals: number;
  setIntervals: (n: number) => void;
  wallet: ReactNode;
  fundHref: string | null;
  fundBlockedText?: string;
  /** Live mode: the Fund button runs this instead of following a link. */
  onFund?: () => void;
  /** Replaces the Fund button text while funding is in progress. */
  fundLabel?: string;
  /** Extra content under the Fund button (test-mode note, errors, spend confirmation). */
  panel?: ReactNode;
}) {
  const { view: v, gpus, intervals } = props;
  const [maxSpend, setMaxSpend] = useState('25.00');
  const pos = (intervals / MAX_INTERVALS) * 100;
  const overCap = v.totalNum !== null && v.totalNum > JOB_CAP;
  const underMin = v.totalNum !== null && v.totalNum < JOB_MIN;
  const blocked = overCap || underMin || v.totalNum === null || (!props.fundHref && !props.onFund);
  const blockText = overCap
    ? 'This job is over the $1,000 cap. Use fewer GPUs or a shorter duration.'
    : underMin
      ? 'This job is under the $10 minimum. Add GPUs or time.'
      : v.totalNum === null
        ? null
        : (props.fundBlockedText ?? null);

  return (
    <div className="pg-book">
      <div className="glow-soft" aria-hidden="true"></div>
      <div className="wrap">
        <div className="stepper">
          <div className="steps">
            <span className="step on">
              <span className="n">1</span>Configure
            </span>
            <span className="bar"></span>
            <span className="step">
              <span className="n">2</span>Fund via Bull
            </span>
            <span className="bar"></span>
            <span className="step">
              <span className="n">3</span>Verify
            </span>
            <span className="bar"></span>
            <span className="step">
              <span className="n">4</span>Running
            </span>
          </div>
        </div>

        <div className="grid">
          <section className="card config">
            <div className="config-head">
              <ChipIcon />
              <div>
                <div className="t">{v.title}</div>
                <div className="s">{v.subtitle}</div>
              </div>
              <span className="pill">{v.trust}</span>
            </div>

            <div className="two">
              <div>
                <div className="lab">
                  <span className="label">GPUs</span>
                  <span className="r">{v.gpusNote}</span>
                </div>
                <div className={`field${v.canChangeGpus ? ' focus' : ''}`}>
                  <b>{gpus}</b>
                  <span className="x">× {v.vram}</span>
                  {v.canChangeGpus && (
                    <span className="stepbtns">
                      <span className="icon-btn" {...press(() => props.setGpus(gpus - 1), 'Fewer GPUs')}>
                        –
                      </span>
                      <span className="icon-btn" {...press(() => props.setGpus(gpus + 1), 'More GPUs')}>
                        +
                      </span>
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="lab">
                  <span className="label">Duration</span>
                  <span className="r">{duration(intervals)}</span>
                </div>
                <div className="field">
                  <b>{intervals}</b>
                  <span className="x" style={{ marginRight: 0, letterSpacing: 1 }}>
                    intervals of 15 min
                  </span>
                </div>
              </div>
            </div>

            <div style={{ marginTop: 22 }}>
              <div className="slider range-wrap">
                <span className="fill" style={{ width: `${pos}%` }}></span>
                <span className="knob" style={{ left: `${pos}%` }}></span>
                <input type="range" min={1} max={MAX_INTERVALS} step={1} value={intervals} aria-label="Duration in 15-minute intervals" aria-valuetext={duration(intervals)} onChange={(e) => props.setIntervals(Number(e.target.value))} />
              </div>
              <div className="ticks">
                {Array.from({ length: 13 }, (_, i) => (
                  <i key={i}></i>
                ))}
              </div>
              <div className="scale">
                <span>15 min</span>
                <span>6 h</span>
                <span>12 h</span>
                <span>18 h</span>
                <span>24 h</span>
              </div>
            </div>

            <div style={{ marginTop: 26 }}>
              <div className="lab">
                <span className="label">Max spend</span>
                {MOCK ? <span className="r">stops the job when reached</span> : <Soon />}
              </div>
              <label className="field">
                <span>
                  <span className="muted" style={{ marginRight: 10 }}>
                    $
                  </span>
                  <input className="spend" inputMode="decimal" value={maxSpend} disabled={!MOCK} aria-label="Max spend in USDG" onChange={(e) => setMaxSpend(e.target.value.replace(/[^0-9.]/g, ''))} />
                </span>
                <span className="suffix">USDG</span>
              </label>
            </div>
            <div className="note">
              <span className="dot red"></span>
              <span>
                Jobs are capped at <b>$1,000</b> until Bull&apos;s contracts are audited. The minimum job is $10.
              </span>
            </div>
          </section>

          <section className="card cost" aria-busy={v.totalNum === null}>
            <h2 className="h-card">Cost breakdown</h2>
            <div className="rows">
              <div className="row">
                <span>{v.computeLabel}</span>
                <span className="num">{v.compute}</span>
              </div>
              <div className="row">
                <span>{v.feeLabel}</span>
                <span className="num">{v.fee}</span>
              </div>
              <div className="row">
                <span>Per 15-min interval</span>
                <span className="num">{v.perInterval}</span>
              </div>
              <div className="row" style={{ borderBottom: 0 }}>
                <span>Bull streams</span>
                <span className="num">{v.streams}</span>
              </div>
            </div>
            <div className="total">
              <span className="label">Total</span>
              <span>
                <b className="num">{v.total}</b>
                <span className="unit">USDG</span>
              </span>
            </div>
            {v.extra && <p className="fineprint extra">{v.extra}</p>}
            {v.problem}
            <div className="sunk wallet">
              <WalletIcon />
              {props.wallet}
            </div>
            {blocked || props.fundLabel ? (
              <span className="btn btn-primary btn-block fund disabled" aria-disabled="true" role="status">
                {props.fundLabel ?? `Fund escrow · ${v.total} USDG`}
              </span>
            ) : props.onFund ? (
              <button type="button" className="btn btn-primary btn-block fund" onClick={props.onFund}>
                Fund escrow · {v.total} USDG
              </button>
            ) : (
              <Link className="btn btn-primary btn-block fund" href={props.fundHref!}>
                Fund escrow · {v.total} USDG
              </Link>
            )}
            {props.panel}
            {blockText ? (
              <p className="fineprint warn" role="alert">
                {blockText}
              </p>
            ) : (
              <p className="fineprint">
                Funds go into Bull streams, not to Attesta. Unused intervals{' '}
                <br />
                are refunded if you stop early. At most one interval is at risk.
              </p>
            )}
          </section>
        </div>

        <div className="later">
          <div className="card">
            <div className="k">Step 2</div>
            <h3>Fund via Bull</h3>
            <p>Sign one approval. Bull opens a stream per interval plus one fee stream, all paid to the provider and Attesta directly.</p>
          </div>
          <div className="card">
            <div className="k">Step 3</div>
            <h3>Verify</h3>
            <p>The 2-of-3 verifier panel checks the GPUs before the first interval is released. Attesta holds one seat.</p>
          </div>
          <div className="card">
            <div className="k">Step 4</div>
            <h3>Running</h3>
            <p>Settles every 15 minutes. If a check fails or the panel drops below 2 of 3, the stream pauses within 15 seconds.</p>
          </div>
        </div>
      </div>
      <SampleNote />
    </div>
  );
}
