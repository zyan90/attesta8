'use client';

// Contract addresses and product limits from the API's public GET /v1/config, with the values built into
// this site (lib/chain.ts BUILD_CONTRACTS) as the fallback when the API cannot be reached.
//
// Safety: the wallet only ever signs for addresses both sources agree on. If the API reports different
// contracts than this build was made with, payments are refused until the site is rebuilt with the new
// values. A compromised or misconfigured API can therefore never redirect a payment on its own.
import { useEffect, useState } from 'react';
import { isAddress, isAddressEqual, type Address } from 'viem';
import { API_BASE, API_HAS_CONFIG, MOCK } from './config';
import { BUILD_CONTRACTS, CHAIN, type Contracts } from './chain';
import { sanitizeConfig, verifierDrift, type VerifierPins } from './configCheck';
import { VERIFIER_CONTRACTS } from './protocol';

/** GET /v1/config (zyan90/attesta src/api/publicConfig.ts). Only the fields this site reads. */
export interface PublicConfig {
  network: string;
  chain_id: number;
  testnet: boolean;
  usdg: { address: string; decimals: number };
  bull: { mode: string; stream: string; selectors: { approve: string; create_stream: string } };
  /** trust classes a buyer can book now, with Attesta's fee (absent when malformed: the site's fallback applies) */
  tiers?: { id: 'aggregated' | 'bonded_attested' | 'confidential'; fee_bps: number }[];
  /** job limits (absent when malformed: the site's build values apply) */
  caps?: { max_job_usdg: string; min_job_usdg: string; interval_seconds: number; max_gpus: number };
  /** the onchain verifier contracts; display only, compared with lib/protocol.ts */
  verifier?: { registry: string; fees: string; subsidy: string } | null;
  /** the verifier quorum: threshold of size signed votes */
  panel?: { size: number; threshold: number };
}

/** This build's verifier pins (lib/protocol.ts) and the 2-of-3 panel. */
const pin = (name: string) => VERIFIER_CONTRACTS.find((c) => c.name === name)!.address;
export const BUILD_VERIFIER: VerifierPins = { registry: pin('AttestaRegistry'), fees: pin('AttestaFees'), subsidy: pin('AttestaSubsidy'), panel: { size: 3, threshold: 2 } };

export interface ResolvedContracts {
  contracts: Contracts;
  source: 'api' | 'build';
  /** set when the API disagrees with this build: payments are refused */
  mismatch: string | null;
}

const SELECTOR = /^0x[0-9a-fA-F]{8}$/;

/** Compare the API's answer with the build-time pins. Pure, for tests. */
export function resolveContracts(cfg: PublicConfig | null, build: Contracts = BUILD_CONTRACTS, chainId: number = CHAIN.id): ResolvedContracts {
  if (!cfg) return { contracts: build, source: 'build', mismatch: null };
  const problems: string[] = [];
  if (cfg.chain_id !== chainId) problems.push(`the API runs on chain ${cfg.chain_id}, this site on ${chainId}`);
  if (!isAddress(cfg.usdg?.address ?? '') || !isAddress(cfg.bull?.stream ?? '')) problems.push('the API sent malformed contract addresses');
  else {
    if (!isAddressEqual(cfg.usdg.address as Address, build.usdg)) problems.push(`USDG ${cfg.usdg.address} differs from this build's ${build.usdg}`);
    if (!isAddressEqual(cfg.bull.stream as Address, build.bullStreams)) problems.push(`Timotheia Streams ${cfg.bull.stream} differs from this build's ${build.bullStreams}`);
  }
  const sel = cfg.bull?.selectors;
  if (!sel || !SELECTOR.test(sel.approve) || !SELECTOR.test(sel.create_stream)) problems.push('the API sent malformed selectors');
  else if (sel.approve.toLowerCase() !== build.approveSelector || sel.create_stream.toLowerCase() !== build.createStreamSelector) problems.push("the API's Timotheia selectors differ from this build's");
  if (problems.length) return { contracts: build, source: 'build', mismatch: `${problems.join('; ')}. Payments are paused until this site is rebuilt with the API's values.` };
  return {
    contracts: { usdg: cfg.usdg.address as Address, bullStreams: cfg.bull.stream as Address, approveSelector: sel.approve.toLowerCase(), createStreamSelector: sel.create_stream.toLowerCase() },
    source: 'api',
    mismatch: null,
  };
}

