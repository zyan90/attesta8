'use client';

import { getHealth, useApi } from '@/lib/api';
import { MOCK } from '@/lib/config';

/** Live status from GET /v1/health: is the API up, and does it move real money yet. */
export function PaymentStatus() {
  const h = useApi(MOCK ? null : 'health', getHealth);
  if (MOCK) return null;
  let text = 'Checking the API…';
  let dot = 'dot dim';
  if (h.error) {
    text = "Can't reach Attesta right now.";
    dot = 'dot red';
  } else if (h.data) {
    dot = 'dot';
    text = h.data.bullMode === 'fake' ? `API up · chain ${h.data.chainId} · test mode, no real USDG moves` : `API up · chain ${h.data.chainId} · payments live`;
  }
  return (
    <p className="docs-status" role="status">
      <span className={dot}></span>
      {text}
    </p>
  );
}
