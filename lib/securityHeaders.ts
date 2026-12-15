// Security headers for every page (next.config.ts). The Content-Security-Policy lists each origin
// the browser talks to: the Attesta API, the Robinhood Chain RPC (wallet reads), the practice engine
// on /simulate, and WalletConnect for phone wallets.
//
// Scripts keep 'unsafe-inline': Next.js streams its page data in inline scripts and the theme is set by
// an inline script before paint, so a stricter rule would need a per-request nonce, which would turn
// every static page into a server-rendered one. Everything else is locked down: no plugins, no framing,
// no <base> or form posts to other sites, and connections only to the origins below.

/** WalletConnect / Reown (the QR modal): relay, verify iframe, wallet list, its font and images. */
const WALLETCONNECT = {
  connect: ['https://*.walletconnect.com', 'https://*.walletconnect.org', 'wss://relay.walletconnect.com', 'wss://relay.walletconnect.org', 'https://*.reown.com', 'https://*.web3modal.org', 'https://*.web3modal.com'],
  frame: ['https://verify.walletconnect.com', 'https://verify.walletconnect.org', 'https://secure.walletconnect.org', 'https://secure.walletconnect.com'],
  img: ['https://*.walletconnect.com', 'https://*.walletconnect.org', 'https://*.reown.com', 'https://*.web3modal.org', 'https://*.web3modal.com'],
  font: ['https://fonts.reown.com'],
};

/** The origin of an http(s) address, or null for anything else (empty, relative, another scheme). */
export function originOf(raw: string | undefined): string | null {
  if (!raw) return null;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.origin : null;
  } catch {
    return null;
  }
}

export interface CspInput {
  apiBase?: string | undefined;
  rpcUrls: readonly string[];
  simEngineBase?: string | undefined;
  dev?: boolean;
}

export function contentSecurityPolicy(i: CspInput): string {
  const uniq = (xs: (string | null)[]) => [...new Set(xs.filter((x): x is string => !!x))];
  const connect = uniq(["'self'", originOf(i.apiBase), ...i.rpcUrls.map(originOf), originOf(i.simEngineBase) ?? 'https://stuntmanhq.xyz', ...WALLETCONNECT.connect, ...(i.dev ? ['ws:', 'wss:'] : [])]);
  const directives: [string, string[]][] = [
    ['default-src', ["'self'"]],
    // 'unsafe-eval' only for the dev server's hot reload, never in a production build
    ['script-src', ["'self'", "'unsafe-inline'", ...(i.dev ? ["'unsafe-eval'"] : [])]],
    ['style-src', ["'self'", "'unsafe-inline'"]],
    ['img-src', ["'self'", 'data:', 'blob:', ...WALLETCONNECT.img]],
    ['font-src', ["'self'", 'data:', ...WALLETCONNECT.font]],
    ['connect-src', connect],
    ['frame-src', WALLETCONNECT.frame],
    ['worker-src', ["'self'", 'blob:']],
    ['manifest-src', ["'self'"]],
    ['object-src', ["'none'"]],
    ['base-uri', ["'self'"]],
    ['form-action', ["'self'"]],
    ['frame-ancestors', ["'none'"]],
  ];
  return [...directives.map(([k, v]) => `${k} ${v.join(' ')}`), ...(i.dev ? [] : ['upgrade-insecure-requests'])].join('; ');
}

export function securityHeaders(i: CspInput): { key: string; value: string }[] {
  return [
    { key: 'Content-Security-Policy', value: contentSecurityPolicy(i) },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
  ];
}
