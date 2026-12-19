'use client';

// The visitor's own rental on Attesta Testnet: pick what the provider does and whether the buyer reports, then watch
// the rental play out. lib/demo/engine builds the calls and judges the reports with the verifier's compare twin, in
// this browser; nothing is sent anywhere. Some picks are rentals recorded on the real contracts, and link to them.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FACTS } from '@/lib/demo/facts';
import { FIELD_TEXT, VERDICT_TEXT, short } from '@/lib/demo/format';
import { BEHAVIORS, STATE_NAME, choiceFor, fieldsOf, loadRuns, runRental, saveRun, type Run } from '@/lib/demo/engine';

const STEP_MS = 400;

export function Demo() {
  const [behavior, setBehavior] = useState<string>('fair');
  const [buyerReports, setBuyerReports] = useState(true);
  const [run, setRun] = useState<Run | null>(null);
  const [sent, setSent] = useState(0);
  const done = !!run && sent >= run.calls.length;

  // steps land one after another, so each is seen
  useEffect(() => {
    if (!run || done) return;
    const t = setTimeout(() => setSent((n) => n + 1), STEP_MS);
    return () => clearTimeout(t);
  }, [run, sent, done]);

  const start = () => {
    const r = runRental(choiceFor(behavior, buyerReports), loadRuns().length + 1);
    saveRun(r);
    setRun(r);
    setSent(0);
  };
  const pick = (fn: () => void) => {
    fn();
    setRun(null);
  };

  const v = run?.verdict;
  const state = v ? STATE_NAME[v.state] : null;
  const fields = v ? fieldsOf(v) : [];
  const caught = fields.filter((f) => f.result === 'mismatch');
  const recordedTx = run?.preset ? FACTS.scenarios.find((s) => s.id === run.preset)?.verdictTx : undefined;
  const who = (f: (typeof fields)[number]) => (f.deviating.provider && f.deviating.buyer ? 'reports disagree' : f.deviating.provider ? 'provider' : 'buyer');

  return (
    <section className="sim-frame demo">
      <div className="sim-group">
        <span className="label">1 · the provider</span>
        <div className="demo-picks" role="group" aria-label="What the provider does">
          {BEHAVIORS.map((b) => (
            <button key={b.id} type="button" className={`demo-pick${b.id === behavior ? ' on' : ''}`} aria-pressed={b.id === behavior} onClick={() => pick(() => setBehavior(b.id))}>
              {b.label}
            </button>
          ))}
        </div>
      </div>

      <div className="sim-group">
        <span className="label">2 · the buyer</span>
        <div className="demo-picks" role="group" aria-label="What the buyer does">
          <button type="button" className={`demo-pick${buyerReports ? ' on' : ''}`} aria-pressed={buyerReports} onClick={() => pick(() => setBuyerReports(true))}>
            sends a report
          </button>
          <button type="button" className={`demo-pick${!buyerReports ? ' on' : ''}`} aria-pressed={!buyerReports} onClick={() => pick(() => setBuyerReports(false))}>
            stays silent
          </button>
        </div>
      </div>

      <div className="sim-actions">
        <button type="button" className="btn btn-primary" onClick={start} disabled={!!run && !done}>
          {run && done ? 'run it again' : 'run the rental'}
        </button>
        <span className="body-sm sim-hint">a one-hour rental of an H100 listed at 2.00 usdg per hour</span>
      </div>

      {run && (
        <ol className="sim-steps" aria-live="polite">
          {run.calls.map((c, i) => (
            <li key={c.id} className={`sim-step ${i < sent ? 'done' : i === sent ? 'running' : 'pending'}`}>
              <span className="sim-mark" aria-hidden="true" />
              <span className="sim-name">{c.note}</span>
              <span className="sim-detail">
                {i < sent ? (
                  <Link href={`/scan/yours#${c.id}`} className="mono demo-tx">
                    {c.fn}
                  </Link>
                ) : null}
              </span>
            </li>
          ))}
        </ol>
      )}

      {done && v && state && (
        <div className={`sim-card demo-verdict ${state}`}>
          <span className="label">verdict</span>
          <div className="sim-big">{VERDICT_TEXT[state]}</div>
          <p className="body-sm">
            {state === 'match' && 'Both reports agree with each other and with the listing. Nothing to flag.'}
            {state === 'mismatch' && (
              <>
                Caught:{' '}
                {caught.map((f, i) => (
                  <span key={f.field}>
                    {i > 0 && ', '}
                    <b>{FIELD_TEXT[f.field] ?? f.field}</b> ({who(f)})
                  </span>
                ))}
                .
              </>
            )}
            {state === 'insufficient_evidence' && 'Only one side reported, so the verifier will not judge what it cannot cross-check.'}
          </p>
          <details className="demo-more">
            <summary>all ten checks</summary>
            <table className="v-table demo-fields">
              <tbody>
                {fields.map((f) => (
                  <tr key={f.field} className={f.result}>
                    <th scope="row">{FIELD_TEXT[f.field] ?? f.field}</th>
                    <td>{VERDICT_TEXT[f.result]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
          <p className="body-sm demo-links">
            {recordedTx && (
              <>
                This one also ran on the real contracts:{' '}
                <Link href={`/scan/tx/${recordedTx}`} className="mono">
                  {short(recordedTx, 8, 6)}
                </Link>
                .{' '}
              </>
            )}
            <Link href="/scan/yours">Every call and both reports</Link>
          </p>
        </div>
      )}

      <details className="demo-more">
        <summary>how this works</summary>
        <p className="body-sm">
          Your rental runs in this browser; nothing is sent to any chain or server. The verdict comes from the verifier&apos;s compare code, the TypeScript copy of the comparison the AttestaRegistry contract runs, which the verifier&apos;s CI checks against the contract on 5,000 random cases. Four rentals were also run once on the real contracts on Attesta Testnet, a test chain with test tokens: those are on <Link href="/scan">Attesta Scan</Link>, and anyone can rerun the recording from the verifier repository with <code>npm run demo:record</code>.
        </p>
      </details>
    </section>
  );
}
