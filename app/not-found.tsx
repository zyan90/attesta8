import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Attesta: Page not found' };

// The subpage micro-block band (layout.tsx) sits behind this page like every other inner page.
export default function NotFound() {
  return (
    <main className="soon">
      <section className="card soon-card nf-card">
        <span className="mono nf-code">404</span>
        <h1 className="h-page">Page not found</h1>
        <p className="subline">This page does not exist.</p>
        <div className="soon-cta">
          <Link className="btn btn-primary" href="/verify">
            Verification
          </Link>
          <Link className="btn" href="/">
            Home
          </Link>
        </div>
      </section>
    </main>
  );
}
