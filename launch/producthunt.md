# Product Hunt kit

Everything to paste into the Product Hunt form. Fields marked with a limit are checked by
`tests/unit/launch.test.ts`, so they always fit. Post from your **personal** account.

## Fields

**Name** (max 40)

<!-- field: ph.name max=40 -->

```text
HourTag
```

**Tagline** (max 60)

<!-- field: ph.tagline max=60 -->

```text
See every price in hours of your life
```

**Description** (max 500)

<!-- field: ph.description max=500 -->

```text
HourTag is a free browser extension that shows prices as hours of work. Pick a rough pay range once (or enter exact pay), and prices on Amazon, noon, eBay, Etsy or any shop you switch on get a small badge: AED 899 → 11h 14m of work. Hover for the maths. Big prices come in workdays and weeks, with a reality check like "that's 3 Fridays". A weekly tally and a share card round it off. No account, no tracking: your pay never leaves your browser. Open source, MIT.
```

**Links**

- Website: https://varunvd.github.io/hourtag/
- Firefox: _(AMO link once approved)_
- Edge: _(Edge Add-ons link once approved)_
- Chrome: _(only if you decide to pay the one-time $5 developer fee)_
- Source: https://github.com/varunvd/hourtag

**Topics:** Browser Extensions, Productivity, Personal Finance, Open Source

**Pricing:** Free

**Thumbnail:** `marketing/logo-240.png` (240×240)

**Gallery** (1270×760, in this order):

1. `marketing/gallery/1-hours.png`: prices with badges
2. `marketing/gallery/2-maths.png`: hover tooltip, days and weeks, reality check
3. `marketing/gallery/3-setup.png`: pay range picker
4. `marketing/gallery/4-week.png`: weekly tally and share card
5. `marketing/gallery/5-private.png`: privacy

Re-render them any time with `npm run marketing`.

## Maker's first comment

<!-- field: ph.comment max=1000 -->

```text
Hi everyone! I made HourTag after realising I never think about prices in the unit I actually pay with: my time.

It's a small browser extension. Tell it roughly what you take home (a pay range is enough, no exact salary needed) and every price on a shopping page gets a badge with the hours of work it costs. Hover it to see the maths. Big prices turn into workdays and weeks, and the main price on a page gets a reality check like "that's 3 Fridays".

Some things I cared about:
- Private: no account, no analytics, nothing leaves your browser except a daily public exchange-rate download.
- Works out of the box on Amazon, noon, eBay and Etsy, and on any other shop you switch on.
- Any currency, converted with daily rates.
- Open source (MIT), so you can check all of the above.

I'd love to hear which shops it gets wrong, and whether the hours change what you buy.
```

## Demo video / GIF script (about 40 seconds)

Record in a clean browser profile with only HourTag installed, at 1280×800. Use the landing
page demo (no real shop logos in the frame), or a real shop if you blur its logo.

| Time   | On screen                                                                     | Caption / voice-over                                         |
| ------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------ |
| 0–4s   | A product grid with plain prices.                                             | "This is how we see prices."                                 |
| 4–10s  | HourTag badges fade in next to every price.                                   | "This is what they cost: hours of your life."                |
| 10–16s | Hover the main price: the tooltip shows the maths, and the reality line.      | "Hover for the maths. That phone is 1.3 work weeks."         |
| 16–22s | Open the settings, click a different pay range; the badges update.            | "A rough pay range is enough. It never leaves your browser." |
| 22–30s | Toolbar popup: "You looked at 214 hours of stuff". Click "Make a share card". | "Every week, a private tally."                               |
| 30–36s | The share card appears; click Download.                                       | "Share it if you dare. Hours only, no prices."               |
| 36–40s | Logo and tagline on the brand green.                                          | "HourTag. Free, open source, private."                       |

Tips: keep the mouse slow, zoom the browser to 110–125% so badges are readable, and trim the
GIF to under 10 MB for the README.

## Launch-day rules (Product Hunt's own)

- Post from your personal account. Don't create extra accounts.
- Never ask anyone to upvote, and don't pay for votes or use vote groups. Sharing the link
  ("we launched today, feedback welcome") is fine; asking for upvotes is not.
- Reply to every comment yourself, honestly. If someone finds a bug, say thanks and fix it.
- Launch at 12:01 am Pacific Time (11:01 am in the UAE) to get the full day.
