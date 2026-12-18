/**
 * Messages between content scripts / pages and the background worker.
 */
import type { RatesResult } from '@/core/rates';
import type { SeenEntry } from '@/core/stats';

export interface GetRatesMessage {
  type: 'hourtag:getRates';
}

/** Prices a content script showed badges for, for the weekly tally. */
export interface SeenMessage {
  type: 'hourtag:seen';
  entries: SeenEntry[];
}

export type HourTagMessage = GetRatesMessage | SeenMessage;

export function isHourTagMessage(m: unknown): m is HourTagMessage {
  const type = !!m && typeof m === 'object' ? (m as { type?: unknown }).type : undefined;
  return type === 'hourtag:getRates' || type === 'hourtag:seen';
}

/** Ask the background worker for exchange rates. Resolves to "no rates" on any error. */
export async function requestRates(): Promise<RatesResult> {
  try {
    const res = (await browser.runtime.sendMessage({ type: 'hourtag:getRates' })) as RatesResult;
    return res && typeof res === 'object' ? res : { table: null, stale: false };
  } catch {
    return { table: null, stale: false };
  }
}

export function reportSeen(entries: SeenEntry[]): void {
  if (!entries.length) return;
  const message: SeenMessage = { type: 'hourtag:seen', entries };
  // Fire and forget: losing a batch only makes the tally a little low.
  browser.runtime.sendMessage(message).catch(() => {});
}
