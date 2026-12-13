// Icons copied from the design HTML.

export function Mark({ size }: { size?: number }) {
  return (
    <svg viewBox="0 0 26 30" width={size} height={size ? (size * 30) / 26 : undefined} aria-hidden="true">
      <path d="M13 1.5c.9 0 1.6.5 2.1 1.3l10.2 22.3c.7 1.6-.4 3.4-2.2 3.4H2.9c-1.8 0-2.9-1.8-2.2-3.4L10.9 2.8c.5-.8 1.2-1.3 2.1-1.3z" fill="currentColor" />
      <circle cx="13" cy="17.2" r="3.4" fill="var(--mark-eye, #0C0909)" />
    </svg>
  );
}

export function ChipIcon({ size }: { size?: number }) {
  const style = size ? { width: size, height: size } : undefined;
  return (
    <span className="chip" style={style}>
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
        <rect x="3.5" y="3.5" width="9" height="9" rx="2" />
        <path d="M6 1.5v2M10 1.5v2M6 12.5v2M10 12.5v2M1.5 6h2M1.5 10h2M12.5 6h2M12.5 10h2" />
      </svg>
    </span>
  );
}

export function WalletIcon() {
  return (
    <span className="chip" style={{ width: 36, height: 36 }}>
      <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
        <rect x="2" y="4" width="12" height="9" rx="2" />
        <path d="M10 8.5h2.5" />
      </svg>
    </span>
  );
}

export function ShieldIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" aria-hidden="true">
      <path d="M8 1.5l5 2v4c0 3.2-2.2 5.6-5 7-2.8-1.4-5-3.8-5-7v-4z" />
    </svg>
  );
}
