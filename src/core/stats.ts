/**
 * The weekly tally behind "This week you looked at 214 hours of stuff".
 * Kept as daily totals for the last 14 days, in local storage only. No URLs, no products:
 * just hours, a count and the single priciest look of each day.
 */

export interface SeenEntry {
  /** Hours of work the price costs (at the pay set when it was seen). */
  hours: number;
  /** The price as shown, e.g. "AED 4,299". */
  price: string;
  /** Site key, e.g. "amazon.ae". */
  site: string;
}

export interface DayStats {
  hours: number;
  count: number;
  top?: SeenEntry;
}

export interface Stats {
  days: Record<string, DayStats>;
}

export interface WeekSummary {
  hours: number;
  count: number;
  top?: SeenEntry;
  /** Hours in the 7 days before this week, or null if there is no data for then. */
  previousHours: number | null;
}

export const KEEP_DAYS = 14;
/** One price can't cost more than a lifetime of work; anything above is a parsing accident. */
const MAX_HOURS = 100_000;
const MAX_TEXT = 40;

export const EMPTY_STATS: Stats = { days: {} };

/** Local calendar day, "2026-12-18". */
export function dayKey(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function daysBack(now: Date, n: number): string {
  const d = new Date(now);
  d.setDate(d.getDate() - n);
  return dayKey(d);
}

function cleanEntry(raw: unknown): SeenEntry | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const { hours, price, site } = r;
  if (typeof hours !== 'number' || !Number.isFinite(hours) || hours <= 0 || hours > MAX_HOURS) {
    return null;
  }
  if (typeof price !== 'string' || typeof site !== 'string') return null;
  return { hours, price: price.slice(0, MAX_TEXT), site: site.slice(0, MAX_TEXT) };
}

/** Validates entries coming from a content script. Drops anything odd; caps the batch size. */
export function sanitizeEntries(raw: unknown): SeenEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 500)
    .map(cleanEntry)
    .filter((e): e is SeenEntry => !!e);
}

export function sanitizeStats(raw: unknown): Stats {
  const days: Record<string, DayStats> = {};
  const src = raw && typeof raw === 'object' ? (raw as { days?: unknown }).days : undefined;
  if (!src || typeof src !== 'object') return { days };
  for (const [key, value] of Object.entries(src as Record<string, unknown>)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || !value || typeof value !== 'object') continue;
    const v = value as Record<string, unknown>;
    const hours = typeof v.hours === 'number' && Number.isFinite(v.hours) ? v.hours : -1;
    const count = typeof v.count === 'number' && Number.isInteger(v.count) ? v.count : -1;
    if (hours < 0 || count < 0) continue;
    const top = cleanEntry(v.top);
    days[key] = { hours, count, ...(top && { top }) };
  }
  return { days };
}

/** Adds what was just seen to today's total and forgets days older than two weeks. */
export function recordSeen(stats: Stats, entries: readonly SeenEntry[], now: Date): Stats {
  const today = dayKey(now);
  const oldest = daysBack(now, KEEP_DAYS - 1);
  const days: Record<string, DayStats> = {};
  for (const [k, v] of Object.entries(stats.days)) if (k >= oldest && k <= today) days[k] = v;
  if (entries.length) {
    const day = { ...(days[today] ?? { hours: 0, count: 0 }) };
    for (const e of entries) {
      day.hours += e.hours;
      day.count += 1;
      if (!day.top || e.hours > day.top.hours) day.top = e;
    }
    days[today] = day;
  }
  return { days };
}

/** The last 7 days (today included), and the 7 before for comparison. */
export function weekSummary(stats: Stats, now: Date): WeekSummary {
  const sum: WeekSummary = { hours: 0, count: 0, previousHours: null };
  for (let i = 0; i < 14; i++) {
    const day = stats.days[daysBack(now, i)];
    if (!day) continue;
    if (i < 7) {
      sum.hours += day.hours;
      sum.count += day.count;
      if (day.top && (!sum.top || day.top.hours > sum.top.hours)) sum.top = day.top;
    } else {
      sum.previousHours = (sum.previousHours ?? 0) + day.hours;
    }
  }
  return sum;
}

/** "up 20% on last week", "about the same as last week", or null when there's nothing to compare. */
export function trendLine(week: WeekSummary): string | null {
  const prev = week.previousHours;
  if (prev === null || prev < 1 || week.hours < 1) return null;
  const change = (week.hours - prev) / prev;
  if (Math.abs(change) < 0.1) return 'about the same as the week before';
  const pct = Math.round(Math.abs(change) * 100);
  if (pct > 500)
    return change > 0 ? 'way more than the week before' : 'way less than the week before';
  return `${change > 0 ? 'up' : 'down'} ${pct}% on the week before`;
}

/** "214 hours", "1 hour", "45 minutes": round numbers for the weekly line. */
export function hoursText(hours: number): string {
  if (!(hours > 0)) return '0 hours';
  if (hours < 1) {
    const m = Math.max(1, Math.round(hours * 60));
    return `${m} ${m === 1 ? 'minute' : 'minutes'}`;
  }
  const h = Math.round(hours);
  return `${h.toLocaleString('en-US')} ${h === 1 ? 'hour' : 'hours'}`;
}
