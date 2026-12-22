export type Lang = 'ko' | 'en';
export type Currency = 'KRW' | 'USD';

export const FIELD_KEYS = [
  'currentAge',
  'retirementAge',
  'targetAge',
  'currentNetWorth',
  'cagr',
  'annualIncome',
  'incomeIncrease',
  'annualExpense',
  'expenseIncrease',
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

/** Field values exactly as typed, before parsing. */
export type RawInputs = Record<FieldKey, string>;

/** Parsed values. Rates are fractions: 7% is 0.07. */
export type SimulationInput = Record<FieldKey, number>;

export interface SimulationResult {
  ages: number[];
  netWorths: number[];
  incomes: number[];
  expenses: number[];
  /** First age after today at which net worth is zero or less. */
  brokeAge: number | null;
  /** First age from which net worth alone covers expenses up to the target age. */
  freedomAge: number | null;
  endNetWorth: number;
  freedomAchieved: boolean;
  retirementIdx: number;
}
