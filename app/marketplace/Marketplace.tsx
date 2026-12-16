'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ChipIcon } from '@/components/icons';
import { PricePill } from '@/components/PricePill';
import { CantReach, Loading, SampleNote } from '@/components/Chrome';
import { getOffers, offersPath, shortId, useApi, type ApiOffer, type ApiTrustClass, type OfferQuery } from '@/lib/api';
import { MOCK } from '@/lib/config';
import { BUILD_CAPS, usePublicConfig } from '@/lib/publicConfig';
import { TakeRate } from '@/components/TakeRate';
import { SAMPLE_OFFERS, type Sku, type Offer } from '@/lib/sample';
import { skuLabel, skuVram, useSkuCounts, useSkus } from '@/lib/skus';
import { press } from '@/lib/ui';

// Price slider: 1.50 to 4.00. The design puts the default 2.60 at 62% of the track, so the
// track is linear on each side of that point.
const P_MIN = 1.5;
const P_MID = 2.6;
const P_MAX = 4;
const MID_AT = 62;
const toPrice = (p: number) => (p <= MID_AT ? P_MIN + (p / MID_AT) * (P_MID - P_MIN) : P_MID + ((p - MID_AT) / (100 - MID_AT)) * (P_MAX - P_MID));

// Defaults (also what Reset restores): any GPU count (0), max price at the top of the slider (4.00), any region.
const DEFAULTS = { sku: 'H100' as Sku, aggregated: true, bonded: true, pricePos: 100, gpus: 0, region: '', sort: 'asc' };

