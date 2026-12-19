import { expect, test } from '@playwright/test';

// The landing page demo (dist-site, built with npm run site:build). Runs the extension's own code.
const SITE = 'http://127.0.0.1:4174/';

test('the landing page demo shows hours and follows the pay picked', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto(SITE);

  await page.selectOption('#currency', 'AED');
  await page.fill('#exact', '13866'); // AED 80 an hour at 40h a week
  const main = page.locator('.featured hourtag-badge');
  await expect(main).toHaveAttribute('aria-label', /^(54h 59m|55h) of work/); // AED 4,399 at about AED 80/h
  await expect(main).toHaveAttribute('data-main', '');
  await expect(page.locator('.was hourtag-badge, .was + hourtag-badge')).toHaveCount(0);
  await expect(page.locator('#grid hourtag-badge')).toHaveCount(8);

  await page.fill('#try', 'AED 899');
  await expect(page.locator('#try-out')).toContainText('11h 14m of work');

  // Picking a band clears the exact pay and changes the hours.
  await page.locator('.chip', { hasText: 'AED 35K' }).click();
  await expect(main).not.toHaveAttribute('aria-label', /^(54h 59m|55h) of work/);

  // No requests leave the page's own origin.
  expect(requests.filter((u) => !u.startsWith(SITE) && !u.startsWith('data:'))).toEqual([]);
  expect(errors).toEqual([]);
});

test('the privacy page is built from docs/privacy.md', async ({ page }) => {
  await page.goto(`${SITE}privacy.html`);
  await expect(page.locator('h1')).toHaveText('HourTag privacy policy');
  await expect(page.locator('main')).toContainText('No analytics, tracking or advertising.');
});
