import { bandsFor, hasBands } from '@/core/bands';
import { KNOWN_CODES } from '@/core/currency';
import { describeWork, hourlyRate, hoursFor, hoursPerWeekOf, type PaySettings } from '@/core/hours';
import { realityCheck } from '@/core/reality';
import { examplePrice, guessCurrency, sanitizePay } from '@/core/settings';
import { loadPay, savePay } from '@/lib/storage';
import { bandLabel, currencyName, formatMoney } from '@/ui/format';
import { applyTheme } from '@/ui/theme';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const form = $<HTMLFormElement>('pay-form');
const currencySel = $<HTMLSelectElement>('currency');
const tabBand = $<HTMLButtonElement>('tab-band');
const tabExact = $<HTMLButtonElement>('tab-exact');
const panelBand = $<HTMLElement>('panel-band');
const panelExact = $<HTMLElement>('panel-exact');
const bandsBox = $<HTMLDivElement>('bands');
const noBands = $<HTMLParagraphElement>('no-bands');
const amount = $<HTMLInputElement>('amount');
const period = $<HTMLSelectElement>('period');
const hpw = $<HTMLInputElement>('hpw');
const tax = $<HTMLInputElement>('tax');
const taxField = $<HTMLLabelElement>('tax-field');
const more = $<HTMLDetailsElement>('more');
const preview = $<HTMLOutputElement>('preview');
const saved = $<HTMLSpanElement>('saved');

const DEFAULT_BAND = 2; // e.g. AED 10K – 20K: a middle-of-the-road example

let mode: 'band' | 'exact' = 'band';
let bandIndex = DEFAULT_BAND;

function num(input: HTMLInputElement): number | undefined {
  const v = input.valueAsNumber;
  return Number.isFinite(v) ? v : undefined;
}

function readForm(): PaySettings | null {
  const currency = currencySel.value;
  if (mode === 'band') {
    return sanitizePay({ mode, currency, bandIndex, hoursPerWeek: num(hpw) });
  }
  return sanitizePay({
    mode,
    currency,
    amount: num(amount),
    period: period.value,
    hoursPerWeek: num(hpw),
    taxPercent: num(tax),
  });
}

function setMode(next: 'band' | 'exact') {
  mode = next;
  tabBand.setAttribute('aria-selected', String(next === 'band'));
  tabExact.setAttribute('aria-selected', String(next === 'exact'));
  tabBand.tabIndex = next === 'band' ? 0 : -1;
  tabExact.tabIndex = next === 'exact' ? 0 : -1;
  panelBand.hidden = next !== 'band';
  panelExact.hidden = next !== 'exact';
  taxField.hidden = next === 'band'; // ranges are take-home already
  update();
}

function renderBands() {
  const currency = currencySel.value;
  const bands = bandsFor(currency);
  bandsBox.replaceChildren();
  noBands.hidden = !!bands;
  tabBand.disabled = !bands;
  if (!bands) {
    if (mode === 'band') setMode('exact');
    return;
  }
  bands.forEach((band, i) => {
    const label = document.createElement('label');
    label.className = 'band';
    const input = document.createElement('input');
    input.type = 'radio';
    input.name = 'band';
    input.value = String(i);
    input.checked = i === bandIndex;
    input.addEventListener('change', () => {
      bandIndex = i;
      update();
    });
    const span = document.createElement('span');
    span.textContent = bandLabel(band, currency);
    label.append(input, span);
    bandsBox.append(label);
  });
}

function renderCurrencies(selected: string) {
  const codes = [...new Set([...KNOWN_CODES, selected])].sort();
  currencySel.replaceChildren(
    ...codes.map((code) => {
      const o = document.createElement('option');
      o.value = code;
      o.textContent = `${code} · ${currencyName(code)}`;
      o.selected = code === selected;
      return o;
    }),
  );
}

function update() {
  saved.textContent = '';
  const pay = readForm();
  const rate = pay && hourlyRate(pay);
  preview.replaceChildren();
  if (!pay || !rate) {
    preview.textContent =
      mode === 'exact' ? 'Enter your pay to see a preview.' : 'Pick a range to see a preview.';
    return;
  }
  const price = examplePrice(pay.currency);
  const work = describeWork(hoursFor(price, rate)!, hoursPerWeekOf(pay));
  const line = document.createElement('span');
  line.append(`A jacket for ${formatMoney(price, pay.currency)} would cost you `);
  const strong = document.createElement('strong');
  strong.textContent = work.short;
  line.append(strong, ' of work', work.long ? ` (${work.long})` : '', '.');
  const sub = document.createElement('span');
  sub.className = 'reality';
  const reality = realityCheck(work.hours, hoursPerWeekOf(pay), 'preview');
  sub.textContent = `Your hour ≈ ${formatMoney(rate, pay.currency, rate < 10 ? 2 : 0)}${reality ? ` · ${reality}` : ''}`;
  preview.append(line, sub);
}

async function init() {
  const params = new URLSearchParams(location.search);
  if (params.has('welcome')) $('eyebrow').textContent = 'Welcome to HourTag 👋';

  const pay = await loadPay();
  const currency = pay?.currency ?? guessCurrency(navigator.languages);
  renderCurrencies(currency);
  if (pay?.mode === 'band') bandIndex = pay.bandIndex;
  if (pay?.mode === 'exact') {
    amount.value = String(pay.amount);
    period.value = pay.period;
    if (pay.taxPercent) tax.value = String(pay.taxPercent);
  }
  if (pay?.hoursPerWeek) hpw.value = String(pay.hoursPerWeek);
  if (pay?.hoursPerWeek || (pay?.mode === 'exact' && pay.taxPercent)) more.open = true;

  renderBands();
  setMode(pay?.mode ?? (hasBands(currency) ? 'band' : 'exact'));
}

currencySel.addEventListener('change', () => {
  renderBands();
  update();
});
tabBand.addEventListener('click', () => setMode('band'));
tabExact.addEventListener('click', () => setMode('exact'));
for (const tab of [tabBand, tabExact]) {
  tab.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const next = mode === 'band' ? tabExact : tabBand;
    if (next.disabled) return;
    next.click();
    next.focus();
  });
}
for (const el of [amount, period, hpw, tax]) el.addEventListener('input', update);

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const pay = readForm();
  if (!pay) {
    saved.textContent = mode === 'exact' ? 'Please enter your pay.' : 'Please pick a range.';
    (mode === 'exact' ? amount : bandsBox.querySelector('input'))?.focus();
    return;
  }
  await savePay(pay);
  saved.textContent = 'Saved ✓ Now go shopping (or don’t).';
});

void applyTheme();
void init();
