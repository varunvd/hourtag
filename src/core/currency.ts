/**
 * Currency tokens (symbols, codes, local abbreviations) -> ISO 4217 codes.
 * Pure data + helpers; no browser APIs.
 */

export type CurrencyCode = string; // ISO 4217, upper case

export interface CurrencyHint {
  /** Page hostname, used to resolve ambiguous symbols such as "$" or "kr". */
  hostname?: string;
  /** Currency the page declares elsewhere (JSON-LD, meta tags); wins over guesses. */
  pageCurrency?: CurrencyCode;
}

/** Common ISO codes recognised in text. Rates for any other code still work if the rate source has it. */
export const KNOWN_CODES: readonly CurrencyCode[] = [
  'AED', 'AUD', 'BHD', 'BRL', 'CAD', 'CHF', 'CNY', 'CZK', 'DKK', 'EGP', 'EUR', 'GBP', 'HKD', 'HUF',
  'IDR', 'ILS', 'INR', 'JOD', 'JPY', 'KRW', 'KWD', 'LKR', 'MAD', 'MXN', 'MYR', 'NGN', 'NOK', 'NZD',
  'OMR', 'PHP', 'PKR', 'PLN', 'QAR', 'RON', 'SAR', 'SEK', 'SGD', 'THB', 'TRY', 'TWD', 'USD', 'VND',
  'ZAR',
]; // prettier-ignore

/** Unambiguous tokens. Keys are matched case-sensitively except where noted in `CASE_INSENSITIVE`. */
const FIXED: Record<string, CurrencyCode> = {
  '€': 'EUR',
  '£': 'GBP',
  '₹': 'INR',
  'Rs.': 'INR',
  Rs: 'INR',
  '₨': 'PKR',
  'د.إ': 'AED',
  'د.إ.': 'AED',
  درهم: 'AED',
  Dhs: 'AED',
  Dh: 'AED',
  'ر.س': 'SAR',
  'ر.س.': 'SAR',
  ريال: 'SAR',
  SR: 'SAR',
  'ر.ق': 'QAR',
  'د.ك': 'KWD',
  'د.ب': 'BHD',
  'ر.ع.': 'OMR',
  'ر.ع': 'OMR',
  'ج.م': 'EGP',
  US$: 'USD',
  'US $': 'USD', // eBay
  'AU $': 'AUD',
  'C $': 'CAD',
  // U+20C3 UAE DIRHAM SIGN (Unicode 17, 2025); most sites still draw it with an icon font.
  '\u20C3': 'AED',
  C$: 'CAD',
  CA$: 'CAD',
  A$: 'AUD',
  AU$: 'AUD',
  NZ$: 'NZD',
  HK$: 'HKD',
  S$: 'SGD',
  R$: 'BRL',
  Mex$: 'MXN',
  MX$: 'MXN',
  'E£': 'EGP',
  '₩': 'KRW',
  '₺': 'TRY',
  '₪': 'ILS',
  '₫': 'VND',
  '₱': 'PHP',
  '₦': 'NGN',
  '฿': 'THB',
  zł: 'PLN',
  Kč: 'CZK',
  Ft: 'HUF',
  lei: 'RON',
  RM: 'MYR',
  Rp: 'IDR',
  CHF: 'CHF',
  'Fr.': 'CHF',
};

/** Ambiguous symbols: resolved by the page's country, else the default. */
const AMBIGUOUS: Record<string, { default: CurrencyCode; byTld: Record<string, CurrencyCode> }> = {
  $: {
    default: 'USD',
    byTld: { ca: 'CAD', au: 'AUD', nz: 'NZD', sg: 'SGD', hk: 'HKD', mx: 'MXN', tw: 'TWD' },
  },
  '¥': { default: 'JPY', byTld: { cn: 'CNY' } },
  '￥': { default: 'JPY', byTld: { cn: 'CNY' } },
  kr: { default: 'SEK', byTld: { se: 'SEK', no: 'NOK', dk: 'DKK' } },
  'kr.': { default: 'DKK', byTld: { se: 'SEK', no: 'NOK', dk: 'DKK' } },
};

/** Digits after the decimal point for currencies that are not the usual 2. */
const MINOR_UNITS: Record<CurrencyCode, number> = {
  JPY: 0,
  KRW: 0,
  VND: 0,
  IDR: 0,
  HUF: 0,
  BHD: 3,
  KWD: 3,
  OMR: 3,
  JOD: 3,
};

export function minorUnits(code: CurrencyCode): number {
  return MINOR_UNITS[code] ?? 2;
}

/** Every token the text scanner should look for, longest first so "US$" wins over "$". */
export const CURRENCY_TOKENS: readonly string[] = [
  ...new Set([...Object.keys(FIXED), ...Object.keys(AMBIGUOUS), ...KNOWN_CODES]),
].sort((a, b) => b.length - a.length);

/** Last label of the hostname, with common second-level shapes handled ("amazon.co.uk" -> "uk"). */
export function tldOf(hostname: string | undefined): string | undefined {
  if (!hostname) return undefined;
  const parts = hostname.toLowerCase().split('.');
  return parts[parts.length - 1];
}

/** Resolve a currency token found on a page to an ISO code, or undefined if unknown. */
export function resolveCurrency(token: string, hint: CurrencyHint = {}): CurrencyCode | undefined {
  const t = token.trim();
  const upper = t.toUpperCase();
  if (KNOWN_CODES.includes(upper) && /^[A-Za-z]{3}$/.test(t)) return upper;
  const fixed = FIXED[t];
  if (fixed) return fixed;
  const amb = AMBIGUOUS[t] ?? AMBIGUOUS[t.toLowerCase()];
  if (amb) {
    if (
      hint.pageCurrency &&
      Object.values(amb.byTld).concat(amb.default).includes(hint.pageCurrency)
    ) {
      return hint.pageCurrency;
    }
    const tld = tldOf(hint.hostname);
    return (tld && amb.byTld[tld]) || amb.default;
  }
  return undefined;
}

export function isCurrencyCode(value: unknown): value is CurrencyCode {
  return typeof value === 'string' && /^[A-Z]{3}$/.test(value);
}
