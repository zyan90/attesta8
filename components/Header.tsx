'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Mark } from './icons';
import { WalletChip } from './WalletChip';
import { ThemeToggle } from './ThemeToggle';
import { MOCK, VERIFIER_URL } from '@/lib/config';
import { SAMPLE_WALLET } from '@/lib/sample';

/** Every tab, in order. Add or remove a route here and the capsule and the phone menu both follow. */
interface NavItem {
  href: string;
  label: string;
  /** other paths that light this tab up */
  also?: string[];
  external?: boolean;
}

const NAV: NavItem[] = [
  { href: '/verify', label: 'Verify' },
  { href: '/trust', label: 'Trust' },
  { href: '/docs', label: 'Docs' },
  { href: '/providers', label: 'Providers' },
  { href: '/marketplace', label: 'Marketplace', also: ['/book', '/jobs'] },
  { href: '/simulate', label: 'Simulate' },
  // the onchain verifier's own site (separate, open source); shown once its address is configured
  ...(VERIFIER_URL ? [{ href: VERIFIER_URL, label: 'Verifier app ↗', external: true }] : []),
];

function NavLinks({ path, onPick }: { path: string; onPick?: () => void }) {
  const on = (n: NavItem) => !n.external && (path === n.href || path.startsWith(`${n.href}/`) || (n.also ?? []).some((p) => path === p || path.startsWith(`${p}/`)));
  return (
    <>
      {NAV.map((n) =>
        n.external ? (
          <a key={n.href} href={n.href} target="_blank" rel="noreferrer" onClick={onPick}>
            {n.label}
          </a>
        ) : (
          <Link key={n.href} href={n.href} className={on(n) ? 'on' : undefined} aria-current={on(n) ? 'page' : undefined} onClick={onPick}>
            {n.label}
          </Link>
        ),
      )}
    </>
  );
}

export function Header() {
  const path = usePathname() ?? '/';
  const home = path === '/';
  const [menu, setMenu] = useState(false);
  // a new page closes the phone menu
  useEffect(() => setMenu(false), [path]);
  // while the menu is open the page under it does not scroll, and Escape closes it
  useEffect(() => {
    if (!menu) return;
    const html = document.documentElement;
    html.classList.add('menu-open');
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', onKey);
    return () => {
      html.classList.remove('menu-open');
      window.removeEventListener('keydown', onKey);
    };
  }, [menu]);
  // /simulate and /scan replay the Attesta Testnet recording: they never connect a wallet, so no wallet chip there
  const practice = ['/simulate', '/scan'].some((p) => path === p || path.startsWith(`${p}/`));
  return (
    <header className={`site-header${home ? ' over-hero' : ''}`}>
      <Link className="brand" href="/" aria-label="Attesta home">
        <Mark />
        Attesta
      </Link>
      <nav className="nav" aria-label="Main">
        <NavLinks path={path} />
      </nav>
      <div className="header-end">
        <ThemeToggle />
        {/* Sample mode shows the design's sample wallet on inner pages; live mode connects a real wallet. */}
        {practice ? null : MOCK ? (
          <span className="wallet-chip">
            {home ? (
              'Connect'
            ) : (
              <>
                <span className="dot"></span>
                {SAMPLE_WALLET.short}
              </>
            )}
          </span>
        ) : (
          <WalletChip />
        )}
        <button type="button" className="menu-toggle" aria-expanded={menu} aria-controls="mobile-menu" aria-label={menu ? 'Close menu' : 'Open menu'} onClick={() => setMenu((m) => !m)}>
          <svg viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
            {menu ? <path d="M4 4l10 10M14 4L4 14" /> : <path d="M2.5 5h13M2.5 9h13M2.5 13h13" />}
          </svg>
        </button>
      </div>
      <nav id="mobile-menu" className="mobile-menu" aria-label="Main" hidden={!menu}>
        <NavLinks path={path} onPick={() => setMenu(false)} />
      </nav>
    </header>
  );
}
