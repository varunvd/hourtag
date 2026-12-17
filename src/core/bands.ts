/**
 * Pay bands: monthly take-home ranges, so people can use HourTag without typing their exact salary.
 * Hand-tuned for the most common currencies; others are derived from the USD bands with rough,
 * static exchange rates (only used to draw band edges, never to convert prices) and rounded.
 */
import type { CurrencyCode } from './currency';

export interface PayBand {
  /** Monthly take-home lower bound (inclusive). */
  min: number;
  /** Upper bound, or null for the open-ended top band. */
  max: number | null;
}

type Edges = readonly number[]; // 5 edges -> 6 bands: <e0, e0-e1, ..., >=e4

const HAND_TUNED: Record<CurrencyCode, Edges> = {
  AED: [5_000, 10_000, 20_000, 35_000, 60_000],
  SAR: [5_000, 10_000, 20_000, 35_000, 60_000],
  QAR: [5_000, 10_000, 20_000, 35_000, 60_000],
  USD: [2_000, 3_500, 5_000, 7_500, 12_000],
  EUR: [1_500, 2_500, 3_500, 5_000, 8_000],
  GBP: [1_500, 2_500, 3_500, 5_000, 8_000],
  INR: [25_000, 50_000, 100_000, 200_000, 400_000],
};

/** Rough units per 1 USD, for band edges only. */
const APPROX_PER_USD: Record<CurrencyCode, number> = {
  AUD: 1.5,
  BHD: 0.376,
  BRL: 5.5,
  CAD: 1.38,
  CHF: 0.8,
  CNY: 7.2,
  EGP: 48,
  HKD: 7.8,
  JPY: 150,
  KWD: 0.307,
  MXN: 18,
  MYR: 4.3,
  NZD: 1.7,
  OMR: 0.3845,
  PHP: 58,
  PKR: 280,
  PLN: 3.7,
  SEK: 9.5,
  SGD: 1.3,
  TRY: 40,
  ZAR: 18,
};

/** Round to a friendly number: 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8 times a power of ten. */
export function niceRound(x: number): number {
  if (!(x > 0)) return 0;
  const steps = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 7.5, 8, 10];
  const pow = 10 ** Math.floor(Math.log10(x));
  const scaled = x / pow;
  const best = steps.reduce((a, b) => (Math.abs(b - scaled) < Math.abs(a - scaled) ? b : a));
  return Number((best * pow).toPrecision(6));
}

function edgesFor(currency: CurrencyCode): Edges | null {
  const tuned = HAND_TUNED[currency];
  if (tuned) return tuned;
  const rate = APPROX_PER_USD[currency];
  if (!rate) return null;
  return HAND_TUNED.USD!.map((e) => niceRound(e * rate));
}

export function bandsFor(currency: CurrencyCode): PayBand[] | null {
  const edges = edgesFor(currency);
  if (!edges) return null;
  const bands: PayBand[] = [{ min: 0, max: edges[0]! }];
  for (let i = 0; i < edges.length - 1; i++) bands.push({ min: edges[i]!, max: edges[i + 1]! });
  bands.push({ min: edges[edges.length - 1]!, max: null });
  return bands;
}

/** Currencies that have bands. Others use exact pay. */
export function hasBands(currency: CurrencyCode): boolean {
  return edgesFor(currency) !== null;
}

/** The monthly figure used for a band: its midpoint, 70% of the edge for the lowest, +25% for the top. */
export function bandMonthly(band: PayBand): number {
  if (band.max === null) return band.min * 1.25;
  if (band.min === 0) return band.max * 0.7;
  return (band.min + band.max) / 2;
}
