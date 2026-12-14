// The v4 micro-block backdrop, as pure functions: the brightness field, the palette ramps and the dithered
// cell painter. components/MicroBlockBackdrop.tsx draws it into a canvas; app/opengraph-image.tsx into a PNG.
import type { Theme } from './theme';

export const LIGHT_RAMP = ['#C22C20', '#CB3023', '#D7372A', '#DD4637', '#E35B4B', '#E96D5C', '#EE7C6B', '#F08F7E', '#F2A092', '#F2B3A3', '#E9B3A4', '#DE9A8A', '#E2A596', '#EBCBBD', '#F0D5C9', '#F7E2D8', '#F4EEE3', '#FAF7F2', '#FFFDF9'];
export const DARK_RAMP = ['#0C0909', '#100B0A', '#140D0C', '#161010', '#1A100E', '#1E0C0A', '#211514', '#280C0A', '#281714', '#33201C', '#3C100C', '#3E2520', '#4A2823', '#50140F', '#64180F', '#781C16', '#9A2219', '#B52A1F', '#D7372A', '#E35B4B'];

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const CELL = 5; // CSS px
const GUTTER = 0.5; // CSS px
const GUTTER_DARKEN: Record<Theme, number> = { light: 0.9, dark: 0.78 };

export type Variant = 'hero' | 'subpage';

const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Mist ridge (0 top .. 1 bottom): higher at the sides, dipping in the middle where the window rises. */
function ridge(u: number) {
  const d = (u - 0.5) * 2;
  return 0.5 + 0.2 * (1 - d * d) + 0.025 * Math.sin(u * 9.1 + 0.6) + 0.015 * Math.sin(u * 23.7);
}

/**
 * Brightness 0..1 at (u, v), u across and v down. Hero, light: deep red above (the headline sits there) with
 * cream mist rising from below. Hero, dark: near-black above and below, with a red glow along the mist line.
 * Subpage: a quiet band that is strongest at the top.
 */
export function field(variant: Variant, theme: Theme, u: number, v: number): number {
  const centre = 1 - Math.min(1, Math.abs(u - 0.5) * 2);
  if (variant === 'subpage') {
    const band = Math.pow(1 - v, 1.4) * (0.55 + 0.25 * Math.sin(u * 6.3 + 1.2) + 0.2 * centre);
    return Math.min(1, Math.max(0, band));
  }
  const r = ridge(u);
  // the headline zone stays in the darkest steps
  const cap = v < r - 0.12 ? 0.05 : 1;
  if (theme === 'light') {
    const mist = smooth(r - 0.1, r + 0.14, v);
    return Math.min(cap, Math.max(0, 0.04 * v + 0.96 * mist));
  }
  const glow = Math.exp(-(((v - r) / 0.11) ** 2)) * (0.7 + 0.3 * centre);
  const under = v > r ? 0.22 * smooth(r, r + 0.3, v) * (1 - smooth(0.85, 1, v) * 0.5) : 0;
  return Math.min(cap, Math.max(0, glow * 0.95 + under));
}

/** Palette index for a brightness: light mode climbs from deep red to cream, dark from near-black to red. */
export function rampIndex(theme: Theme, variant: Variant, b: number): number {
  const ramp = theme === 'light' ? LIGHT_RAMP : DARK_RAMP;
  if (variant === 'subpage') {
    // light: cream down to soft pink at the top; dark: near-black up to deep red
    return theme === 'light' ? 16 - b * 6.5 : b * 10;
  }
  return b * (ramp.length - 1);
}

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Paints the backdrop into an RGBA buffer of W x H device pixels: 5px cells (times `scale`), Bayer-dithered
 * between neighbouring palette steps, with a darkened hairline gutter. Shared by the canvas and the OG image.
 */
export function paintBlocks(px: Uint8ClampedArray | Uint8Array, W: number, H: number, theme: Theme, variant: Variant, scale: number) {
  const ramp = (theme === 'light' ? LIGHT_RAMP : DARK_RAMP).map(hex);
  const cell = CELL * scale;
  const gut = GUTTER * scale; // 1 device px at 2x; at 1x a half-strength 1px line
  const gutPx = Math.max(1, Math.round(gut));
  const gutMix = Math.min(1, gut);
  const dark = GUTTER_DARKEN[theme];
  const cols = Math.ceil(W / cell);
  const rows = Math.ceil(H / cell);
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      const u = (cx + 0.5) / cols;
      const v = (cy + 0.5) / rows;
      const idx = Math.min(ramp.length - 1, Math.max(0, rampIndex(theme, variant, field(variant, theme, u, v))));
      const base = Math.floor(idx);
      const t = (BAYER[(cy & 3) * 4 + (cx & 3)] + 0.5) / 16;
      const [r, g, b] = ramp[Math.min(ramp.length - 1, idx - base > t ? base + 1 : base)];
      const x0 = Math.round(cx * cell);
      const y0 = Math.round(cy * cell);
      const x1 = Math.min(W, Math.round((cx + 1) * cell));
      const y1 = Math.min(H, Math.round((cy + 1) * cell));
      for (let y = y0; y < y1; y++) {
        const gy = y >= y1 - gutPx;
        for (let x = x0; x < x1; x++) {
          const k = gy || x >= x1 - gutPx ? 1 - (1 - dark) * gutMix : 1;
          const o = (y * W + x) * 4;
          px[o] = r * k;
          px[o + 1] = g * k;
          px[o + 2] = b * k;
          px[o + 3] = 255;
        }
      }
    }
  }
}
