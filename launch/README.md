# Launch checklist

Everything here is ready to use, and nothing has been submitted or deployed. Each step that
publishes something is yours to start. Total cost: AED 0 unless you choose the Chrome Web Store
($5, one time).

## Before anything

- [ ] Load the extension unpacked (`npm run build`, then load `dist/chrome-mv3`, or
      `dist/firefox-mv3` from `about:debugging`) and check by hand:
  - [ ] amazon.ae: search results and a product page (badges on current prices only, not on
        "List:" or crossed-out prices; reality line on the main price).
  - [ ] noon.com (UAE): search and a product page.
  - [ ] Optional: amazon.com, ebay.com, etsy.com, and one shop via **Enable on this site** (the
        browser permission prompt can't be automated, so this one needs a human).
- [ ] Record the demo GIF (script in `producthunt.md`) and replace the placeholder line in
      `README.md`.

## 1. Website (GitHub Pages, free)

- [ ] GitHub → Settings → Pages → Source: **GitHub Actions** (one time).
- [ ] Actions → **Deploy site** → Run workflow. It builds `site/` and publishes it to
      https://varunvd.github.io/hourtag/ (your user site at `varunvd.github.io` is untouched).
- [ ] Open the site and the privacy page; check the demo.

The privacy page is generated from `docs/privacy.md`, so edit that file only.

## 2. Firefox Add-ons (free)

- [ ] `npm run zip:firefox`; upload `dist/hourtag-<version>-firefox.zip` and the sources zip.
- [ ] Paste the texts from `store-listings.md` → Firefox.
- [ ] Review usually takes from a few hours to a few days.

## 3. Microsoft Edge Add-ons (free, needs a free Partner Center account)

- [ ] `npm run zip:edge`; upload `dist/hourtag-<version>-edge.zip`.
- [ ] Paste the texts from `store-listings.md` → Edge.

## 4. Chrome Web Store (optional, $5 one-time fee)

- [ ] Your call. Texts and justifications are ready in `store-listings.md` → Chrome.

## 5. Product Hunt (free)

- [ ] Once at least one store link is live, put it in the site's store buttons (`site/index.html`,
      the `#stores` block) and redeploy the site.
- [ ] Schedule the launch from your personal account with the texts and images from
      `producthunt.md`.

## Assets

| File                                     | Size     | Use                           |
| ---------------------------------------- | -------- | ----------------------------- |
| `marketing/logo-240.png`                 | 240×240  | Product Hunt thumbnail        |
| `marketing/gallery/*.png`                | 1270×760 | Product Hunt gallery          |
| `marketing/store/1-…5-*.png`             | 1280×800 | Store screenshots (all three) |
| `marketing/store/promo-tile-440x280.png` | 440×280  | Chrome small promo tile       |
| `site/public/og.png`                     | 1200×630 | Link preview for the website  |
| `public/logo.svg`                        | vector   | Source of every logo and icon |

Re-render all images after a UI change with `npm run marketing`.
