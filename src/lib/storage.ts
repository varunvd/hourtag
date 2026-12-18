/**
 * Typed wrappers around the extension's local storage. Nothing here is ever synced or sent anywhere.
 */
import { storage } from 'wxt/utils/storage';
import type { PaySettings } from '@/core/hours';
import type { CachedRates } from '@/core/rates';
import { type Prefs, sanitizePay, sanitizePrefs } from '@/core/settings';
import { recordSeen, sanitizeStats, type SeenEntry, type Stats } from '@/core/stats';

const payItem = storage.defineItem<unknown>('local:pay');
const prefsItem = storage.defineItem<unknown>('local:prefs');
const statsItem = storage.defineItem<unknown>('local:stats');
export const ratesItem = storage.defineItem<CachedRates>('local:rates');

export async function loadPay(): Promise<PaySettings | null> {
  return sanitizePay(await payItem.getValue());
}

export async function savePay(pay: PaySettings): Promise<void> {
  const clean = sanitizePay(pay);
  if (!clean) throw new Error('Invalid pay settings');
  await payItem.setValue(clean);
}

export async function loadPrefs(): Promise<Prefs> {
  return sanitizePrefs(await prefsItem.getValue());
}

export async function savePrefs(prefs: Prefs): Promise<void> {
  await prefsItem.setValue(sanitizePrefs(prefs));
}

export function watchPay(cb: (pay: PaySettings | null) => void): () => void {
  return payItem.watch((v) => cb(sanitizePay(v)));
}

export function watchPrefs(cb: (prefs: Prefs) => void): () => void {
  return prefsItem.watch((v) => cb(sanitizePrefs(v)));
}

export async function loadStats(): Promise<Stats> {
  return sanitizeStats(await statsItem.getValue());
}

export async function clearStats(): Promise<void> {
  await statsItem.removeValue();
}

let statsWrite: Promise<void> = Promise.resolve();

/** Adds to the weekly tally. Writes are queued so batches from several tabs never overwrite each other. */
export function addSeen(entries: SeenEntry[], now = new Date()): Promise<void> {
  statsWrite = statsWrite
    .then(async () => {
      if (!(await loadPrefs()).keepStats) return;
      await statsItem.setValue(recordSeen(await loadStats(), entries, now));
    })
    .catch(() => {});
  return statsWrite;
}
