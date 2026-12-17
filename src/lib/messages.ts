/**
 * Messages between content scripts / pages and the background worker.
 */
import type { RatesResult } from '@/core/rates';

export interface GetRatesMessage {
  type: 'hourtag:getRates';
}

export type HourTagMessage = GetRatesMessage;

export function isHourTagMessage(m: unknown): m is HourTagMessage {
  return !!m && typeof m === 'object' && (m as { type?: unknown }).type === 'hourtag:getRates';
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
