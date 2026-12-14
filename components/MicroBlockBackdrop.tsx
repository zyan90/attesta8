'use client';

// The v4 micro-block backdrop: a smooth atmospheric gradient with a soft rising mist, quantized with 4x4 Bayer
// ordered dithering into the exact Light or Dark palette and drawn as 5px CSS cells with a 0.5px darkened
// hairline gutter. Drawn once per size or theme change into a canvas (no animation loop, so it is static under
// prefers-reduced-motion too). Decorative only: aria-hidden and pointer-events: none, never over UI text.
import { useEffect, useRef } from 'react';
import { useTheme, type Theme } from '@/lib/theme';
import { paintBlocks, type Variant } from '@/lib/microblock';

function draw(canvas: HTMLCanvasElement, cssW: number, cssH: number, theme: Theme, variant: Variant) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = Math.max(1, Math.round(cssW * dpr));
  const H = Math.max(1, Math.round(cssH * dpr));
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const img = ctx.createImageData(W, H);
  paintBlocks(img.data, W, H, theme, variant, dpr);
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
