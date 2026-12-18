/**
 * Detection pipeline, in order: JSON-LD, microdata, Open Graph (page currency and main price),
 * then a site adapter, then the generic scanner.
 */
import { scanGeneric } from './generic';
import { mainStructuredPrice, readMicrodata, type StructuredPrice } from './structured';
import type { FoundPrice, ScanContext, SiteAdapter } from './types';

export { BADGE_TAG } from './generic';
export type { FoundPrice, ScanContext, SiteAdapter } from './types';

const adapters: SiteAdapter[] = [];

/** Register a site adapter (called by src/detect/adapters/index.ts). */
export function registerAdapter(a: SiteAdapter): void {
  adapters.push(a);
}

export function adapterFor(hostname: string): SiteAdapter | undefined {
  return adapters.find((a) => a.matches(hostname));
}

export interface PageInfo {
  main: StructuredPrice | null;
  adapter?: SiteAdapter;
}

export function readPage(doc: Document): PageInfo {
  return { main: mainStructuredPrice(doc), adapter: adapterFor(doc.location?.hostname ?? '') };
}

function near(a: number, b: number): boolean {
  return Math.abs(a - b) <= Math.max(0.01, b * 0.005);
}

/** All new prices in `root`. Results are not yet marked as seen; the caller does that. */
export function detect(root: ParentNode, page: PageInfo, ctx: ScanContext): FoundPrice[] {
  const results: FoundPrice[] = [];
  const add = (f: FoundPrice) => {
    if (results.some((r) => r.el === f.el || r.el.contains(f.el) || f.el.contains(r.el))) return;
    if (ctx.seen.get(f.el) === f.text) return;
    results.push(f);
  };

  // Visible microdata prices are explicit, so they go first.
  for (const m of readMicrodata(root as Document | Element)) {
    if (m.el) {
      add({
        el: m.el,
        text: (m.el.textContent ?? '').trim(),
        amount: m.amount,
        currency: m.currency,
      });
    }
  }
  if (page.adapter) for (const f of page.adapter.find(root, ctx)) add(f);
  if (!page.adapter?.exclusive) for (const f of scanGeneric(root, ctx)) add(f);

  // Mark the first price that matches the structured main price as the page's main price.
  const main = page.main;
  if (main) {
    const primary = results.find(
      (r) => r.currency === main.currency && near(r.amount, main.amount),
    );
    if (primary) primary.primary = true;
  }
  return results;
}
