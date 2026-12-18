/**
 * noon (UAE, Saudi Arabia, Egypt and more). The currency symbol is drawn with CSS, so the price text
 * is a bare number; the currency comes from the store region in the URL ("/uae-en/" -> AED).
 * Class names carry build hashes ("_amount_1bn4n_61"), so selectors match on stable prefixes.
 */
import type { CurrencyCode } from '@/core/currency';
import type { FoundPrice, SiteAdapter } from '../types';
import { cleanText, priceFromText, usable, within } from './util';

const REGION_CURRENCY: Record<string, CurrencyCode> = {
  uae: 'AED',
  saudi: 'SAR',
  egypt: 'EGP',
  kuwait: 'KWD',
  bahrain: 'BHD',
  oman: 'OMR',
  qatar: 'QAR',
};

export function noonCurrency(pathname: string): CurrencyCode | undefined {
  const region = /^\/([a-z]+)-(?:en|ar)(?:\/|$)/.exec(pathname)?.[1];
  return region ? REGION_CURRENCY[region] : undefined;
}

const CONTAINERS = [
  '[data-qa="div-price-now"]',
  '[data-qa="plp-product-box-price"] [class*="_sellingPrice_"]',
  '[class*="_sellingPrice_"]',
].join(', ');
const AMOUNT = '[class*="_amount_"], [class*="_priceNowText_"], [class*="_productPrice_"], strong';

export const noon: SiteAdapter = {
  name: 'noon',
  exclusive: true,
  matches: (host) => /(?:^|\.)noon\.com$/.test(host),
  find(root, ctx) {
    const doc = (root as Node).ownerDocument ?? (root as Document);
    const currency = noonCurrency(doc.location?.pathname ?? '') ?? ctx.pageCurrency;
    const out: FoundPrice[] = [];
    for (const el of within(root, CONTAINERS)) {
      if (el.closest('.strikeThrough') || el.parentElement?.closest(CONTAINERS)) continue;
      const amountEl = el.querySelector(AMOUNT) ?? el;
      const text = cleanText(amountEl);
      if (!text || !usable(el, text, ctx)) continue;
      const found = priceFromText(el, text, ctx, currency);
      if (found) out.push(found);
    }
    return out;
  },
};
