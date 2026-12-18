/**
 * Careful generic price finder: walks text nodes, climbs to the smallest element that shows one whole
 * price, and skips old prices, discounts, unit prices and anything editable or hidden.
 */
import { findPrices, parseRange } from '@/core/parse';
import type { FoundPrice, ScanContext } from './types';

export const BADGE_TAG = 'hourtag-badge';
const MAX_TEXT = 48;
const MAX_CLIMB = 4;
const MAX_TEXT_NODES = 6000;

const SKIP_TAGS = new Set([
  'SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'BUTTON',
  'CODE', 'PRE', 'SVG', 'CANVAS', 'IFRAME', 'TITLE', 'HEAD', 'HOURTAG-BADGE',
]); // prettier-ignore

/** Words that mean "this number is not what you pay". */
const NOT_A_PRICE =
  /\b(?:save|saving|savings|off|discount|coupon|cashback|cash back|shipping|delivery|was|list price|rrp|mrp|earn|points|reward|deposit|per month|a month|monthly|months?|installments?|emi)\b|\/\s*mo(?:nth)?\b|%|\/\s*(?:\d+\s*)?(?:g|kg|ml|l|oz|lb|count|ct|unit|item|piece|pc|each|100\s*g|100\s*ml)\b/i;

const STRUCK_CLASS =
  /strike|line-?through|crossed|was-?price|old-?price|original-?price|list-?price|price-?was|rrp|compare-?at/i;

/** True for the crossed-out "before" price next to a sale price. */
export function isStruck(el: Element): boolean {
  let node: Element | null = el;
  for (let i = 0; node && i < 4; i++, node = node.parentElement) {
    const tag = node.tagName;
    if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') return true;
    if (node.getAttribute('data-a-strike') === 'true') return true;
    const cls = node.getAttribute('class');
    if (cls && STRUCK_CLASS.test(cls)) return true;
    if (i < 2) {
      const style = node.ownerDocument.defaultView?.getComputedStyle(node);
      if (style?.textDecorationLine?.includes('line-through')) return true;
      if (style?.textDecoration?.includes('line-through')) return true;
    }
  }
  return false;
}

/** Text only meant for screen readers (the visible copy sits next to it). */
const SCREEN_READER_ONLY =
  /(?:^|\s)(?:a-offscreen|sr-only|visually-?hidden|screen-?reader[\w-]*|[\w-]*screen-reader-only|offscreen)(?:\s|$)/i;

/** Filters, sliders and menus are not products, e.g. "Under $25.00". */
const NOT_PRODUCT_AREA =
  'label, nav, [role="navigation"], [role="slider"], [role="menu"], [role="listbox"], [role="option"]';

export function isScreenReaderOnly(el: Element): boolean {
  const cls = el.getAttribute('class');
  return !!cls && SCREEN_READER_ONLY.test(cls);
}

export function isSkippable(el: Element): boolean {
  if (SKIP_TAGS.has(el.tagName.toUpperCase())) return true;
  if (isScreenReaderOnly(el)) return true;
  if (
    el.closest(`${BADGE_TAG}, [contenteditable=""], [contenteditable="true"], ${NOT_PRODUCT_AREA}`)
  ) {
    return true;
  }
  return false;
}

/** "(AED 3.50 / count)" style unit prices: judged by the text right after the price. */
const UNIT_AFTER =
  /^\s*\)?\s*(?:\/|per\b)\s*(?:\d+\s*)?(?:g|kg|ml|l|oz|fl oz|lb|count|ct|unit|item|piece|pc|each|sheet|load)\b/i;

export function isUnitPrice(el: Element): boolean {
  const parent = el.parentElement;
  if (!parent) return false;
  const around = cleanText(parent);
  const own = cleanText(el);
  const at = around.indexOf(own);
  return at >= 0 && UNIT_AFTER.test(around.slice(at + own.length, at + own.length + 30));
}

export function isVisible(el: Element): boolean {
  if (el.closest('[hidden]')) return false;
  const check = (el as Element & { checkVisibility?: (o?: object) => boolean }).checkVisibility;
  if (typeof check === 'function') {
    try {
      return check.call(el, { visibilityProperty: true });
    } catch {
      return true;
    }
  }
  return true;
}

function hasWords(rest: string): boolean {
  return /\p{L}{3,}/u.test(rest);
}

export function cleanText(el: Element): string {
  return (el.textContent ?? '').replace(/\s+/g, ' ').trim();
}

/**
 * From a text node's parent, climb while the element still shows a single price (the same amount
 * repeated counts as one, e.g. screen-reader copy plus visible copy). Returns the best element.
 */
function priceElementFor(start: Element, ctx: ScanContext): FoundPrice | null {
  let best: FoundPrice | null = null;
  let el: Element | null = start;
  const hint = { hostname: ctx.hostname, pageCurrency: ctx.pageCurrency };
  for (let i = 0; el && i < MAX_CLIMB; i++, el = el.parentElement) {
    if (el === el.ownerDocument.body) break;
    const text = cleanText(el);
    if (text.length > MAX_TEXT) break;
    const range = parseRange(text, hint);
    if (range && best && hasWords(text.replace(range.raw, ''))) break;
    if (range) {
      best = { el, text, amount: range.min, max: range.max, currency: range.currency };
      continue;
    }
    const found = findPrices(text, hint);
    if (!found.length) continue;
    const first = found[0]!;
    if (found.some((p) => p.amount !== first.amount || p.currency !== first.currency)) break;
    // Above the first element, stop once the text is more than the price (e.g. a whole product card).
    if (best && hasWords(found.reduce((t, p) => t.replace(p.raw, ''), text))) break;
    best = { el, text, amount: first.amount, currency: first.currency };
  }
  return best;
}

/** Generic scan of `root` for visible, current prices not handled before. */
export function scanGeneric(root: ParentNode, ctx: ScanContext): FoundPrice[] {
  const doc = (root as Node).ownerDocument ?? (root as Document);
  const out: FoundPrice[] = [];
  const claimed = new Set<Element>();
  const walker = doc.createTreeWalker(root as Node, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const t = node.nodeValue;
      return t && /[0-9٠-٩۰-۹]/.test(t) && t.length < 200
        ? NodeFilter.FILTER_ACCEPT
        : NodeFilter.FILTER_REJECT;
    },
  });
  let count = 0;
  const limit = ctx.limit ?? Infinity;
  for (
    let n = walker.nextNode();
    n && count < MAX_TEXT_NODES && out.length < limit;
    n = walker.nextNode(), count++
  ) {
    const parent = n.parentElement;
    // A struck-through start means an old price, whatever the climb finds above it.
    if (!parent || isSkippable(parent) || isStruck(parent)) continue;
    const found = priceElementFor(parent, ctx);
    if (!found || claimed.has(found.el)) continue;
    // Skip if an ancestor or descendant of this element is already a price we handled.
    if ([...claimed].some((c) => c.contains(found.el) || found.el.contains(c))) continue;
    claimed.add(found.el);
    if (ctx.seen.get(found.el) === found.text) continue;
    if (NOT_A_PRICE.test(found.text) || found.amount <= 0) continue;
    if (isStruck(found.el) || isUnitPrice(found.el) || !isVisible(found.el)) continue;
    out.push(found);
  }
  return out;
}
