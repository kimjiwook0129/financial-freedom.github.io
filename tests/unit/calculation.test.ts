import { describe, expect, it } from 'vitest';
import { simulate } from '@/lib/calculation';
import type { SimulationInput } from '@/lib/types';

const base: SimulationInput = {
  currentAge: 30,
  retirementAge: 60,
  targetAge: 80,
  currentNetWorth: 100_000_000,
  cagr: 0.07,
  annualIncome: 40_000_000,
  incomeIncrease: 0.04,
  annualExpense: 30_000_000,
  expenseIncrease: 0.04,
};
const run = (overrides: Partial<SimulationInput> = {}) => simulate({ ...base, ...overrides });

describe('simulate', () => {
  it('reproduces the known projection for the default inputs', () => {
    const result = run();
    expect(result.freedomAge).toBe(54);
    expect(result.netWorths[result.retirementIdx]).toBe(2_217_511_348);
    expect(result.endNetWorth).toBe(3_136_827_607);
    expect(result.brokeAge).toBeNull();
    expect(result.freedomAchieved).toBe(true);
  });

  it('covers every age from today through the target', () => {
    const { ages, netWorths, incomes, expenses } = run({ currentAge: 58, targetAge: 62 });
    expect(ages).toEqual([58, 59, 60, 61, 62]);
    for (const series of [netWorths, incomes, expenses]) expect(series).toHaveLength(5);
  });

  it('applies returns, then income, then expenses each year', () => {
    const { netWorths } = run({
      currentNetWorth: 1000,
      cagr: 0.1,
      annualIncome: 500,
      annualExpense: 200,
      incomeIncrease: 0,
      expenseIncrease: 0,
    });
    expect(netWorths.slice(0, 3)).toEqual([1000, 1400, 1840]);
  });

  it('stops income at the retirement age', () => {
    const { ages, incomes } = run();
    expect(incomes[ages.indexOf(59)]).toBeGreaterThan(0);
    expect(incomes[ages.indexOf(60)]).toBe(0);
  });

  it('reports the first age at which assets run out', () => {
    const result = run({
      currentNetWorth: 100,
      cagr: 0,
      annualIncome: 0,
      annualExpense: 40,
      expenseIncrease: 0,
    });
    expect(result.netWorths[2]).toBe(20);
    expect(result.brokeAge).toBe(33);
    expect(result.freedomAchieved).toBe(false);
    expect(result.freedomAge).toBeNull();
  });

  it('does not grow debt', () => {
    const { netWorths } = run({
      currentNetWorth: 0,
      cagr: 0.5,
      annualIncome: 0,
      annualExpense: 100,
      expenseIncrease: 0,
    });
    expect(netWorths.slice(0, 3)).toEqual([0, -100, -200]);
  });

  it('is free from day one when nothing is spent', () => {
    expect(run({ annualExpense: 0 }).freedomAge).toBe(30);
  });

  it('always finds a freedom age when the projection ends at zero or above', () => {
    // Income exactly covers expenses, so nothing is left to live on until the final year.
    const result = run({
      currentNetWorth: 0,
      annualIncome: 100,
      annualExpense: 100,
      retirementAge: 79,
      targetAge: 80,
      incomeIncrease: 0,
      expenseIncrease: 0,
    });
    expect(result.endNetWorth).toBe(-100);
    expect(result.freedomAge).toBeNull();
    expect(run({ currentNetWorth: 0, annualIncome: 0, annualExpense: 0 }).freedomAge).toBe(30);
  });

  it('never yields negative zero', () => {
    const { netWorths } = run({
      currentNetWorth: 0,
      cagr: 0,
      annualIncome: 0,
      annualExpense: 0.01,
      expenseIncrease: 0,
    });
    expect(Object.is(netWorths[1], 0)).toBe(true);
  });
});
