import { describe, expect, it } from 'vitest';
import { bandMonthly, bandsFor, hasBands, niceRound } from '../../src/core/bands';
import { convert, type RateTable } from '../../src/core/convert';
import { describeWork, hourlyRate, hoursFor, type PaySettings } from '../../src/core/hours';
import { realityCheck, realityOptions } from '../../src/core/reality';

describe('hourlyRate', () => {
  it('uses hourly pay as is', () => {
    expect(hourlyRate({ mode: 'exact', currency: 'AED', amount: 80, period: 'hour' })).toBe(80);
  });

  it('turns monthly pay into hourly with a 40h default week', () => {
    // 13,867 a month * 12 / (40 * 52) ≈ 80
    const r = hourlyRate({ mode: 'exact', currency: 'AED', amount: 13_867, period: 'month' })!;
    expect(r).toBeCloseTo(80, 0);
  });

  it('respects hours per week and tax', () => {
    const r = hourlyRate({
      mode: 'exact',
      currency: 'EUR',
      amount: 52_000,
      period: 'year',
      hoursPerWeek: 50,
      taxPercent: 25,
    })!;
    expect(r).toBeCloseTo(15, 5); // 52,000 / 2,600h = 20, minus 25%
  });

  it('ignores silly tax and hour values', () => {
    const base: PaySettings = { mode: 'exact', currency: 'USD', amount: 20, period: 'hour' };
    expect(hourlyRate({ ...base, taxPercent: 150 })).toBe(20);
    expect(hourlyRate({ ...base, hoursPerWeek: 500 })).toBe(20);
  });

  it('rejects unusable pay', () => {
    expect(hourlyRate({ mode: 'exact', currency: 'USD', amount: 0, period: 'hour' })).toBeNull();
    expect(hourlyRate({ mode: 'exact', currency: 'USD', amount: NaN, period: 'hour' })).toBeNull();
    expect(hourlyRate({ mode: 'band', currency: 'USD', bandIndex: 99 })).toBeNull();
    expect(hourlyRate({ mode: 'band', currency: 'XYZ', bandIndex: 0 })).toBeNull();
  });

  it('uses the band midpoint', () => {
    // AED 10-20k band -> 15,000 a month
    const r = hourlyRate({ mode: 'band', currency: 'AED', bandIndex: 2 })!;
    expect(r).toBeCloseTo((15_000 * 12) / 2080, 6);
  });
});

describe('the README example', () => {
  it('AED 899 at AED 80/h is 11h 14m', () => {
    const h = hoursFor(899, 80)!;
    expect(describeWork(h).short).toBe('11h 14m');
  });
});

describe('describeWork', () => {
  it.each<[number, string, string | undefined]>([
    [0.5, '30m', undefined],
    [7.5, '7h 30m', undefined],
    [12, '12h', '≈ 1.5 workdays'],
    [8, '8h', '≈ 1 workday'],
    [100, '100h', '≈ 2.5 work weeks'],
    [400, '400h', '≈ 2.3 work months'],
    [4160, '4160h', '≈ 2 work years'],
  ])('%sh', (hours, short, long) => {
    const w = describeWork(hours);
    expect(w.short).toBe(short);
    expect(w.long).toBe(long);
  });

  it('scales days by hours per week', () => {
    expect(describeWork(12, 60).long).toBe('≈ 1 workday');
  });
});

describe('hoursFor', () => {
  it('handles bad input', () => {
    expect(hoursFor(100, 0)).toBeNull();
    expect(hoursFor(-1, 10)).toBeNull();
    expect(hoursFor(0, 10)).toBe(0);
  });
});

describe('bands', () => {
  it('AED bands match the plan', () => {
    expect(bandsFor('AED')).toEqual([
      { min: 0, max: 5000 },
      { min: 5000, max: 10000 },
      { min: 10000, max: 20000 },
      { min: 20000, max: 35000 },
      { min: 35000, max: 60000 },
      { min: 60000, max: null },
    ]);
  });

  it('derives friendly edges for other currencies', () => {
    const cad = bandsFor('CAD')!;
    expect(cad).toHaveLength(6);
    for (const b of cad) expect(niceRound(b.min) === b.min || b.min === 0).toBe(true);
    expect(cad[1]!.min).toBe(3000); // 2,000 USD * 1.38 = 2,760 -> 3,000
  });

  it('knows which currencies have bands', () => {
    expect(hasBands('AED')).toBe(true);
    expect(hasBands('XYZ')).toBe(false);
  });

  it('band representative values', () => {
    expect(bandMonthly({ min: 0, max: 5000 })).toBe(3500);
    expect(bandMonthly({ min: 10000, max: 20000 })).toBe(15000);
    expect(bandMonthly({ min: 60000, max: null })).toBe(75000);
  });

  it.each<[number, number]>([
    [2760, 3000],
    [137, 150],
    [0.307, 0.3],
    [7400, 7500],
    [96000, 100000],
  ])('niceRound(%s) = %s', (x, y) => {
    expect(niceRound(x)).toBe(y);
  });
});

describe('convert', () => {
  const table: RateTable = {
    base: 'USD',
    rates: { AED: 3.6725, EUR: 0.85, GBP: 0.74, INR: 88 },
    fetchedAt: 0,
  };

  it('is a no-op for the same currency', () => {
    expect(convert(10, 'EUR', 'EUR', null)).toBe(10);
  });

  it('converts through the base', () => {
    expect(convert(100, 'EUR', 'AED', table)).toBeCloseTo((100 / 0.85) * 3.6725, 6);
    expect(convert(88, 'INR', 'USD', table)).toBeCloseTo(1, 6);
  });

  it('falls back to fixed pegs offline', () => {
    expect(convert(100, 'USD', 'AED', null)).toBeCloseTo(367.25, 6);
    expect(convert(375, 'SAR', 'AED', null)).toBeCloseTo(367.25, 6);
  });

  it('returns null when no rate is known', () => {
    expect(convert(100, 'EUR', 'AED', null)).toBeNull();
    expect(convert(100, 'XYZ', 'AED', table)).toBeNull();
  });

  it('ignores broken rates', () => {
    const bad: RateTable = { base: 'USD', rates: { EUR: 0 }, fetchedAt: 0 };
    expect(convert(1, 'EUR', 'USD', bad)).toBeNull();
  });
});

describe('reality check', () => {
  it('says Fridays for a few workdays', () => {
    const line = realityCheck(24, 40, 'seed-that-picks-something');
    expect(line).toMatch(/^that's 3 /);
  });

  it('is deterministic for a seed', () => {
    expect(realityCheck(24, 40, 'x')).toBe(realityCheck(24, 40, 'x'));
  });

  it.each([0.05, 0.4, 1, 2, 5, 8, 30, 120, 1000, 9000])('has a line for %sh', (h) => {
    expect(realityOptions(h).length).toBeGreaterThan(0);
  });

  it('stays silent for nonsense', () => {
    expect(realityCheck(0)).toBeNull();
    expect(realityCheck(Number.NaN)).toBeNull();
  });
});
