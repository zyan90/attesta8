// The onchain Attesta verifier (zyan90/attesta-verifier) as this site shows it: the API's log-only record of a
// job (GET /v1/jobs/:id/verifier) turned into the words on the job page, and links to the verifier site.
// Pure, so it is tested without a browser (lib/verifier.test.ts).

/** GET /v1/jobs/:id/verifier (zyan90/attesta src/verifierLink/link.ts linkView). */
export interface ApiVerifierLink {
  status: 'not_linked' | 'registered' | 'closed' | 'judged' | 'skipped' | 'error';
  chain_id?: number;
  job_key?: string;
  reason?: string;
  verdict?: 'match' | 'insufficient_evidence' | 'mismatch' | string;
  verdict_at?: string;
  mode?: 'log_only';
  /** ISO time: reports must be signed before it */
  commit_deadline?: string;
  /** whether each side's usage report has been committed or revealed */
  reports?: { provider: string; buyer: string };
  buyer_report?: { state: 'none' | 'committed' | 'revealed'; observed?: boolean; report?: Record<string, unknown>; typed_data?: any };
}

/** Whether the buyer can sign its usage report now, and until when. */
export function buyerSignable(v: ApiVerifierLink | null | undefined): { can: boolean; deadline?: string; state: string } {
  const b = v?.buyer_report;
  if (!v || !b) return { can: false, state: 'none' };
  return { can: v.status === 'closed' && b.state === 'none' && Boolean(b.typed_data), ...(v.commit_deadline ? { deadline: v.commit_deadline } : {}), state: b.state };
}

export interface VerifierLine {
  /** false: show nothing (the link is off, or this API has no verifier link yet) */
  show: boolean;
  status: string;
  detail: string;
  tone: 'ok' | 'warn' | 'bad' | 'muted';
}

const VERDICT_WORDS: Record<string, { status: string; tone: VerifierLine['tone'] }> = {
  match: { status: 'Match', tone: 'ok' },
  insufficient_evidence: { status: 'Not enough evidence', tone: 'warn' },
  mismatch: { status: 'Mismatch', tone: 'bad' },
};

export function verifierLine(v: ApiVerifierLink | null | undefined): VerifierLine {
  if (!v || v.status === 'not_linked') return { show: false, status: '', detail: '', tone: 'muted' };
  switch (v.status) {
    case 'registered':
      return { show: true, status: 'Registered', detail: 'This rental is recorded on the onchain verifier. It is checked after it ends.', tone: 'muted' };
    case 'closed':
      return { show: true, status: 'Waiting for the verdict', detail: "The rental ended. The verifier compares your usage report with the provider's.", tone: 'muted' };
    case 'judged': {
      const w = VERDICT_WORDS[v.verdict ?? ''] ?? { status: v.verdict ?? 'Judged', tone: 'muted' as const };
      return { show: true, status: w.status, detail: 'Anyone can recompute this verdict from the chain.', tone: w.tone };
    }
    case 'skipped':
      return { show: true, status: 'Not recorded', detail: v.reason ? `Not sent to the verifier: ${v.reason}.` : 'Not sent to the verifier.', tone: 'muted' };
    case 'error':
      return { show: true, status: 'Not recorded yet', detail: 'The verifier could not be reached. Your rental is not affected.', tone: 'warn' };
    default:
      return { show: false, status: '', detail: '', tone: 'muted' };
  }
}

/** The verifier site's page for one job key; null without a site address or a well-formed key. */
export function verdictUrl(site: string, jobKey: string | undefined): string | null {
  if (!site || !jobKey || !/^0x[0-9a-fA-F]{64}$/.test(jobKey)) return null;
  return `${site.replace(/\/+$/, '')}/verdict/?job=${jobKey}`;
}

/** Only http(s) addresses become links (a build setting is still checked before it is put in an href). */
export function safeSiteUrl(raw: string | undefined): string {
  const v = (raw ?? '').trim().replace(/\/+$/, '');
  return /^https?:\/\/[A-Za-z0-9.-]+(:\d{1,5})?(\/\S*)?$/.test(v) ? v : '';
}
