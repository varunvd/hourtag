/**
 * Etsy. Listing cards show `.currency-symbol` + `.currency-value` inside a price paragraph, with a
 * screen-reader "Sale Price" copy next to it; old prices use `.wt-text-strikethrough`.
 * Not exclusive: listing pages also carry JSON-LD and plain-text prices the generic scanner handles.
 */
import { resolveCurrency } from '@/core/currency';
import { parseNumber } from '@/core/parse';
import type { FoundPrice, SiteAdapter } from '../types';
import { cleanText, usable, within } from './util';

export const etsy: SiteAdapter = {
  name: 'etsy',
  matches: (host) => /(?:^|\.)etsy\.com$/.test(host),
  find(root, ctx) {
    const out: FoundPrice[] = [];
    const seen = new Set<Element>();
    for (const value of within(root, '.currency-value')) {
      const wrapper = value.parentElement;
      const el = wrapper?.closest('p, .lc-price, [data-selector="price-only"]') ?? wrapper;
      if (!wrapper || !el || seen.has(el)) continue;
      seen.add(el);
      const symbol = wrapper.querySelector('.currency-symbol')?.textContent?.trim() ?? '';
      const currency = resolveCurrency(symbol, ctx) ?? ctx.pageCurrency;
      const amount = parseNumber(value.textContent ?? '', currency);
      const text = cleanText(el);
      if (!currency || !amount || !usable(wrapper, text, ctx) || !usable(el, text, ctx)) continue;
      out.push({ el, text, amount, currency });
    }
    return out;
  },
};
