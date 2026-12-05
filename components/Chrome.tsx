import Link from 'next/link';
import { MOCK, SOCIAL_LINKS } from '@/lib/config';
import { robinhood } from '@/lib/chain';
import { Mark } from './icons';

/** The contract address shown in the footer, with a link to it on the Robinhood Chain explorer (Blockscout). */
const CONTRACT_ADDRESS = '0x2a0296d585fc878ff7f64134ef49223702e1b468';
const CONTRACT_URL = `${robinhood.blockExplorers.default.url}/address/${CONTRACT_ADDRESS}`;

/** Bottom-corner note, e.g. "Sample data". Only rendered when sample data is on. */
export function SampleNote({ side = 'right', extra }: { side?: 'left' | 'right'; extra?: string }) {
  if (!MOCK) return null;
  return (
    <div className={`corner-note ${side}`}>
      <span className="dot ring" style={{ width: 8, height: 8, marginRight: 6 }}></span>
      Sample data{extra ? ` · ${extra}` : ''}
    </div>
  );
}

/** Shown when the API is down or refuses the request. */
export function CantReach({ onRetry, detail }: { onRetry?: () => void; detail?: string }) {
  return (
    <div className="raised api-state" role="alert">
      <span className="dot red"></span>
      <div>
        <div className="t">Can&apos;t reach Attesta right now</div>
        <div className="s">{detail ?? 'Check your connection and try again in a moment.'}</div>
      </div>
      {onRetry && (
        <button type="button" className="btn btn-sm" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

/** Loading row in the UI kit style ("• Loading"). */
export function Loading({ text = 'Loading' }: { text?: string }) {
  return (
    <div className="api-loading" role="status">
      <span className="dot dim"></span>
      {text}
    </div>
  );
}

/** Small "Coming soon" tag for parts of a page that have no API endpoint yet. */
export function Soon() {
  return <span className="pill pill-dim soon-tag">Coming soon</span>;
}

export function Footer() {
  return (
    <footer className="site-footer">
      <span className="brand" style={{ fontSize: 16 }}>
        <Mark size={16} />
        Attesta
      </span>
      <div className="footer-ca">
        <span className="footer-ca-label">CA</span>
        <code className="footer-ca-addr">{CONTRACT_ADDRESS}</code>
        <a className="btn btn-sm" href={CONTRACT_URL} target="_blank" rel="noopener noreferrer">
          View on explorer
        </a>
      </div>
      <nav aria-label="Footer">
        <Link href="/docs">Docs</Link>
        <Link href="/trust">Trust</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/privacy">Privacy</Link>
        <a href={SOCIAL_LINKS.github}>GitHub</a>
        <a href={SOCIAL_LINKS.x}>X</a>
      </nav>
    </footer>
  );
}

export function ComingSoon({ title, text }: { title: string; text: string }) {
  return (
    <main className="soon">
      <section className="card soon-card">
        <span className="pill pill-red">Coming soon</span>
        <h1 className="h-page">{title}</h1>
        <p className="subline">{text}</p>
        <div className="soon-cta">
          <Link className="btn btn-primary" href="/marketplace">
            Browse GPUs
          </Link>
          <Link className="btn" href="/docs">
            Read the docs
          </Link>
        </div>
      </section>
    </main>
  );
}
