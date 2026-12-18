/**
 * Detection pipeline, in order: JSON-LD, microdata, Open Graph (page currency and main price),
 * then a site adapter, then the generic scanner.
 */
import { ADAPTERS } from './adapters';
import { scanGeneric } from './generic';
import { mainStructuredPrice, readMicrodata, type StructuredPrice } from './structured';
import type { FoundPrice, ScanContext, SiteAdapter } from './types';

export { BADGE_TAG } from './generic';
export type { FoundPrice, ScanContext, SiteAdapter } from './types';

export function adapterFor(hostname: string): SiteAdapter | undefined {
  return ADAPTERS.find((a) => a.matches(hostname.toLowerCase()));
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

  // Prices matching the structured main price are candidates for the page's main price; the
  // engine picks the biggest one on screen (carousels often repeat the same price in small type).
  const main = page.main;
  if (main) {
    for (const r of results) {
      if (r.currency === main.currency && near(r.amount, main.amount)) r.primary = true;
    }
  }
  return results;
}
