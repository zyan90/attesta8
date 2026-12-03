// Hard-edged block gradient for the hero: a CSS grid of square blocks (24-40 px) coloured from the Attesta
// ramp in horizontal bands that brighten towards the bottom, with a little per-block variation, a grain
// overlay and an optional shimmer (off under prefers-reduced-motion). Rendered on the server: no canvas,
// no WebGL, no client JavaScript. The colours live in CSS (.blk-0 … .blk-5) so the markup stays small.
//
// Contrast: the two darkest steps (#0C0909, #280C0A) fill the top of the field, where text sits; the bright
// steps (#D7372A, #EC7862, #F6D6C8) only appear in the bottom rows, under no text.

/** Deterministic 0..1 noise for a cell, so server and client agree and every visit looks the same. */
function noise(c: number, r: number) {
  let x = (c * 374761393 + r * 668265263) ^ 0x5bd1e995;
  x = Math.imul(x ^ (x >>> 13), 1274126177);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967295;
}

/** Ramp step (0 = #0C0909 … 5 = #F6D6C8) for the block at column c, row r. */
export function blockStep(c: number, r: number, cols: number, rows: number): number {
  const depth = r / (rows - 1); // 0 top, 1 bottom
  const centre = 1 - Math.abs(c / (cols - 1) - 0.5) * 2; // 1 in the middle, 0 at the edges
  const base = Math.pow(depth, 1.7) * 5.4 * (0.55 + 0.45 * centre);
  const n = noise(c, r);
  const jitter = n < 0.16 ? -1 : n > 0.86 ? 1 : 0;
  const step = Math.floor(base) + jitter;
  // keep the upper half of the field in the two darkest steps (text sits there)
  const cap = depth < 0.5 ? 1 : 5;
  return Math.max(0, Math.min(cap, step));
}

export function BlockField({ cols = 48, rows = 16, className = '' }: { cols?: number; rows?: number; className?: string }) {
  const cells: number[] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push(blockStep(c, r, cols, rows));
  return (
    <div className={`blockfield ${className}`} aria-hidden="true">
      <div className="blockfield-grid" style={{ ['--cols' as string]: cols }}>
        {cells.map((s, i) => (
          <i key={i} className={`blk-${s}`} />
        ))}
      </div>
      <div className="blockfield-grain" />
      <div className="blockfield-shimmer" />
    </div>
  );
}
