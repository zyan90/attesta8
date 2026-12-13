'use client';

// The product window on the homepage. Every figure is live: GPUs from GET /v1/skus, lowest prices from
// GET /v1/offers, interval, fee, cap and minimum from GET /v1/config. Anything not loaded shows "—".
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { getOffers, type ApiOffer } from '@/lib/api';
import { usePublicConfig } from '@/lib/publicConfig';
import { skuLabel, useSkus } from '@/lib/skus';

const DASH = '—';

type Row = { offers: number; from: number | null } | 'error';

export function HeroWindow() {
  const { skus, loaded } = useSkus();
  const { config } = usePublicConfig();
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [host, setHost] = useState('');
  useEffect(() => setHost(window.location.host), []);

  useEffect(() => {
    if (!loaded) return;
    let live = true;
    for (const s of skus) {
      getOffers({ sku: s.id, limit: 100 })
        .then((list: ApiOffer[]) => {
          const prices = list.map((o) => Number(o.price_usdg_per_gpu_hour)).filter((n) => Number.isFinite(n) && n > 0);
          if (live) setRows((r) => ({ ...r, [s.id]: { offers: list.length, from: prices.length ? Math.min(...prices) : null } }));
        })
        .catch(() => live && setRows((r) => ({ ...r, [s.id]: 'error' })));
    }
    return () => {
      live = false;
    };
  }, [skus, loaded]);

  const fee = config?.tiers?.find((t) => t.id === 'aggregated')?.fee_bps;
  const caps = config?.caps;
  const minutes = caps?.interval_seconds ? caps.interval_seconds / 60 : null;

  return (
    <section className="window hero-window" aria-label="GPUs on Attesta">
      <div className="hw-bar">
        <span className="hw-dots" aria-hidden="true">
          <i></i>
          <i></i>
          <i></i>
        </span>
        <span className="hw-url">{host ? `${host}/marketplace` : ''}</span>
      </div>
      <div className="hw-body">
        <div className="hw-side">
          <span className="label">Marketplace</span>
          <h2 className="hw-title">Live GPUs</h2>
          <ul className="hw-list">
            {skus.map((s, i) => {
              const r = rows[s.id];
              const ok = r && r !== 'error' ? r : null;
              return (
                <li key={s.id} className={i === 0 ? 'on' : undefined}>
                  <span className={`hw-dot${ok && ok.offers > 0 ? ' live' : ''}`} aria-hidden="true"></span>
                  <span className="hw-sku">{skuLabel(s.id)}</span>
                  <span className="mono hw-price">{ok?.from != null ? `$${ok.from.toFixed(2)}/hr` : DASH}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="hw-main">
          <div className="hw-main-head">
            <span className="label">Per rental</span>
            <span className="mono hw-meta">{minutes ? `${minutes}-min · USDG` : DASH}</span>
          </div>
          <div className="hw-big">
            <b>{minutes ?? DASH}</b>
            <span>minute intervals, streamed in USDG</span>
          </div>
          <div className="hw-track" aria-hidden="true">
            {Array.from({ length: 8 }, (_, i) => (
              <i key={i}></i>
            ))}
          </div>
          <div className="hw-chips">
            <Link className="pill pill-red hw-chip" href="/trust">
              <span className="hw-seats" aria-hidden="true">
                <i></i>
                <i></i>
                <i className="off"></i>
              </span>
              2-of-3 verifier panel
            </Link>
            <Link className="pill hw-chip" href="/trust">
              Receipt per job →
            </Link>
          </div>
          <div className="hw-terms">
            <div>
              <span>Fee</span>
              <b className="mono">{fee != null ? `${fee / 100}%` : DASH}</b>
            </div>
            <div>
              <span>Job cap</span>
              <b className="mono">{caps ? `${Number(caps.max_job_usdg).toLocaleString('en-US')} USDG` : DASH}</b>
            </div>
            <div>
              <span>Min job</span>
              <b className="mono">{caps ? `${caps.min_job_usdg} USDG` : DASH}</b>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
