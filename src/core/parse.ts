/**
 * Price text parsing: locale number formats, currency tokens on either side, ranges.
 * Pure functions; the DOM layer feeds them text.
 */
import {
  CURRENCY_TOKENS,
  type CurrencyCode,
  type CurrencyHint,
  minorUnits,
  resolveCurrency,
} from './currency';

export interface PriceMatch {
  amount: number;
  currency: CurrencyCode;
  /** Exact text that matched, e.g. "AED 1,299.00". */
  raw: string;
  index: number;
}

export interface PriceRange {
  min: number;
  max: number;
  currency: CurrencyCode;
  raw: string;
}

const DIGIT = '[0-9\\u0660-\\u0669\\u06F0-\\u06F9]';
// Digit groups joined by separators. A space only counts as a separator before exactly 3 digits,
// so "AED 1 299" is one number but "AED 5 2 items" is not.
const NUM = `${DIGIT}+(?:(?:[.,'’\\u066B\\u066C]|[ \\u00A0\\u202F](?=${DIGIT}{3}(?!${DIGIT})))${DIGIT}+)*`;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function tokenPattern(token: string): string {
  const startsWithLetter = /^\p{L}/u.test(token);
  const endsWithLetter = /\p{L}$/u.test(token);
  return `${startsWithLetter ? '(?<!\\p{L})' : ''}${escapeRegExp(token)}${endsWithLetter ? '(?!\\p{L})' : ''}`;
}

const TOKEN = `(?:${CURRENCY_TOKENS.map(tokenPattern).join('|')})`;
const PRICE_SOURCE = `(?<c1>${TOKEN})\\s*(?<n1>${NUM})|(?<n2>${NUM})\\s*(?<c2>${TOKEN})`;
const RANGE_JOIN = /^\s*(?:[-–—~]|to|bis|à|a|إلى)\s*/iu;
const BARE_NUM = new RegExp(`^(?:(?<c>${TOKEN})\\s*)?(?<n>${NUM})(?:\\s*(?<c2>${TOKEN}))?`, 'u');

function toAsciiDigits(s: string): string {
  return s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

/**
 * Parse a localised number such as "1,299.00", "1.299,00", "1 299,5", "1'299.00", "1,29,999" or "١٬٢٩٩".
 * `currency` helps with "1.299" (a thousand-and-something in EUR, but 1.299 in KWD, which has 3 decimals).
 */
export function parseNumber(raw: string, currency?: CurrencyCode): number | null {
  let s = toAsciiDigits(raw.trim());
  if (s.includes('٫')) {
    // Arabic decimal separator is unambiguous.
    s = s.replace(/[^0-9٫]/g, '').replace('٫', '.');
    return finite(Number(s));
  }
  // \s already covers the no-break and narrow no-break spaces used as thousands separators.
  s = s.replace(/[\s'’\u066C]/g, '');
  if (!/^[0-9][0-9.,]*$/.test(s) || /[.,]$/.test(s)) return null;

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  if (lastDot >= 0 && lastComma >= 0) {
    const decimal = lastDot > lastComma ? '.' : ',';
    const group = decimal === '.' ? ',' : '.';
    const [intPart, frac, ...rest] = s.split(decimal);
    if (rest.length || frac === undefined || frac.includes(group)) return null;
    return finite(Number(`${intPart!.split(group).join('')}.${frac}`));
  }
  const sep = lastDot >= 0 ? '.' : lastComma >= 0 ? ',' : null;
  if (!sep) return finite(Number(s));

  const parts = s.split(sep);
  if (parts.length > 2) return finite(Number(parts.join(''))); // 1,299,000 / 1.299.000 / 1,29,999
  const [before, after] = parts as [string, string];
  const threeDecimals = currency !== undefined && minorUnits(currency) === 3;
  const looksLikeGrouping = after.length === 3 && before !== '0' && !threeDecimals;
  return finite(Number(looksLikeGrouping ? before + after : `${before}.${after}`));
}

function finite(n: number): number | null {
  return Number.isFinite(n) ? n : null;
}

/** All prices in a piece of text, in order. */
export function findPrices(text: string, hint: CurrencyHint = {}): PriceMatch[] {
  const out: PriceMatch[] = [];
  const re = new RegExp(PRICE_SOURCE, 'gu');
  for (const m of text.matchAll(re)) {
    const g = m.groups ?? {};
    const token = g.c1 ?? g.c2;
    const num = g.n1 ?? g.n2;
    if (!token || !num) continue;
    const currency = resolveCurrency(token, hint);
    if (!currency) continue;
    const amount = parseNumber(num, currency);
    if (amount === null) continue;
    out.push({ amount, currency, raw: m[0], index: m.index ?? 0 });
  }
  return out;
}

/** First price in the text, or null. */
export function parsePrice(text: string, hint: CurrencyHint = {}): PriceMatch | null {
  return findPrices(text, hint)[0] ?? null;
}

/**
 * A price range such as "AED 100 – 250", "$10 - $20" or "10 € bis 20 €".
 * Returns null when the text holds a single price.
 */
export function parseRange(text: string, hint: CurrencyHint = {}): PriceRange | null {
  const first = parsePrice(text, hint);
  if (!first) return null;
  const restStart = first.index + first.raw.length;
  const rest = text.slice(restStart);
  const join = RANGE_JOIN.exec(rest);
  if (!join) return null;
  const tail = rest.slice(join[0].length);
  const m = BARE_NUM.exec(tail);
  if (!m?.groups?.n) return null;
  const token = m.groups.c ?? m.groups.c2;
  if (token && resolveCurrency(token, hint) !== first.currency) return null;
  const second = parseNumber(m.groups.n, first.currency);
  if (second === null) return null;
  // "$10 - 2 pack" is not a range: a bare second number must be larger than the first.
  if (!token && second <= first.amount) return null;
  const raw = text.slice(first.index, restStart + join[0].length + m[0].length);
  return {
    min: Math.min(first.amount, second),
    max: Math.max(first.amount, second),
    currency: first.currency,
    raw,
  };
}

export interface PriceCandidate {
  amount: number;
  /** True when shown struck through (the old price next to a sale price). */
  struck: boolean;
}

/** The price a shopper actually pays: the lowest price that is not struck through. */
export function pickCurrentPrice<T extends PriceCandidate>(candidates: readonly T[]): T | null {
  const live = candidates.filter((c) => !c.struck && c.amount > 0);
  return live.reduce<T | null>(
    (best, c) => (best === null || c.amount < best.amount ? c : best),
    null,
  );
}
