// Renders public/logo.svg to the PNG icon sizes browsers want (public/icon/<size>.png).
// Run after changing the logo: npm run icons. Uses the Playwright Chromium already installed for e2e.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const root = join(import.meta.dirname, '..');
const svg = await readFile(join(root, 'public/logo.svg'), 'utf8');
const sizes = [16, 32, 48, 96, 128];
const out = join(root, 'public/icon');
await mkdir(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of sizes) {
  await page.setViewportSize({ width: size, height: size });
  const html = `<html><body style="margin:0;background:transparent">
    <img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"
         width="${size}" height="${size}" style="display:block"></body></html>`;
  await page.setContent(html);
  await page.locator('img').evaluate((img) => img.decode());
  const png = await page.screenshot({
    omitBackground: true,
    clip: { x: 0, y: 0, width: size, height: size },
  });
  await writeFile(join(out, `${size}.png`), png);
  console.log(`icon/${size}.png`);
}
await browser.close();
