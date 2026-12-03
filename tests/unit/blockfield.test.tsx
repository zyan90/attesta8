// The hero block gradient: only ramp steps, dark where text sits, bright only at the bottom, shimmer off
// under reduced motion, and no canvas.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { render } from '@testing-library/react';
import { BlockField, blockStep } from '@/components/BlockField';

describe('BlockField', () => {
  const cols = 48;
  const rows = 16;
  const steps = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, c) => blockStep(c, r, cols, rows)));

  it('uses only the six ramp steps and keeps the upper half in the two darkest', () => {
    for (const row of steps) for (const s of row) expect([0, 1, 2, 3, 4, 5]).toContain(s);
    for (const row of steps.slice(0, rows / 2)) expect(Math.max(...row)).toBeLessThanOrEqual(1);
    expect(Math.max(...steps[rows - 1]!)).toBe(5);
  });

  it('renders hidden from assistive tech, as plain elements (no canvas)', () => {
    const { container } = render(<BlockField cols={8} rows={4} />);
    const root = container.firstElementChild!;
    expect(root).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelectorAll('i')).toHaveLength(32);
    expect(container.querySelector('canvas')).toBeNull();
  });

  it('turns the shimmer off for reduced motion', () => {
    const css = readFileSync('app/base.css', 'utf8');
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*\.blockfield-shimmer\s*\{[^}]*animation: none/);
  });
});
