/**
 * The optional "reality check" line under a badge, e.g. "that's 3 Fridays".
 * Deterministic: the same price on the same page always gets the same line.
 */
import { DAYS_PER_WEEK, DEFAULT_HOURS_PER_WEEK, WEEKS_PER_MONTH, WEEKS_PER_YEAR } from './hours';

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'] as const;

/** Small, stable string hash (FNV-1a). */
export function hashSeed(seed: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

/** Candidate lines for an amount of work. Exported for tests. */
export function realityOptions(hours: number, hoursPerWeek = DEFAULT_HOURS_PER_WEEK): string[] {
  if (!(hours > 0) || !Number.isFinite(hours)) return [];
  const day = hoursPerWeek / DAYS_PER_WEEK;
  const days = hours / day;
  const weeks = hours / hoursPerWeek;
  const months = weeks / WEEKS_PER_MONTH;
  const years = weeks / WEEKS_PER_YEAR;
  const minutes = hours * 60;

  if (minutes < 10) return ['about one email', 'less than a coffee break'];
  if (minutes < 45) {
    const breaks = Math.max(1, Math.round(minutes / 15));
    return [`that's ${breaks} coffee ${plural(breaks, 'break', 'breaks')}`, 'one quick stand-up'];
  }
  if (hours < 1.75) return ["that's one long meeting", "that's your lunch break, and then some"];
  if (days < 0.4) return ["that's most of a morning", 'a few hours of inbox'];
  if (days < 0.75) return ["that's half a workday", 'a whole afternoon of emails'];
  if (days < 1.5) {
    return WEEKDAYS.map((d) => `that's a whole ${d}`);
  }
  if (days < DAYS_PER_WEEK * 2) {
    const n = Math.round(days);
    return [...WEEKDAYS.map((d) => `that's ${n} ${d}s`), `that's ${n} days of alarm clocks`];
  }
  if (months < 1.5) {
    const n = Math.round(weeks);
    return [`that's ${n} weeks of Monday mornings`, `that's ${n} weeks of commuting`];
  }
  if (years < 1.5) {
    const n = Math.round(months);
    return [`that's ${n} months of your working life`, `that's ${n} months of alarm clocks`];
  }
  const n = Math.round(years);
  return [`that's ${n} years of your career`, `that's ${n} years of Mondays`];
}

/** One line for this price, picked by a stable seed (e.g. page URL + price). */
export function realityCheck(
  hours: number,
  hoursPerWeek = DEFAULT_HOURS_PER_WEEK,
  seed = '',
): string | null {
  const options = realityOptions(hours, hoursPerWeek);
  if (!options.length) return null;
  return options[hashSeed(seed) % options.length] ?? null;
}
