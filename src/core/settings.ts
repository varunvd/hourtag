/**
 * Settings shapes and validation. Everything read from storage goes through these sanitizers,
 * so a corrupted or old value can never crash the content script.
 */
import { bandsFor } from './bands';
import { type CurrencyCode, isCurrencyCode } from './currency';
import type { PayPeriod, PaySettings } from './hours';

export interface Prefs {
  /** Hide all badges without turning the extension off. */
  hideBadges: boolean;
  /** Show the "that's 3 Fridays" line in the tooltip. */
  realityCheck: boolean;
  /** Hostnames where HourTag is switched off. */
  disabledSites: string[];
  /** Keep the local weekly tally ("This week you looked at 214 hours of stuff"). */
  keepStats: boolean;
  /** Look of HourTag's own pages and badges. "auto" follows the system and, for badges, the page. */
  theme: Theme;
}

export type Theme = 'auto' | 'light' | 'dark';
const THEMES: readonly Theme[] = ['auto', 'light', 'dark'];

export const DEFAULT_PREFS: Prefs = {
  hideBadges: false,
  realityCheck: true,
  disabledSites: [],
  keepStats: true,
  theme: 'auto',
};

const PERIODS: readonly PayPeriod[] = ['hour', 'month', 'year'];

function positiveNumber(v: unknown, max = Number.MAX_SAFE_INTEGER): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= max ? v : undefined;
}

export function sanitizePay(raw: unknown): PaySettings | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (!isCurrencyCode(r.currency)) return null;
  const hoursPerWeek = positiveNumber(r.hoursPerWeek, 168);
  if (r.mode === 'band') {
    const bands = bandsFor(r.currency);
    const i = r.bandIndex;
    if (!bands || typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= bands.length) {
      return null;
    }
    return {
      mode: 'band',
      currency: r.currency,
      bandIndex: i,
      ...(hoursPerWeek && { hoursPerWeek }),
    };
  }
  if (r.mode === 'exact') {
    const amount = positiveNumber(r.amount);
    if (!amount || !PERIODS.includes(r.period as PayPeriod)) return null;
    const taxPercent = positiveNumber(r.taxPercent, 99);
    return {
      mode: 'exact',
      currency: r.currency,
      amount,
      period: r.period as PayPeriod,
      ...(hoursPerWeek && { hoursPerWeek }),
      ...(taxPercent && { taxPercent }),
    };
  }
  return null;
}

export function sanitizePrefs(raw: unknown): Prefs {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const sites = Array.isArray(r.disabledSites)
    ? r.disabledSites.filter((s): s is string => typeof s === 'string' && s.length < 256)
    : [];
  return {
    hideBadges: typeof r.hideBadges === 'boolean' ? r.hideBadges : DEFAULT_PREFS.hideBadges,
    realityCheck: typeof r.realityCheck === 'boolean' ? r.realityCheck : DEFAULT_PREFS.realityCheck,
    disabledSites: [...new Set(sites)].slice(0, 1000),
    keepStats: typeof r.keepStats === 'boolean' ? r.keepStats : DEFAULT_PREFS.keepStats,
    theme: THEMES.includes(r.theme as Theme) ? (r.theme as Theme) : DEFAULT_PREFS.theme,
  };
}

/** "www.amazon.ae" and "amazon.ae" are the same site for the on/off switch. */
export function siteKey(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

export function isSiteDisabled(prefs: Prefs, hostname: string): boolean {
  return prefs.disabledSites.includes(siteKey(hostname));
}

export function toggleSite(prefs: Prefs, hostname: string, disabled: boolean): Prefs {
  const key = siteKey(hostname);
  const rest = prefs.disabledSites.filter((s) => s !== key);
  return { ...prefs, disabledSites: disabled ? [...rest, key] : rest };
}

/** Region of a BCP 47 locale -> likely pay currency. Used only to pre-select the dropdown. */
const REGION_CURRENCY: Record<string, CurrencyCode> = {
  AE: 'AED', SA: 'SAR', QA: 'QAR', KW: 'KWD', BH: 'BHD', OM: 'OMR', JO: 'JOD', EG: 'EGP',
  US: 'USD', GB: 'GBP', IN: 'INR', PK: 'PKR', LK: 'LKR', PH: 'PHP', CA: 'CAD', AU: 'AUD',
  NZ: 'NZD', SG: 'SGD', HK: 'HKD', JP: 'JPY', CN: 'CNY', KR: 'KRW', CH: 'CHF', SE: 'SEK',
  NO: 'NOK', DK: 'DKK', PL: 'PLN', CZ: 'CZK', HU: 'HUF', RO: 'RON', TR: 'TRY', IL: 'ILS',
  BR: 'BRL', MX: 'MXN', ZA: 'ZAR', NG: 'NGN', MY: 'MYR', ID: 'IDR', TH: 'THB', VN: 'VND',
  MA: 'MAD', TW: 'TWD',
  DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', BE: 'EUR', AT: 'EUR', IE: 'EUR',
  PT: 'EUR', FI: 'EUR', GR: 'EUR', LU: 'EUR', SK: 'EUR', SI: 'EUR', EE: 'EUR', LV: 'EUR',
  LT: 'EUR', HR: 'EUR', CY: 'EUR', MT: 'EUR',
}; // prettier-ignore

export function guessCurrency(locales: readonly string[]): CurrencyCode {
  for (const loc of locales) {
    const region = /[-_]([A-Za-z]{2})(?:$|[-_])/.exec(loc)?.[1]?.toUpperCase();
    if (region && REGION_CURRENCY[region]) return REGION_CURRENCY[region];
  }
  return 'USD';
}

/** A believable example price for the onboarding preview, in the user's currency. */
const EXAMPLES: Record<CurrencyCode, number> = {
  AED: 899, SAR: 899, QAR: 899, USD: 249, EUR: 229, GBP: 199, INR: 19_999, PKR: 59_999,
  CAD: 329, AUD: 379, JPY: 34_800, CHF: 229, SEK: 2_499, NOK: 2_699, DKK: 1_799, PLN: 999,
  BRL: 1_299, MXN: 4_499, ZAR: 4_299, EGP: 11_999, KWD: 75, BHD: 95, OMR: 95, JOD: 175,
}; // prettier-ignore

export function examplePrice(currency: CurrencyCode): number {
  return EXAMPLES[currency] ?? 249;
}
