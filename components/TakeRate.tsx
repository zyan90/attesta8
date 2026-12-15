'use client';

// Attesta's take for a trust class, as a percentage like "5%": from GET /v1/config (when
// NEXT_PUBLIC_API_CONFIG=on), else zyan90/attesta's build values (src/domain/pricing.ts).
import { BUILD_TAKE_BPS, usePublicConfig } from '@/lib/publicConfig';

type Tier = keyof typeof BUILD_TAKE_BPS;

export function TakeRate({ tier }: { tier: Tier }) {
  const { config } = usePublicConfig();
  const bps = config?.tiers?.find((t) => t.id === tier)?.fee_bps ?? BUILD_TAKE_BPS[tier];
  return <>{`${(bps / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}%`}</>;
}
