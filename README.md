# HourTag

**See every price in hours of your life.**

HourTag is a small browser extension that puts a tag next to prices on shopping sites showing how many hours of work they cost you.

> AED 899 → **11h 14m of work**

<!-- TODO: replace with ![HourTag demo](assets/demo.gif) once recorded -->

_🎬 Demo GIF coming soon._

> **Status:** ready for launch, not in any store yet. Website (once deployed): https://varunvd.github.io/hourtag/

## How it works

1. Tell HourTag roughly what you earn: pick a pay band, or enter exact hourly, monthly or yearly pay in your currency.
2. Browse a shop. Next to each price you'll see a small badge with the hours it costs. Hover it to see the maths.
3. That's it. Turn it off per site or hide badges from the popup any time.

Extras, all optional and all on your device:

- **Big prices in days and weeks**: "84h · 2.1 work weeks".
- **Reality-check lines** on the main price: "that's 3 Fridays".
- **Weekly tally** in the popup: "You looked at 214 hours of stuff."
- **Share card**: a 1200×630 image of your week in hours (no prices, no pay), made locally.
- **Light, dark or auto** theme.

## Privacy

- No account, no analytics, no tracking, no remote code.
- Your pay and stats stay in the extension's local storage on your device.
- The only network requests are for public exchange rates, and they never include anything about you.

See [docs/privacy.md](docs/privacy.md).

## Browsers

Chrome, Edge and Firefox, built from one codebase.

## Development

Needs Node 22+ (`nvm use`) and [gitleaks](https://github.com/gitleaks/gitleaks) for the pre-commit hook.

```bash
npm install        # also enables the gitleaks pre-commit hook
npm run dev        # Chrome with live reload
npm run dev:firefox
npm run check      # lint, format check, typecheck, unit tests
npm run zip:all    # store zips for chrome, edge and firefox in dist/
```

See [CONTRIBUTING.md](CONTRIBUTING.md), including how to add a site adapter.

## Licence

[MIT](LICENSE)