let cached: Promise<PublicConfig | null> | null = null;

/**
 * GET /v1/config once per page load (only with NEXT_PUBLIC_API_CONFIG=on); null when it is off, in mock mode, or
 * when the API cannot be reached within 8 s. Malformed display fields are dropped (the build values apply), and
 * any disagreement with this build's pins is logged once as a console warning; the page itself stays quiet.
 */
export function fetchPublicConfig(f: typeof fetch = fetch): Promise<PublicConfig | null> {
  if (MOCK || !API_BASE || !API_HAS_CONFIG) return Promise.resolve(null);
  cached ??= f(`${API_BASE}/v1/config`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(8000) })
    .then(async (r) => (r.ok ? (sanitizeConfig(await r.json()) as PublicConfig) : null))
    .catch(() => null)
    .then((cfg) => {
      const problems = [resolveContracts(cfg).mismatch, ...verifierDrift(cfg, BUILD_VERIFIER)].filter(Boolean);
      if (problems.length) console.warn(`[attesta] GET /v1/config disagrees with this build; using the build's values. ${problems.join(' ')}`);
      return cfg;
    });
  return cached;
}

/** For tests. */
export function resetPublicConfig() {
  cached = null;
}

/** The contracts to sign for right now. Throws, so nothing is sent, when the API disagrees with this build. */
export async function paymentContracts(): Promise<Contracts> {
  const r = resolveContracts(await fetchPublicConfig());
  if (r.mismatch) throw new Error(`${r.mismatch} Nothing was sent.`);
  return r.contracts;
}

/** Job limits for the first render and when the API's config is off or unavailable: production's values (GET /v1/config;
 * MIN_JOB_USDG is 2 on the live API, the code default in zyan90/attesta src/config.ts is 10). */
export const BUILD_CAPS: NonNullable<PublicConfig['caps']> = { interval_seconds: 900, min_job_usdg: '2', max_job_usdg: '1000', max_gpus: 8 };

/** React: the job minimum and cap in USDG, as the API enforces them (GET /v1/config), else the build values. */
export function useJobLimits(): { min: number; cap: number } {
  const { config } = usePublicConfig();
  const caps = config?.caps ?? BUILD_CAPS;
  return { min: Number(caps.min_job_usdg), cap: Number(caps.max_job_usdg) };
}

/** Attesta's take per trust class in basis points when the API's config is off or unavailable:
 *  zyan90/attesta's takeBps (src/domain/pricing.ts): 5% aggregated, 3% bonded direct. */
export const BUILD_TAKE_BPS = { aggregated: 500, bonded_attested: 300 } as const;

/** Tiers when the API cannot be reached: only the always-on aggregated tier (5%). */
export const FALLBACK_TIERS: NonNullable<PublicConfig['tiers']> = [{ id: 'aggregated', fee_bps: 500 }];

/** React: the public config (null until loaded or when unavailable), the resolved contracts and the open tiers. */
export function usePublicConfig() {
  const [cfg, setCfg] = useState<PublicConfig | null>(null);
  useEffect(() => {
    let live = true;
    void fetchPublicConfig().then((c) => live && setCfg(c));
    return () => {
      live = false;
    };
  }, []);
  const tiers: NonNullable<PublicConfig['tiers']> = cfg?.tiers?.length ? cfg.tiers : FALLBACK_TIERS;
  return { config: cfg, tiers, tierOpen: (id: string) => tiers.some((t) => t.id === id), ...resolveContracts(cfg) };
}
