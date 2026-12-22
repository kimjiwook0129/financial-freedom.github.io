import { describe, expect, it } from 'vitest';
import { messages } from '@/lib/i18n';
import { DEFAULT_INPUTS, readInputs } from '@/lib/inputs';
import type { Currency, FieldKey, RawInputs } from '@/lib/types';

const m = messages('en');
const read = (overrides: Partial<RawInputs> = {}, currency: Currency = 'KRW') =>
  readInputs({ ...DEFAULT_INPUTS, ...overrides }, currency, m);
const errorOf = (key: FieldKey, value: string, currency?: Currency) =>
  read({ [key]: value }, currency).errors[key];

describe('readInputs', () => {
  it('parses the defaults', () => {
    const { errors, input } = read();
    expect(Object.values(errors).every((error) => error === null)).toBe(true);
    expect(input).toEqual({
      currentAge: 30,
      retirementAge: 60,
      targetAge: 80,
      currentNetWorth: 100_000_000,
      cagr: 0.07,
      annualIncome: 40_000_000,
      incomeIncrease: 0.04,
      annualExpense: 30_000_000,
      expenseIncrease: 0.04,
    });
  });

  it('returns no input while any field is invalid', () => {
    expect(read({ cagr: '' }).input).toBeNull();
  });

  it.each([
    ['', m.errors.empty],
    ['3.5', m.errors.integer],
    ['-1', m.errors.integer],
    ['0', m.errors.ageRange(199)],
    ['200', m.errors.ageRange(199)],
  ])('rejects current age %j', (value, expected) => {
    expect(errorOf('currentAge', value)).toBe(expected);
  });

  it('requires current < retirement < target age', () => {
    expect(errorOf('retirementAge', '30')).toBe(m.errors.afterCurrent);
    expect(errorOf('retirementAge', '31')).toBeNull();
    expect(errorOf('targetAge', '60')).toBe(m.errors.afterRetirement);
    expect(errorOf('targetAge', '200')).toBeNull();
    expect(errorOf('targetAge', '201')).toBe(m.errors.ageRange(200));
  });

  it('does not blame retirement age when the current age is unreadable', () => {
    const { errors } = read({ currentAge: 'abc' });
    expect(errors.currentAge).toBe(m.errors.integer);
    expect(errors.retirementAge).toBeNull();
  });

  it.each([
    ['0', null],
    ['100', null],
    ['100.00', null],
    ['7.', null],
    ['', m.errors.empty],
    ['100.01', m.errors.percent],
    ['7.123', m.errors.percent],
    ['-1', m.errors.percent],
    ['.', m.errors.percent],
  ])('checks percentage %j', (value, expected) => {
    expect(errorOf('cagr', value)).toBe(expected);
  });

  it('checks money by currency', () => {
    expect(errorOf('annualIncome', '1.5', 'KRW')).toBe(m.errors.integer);
    expect(errorOf('annualIncome', '1.5', 'USD')).toBeNull();
    expect(errorOf('annualIncome', '1.234', 'USD')).toBe(m.errors.usdFormat);
    expect(errorOf('annualIncome', '999,999,999,999', 'KRW')).toBeNull();
    expect(errorOf('annualIncome', '1,000,000,000,000', 'KRW')).toBe(m.errors.krwMax);
    expect(errorOf('annualIncome', '1,000,000,000', 'USD')).toBe(m.errors.usdMax);
  });

  it('counts an empty money field as zero', () => {
    expect(read({ annualIncome: '' }).input?.annualIncome).toBe(0);
  });
});
