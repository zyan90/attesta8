'use client';

import { usePathname } from 'next/navigation';
import { MicroBlockBackdrop } from './MicroBlockBackdrop';

/** The short micro-block band behind the header on every route but the homepage, which has its own hero. */
export function SubpageBand() {
  const path = usePathname() ?? '/';
  return path === '/' ? null : <MicroBlockBackdrop variant="subpage" />;
}
