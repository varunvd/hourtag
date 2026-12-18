/**
 * Shops the user switched on themselves. Access is requested per site from the popup
 * (optional host permissions), and the content script is registered for exactly those sites.
 */
import { adapterFor } from '@/detect';

const SCRIPT_ID = 'hourtag-user-sites';
const CONTENT_FILE = '/content-scripts/content.js';

/** "https://shop.example/*" for a page URL, or null for non-web pages. */
export function originPattern(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    return `${u.protocol}//${u.hostname}/*`;
  } catch {
    return null;
  }
}

/** Built-in stores already have access from the manifest. */
export function isBuiltInStore(hostname: string): boolean {
  return !!adapterFor(hostname);
}

/** Origins the user granted, minus any wildcard patterns. */
async function grantedSites(): Promise<string[]> {
  const { origins = [] } = await browser.permissions.getAll();
  return origins.filter((o) => {
    const host = /^https?:\/\/([^/]+)\/\*$/.exec(o)?.[1];
    return !!host && !host.includes('*') && !isBuiltInStore(host);
  });
}

/** Register (or update, or remove) the content script for the user's own sites. */
export async function syncUserSites(): Promise<void> {
  const sites = await grantedSites();
  const existing = await browser.scripting.getRegisteredContentScripts({ ids: [SCRIPT_ID] });
  if (!sites.length) {
    if (existing.length) await browser.scripting.unregisterContentScripts({ ids: [SCRIPT_ID] });
    return;
  }
  const script = {
    id: SCRIPT_ID,
    matches: sites,
    js: [CONTENT_FILE],
    runAt: 'document_idle' as const,
  };
  if (existing.length) await browser.scripting.updateContentScripts([script]);
  else await browser.scripting.registerContentScripts([{ ...script, persistAcrossSessions: true }]);
}

/** Run HourTag right away in open tabs of newly granted sites (no reload needed). */
export async function injectInto(origins: string[]): Promise<void> {
  for (const origin of origins) {
    const tabs = await browser.tabs.query({ url: origin }).catch(() => []);
    for (const tab of tabs) {
      if (tab.id === undefined) continue;
      await browser.scripting
        .executeScript({ target: { tabId: tab.id }, files: [CONTENT_FILE] })
        .catch(() => undefined);
    }
  }
}
