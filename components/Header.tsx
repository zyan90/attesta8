'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mark } from './icons';
import { WalletChip } from './WalletChip';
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
      {/* Sample mode shows the design's sample wallet on inner pages; live mode connects a real wallet. */}
      {MOCK ? (
        inside ? (
          <span className="wallet-chip">
            <span className="dot"></span>
            {SAMPLE_WALLET.short}
          </span>
        ) : (
          <span className="wallet-chip">Connect wallet</span>
        )
      ) : (
        <WalletChip />
      )}
    </header>
  );
}
