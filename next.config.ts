import type { NextConfig } from 'next';
import { chainNameFromEnv } from './lib/chainEnv';
import { robinhood, robinhoodTestnet } from './lib/chain';
import { securityHeaders } from './lib/securityHeaders';

// Fail the build on a bad NEXT_PUBLIC_CHAIN, and on a Vercel production build where it is unset.
const chain = chainNameFromEnv(process.env) === 'robinhood' ? robinhood : robinhoodTestnet;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // CSP, framing, sniffing and referrer headers on every page (lib/securityHeaders.ts)
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders({
          apiBase: process.env.NEXT_PUBLIC_API_BASE,
          rpcUrls: chain.rpcUrls.default.http,
          simEngineBase: process.env.NEXT_PUBLIC_SIM_ENGINE_BASE,
          dev: process.env.NODE_ENV !== 'production',
        }),
      },
    ];
  },
};

export default nextConfig;
