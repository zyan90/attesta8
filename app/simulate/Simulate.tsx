'use client';

// The practice run: pick a GPU and hours, then watch each step of a rental play out on the practice engine.
// No wallet is connected: lib/sim makes a throwaway practice key in memory for each run.
import { useEffect, useRef, useState } from 'react';
import { API_BASE, MOCK } from '@/lib/config';
import { createEngine, SIM_MOCK } from '@/lib/sim/engine';
import { RECORDED_OFFER } from '@/lib/sim/fixtures';
import { choicesFromOffers } from '@/lib/sim/offers';
import { runSimulation, STEP_ORDER, type BreakIt, type SimEvent, type SimResult, type StepName } from '@/lib/sim/flow';

const SKUS = ['H100', 'H200'];
const GPUS = [1, 2, 4, 8];
const HOURS = [1, 3, 6, 12];

const LABEL: Record<StepName, string> = {
  register: 'register',
  quote: 'quote',
  fund: 'fund',
  signin: 'sign in',
  launch: 'launch',
  approve: 'approve',
  createStream: 'create stream',
  funded: 'funded',
  extend: 'extend',
  close: 'close',
};

const BREAKS: { id: Exclude<BreakIt, 'none'>; label: string }[] = [
  { id: 'low_eth', label: 'low eth' },
  { id: 'no_usdg', label: 'no usdg' },
  { id: 'duplicate', label: 'duplicate stream' },
];

type RowState = 'pending' | 'running' | 'done' | 'skipped' | 'failed';
interface Row {
  id: string;
  step: StepName;
  streamKey?: string;
  state: RowState;
  detail?: string;
}

const short = (s: string) => (s.length > 14 ? `${s.slice(0, 6)}…${s.slice(-4)}` : s);
const rowId = (step: StepName, key?: string) => (key ? `${step}:${key}` : step);

function initialRows(): Row[] {
  return STEP_ORDER.map((s) => ({ id: s, step: s, state: 'pending' }));
}

/** Apply one event to the step list: per-stream steps get a row per stream, in the order they happen. */
function apply(rows: Row[], ev: SimEvent): Row[] {
  if (ev.type === 'result') return rows;
  const id = rowId(ev.step, ev.streamKey);
  const state: RowState = ev.type === 'failed' ? 'failed' : ev.status;
  const detail = ev.type === 'failed' ? ev.message : ev.detail;
  let next = rows.map((r) => (r.id === id ? { ...r, state, detail: detail ?? r.detail } : r));
  if (!next.some((r) => r.id === id)) {
    // first time this per-stream step runs: drop the placeholder for it and insert before the first pending row
    next = next.filter((r) => !(r.id === ev.step && r.state === 'pending'));
    const row: Row = { id, step: ev.step, streamKey: ev.streamKey, state, detail };
    const at = next.findIndex((r) => r.state === 'pending');
    next = at < 0 ? [...next, row] : [...next.slice(0, at), row, ...next.slice(at)];
  }
  return next;
}

