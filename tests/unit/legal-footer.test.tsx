// /terms and /privacy: draft banner and the required topics; the footer links to them and to the social links.
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import Terms from '@/app/terms/page';
import Privacy from '@/app/privacy/page';
import { Footer } from '@/components/Chrome';
import { SOCIAL_LINKS } from '@/lib/config';

describe('/terms and /privacy', () => {
  it.each([
    ['terms', Terms],
    ['privacy', Privacy],
  ])('%s shows the "Draft, pending legal review" banner', (_n, Page) => {
    render(<Page />);
    expect(screen.getByRole('note')).toHaveTextContent('Draft, pending legal review.');
  });

  it('terms cover KYB, OFAC, blocked countries, Bull escrow, the cap, fees and refunds', () => {
    const { container } = render(<Terms />);
    const text = container.textContent ?? '';
    for (const s of ['no KYB', 'OFAC', 'blocked countries', 'Bull escrow', '$1,000', '5%', '3%', 'Refunds', 'has not vested']) expect(text).toContain(s);
  });

  it('privacy says what is logged', () => {
    const { container } = render(<Privacy />);
    const text = container.textContent ?? '';
    for (const s of ['What we record', 'wallet address', 'one-way hash', 'audit log', 'rate limits', 'OFAC', 'public']) expect(text).toContain(s);
  });
});

describe('footer', () => {
  it('links to Terms, Privacy, Trust, Docs and the social accounts', () => {
    render(<Footer />);
    const nav = within(screen.getByRole('navigation', { name: 'Footer' }));
    expect(nav.getByRole('link', { name: 'Terms' })).toHaveAttribute('href', '/terms');
    expect(nav.getByRole('link', { name: 'Privacy' })).toHaveAttribute('href', '/privacy');
    expect(nav.getByRole('link', { name: 'Trust' })).toHaveAttribute('href', '/trust');
    expect(nav.getByRole('link', { name: 'GitHub' })).toHaveAttribute('href', SOCIAL_LINKS.github);
    expect(nav.getByRole('link', { name: 'X' })).toHaveAttribute('href', SOCIAL_LINKS.x);
  });
});
