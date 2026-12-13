'use client';

// The verifier window on the homepage. Live: API health from GET /v1/health. Fixed facts: the 2-of-3 panel
// rule of every Attesta job and the AttestaRegistry address on chain 4663. No sample verdicts.
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getHealth, useApi } from '@/lib/api';
import { MOCK } from '@/lib/config';
import { REGISTRY, explorerAddress, shortAddress } from '@/lib/protocol';
import { robinhood } from '@/lib/chain';

const DASH = '—';

const SEATS = [
  { seat: 'Seat 0', who: 'Attesta' },
  { seat: 'Seat 1', who: 'Independent' },
  { seat: 'Seat 2', who: 'Independent' },
];

const STEPS = ['Attest', 'Commit', 'Reveal', 'Verdict'];

export function HeroWindow() {
  const [host, setHost] = useState('');
  useEffect(() => setHost(window.location.host), []);
  const h = useApi(MOCK ? null : 'health', getHealth);
  const api = MOCK ? DASH : h.error ? 'Unreachable' : h.data ? 'Up' : DASH;

  return (
    <section className="window hero-window" aria-label="Attesta verifier">
      <div className="hw-bar">
        <span className="hw-dots" aria-hidden="true">
          <i></i>
          <i></i>
          <i></i>
        </span>
        <span className="hw-url">{host ? `${host}/verify` : ''}</span>
      </div>
      <div className="hw-body">
        <div className="hw-side">
          <span className="label">Verifier panel</span>
          <h2 className="hw-title">Seats</h2>
          <ul className="hw-list">
            {SEATS.map((s, i) => (
              <li key={s.seat} className={i === 0 ? 'on' : undefined}>
                <span className="hw-dot live" aria-hidden="true"></span>
                <span className="hw-sku">{s.seat}</span>
                <span className="hw-price">{s.who}</span>
              </li>
            ))}
          </ul>
        </div>
        <div className="hw-main">
          <div className="hw-main-head">
            <span className="label">Verdict</span>
            <span className="mono hw-meta">Chain {robinhood.id}</span>
          </div>
          <div className="hw-big">
            <b>2/3</b>
            <span>signed votes release each interval</span>
          </div>
          <ol className="hw-steps">
            {STEPS.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <div className="hw-chips">
            <Link className="pill pill-red hw-chip" href="/verify">
              <span className="hw-seats" aria-hidden="true">
                <i></i>
                <i></i>
                <i className="off"></i>
              </span>
              Hardware attestation
            </Link>
            <Link className="pill hw-chip" href="/trust">
              Signed receipt per job →
            </Link>
          </div>
          <div className="hw-terms">
            <div>
              <span>Registry</span>
              <a className="mono" href={explorerAddress(REGISTRY)} target="_blank" rel="noreferrer">
                {shortAddress(REGISTRY)}
              </a>
            </div>
            <div>
              <span>Seat cap</span>
              <b className="mono">8</b>
            </div>
            <div>
              <span>API</span>
              <b className="mono">{api}</b>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
