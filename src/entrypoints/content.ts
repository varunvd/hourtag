// Runs on the supported stores (see STORE_MATCHES) and on sites the user switched on. Reads prices on the page and adds badges.
// Nothing about the page or the user leaves the browser.
import { Engine } from '@/content/engine';
import { Tally } from '@/content/tally';
import { STORE_MATCHES } from '@/lib/sites';
import { reportSeen } from '@/lib/messages';
import { loadPay, loadPrefs, watchPay, watchPrefs } from '@/lib/storage';

export default defineContentScript({
  matches: STORE_MATCHES,
  runAt: 'document_idle',
  async main(ctx) {
    // The script can be injected again when a site is switched on; run once per page.
    const flag = globalThis as { __hourtagRunning?: boolean };
    if (flag.__hourtagRunning) return;
    flag.__hourtagRunning = true;
    const [pay, prefs] = await Promise.all([loadPay(), loadPrefs()]);
    let current = { pay, prefs };
    const tally = new Tally(document, reportSeen);
    const engine = new Engine(
      document,
      { pay, prefs },
      {
        onPriceShown: (hours, f) => {
          if (current.prefs.keepStats) tally.add(hours, f);
        },
      },
    );
    engine.start();

    const unwatchPay = watchPay((p) => {
      current = { ...current, pay: p };
      engine.update(current);
    });
    const unwatchPrefs = watchPrefs((p) => {
      current = { ...current, prefs: p };
      engine.update(current);
    });
    const flush = () => tally.flush();
    addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush();
    });
    ctx.onInvalidated(() => {
      flush();
      unwatchPay();
      unwatchPrefs();
      engine.stop();
    });
  },
});
