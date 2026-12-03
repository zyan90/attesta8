import type { NextConfig } from 'next';
import { chainNameFromEnv } from './lib/chainEnv';

// Fail the build on a bad NEXT_PUBLIC_CHAIN, and on a Vercel production build where it is unset.
chainNameFromEnv(process.env);

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
};

export default nextConfig;
