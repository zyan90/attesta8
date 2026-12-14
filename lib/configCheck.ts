// Checks on GET /v1/config that do not touch payments (those stay in resolveContracts, lib/publicConfig.ts).
// Pure and import-free, for tests: the display fields are kept only when well formed, and the verifier
// contracts and panel the API reports are compared with this build's pins.

const TIERS = ['aggregated', 'bonded_attested', 'confidential'] as const;
const DECIMAL = /^\d+(\.\d+)?$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Returns the body with `tiers`, `caps`, `verifier` and `panel` dropped when malformed, so the site falls back to
 * its own values for them. Everything else, the payment fields included, is passed on untouched.
 */
export function sanitizeConfig(body: unknown): unknown {
  if (!isObj(body)) return body;
  const out: Obj = { ...body };
  const tiers = body.tiers;
  if (!Array.isArray(tiers) || !tiers.every((t) => isObj(t) && TIERS.includes(t.id as never) && Number.isInteger(t.fee_bps) && (t.fee_bps as number) >= 0 && (t.fee_bps as number) <= 10_000)) delete out.tiers;
  const c = body.caps;
  if (!isObj(c) || !DECIMAL.test(String(c.max_job_usdg)) || !DECIMAL.test(String(c.min_job_usdg)) || !Number.isInteger(c.interval_seconds) || (c.interval_seconds as number) < 30 || !Number.isInteger(c.max_gpus) || Number(c.min_job_usdg) > Number(c.max_job_usdg)) delete out.caps;
  const v = body.verifier;
  if (v !== null && !(isObj(v) && ['registry', 'fees', 'subsidy'].every((k) => ADDRESS.test(String(v[k]))))) delete out.verifier;
  const p = body.panel;
  if (!(isObj(p) && Number.isInteger(p.size) && Number.isInteger(p.threshold) && (p.threshold as number) >= 1 && (p.threshold as number) <= (p.size as number))) delete out.panel;
  return out;
}

export interface VerifierPins {
  registry: string;
  fees: string;
  subsidy: string;
  panel: { size: number; threshold: number };
}

/** Differences between the API's verifier contracts and panel and this build's pins; empty when they agree or the API sends none. */
export function verifierDrift(cfg: { verifier?: { registry: string; fees: string; subsidy: string } | null; panel?: { size: number; threshold: number } } | null, pins: VerifierPins): string[] {
  if (!cfg) return [];
  const out: string[] = [];
  if (cfg.verifier) {
    for (const k of ['registry', 'fees', 'subsidy'] as const) {
      if (cfg.verifier[k].toLowerCase() !== pins[k].toLowerCase()) out.push(`verifier ${k} ${cfg.verifier[k]} differs from this build's ${pins[k]}`);
    }
  }
  if (cfg.panel && (cfg.panel.size !== pins.panel.size || cfg.panel.threshold !== pins.panel.threshold)) {
    out.push(`verifier panel ${cfg.panel.threshold} of ${cfg.panel.size} differs from this build's ${pins.panel.threshold} of ${pins.panel.size}`);
  }
  return out;
}
