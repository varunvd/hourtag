// @vitest-environment happy-dom
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adapterFor, detect, readPage } from '../../src/detect';
import { noonCurrency } from '../../src/detect/adapters/noon';

function loadPage(url: string, html: string) {
  (window as unknown as { happyDOM: { setURL(u: string): void } }).happyDOM.setURL(url);
  document.documentElement.innerHTML = html
    .replace(/^<!doctype html>\s*(<!--[\s\S]*?-->\s*)?<html[^>]*>/i, '')
    .replace(/<\/html>\s*$/i, '');
}

function fixture(name: string): string {
  return readFileSync(resolve(__dirname, '../fixtures/html', name), 'utf8');
}

/** Run the full pipeline and summarise: anchor id (nearest [id]) -> amount currency [max]. */
function run(url: string, file: string) {
  loadPage(url, fixture(file));
  const page = readPage(document);
  const found = detect(document.body, page, {
    hostname: location.hostname,
    pageCurrency: page.main?.currency,
    seen: new WeakMap(),
  });
  return found.map((f) => ({
    at: f.el.id || f.el.closest('[id]')?.id,
    amount: f.amount,
    currency: f.currency,
    ...(f.max !== undefined && { max: f.max }),
    ...(f.primary && { primary: true }),
  }));
}

describe('adapter selection', () => {
  it.each([
    ['www.amazon.ae', 'amazon'],
    ['www.amazon.com', 'amazon'],
    ['www.amazon.co.uk', 'amazon'],
    ['www.amazon.de', 'amazon'],
    ['www.amazon.in', 'amazon'],
    ['www.noon.com', 'noon'],
    ['www.ebay.com', 'ebay'],
    ['www.ebay.co.uk', 'ebay'],
    ['www.ebay.de', 'ebay'],
    ['www.etsy.com', 'etsy'],
  ])('%s -> %s', (host, name) => {
    expect(adapterFor(host)?.name).toBe(name);
  });

  it.each(['amazon.fake.com', 'notamazon.ae', 'example.com', 'ebay.com.evil.io'])(
    'no adapter for %s',
    (host) => {
      expect(adapterFor(host)).toBeUndefined();
    },
  );
});

describe('amazon', () => {
  it('search: current prices only, not List:, unit or delivery prices', () => {
    expect(run('https://www.amazon.ae/s?k=earphones', 'amazon/search-ae.html')).toEqual([
      { at: 'r1', amount: 59, currency: 'AED' },
      { at: 'r2', amount: 1249, currency: 'AED' },
      { at: 'other', amount: 18.5, currency: 'AED' },
    ]);
  });

  it('product page in German format, skipping the struck RRP', () => {
    expect(run('https://www.amazon.de/dp/X', 'amazon/product-de.html')).toEqual([
      { at: 'pay', amount: 1299, currency: 'EUR' },
      { at: 'other', amount: 1249, currency: 'EUR' },
    ]);
  });

  it.each([
    ['https://www.amazon.com/s', '$1,299.99', 1299.99, 'USD'],
    ['https://www.amazon.co.uk/s', '£24.99', 24.99, 'GBP'],
    ['https://www.amazon.in/s', '₹1,29,999.00', 129999, 'INR'],
  ])('%s reads %s', (url, offscreen, amount, currency) => {
    loadPage(
      url,
      `<body><span class="a-price" id="p"><span class="a-offscreen">${offscreen}</span><span aria-hidden="true">${offscreen}</span></span></body>`,
    );
    const found = detect(document.body, readPage(document), {
      hostname: location.hostname,
      seen: new WeakMap(),
    });
    expect(found.map((f) => [f.amount, f.currency])).toEqual([[amount, currency]]);
  });
});

describe('noon', () => {
  it('takes the currency from the store region', () => {
    expect(noonCurrency('/uae-en/search/')).toBe('AED');
    expect(noonCurrency('/saudi-ar/p/x')).toBe('SAR');
    expect(noonCurrency('/egypt-en')).toBe('EGP');
    expect(noonCurrency('/about')).toBeUndefined();
  });

  it('search: bare-number prices, not the struck old price', () => {
    expect(run('https://www.noon.com/uae-en/search/?q=x', 'noon/search-uae.html')).toEqual([
      { at: 'p1', amount: 103, currency: 'AED' },
      { at: 'p2', amount: 1249.5, currency: 'AED' },
    ]);
  });

  it('product page: main price is primary; JSON-LD strikethrough price ignored', () => {
    const found = run('https://www.noon.com/uae-en/x/N1/p/', 'noon/product-uae.html');
    expect(found).toEqual([
      { at: 'now', amount: 103, currency: 'AED', primary: true },
      { at: 'seller2', amount: 98.9, currency: 'AED' },
    ]);
    expect(readPage(document).main).toMatchObject({ amount: 103, currency: 'AED' });
  });
});

describe('ebay', () => {
  it('cards and item price, not filters, delivery or previous prices', () => {
    expect(run('https://www.ebay.com/sch/i.html?_nkw=x', 'ebay/search-com.html')).toEqual([
      { at: 'i1', amount: 129.95, currency: 'USD' },
      { at: 'i2', amount: 8.76, currency: 'USD' },
      { at: 'i3', amount: 12, max: 20, currency: 'USD' },
      { at: 'i4', amount: 1600, currency: 'AUD' },
      { at: 'pdp', amount: 59.99, currency: 'USD' },
    ]);
  });
});

describe('etsy', () => {
  it('sale prices in any currency, not original prices', () => {
    expect(run('https://www.etsy.com/search?q=x', 'etsy/search.html')).toEqual([
      { at: 'l1', amount: 104.39, currency: 'AED' },
      { at: 'l2', amount: 45, currency: 'EUR' },
      { at: 'buy', amount: 1299, currency: 'AED' },
    ]);
  });
});