/** GPU counts on offer per SKU from Attesta's public offers list; null when it can't be read (then every choice stays open). */
function useChoices(): Record<string, number[]> | null {
  const [choices, setChoices] = useState<Record<string, number[]> | null>(SIM_MOCK ? choicesFromOffers([RECORDED_OFFER]) : null);
  useEffect(() => {
    if (SIM_MOCK || MOCK || !API_BASE) return;
    let live = true;
    fetch(`${API_BASE}/v1/offers`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((b: { offers?: unknown } | null) => {
        if (live && b && Array.isArray(b.offers)) setChoices(choicesFromOffers(b.offers as Parameters<typeof choicesFromOffers>[0]));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  return choices;
}

export function Simulate() {
  const [sku, setSku] = useState('H100');
  const [gpus, setGpus] = useState(1);
  const [hours, setHours] = useState(3);
  const [rows, setRows] = useState<Row[]>(initialRows);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SimResult | null>(null);
  const [failure, setFailure] = useState<{ message: string; detail: string; step: StepName } | null>(null);
  const [broke, setBroke] = useState<BreakIt>('none');
  const runId = useRef(0);
  const choices = useChoices();
  const onOffer = (s: string, n?: number) => !choices || (n === undefined ? (choices[s]?.length ?? 0) > 0 : (choices[s] ?? []).includes(n));
  const available = onOffer(sku, gpus);

  // when the offers list arrives, move off a choice nobody is offering
  useEffect(() => {
    if (!choices || (choices[sku] ?? []).includes(gpus)) return;
    const s = SKUS.find((x) => (choices[x]?.length ?? 0) > 0);
    if (!s) return;
    setSku(s);
    setGpus(choices[s].includes(gpus) ? gpus : choices[s][0]);
  }, [choices]);

  async function run(breakIt: BreakIt) {
    const me = ++runId.current;
    setRunning(true);
    setResult(null);
    setFailure(null);
    setBroke(breakIt);
    let list = initialRows();
    setRows(list);
    try {
      const engine = createEngine();
      for await (const ev of runSimulation(engine, { sku, gpus, hours, breakIt })) {
        if (me !== runId.current) return;
        list = apply(list, ev);
        setRows(list);
        if (ev.type === 'result') setResult(ev.result);
        if (ev.type === 'failed') setFailure({ message: ev.message, detail: ev.detail, step: ev.step });
      }
    } catch (e) {
      setFailure({ message: 'something went wrong', detail: e instanceof Error ? e.message.slice(0, 240) : String(e), step: 'register' });
    } finally {
      if (me === runId.current) setRunning(false);
    }
  }

  const started = rows.some((r) => r.state !== 'pending');

  return (
    <section className="sim-frame" aria-label="practice rental">
      <div className="sim-pick">
        <div className="sim-group">
          <span className="label">gpu</span>
          <div className="seg" role="radiogroup" aria-label="gpu">
            {SKUS.map((s) => (
              <button key={s} type="button" role="radio" aria-checked={sku === s} className={sku === s ? 'on' : undefined} disabled={running || !onOffer(s)} onClick={() => {
                  setSku(s);
                  if (choices && !onOffer(s, gpus) && choices[s]?.length) setGpus(choices[s][0]);
                }}>
                {s.toLowerCase()}
              </button>
            ))}
          </div>
        </div>
        <div className="sim-group">
          <span className="label">gpus</span>
          <div className="seg" role="radiogroup" aria-label="number of gpus">
            {GPUS.map((n) => (
              <button key={n} type="button" role="radio" aria-checked={gpus === n} className={gpus === n ? 'on' : undefined} disabled={running || !onOffer(sku, n)} onClick={() => setGpus(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className="sim-group">
          <span className="label">hours</span>
          <div className="seg" role="radiogroup" aria-label="hours">
            {HOURS.map((h) => (
              <button key={h} type="button" role="radio" aria-checked={hours === h} className={hours === h ? 'on' : undefined} disabled={running} onClick={() => setHours(h)}>
                {h} h
              </button>
            ))}
          </div>
        </div>
      </div>
      <p className="sim-hint body-sm">
        {choices && !SKUS.some((s) => onOffer(s)) ? 'no gpus on offer right now. try again later.' : 'short runs are raised to the 10 usdg minimum job. greyed out: not on offer right now.'}
      </p>

      <div className="sim-actions">
        <button type="button" className="btn btn-primary" disabled={running || !available} onClick={() => run('none')}>
          {running ? 'running…' : started ? 'run again' : 'get a real quote and run'}
        </button>
        <div className="sim-break" aria-label="break it">
          <span className="label">break it</span>
          {BREAKS.map((b) => (
            <button key={b.id} type="button" className={`sim-chip${broke === b.id ? ' on' : ''}`} disabled={running || !available} onClick={() => run(b.id)}>
              {b.label}
            </button>
          ))}
        </div>
      </div>

      <ol className="sim-steps" aria-live="polite">
        {rows.map((r) => (
          <li key={r.id} className={`sim-step ${r.state}`}>
            <span className="sim-mark" aria-hidden="true"></span>
            <span className="sim-name">
              {LABEL[r.step]}
              {r.streamKey && <span className="sim-key mono">{r.streamKey}</span>}
            </span>
            <span className="sim-detail mono">{r.state === 'pending' ? '' : (r.detail ?? (r.state === 'running' ? '…' : ''))}</span>
          </li>
        ))}
      </ol>

      {failure && (
        <div className="sim-card sim-failed" role="alert">
          <span className="label">stopped at {LABEL[failure.step]}</span>
          <div className="sim-big">{failure.message}</div>
          {broke !== 'none' && <p className="body-sm">that is the guard working: the run was broken on purpose ({BREAKS.find((b) => b.id === broke)?.label}).</p>}
          <p className="sim-why mono">{failure.detail.toLowerCase()}</p>
        </div>
      )}

      {result && (
        <div className="sim-card sim-result">
          <span className="label">practice rental complete</span>
          <div className="sim-tiles">
            <div className="tile">
              <span className="label">quote</span>
              <div className="num">{result.totalUsdg} usdg</div>
              <div className="body-sm">{result.hours} h · {short(result.quoteId)}</div>
            </div>
            <div className="tile">
              <span className="label">streams</span>
              {result.streams.map((s) => (
                <div key={s.key} className="num sim-stream">
                  <span>{s.key}</span> #{s.streamId} · {s.amountUsdg}
                </div>
              ))}
            </div>
            <div className="tile">
              <span className="label">closed</span>
              <div className="num">{result.creditsUsdg} usdg back</div>
              <div className="body-sm">+{result.extendedHours * 60} min extend, not funded</div>
            </div>
          </div>
          <span className="label">what was checked</span>
          <ul className="sim-checks">
            {result.checks.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          <p className="body-sm">
            this proves the payment path: quote, preview, approve, create stream and attesta matching the stream. it does not launch a gpu, run the verifier panel or start a job.
            {!SIM_MOCK && (
              <>
                {' '}
                every practice run is on stuntman&apos;s{' '}
                <a href={`https://stuntmanhq.xyz/a/${result.account}`} target="_blank" rel="noopener noreferrer">
                  public record
                </a>
                .
              </>
            )}
          </p>
        </div>
      )}

      <div className="sim-foot">
        <a className="pill pill-dim" href="https://stuntmanhq.xyz" target="_blank" rel="noopener noreferrer">
          powered by stuntman
        </a>
        {SIM_MOCK && <span className="pill pill-dim">fixtures · offline</span>}
      </div>
    </section>
  );
}
