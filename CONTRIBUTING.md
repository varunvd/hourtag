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
src/core/         pure TypeScript price/currency/hours logic (no browser APIs)
src/entrypoints/  WXT entrypoints: background, content script, popup, onboarding
tests/unit/       Vitest unit tests
```

## How to add a site adapter

> Filled in fully in milestone 5, once the adapter interface exists. The outline:

1. Check whether the site already exposes prices in schema.org JSON-LD, microdata or Open Graph tags. If it does, you probably don't need an adapter.
2. Add `src/detect/adapters/<store>.ts` implementing the adapter interface: which hostnames it handles, and how to find price elements on product and listing pages.
3. Save a **small, trimmed** HTML snippet of a product page and a listing page in `tests/fixtures/html/<store>/` (strip scripts, tracking parameters and any personal data).
4. Add a fixture test in `tests/unit/adapters/<store>.test.ts`.
5. Add the store's hostnames to the host permissions list and explain the change in your PR.

Never scrape live sites in tests or CI.

## Pull requests

- Run `npm run check` before pushing.
- Keep PRs small and describe what you tested.
