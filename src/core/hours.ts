/**
 * Pay -> hourly rate -> hours of work, plus friendly labels for big numbers.
 */
import { bandMonthly, bandsFor } from './bands';
import type { CurrencyCode } from './currency';
import { formatHours } from './duration';

export const DEFAULT_HOURS_PER_WEEK = 40;
export const WEEKS_PER_YEAR = 52;
export const DAYS_PER_WEEK = 5;
export const WEEKS_PER_MONTH = WEEKS_PER_YEAR / 12;

export type PayPeriod = 'hour' | 'month' | 'year';

export interface ExactPay {
  mode: 'exact';
  currency: CurrencyCode;
  amount: number;
  period: PayPeriod;
  hoursPerWeek?: number;
  /** Optional income tax rate in percent (0-99). Leave empty where there is none, as in the UAE. */
  taxPercent?: number;
}

export interface BandPay {
  mode: 'band';
  currency: CurrencyCode;
  /** Index into bandsFor(currency). Band figures are take-home already, so no tax field. */
  bandIndex: number;
  hoursPerWeek?: number;
}

export type PaySettings = ExactPay | BandPay;

export function hoursPerWeekOf(pay: PaySettings): number {
  const h = pay.hoursPerWeek;
  return typeof h === 'number' && h > 0 && h <= 168 ? h : DEFAULT_HOURS_PER_WEEK;
}

/** Take-home pay per hour in the pay currency, or null if the settings are unusable. */
export function hourlyRate(pay: PaySettings): number | null {
  const hpw = hoursPerWeekOf(pay);
  const hoursPerYear = hpw * WEEKS_PER_YEAR;
  let gross: number;
  let tax = 0;
  if (pay.mode === 'band') {
    const band = bandsFor(pay.currency)?.[pay.bandIndex];
    if (!band) return null;
    gross = (bandMonthly(band) * 12) / hoursPerYear;
  } else {
    if (!(pay.amount > 0) || !Number.isFinite(pay.amount)) return null;
    gross =
      pay.period === 'hour'
        ? pay.amount
        : pay.period === 'month'
          ? (pay.amount * 12) / hoursPerYear
          : pay.amount / hoursPerYear;
    const t = pay.taxPercent;
    if (typeof t === 'number' && t > 0 && t < 100) tax = t;
  }
  const net = gross * (1 - tax / 100);
  return net > 0 && Number.isFinite(net) ? net : null;
}

/** Hours of work a price costs, given a take-home hourly rate in the same currency. */
export function hoursFor(price: number, rate: number): number | null {
  if (!(price >= 0) || !(rate > 0)) return null;
  return price / rate;
}

export interface WorkLabel {
  hours: number;
  /** Always present, e.g. "11h 14m". */
  short: string;
  /** For big prices only, e.g. "≈ 2.5 work weeks". */
  long?: string;
}

function oneDecimal(n: number): string {
  const r = Math.round(n * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

function unit(n: string, singular: string, plural: string): string {
  return `≈ ${n} ${n === '1' ? singular : plural}`;
}

/** Labels for an amount of work, scaling up to days, weeks, months and years for big prices. */
export function describeWork(hours: number, hoursPerWeek = DEFAULT_HOURS_PER_WEEK): WorkLabel {
  const short = formatHours(hours);
  const day = hoursPerWeek / DAYS_PER_WEEK;
  const days = hours / day;
  const weeks = hours / hoursPerWeek;
  const months = weeks / WEEKS_PER_MONTH;
  const years = weeks / WEEKS_PER_YEAR;
  let long: string | undefined;
  if (years >= 1) long = unit(oneDecimal(years), 'work year', 'work years');
  else if (months >= 1) long = unit(oneDecimal(months), 'work month', 'work months');
  else if (weeks >= 1) long = unit(oneDecimal(weeks), 'work week', 'work weeks');
  else if (days >= 1) long = unit(oneDecimal(days), 'workday', 'workdays');
  return long ? { hours, short, long } : { hours, short };
}
