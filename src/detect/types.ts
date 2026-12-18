import type { CurrencyCode } from '@/core/currency';

/** A price found on the page, anchored to the element the badge goes after. */
export interface FoundPrice {
  el: Element;
  /** Text the decision was based on; a change means the badge must be refreshed. */
  text: string;
  amount: number;
  /** Upper end for ranges such as "AED 100 – 250". */
  max?: number;
  currency: CurrencyCode;
  /** Matches the page's main price from structured data (the biggest such one gets the reality line). */
  primary?: boolean;
}

export interface ScanContext {
  hostname: string;
  /** Currency declared by structured data, used to resolve "$" and friends. */
  pageCurrency?: CurrencyCode;
  /** Elements already handled, with the text they had. */
  seen: WeakMap<Element, string>;
  /** Stop after this many new prices (the page's badge budget). */
  limit?: number;
}

/** A store-specific detector. See CONTRIBUTING.md "How to add a site adapter". */
export interface SiteAdapter {
  name: string;
  /** True for hostnames this adapter understands, e.g. "www.amazon.ae". */
  matches(hostname: string): boolean;
  /** Prices in `root` (the document or a newly added subtree). */
  find(root: ParentNode, ctx: ScanContext): FoundPrice[];
  /** When true, the generic scanner is skipped on this site (the adapter covers everything). */
  exclusive?: boolean;
}
