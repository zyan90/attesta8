'use client';

// The v4 micro-block backdrop: a smooth atmospheric gradient with a soft rising mist, quantized with 4x4 Bayer
// ordered dithering into the exact Light or Dark palette and drawn as 5px CSS cells with a 0.5px darkened
// hairline gutter. Drawn once per size or theme change into a canvas (no animation loop, so it is static under
// prefers-reduced-motion too). Decorative only: aria-hidden and pointer-events: none, never over UI text.
import { useEffect, useRef } from 'react';
import { useTheme, type Theme } from '@/lib/theme';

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

function draw(canvas: HTMLCanvasElement, cssW: number, cssH: number, theme: Theme, variant: Variant) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.max(1, Math.round(cssW * dpr));
  const H = Math.max(1, Math.round(cssH * dpr));
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const ramp = (theme === 'light' ? LIGHT_RAMP : DARK_RAMP).map(hex);
  const cell = CELL * dpr;
  const gut = GUTTER * dpr; // 1 device px at 2x; at 1x a half-strength 1px line
  const gutPx = Math.max(1, Math.round(gut));
  const gutMix = Math.min(1, gut);
  const dark = GUTTER_DARKEN[theme];
  const img = ctx.createImageData(W, H);
  const px = img.data;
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
  ctx.putImageData(img, 0, 0);
}

export function MicroBlockBackdrop({ variant }: { variant: Variant }) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { theme } = useTheme();

  useEffect(() => {
    const el = box.current;
    const c = canvas.current;
    if (!el || !c || !theme) return;
    let w = 0;
    let h = 0;
    let frame = 0;
    const redraw = () => {
      const r = el.getBoundingClientRect();
      const nw = Math.round(r.width);
      const nh = Math.round(r.height);
      if (nw === w && nh === h) return;
      w = nw;
      h = nh;
      draw(c, w, h, theme, variant);
    };
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(redraw);
    });
    ro.observe(el);
    redraw();
    return () => {
      ro.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [theme, variant]);

  return (
    <div ref={box} className={`mbd mbd-${variant}`} aria-hidden="true">
      <canvas ref={canvas} />
      <div className="mbd-grain" />
    </div>
  );
}
