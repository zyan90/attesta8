import Link from 'next/link';

/** Shared layout for /terms and /privacy: draft banner, title, sections. */
export function LegalPage({ title, intro, updated, sections }: { title: string; intro: string; updated: string; sections: { h: string; items: React.ReactNode[] }[] }) {
  return (
    <main className="docs legal">
      <div className="legal-draft" role="note">
        <span className="dot red" aria-hidden="true"></span>
        <div>
          <b>Draft, pending legal review.</b> This page is a plain-English placeholder. It is not yet a binding agreement, and it will change before launch.
        </div>
      </div>
      <h1 className="h-page">{title}</h1>
      <p className="subline">{intro}</p>
      <p className="legal-updated">Last updated {updated}</p>
      {sections.map((s) => (
        <section className="card docs-card" key={s.h}>
          <h2 className="label">{s.h}</h2>
          <ul className="docs-list">
            {s.items.map((it, i) => (
              <li key={i}>{it}</li>
            ))}
          </ul>
        </section>
      ))}
      <p className="legal-foot">
        See also <Link href="/terms">Terms</Link>, <Link href="/privacy">Privacy</Link> and <Link href="/trust">Trust</Link>.
      </p>
    </main>
  );
}
