/**
 * Amazon (.com, .ae, .co.uk, .de, .in). Prices are `.a-price` blocks: a screen-reader copy in
 * `.a-offscreen` plus visible symbol/whole/fraction parts. Struck "List:"/"Was:" prices and unit
 * prices use `.a-text-price`, so those are skipped.
 */
import type { FoundPrice, SiteAdapter } from '../types';
import { cleanText, priceFromText, usable, within } from './util';

const HOSTS = /(?:^|\.)amazon\.(?:com|ae|co\.uk|de|in)$/;
const SKIP = '.a-text-price, [data-a-strike="true"], .a-offscreen';

export const amazon: SiteAdapter = {
  name: 'amazon',
  exclusive: true,
  matches: (host) => HOSTS.test(host),
  find(root, ctx) {
    const out: FoundPrice[] = [];
    for (const el of within(root, '.a-price')) {
      if (el.matches(SKIP) || el.parentElement?.closest(SKIP)) continue;
      const shown = el.querySelector('.a-offscreen')?.textContent ?? cleanText(el);
      const text = shown.replace(/\s+/g, ' ').trim();
      if (!text || !usable(el, text, ctx)) continue;
      const found = priceFromText(el, text, ctx);
      if (found) out.push(found);
    }
    // Older layouts and "other sellers" boxes show plain text prices.
    for (const el of within(root, '.a-color-price, #priceblock_ourprice, #priceblock_dealprice')) {
      if (el.closest('.a-price') || el.querySelector('.a-price')) continue;
      const text = cleanText(el);
      if (text.length > 40 || !usable(el, text, ctx)) continue;
      const found = priceFromText(el, text, { ...ctx, pageCurrency: undefined });
      if (found) out.push(found);
    }
    return out;
  },
};
