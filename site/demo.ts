// The landing-page demo. Uses the extension's own pricing code and badge, with fixed demo rates.
// Nothing is stored and nothing is sent: this page makes no network requests of its own.
import { bandsFor } from '@/core/bands';
import { convert, type RateTable } from '@/core/convert';
import type { CurrencyCode } from '@/core/currency';
import { describeWork, hourlyRate, hoursFor, type PaySettings } from '@/core/hours';
import { parsePrice } from '@/core/parse';
import { realityCheck } from '@/core/reality';
import { type BadgeView, createBadge, renderBadge } from '@/content/badge';
import { bandLabel, formatMoney } from '@/ui/format';

/** Rough units per 1 USD, for the demo only. */
const DEMO_RATES: RateTable = {
  base: 'USD',
  fetchedAt: 0,
  rates: {
    USD: 1,
    AED: 3.6725,
    SAR: 3.75,
    QAR: 3.64,
    EUR: 0.92,
    GBP: 0.79,
    INR: 84,
    JPY: 150,
    CAD: 1.38,
    AUD: 1.5,
    CHF: 0.8,
    EGP: 48,
    KWD: 0.307,
    BHD: 0.376,
    OMR: 0.3845,
    SGD: 1.3,
    PKR: 280,
  },
};

const CURRENCIES: CurrencyCode[] = ['AED', 'SAR', 'QAR', 'USD', 'EUR', 'GBP', 'INR'];

const PRODUCTS = [
  { icon: '☕', name: 'A very fancy coffee', usd: 6 },
  { icon: '🧴', name: 'Face moisturiser', usd: 29 },
  { icon: '👟', name: 'Running shoes', usd: 139 },
  { icon: '🎧', name: 'Noise-cancelling headphones', usd: 349 },
  { icon: '🎮', name: 'Games console', usd: 499 },
  { icon: '✈️', name: 'Weekend city break', usd: 780 },
  { icon: '🛋️', name: 'Three-seat sofa', usd: 1899 },
  { icon: '⌚', name: 'Smart watch', usd: 399 },
] as const;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

/** A shop-style price in the chosen currency: 899, 1,299, 4.99. */
function shopPrice(usd: number, currency: CurrencyCode): number {
  const x = convert(usd, 'USD', currency, DEMO_RATES) ?? usd;
  if (x < 20) return Math.max(0.99, Math.round(x) - 0.01);
  const step = x < 1000 ? 10 : x < 10_000 ? 100 : 1000;
  return Math.round(x / step) * step - 1;
}

const money = (n: number, c: CurrencyCode) => formatMoney(n, c, Number.isInteger(n) ? 0 : 2);

function guessCurrency(): CurrencyCode {
  const lang = navigator.language || '';
  if (/-(AE)$/i.test(lang) || /^ar-AE/i.test(lang)) return 'AED';
  if (/-(SA)$/i.test(lang)) return 'SAR';
  if (/-(QA)$/i.test(lang)) return 'QAR';
  if (/-(GB)$/i.test(lang)) return 'GBP';
  if (/-(IN)$/i.test(lang)) return 'INR';
  if (/-(DE|FR|ES|IT|NL|IE|AT|BE|PT|FI)$/i.test(lang)) return 'EUR';
  if (/-(US)$/i.test(lang)) return 'USD';
  return 'AED';
}

const state: { currency: CurrencyCode; band: number; exact: number | null } = {
  currency: guessCurrency(),
  band: 2,
  exact: null,
};

function pay(): PaySettings {
  return state.exact
    ? { mode: 'exact', currency: state.currency, amount: state.exact, period: 'month' }
    : { mode: 'band', currency: state.currency, bandIndex: state.band };
}

function view(amount: number, from: CurrencyCode, main: boolean, seed: string): BadgeView | null {
  const p = pay();
  const rate = hourlyRate(p);
  const inPay = convert(amount, from, p.currency, DEMO_RATES);
  if (!rate || inPay === null) return null;
  const work = describeWork(hoursFor(inPay, rate)!);
  const tip = [`${work.short} of work`];
  if (from !== p.currency)
    tip.push(`${money(amount, from)} ≈ ${money(Math.round(inPay), p.currency)}`);
  tip.push(
    `${money(Math.round(inPay), p.currency)} ÷ ${formatMoney(rate, p.currency, rate < 10 ? 2 : 0)} per hour you take home`,
  );
  if (work.long) tip.push(work.long);
  const reality = realityCheck(work.hours, undefined, seed);
  if (reality && !main) tip.push(reality);
  return {
    label: work.long ? `${work.short} · ${work.long.replace('≈ ', '')}` : work.short,
    reality: main && reality ? reality : undefined,
    tip,
    ariaLabel: `${work.short} of work. ${tip.slice(1).join('. ')}`,
  };
}

