// Background worker: opens the welcome page on install and serves exchange rates.
// Rates are public data fetched about once a day; no request ever contains anything about the user.
import { fetchJson, getRates, type RatesResult } from '@/core/rates';
import { isHourTagMessage } from '@/lib/messages';
import { ratesItem } from '@/lib/storage';

let inFlight: Promise<RatesResult> | null = null;

function rates(): Promise<RatesResult> {
  inFlight ??= getRates({
    fetchJson,
    now: () => Date.now(),
    load: () => ratesItem.getValue(),
    save: (v) => ratesItem.setValue(v),
  }).finally(() => {
    inFlight = null;
  });
  return inFlight;
}

export default defineBackground(() => {
  browser.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === 'install') {
      void browser.tabs.create({ url: browser.runtime.getURL('/options.html?welcome=1') });
    }
  });

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    // Only our own extension pages and content scripts can reach this listener.
    if (sender.id !== browser.runtime.id || !isHourTagMessage(message)) return false;
    void rates().then(sendResponse, () => sendResponse({ table: null, stale: false }));
    return true; // async response
  });
});
