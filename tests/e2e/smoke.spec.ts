// Every route renders with its heading, the footer links, no console errors, and no horizontal scroll.
import { expect, test } from '@playwright/test';

const ROUTES: { path: string; heading: RegExp }[] = [
  { path: '/', heading: /./ },
  { path: '/marketplace', heading: /./ },
  { path: '/book', heading: /./ },
  { path: '/jobs/sample', heading: /Job/ },
  { path: '/providers', heading: /List your H100 and H200 GPUs/ },
  { path: '/docs', heading: /./ },
  { path: '/trust', heading: /Trust/ },
  { path: '/terms', heading: /Terms of use/ },
  { path: '/privacy', heading: /Privacy/ },
];

for (const r of ROUTES) {
  test(`${r.path} renders`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    const res = await page.goto(r.path);
    expect(res?.status(), 'HTTP status').toBeLessThan(400);
    await expect(page.locator('h1').first()).toHaveText(r.heading);
    const footer = page.getByRole('navigation', { name: 'Footer' });
    for (const name of ['Docs', 'Trust', 'Terms', 'Privacy', 'GitHub', 'X']) await expect(footer.getByRole('link', { name, exact: true })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, 'no horizontal scroll').toBeLessThanOrEqual(1);
    expect(errors, 'console errors').toEqual([]);
  });
}

test('legal pages carry the draft banner', async ({ page }) => {
  for (const p of ['/terms', '/privacy']) {
    await page.goto(p);
    await expect(page.getByRole('note')).toContainText('Draft, pending legal review');
  }
});

test('sample data is labelled on data pages', async ({ page }) => {
  for (const p of ['/marketplace', '/book', '/providers']) {
    await page.goto(p);
    await expect(page.getByText(/Sample data/).first()).toBeVisible();
  }
});
