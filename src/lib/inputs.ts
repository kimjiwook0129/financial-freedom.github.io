import type { Messages } from './i18n';
import { MONEY, parseMoney } from './money';
import type { Currency, FieldKey, RawInputs, SimulationInput } from './types';
import { FIELD_KEYS } from './types';

export type FieldKind = 'age' | 'money' | 'percent';

export const FIELD_KIND: Record<FieldKey, FieldKind> = {
  currentAge: 'age',
  retirementAge: 'age',
  targetAge: 'age',
  currentNetWorth: 'money',
  cagr: 'percent',
  annualIncome: 'money',
  incomeIncrease: 'percent',
  annualExpense: 'money',
  expenseIncrease: 'percent',
};

/** What the page opens with, in KRW. */
export const DEFAULT_INPUTS: RawInputs = {
  currentAge: '30',
  retirementAge: '60',
  targetAge: '80',
  currentNetWorth: '100,000,000',
  cagr: '7.00',
  annualIncome: '40,000,000',
  incomeIncrease: '4.00',
  annualExpense: '30,000,000',
  expenseIncrease: '4.00',
};

const MAX_AGE = 200;

function ageError(text: string, max: number, m: Messages): string | null {
  if (text === '') return m.errors.empty;
  if (!/^\d+$/.test(text)) return m.errors.integer;
  const age = Number(text);
  return age < 1 || age > max ? m.errors.ageRange(max) : null;
}

function percentError(text: string, m: Messages): string | null {
  if (text === '') return m.errors.empty;
  return /^\d+(\.\d{0,2})?$/.test(text) && Number(text) <= 100 ? null : m.errors.percent;
}

/** An empty money field is valid and counts as zero. */
function moneyError(text: string, currency: Currency, m: Messages): string | null {
  const cleaned = text.replaceAll(',', '');
  if (cleaned === '') return null;
  if (currency === 'KRW') {
    if (!/^\d+$/.test(cleaned)) return m.errors.integer;
    return Number(cleaned) > MONEY.KRW.max ? m.errors.krwMax : null;
  }
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return m.errors.usdFormat;
  return Number(cleaned) > MONEY.USD.max ? m.errors.usdMax : null;
}

function fieldError(key: FieldKey, raw: RawInputs, currency: Currency, m: Messages): string | null {
  switch (FIELD_KIND[key]) {
    case 'money':
      return moneyError(raw[key], currency, m);
    case 'percent':
      return percentError(raw[key], m);
    case 'age':
      break;
  }
  // Leave room for retirement and the target age to come after the current age.
  const error = ageError(raw[key], key === 'targetAge' ? MAX_AGE : MAX_AGE - 1, m);
  if (error) return error;
  const age = Number(raw[key]);
  if (key === 'retirementAge' && age <= Number.parseInt(raw.currentAge, 10)) {
    return m.errors.afterCurrent;
  }
  if (key === 'targetAge' && age <= Number.parseInt(raw.retirementAge, 10)) {
    return m.errors.afterRetirement;
  }
  return null;
}

function parseField(key: FieldKey, text: string): number {
  switch (FIELD_KIND[key]) {
    case 'age':
      return Number.parseInt(text, 10);
    case 'money':
      return parseMoney(text);
    case 'percent':
      return Number.parseFloat(text) / 100;
  }
}

export interface ReadResult {
  errors: Record<FieldKey, string | null>;
  /** Null while any field is invalid. */
  input: SimulationInput | null;
}

export function readInputs(raw: RawInputs, currency: Currency, m: Messages): ReadResult {
  const errors = Object.fromEntries(
    FIELD_KEYS.map((key) => [key, fieldError(key, raw, currency, m)]),
  ) as ReadResult['errors'];
  if (FIELD_KEYS.some((key) => errors[key])) return { errors, input: null };

  const input = Object.fromEntries(
    FIELD_KEYS.map((key) => [key, parseField(key, raw[key])]),
  ) as SimulationInput;
  return { errors, input };
}
