import type { Currency, Lang } from './types';

type Unit = readonly [threshold: number, name: string];

const KO_UNITS: readonly Unit[] = [
  [1e68, '무량대수'],
  [1e64, '불가사의'],
  [1e60, '나유타'],
  [1e56, '아승기'],
  [1e52, '항하사'],
  [1e48, '극'],
  [1e44, '재'],
  [1e40, '정'],
  [1e36, '간'],
  [1e32, '구'],
  [1e28, '양'],
  [1e24, '자'],
  [1e20, '해'],
  [1e16, '경'],
  [1e12, '조'],
  [1e8, '억'],
  [1e4, '만'],
];

const EN_UNITS: readonly (readonly [threshold: number, name: string, short: string])[] = [
  [1e69, 'Duovigintillion', 'DVg'],
  [1e66, 'Unvigintillion', 'UVg'],
  [1e63, 'Vigintillion', 'Vg'],
  [1e60, 'Novemdecillion', 'NoDc'],
  [1e57, 'Octodecillion', 'OcDc'],
  [1e54, 'Septendecillion', 'SpDc'],
  [1e51, 'Sexdecillion', 'SxDc'],
  [1e48, 'Quindecillion', 'QiDc'],
  [1e45, 'Quattuordecillion', 'QaDc'],
  [1e42, 'Tredecillion', 'TDc'],
  [1e39, 'Duodecillion', 'DDc'],
  [1e36, 'Undecillion', 'UDc'],
  [1e33, 'Decillion', 'Dc'],
  [1e30, 'Nonillion', 'No'],
  [1e27, 'Octillion', 'Oc'],
  [1e24, 'Septillion', 'Sp'],
  [1e21, 'Sextillion', 'Sx'],
  [1e18, 'Quintillion', 'Qn'],
  [1e15, 'Quadrillion', 'Qd'],
  [1e12, 'Trillion', 'T'],
  [1e9, 'Billion', 'B'],
  [1e6, 'Million', 'M'],
  [1e3, 'Thousand', 'K'],
];
const EN_FULL: readonly Unit[] = EN_UNITS.map(([threshold, name]) => [threshold, name]);
const EN_SHORT: readonly Unit[] = EN_UNITS.map(([threshold, , short]) => [threshold, short]);

/** Largest amount written out digit by digit; anything above switches to named units. */
export const COMPACT_ABOVE = 999_999_999_999;

export const MONEY = {
  KRW: { max: 999_999_999_999, decimals: 0, inputMode: 'numeric' },
  USD: { max: 999_999_999.99, decimals: 2, inputMode: 'decimal' },
} as const;

/** Splits a positive number into one decimal place and a unit, or null below the smallest unit. */
function scale(abs: number, units: readonly Unit[]): { digits: string; unit: string } | null {
  const idx = units.findIndex(([threshold]) => abs >= threshold);
  if (idx === -1) return null;
  const [threshold, unit] = units[idx];
  const digits = (abs / threshold).toFixed(1);
  // 9,999.96억 rounds up to 10000.0억, which should read as 1.0조.
  const larger = units[idx - 1];
  if (larger && Number(digits) * threshold >= larger[0]) return { digits: '1.0', unit: larger[1] };
  return { digits, unit };
}

export function moneySuffix(currency: Currency, lang: Lang): string {
  if (currency === 'USD') return '$';
  return lang === 'ko' ? '원' : '₩';
}

/** Full amount with its currency symbol, switching to named units above `compactAbove`. */
export function formatMoney(
  value: number,
  currency: Currency,
  lang: Lang,
  compactAbove = COMPACT_ABOVE,
): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const scaled = abs > compactAbove ? scale(abs, lang === 'ko' ? KO_UNITS : EN_FULL) : null;
  const { decimals } = MONEY[currency];
  const amount = scaled
    ? `${scaled.digits} ${scaled.unit}`
    : abs.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });

  if (currency === 'USD') return `${sign}$${amount}`;
  return lang === 'ko' ? `${sign}${amount}원` : `${sign}₩${amount}`;
}

/** Short axis label without a currency symbol: 40억, 2.5M. */
export function formatAxis(value: number, lang: Lang): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  const scaled = scale(abs, lang === 'ko' ? KO_UNITS : EN_SHORT);
  if (!scaled) return sign + abs.toLocaleString('en-US', { maximumFractionDigits: 0 });
  return sign + scaled.digits.replace(/\.0$/, '') + scaled.unit;
}

export function parseMoney(text: string): number {
  return Number.parseFloat(text.replaceAll(',', '')) || 0;
}

/**
 * Adds thousands separators to a money field while it is being typed.
 * Text that is not a number comes back unchanged so validation can flag it.
 */
export function groupDigits(text: string, currency: Currency): string {
  const cleaned = text.replaceAll(',', '');
  const pattern = MONEY[currency].decimals > 0 ? /^(\d*)(\..*)?$/ : /^(\d*)$/;
  const match = pattern.exec(cleaned);
  if (!match) return text;
  const whole = match[1].replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+$)/g, ',');
  return whole + (match[2] ?? '');
}

/**
 * Applies an edit to a money field: regroups the digits and works out where the caret belongs.
 * `previous` is the field's text before the edit; `text` and `caret` describe it after.
 */
export function editMoney(
  previous: string,
  text: string,
  caret: number,
  inputType: string,
  currency: Currency,
): { text: string; caret: number } {
  let before = text.slice(0, caret);
  let after = text.slice(caret);
  // Deleting only a separator would put it straight back, so delete the digit beyond it instead.
  if (text !== previous && groupDigits(text, currency) === previous) {
    if (inputType === 'deleteContentBackward') before = before.slice(0, -1);
    if (inputType === 'deleteContentForward') after = after.slice(1);
  }

  const grouped = groupDigits(before + after, currency);
  // Keep the same characters after the caret, not counting separators.
  let remaining = after.replaceAll(',', '').length;
  let position = grouped.length;
  while (remaining > 0 && position > 0) {
    position--;
    if (grouped[position] !== ',') remaining--;
  }
  return { text: grouped, caret: position };
}

/**
 * Converts a field between currencies at a flat 1,000 KRW per USD.
 * This is a quick switch between scales, not an exchange rate.
 */
export function convertMoney(text: string, from: Currency, to: Currency): string {
  if (from === to || text.trim() === '') return text;
  const amount = parseMoney(text);
  const converted =
    to === 'USD' ? (Math.floor(amount / 10) / 100).toFixed(2) : String(Math.round(amount * 1000));
  return groupDigits(converted, to);
}
