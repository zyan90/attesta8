import type { ReactNode } from 'react';

// The long-form guide layout shared by /docs and /providers: a contents list (sticky on wide screens,
// collapsible on phones) beside one article. Styles are the .guide rules in app/site.css.

/** [section id, title, [subtopic id, title][]]. Headings use the same ids, so every topic can be linked. */
export type Toc = [string, string, [string, string][]][];

export function guide(toc: Toc) {
  const title = (id: string) => toc.find(([s]) => s === id)?.[1] ?? toc.flatMap(([, , subs]) => subs).find(([s]) => s === id)![1];

  function Section({ id, children }: { id: string; children: ReactNode }) {
    return (
      <section className="guide-sec" aria-labelledby={id}>
        <h2 id={id}>{title(id)}</h2>
        {children}
      </section>
    );
  }

  function Sub({ id, children }: { id: string; children: ReactNode }) {
    return (
      <>
        <h3 id={id}>{title(id)}</h3>
        {children}
      </>
    );
  }

  function Contents() {
    return (
      <ol className="guide-toc-list">
        {toc.map(([id, t, subs]) => (
          <li key={id}>
            <a href={`#${id}`}>{t}</a>
            {subs.length > 0 && (
              <ol>
                {subs.map(([sid, st]) => (
                  <li key={sid}>
                    <a href={`#${sid}`}>{st}</a>
                  </li>
                ))}
              </ol>
            )}
          </li>
        ))}
      </ol>
    );
  }

  /** Header, contents list and article. */
  function Layout({ title: h1, lede, meta, children }: { title: string; lede: ReactNode; meta?: ReactNode; children: ReactNode }) {
    return (
      <main className="docs guide">
        <header className="guide-head">
          <h1 className="h-page">{h1}</h1>
          <p className="guide-lede">{lede}</p>
          {meta}
        </header>
        <div className="guide-body">
          <nav className="guide-toc" aria-label="On this page">
            <details className="guide-toc-m">
              <summary>On this page</summary>
              <Contents />
            </details>
            <div className="guide-toc-d">
              <span className="label">On this page</span>
              <Contents />
            </div>
          </nav>
          <article className="card guide-article">{children}</article>
        </div>
      </main>
    );
  }

  return { Section, Sub, Layout };
}
