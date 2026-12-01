'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mark } from './icons';
import { MOCK } from '@/lib/config';
import { SAMPLE_WALLET } from '@/lib/sample';

const NAV = [
  { href: '/marketplace', label: 'Marketplace' },
  { href: '/providers', label: 'Providers' },
  { href: '/trust', label: 'Trust' },
  { href: '/docs', label: 'Docs' },
];

export function Header() {
  const path = usePathname() ?? '/';
  const inside = path !== '/';
  const on = (href: string) => path === href || (href === '/marketplace' && (path.startsWith('/book') || path.startsWith('/jobs')));
  return (
    <header className="site-header" style={{ position: 'relative', zIndex: 2 }}>
      <Link className="brand" href="/">
        <Mark />
        Attesta
      </Link>
      <nav className="nav" aria-label="Main">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={on(n.href) ? 'on' : undefined}>
            {n.label}
          </Link>
        ))}
      </nav>
      {/* Wallet connection arrives in Part 4. Sample mode shows the design's sample wallet on inner pages. */}
      {MOCK && inside ? (
        <span className="wallet-chip">
          <span className="dot"></span>
          {SAMPLE_WALLET.short}
        </span>
      ) : (
        <button type="button" className="wallet-chip">
          Connect wallet
        </button>
      )}
    </header>
  );
}
