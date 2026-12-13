'use client';

// The product window on the homepage. Every figure is live: GPUs from GET /v1/skus, prices and counts from
// GET /v1/offers, fee, interval and cap from GET /v1/config. Anything not loaded (or unavailable) shows "—".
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
  const interval = config?.caps?.interval_seconds;
  const cap = config?.caps?.max_job_usdg;

  return (
    <section className="window hero-window" aria-label="GPUs on Attesta">
      <div className="hw-bar">
        <span className="hw-dots" aria-hidden="true">
          <i></i>
          <i></i>
          <i></i>
        </span>
        <span className="label">Marketplace</span>
        <span className="hw-net mono">Robinhood Chain</span>
      </div>
      <div className="hw-table" role="table" aria-label="GPUs">
        <div className="hw-row hw-head" role="row">
          <span role="columnheader">GPU</span>
          <span role="columnheader">VRAM</span>
          <span role="columnheader">Offers</span>
          <span role="columnheader">From</span>
        </div>
        {skus.map((s) => {
          const r = rows[s.id];
          const ok = r && r !== 'error' ? r : null;
          return (
            <div className="hw-row" role="row" key={s.id}>
              <span role="cell" className="hw-sku">
                {skuLabel(s.id)}
              </span>
              <span role="cell" className="mono">
                {s.vram_gb ? `${s.vram_gb} GB` : DASH}
              </span>
              <span role="cell" className="mono">
                {ok ? ok.offers : DASH}
              </span>
              <span role="cell" className="mono hw-price">
                {ok?.from != null ? (
                  <>
                    ${ok.from.toFixed(2)}
                    <small>/GPU-hr</small>
                  </>
                ) : (
                  DASH
                )}
              </span>
            </div>
          );
        })}
      </div>
      <div className="hw-foot">
        <div>
          <span className="label">Fee</span>
          <b className="mono">{fee != null ? `${fee / 100}%` : DASH}</b>
        </div>
        <div>
          <span className="label">Interval</span>
          <b className="mono">{interval ? `${interval / 60} min` : DASH}</b>
        </div>
        <div>
          <span className="label">Job cap</span>
          <b className="mono">{cap ? `${Number(cap).toLocaleString('en-US')} USDG` : DASH}</b>
        </div>
        <Link className="btn btn-primary btn-sm" href="/marketplace">
          Book
        </Link>
      </div>
    </section>
  );
}
