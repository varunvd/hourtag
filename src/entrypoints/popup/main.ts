import { isSiteDisabled, type Prefs, siteKey, toggleSite } from '@/core/settings';
import { loadPay, loadPrefs, savePrefs } from '@/lib/storage';
import { hourSummary, payDetail } from '@/ui/format';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function activeHostname(): Promise<string | null> {
  // activeTab: the URL of the current tab is visible only because the user opened the popup.
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  try {
    const url = new URL(tab?.url ?? '');
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.hostname : null;
  } catch {
    return null;
  }
}

async function init() {
  const [pay, host] = await Promise.all([loadPay(), activeHostname()]);
  let prefs: Prefs = await loadPrefs();

  const openSettings = () => {
    void browser.runtime.openOptionsPage();
    window.close();
  };
  $('setup-btn').addEventListener('click', openSettings);
  $('edit-btn').addEventListener('click', openSettings);

  if (pay) {
    $('rate').textContent = hourSummary(pay);
    $('detail').textContent = payDetail(pay);
    $('summary').hidden = false;
  } else {
    $('setup').hidden = false;
  }

  const siteOn = $<HTMLInputElement>('site-on');
  const badgesOn = $<HTMLInputElement>('badges-on');
  const realityOn = $<HTMLInputElement>('reality-on');

  if (host) {
    $('site-row').hidden = false;
    $('site-name').textContent = siteKey(host);
    siteOn.checked = !isSiteDisabled(prefs, host);
    siteOn.addEventListener('change', async () => {
      prefs = toggleSite(prefs, host, !siteOn.checked);
      await savePrefs(prefs);
    });
  }

  badgesOn.checked = !prefs.hideBadges;
  badgesOn.addEventListener('change', async () => {
    prefs = { ...prefs, hideBadges: !badgesOn.checked };
    await savePrefs(prefs);
  });

  realityOn.checked = prefs.realityCheck;
  realityOn.addEventListener('change', async () => {
    prefs = { ...prefs, realityCheck: realityOn.checked };
    await savePrefs(prefs);
  });
}

void init();
