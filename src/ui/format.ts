/**
 * Display helpers shared by the popup, settings page and badges. Uses Intl only.
 */
import { bandMonthly, type PayBand, bandsFor } from '@/core/bands';
import type { CurrencyCode } from '@/core/currency';
import { hourlyRate, hoursPerWeekOf, type PaySettings } from '@/core/hours';

const locale = typeof navigator !== 'undefined' ? navigator.language : 'en';

export function formatMoney(amount: number, currency: CurrencyCode, maxFraction = 0): string {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      maximumFractionDigits: maxFraction,
      minimumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${Math.round(amount).toLocaleString(locale)}`;
  }
}

function compact(n: number): string {
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n);
}

export function currencyName(code: CurrencyCode): string {
  try {
    return new Intl.DisplayNames([locale], { type: 'currency' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/** "Under AED 5K", "AED 5K – 10K", "AED 60K+" (monthly take-home). */
export function bandLabel(band: PayBand, currency: CurrencyCode): string {
  if (band.min === 0) return `Under ${currency} ${compact(band.max ?? 0)}`;
  if (band.max === null) return `${currency} ${compact(band.min)}+`;
  return `${currency} ${compact(band.min)} – ${compact(band.max)}`;
}

/** Short summary for the popup, e.g. "Your hour ≈ AED 87". */
export function hourSummary(pay: PaySettings): string {
  const rate = hourlyRate(pay);
  return rate ? `Your hour ≈ ${formatMoney(rate, pay.currency, rate < 10 ? 2 : 0)}` : 'Pay not set';
}

/** Where the number comes from, e.g. "Band AED 10K – 20K a month · 40h/week". */
export function payDetail(pay: PaySettings): string {
  const hpw = `${hoursPerWeekOf(pay)}h/week`;
  if (pay.mode === 'band') {
    const band = bandsFor(pay.currency)?.[pay.bandIndex];
    if (!band) return hpw;
    return `Range ${bandLabel(band, pay.currency)} a month (using ${formatMoney(bandMonthly(band), pay.currency)}) · ${hpw}`;
  }
  const per = { hour: 'an hour', month: 'a month', year: 'a year' }[pay.period];
  const tax = pay.taxPercent ? ` · ${pay.taxPercent}% tax` : '';
  return `${formatMoney(pay.amount, pay.currency)} ${per} · ${hpw}${tax}`;
}