const badges = new Map<Element, HTMLElement>();

function badge(el: Element, v: BadgeView | null) {
  let host = badges.get(el);
  if (!v) {
    host?.remove();
    badges.delete(el);
    return;
  }
  if (!host) {
    host = createBadge(
      document,
      matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
    );
    el.after(host);
    badges.set(el, host);
  }
  host.toggleAttribute('data-main', !!v.reality);
  renderBadge(host, v);
}

function renderShop() {
  const c = state.currency;
  const was = document.querySelector<HTMLElement>('[data-was]')!;
  was.textContent = money(shopPrice(Number(was.dataset.was), c), c);
  const main = document.querySelector<HTMLElement>('.featured .p')!;
  const mainPrice = shopPrice(Number(main.dataset.usd), c);
  main.textContent = money(mainPrice, c);
  badge(main, view(mainPrice, c, true, 'phone'));

  for (const el of document.querySelectorAll<HTMLElement>('#grid .p')) {
    const amount = shopPrice(Number(el.dataset.usd), c);
    el.textContent = money(amount, c);
    badge(el, view(amount, c, false, el.dataset.usd!));
  }
}

function renderPay() {
  const bands = bandsFor(state.currency) ?? [];
  const box = $('bands');
  box.replaceChildren(
    ...bands.map((b, i) => {
      const label = document.createElement('label');
      label.className = 'chip';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'band';
      input.value = String(i);
      input.checked = !state.exact && i === state.band;
      input.addEventListener('change', () => {
        state.band = i;
        state.exact = null;
        $<HTMLInputElement>('exact').value = '';
        update();
      });
      const span = document.createElement('span');
      span.textContent = bandLabel(b, state.currency);
      label.append(input, span);
      return label;
    }),
  );
}

function renderRate() {
  const rate = hourlyRate(pay());
  $('rate').textContent = rate
    ? `Your hour ≈ ${formatMoney(rate, state.currency, rate < 10 ? 2 : 0)} (40 hours a week)`
    : '';
}

function renderTry() {
  const text = $<HTMLInputElement>('try').value;
  const out = $('try-out');
  const found = parsePrice(text, { pageCurrency: state.currency });
  const v = found && view(found.amount, found.currency, false, text);
  out.replaceChildren();
  if (!found || !v) {
    out.textContent = text.trim()
      ? 'Type a price with a currency, like “$49.99” or “EUR 1.299,00”.'
      : '';
    return;
  }
  const strong = document.createElement('strong');
  strong.textContent = v.tip[0]!;
  out.append(`${money(found.amount, found.currency)} → `, strong, ` · ${v.tip.at(-1)}`);
}

function update() {
  renderPay();
  renderRate();
  renderShop();
  renderTry();
}

function init() {
  const select = $<HTMLSelectElement>('currency');
  for (const c of CURRENCIES) select.add(new Option(c, c, false, c === state.currency));
  select.addEventListener('change', () => {
    state.currency = select.value;
    state.exact = null;
    $<HTMLInputElement>('exact').value = '';
    update();
  });
  $<HTMLInputElement>('exact').addEventListener('input', (e) => {
    const n = Number((e.target as HTMLInputElement).value);
    state.exact = n > 0 && Number.isFinite(n) ? n : null;
    update();
  });
  $<HTMLInputElement>('try').addEventListener('input', renderTry);

  $('grid').replaceChildren(
    ...PRODUCTS.map((p) => {
      const card = document.createElement('article');
      card.className = 'product';
      const thumb = document.createElement('div');
      thumb.className = 'thumb';
      thumb.setAttribute('aria-hidden', 'true');
      thumb.textContent = p.icon;
      const h = document.createElement('h3');
      h.textContent = p.name;
      const price = document.createElement('p');
      price.className = 'price';
      const span = document.createElement('span');
      span.className = 'p';
      span.dataset.usd = String(p.usd);
      price.append(span);
      card.append(thumb, h, price);
      return card;
    }),
  );
  update();
}

init();
