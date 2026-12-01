'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Mark, ShieldIcon } from '@/components/icons';
import { SampleNote, Soon } from '@/components/Chrome';
import { MOCK } from '@/lib/config';
import { SAMPLE_JOB } from '@/lib/sample';

export function Job({ id }: { id: string }) {
  const [toast, setToast] = useState(true);
  const j = SAMPLE_JOB;

  if (!MOCK) {
    return (
      <div className="pg-job">
        <div className="glow-soft" aria-hidden="true"></div>
        <div className="wrap">
          <div className="job-top">
            <h1 className="h-page">Job {id.length > 16 ? `${id.slice(0, 10)}…${id.slice(-4)}` : id}</h1>
          </div>
          <section className="card stream" style={{ marginTop: 24 }}>
            <p className="subline" style={{ margin: 0 }}>
              Connect the wallet that booked this job to see it. Jobs are private to their buyer. <Link href="/marketplace">Back to the marketplace</Link>
            </p>
          </section>
          <section className="card stream" style={{ marginTop: 24 }}>
            <span className="label">Not in the API yet</span>
            <ul className="soon-list">
              <li>
                GPU util, GPU-hours and VRAM per GPU <Soon />
              </li>
              <li>
                Metered usage per minute <Soon />
              </li>
              <li>
                Verifier seats and the attestation log <Soon />
              </li>
            </ul>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="pg-job">
      <div className="glow-soft" aria-hidden="true"></div>
      <div className="wrap">
        <div className="job-top">
          <h1 className="h-page">Job {j.id}</h1>
          <span className="pill pill-red pill-live">Live</span>
          <span className="meta">
            {j.title} · started {j.started}
          </span>
          <div className="acts">
            <button type="button" className="btn">
              Extend
            </button>
            <button type="button" className="btn">
              Stop and refund rest
            </button>
          </div>
        </div>

        <div className="grid">
          <div className="left">
            <section className="card stream">
              <div className="stream-head">
                <div>
                  <div className="label">Stream progress</div>
                  <div className="big num">
                    {j.streamed}
                    <small>of {j.planned} USDG streamed</small>
                  </div>
                </div>
                <span className="pill" style={{ marginBottom: 4 }}>
                  Next settle in {j.nextSettle}
                </span>
              </div>
              <div className="ibar">
                {Array.from({ length: j.intervals }, (_, i) => (
                  <i key={i} className={i + 1 < j.interval ? 'done' : i + 1 === j.interval ? 'now' : undefined}></i>
                ))}
              </div>
              <div className="ilabels">
                {Array.from({ length: j.intervals }, (_, i) => (
                  <span key={i} className={i + 1 === j.interval ? 'now' : undefined}>
                    {i + 1 === j.interval ? `${i + 1} · now` : i + 1}
                  </span>
                ))}
              </div>
              <div className="metrics">
                <div className="tile">
                  <div className="label">GPU util</div>
                  <div className="v">
                    {j.gpuUtil}
                    <small>%</small>
                  </div>
                  <svg width="120" height="20" viewBox="0 0 120 20" fill="none" stroke="#F4EEE3" strokeOpacity=".8" strokeWidth="1" aria-hidden="true">
                    <path d="M0 16l8-4 8 2 10-5 8 3 10-5 8 2 10-3 8 3 10-4 10 2 10-3 10 3" />
                  </svg>
                </div>
                <div className="tile">
                  <div className="label">GPU-hours</div>
                  <div className="v">
                    {j.gpuHours}
                    <small>/ {j.gpuHoursPlanned}</small>
                  </div>
                  <svg width="120" height="20" viewBox="0 0 120 20" fill="none" stroke="#F4EEE3" strokeOpacity=".8" strokeWidth="1" aria-hidden="true">
                    <path d="M0 18L120 3" />
                  </svg>
                </div>
                <div className="tile">
                  <div className="label">VRAM / GPU</div>
                  <div className="v">
                    {j.vram}
                    <small>/ 80 GB</small>
                  </div>
                  <svg width="120" height="20" viewBox="0 0 120 20" fill="none" stroke="#F4EEE3" strokeOpacity=".8" strokeWidth="1" aria-hidden="true">
                    <path d="M0 16c6-4 12-6 22-6s30 1 50 0 30 0 48 0" />
                  </svg>
                </div>
                <div className="tile">
                  <div className="label">Exposure</div>
                  <div className="v">
                    {j.exposure}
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
                  <span className="toggle on" role="img" aria-label="Running"></span>
                  <div>
                    <div className="t">Running</div>
                    <p>Pauses on its own within 15 s if a check fails or the panel drops below 2 of 3.</p>
                  </div>
                </div>
              </section>
              <section className="card settled">
                <div className="label">Settled to provider</div>
                <div className="v num">
                  {j.settled}
                  <small>USDG · {j.settledIntervals} intervals</small>
                </div>
                <p>Attesta fee {j.fee} · paid by Bull stream, never held</p>
              </section>
            </div>

            <section className="card usage">
              <div className="usage-head">
                <span className="label">Metered usage · GPU util per minute · interval 3 in red</span>
                <span>from provider meter, checked by panel</span>
              </div>
              <div className="bars" aria-hidden="true">
                {j.usage.map((h, i) => (
                  <i key={i} className={i >= j.usageRedFrom ? 'r' : undefined} style={{ height: `${h}%` }}></i>
                ))}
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
            <div className="seats">
              {j.seats.map((s) => (
                <div className="seat" key={s.name}>
                  <span className="ico">{s.attesta ? <Mark /> : <ShieldIcon />}</span>
                  <div>
                    <div className="t">{s.name}</div>
                    <div className="s">{s.addr}</div>
                  </div>
                  <span className="st">
                    {s.state} <span className={s.state === 'Attested' ? 'check-cream' : 'ring-dashed'}></span>
                  </span>
                </div>
              ))}
            </div>
            <div className="thresh">
              <span>Threshold met for interval 3</span>
              <span>2 of 3</span>
            </div>
            <div className="label" style={{ marginTop: 30 }}>
              Attestation log
            </div>
            <div className="log">
              {j.log.map((l) => (
                <div key={l.t}>
                  <span className="ts">{l.t}</span>
                  <span>{l.int}</span>
                  <span>{l.what}</span>
                  <span className="tx">{l.tx}</span>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </div>

      {toast && (
        <div className="toast toast-pos" role="status">
          <span className="check-red"></span>
          <div>
            <div className="t">{j.toast.title}</div>
            <div className="s">{j.toast.body}</div>
          </div>
          <button type="button" className="x" aria-label="Dismiss" onClick={() => setToast(false)}>
            ×
          </button>
        </div>
      )}
      <SampleNote side="left" extra="times in UTC" />
    </div>
  );
}
