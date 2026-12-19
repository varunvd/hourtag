/* global chrome -- used inside sw.evaluate(), which runs in the extension service worker */
// Renders the launch images into marketing/ (and the site's social image into site/public/og.png).
// Everything comes from this repo: the built landing page demo and the test build of the extension,
// with made-up sample stats. No other brands' logos or pages.
// Run: npm run marketing   (builds the site and the test extension first)
import { createReadStream, existsSync, statSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { chromium } from '@playwright/test';

const root = join(import.meta.dirname, '..');
const OUT = join(root, 'marketing');
const SITE = join(root, 'dist-site');
const EXT = join(root, 'dist-e2e/chrome-mv3');
for (const dir of [SITE, EXT]) {
  if (!existsSync(dir))
    throw new Error(`Missing ${dir}: run npm run site:build and npm run build:e2e`);
}
await mkdir(join(OUT, 'gallery'), { recursive: true });
await mkdir(join(OUT, 'store'), { recursive: true });

// --- Serve the built site locally -------------------------------------------------------------
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};
const server = createServer((req, res) => {
  let path = normalize(
    join(SITE, decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname)),
  );
  if (path.endsWith('/')) path += 'index.html';
  if (!path.startsWith(SITE) || !existsSync(path) || !statSync(path).isFile())
    return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' });
  createReadStream(path).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const SITE_URL = `http://127.0.0.1:${server.address().port}/`;

const b64 = (buf) => `data:image/png;base64,${Buffer.from(buf).toString('base64')}`;
const logoSvg = await readFile(join(root, 'public/logo.svg'), 'utf8');
const LOGO = `data:image/svg+xml;base64,${Buffer.from(logoSvg).toString('base64')}`;

// --- 1. Shots from the landing-page demo ------------------------------------------------------
const browser = await chromium.launch();
const shots = {};
{
  const page = await browser.newPage({
    viewport: { width: 880, height: 1000 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: 'en-AE',
  });
  await page.goto(SITE_URL);
  await page.locator('.shop').scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const shop = await page.locator('.shop').boundingBox();
  // The featured product and the first row of the grid.
  const row = await page.locator('#grid .product').nth(3).boundingBox();
  shots.shop = await page.screenshot({
    clip: { x: shop.x, y: shop.y, width: shop.width, height: row.y + row.height + 24 - shop.y },
  });
  // The tooltip on the main price, with some of the page around it.
  await page.locator('.featured hourtag-badge').hover();
  await page.waitForTimeout(250);
  const text = await page.locator('.featured > div:last-child').boundingBox();
  shots.tooltip = await page.screenshot({
    clip: {
      x: text.x - 24,
      y: text.y - 20,
      width: Math.min(560, text.width + 48),
      height: text.height + 150,
    },
  });
  await page.close();
}

// --- 2. Shots from the extension (test build), with made-up sample stats -----------------------
{
  const ctx = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    deviceScaleFactor: 2,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  const sw = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent('serviceworker'));
  const id = new URL(sw.url()).host;
  await sw.evaluate(async () => {
    const key = (n) => {
      const d = new Date();
      d.setDate(d.getDate() - n);
      const p = (x) => String(x).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    };
    const days = {};
    [38, 22, 51, 12, 44, 30, 17].forEach((h, i) => {
      days[key(i)] = {
        hours: h,
        count: 40 + i * 7,
        top: { hours: i === 2 ? 84 : 9, price: 'AED 6,999', site: 'shop.example' },
      };
    });
    [30, 25, 20, 33, 18, 26, 25].forEach((h, i) => (days[key(i + 7)] = { hours: h, count: 30 }));
    await chrome.storage.local.set({
      pay: { mode: 'band', currency: 'AED', bandIndex: 2 },
      stats: { days },
    });
  });

  const popup = await ctx.newPage();
  await popup.setViewportSize({ width: 320, height: 600 });
  await popup.emulateMedia({ colorScheme: 'light' });
  await popup.goto(`chrome-extension://${id}/popup.html`);
  await popup.waitForTimeout(300);
  shots.popup = await popup.locator('main').screenshot();
  await popup.close();

  const options = await ctx.newPage();
  await options.setViewportSize({ width: 760, height: 1000 });
  await options.emulateMedia({ colorScheme: 'light' });
  await options.goto(`chrome-extension://${id}/options.html`);
  await options.waitForTimeout(300);
  const card = await options.locator('main').boundingBox();
  shots.options = await options.screenshot({
    clip: { x: card.x, y: card.y, width: card.width, height: Math.min(card.height, 590) },
  });
  await options.close();

  const share = await ctx.newPage();
  await share.goto(`chrome-extension://${id}/share.html`);
  await share.waitForTimeout(400);
  const data = await share.locator('#card').evaluate((c) => c.toDataURL('image/png'));
  shots.card = Buffer.from(data.split(',')[1], 'base64');
  await share.close();
  await ctx.close();
}

// --- 3. Compose ---------------------------------------------------------------------------------
const FONT = `ui-sans-serif, system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif`;
const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; }
  html, body { width: 100%; height: 100%; }
  body { font-family: ${FONT}; color: #16181d; -webkit-font-smoothing: antialiased; }
  .slide { width: 100%; height: 100%; display: grid; grid-template-columns: 0.9fr 1.1fr; gap: 56px; align-items: center;
    padding: 64px 72px; background: linear-gradient(135deg, #f0fdfa, #ffffff 55%); position: relative; overflow: hidden; }
  .slide.dark { background: linear-gradient(135deg, #0a3532, #0f766e); color: #fff; }
  .brand { position: absolute; top: 40px; left: 72px; display: flex; gap: 10px; align-items: center; font-weight: 800; font-size: 22px; }
  .brand img { width: 36px; height: 36px; }
  .eyebrow { color: #0f766e; font-weight: 800; font-size: 17px; letter-spacing: .08em; text-transform: uppercase; margin-bottom: 18px; }
  .dark .eyebrow { color: #fbbf24; }
  h1 { font-size: 58px; line-height: 1.05; letter-spacing: -0.02em; margin-bottom: 22px; }
  h1 em { font-style: normal; color: #0f766e; }
  .dark h1 em { color: #5eead4; }
  p { font-size: 23px; line-height: 1.45; color: #4b5563; }
  .dark p { color: #ccfbf1; }
  .shot { justify-self: center; max-width: 100%; max-height: 100%; border-radius: 18px; box-shadow: 0 30px 70px rgb(15 50 48 / 22%);
    border: 1px solid #e3e6ea; background: #fff; }
  .stack { position: relative; justify-self: center; }
  ul { list-style: none; padding: 0; display: grid; gap: 18px; font-size: 27px; font-weight: 600; }
  li::before { content: '✓'; color: #fbbf24; margin-right: 14px; font-weight: 900; }
`;

function slide({ eyebrow, title, body, image, dark = false, extra = '' }) {
  return `<!doctype html><html><head><style>${BASE_CSS}${extra}</style></head><body>
    <div class="slide ${dark ? 'dark' : ''}">
      <div class="brand"><img src="${LOGO}" alt=""><span>HourTag</span></div>
      <div><div class="eyebrow">${eyebrow}</div><h1>${title}</h1><p>${body}</p></div>
      ${image}
    </div></body></html>`;
}

const SLIDES = [
  {
    name: '1-hours',
    eyebrow: 'Free browser extension',
    title: 'See every price in <em>hours of your life</em>.',
    body: 'A small badge next to each price shows how long you’d work to pay for it.',
    image: `<img class="shot" style="width:680px" src="${b64(shots.shop)}">`,
  },
  {
    name: '2-maths',
    eyebrow: 'Hover for the maths',
    title: 'Big prices in <em>days and weeks</em>.',
    body: 'Price, exchange rate and your hourly take, worked out on your device. Plus a reality check: “that’s 6 days of alarm clocks.”',
    image: `<img class="shot" style="width:600px" src="${b64(shots.tooltip)}">`,
  },
  {
    name: '3-setup',
    eyebrow: '20-second setup',
    title: 'A rough pay range <em>is enough</em>.',
    body: 'No salary typing needed. Or enter exact hourly, monthly or yearly pay, your hours and tax. Any currency.',
    image: `<img class="shot" style="width:520px" src="${b64(shots.options)}">`,
  },
  {
    name: '4-week',
    eyebrow: 'Your week in hours',
    title: '“You looked at <em>214 hours</em> of stuff.”',
    body: 'A private weekly tally in the toolbar, and a card to share that shows hours only: no prices, no pay.',
    image: `<div class="stack" style="width:640px;height:520px">
      <img class="shot" style="position:absolute;left:0;top:40px;width:500px" src="${b64(shots.card)}">
      <img class="shot" style="position:absolute;right:0;top:70px;width:230px" src="${b64(shots.popup)}"></div>`,
  },
  {
    name: '5-private',
    dark: true,
    eyebrow: 'Private by design',
    title: 'Your pay <em>never leaves</em> your browser.',
    body: 'Open source, MIT licensed. Works on Amazon, noon, eBay and Etsy, and any shop you switch on.',
    image: `<ul><li>No account</li><li>No analytics or tracking</li><li>No ads, no data to sell</li><li>No remote code</li><li>Settings stay on your device</li></ul>`,
  },
];

const page = await browser.newPage({ deviceScaleFactor: 1 });
async function render(html, width, height, file, { transparent = false } = {}) {
  await page.setViewportSize({ width, height });
  await page.setContent(html);
  await page.evaluate(() =>
    Promise.all([...document.images].map((i) => i.decode().catch(() => {}))),
  );
  await writeFile(file, await page.screenshot({ omitBackground: transparent }));
  console.log(file.replace(root + '/', ''));
}

for (const s of SLIDES) {
  await render(slide(s), 1270, 760, join(OUT, 'gallery', `${s.name}.png`)); // Product Hunt gallery
  await render(slide(s), 1280, 800, join(OUT, 'store', `${s.name}.png`)); // Chrome / Edge / Firefox screenshots
}

// Logo, 240×240 (Product Hunt thumbnail), transparent.
await render(
  `<html><body style="margin:0;display:grid;place-items:center;height:100%"><img src="${LOGO}" style="width:220px;height:220px"></body></html>`,
  240,
  240,
  join(OUT, 'logo-240.png'),
  { transparent: true },
);

// Social card for the landing page (og:image), 1200×630.
const og = `<!doctype html><html><head><style>${BASE_CSS}
  .og { width:100%; height:100%; display:grid; place-items:center; text-align:center; padding:60px;
    background: linear-gradient(135deg, #0a3532, #0f766e); color:#fff; }
  .og img { width: 110px; height: 110px; margin-bottom: 26px; }
  .og h1 { font-size: 72px; } .og h1 em { color: #5eead4; font-style: normal; }
  .pill { display:inline-flex; gap: 14px; align-items:center; margin-top: 12px; font-size: 32px; font-weight: 700; }
  .pill b { background:#e7f7f4; color:#0b5d57; border-radius:999px; padding: 6px 18px; font-size: 28px; }
</style></head><body><div class="og"><div>
  <img src="${LOGO}" alt="">
  <h1>See every price in <em>hours of your life</em>.</h1>
  <div class="pill">AED 899 <span>→</span> <b>11h 14m of work</b></div>
</div></div></body></html>`;
await render(og, 1200, 630, join(root, 'site/public/og.png'));

// Chrome Web Store small promo tile, 440×280.
const tile = `<!doctype html><html><head><style>${BASE_CSS}
  .t { width:100%; height:100%; padding: 34px; background: linear-gradient(135deg, #0a3532, #0f766e); color:#fff; display:grid; align-content:center; gap: 14px; }
  .t .row { display:flex; gap: 12px; align-items:center; font-weight: 800; font-size: 30px; }
  .t img { width: 54px; height: 54px; }
  .t p { color:#ccfbf1; font-size: 22px; line-height: 1.3; }
  .t b { display:inline-block; background:#e7f7f4; color:#0b5d57; border-radius:999px; padding: 4px 12px; font-size: 18px; }
</style></head><body><div class="t">
  <div class="row"><img src="${LOGO}" alt=""><span>HourTag</span></div>
  <p>See every price in hours of your life.</p>
  <div><b>AED 899 → 11h 14m of work</b></div>
</div></body></html>`;
await render(tile, 440, 280, join(OUT, 'store', 'promo-tile-440x280.png'));

await browser.close();
server.close();
