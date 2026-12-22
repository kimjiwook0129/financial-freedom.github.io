import type { SimulationInput, SimulationResult } from './types';

/** Rounds to a whole unit. Adding 0 turns -0 into 0, which would otherwise print as "-0". */
const round = (value: number) => Math.round(value) + 0;

/** Debt earns nothing: returns apply only while net worth is positive. */
const grow = (netWorth: number, cagr: number) => netWorth + Math.max(netWorth, 0) * cagr;

/** Whether `netWorth` alone covers `years` of expenses that start at `expense`. */
function lastsFor(
  years: number,
  netWorth: number,
  expense: number,
  { cagr, expenseIncrease }: SimulationInput,
): boolean {
  let balance = netWorth;
  let yearlyExpense = expense;
  for (let year = 0; year < years; year++) {
    balance = grow(balance, cagr) - yearlyExpense;
    if (balance < 0) return false;
    yearlyExpense *= 1 + expenseIncrease;
  }
  return balance >= 0;
}

/** Projects net worth year by year from `currentAge` through `targetAge`. */
export function simulate(input: SimulationInput): SimulationResult {
  const { currentAge, retirementAge, targetAge, cagr, incomeIncrease, expenseIncrease } = input;

  const ages: number[] = [];
  const netWorths: number[] = [];
  const incomes: number[] = [];
  const expenses: number[] = [];
  let brokeAge: number | null = null;

  let netWorth = input.currentNetWorth;
  let salary = input.annualIncome;
  let expense = input.annualExpense;

  for (let age = currentAge; age <= targetAge; age++) {
    const income = age < retirementAge ? salary : 0;

    ages.push(age);
    netWorths.push(round(netWorth));
    incomes.push(round(income));
    expenses.push(round(expense));

    if (brokeAge === null && age > currentAge && netWorth <= 0) brokeAge = age;

    netWorth = grow(netWorth, cagr) + income - expense;
    salary *= 1 + incomeIncrease;
    expense *= 1 + expenseIncrease;
  }

  const freedomIdx = netWorths.findIndex((worth, idx) =>
    lastsFor(
      targetAge - currentAge - idx,
      worth,
      input.annualExpense * (1 + expenseIncrease) ** idx,
      input,
    ),
  );
  const endNetWorth = netWorths.at(-1) ?? 0;

  return {
    ages,
    netWorths,
    incomes,
    expenses,
    brokeAge,
    freedomAge: freedomIdx === -1 ? null : currentAge + freedomIdx,
    endNetWorth,
    freedomAchieved: endNetWorth >= 0,
    retirementIdx: Math.min(Math.max(retirementAge - currentAge, 0), netWorths.length - 1),
  };
}
