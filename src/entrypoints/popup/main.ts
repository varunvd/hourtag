import { hoursPerWeekOf } from '@/core/hours';
import { isSiteDisabled, type Prefs, siteKey, type Theme, toggleSite } from '@/core/settings';
import { weekSummary } from '@/core/stats';
import { clearStats, loadPay, loadPrefs, loadStats, savePrefs } from '@/lib/storage';
import { isBuiltInStore, originPattern } from '@/lib/userSites';
import { hourSummary, payDetail } from '@/ui/format';
import { setTheme } from '@/ui/theme';
import { weekText } from '@/ui/week';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

async function activeSite(): Promise<{ host: string; pattern: string } | null> {
  // activeTab: the URL of the current tab is visible only because the user opened the popup.
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  const pattern = originPattern(tab?.url ?? '');
  return pattern ? { host: new URL(tab!.url!).hostname, pattern } : null;
}

async function init() {
  const [pay, site, stats] = await Promise.all([loadPay(), activeSite(), loadStats()]);
  const host = site?.host ?? null;
  const builtIn = !!host && isBuiltInStore(host);
  const granted =
    !!site && !builtIn && (await browser.permissions.contains({ origins: [site.pattern] }));
  let prefs: Prefs = await loadPrefs();
  setTheme(prefs.theme);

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

  const week = weekSummary(stats, new Date());
  if (pay && prefs.keepStats && week.count > 0) {
    const text = weekText(week, hoursPerWeekOf(pay));
    $('week-hours').textContent = text.hours;
    $('week-detail').textContent = [text.prices, text.equivalent, text.trend]
      .filter(Boolean)
      .join(' · ');
    if (text.topDetail) {
      $('week-top').textContent = text.topDetail;
      $('week-top').hidden = false;
    }
    $('week').hidden = false;
    $('share-btn').addEventListener('click', () => {
      void browser.tabs.create({ url: browser.runtime.getURL('/share.html') });
      window.close();
    });
    $('clear-stats').addEventListener('click', async () => {
      await clearStats();
      $('week').hidden = true;
      $('week-empty').hidden = false;
    });
  } else if (pay && prefs.keepStats) {
    $('week-empty').hidden = false;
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

  const statsOn = $<HTMLInputElement>('stats-on');
  statsOn.checked = prefs.keepStats;
  statsOn.addEventListener('change', async () => {
    prefs = { ...prefs, keepStats: statsOn.checked };
    await savePrefs(prefs);
    if (!statsOn.checked) $('week').hidden = $('week-empty').hidden = true;
  });

  for (const radio of document.querySelectorAll<HTMLInputElement>('input[name="theme"]')) {
    radio.checked = radio.value === prefs.theme;
    radio.addEventListener('change', async () => {
      prefs = { ...prefs, theme: radio.value as Theme };
      setTheme(prefs.theme);
      await savePrefs(prefs);
    });
  }

  realityOn.checked = prefs.realityCheck;
  realityOn.addEventListener('change', async () => {
    prefs = { ...prefs, realityCheck: realityOn.checked };
    await savePrefs(prefs);
  });
}

void init();
