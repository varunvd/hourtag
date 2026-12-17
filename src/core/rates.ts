/**
 * Exchange-rate fetching policy: primary source, fallback source, 24h cache, stale-but-usable cache,
 * and a back-off after failures. Dependencies are injected so it is fully unit-testable.
 * Only public rate data is requested; nothing about the user is ever sent.
 */
import type { RateTable } from './convert';

export const PRIMARY_URL = 'https://open.er-api.com/v6/latest/USD';
export const FALLBACK_URL =
  'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json';

export const FRESH_MS = 24 * 60 * 60 * 1000;
export const STALE_MS = 7 * 24 * 60 * 60 * 1000;
export const RETRY_AFTER_FAILURE_MS = 60 * 60 * 1000;
const TIMEOUT_MS = 8000;

export interface CachedRates {
  table: RateTable | null;
  /** Unix ms of the last failed attempt, used to avoid hammering the sources when offline. */
  lastFailureAt?: number;
}

export interface RatesDeps {
  fetchJson: (url: string, timeoutMs: number) => Promise<unknown>;
  now: () => number;
  load: () => Promise<CachedRates | null>;
  save: (value: CachedRates) => Promise<void>;
}

export interface RatesResult {
  table: RateTable | null;
  /** True when the table is older than 24h (shown as "approx" in the tooltip). */
  stale: boolean;
}

function cleanRates(raw: Record<string, unknown>, upper: boolean): Record<string, number> | null {
  const out: Record<string, number> = {};
  for (const [k, v] of Object.entries(raw)) {
    const code = upper ? k.toUpperCase() : k;
    if (/^[A-Z]{3}$/.test(code) && typeof v === 'number' && Number.isFinite(v) && v > 0) {
      out[code] = v;
    }
  }
  // Sanity checks: must look like a real USD table.
  const aed = out.AED;
  if (Object.keys(out).length < 30 || !aed || Math.abs(aed - 3.6725) > 0.05) return null;
  return out;
}

/** open.er-api.com response -> RateTable. */
export function parsePrimary(json: unknown, now: number): RateTable | null {
  const j = json as { result?: unknown; base_code?: unknown; rates?: unknown } | null;
  if (
    !j ||
    j.result !== 'success' ||
    j.base_code !== 'USD' ||
    !j.rates ||
    typeof j.rates !== 'object'
  ) {
    return null;
  }
  const rates = cleanRates(j.rates as Record<string, unknown>, false);
  return rates ? { base: 'USD', rates, fetchedAt: now } : null;
}

/** fawazahmed0 currency-api response -> RateTable. Keys are lower case and include crypto. */
export function parseFallback(json: unknown, now: number): RateTable | null {
  const j = json as { usd?: unknown } | null;
  if (!j || !j.usd || typeof j.usd !== 'object') return null;
  const rates = cleanRates(j.usd as Record<string, unknown>, true);
  return rates ? { base: 'USD', rates, fetchedAt: now } : null;
}

/** Get usable rates: fresh cache, else network (primary then fallback), else stale cache, else null. */
export async function getRates(deps: RatesDeps): Promise<RatesResult> {
  const now = deps.now();
  const cached = await deps.load().catch(() => null);
  const table = cached?.table ?? null;
  const age = table ? now - table.fetchedAt : Infinity;
  if (table && age >= 0 && age < FRESH_MS) return { table, stale: false };

  const recentlyFailed =
    cached?.lastFailureAt !== undefined && now - cached.lastFailureAt < RETRY_AFTER_FAILURE_MS;
  if (!recentlyFailed) {
    const sources: Array<[string, (j: unknown, n: number) => RateTable | null]> = [
      [PRIMARY_URL, parsePrimary],
      [FALLBACK_URL, parseFallback],
    ];
    for (const [url, parse] of sources) {
      try {
        const fresh = parse(await deps.fetchJson(url, TIMEOUT_MS), now);
        if (fresh) {
          await deps.save({ table: fresh });
          return { table: fresh, stale: false };
        }
      } catch {
        // try the next source
      }
    }
    await deps.save({ table, lastFailureAt: now });
  }

  if (table && age < STALE_MS) return { table, stale: true };
  return { table: null, stale: false };
}

/** Default fetch with a timeout, no credentials and no referrer. */
export async function fetchJson(url: string, timeoutMs: number): Promise<unknown> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
      cache: 'no-cache',
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}
