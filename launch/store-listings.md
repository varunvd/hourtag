# Store listings

Texts for Firefox (AMO), Microsoft Edge Add-ons and the Chrome Web Store. Fields with a limit are
checked by `tests/unit/launch.test.ts`. Limits were taken from each store's documentation in
December 2026; the forms are the final word, so glance at the counter when pasting.

Shared links:

- Website: https://varunvd.github.io/hourtag/
- Privacy policy: https://varunvd.github.io/hourtag/privacy.html (live once the site is deployed)
- Support: https://github.com/varunvd/hourtag/issues
- Source: https://github.com/varunvd/hourtag

Screenshots (1280×800): `marketing/store/1-hours.png` … `5-private.png`.
Chrome small promo tile (440×280): `marketing/store/promo-tile-440x280.png`.
Icon: built into the package (`public/icon/128.png`).

## Short description (all stores)

This is also the `description` in the manifest (`wxt.config.ts`), which Chrome and Edge show as
the summary.

<!-- field: store.short max=132 -->

```text
See every price in hours of your life: how long you'd work to pay for things on shopping sites. No account, no tracking.
```

## Long description (all stores)

<!-- field: store.long min=250 max=5000 -->

```text
HourTag shows every price on shopping sites as the hours of work it costs you.

AED 899 → 11h 14m of work. Still want it? Fair enough.

HOW IT WORKS
• Tell HourTag roughly what you take home. A monthly pay range is enough; you can also enter exact hourly, monthly or yearly pay, your hours per week and your tax rate.
• Shop as usual. Prices get a small badge with the hours they cost. Hover or focus a badge to see the maths: the price, the exchange rate and your hourly take.
• Big prices are shown in workdays, weeks and months, and the main price on a page gets a reality check like "that's 3 Fridays". You can switch that off.

WHERE IT WORKS
• Out of the box: Amazon (.com, .ae, .co.uk, .de, .in), noon, eBay and Etsy.
• Any other shop: click the toolbar button and choose "Enable on this site". Your browser asks for access to that one site only.
• Any currency: prices in another currency are converted with public exchange rates, refreshed once a day.

LITTLE EXTRAS
• A private weekly tally in the toolbar: "You looked at 214 hours of stuff."
• A share card of your week, made on your device. It shows hours only: no prices, no pay.
• Light, dark or automatic theme. Switch HourTag off per site or hide badges any time.

PRIVATE BY DESIGN
• No account, no analytics, no tracking, no ads.
• Your pay, settings and weekly tally stay in your browser's local storage.
• The only download is a public exchange-rate table, once a day. It contains nothing about you.
• No remote code. Open source under the MIT licence.

HourTag is not affiliated with any shop. Store names belong to their owners.
```

---

## Firefox (addons.mozilla.org): free, submit first

- **Name** (AMO max 50):

  <!-- field: amo.name max=50 -->

  ```text
  HourTag: prices in hours of work
  ```

- **Summary** (AMO max 250):

  <!-- field: amo.summary max=250 -->

  ```text
  See every price in hours of your life. HourTag adds a small badge to prices on shopping sites showing how long you'd work to pay for them. Pick a rough pay range once; everything stays on your device. No account, no tracking.
  ```

- **Description:** the long description above.
- **Categories:** Shopping; Other (or Privacy & Security if offered as a second choice).
- **Tags:** shopping, money, budget, productivity, privacy
- **License:** MIT
- **Privacy policy:** paste the text of `docs/privacy.md`, or link the site page.
- **Data collection:** the manifest already declares `data_collection_permissions: none`.
- **Source code:** AMO asks for sources when the code is bundled. Upload
  `dist/hourtag-<version>-sources.zip` and paste these build notes:

  <!-- field: amo.buildnotes max=2000 -->

  ```text
  Build with Node 22 and npm on macOS, Linux or Windows:
    npm ci
    npm run zip:firefox
  The extension zip is written to dist/hourtag-<version>-firefox.zip and the unpacked build to dist/firefox-mv3/. The build uses WXT (Vite). No remote code, no obfuscation; output is minified only.
  ```

- **Notes to reviewer:**

  <!-- field: amo.reviewer max=1500 -->

  ```text
  HourTag reads price text on the listed shopping sites (content script) to add an inline badge. Other sites are only accessed after the user grants that origin via the optional host permission from the toolbar popup. The background script downloads public exchange rates from open.er-api.com (fallback: cdn.jsdelivr.net/npm/@fawazahmed0/currency-api) about once a day; the requests carry no user data. Everything else is stored in storage.local. To test: open the settings page, pick a pay range, then visit any amazon.com search page.
  ```

## Microsoft Edge Add-ons: free, submit second

- **Display name:** HourTag (from the manifest)
- **Short description:** from the manifest (see above).
- **Description** (Edge: 250–5000): the long description above.
- **Category:** Shopping
- **Privacy policy URL:** https://varunvd.github.io/hourtag/privacy.html
- **Website / support URLs:** as above.
- **Package:** `dist/hourtag-<version>-edge.zip`
- **Notes for certification:** reuse the Firefox reviewer notes.

## Chrome Web Store: one-time $5 developer fee (owner's decision)

Only if you choose to pay the fee. Everything is ready:

- **Package:** `dist/hourtag-<version>-chrome.zip`
- **Description:** the long description above. **Category:** Shopping. **Language:** English.
- **Single purpose** (Privacy practices tab):

  <!-- field: cws.purpose max=1000 -->

  ```text
  Shows prices on shopping websites as the hours of work they cost the user, based on a pay range the user sets.
  ```

- **Permission justifications:**
  - `storage`: Saves the user's pay range, display settings, weekly tally and cached exchange rates locally.
  - `activeTab`: Reads the current tab's address when the user opens the popup, to show the on/off switch for that site.
  - `scripting`: Adds the price badges to a shop the user has switched on from the popup.
  - Host permissions (listed shops): Reads price text on these shopping sites to show the badges.
  - Optional host permissions: Requested per site, only when the user clicks "Enable on this site".
- **Remote code:** No.
- **Data usage:** collects none of the listed data types. Tick the three certifications (no sale,
  no unrelated use, no creditworthiness use).
- **Privacy policy URL:** https://varunvd.github.io/hourtag/privacy.html
