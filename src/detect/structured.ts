/**
 * Structured price data: schema.org JSON-LD, microdata, then Open Graph product tags.
 * These are the most reliable sources, so they decide the page currency and the main price.
 */
import { type CurrencyCode, isCurrencyCode } from '@/core/currency';
import { parseNumber } from '@/core/parse';

export interface StructuredPrice {
  amount: number;
  max?: number;
  currency: CurrencyCode;
  source: 'jsonld' | 'microdata' | 'opengraph';
}

function num(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? v : null;
  if (typeof v !== 'string' || !v.trim()) return null;
  const direct = Number(v.trim());
  if (Number.isFinite(direct)) return direct > 0 ? direct : null;
  const parsed = parseNumber(v);
  return parsed && parsed > 0 ? parsed : null;
}

function typesOf(node: Record<string, unknown>): string[] {
  const t = node['@type'];
  const list = Array.isArray(t) ? t : [t];
  return list
    .filter((x): x is string => typeof x === 'string')
    .map((x) => x.replace(/^.*[/#]/, ''));
}

function offerPrice(offer: Record<string, unknown>): StructuredPrice | null {
  let spec = offer.priceSpecification as Record<string, unknown> | undefined;
  // A strikethrough spec is the old price, never what you pay.
  if (spec && /strikethrough|listprice|msrp/i.test(String(spec.priceType ?? ''))) spec = undefined;
  const currency = offer.priceCurrency ?? spec?.priceCurrency;
  if (!isCurrencyCode(currency)) return null;
  const price = num(offer.price) ?? num(spec?.price);
  const low = num(offer.lowPrice);
  const high = num(offer.highPrice);
  if (price) return { amount: price, currency, source: 'jsonld' };
  if (low && high && high > low) return { amount: low, max: high, currency, source: 'jsonld' };
  if (low) return { amount: low, currency, source: 'jsonld' };
  return null;
}

/** Offers from every JSON-LD block, Products first. */
export function readJsonLd(doc: Document): StructuredPrice[] {
  const out: StructuredPrice[] = [];
  const visit = (node: unknown, depth: number, inProduct: boolean) => {
    if (depth > 8 || !node || typeof node !== 'object') return;
    if (Array.isArray(node)) {
      for (const n of node.slice(0, 50)) visit(n, depth + 1, inProduct);
      return;
    }
    const obj = node as Record<string, unknown>;
    const types = typesOf(obj);
    const isProduct = types.some((t) => t === 'Product' || t === 'ProductGroup' || t === 'Vehicle');
    if (types.some((t) => t === 'Offer' || t === 'AggregateOffer') && (inProduct || depth <= 2)) {
      const p = offerPrice(obj);
      if (p) out.push(p);
    }
    for (const key of ['@graph', 'offers', 'hasVariant', 'mainEntity', 'itemListElement', 'item']) {
      if (key in obj) visit(obj[key], depth + 1, inProduct || isProduct);
    }
  };
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    const text = script.textContent ?? '';
    if (text.length > 500_000) continue;
    try {
      visit(JSON.parse(text), 0, false);
    } catch {
      // Broken JSON-LD is common; ignore it.
    }
  }
  return out;
}

function attrOrText(el: Element | null): string | null {
  if (!el) return null;
  return el.getAttribute('content') ?? el.getAttribute('value') ?? el.textContent;
}

export interface MicrodataPrice extends StructuredPrice {
  /** Visible element carrying itemprop="price", when it shows text. */
  el: Element | null;
}

/** schema.org microdata offers: itemprop="price" with a sibling itemprop="priceCurrency". */
export function readMicrodata(doc: Document | Element): MicrodataPrice[] {
  const out: MicrodataPrice[] = [];
  for (const priceEl of doc.querySelectorAll('[itemprop="price"], [itemprop="lowPrice"]')) {
    const scope = priceEl.closest('[itemscope]') ?? doc;
    const currency = attrOrText(scope.querySelector('[itemprop="priceCurrency"]'))?.trim();
    const amount = num(attrOrText(priceEl));
    if (!amount || !isCurrencyCode(currency)) continue;
    const visible = priceEl.tagName !== 'META' && !!priceEl.textContent?.trim();
    out.push({ amount, currency, source: 'microdata', el: visible ? priceEl : null });
  }
  return out;
}

/** Open Graph / Facebook product tags. */
export function readOpenGraph(doc: Document): StructuredPrice | null {
  const meta = (names: string[]) => {
    for (const n of names) {
      const v = doc
        .querySelector(`meta[property="${n}"], meta[name="${n}"]`)
        ?.getAttribute('content');
      if (v) return v.trim();
    }
    return null;
  };
  const amount = num(
    meta(['product:price:amount', 'og:price:amount', 'product:sale_price:amount']),
  );
  const currency = meta([
    'product:price:currency',
    'og:price:currency',
    'product:sale_price:currency',
  ])?.toUpperCase();
  if (!amount || !isCurrencyCode(currency)) return null;
  return { amount, currency, source: 'opengraph' };
}

/** The page's main price by source priority, or null. */
export function mainStructuredPrice(doc: Document): StructuredPrice | null {
  return readJsonLd(doc)[0] ?? readMicrodata(doc)[0] ?? readOpenGraph(doc);
}
