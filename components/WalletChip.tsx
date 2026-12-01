'use client';

import { useEffect, useRef, useState } from 'react';
import { CHAIN } from '@/lib/chain';
import { shortAddr, useSession } from '@/lib/session';

export function WalletChip() {
  const s = useSession();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  if (!s.connected) {
    return (
      <div className="wallet-wrap" ref={box}>
        <button
          type="button"
          className="wallet-chip"
          aria-expanded={open}
          onClick={() => (s.canWalletConnect ? setOpen((o) => !o) : s.connect('browser').catch(() => setOpen(true)))}
          disabled={!!s.busy}
        >
          {s.busy ? 'Check your wallet…' : 'Connect wallet'}
        </button>
        {open && (s.canWalletConnect || s.error) && (
          <div className="card wallet-menu" role="dialog" aria-label="Connect a wallet">
            {s.canWalletConnect && (
              <>
                <div className="label">Connect a wallet</div>
                <button type="button" className="btn btn-sm btn-block wm-opt" disabled={!!s.busy} onClick={() => s.connect('browser').then(() => setOpen(false), () => {})}>
                  Browser wallet
                  <small>MetaMask, Rabby, Coinbase Wallet</small>
                </button>
                <button type="button" className="btn btn-sm btn-block wm-opt" disabled={!!s.busy} onClick={() => (setOpen(false), s.connect('walletconnect').catch(() => setOpen(true)))}>
                  WalletConnect
                  <small>Scan a QR code with your phone wallet</small>
                </button>
              </>
            )}
            {s.error && <p className="wm-error">{s.error}</p>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="wallet-wrap" ref={box}>
      <button type="button" className="wallet-chip" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span className={`dot${s.wrongChain ? ' red' : ''}`}></span>
        {shortAddr(s.address)}
      </button>
      {open && (
        <div className="card wallet-menu" role="dialog" aria-label="Wallet">
          <div className="label">Wallet</div>
          <div className="wm-addr mono">{s.address}</div>
          <div className="wm-row">
            <span>Network</span>
            {s.wrongChain ? (
              <button type="button" className="btn btn-sm btn-primary" onClick={() => s.switchChain().catch(() => {})}>
                Switch to {CHAIN.name}
              </button>
            ) : (
              <span className="pill">
                <span className="dot"></span>
                {CHAIN.name}
              </span>
            )}
          </div>
          <div className="wm-row">
            <span>Attesta</span>
            {s.apiKey ? (
              <span className="pill">
                <span className="dot"></span>Signed in
              </span>
            ) : (
              <button type="button" className="btn btn-sm" onClick={() => s.signIn().catch(() => {})} disabled={!!s.busy}>
                Sign in
              </button>
            )}
          </div>
          {s.busy && <p className="wm-note">{s.busy}…</p>}
          {s.error && <p className="wm-error">{s.error}</p>}
          <button type="button" className="btn btn-sm btn-block" onClick={() => (s.disconnect(), setOpen(false))}>
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}
