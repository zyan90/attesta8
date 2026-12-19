'use client';

// The visitor's own rental on Attesta Testnet. They choose how the provider behaves and whether each side reports;
// lib/demo/engine builds the calls and judges the reports with the verifier's compare twin, in this browser. Nothing
// is sent anywhere. The four presets are the rentals recorded on the real contracts, so their verdicts can be
// checked against the chain on Attesta Scan.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FACTS } from '@/lib/demo/facts';
import { FIELD_TEXT, VERDICT_TEXT, short, utc } from '@/lib/demo/format';
import { HONEST, PRESETS, STATE_NAME, fieldsOf, loadRuns, runRental, saveRun, type Choice, type Run } from '@/lib/demo/engine';

const STEP_MS = 450;
const usdg = (micro: bigint) => (Number(micro) / 1e6).toFixed(2);

function Seg<T extends string | number | bigint | boolean>({ label, value, options, onChange, disabled }: { label: string; value: T; options: [T, string][]; onChange: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="sim-group">
      <span className="label">{label}</span>
      <div className="seg demo-seg" role="group" aria-label={label}>
        {options.map(([v, text]) => (
          <button key={String(v)} type="button" className={v === value ? 'on' : ''} aria-pressed={v === value} disabled={disabled} onClick={() => onChange(v)}>
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Demo() {
  const [choice, setChoice] = useState<Choice>(HONEST);
  const [run, setRun] = useState<Run | null>(null);
  const [sent, setSent] = useState(0);
  const [running, setRunning] = useState(false);
  const [auto, setAuto] = useState(false);
  const set = <K extends keyof Choice>(k: K) => (v: Choice[K]) => {
    setChoice((c) => ({ ...c, [k]: v }));
    setRun(null);
  };
  const preset = Object.entries(PRESETS).find(([, p]) => (Object.keys(p) as (keyof Choice)[]).every((k) => p[k] === choice[k]))?.[0] ?? null;
  const steps = run?.calls ?? [];
  const done = !!run && sent >= steps.length;

  const start = () => {
    const r = runRental(choice, loadRuns().length + 1);
    saveRun(r);
    setRun(r);
    setSent(0);
    setRunning(false);
    setAuto(true);
  };
  const sendNext = () => {
    if (running || done || !run) return;
    setRunning(true);
    setTimeout(() => {
      setSent((n) => n + 1);
      setRunning(false);
    }, STEP_MS);
  };
  useEffect(() => {
    if (!auto) return;
    if (done) setAuto(false);
    else if (!running) sendNext();
  });

  const v = run?.verdict;
  const state = v ? STATE_NAME[v.state] : null;
  const recordedVerdictTx = run?.preset ? FACTS.scenarios.find((s) => s.id === run.preset)?.verdictTx : undefined;

  return (
    <section className="sim-frame demo">
      <div className="sim-group">
        <span className="label">start from a recorded rental</span>
        <div className="seg demo-seg" role="group" aria-label="Recorded rentals">
          {FACTS.scenarios.map((s) => (
            <button
              key={s.id}
              type="button"
              className={preset === s.id ? 'on' : ''}
              aria-pressed={preset === s.id}
              onClick={() => {
                setChoice(PRESETS[s.id]!);
                setRun(null);
              }}
            >
              {s.title.toLowerCase()}
            </button>
          ))}
        </div>
        <p className="body-sm sim-hint">or change anything below to make your own. the node is a registered H100 listed at 2.00 usdg per GPU-hour.</p>
      </div>

      <div className="demo-knobs">
        <Seg label="rental length" value={choice.hours} options={[[1, '1 h'], [2, '2 h'], [4, '4 h']]} onChange={set('hours')} />
        <Seg label="provider charges per GPU-hour" value={choice.providerPriceMicro} options={[[2_000_000n, '2.00'], [2_500_000n, '2.50'], [3_000_000n, '3.00']]} onChange={set('providerPriceMicro')} disabled={!choice.providerReports} />
        <Seg label="provider bills extra" value={choice.providerExtraMin} options={[[0, 'none'], [1, '1 min'], [30, '30 min']]} onChange={set('providerExtraMin')} disabled={!choice.providerReports} />
        <Seg label="GPU in the provider's report" value={choice.providerGpu} options={[['registered', 'the registered one'], ['other', 'a different one']]} onChange={set('providerGpu')} disabled={!choice.providerReports} />
        <Seg label="model in the provider's report" value={choice.providerModel} options={[['H100', 'H100'], ['H200', 'H200'], ['RTX 4090', 'RTX 4090']]} onChange={set('providerModel')} disabled={!choice.providerReports} />
        <Seg label="uptime the buyer measured" value={choice.buyerUptimeBps} options={[[10_000, '100%'], [9_900, '99%'], [9_000, '90%']]} onChange={set('buyerUptimeBps')} disabled={!choice.buyerReports} />
        <Seg label="provider sends a report" value={choice.providerReports} options={[[true, 'yes'], [false, 'no']]} onChange={set('providerReports')} />
        <Seg label="buyer sends a report" value={choice.buyerReports} options={[[true, 'yes'], [false, 'no']]} onChange={set('buyerReports')} />
      </div>

      <div className="sim-actions">
        <button type="button" className="btn btn-primary" onClick={start} disabled={running || (!!run && !done)}>
          {run ? 'run it again' : 'run this rental'}
        </button>
        {run && !done && (
          <button type="button" className="btn" onClick={() => setAuto(false)} disabled={!auto}>
            pause
          </button>
        )}
        {run && !done && !auto && (
          <button type="button" className="btn" onClick={sendNext} disabled={running}>
            next step
          </button>
        )}
      </div>

      {run && (
        <ol className="sim-steps" aria-live="polite">
          {steps.map((c, i) => {
            const st = i < sent ? 'done' : i === sent && running ? 'running' : 'pending';
            return (
              <li key={c.id} className={`sim-step ${st}`}>
                <span className="sim-mark" aria-hidden="true" />
                <span className="sim-name">
                  {c.note}
                  <span className="sim-key">{c.actor.toLowerCase()}</span>
                </span>
                <span className="sim-detail">
                  {st === 'done' ? (
                    <>
                      <span className="demo-tx">
                        <Link href={`/scan/yours#${c.id}`} className="mono">
                          AttestaRegistry.{c.fn}
                        </Link>
                      </span>
                      <span className="demo-time">{utc(c.at)}</span>
                    </>
                  ) : st === 'running' ? (
                    'sending…'
                  ) : (
                    'waiting'
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      )}

      {done && v && state && (
        <div className={`sim-card demo-verdict ${state}`}>
          <span className="label">verdict</span>
          <div className="sim-big">{VERDICT_TEXT[state]}</div>
          <div className="v-scroll">
            <table className="v-table demo-fields">
              <tbody>
                {fieldsOf(v).map((f) => (
                  <tr key={f.field} className={f.result}>
                    <th scope="row">{FIELD_TEXT[f.field] ?? f.field}</th>
                    <td>{VERDICT_TEXT[f.result]}</td>
                    <td>{[f.deviating.provider && 'provider', f.deviating.buyer && 'buyer'].filter(Boolean).join(' and ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="body-sm">
            {state === 'match' && 'Both reports agree, and both fit the listing and the policy.'}
            {state === 'mismatch' && 'At least one field fails, and the verifier names the side whose report broke the rule.'}
            {state === 'insufficient_evidence' && 'A report is missing, so the fields only that side would report cannot be judged.'}
          </p>
          {fieldsOf(v).some((f) => f.deviating.provider && f.deviating.buyer) && (
            <p className="body-sm">
              Where a row names both sides, the two reports disagree but neither breaks a rule on its own (time billed has no outside reference), so the verifier cannot tell who is right and names both.
            </p>
          )}
          {run.preset && recordedVerdictTx ? (
            <p className="body-sm">
              This exact rental also ran on the real contracts, which stored the same verdict: <Link href={`/scan/tx/${recordedVerdictTx}`} className="mono">{short(recordedVerdictTx, 8, 6)}</Link> on Attesta Scan.
            </p>
          ) : (
            <p className="body-sm">
              Job <span className="mono">{short(run.jobKey, 10, 6)}</span>, worked out in your browser.{' '}
              <Link href="/scan/yours">See every call and both reports</Link>.
            </p>
          )}
          {run.choice.providerReports && (
            <p className="sim-why mono">
              provider report: {usdg(run.choice.providerPriceMicro)} usdg/h · {run.choice.providerModel} · {run.choice.providerGpu} gpu · +{run.choice.providerExtraMin} min
            </p>
          )}
        </div>
      )}

      <div className="sim-card demo-proof">
        <span className="label">how this works</span>
        <p className="body-sm">
          Your rental runs in this browser; nothing is sent to any chain or server. The verdict comes from the verifier&apos;s compare code, the TypeScript copy of the comparison the AttestaRegistry contract runs. The verifier&apos;s CI checks it against the contract on 5,000 random cases. The four recorded rentals were run once on the real contracts on Attesta Testnet, a blank test chain with test tokens. Every one of those transactions is on <Link href="/scan">Attesta Scan</Link>.
        </p>
        <p className="body-sm">To rerun the recording yourself, you need Foundry 1.10.1, Node 24 and a clone of the verifier repository:</p>
        <div className="code">{`npm ci && forge build
npm run demo:record
node --conditions=@attesta/source scripts/record-demo.ts --check`}</div>
      </div>

      <div className="sim-foot">
        <span className="pill pill-dim">{FACTS.chain.name.toLowerCase()} · chain {FACTS.chain.id}</span>
        <span className="pill pill-dim">test tokens only</span>
      </div>
    </section>
  );
}
