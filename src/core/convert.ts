/**
 * Currency conversion with a rate table (fetched elsewhere) and built-in hard pegs as an offline fallback.
 */
import type { CurrencyCode } from './currency';

export interface RateTable {
  /** Currency the rates are quoted against. */
  base: CurrencyCode;
  /** Units of each currency per 1 unit of `base`. */
  rates: Record<CurrencyCode, number>;
  /** Unix ms when the table was fetched. */
  fetchedAt: number;
}

/**
 * Fixed central-bank pegs to the US dollar (units per 1 USD). These do not move, so they work offline:
 * a UAE user browsing amazon.com still gets badges without a network.
 */
export const USD_PEGS: Readonly<Record<CurrencyCode, number>> = {
  USD: 1,
  AED: 3.6725,
  SAR: 3.75,
  QAR: 3.64,
  BHD: 0.376,
  OMR: 0.3845,
  JOD: 0.709,
};

function rateOf(code: CurrencyCode, table: { base: CurrencyCode; rates: Record<string, number> }) {
  if (code === table.base) return 1;
  const r = table.rates[code];
  return typeof r === 'number' && r > 0 && Number.isFinite(r) ? r : undefined;
}

/**
 * Convert `amount` from one currency to another. Uses the rate table when it covers both currencies,
 * otherwise the fixed pegs, otherwise returns null (the caller then shows no badge).
 */
export function convert(
  amount: number,
  from: CurrencyCode,
  to: CurrencyCode,
  table?: RateTable | null,
): number | null {
  if (from === to) return amount;
  for (const t of [table, { base: 'USD', rates: USD_PEGS }]) {
    if (!t) continue;
    const rFrom = rateOf(from, t);
    const rTo = rateOf(to, t);
    if (rFrom !== undefined && rTo !== undefined) return (amount / rFrom) * rTo;
  }
  return null;
}
