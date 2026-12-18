import { type BrowserContext, chromium, expect, type Page, test } from '@playwright/test';
import { resolve } from 'node:path';

const EXT = resolve(import.meta.dirname, '../../dist-e2e/chrome-mv3');
const PAGE = 'http://127.0.0.1:4173/generic/product.html';
const BADGES = 'hourtag-badge:not([data-tooltip])';

let ctx: BrowserContext;
let extId: string;

test.beforeAll(async () => {
  ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
  extId = new URL(sw.url()).host;
  await savePay('100'); // AED 100 an hour makes the maths easy
});

test.afterAll(async () => {
  await ctx?.close();
});

async function savePay(amount: string) {
  const page = await ctx.newPage();
  await page.goto(`chrome-extension://${extId}/options.html`);
  await page.selectOption('#currency', 'AED');
  await page.click('#tab-exact');
  await page.fill('#amount', amount);
  await page.selectOption('#period', 'hour');
  await page.click('#save');
  await expect(page.locator('#saved')).toContainText('Saved');
  await page.close();
}

async function badgeLabel(page: Page, selector: string) {
  return page.locator(`${selector} + hourtag-badge`).getAttribute('aria-label');
}

test('welcome page opens on install', async () => {
  await expect
    .poll(() => ctx.pages().some((p) => p.url().includes('options.html?welcome=1')))
    .toBe(true);
});

test('badges appear on current prices only, with the right hours', async () => {
  const page = await ctx.newPage();
  await page.goto(PAGE);
  await expect(page.locator(BADGES)).toHaveCount(7);
  expect(await badgeLabel(page, '#main-price')).toContain('6h 59m of work'); // AED 699 / 100
  await expect(page.locator('#main-price + hourtag-badge')).toHaveAttribute('data-main', '');
  await expect(page.locator('hourtag-badge[data-main]')).toHaveCount(1);
  await expect(page.locator('#old-price + hourtag-badge')).toHaveCount(0);
  await expect(page.locator('#saving + hourtag-badge')).toHaveCount(0);
  await expect(page.locator('#c7 hourtag-badge')).toHaveCount(0);
  await expect(page.locator('#c6 hourtag-badge')).toHaveAttribute('data-theme', 'dark');

  // Tooltip with the maths on hover.
  await page.hover('#main-price + hourtag-badge');
  await expect(page.locator('hourtag-badge[data-tooltip]')).toBeVisible();
  await page.close();
});

test('the reality line moves to the biggest copy of the main price', async () => {
  const page = await ctx.newPage();
  await page.goto(PAGE);
  await expect(page.locator('#main-price + hourtag-badge')).toHaveAttribute('data-main', '');
  // A carousel shows the same price in small type later: the main price keeps the line.
  await page.evaluate(() => {
    document.getElementById('dynamic')!.innerHTML =
      '<div class="card" id="c9" style="font-size:11px"><div>Same jacket</div><div class="p">AED 699</div></div>';
  });
  await expect(page.locator('#c9 hourtag-badge')).toHaveCount(1);
  await expect(page.locator('hourtag-badge[data-main]')).toHaveCount(1);
  await expect(page.locator('#main-price + hourtag-badge')).toHaveAttribute('data-main', '');

  // A bigger copy rendered later (single-page apps) takes the line over.
  await page.evaluate(() => {
    const hero = document.createElement('div');
    hero.innerHTML = '<span id="hero" style="font-size:48px">AED 699.00</span>';
    document.getElementById('dynamic')!.append(hero);
  });
  await expect(page.locator('#dynamic hourtag-badge')).toHaveCount(2);
  await expect(page.locator('#main-price + hourtag-badge')).not.toHaveAttribute('data-main');
  await expect(page.locator('hourtag-badge[data-main]')).toHaveCount(1);
  await page.close();
});

test('keeps up with page changes', async () => {
  const page = await ctx.newPage();
  await page.goto(PAGE);
  await expect(page.locator(BADGES)).toHaveCount(7);
  await page.evaluate(() => {
    document.getElementById('dynamic')!.innerHTML =
      '<div class="card" id="c8"><div>Late</div><div class="p">AED 250</div></div>';
    document.querySelector('#c1 .p')!.textContent = 'AED 300';
  });
  await expect(page.locator('#c8 hourtag-badge')).toHaveCount(1);
  await expect(page.locator('#c1 hourtag-badge')).toHaveAttribute('aria-label', /^3h of work/);
  await page.close();
});

test('settings apply live: new pay and hide badges', async () => {
  const page = await ctx.newPage();
  await page.goto(PAGE);
  await expect(page.locator(BADGES)).toHaveCount(7);

  await savePay('50');
  await expect(page.locator('#main-price + hourtag-badge')).toHaveAttribute(
    'aria-label',
    /^13h 59m of work/,
  );

  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await popup.click('label:has(#badges-on)');
  await expect(page.locator(BADGES)).toHaveCount(0);
  await popup.click('label:has(#badges-on)');
  await expect(page.locator(BADGES)).toHaveCount(7);
  await popup.close();
  await page.close();
  await savePay('100');
});

test('registers the content script for sites the user has granted', async () => {
  const sw = ctx.serviceWorkers()[0]!;
  const ids = await sw.evaluate(async () => {
    type Scripting = { getRegisteredContentScripts(): Promise<Array<{ matches?: string[] }>> };
    const api = (globalThis as unknown as { chrome: { scripting: Scripting } }).chrome;
    return (await api.scripting.getRegisteredContentScripts()).map((s) => s.matches ?? []);
  });
  // The test build grants localhost, so it shows up as a user-granted site.
  expect(ids.flat()).toEqual(expect.arrayContaining(['http://127.0.0.1/*']));
});

test('tallies the week and makes a share card', async () => {
  const page = await ctx.newPage();
  await page.goto(PAGE);
  await expect(page.locator(BADGES)).toHaveCount(7);
  await page.close({ runBeforeUnload: true }); // pagehide hands the batch over

  const popup = await ctx.newPage();
  await popup.goto(`chrome-extension://${extId}/popup.html`);
  await expect(popup.locator('#week')).toBeVisible();
  await expect(popup.locator('#week-hours')).toHaveText(/\d+ (hours?|minutes?)/);
  await expect(popup.locator('#week-top')).toContainText('Priciest look: AED');

  // Theme picker applies at once.
  await popup.click('.seg label:has(input[value="dark"])');
  await expect(popup.locator('html')).toHaveAttribute('data-theme', 'dark');
  await popup.click('.seg label:has(input[value="auto"])');
  await expect(popup.locator('html')).not.toHaveAttribute('data-theme');
  await popup.close();

  const share = await ctx.newPage();
  await share.goto(`chrome-extension://${extId}/share.html`);
  await expect(share.locator('#card-text')).toContainText('I looked at');
  await expect(share.locator('#card-text')).not.toContainText('AED');
  const painted = await share.locator('#card').evaluate((c: HTMLCanvasElement) => {
    const px = c.getContext('2d')!.getImageData(600, 300, 1, 1).data;
    return px[3]! > 0;
  });
  expect(painted).toBe(true);
  await share.close();
});
