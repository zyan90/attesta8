'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { ChipIcon, WalletIcon } from '@/components/icons';
import { SampleNote } from '@/components/Chrome';
import { MOCK } from '@/lib/config';
import { SAMPLE_BOOK_OFFER, SAMPLE_OFFERS, SAMPLE_WALLET } from '@/lib/sample';
import { money, press } from '@/lib/ui';

const MAX_INTERVALS = 96; // 24 h of 15-minute intervals
const JOB_CAP = 1000;
const JOB_MIN = 10;

function duration(intervals: number) {
  const m = intervals * 15;
  return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m`;
}

export function Book() {
  const q = useSearchParams();
  const offer = SAMPLE_OFFERS.find((o) => o.id === q.get('offer')) ?? SAMPLE_BOOK_OFFER;
  const maxGpus = offer.gpus;
  const [gpus, setGpus] = useState(() => Math.min(maxGpus, Math.max(1, Number(q.get('gpus')) || 4)));
  const [intervals, setIntervals] = useState(8);
  const [maxSpend, setMaxSpend] = useState('25.00');

  // Sample estimate only. The real quote (prices, fee, intervals) comes from POST /v1/quotes in the next step.
  const price = Number(offer.price_net_usdg_per_gpu_hour);
  const hours = intervals / 4;
  const compute = gpus * hours * price;
  const fee = (compute * offer.attesta_fee_bps) / 10_000;
  const total = compute + fee;
  const perInterval = total / intervals;
  const overCap = total > JOB_CAP;
  const underMin = total < JOB_MIN;
  const pos = (intervals / MAX_INTERVALS) * 100;
  const mem = offer.sku === 'H200' ? '141 GB' : '80 GB';

  if (!MOCK) {
    return (
      <div className="pg-book">
        <div className="glow-soft" aria-hidden="true"></div>
        <div className="wrap">
          <section className="card config" style={{ marginTop: 32 }}>
            <p className="subline" style={{ margin: 0 }}>
              Booking with live prices is connected in the next step. <Link href="/marketplace">Back to the marketplace</Link>
            </p>
          </section>
        </div>
      </div>
    );
  }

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
                <div className="t">
                  {offer.label} · {offer.region}
                </div>
                <div className="s">
                  {offer.subtitle} · {offer.price_net_usdg_per_gpu_hour} USDG per GPU-hour · verifiers {offer.verifiers}
                </div>
              </div>
              <span className="pill">{offer.trust_class}</span>
            </div>

            <div className="two">
              <div>
                <div className="lab">
                  <span className="label">GPUs</span>
                  <span className="r">up to {maxGpus}</span>
                </div>
                <div className="field focus">
                  <b>{gpus}</b>
                  <span className="x">× {mem}</span>
                  <span className="stepbtns">
                    <span className="icon-btn" {...press(() => setGpus((g) => Math.max(1, g - 1)), 'Fewer GPUs')}>
                      –
                    </span>
                    <span className="icon-btn" {...press(() => setGpus((g) => Math.min(maxGpus, g + 1)), 'More GPUs')}>
                      +
                    </span>
                  </span>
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
                <input type="range" min={1} max={MAX_INTERVALS} step={1} value={intervals} aria-label="Duration in 15-minute intervals" aria-valuetext={duration(intervals)} onChange={(e) => setIntervals(Number(e.target.value))} />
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
                <span className="r">stops the job when reached</span>
              </div>
              <label className="field">
                <span>
                  <span className="muted" style={{ marginRight: 10 }}>
                    $
                  </span>
                  <input className="spend" inputMode="decimal" value={maxSpend} aria-label="Max spend in USDG" onChange={(e) => setMaxSpend(e.target.value.replace(/[^0-9.]/g, ''))} />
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

          <section className="card cost">
            <h2 className="h-card">Cost breakdown</h2>
            <div className="rows">
              <div className="row">
                <span>
                  Compute · {gpus} GPU × {hours.toFixed(2)} h × {offer.price_net_usdg_per_gpu_hour}
                </span>
                <span className="num">{money(compute)}</span>
              </div>
              <div className="row">
                <span>Attesta fee · {offer.attesta_fee_bps / 100}%</span>
                <span className="num">{money(fee)}</span>
              </div>
              <div className="row">
                <span>Per 15-min interval</span>
                <span className="num">{money(perInterval)}</span>
              </div>
              <div className="row" style={{ borderBottom: 0 }}>
                <span>Bull streams</span>
                <span className="num">{intervals + 1}</span>
              </div>
            </div>
            <div className="total">
              <span className="label">Total</span>
              <span>
                <b className="num">{money(total)}</b>
                <span className="unit">USDG</span>
              </span>
            </div>
            <div className="sunk wallet">
              <WalletIcon />
              <div>
                <div className="t">{SAMPLE_WALLET.short}</div>
                <div className="s">
                  {SAMPLE_WALLET.chain} · {SAMPLE_WALLET.balance} USDG
                </div>
              </div>
              <span className="pill">
                <span className="dot"></span>Connected
              </span>
            </div>
            {overCap || underMin ? (
              <>
                <span className="btn btn-primary btn-block fund disabled" aria-disabled="true">
                  Fund escrow · {money(total)} USDG
                </span>
                <p className="fineprint warn" role="alert">
                  {overCap ? 'This job is over the $1,000 cap. Use fewer GPUs or a shorter duration.' : 'This job is under the $10 minimum. Add GPUs or time.'}
                </p>
              </>
            ) : (
              <>
                <Link className="btn btn-primary btn-block fund" href="/jobs/sample">
                  Fund escrow · {money(total)} USDG
                </Link>
                <p className="fineprint">
                  Funds go into Bull streams, not to Attesta. Unused intervals{' '}
                  <br />
                  are refunded if you stop early. At most one interval is at risk.
                </p>
              </>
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
