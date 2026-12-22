import { simulate } from '@/lib/calculation';
import { messages } from '@/lib/i18n';
import { FIELD_KIND, readInputs } from '@/lib/inputs';
import { convertMoney, groupDigits, MONEY, moneySuffix } from '@/lib/money';
import { type Summary, summarize } from '@/lib/summary';
import { type Currency, FIELD_KEYS, type FieldKey, type Lang, type RawInputs } from '@/lib/types';
import { createCharts } from './charts';

const root = document.documentElement;
const byId = (id: string) => document.getElementById(id) as HTMLElement;

const form = byId('inputs') as HTMLFormElement;
const results = byId('results');
const summary = byId('summary');
const langToggle = byId('langToggle');
const currencyToggle = byId('currencyToggle');
const themeToggle = byId('themeToggle');

const perField = <T>(make: (key: FieldKey) => T) =>
  Object.fromEntries(FIELD_KEYS.map((key) => [key, make(key)])) as Record<FieldKey, T>;
const fields = perField((key) => byId(key) as HTMLInputElement);
const errorTexts = perField((key) => byId(`${key}Error`));
const moneyKeys = FIELD_KEYS.filter((key) => FIELD_KIND[key] === 'money');

const charts = createCharts();
let lang: Lang = 'ko';
let currency: Currency = 'KRW';

function render() {
  const m = messages(lang);
  const raw: RawInputs = perField((key) => fields[key].value);
  const { errors, input } = readInputs(raw, currency, m);

  for (const key of FIELD_KEYS) {
    fields[key].setAttribute('aria-invalid', String(errors[key] !== null));
    errorTexts[key].textContent = errors[key];
    errorTexts[key].hidden = errors[key] === null;
  }

  // Keep the last valid projection on screen, dimmed, until the inputs make sense again.
  results.toggleAttribute('data-stale', input === null);
  if (!input) return;

  const result = simulate(input);
  const view = summarize(input, result, currency, lang, m);
  summary.dataset.outcome = view.outcome;
  for (const el of summary.querySelectorAll<HTMLElement>('[data-summary]')) {
    el.textContent = view[el.dataset.summary as keyof Summary];
  }
  charts.render({ input, result, currency, lang, m });
}

function press(group: HTMLElement, matches: (button: HTMLButtonElement) => boolean) {
  for (const button of group.querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(matches(button)));
  }
}

function renderMoneySuffixes() {
  for (const el of document.querySelectorAll('[data-suffix="money"]')) {
    el.textContent = moneySuffix(currency, lang);
  }
}

function setLang(next: Lang) {
  lang = next;
  const m = messages(lang);
  const other = messages(lang === 'ko' ? 'en' : 'ko');

  root.lang = lang;
  document.title = `${m.title} | ${other.title}`;
  press(langToggle, (button) => button.dataset.lang === lang);

  for (const el of document.querySelectorAll<HTMLElement>('[data-text]')) {
    // Keys are dotted paths into Messages, such as "fields.cagr".
    const path = (el.dataset.text as string).split('.');
    el.textContent = path.reduce<unknown>(
      (node, key) => (node as Record<string, unknown>)[key],
      m,
    ) as string;
  }
  for (const el of document.querySelectorAll('[data-suffix="age"]')) el.textContent = m.ageSuffix;
  renderMoneySuffixes();

  langToggle.ariaLabel = m.language;
  currencyToggle.ariaLabel = m.currency;
  themeToggle.ariaLabel = m.toggleTheme;
  themeToggle.title = m.toggleTheme;
  form.ariaLabel = m.inputs;
  results.ariaLabel = m.results;

  render();
}

function setCurrency(next: Currency) {
  for (const key of moneyKeys) {
    fields[key].value = convertMoney(fields[key].value, currency, next);
    fields[key].inputMode = MONEY[next].inputMode;
  }
  currency = next;
  press(currencyToggle, (button) => button.dataset.currency === currency);
  renderMoneySuffixes();
  render();
}

/** Regroups digits in place, keeping the caret the same distance from the end. */
function regroup(field: HTMLInputElement) {
  const grouped = groupDigits(field.value, currency);
  if (grouped === field.value) return;
  const fromEnd = field.value.length - (field.selectionStart ?? 0);
  field.value = grouped;
  const caret = Math.max(0, grouped.length - fromEnd);
  field.setSelectionRange(caret, caret);
}

/** Steps over a separator so Backspace and Delete remove the digit beyond it. */
function skipSeparator(event: KeyboardEvent) {
  const field = event.currentTarget as HTMLInputElement;
  const caret = field.selectionStart ?? 0;
  if (caret !== field.selectionEnd) return;
  if (event.key === 'Backspace' && field.value[caret - 1] === ',') {
    field.setSelectionRange(caret - 1, caret - 1);
  } else if (event.key === 'Delete' && field.value[caret] === ',') {
    field.setSelectionRange(caret + 1, caret + 1);
  }
}

for (const key of moneyKeys) {
  fields[key].addEventListener('keydown', skipSeparator);
  fields[key].addEventListener('input', () => regroup(fields[key]));
}
form.addEventListener('input', render);
form.addEventListener('submit', (event) => event.preventDefault());

langToggle.addEventListener('click', ({ target }) => {
  const next = (target as Element).closest('button')?.dataset.lang;
  if (next) setLang(next as Lang);
});
currencyToggle.addEventListener('click', ({ target }) => {
  const next = (target as Element).closest('button')?.dataset.currency;
  if (next) setCurrency(next as Currency);
});
themeToggle.addEventListener('click', () => {
  root.classList.toggle('dark');
  render();
});

// Browsers may restore typed values on reload; start from whatever the fields hold.
render();
