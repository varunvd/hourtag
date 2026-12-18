import { isSiteDisabled, type Prefs, siteKey, toggleSite } from '@/core/settings';
import { loadPay, loadPrefs, savePrefs } from '@/lib/storage';
import { isBuiltInStore, originPattern } from '@/lib/userSites';
import { hourSummary, payDetail } from '@/ui/format';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function activeSite(): Promise<{ host: string; pattern: string } | null> {
  // activeTab: the URL of the current tab is visible only because the user opened the popup.
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const pattern = originPattern(tab?.url ?? '');
  return pattern ? { host: new URL(tab!.url!).hostname, pattern } : null;
}

async function init() {
  const [pay, site] = await Promise.all([loadPay(), activeSite()]);
  const host = site?.host ?? null;
  const builtIn = !!host && isBuiltInStore(host);
  const granted =
    !!site && !builtIn && (await browser.permissions.contains({ origins: [site.pattern] }));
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

  if (site && !builtIn && !granted) {
    $('site-access').hidden = false;
    $('access-host').textContent = siteKey(site.host);
    $('enable-site').addEventListener('click', () => {
      // Must run straight from the click. The background script takes over once access is granted.
      void browser.permissions.request({ origins: [site.pattern] }).then((ok) => {
        if (ok) window.close();
      });
    });
  }

  if (site && granted) {
    $('remove-row').hidden = false;
    $('remove-site').addEventListener('click', async () => {
      await browser.permissions.remove({ origins: [site.pattern] });
      $('remove-row').textContent = 'Removed. Badges disappear when you reload the page.';
      $('site-row').hidden = true;
    });
  }

  if (host && (builtIn || granted)) {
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
