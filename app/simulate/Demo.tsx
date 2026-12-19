'use client';

// Replays the Attesta Testnet recording (lib/demo): pick a scenario, send each step, inspect each transaction on
// Attesta Scan, then read the verdict. No wallet, no network: every value comes from the recorded chain.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { DEMO, FIELD_TEXT, VERDICT_TEXT, setupSteps, short, stepsOf, tx, utc, type DemoStep } from '@/lib/demo';

const STEP_MS = 450;

function TxLine({ hash }: { hash: string }) {
  const t = tx(hash);
  if (!t) return null;
  return (
    <span className="demo-tx">
      <Link href={`/scan/tx/${t.hash}`} className="mono">
        {short(t.hash, 8, 6)}
      </Link>{' '}
      · block{' '}
      <Link href={`/scan/block/${t.block}`} className="mono">
        {t.block}
      </Link>{' '}
      · {Number(t.gasUsed).toLocaleString('en-US')} gas
    </span>
  );
}

function StepRow({ s, state }: { s: DemoStep; state: 'pending' | 'running' | 'done' }) {
  const last = s.txs.length ? tx(s.txs[s.txs.length - 1]!) : undefined;
  return (
    <li className={`sim-step ${state}`}>
      <span className="sim-mark" aria-hidden="true" />
      <span className="sim-name">
        {s.label}
        <span className="sim-key">{s.actor.toLowerCase()}</span>
      </span>
      <span className="sim-detail">
        {state === 'done' ? (
          <>
            {s.txs.map((h) => (
              <TxLine key={h} hash={h} />
            ))}
            {last && <span className="demo-time">{utc(last.timestamp)}</span>}
          </>
        ) : state === 'running' ? (
          'sending…'
        ) : (
          'not sent'
        )}
      </span>
    </li>
  );
}

export function Demo() {
  const [id, setId] = useState(DEMO.scenarios[0]!.id);
  const [sent, setSent] = useState(0);
  const [running, setRunning] = useState(false);
  const [auto, setAuto] = useState(false);
  const sc = DEMO.scenarios.find((s) => s.id === id)!;
  const steps = stepsOf(id);
  const done = sent >= steps.length;

  const sendNext = () => {
    if (running || done) return;
    setRunning(true);
    setTimeout(() => {
      setSent((n) => n + 1);
      setRunning(false);
    }, STEP_MS);
  };

  // "send all": one step after another, so each is seen landing
  useEffect(() => {
    if (!auto) return;
    if (done) {
      setAuto(false);
      return;
    }
    if (!running) sendNext();
  });

  const pick = (next: string) => {
    setId(next);
    setSent(0);
    setRunning(false);
    setAuto(false);
  };

  const v = sc.verdict;
  const finalTx = steps[steps.length - 1]?.txs.at(-1);

  return (
    <section className="sim-frame demo">
      <div className="sim-group">
        <span className="label">scenario</span>
        <div className="seg demo-seg" role="group" aria-label="Scenario">
          {DEMO.scenarios.map((s) => (
            <button key={s.id} type="button" className={s.id === id ? 'on' : ''} aria-pressed={s.id === id} onClick={() => pick(s.id)}>
              {s.title.toLowerCase()}
            </button>
          ))}
        </div>
        <p className="body-sm sim-hint">{sc.summary}</p>
      </div>

      <details className="demo-setup">
        <summary>
          <span className="label">already on the chain</span> marketplace registered with its deposit, fees prepaid, subsidy vault funded, one H100 node
        </summary>
        <ol className="sim-steps">
          {setupSteps().map((s) => (
            <StepRow key={s.label} s={s} state="done" />
          ))}
        </ol>
      </details>

      <ol className="sim-steps" aria-live="polite">
        {steps.map((s, i) => (
          <StepRow key={s.label + i} s={s} state={i < sent ? 'done' : i === sent && running ? 'running' : 'pending'} />
        ))}
      </ol>

      <div className="sim-actions">
        <button type="button" className="btn btn-primary" onClick={sendNext} disabled={running || done}>
          {done ? 'all steps sent' : sent === 0 ? 'send the first step' : 'send the next step'}
        </button>
        <button type="button" className="btn" onClick={() => setAuto(true)} disabled={auto || done}>
          send all
        </button>
        <button type="button" className="btn" onClick={() => pick(id)} disabled={sent === 0 && !running}>
          start over
        </button>
      </div>

      {done && (
        <div className={`sim-card demo-verdict ${v.state}`}>
          <span className="label">verdict, stored by AttestaRegistry</span>
          <div className="sim-big">{VERDICT_TEXT[v.state]}</div>
          <div className="v-scroll">
            <table className="v-table demo-fields">
              <tbody>
                {v.fields.map((f) => (
                  <tr key={f.field} className={f.result}>
                    <th scope="row">{FIELD_TEXT[f.field] ?? f.field}</th>
                    <td>{VERDICT_TEXT[f.result]}</td>
                    <td>{[f.deviating.provider && 'provider', f.deviating.buyer && 'buyer'].filter(Boolean).join(' and ') || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="body-sm">
            {v.state === 'match' && 'Both reports agree on every field the verifier compares.'}
            {v.state === 'mismatch' && 'The reports disagree, and the verifier names the side whose report broke the rule.'}
            {v.state === 'insufficient_evidence' && `No ${v.missing.buyer ? 'buyer' : 'provider'} report arrived before the reveal window closed, so nothing it would have reported can be judged.`}{' '}
            The same verdict was recomputed from the chain logs.
          </p>
          <p className="body-sm">
            Job <Link href={`/scan/tx/${steps[0]?.txs[0]}`} className="mono">{short(v.jobKey, 10, 6)}</Link>
            {finalTx && (
              <>
                {' '}
                · verdict in <Link href={`/scan/tx/${finalTx}`} className="mono">{short(finalTx, 8, 6)}</Link>
              </>
            )}
          </p>
        </div>
      )}

      <div className="sim-card demo-proof">
        <span className="label">check it yourself</span>
        <p className="body-sm">
          This is a recording, not a live chain. The real Attesta contracts were deployed to a blank test chain and run once, with fixed keys and times, so anyone can rerun it and get the same transaction hashes. You need Foundry 1.10.1 and Node 24, and a clone of the verifier repository:
        </p>
        <div className="code">{`npm ci && forge build
npm run demo:record
node --conditions=@attesta/source scripts/record-demo.ts --check`}</div>
        <p className="body-sm">
          Every transaction, block and address is on <Link href="/scan">Attesta Scan</Link>.
        </p>
      </div>

      <div className="sim-foot">
        <span className="pill pill-dim">{DEMO.chain.name.toLowerCase()} · chain {DEMO.chain.id}</span>
        <span className="pill pill-dim">test tokens only</span>
      </div>
    </section>
  );
}
