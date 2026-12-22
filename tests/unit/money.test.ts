import { describe, expect, it } from 'vitest';
import {
  convertMoney,
  editMoney,
  formatAxis,
  formatMoney,
  groupDigits,
  moneySuffix,
  parseMoney,
} from '@/lib/money';

describe('formatMoney', () => {
  it.each([
    [1_234_567, 'KRW', 'ko', '1,234,567원'],
    [1_234_567, 'KRW', 'en', '₩1,234,567'],
    [1_234_567, 'USD', 'ko', '$1,234,567.00'],
    [1_234_567, 'USD', 'en', '$1,234,567.00'],
    [0, 'KRW', 'ko', '0원'],
    [999_999_999_999, 'KRW', 'ko', '999,999,999,999원'],
  ] as const)('writes %d %s in full (%s)', (value, currency, lang, expected) => {
    expect(formatMoney(value, currency, lang)).toBe(expected);
  });

  it('puts the minus sign before the currency symbol', () => {
    expect(formatMoney(-1234, 'USD', 'en')).toBe('-$1,234.00');
    expect(formatMoney(-1234, 'KRW', 'en')).toBe('-₩1,234');
    expect(formatMoney(-1234, 'KRW', 'ko')).toBe('-1,234원');
    expect(formatMoney(-2.5e12, 'USD', 'ko')).toBe('-$2.5 조');
  });

  it('names the unit once an amount passes 999,999,999,999', () => {
    expect(formatMoney(2.5e12, 'KRW', 'ko')).toBe('2.5 조원');
    expect(formatMoney(2.5e12, 'KRW', 'en')).toBe('₩2.5 Trillion');
    expect(formatMoney(2.5e12, 'USD', 'en')).toBe('$2.5 Trillion');
    expect(formatMoney(3e68, 'KRW', 'ko')).toBe('3.0 무량대수원');
  });

  it('honours a custom threshold', () => {
    expect(formatMoney(2.5e12, 'KRW', 'ko', Number.MAX_SAFE_INTEGER)).toBe('2,500,000,000,000원');
  });
});

describe('formatAxis', () => {
  it('abbreviates by language and drops a trailing .0', () => {
    expect(formatAxis(4e9, 'ko')).toBe('40억');
    expect(formatAxis(4.25e9, 'en')).toBe('4.3B');
    expect(formatAxis(-1500, 'en')).toBe('-1.5K');
    expect(formatAxis(0, 'ko')).toBe('0');
    expect(formatAxis(500, 'en')).toBe('500');
  });

  it('carries into the next unit when rounding reaches it', () => {
    expect(formatAxis(999_996_000_000, 'ko')).toBe('1조');
    expect(formatAxis(999_990, 'en')).toBe('1M');
  });
});

describe('groupDigits', () => {
  it.each([
    ['1234567', 'KRW', '1,234,567'],
    ['1,2345', 'KRW', '12,345'],
    ['007', 'KRW', '7'],
    ['0', 'KRW', '0'],
    ['', 'KRW', ''],
    ['1234.5', 'USD', '1,234.5'],
    ['1234.', 'USD', '1,234.'],
    ['.5', 'USD', '.5'],
  ] as const)('%s (%s) → %s', (text, currency, expected) => {
    expect(groupDigits(text, currency)).toBe(expected);
  });

  it('leaves text that is not a number alone', () => {
    expect(groupDigits('12a', 'KRW')).toBe('12a');
    expect(groupDigits('1.5', 'KRW')).toBe('1.5');
    expect(groupDigits('-5', 'USD')).toBe('-5');
  });

  it('keeps every digit of numbers too long for a double', () => {
    expect(groupDigits('12345678901234567890', 'KRW')).toBe('12,345,678,901,234,567,890');
  });
});

describe('editMoney', () => {
  /** Edits are written with | as the caret. */
  const edit = (previous: string, after: string, inputType: string) => {
    const { text, caret } = editMoney(
      previous,
      after.replace('|', ''),
      after.indexOf('|'),
      inputType,
      'KRW',
    );
    return `${text.slice(0, caret)}|${text.slice(caret)}`;
  };

  it.each([
    ['1,234', '1,2345|', 'insertText', '12,345|'],
    ['1,234', '91|,234', 'insertText', '91,|234'],
    ['123,456', '1239|,456', 'insertText', '1,239,|456'],
    ['1,000,000', '1|000,000', 'deleteContentBackward', '|0'],
    ['1,234,567', '1,234|567', 'deleteContentBackward', '123,|567'],
    ['1,234,567', '1,234|567', 'deleteContentForward', '123,4|67'],
    ['1,234', '|,234', 'deleteContentBackward', '|234'],
    ['', '1234567|', 'insertFromPaste', '1,234,567|'],
    ['12', '1x|2', 'insertText', '1x|2'],
  ])('%s, then %s (%s) → %s', (previous, after, inputType, expected) => {
    expect(edit(previous, after, inputType)).toBe(expected);
  });
});

describe('convertMoney', () => {
  it('divides or multiplies by 1,000', () => {
    expect(convertMoney('100,000,000', 'KRW', 'USD')).toBe('100,000.00');
    expect(convertMoney('100,000.00', 'USD', 'KRW')).toBe('100,000,000');
  });

  it('truncates to cents without floating point drift', () => {
    expect(convertMoney('4,350', 'KRW', 'USD')).toBe('4.35');
    expect(convertMoney('1,009', 'KRW', 'USD')).toBe('1.00');
  });

  it('round-trips every multiple of 10 won', () => {
    for (let won = 0; won <= 100_000; won += 10) {
      const text = won.toLocaleString('en-US');
      expect(convertMoney(convertMoney(text, 'KRW', 'USD'), 'USD', 'KRW')).toBe(text);
    }
  });

  it('keeps the largest amounts within the other currency’s limit', () => {
    expect(convertMoney('999,999,999,999', 'KRW', 'USD')).toBe('999,999,999.99');
  });

  it('leaves the field alone when empty or already in that currency', () => {
    expect(convertMoney('', 'KRW', 'USD')).toBe('');
    expect(convertMoney('12a', 'KRW', 'KRW')).toBe('12a');
  });
});

describe('parseMoney and moneySuffix', () => {
  it('reads grouped digits and treats blanks as zero', () => {
    expect(parseMoney('1,234.56')).toBe(1234.56);
    expect(parseMoney('')).toBe(0);
  });

  it('labels won by language and dollars the same everywhere', () => {
    expect(moneySuffix('KRW', 'ko')).toBe('원');
    expect(moneySuffix('KRW', 'en')).toBe('₩');
    expect(moneySuffix('USD', 'ko')).toBe('$');
  });
});
