// Runs on the supported stores (see STORE_MATCHES) and on sites the user switched on. Reads prices on the page and adds badges.
// Nothing about the page or the user leaves the browser.
import { Engine } from '@/content/engine';
import { STORE_MATCHES } from '@/lib/sites';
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
    const engine = new Engine(document, { pay, prefs });
    engine.start();

    let current = { pay, prefs };
    const unwatchPay = watchPay((p) => {
      current = { ...current, pay: p };
      engine.update(current);
    });
    const unwatchPrefs = watchPrefs((p) => {
      current = { ...current, prefs: p };
      engine.update(current);
    });
    ctx.onInvalidated(() => {
      unwatchPay();
      unwatchPrefs();
      engine.stop();
    });
  },
});
