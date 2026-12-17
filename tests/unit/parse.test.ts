import { describe, expect, it } from 'vitest';
import {
  findPrices,
  parseNumber,
  parsePrice,
  parseRange,
  pickCurrentPrice,
} from '../../src/core/parse';

describe('parseNumber', () => {
  it.each<[string, number | null, string?]>([
    ['1,299.00', 1299],
    ['1.299,00', 1299],
    ['1 299,00', 1299],
    ['1 299,00', 1299],
    ['1 299,00', 1299],
    ["1'299.00", 1299],
    ['1’299.50', 1299.5],
    ['1,299', 1299],
    ['1.299', 1299],
    ['899', 899],
    ['899.5', 899.5],
    ['899,99', 899.99],
    ['0.299', 0.299],
    ['0,99', 0.99],
    ['12,345,678.90', 12345678.9],
    ['12.345.678,90', 12345678.9],
    ['1,29,999', 129999], // Indian grouping
    ['1,29,999.00', 129999],
    ['1,000,000', 1000000],
    ['1.299', 1.299, 'KWD'], // 3-decimal currency
    ['12.500', 12.5, 'BHD'],
    ['١٬٢٩٩٫٥٠', 1299.5], // Arabic-Indic digits and separators
    ['١٢٩٩', 1299],
    ['۱۲۳۴', 1234], // Persian digits
    ['abc', null],
    ['1,299.', null],
    ['1.2.3,4,5', null],
  ])('%s -> %s', (raw, expected, currency) => {
    expect(parseNumber(raw, currency)).toBe(expected);
  });
});

describe('parsePrice', () => {
  const cases: Array<[string, number, string, { hostname?: string; pageCurrency?: string }?]> = [
    ['AED 1,299', 1299, 'AED'],
    ['AED1,299.00', 1299, 'AED'],
    ['AED 899.00', 899, 'AED'],
    ['1,299 د.إ', 1299, 'AED'],
    ['د.إ 1,299', 1299, 'AED'],
    ['Dhs 45', 45, 'AED'],
    ['$19.99', 19.99, 'USD'],
    ['US$ 19.99', 19.99, 'USD'],
    ['$1,299.99', 1299.99, 'USD'],
    ['19,99 €', 19.99, 'EUR'],
    ['€19,99', 19.99, 'EUR'],
    ['1.299,00 €', 1299, 'EUR'],
    ['EUR 1.299,00', 1299, 'EUR'],
    ['£24.99', 24.99, 'GBP'],
    ['₹1,29,999', 129999, 'INR'],
    ['₹ 499.00', 499, 'INR'],
    ['Rs. 2,499', 2499, 'INR'],
    ['CHF 1’299.00', 1299, 'CHF'],
    ['1 299,00 zł', 1299, 'PLN'],
    ['¥12,800', 12800, 'JPY'],
    ['SAR 250', 250, 'SAR'],
    ['250 ر.س', 250, 'SAR'],
    ['KWD 12.500', 12.5, 'KWD'],
    ['R$ 1.299,90', 1299.9, 'BRL'],
    ['C$ 49.99', 49.99, 'CAD'],
    ['$49.99', 49.99, 'CAD', { hostname: 'www.amazon.ca' }],
    ['$49.99', 49.99, 'AUD', { hostname: 'www.ebay.com.au' }],
    ['$49.99', 49.99, 'SGD', { pageCurrency: 'SGD' }],
    ['299 kr', 299, 'NOK', { hostname: 'www.example.no' }],
    ['Price: AED 899 (incl. VAT)', 899, 'AED'],
    ['Now only £5', 5, 'GBP'],
  ];
  it.each(cases)('%s -> %s %s', (text, amount, currency, hint) => {
    const p = parsePrice(text, hint);
    expect(p).not.toBeNull();
    expect(p!.amount).toBe(amount);
    expect(p!.currency).toBe(currency);
  });

  it.each([
    'Free delivery',
    'Ships in 2 days',
    'Rated 4.5 out of 5',
    '128 GB storage',
    'Model 2024',
    'DEAD 100', // "EAD" inside a word is not a currency
    'RSVP 2',
  ])('finds no price in %s', (text) => {
    expect(parsePrice(text)).toBeNull();
  });

  it('does not join numbers separated by a space unless the group has 3 digits', () => {
    expect(parsePrice('AED 5 2 items')!.amount).toBe(5);
  });
});

describe('findPrices', () => {
  it('finds sale and old price in one string', () => {
    const found = findPrices('AED 699.00 AED 899.00 -22%');
    expect(found.map((p) => p.amount)).toEqual([699, 899]);
  });
});

describe('parseRange', () => {
  it.each<[string, number, number, string]>([
    ['AED 100 – AED 250', 100, 250, 'AED'],
    ['$10 - $20', 10, 20, 'USD'],
    ['$10–20', 10, 20, 'USD'],
    ['10 € bis 20 €', 10, 20, 'EUR'],
    ['£5 to £15.50', 5, 15.5, 'GBP'],
    ['₹499 - ₹1,299', 499, 1299, 'INR'],
  ])('%s', (text, min, max, currency) => {
    expect(parseRange(text)).toMatchObject({ min, max, currency });
  });

  it.each(['$10 - 2 pack', 'AED 100', '$10 - €20'])('%s is not a range', (text) => {
    expect(parseRange(text)).toBeNull();
  });
});

describe('pickCurrentPrice', () => {
  it('ignores struck-through prices', () => {
    expect(
      pickCurrentPrice([
        { amount: 899, struck: true },
        { amount: 699, struck: false },
      ])?.amount,
    ).toBe(699);
  });
  it('returns null when everything is struck', () => {
    expect(pickCurrentPrice([{ amount: 899, struck: true }])).toBeNull();
  });
});
