'use client';

// The visitor's own rentals from /simulate, kept in this browser tab (sessionStorage). Each call and both reports,
// as the provider, the buyer and the marketplace would send them to AttestaRegistry.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FACT_LABEL } from '@/lib/demo/facts';
import { VERDICT_TEXT, short, utc } from '@/lib/demo/format';
import { STATE_NAME, loadRuns, toJson, type Run } from '@/lib/demo/engine';

export function Yours() {
  const [runs, setRuns] = useState<Run[] | null>(null);
  useEffect(() => {
    setRuns(loadRuns());
  }, []);
  useEffect(() => {
    if (!runs?.length || !location.hash) return;
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [runs]);

  if (!runs) return null;
  if (!runs.length)
    return (
      <section className="card docs-card">
        <p className="body-sm">
          No rentals yet. <Link href="/simulate">Run one on Simulate</Link>; it shows up here until you close this tab.
        </p>
      </section>
    );

  return (
    <>
      {runs.map((r) => (
        <section key={r.id} className="card docs-card" id={r.id}>
          <span className="label">
            Rental {r.id.replace('run-', '#')} · {VERDICT_TEXT[STATE_NAME[r.verdict.state]]}
          </span>
          <p className="body-sm">
            Job <span className="mono">{r.jobKey}</span>
          </p>
          <div className="v-scroll">
            <table className="v-table scan-table">
              <thead>
                <tr>
                  <th scope="col">Time (UTC)</th>
                  <th scope="col">From</th>
                  <th scope="col">Call</th>
                </tr>
              </thead>
              <tbody>
                {r.calls.map((c) => (
                  <tr key={c.id} id={c.id}>
                    <td className="mono">{utc(c.at).slice(0, 19)}</td>
                    <td>
                      {FACT_LABEL[c.from.toLowerCase()] ?? c.actor} <span className="mono scan-dim">{short(c.from)}</span>
                    </td>
                    <td>
                      <details>
                        <summary>AttestaRegistry.{c.fn}</summary>
                        <pre className="code">{toJson(c.args)}</pre>
                      </details>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <details>
            <summary className="scan-dim">both reports</summary>
            <pre className="code">{toJson(r.reports)}</pre>
          </details>
          <details>
            <summary className="scan-dim">verdict struct</summary>
            <pre className="code">{toJson(r.verdict)}</pre>
          </details>
        </section>
      ))}
    </>
  );
}
