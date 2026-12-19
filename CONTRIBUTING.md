# Contributing to HourTag

Thanks for helping! HourTag is small on purpose: keep changes focused and the extension light.

## Ground rules

- **Privacy first.** No analytics, tracking, remote code, `eval`, or new network requests. Anything about the user stays in local extension storage.
- **Few permissions.** Don't add a permission without explaining why in the PR.
- **No secrets.** The gitleaks pre-commit hook and CI scan must stay green.
- **Original work only.** No copied code or third-party logos.

## Setup

```bash
nvm use
npm install
npm run check
```

## Project layout

```
src/core/            pure TypeScript: parsing, currencies, conversion, hours, bands, settings
src/detect/          finding prices: structured data, generic scanner, site adapters
src/detect/adapters/ one file per store
src/content/         the badge, tooltip and the content-script engine
src/entrypoints/     WXT entrypoints: background, content script, popup, options (onboarding)
src/lib/             storage, messages, store list, per-site access
tests/unit/          Vitest unit and fixture tests
tests/fixtures/html/ small saved HTML snippets per store
tests/e2e/           Playwright smoke test on local fixture pages
```

Useful commands:

```bash
npm run check                         # lint, format, typecheck, unit tests
npm run build:e2e && npm run test:e2e # end-to-end on local fixtures
npm run zip:all && npm run lint:firefox
npm run icons                         # re-render public/icon/*.png after editing public/logo.svg
npm run site:dev                      # landing page with the live demo (site/)
npm run marketing                     # re-render store, Product Hunt and social images
```

## How prices are found

For every page, in this order:

1. **JSON-LD** (`schema.org` Product / Offer / AggregateOffer), then **microdata**, then **Open Graph** product tags. These set the page currency and the main price (which gets the reality-check line).
2. The **site adapter** for the hostname, if there is one.
3. The **generic scanner** (`src/detect/generic.ts`), unless the adapter is `exclusive`. It walks text nodes, climbs to the smallest element that shows one whole price, and skips struck-through prices, savings, delivery fees, unit and monthly prices, filters, inputs and hidden text.

## How to add a site adapter

You need an adapter when the generic scanner gets a store wrong: prices without a currency symbol (noon draws it with CSS), sidebar filters picked up as prices (eBay), or screen-reader copies and old prices it can't tell apart (Amazon).

1. **Try without one first.** Load the extension with `npm run dev`, open the store, click **Enable on this site** in the popup, and see what the generic scanner does. If it's right, the store may not need an adapter at all.
2. **Write `src/detect/adapters/<store>.ts`** implementing `SiteAdapter` from `src/detect/types.ts`:

   ```ts
   export const mystore: SiteAdapter = {
     name: 'mystore',
     exclusive: true, // skip the generic scanner on this site
     matches: (host) => /(?:^|\.)mystore\.com$/.test(host),
     find(root, ctx) {
       const out: FoundPrice[] = [];
       for (const el of within(root, '.product-price')) {
         const text = cleanText(el);
         if (!usable(el, text, ctx)) continue; // seen, struck, unit price or hidden
         const found = priceFromText(el, text, ctx);
         if (found) out.push(found);
       }
       return out;
     },
   };
   ```

   - `find` gets either the whole document or a newly added subtree, so use `within(root, selector)`.
   - The returned `el` is the element the badge goes **after**: pick the visible price block, not a screen-reader copy.
   - Use the helpers in `adapters/util.ts`; they already apply the struck-through, unit-price and visibility rules.
   - Prefer stable selectors (`data-qa`, semantic class names). If a store has hashed class names, match on the stable prefix (`[class*="_sellingPrice_"]`).

3. **Register it** in `src/detect/adapters/index.ts`.
4. **Add the hostnames** to `STORE_MATCHES` in `src/lib/sites.ts`. These become host permissions, so explain the addition in your PR.
5. **Save fixtures** in `tests/fixtures/html/<store>/`: a trimmed listing page and product page. Save the page from your own browser, keep only the price-related markup, remove scripts, tracking parameters, personal data and real product names, and say where it came from in a comment at the top.
6. **Add tests** to `tests/unit/adapters.test.ts`: the adapter is chosen for the right hostnames (and not for look-alikes), current prices are found, old/unit/delivery prices are not.
7. Run `npm run check`, and in your PR say which live pages you checked by hand.

Never scrape live sites in tests or CI.

## Pull requests

- Run `npm run check` before pushing.
- Keep PRs small and describe what you tested.
