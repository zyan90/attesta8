'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mark } from './icons';
import { WalletChip } from './WalletChip';
import { MOCK, VERIFIER_URL } from '@/lib/config';
import { SAMPLE_WALLET } from '@/lib/sample';

const NAV = [
  { href: '/marketplace', label: 'Marketplace' },
  { href: '/trust', label: 'Trust' },
  { href: '/docs', label: 'Docs' },
  { href: '/simulate', label: 'Simulate' },
];

export function Header() {
  const path = usePathname() ?? '/';
  const inside = path !== '/';
  // /simulate is practice only: it never connects a wallet, so no wallet chip there
  const practice = path === '/simulate' || path.startsWith('/simulate/');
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
        {/* the onchain verifier's own site (separate, open source); shown once its address is configured */}
        {VERIFIER_URL ? (
          <a href={VERIFIER_URL} target="_blank" rel="noreferrer">
            Verifier
          </a>
        ) : null}
      </nav>
      {/* Sample mode shows the design's sample wallet on inner pages; live mode connects a real wallet. */}
      {practice ? null : MOCK ? (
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
