/**
 * eBay (.com, .co.uk, .de). Search cards use `.su-item-card__price` (older: `.s-item__price`,
 * `.s-card__price`); item pages use `.x-price-primary`. Previous prices carry a "strikethrough" class.
 * Exclusive, so the price filters in the sidebar never get badges.
 */
import type { FoundPrice, SiteAdapter } from '../types';
import { cleanText, priceFromText, usable, within } from './util';

const PRICES = '.su-item-card__price, .s-item__price, .s-card__price, .x-price-primary';

export const ebay: SiteAdapter = {
  name: 'ebay',
  exclusive: true,
  matches: (host) => /(?:^|\.)ebay\.(?:com|co\.uk|de)$/.test(host),
  find(root, ctx) {
    const out: FoundPrice[] = [];
    for (const el of within(root, PRICES)) {
      if (el.parentElement?.closest(PRICES)) continue;
      const text = cleanText(el);
      if (!text || text.length > 60 || !usable(el, text, ctx)) continue;
      const found = priceFromText(el, text, ctx);
      if (found) out.push(found);
    }
    return out;
  },
};
