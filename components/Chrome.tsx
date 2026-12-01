import Link from 'next/link';
import { MOCK, PLACEHOLDER_LINKS } from '@/lib/config';
import { Mark } from './icons';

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
      <nav aria-label="Footer">
        <Link href="/docs">Docs</Link>
        <a href={PLACEHOLDER_LINKS.github} title="Placeholder: the GitHub link is not set yet">
          GitHub <em>(placeholder)</em>
        </a>
        <a href={PLACEHOLDER_LINKS.x} title="Placeholder: the X link is not set yet">
          X <em>(placeholder)</em>
        </a>
        <a href={`mailto:${PLACEHOLDER_LINKS.email}`} title="Placeholder: the contact email is not set yet">
          {PLACEHOLDER_LINKS.email} <em>(placeholder)</em>
        </a>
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
