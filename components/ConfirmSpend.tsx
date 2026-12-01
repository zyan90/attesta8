'use client';

import type { ApiPreview } from '@/lib/api';

/** The mandatory spend preview: what you will pay, and anything your policy blocks. */
export function ConfirmSpend({ pv, simulated, onConfirm, onCancel, confirmText }: { pv: ApiPreview; simulated: boolean; onConfirm: () => void; onCancel: () => void; confirmText?: string }) {
  return (
    <div className="sunk confirm" role="dialog" aria-label="Confirm spend">
      <span className="label">Confirm {pv.action === 'close' ? 'stop' : 'spend'}</span>
      <p className="c-sum">{pv.summary}</p>
      {pv.line_items && (
        <div className="c-total">
          <span>Total</span>
          <b className="num">{pv.line_items.totalUsdg} USDG</b>
        </div>
      )}
      {pv.action !== 'close' && <p className="c-cap">Most at risk at once: {pv.max_exposure_usdg} USDG · Jobs are capped at $1,000.</p>}
      {!pv.allowed && (
        <ul className="c-deny" role="alert">
          {pv.denials.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      )}
      <div className="c-btns">
        <button type="button" className="btn" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" className="btn btn-primary" onClick={onConfirm} disabled={!pv.allowed}>
          {confirmText ?? (simulated ? 'Confirm (simulated)' : 'Confirm and sign')}
        </button>
      </div>
    </div>
  );
}
