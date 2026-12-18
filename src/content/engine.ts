/**
 * Content-script engine: reads settings, finds prices, renders badges and keeps up with page
 * changes through one throttled MutationObserver. Does nothing at all when switched off.
 */
import { convert, type RateTable } from '@/core/convert';
import type { CurrencyCode } from '@/core/currency';
import { formatHours } from '@/core/duration';
import { describeWork, hourlyRate, hoursFor, hoursPerWeekOf, type PaySettings } from '@/core/hours';
import { realityCheck } from '@/core/reality';
import { isSiteDisabled, type Prefs } from '@/core/settings';
import { BADGE_TAG, detect, type FoundPrice, type PageInfo, readPage } from '@/detect';
import { requestRates } from '@/lib/messages';
import { formatMoney } from '@/ui/format';
import { type BadgeView, createBadge, removeTooltip, renderBadge, themeFor } from './badge';

const MIN_INTERVAL_MS = 750;
const MAX_BADGES = 400;
const INSIDE_TAGS = new Set(['TD', 'TH', 'LI', 'DD', 'DT']);
const CHUNK = 40;
const SLICE_MS = 8;

/** The biggest type used inside the price element (the digits may sit in a styled child). */
function fontSize(el: Element): number {
  const view = el.ownerDocument.defaultView;
  if (!view) return 0;
  let max = parseFloat(view.getComputedStyle(el).fontSize) || 0;
  const inner = el.querySelectorAll('*');
  for (let i = 0; i < inner.length && i < 12; i++) {
    max = Math.max(max, parseFloat(view.getComputedStyle(inner[i]!).fontSize) || 0);
  }
  return max;
}

export interface EngineSettings {
  pay: PaySettings | null;
  prefs: Prefs;
}

export interface EngineOptions {
  /** Called once per newly badged price, with its hours (for the weekly summary). */
  onPriceShown?: (hours: number, found: FoundPrice) => void;
}

export class Engine {
  private settings: EngineSettings;
  private page: PageInfo | null = null;
  private seen = new WeakMap<Element, string>();
  private badges = new Map<Element, HTMLElement>();
  private observer: MutationObserver | null = null;
  private pendingRoots = new Set<Node>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastRun = 0;
  private rates: { table: RateTable | null; stale: boolean } | null = null;
  private ratesRequested = false;
  /** The page's main price: the largest price matching the structured main price. */
  private primary: { el: Element; size: number } | null = null;
  private lastFound = new Map<Element, FoundPrice>();
  private queue: FoundPrice[] = [];
  private draining = false;

  constructor(
    private readonly doc: Document,
    settings: EngineSettings,
    private readonly options: EngineOptions = {},
  ) {
    this.settings = settings;
  }

  private get active(): boolean {
    const { pay, prefs } = this.settings;
    return (
      !!pay &&
      hourlyRate(pay) !== null &&
      !prefs.hideBadges &&
      !isSiteDisabled(prefs, this.doc.location.hostname)
    );
  }

  start(): void {
    if (!this.active) return;
    this.page = readPage(this.doc);
    this.scan(this.doc.body);
    this.observe();
  }

  /** Apply new settings: clear everything and start again. */
  update(settings: EngineSettings): void {
    this.settings = settings;
    this.stop();
    this.start();
  }

  stop(): void {
    this.observer?.disconnect();
    this.observer = null;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.pendingRoots.clear();
    this.queue = [];
    for (const host of this.badges.values()) host.remove();
    this.badges.clear();
    this.seen = new WeakMap();
    this.primary = null;
    this.lastFound.clear();
    removeTooltip();
  }

  private observe(): void {
    this.observer = new MutationObserver((mutations) => {
      for (const m of mutations) {
        const target = m.target;
        const el =
          target.nodeType === Node.ELEMENT_NODE ? (target as Element) : target.parentElement;
        if (!el || el.closest(BADGE_TAG)) continue;
        if (m.type === 'characterData') {
          this.pendingRoots.add(el);
          continue;
        }
        let relevant = m.removedNodes.length > 0;
        for (const n of m.addedNodes) {
          if (
            n.nodeType === Node.ELEMENT_NODE &&
            (n as Element).tagName === BADGE_TAG.toUpperCase()
          ) {
            continue;
          }
          relevant = true;
          this.pendingRoots.add(n.nodeType === Node.TEXT_NODE ? el : n);
        }
        if (relevant && m.removedNodes.length) this.pendingRoots.add(el);
      }
      if (this.pendingRoots.size) this.schedule();
    });
    this.observer.observe(this.doc.body, { childList: true, subtree: true, characterData: true });
  }

  /** At most one scan per MIN_INTERVAL_MS, run when the browser is idle. */
  private schedule(): void {
    if (this.timer) return;
    const wait = Math.max(0, this.lastRun + MIN_INTERVAL_MS - Date.now());
    this.timer = setTimeout(() => {
      const run = () => {
        this.timer = null;
        this.lastRun = Date.now();
        const roots = [...this.pendingRoots].filter((n) => n.isConnected);
        this.pendingRoots.clear();
        const top = roots.filter((r) => !roots.some((o) => o !== r && o.contains(r)));
        this.sweep();
        for (const r of top) this.scan(r as ParentNode);
      };
      const ric = (globalThis as { requestIdleCallback?: typeof requestIdleCallback })
        .requestIdleCallback;
      if (ric) ric(run, { timeout: 500 });
      else run();
    }, wait);
  }

  /** Remove badges whose price element left the page (SPA re-renders). */
  private sweep(): void {
    for (const [el, host] of this.badges) {
      if (!el.isConnected) {
        host.remove();
        this.badges.delete(el);
      }
    }
  }

