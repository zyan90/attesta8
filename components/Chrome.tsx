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
