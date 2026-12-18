import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PREFS,
  examplePrice,
  guessCurrency,
  isSiteDisabled,
  sanitizePay,
  sanitizePrefs,
  toggleSite,
} from '../../src/core/settings';

describe('sanitizePay', () => {
  it('keeps valid band pay', () => {
    expect(sanitizePay({ mode: 'band', currency: 'AED', bandIndex: 2 })).toEqual({
      mode: 'band',
      currency: 'AED',
      bandIndex: 2,
    });
  });

  it('keeps valid exact pay and drops empty optionals', () => {
    expect(
      sanitizePay({
        mode: 'exact',
        currency: 'AED',
        amount: 15000,
        period: 'month',
        taxPercent: 0,
      }),
    ).toEqual({ mode: 'exact', currency: 'AED', amount: 15000, period: 'month' });
  });

  it.each([
    null,
    'x',
    { mode: 'band', currency: 'AED', bandIndex: 9 },
    { mode: 'band', currency: 'XYZ', bandIndex: 0 },
    { mode: 'band', currency: 'aed', bandIndex: 0 },
    { mode: 'exact', currency: 'AED', amount: -5, period: 'month' },
    { mode: 'exact', currency: 'AED', amount: 5, period: 'fortnight' },
    { mode: 'other' },
  ])('rejects %j', (v) => {
    expect(sanitizePay(v)).toBeNull();
  });

  it('drops out-of-range hours and tax', () => {
    expect(
      sanitizePay({
        mode: 'exact',
        currency: 'USD',
        amount: 20,
        period: 'hour',
        hoursPerWeek: 500,
        taxPercent: 120,
      }),
    ).toEqual({ mode: 'exact', currency: 'USD', amount: 20, period: 'hour' });
  });
});

describe('prefs', () => {
  it('fills defaults', () => {
    expect(sanitizePrefs(undefined)).toEqual(DEFAULT_PREFS);
    expect(sanitizePrefs({ hideBadges: 'yes', disabledSites: [1, 'a.com', 'a.com'] })).toEqual({
      ...DEFAULT_PREFS,
      disabledSites: ['a.com'],
    });
  });

  it('keeps a valid theme and the tally switch', () => {
    expect(sanitizePrefs({ theme: 'dark', keepStats: false })).toEqual({
      ...DEFAULT_PREFS,
      theme: 'dark',
      keepStats: false,
    });
    expect(sanitizePrefs({ theme: 'neon', keepStats: 'no' })).toEqual(DEFAULT_PREFS);
  });

  it('turns sites off and on, ignoring www', () => {
    const off = toggleSite(DEFAULT_PREFS, 'www.Amazon.ae', true);
    expect(isSiteDisabled(off, 'amazon.ae')).toBe(true);
    expect(isSiteDisabled(toggleSite(off, 'amazon.ae', false), 'www.amazon.ae')).toBe(false);
  });
});

describe('guessCurrency', () => {
  it.each<[string[], string]>([
    [['en-AE'], 'AED'],
    [['ar-AE', 'en'], 'AED'],
    [['en-GB'], 'GBP'],
    [['de-DE'], 'EUR'],
    [['hi-IN'], 'INR'],
    [['zh-Hant-TW'], 'TWD'],
    [['en'], 'USD'],
    [[], 'USD'],
  ])('%j -> %s', (locales, cur) => {
    expect(guessCurrency(locales)).toBe(cur);
  });
});

describe('examplePrice', () => {
  it('has a sensible AED example', () => {
    expect(examplePrice('AED')).toBe(899);
    expect(examplePrice('XYZ')).toBe(249);
  });
});
