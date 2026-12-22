import { expect, it } from 'vitest';
import { simulate } from '@/lib/calculation';
import { messages } from '@/lib/i18n';
import { DEFAULT_INPUTS, readInputs } from '@/lib/inputs';
import { summarize } from '@/lib/summary';
import type { Lang, RawInputs } from '@/lib/types';

function summaryFor(lang: Lang, overrides: Partial<RawInputs> = {}) {
  const m = messages(lang);
  const { input } = readInputs({ ...DEFAULT_INPUTS, ...overrides }, 'KRW', m);
  if (!input) throw new Error('invalid test input');
  return summarize(input, simulate(input), 'KRW', lang, m);
}

it('leads with the freedom age when the money lasts', () => {
  expect(summaryFor('ko')).toEqual({
    outcome: 'freedom',
    outcomeLabel: '경제적 자유 달성',
    outcomeValue: '54세',
    retirementLabel: '은퇴 시점 (60세) 순자산',
    retirementValue: '2,217,511,348원',
    targetLabel: '목표 수명 (80세) 시점 순자산',
    targetValue: '3,136,827,607원',
  });
});

it('leads with the depletion age when it does not', () => {
  const summary = summaryFor('en', { retirementAge: '52', annualExpense: '45,000,000' });
  expect(summary).toMatchObject({
    outcome: 'depleted',
    outcomeLabel: 'Asset Depletion Age',
    outcomeValue: 'Age 53',
  });
  expect(summary.targetValue).toMatch(/^-₩/);
});

it('has the same message keys in both languages', () => {
  const keys = (node: object): string[] =>
    Object.entries(node).flatMap(([key, value]) =>
      typeof value === 'object' ? keys(value).map((child) => `${key}.${child}`) : [key],
    );
  expect(keys(messages('en')).sort()).toEqual(keys(messages('ko')).sort());
});
