import { describe, expect, it, vi } from 'vitest';
import {
  type CachedRates,
  FALLBACK_URL,
  FRESH_MS,
  getRates,
  parseFallback,
  parsePrimary,
  PRIMARY_URL,
  RETRY_AFTER_FAILURE_MS,
  STALE_MS,
} from '../../src/core/rates';

const NOW = 1_800_000_000_000;

function usdRates(extra: Record<string, number> = {}) {
  const rates: Record<string, number> = { USD: 1, AED: 3.6725, EUR: 0.85, GBP: 0.74, INR: 88 };
  for (let i = 0; i < 40; i++)
    rates[`X${String.fromCharCode(65 + (i % 26))}${i < 26 ? 'A' : 'B'}`] = i + 1;
  return { ...rates, ...extra };
}

const primaryJson = { result: 'success', base_code: 'USD', rates: usdRates() };
const fallbackJson = {
  date: '2026-12-17',
  usd: Object.fromEntries(
    Object.entries(usdRates({ BTC: 0.00001 })).map(([k, v]) => [k.toLowerCase(), v]),
  ),
};

function deps(opts: { cached?: CachedRates | null; responses?: Record<string, unknown | Error> }) {
  let store: CachedRates | null = opts.cached ?? null;
  const fetchJson = vi.fn(async (url: string) => {
    const r = opts.responses?.[url];
    if (r === undefined || r instanceof Error) throw r ?? new Error('offline');
    return r;
  });
  return {
    fetchJson,
    now: () => NOW,
    load: async () => store,
    save: async (v: CachedRates) => {
      store = v;
    },
    get stored() {
      return store;
    },
  };
}

describe('rate parsers', () => {
  it('parses the primary source', () => {
    const t = parsePrimary(primaryJson, NOW)!;
    expect(t.base).toBe('USD');
    expect(t.rates.AED).toBe(3.6725);
    expect(t.fetchedAt).toBe(NOW);
  });

  it('parses the fallback source, upper-casing codes', () => {
    const t = parseFallback(fallbackJson, NOW)!;
    expect(t.rates.EUR).toBe(0.85);
    expect(t.rates.btc).toBeUndefined();
  });

  it.each([
    null,
    {},
    { result: 'error' },
    { result: 'success', base_code: 'EUR', rates: usdRates() },
    { result: 'success', base_code: 'USD', rates: { AED: 3.6725 } }, // too few
    { result: 'success', base_code: 'USD', rates: usdRates({ AED: 5 }) }, // AED peg broken = bad data
  ])('rejects bad primary data %#', (json) => {
    expect(parsePrimary(json, NOW)).toBeNull();
  });
});

describe('getRates', () => {
  const freshTable = { base: 'USD', rates: usdRates(), fetchedAt: NOW - 1000 };

  it('uses a fresh cache without network', async () => {
    const d = deps({ cached: { table: freshTable } });
    expect(await getRates(d)).toEqual({ table: freshTable, stale: false });
    expect(d.fetchJson).not.toHaveBeenCalled();
  });

  it('fetches from the primary when the cache is old', async () => {
    const old = { ...freshTable, fetchedAt: NOW - FRESH_MS - 1 };
    const d = deps({ cached: { table: old }, responses: { [PRIMARY_URL]: primaryJson } });
    const r = await getRates(d);
    expect(r.stale).toBe(false);
    expect(r.table!.fetchedAt).toBe(NOW);
    expect(d.stored!.table!.fetchedAt).toBe(NOW);
  });

  it('falls back to the second source', async () => {
    const d = deps({
      responses: { [PRIMARY_URL]: new Error('down'), [FALLBACK_URL]: fallbackJson },
    });
    const r = await getRates(d);
    expect(r.table!.rates.GBP).toBe(0.74);
    expect(d.fetchJson).toHaveBeenCalledTimes(2);
  });

  it('falls back when the primary returns junk', async () => {
    const d = deps({
      responses: { [PRIMARY_URL]: { result: 'error' }, [FALLBACK_URL]: fallbackJson },
    });
    expect((await getRates(d)).table).not.toBeNull();
  });

  it('uses a stale cache offline and remembers the failure', async () => {
    const old = { ...freshTable, fetchedAt: NOW - 3 * FRESH_MS };
    const d = deps({ cached: { table: old } });
    expect(await getRates(d)).toEqual({ table: old, stale: true });
    expect(d.stored!.lastFailureAt).toBe(NOW);
  });

  it('gives up on a cache older than a week', async () => {
    const ancient = { ...freshTable, fetchedAt: NOW - STALE_MS - 1 };
    const d = deps({ cached: { table: ancient } });
    expect(await getRates(d)).toEqual({ table: null, stale: false });
  });

  it('does not retry the network within an hour of a failure', async () => {
    const d = deps({
      cached: { table: null, lastFailureAt: NOW - RETRY_AFTER_FAILURE_MS / 2 },
      responses: { [PRIMARY_URL]: primaryJson },
    });
    expect((await getRates(d)).table).toBeNull();
    expect(d.fetchJson).not.toHaveBeenCalled();
  });

  it('survives a broken cache', async () => {
    const d = deps({ responses: { [PRIMARY_URL]: primaryJson } });
    d.load = async () => {
      throw new Error('corrupt');
    };
    expect((await getRates(d)).table).not.toBeNull();
  });
});