export function Marketplace() {
  const [f, setF] = useState(DEFAULTS);
  const set = (patch: Partial<typeof DEFAULTS>) => setF((x) => ({ ...x, ...patch }));
  const maxPrice = toPrice(f.pricePos);
  // GPUs on sale from GET /v1/skus (H100 and H200 when the API can't be reached or in sample mode)
  const { skus } = useSkus();
  const skuInfo = skus.find((s) => s.id === f.sku);
  // 0 = any GPU count (one request: the API leaves gpus out), then the exact counts the SKU allows
  const gpuChoices = [0, 1, 2, 4, 8].filter((g) => g <= (skuInfo?.gpus_max ?? 8));
  // SKUs with no offers right now are disabled; while the counts are unknown, or nothing is on offer, all stay open
  const liveCounts = useSkuCounts();
  const counts = MOCK ? countBySku(SAMPLE_OFFERS) : liveCounts;
  const anyOffers = !!counts && skus.some((s) => (counts[s.id] ?? 0) > 0);
  const skuOpen = (id: string) => !anyOffers || (counts![id] ?? 0) > 0;
  useEffect(() => {
    if (skus.some((s) => s.id === f.sku) && skuOpen(f.sku)) return;
    const next = skus.find((s) => skuOpen(s.id)) ?? skus[0];
    if (next && next.id !== f.sku) setF((x) => ({ ...x, sku: next.id as Sku }));
  }, [skus, f.sku, counts]);

  // Only the tiers the API has open (GET /v1/config) are shown; for the launch that is aggregated alone.
  const { tierOpen, config } = usePublicConfig();
  // the API's caps, else zyan90/attesta's defaults (src/config.ts), the same figures Book and Trust state
  const caps = config?.caps ?? BUILD_CAPS;
  const bondedOpen = tierOpen('bonded_attested');
  const confidentialOpen = tierOpen('confidential');
  const bondedOn = f.bonded && bondedOpen;
  // Live: the API filters by sku, exact GPU count, region, one trust class and max price (incl. fee).
  const trust: ApiTrustClass | '' = f.aggregated && !bondedOn ? 'aggregated' : bondedOn && !f.aggregated ? 'bonded_attested' : '';
  const q: OfferQuery = { sku: f.sku, gpus: f.gpus || undefined, trust_class: trust || undefined, region: f.region || undefined, max_usd_per_hour: maxPrice.toFixed(2), limit: 50 };
  const live = useApi(MOCK || (!f.aggregated && !bondedOn) ? null : offersPath(q), () => getOffers(q), 250);
  const [seenRegions, setSeenRegions] = useState<string[]>([]);
  const liveRows: Offer[] = (live.data ?? []).filter((o) => tierOpen(o.trust_class)).map(fromApi);
  useEffect(() => {
    if (live.data?.length) setSeenRegions((r) => Array.from(new Set([...r, ...live.data!.map((o) => o.region)])).sort());
  }, [live.data]);

  const all: Offer[] = MOCK ? SAMPLE_OFFERS.filter((o) => tierOpen(o.trust_class)) : liveRows;
  const sampleRegions = useMemo(() => Array.from(new Set(SAMPLE_OFFERS.map((o) => o.region))).sort(), []);
  const regions = MOCK ? sampleRegions : seenRegions;
  const shown = all
    .filter((o) => o.sku === f.sku)
    .filter((o) => !f.gpus || o.gpus === f.gpus)
    .filter((o) => (o.trust_class === 'aggregated' && f.aggregated) || (o.trust_class === 'bonded_attested' && bondedOn))
    .filter((o) => !MOCK || Number(o.price_net_usdg_per_gpu_hour) <= maxPrice + 1e-9)
    .filter((o) => !f.region || o.region === f.region)
    .sort((a, b) => (f.sort === 'asc' ? 1 : -1) * (Number(a.price_net_usdg_per_gpu_hour) - Number(b.price_net_usdg_per_gpu_hour)));
  const firstOpen = shown.findIndex((o) => o.available);

  const failed = !MOCK && live.error;
  const loading = !MOCK && live.loading && !live.data;

  return (
    <div className="pg-market">
      <div className="layout">
        <aside>
          <section className="card filters" aria-label="Filters">
            <div className="filters-head">
              <h2>Filters</h2>
              <a href="#" onClick={(e) => (e.preventDefault(), setF(DEFAULTS))}>
                Reset
              </a>
            </div>
            <div className="group">
              <span className="label">GPU</span>
              <div className="seg">
                {skus.map((s) =>
                  skuOpen(s.id) ? (
                    <span key={s.id} className={f.sku === s.id ? 'on' : undefined} {...press(() => set({ sku: s.id as Sku, gpus: Math.min(f.gpus, s.gpus_max) }))}>
                      {skuLabel(s.id)} · {skuVram(s.id, skus)}
                    </span>
                  ) : (
                    <span key={s.id} className="off" role="button" aria-disabled="true" aria-label={`${skuLabel(s.id)}: no offers right now`} title="No offers right now">
                      {skuLabel(s.id)} · {skuVram(s.id, skus)}
                    </span>
                  ),
                )}
              </div>
            </div>
            <div className="group">
              <span className="label">Trust class</span>
              <div className="trust-row">
                <div>
                  <div className="t">aggregated</div>
                  <div className="d">Pooled supply, <TakeRate tier="aggregated" /> take</div>
                </div>
                <span className={`toggle${f.aggregated ? ' on' : ''}`} role="switch" aria-checked={f.aggregated} aria-label="aggregated" tabIndex={0} onClick={() => set({ aggregated: !f.aggregated })} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), set({ aggregated: !f.aggregated }))}></span>
              </div>
              {bondedOpen && (
              <div className="trust-row">
                <div>
                  <div className="t">bonded_attested</div>
                  <div className="d">Bonded direct provider, <TakeRate tier="bonded_attested" /> take</div>
                </div>
                <span className={`toggle${f.bonded ? ' on' : ''}`} role="switch" aria-checked={f.bonded} aria-label="bonded_attested" tabIndex={0} onClick={() => set({ bonded: !f.bonded })} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), set({ bonded: !f.bonded }))}></span>
              </div>
              )}
              {confidentialOpen && (
              <div className="trust-row">
                <div>
                  <div className="t">confidential</div>
                  <div className="d">Confidential computing</div>
                </div>
              </div>
              )}
            </div>
            <div className="group">
              <span className="label">Max price · USDG / GPU-hr</span>
              <div className="slider range-wrap">
                <span className="fill" style={{ width: `${f.pricePos}%` }}></span>
                <span className="knob" style={{ left: `${f.pricePos}%` }}></span>
                <input type="range" min={0} max={100} step={1} value={f.pricePos} aria-label="Max price in USDG per GPU-hour" aria-valuetext={`${maxPrice.toFixed(2)} USDG`} onChange={(e) => set({ pricePos: Number(e.target.value) })} />
              </div>
              <div className="ticks">
                {Array.from({ length: 8 }, (_, i) => (
                  <i key={i}></i>
                ))}
              </div>
              <div className="price-scale">
                <span>1.50</span>
                <span>≤ {maxPrice.toFixed(2)}</span>
                <span>4.00</span>
              </div>
            </div>
            <div className="group">
              <span className="label">GPUs per job</span>
              <div className="gpus">
                {gpuChoices.map((g) => (
                  <span key={g} className={f.gpus === g ? 'on' : undefined} {...press(() => set({ gpus: g }), g ? `${g} GPUs` : 'Any GPU count')}>
                    {g || 'Any'}
                  </span>
                ))}
              </div>
            </div>
            <div className="group">
              <span className="label">Region</span>
              <label className="select select-native">
                <span>{f.region || 'Any region'}</span>
                <span className="chev"></span>
                <select value={f.region} onChange={(e) => set({ region: e.target.value })} aria-label="Region">
                  <option value="">Any region</option>
                  {regions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>
        </aside>

        <main>
          <div className="main-head">
            <div>
              <h1 className="h-page">Marketplace</h1>
            </div>
            <label className="select sort select-native">
              <span className="k">Sort</span>
              <span className="v">{f.sort === 'asc' ? 'Lowest price' : 'Highest price'}</span>
              <span className="chev"></span>
              <select value={f.sort} onChange={(e) => set({ sort: e.target.value })} aria-label="Sort">
                <option value="asc">Lowest price</option>
                <option value="desc">Highest price</option>
              </select>
            </label>
          </div>
          <div className="cols label">
            <span>Offer</span>
            <span>Price</span>
            <span>Region</span>
            <span>Trust class</span>
            <span>Verifiers</span>
            <span></span>
          </div>
          <div className="offers">
            {shown.map((o, i) => {
              const hot = i === firstOpen;
              return (
                <div key={o.id} className={`raised offer${hot ? ' hot' : ''}${o.available ? '' : ' off'}`}>
                  <div className="who">
                    <ChipIcon />
                    <div>
                      <div className="t">
                        {o.label} × {o.gpus}
                      </div>
                      <span className="s">{o.subtitle}</span>
                    </div>
                  </div>
                  <div className="price">
                    {o.price_net_usdg_per_gpu_hour}
                    <span className="unit">{i === 0 ? 'USDG / hr' : 'USDG'}</span>
                  </div>
                  <div className="region">
                    {o.region}
                    <small>{o.city}</small>
                  </div>
                  <div>
                    <span className={`pill${o.trust_class === 'aggregated' ? '' : ' pill-red'}`}>{o.trust_class}</span>
                    <PricePill check={o.price_check} />
                  </div>
                  <div className="ver">
                    <span className={`dot${o.verifiersOk && o.available ? '' : ' dim'}`}></span>
                    {o.verifiers}
                  </div>
                  {o.available ? (
                    <Link className={`btn${hot ? ' btn-primary' : ''}`} href={bookHref(o)}>
                      Book
                    </Link>
                  ) : (
                    <span className="btn disabled" aria-disabled="true">
                      Book
                    </span>
                  )}
                </div>
              );
            })}
            {failed && <CantReach onRetry={live.reload} detail={live.error!.kind === 'http' ? live.error!.message : undefined} />}
            {loading && <Loading text="Loading offers" />}
            {!failed && !loading && shown.length === 0 && (
              <div className="raised offer empty">
                <span>{!f.aggregated && !bondedOn ? 'Turn on a trust class.' : `No ${skuLabel(f.sku)} × ${f.gpus} offers.`}</span>
              </div>
            )}
          </div>
          <div className="sunk rules">
            <span>
              Interval <b className="num">{caps ? `${caps.interval_seconds / 60} min` : '—'}</b>
            </span>
            <span>
              Min job <b className="num">{caps ? `${caps.min_job_usdg} USDG` : '—'}</b>
            </span>
            <span>
              Cap <b className="num">{caps ? `${Number(caps.max_job_usdg).toLocaleString('en-US')} USDG` : '—'}</b>
            </span>
            <span className="count">
              {MOCK ? `Showing ${shown.length} of ${all.length} offers` : failed || loading ? '' : `Showing ${shown.length} offer${shown.length === 1 ? '' : 's'}`}
            </span>
          </div>
        </main>
      </div>
      <SampleNote />
    </div>
  );
}

// GET /v1/offers row -> table row. The API has no city; every live job runs on the 2-of-3 verifier panel
// (zyan90/attesta src/engine/market.ts), so the Verifiers column shows that quorum.
function fromApi(o: ApiOffer): Offer {
  return {
    id: o.id,
    sku: o.sku,
    gpus: o.gpus,
    trust_class: o.trust_class,
    region: o.region,
    price_net_usdg_per_gpu_hour: o.price_net_usdg_per_gpu_hour,
    attesta_fee_bps: o.attesta_fee_bps,
    label: skuLabel(o.sku),
    subtitle: o.source === 'direct' ? `provider ${shortId(o.provider_id)}` : 'aggregated pool',
    city: "",
    verifiers: '2 of 3',
    verifiersOk: true,
    available: true,
    price_check: o.price_check ?? null,
  };
}

function bookHref(o: Offer) {
  const p = new URLSearchParams({ offer: o.id, sku: o.sku, gpus: String(o.gpus), trust: o.trust_class, region: o.region });
  return `/book?${p.toString()}`;
}

/** Offers per SKU in a list (sample mode). */
function countBySku(offers: { sku: string }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of offers) out[o.sku] = (out[o.sku] ?? 0) + 1;
  return out;
}
