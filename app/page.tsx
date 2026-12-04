import Link from 'next/link';
import { ChipIcon } from '@/components/icons';
import { BlockField } from '@/components/BlockField';
import { SampleNote } from '@/components/Chrome';
import { MOCK } from '@/lib/config';
import { SAMPLE_JOB } from '@/lib/sample';
import { SkuNames } from '@/lib/skus';

export default function Landing() {
  const j = SAMPLE_JOB;
  return (
    <div className="pg-landing">
      <BlockField />
      <main className="hero">
        <span className="pill pill-eyebrow">
          <SkuNames sep=" · " /> on Robinhood Chain
        </span>
        <h1 className="h-display">
          Verified GPU compute
          <br />
          for agents.
        </h1>
        <p className="subline">
          Rent by the 15-minute interval and pay in USDG through Bull streams.{' '}
          <br />A 2-of-3 verifier panel checks every interval. Attesta never holds your funds.
        </p>
        <div className="cta">
          <Link className="btn btn-primary" href="/marketplace">
            Browse GPUs
          </Link>
          <Link className="btn" href="/docs">
            Read the docs
          </Link>
        </div>
      </main>

      {MOCK && (
        <section className="card job-card" aria-label="Sample live job">
          <div className="job-head">
            <ChipIcon />
            <div>
              <div className="t">H100 × 4 · 80 GB</div>
              <div className="s">job {j.id} · aggregated</div>
            </div>
            <span className="pill pill-live">Live</span>
          </div>
          <div className="job-tiles">
            <div className="tile">
              <div className="label">Verified</div>
              <div className="v">
                2<small>of 3 seats</small>
              </div>
              <div className="seat-bars">
                <i></i>
                <i></i>
                <i className="off"></i>
              </div>
            </div>
            <div className="tile">
              <div className="label">Streamed</div>
              <div className="v">
                {j.streamed}
                <small>USDG</small>
              </div>
            </div>
            <div className="tile">
              <div className="label">Next settle</div>
              <div className="v num">{j.nextSettle}</div>
            </div>
          </div>
          <div className="progress">
            <span></span>
          </div>
          <div className="job-foot">
            <span>
              Interval {j.interval} of {j.intervals}
            </span>
            <span>{j.planned} USDG planned · cap 1,000</span>
          </div>
        </section>
      )}

      <div className="corner-note left">REST /v1 · MCP · TypeScript · Python</div>
      <SampleNote />
    </div>
  );
}
