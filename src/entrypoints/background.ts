// Background worker: opens the welcome page on install, serves exchange rates and keeps the
// local weekly tally.
// Rates are public data fetched about once a day; no request ever contains anything about the user.
import { fetchJson, getRates, type RatesResult } from '@/core/rates';
import { isHourTagMessage } from '@/lib/messages';
import { sanitizeEntries } from '@/core/stats';
import { addSeen, ratesItem } from '@/lib/storage';
import { injectInto, syncUserSites } from '@/lib/userSites';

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
    void syncUserSites();
  });

  // Sites the user switched on from the popup. Runs here, not in the popup, because Firefox
  // closes the popup while its permission prompt is open.
  browser.runtime.onStartup.addListener(() => void syncUserSites());
  browser.permissions.onAdded.addListener(({ origins = [] }) => {
    void syncUserSites().then(() => injectInto(origins));
  });
  browser.permissions.onRemoved.addListener(() => void syncUserSites());

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    // Only our own extension pages and content scripts can reach this listener.
    if (sender.id !== browser.runtime.id || !isHourTagMessage(message)) return false;
    if (message.type === 'hourtag:seen') {
      void addSeen(sanitizeEntries(message.entries));
      return false;
    }
    void rates().then(sendResponse, () => sendResponse({ table: null, stale: false }));
    return true; // async response
  });
});
