// Short lowercase messages for what goes wrong in a practice run. The patterns are the texts Stuntman's
// engine and its practice Attesta API return (stuntman 0.3.4: dist/engine.js, dist/attesta.js,
// dist/witness.js) and Attesta's own error codes.

export type SimErrorKind =
  | 'low_eth'
  | 'no_usdg'
  | 'duplicate_stream'
  | 'quote_expired'
  | 'unreachable'
  | 'rate_limited'
  | 'no_gpu'
  | 'other';

export const SIM_MESSAGES: Record<SimErrorKind, string> = {
  low_eth: 'low eth for bull fee',
  no_usdg: 'not enough usdg',
  duplicate_stream: 'duplicate stream',
  quote_expired: 'quote expired',
  unreachable: 'engine unreachable',
  rate_limited: 'rate limited',
  no_gpu: 'no gpu available right now',
  other: 'something went wrong',
};

/** An error from the practice engine or its Attesta API. status is the HTTP status (0 when none), code the API's or JSON-RPC's code. */
export class SimError extends Error {
  status: number;
  code: string;
  constructor(message: string, status = 0, code = '') {
    super(message);
    this.name = 'SimError';
    this.status = status;
    this.code = code;
  }
}

/** What kind of failure this is. Unknown failures are 'other'. */
export function classify(e: unknown): SimErrorKind {
  const status = e instanceof SimError ? e.status : 0;
  const code = e instanceof SimError ? String(e.code) : '';
  const text = (e instanceof Error ? e.message : String(e ?? '')).toLowerCase();

  if (code === 'quote_expired' || /\bquote expired\b/.test(text)) return 'quote_expired';
  if (code === 'stream_reused' || code === 'already_funded' || /repeats take|same bull stream|stream id already used/.test(text)) return 'duplicate_stream';
  if (code === 'inventory_unavailable' || /no matching offer/.test(text)) return 'no_gpu';
  if (/insufficient funds for gas|out of practice eth/.test(text)) return 'low_eth';
  // The exact USDG revert text depends on the token contract: match the common balance errors.
  if (/transfer amount exceeds balance|erc20insufficientbalance|insufficient balance|exceeds balance/.test(text)) return 'no_usdg';
  if (status === 429 || code === 'rate_limited' || /rate limit|too many requests|busy with another take/.test(text)) return 'rate_limited';
  if (
    code === 'unreachable' ||
    code === '-32001' ||
    code === 'bull_unreachable' ||
    status === 502 ||
    status === 503 ||
    status === 504 ||
    /failed to fetch|network ?error|fetch failed|load failed|timed? ?out|aborted/.test(text)
  ) {
    return 'unreachable';
  }
  return 'other';
}

/** The short lowercase message to show for an error. */
export function simMessage(e: unknown): string {
  return SIM_MESSAGES[classify(e)];
}
