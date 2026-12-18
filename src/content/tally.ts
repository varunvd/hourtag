/**
 * Collects the prices this page showed badges for and hands them over in small batches for the
 * weekly tally. Each price counts once per page, however often the page re-renders it.
 */
import type { SeenEntry } from '@/core/stats';
import { siteKey } from '@/core/settings';
import type { FoundPrice } from '@/detect/types';
import { formatMoney } from '@/ui/format';

const FLUSH_MS = 4000;
const MAX_KEYS = 5000;

export class Tally {
  private keys = new Set<string>();
  private page = '';
  private pending: SeenEntry[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly doc: Document,
    private readonly send: (entries: SeenEntry[]) => void,
  ) {}

  add(hours: number, f: FoundPrice): void {
    const { pathname, search, hostname } = this.doc.location;
    const page = pathname + search;
    if (page !== this.page) {
      // A new page (single-page apps change the URL without reloading): count afresh.
      this.page = page;
      this.keys.clear();
    }
    const key = `${f.amount}|${f.currency}`;
    if (this.keys.has(key) || this.keys.size >= MAX_KEYS) return;
    this.keys.add(key);
    this.pending.push({
      hours,
      price: formatMoney(f.amount, f.currency, Number.isInteger(f.amount) ? 0 : 2),
      site: siteKey(hostname),
    });
    this.timer ??= setTimeout(() => this.flush(), FLUSH_MS);
  }

  flush(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const batch = this.pending;
    this.pending = [];
    if (batch.length) this.send(batch);
  }
}
