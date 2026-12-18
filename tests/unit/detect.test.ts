// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { detect, readPage } from '../../src/detect';
import { isStruck, scanGeneric } from '../../src/detect/generic';
import { readJsonLd, readMicrodata, readOpenGraph } from '../../src/detect/structured';
import type { ScanContext } from '../../src/detect/types';

const fixture = (name: string) =>
  readFileSync(resolve(__dirname, '../fixtures/html', name), 'utf8');

function load(html: string) {
  document.documentElement.innerHTML = html
    .replace(/^<!doctype html>\s*<html[^>]*>/i, '')
    .replace(/<\/html>\s*$/i, '');
}

function ctx(): ScanContext {
  return { hostname: 'shop.example', seen: new WeakMap() };
}

describe('structured data', () => {
  it('reads JSON-LD Product offers inside @graph', () => {
    load(fixture('generic/product.html'));
    expect(readJsonLd(document)).toEqual([{ amount: 699, currency: 'AED', source: 'jsonld' }]);
  });

  it('reads AggregateOffer ranges and arrays of offers', () => {
    load(
      `<head><script type="application/ld+json">[{"@type":"Product","offers":{"@type":"AggregateOffer","lowPrice":"10","highPrice":"25.5","priceCurrency":"EUR"}}]</script></head>`,
    );
    expect(readJsonLd(document)[0]).toMatchObject({ amount: 10, max: 25.5, currency: 'EUR' });
  });

  it('survives broken JSON-LD', () => {
    load(`<head><script type="application/ld+json">{ not json</script></head>`);
    expect(readJsonLd(document)).toEqual([]);
  });

  it('reads Open Graph product tags', () => {
    load(fixture('generic/product.html'));
    expect(readOpenGraph(document)).toMatchObject({ amount: 699, currency: 'AED' });
  });

  it('reads microdata with content attributes', () => {
    load(`<body><div itemscope itemtype="https://schema.org/Offer">
      <meta itemprop="priceCurrency" content="GBP" />
      <span itemprop="price" content="24.99">£24.99</span></div></body>`);
    const [m] = readMicrodata(document);
    expect(m).toMatchObject({ amount: 24.99, currency: 'GBP' });
    expect(m!.el?.textContent).toBe('£24.99');
  });
});

describe('generic scanner on the fixture product page', () => {
  beforeEach(() => load(fixture('generic/product.html')));

  const ids = (found: { el: Element }[]) =>
    found.map((f) => f.el.closest('[id]')?.id ?? f.el.tagName).sort();

  it('finds current prices and skips old, discount, unit, monthly, input and hidden prices', () => {
    const found = scanGeneric(document.body, ctx());
    expect(ids(found)).toEqual(['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'main-price']);
  });

  it('joins split price parts into one element', () => {
    const main = scanGeneric(document.body, ctx()).find((f) => f.el.id === 'main-price')!;
    expect(main).toMatchObject({ amount: 699, currency: 'AED', text: 'AED 699.00' });
  });

  it('handles ranges, Arabic currency text and dollars', () => {
    const found = scanGeneric(document.body, ctx());
    const by = (id: string) => found.find((f) => f.el.closest('[id]')?.id === id)!;
    expect(by('c2')).toMatchObject({ amount: 1299, currency: 'AED' });
    expect(by('c3')).toMatchObject({ amount: 100, max: 500, currency: 'AED' });
    expect(by('c4')).toMatchObject({ amount: 349.99, currency: 'USD' });
    expect(by('c5')).toMatchObject({ amount: 79 });
  });

  it('does not repeat prices already seen with the same text', () => {
    const c = ctx();
    for (const f of scanGeneric(document.body, c)) c.seen.set(f.el, f.text);
    expect(scanGeneric(document.body, c)).toEqual([]);
  });

  it('re-reports a price whose text changed', () => {
    const c = ctx();
    for (const f of scanGeneric(document.body, c)) c.seen.set(f.el, f.text);
    document.querySelector('#c1 .p')!.textContent = 'AED 39';
    const again = scanGeneric(document.body, c);
    expect(again).toHaveLength(1);
    expect(again[0]!.amount).toBe(39);
  });

  it('marks the structured main price as primary', () => {
    const found = detect(document.body, readPage(document), ctx());
    const primary = found.filter((f) => f.primary);
    expect(primary).toHaveLength(1);
    expect(primary[0]!.el.id).toBe('main-price');
  });
});

describe('isStruck', () => {
  it.each([
    '<del><span id="t">AED 1</span></del>',
    '<s id="t">AED 1</s>',
    '<span style="text-decoration: line-through" id="t">AED 1</span>',
    '<span class="a-price a-text-price" data-a-strike="true"><span id="t">AED 1</span></span>',
    '<span class="price--compare-at"><span id="t">AED 1</span></span>',
  ])('%s', (html) => {
    document.body.innerHTML = html;
    expect(isStruck(document.getElementById('t')!)).toBe(true);
  });

  it('is false for a normal price', () => {
    document.body.innerHTML = '<span id="t">AED 1</span>';
    expect(isStruck(document.getElementById('t')!)).toBe(false);
  });
});
