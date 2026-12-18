import type { CurrencyCode } from '@/core/currency';
import { parseNumber, parsePrice, parseRange } from '@/core/parse';
import { cleanText, isStruck, isUnitPrice, isVisible } from '../generic';
import type { FoundPrice, ScanContext } from '../types';

/** Elements in `root` (including `root` itself) matching `selector`. */
export function within(root: ParentNode, selector: string): Element[] {
  const list = [...root.querySelectorAll(selector)];
  if (root instanceof Element && root.matches(selector)) list.unshift(root);
  return list;
}

/** Shared filters every adapter result goes through. */
export function usable(el: Element, text: string, ctx: ScanContext): boolean {
  if (!el.isConnected || ctx.seen.get(el) === text) return false;
  return !isStruck(el) && !isUnitPrice(el) && isVisible(el);
}

/** Parse an element's text as a price or range, with the page currency as a fallback for bare numbers. */
export function priceFromText(
  el: Element,
  text: string,
  ctx: ScanContext,
  fallbackCurrency?: CurrencyCode,
): FoundPrice | null {
  const hint = { hostname: ctx.hostname, pageCurrency: ctx.pageCurrency };
  const range = parseRange(text, hint);
  if (range) return { el, text, amount: range.min, max: range.max, currency: range.currency };
  const p = parsePrice(text, hint);
  if (p && p.amount > 0) return { el, text, amount: p.amount, currency: p.currency };
  const currency = fallbackCurrency ?? ctx.pageCurrency;
  if (!currency) return null;
  const bare = /^[^\d]*([\d][\d.,\s]*\d|\d)[^\d]*$/.exec(text)?.[1];
  const amount = bare ? parseNumber(bare, currency) : null;
  return amount && amount > 0 ? { el, text, amount, currency } : null;
}

export { cleanText };
