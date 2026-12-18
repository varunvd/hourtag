import { describe, expect, it } from 'vitest';
import {
  dayKey,
  EMPTY_STATS,
  hoursText,
  recordSeen,
  sanitizeEntries,
  sanitizeStats,
  trendLine,
  weekSummary,
} from '@/core/stats';
import { cardLines } from '@/ui/shareCard';
import { weekText } from '@/ui/week';

const at = (s: string) => new Date(`${s}T12:00:00`);
const seen = (hours: number, price = 'AED 10', site = 'noon.com') => ({ hours, price, site });

describe('dayKey', () => {
  it('uses the local calendar day', () => {
    expect(dayKey(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
  });
});

describe('recordSeen', () => {
  it('adds to today and keeps the priciest look', () => {
    let s = recordSeen(EMPTY_STATS, [seen(2), seen(30, 'AED 2,000')], at('2026-12-18'));
    s = recordSeen(s, [seen(5)], at('2026-12-18'));
    expect(s.days['2026-12-18']).toEqual({ hours: 37, count: 3, top: seen(30, 'AED 2,000') });
  });

  it('forgets days older than two weeks', () => {
    let s = recordSeen(EMPTY_STATS, [seen(1)], at('2026-12-01'));
    s = recordSeen(s, [seen(1)], at('2026-12-14'));
    expect(Object.keys(s.days)).toEqual(['2026-12-01', '2026-12-14']);
    s = recordSeen(s, [], at('2026-12-15'));
    expect(Object.keys(s.days)).toEqual(['2026-12-14']);
  });

  it('does not mutate the input', () => {
    const s = recordSeen(EMPTY_STATS, [seen(1)], at('2026-12-18'));
    recordSeen(s, [seen(1)], at('2026-12-18'));
    expect(s.days['2026-12-18']!.count).toBe(1);
  });
});

describe('weekSummary', () => {
  it('sums the last 7 days and the 7 before', () => {
    let s = recordSeen(EMPTY_STATS, [seen(10)], at('2026-12-08'));
    s = recordSeen(s, [seen(4)], at('2026-12-12'));
    s = recordSeen(s, [seen(6, 'AED 500')], at('2026-12-18'));
    const w = weekSummary(s, at('2026-12-18'));
    expect(w).toEqual({ hours: 10, count: 2, top: seen(6, 'AED 500'), previousHours: 10 });
  });

  it('has no previous week without data', () => {
    const s = recordSeen(EMPTY_STATS, [seen(3)], at('2026-12-18'));
    expect(weekSummary(s, at('2026-12-18')).previousHours).toBeNull();
    expect(weekSummary(EMPTY_STATS, at('2026-12-18'))).toEqual({
      hours: 0,
      count: 0,
      previousHours: null,
    });
  });
});

describe('trendLine', () => {
  const w = (hours: number, previousHours: number | null) => ({ hours, count: 1, previousHours });
  it('compares with the week before', () => {
    expect(trendLine(w(120, 100))).toBe('up 20% on the week before');
    expect(trendLine(w(50, 100))).toBe('down 50% on the week before');
    expect(trendLine(w(105, 100))).toBe('about the same as the week before');
    expect(trendLine(w(900, 10))).toBe('way more than the week before');
    expect(trendLine(w(10, null))).toBeNull();
  });
});

describe('sanitizing', () => {
  it('drops bad entries', () => {
    expect(
      sanitizeEntries([seen(1), seen(-1), seen(Infinity), { hours: 2 }, null, seen(1e9)]),
    ).toEqual([seen(1)]);
    expect(sanitizeEntries('nope')).toEqual([]);
    expect(sanitizeEntries([seen(1, 'x'.repeat(99))])[0]!.price).toHaveLength(40);
  });

  it('cleans stored stats', () => {
    expect(sanitizeStats(null)).toEqual(EMPTY_STATS);
    expect(
      sanitizeStats({
        days: {
          '2026-12-18': { hours: 3, count: 2, top: seen(2) },
          '2026-12-17': { hours: 'x', count: 1 },
          nonsense: { hours: 1, count: 1 },
          '2026-12-16': { hours: 1, count: 1, top: 'bad' },
        },
      }),
    ).toEqual({
      days: {
        '2026-12-18': { hours: 3, count: 2, top: seen(2) },
        '2026-12-16': { hours: 1, count: 1 },
      },
    });
  });
});

describe('hoursText', () => {
  it('rounds for the weekly line', () => {
    expect(hoursText(214.4)).toBe('214 hours');
    expect(hoursText(1.2)).toBe('1 hour');
    expect(hoursText(0.75)).toBe('45 minutes');
    expect(hoursText(1234.6)).toBe('1,235 hours');
    expect(hoursText(0)).toBe('0 hours');
  });
});

describe('weekText', () => {
  it('words the week for the popup and the card', () => {
    const t = weekText(
      { hours: 214.2, count: 312, previousHours: 178.5, top: seen(84, 'AED 6,999', 'amazon.ae') },
      40,
    );
    expect(t).toEqual({
      hours: '214 hours',
      equivalent: '≈ 1.2 work months',
      prices: '312 prices',
      trend: 'up 20% on the week before',
      topWork: '2.1 work weeks',
      topDetail: 'Priciest look: AED 6,999 on amazon.ae (2.1 work weeks).',
    });
    // The share card never mentions prices or sites.
    const card = cardLines(t).join(' ');
    expect(card).toBe(
      "That's about 1.2 work months, across 312 prices. The priciest thing: 2.1 work weeks of my life.",
    );
    expect(card).not.toMatch(/AED|amazon/);
  });

  it('copes with a small week', () => {
    const t = weekText({ hours: 0.5, count: 1, previousHours: null, top: seen(0.5) }, 40);
    expect(t.hours).toBe('30 minutes');
    expect(t.equivalent).toBeNull();
    expect(t.prices).toBe('1 price');
    expect(t.topWork).toBe('30m');
  });
});