  private scan(root: ParentNode): void {
    if (!this.page || !this.settings.pay) return;
    const found = detect(root, this.page, {
      hostname: this.doc.location.hostname,
      pageCurrency: this.page.main?.currency,
      seen: this.seen,
      // Always leave room to refresh prices that changed, even at the cap.
      limit: Math.max(20, MAX_BADGES - this.badges.size - this.queue.length),
    });
    const queued = new Set(this.queue.map((f) => f.el));
    this.queue.push(...found.filter((f) => !queued.has(f.el)));
    this.drain();
  }

  /** Render queued prices in small chunks so a huge listing never blocks the page. */
  private drain(): void {
    if (this.draining) return;
    this.draining = true;
    const slice = () => {
      const start = performance.now();
      let needRates = false;
      while (this.queue.length && performance.now() - start < SLICE_MS) {
        const chunk = this.queue.splice(0, CHUNK).filter((f) => f.el.isConnected);
        // Read phase first (styles), then write phase (DOM), so the browser lays out once.
        const forced = this.settings.prefs.theme;
        const themes = chunk.map((f) =>
          this.badges.has(f.el) ? null : forced === 'auto' ? themeFor(f.el) : forced,
        );
        const sizes = chunk.map((f) => (f.primary ? fontSize(f.el) : 0));
        chunk.forEach((f, i) => {
          if (this.badges.size >= MAX_BADGES && !this.badges.has(f.el)) return;
          if (this.show(f, themes[i] ?? 'light') === 'need-rates') needRates = true;
          else if (f.primary) this.considerPrimary(f.el, sizes[i] ?? 0);
        });
      }
      if (needRates) void this.loadRates();
      if (this.queue.length) setTimeout(slice, 0);
      else this.draining = false;
    };
    slice();
  }

  /** Move the reality line to this price if it is the biggest main-price match so far. */
  private considerPrimary(el: Element, size: number): void {
    if (this.primary && (this.primary.el === el || size <= this.primary.size)) return;
    const previous = this.primary?.el;
    this.primary = { el, size };
    for (const target of [previous, el]) {
      const f = target && this.lastFound.get(target);
      if (f && target.isConnected) this.show(f, 'light');
    }
  }

  private async loadRates(): Promise<void> {
    if (this.ratesRequested) return;
    this.ratesRequested = true;
    this.rates = await requestRates();
    if (this.rates.table && this.active) {
      // Prices skipped for lack of a rate were never marked as seen, so a rescan picks them up.
      this.scan(this.doc.body);
    }
  }

  private show(f: FoundPrice, theme: 'dark' | 'light'): 'ok' | 'need-rates' | 'skip' {
    const pay = this.settings.pay!;
    const rate = hourlyRate(pay)!;
    const table = this.rates?.table ?? null;
    const min = convert(f.amount, f.currency, pay.currency, table);
    const max = f.max === undefined ? undefined : convert(f.max, f.currency, pay.currency, table);
    if (min === null || max === null) {
      // Offline or unknown currency: show nothing, but try to get rates once.
      return this.ratesRequested ? 'skip' : 'need-rates';
    }
    this.seen.set(f.el, f.text);
    this.lastFound.set(f.el, f);
    const hpw = hoursPerWeekOf(pay);
    const hours = hoursFor(min, rate)!;
    const work = describeWork(hours, hpw);
    const isPrimary = this.primary?.el === f.el;
    const view = this.view(f, pay, rate, min, max, isPrimary);
    let host = this.badges.get(f.el);
    if (!host) {
      host = createBadge(this.doc, theme);
      if (INSIDE_TAGS.has(f.el.tagName)) f.el.append(host);
      else f.el.after(host);
      this.badges.set(f.el, host);
      this.options.onPriceShown?.(work.hours, f);
    }
    host.toggleAttribute('data-main', isPrimary);
    renderBadge(host, view);
    return 'ok';
  }

  private view(
    f: FoundPrice,
    pay: PaySettings,
    rate: number,
    min: number,
    max: number | undefined,
    primary: boolean,
  ): BadgeView {
    const hpw = hoursPerWeekOf(pay);
    const work = describeWork(hoursFor(min, rate)!, hpw);
    const money = (n: number, c: CurrencyCode) => formatMoney(n, c, n < 100 ? 2 : 0);
    let label: string;
    let headline: string;
    if (max !== undefined) {
      const top = describeWork(hoursFor(max, rate)!, hpw);
      label = `${work.short} – ${top.short}`;
      headline = `${label} of work`;
    } else {
      label = work.long ? `${work.short} · ${work.long.replace('≈ ', '')}` : work.short;
      headline = `${work.short} of work`;
    }
    const tip = [headline];
    if (f.currency !== pay.currency) {
      const stale = this.rates?.stale ? ' (approx., rates a few days old)' : '';
      tip.push(
        `${formatMoney(f.amount, f.currency, Number.isInteger(f.amount) ? 0 : 2)} ≈ ${money(min, pay.currency)}${stale}`,
      );
    }
    tip.push(`${money(min, pay.currency)} ÷ ${money(rate, pay.currency)} per hour you take home`);
    if (work.long && max === undefined) tip.push(work.long);
    const reality = this.settings.prefs.realityCheck
      ? realityCheck(work.hours, hpw, `${this.doc.location.pathname}|${f.amount}`)
      : null;
    if (reality && !primary) tip.push(reality);
    if (pay.mode === 'band') tip.push('Based on the pay range you picked.');
    return {
      label,
      reality: primary && reality ? reality : undefined,
      tip,
      ariaLabel: `${formatHours(work.hours)} of work. ${tip.slice(1).join('. ')}`,
    };
  }
}
