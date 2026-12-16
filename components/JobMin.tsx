'use client';

// The minimum job in USDG, for server-rendered pages: the API's value (GET /v1/config, when
// NEXT_PUBLIC_API_CONFIG=on), else the build value (production's, BUILD_CAPS). Renders like "$2".
import { useJobLimits } from '@/lib/publicConfig';

export function JobMin() {
  const { min } = useJobLimits();
  return <>${min.toLocaleString('en-US', { maximumFractionDigits: 2 })}</>;
}
