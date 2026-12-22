import { simulate } from '@/lib/calculation';
import { messages } from '@/lib/i18n';
import { FIELD_KIND, readInputs } from '@/lib/inputs';
import { convertMoney, editMoney, MONEY, moneySuffix } from '@/lib/money';
import { type Summary, summarize } from '@/lib/summary';
import { type Currency, FIELD_KEYS, type FieldKey, type Lang } from '@/lib/types';
import { createCharts, type Projection } from './charts';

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
/** The last valid projection. It keeps its own currency, since its amounts are in that currency. */
let projection: Projection | null = null;
/** Field text as of the last render, to tell what an edit removed. */
let shown = readFields();

function readFields() {
  return perField((key) => fields[key].value);
}

function render() {
  const m = messages(lang);
  shown = readFields();
  const { errors, input } = readInputs(shown, currency, m);

  for (const key of FIELD_KEYS) {
    fields[key].setAttribute('aria-invalid', String(errors[key] !== null));
    errorTexts[key].textContent = errors[key];
    errorTexts[key].hidden = errors[key] === null;
  }

  // While an input is invalid, the last projection stays on screen, dimmed.
  results.toggleAttribute('data-stale', input === null);
  if (input) projection = { input, result: simulate(input), currency };
  if (!projection) return;

  const view = summarize(projection.input, projection.result, projection.currency, lang, m);
  summary.dataset.outcome = view.outcome;
  for (const el of summary.querySelectorAll<HTMLElement>('[data-summary]')) {
    el.textContent = view[el.dataset.summary as keyof Summary];
  }
  charts.render({ ...projection, lang, m });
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
  const { errors } = readInputs(readFields(), currency, messages(lang));
  for (const key of moneyKeys) {
    // Leave text that is not a valid amount for the user to fix.
    if (!errors[key]) fields[key].value = convertMoney(fields[key].value, currency, next);
    fields[key].inputMode = MONEY[next].inputMode;
  }
  currency = next;
  press(currencyToggle, (button) => button.dataset.currency === currency);
  renderMoneySuffixes();
  render();
}

for (const key of moneyKeys) {
  const field = fields[key];
  // Runs before the form's listener, so render() sees the grouped text.
  field.addEventListener('input', (event) => {
    const caret = field.selectionStart ?? field.value.length;
    const { inputType } = event as InputEvent;
    const edit = editMoney(shown[key], field.value, caret, inputType, currency);
    if (edit.text === field.value) return;
    field.value = edit.text;
    field.setSelectionRange(edit.caret, edit.caret);
  });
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
