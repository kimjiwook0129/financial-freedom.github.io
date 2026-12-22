import type { Messages } from './i18n';
import { formatMoney } from './money';
import type { Currency, Lang, SimulationInput, SimulationResult } from './types';

export interface Summary {
  outcome: 'freedom' | 'depleted';
  outcomeLabel: string;
  outcomeValue: string;
  retirementLabel: string;
  retirementValue: string;
  targetLabel: string;
  targetValue: string;
}

export function summarize(
  input: SimulationInput,
  result: SimulationResult,
  currency: Currency,
  lang: Lang,
  m: Messages,
): Summary {
  const { freedomAchieved, freedomAge, brokeAge, netWorths, retirementIdx, endNetWorth } = result;
  const outcomeAge = freedomAchieved ? freedomAge : brokeAge;
  return {
    outcome: freedomAchieved ? 'freedom' : 'depleted',
    outcomeLabel: freedomAchieved ? m.freedom : m.depleted,
    outcomeValue: outcomeAge === null ? '-' : m.age(outcomeAge),
    retirementLabel: m.netWorthAtRetirement(input.retirementAge),
    retirementValue: formatMoney(netWorths[retirementIdx], currency, lang),
    targetLabel: m.netWorthAtTarget(input.targetAge),
    targetValue: formatMoney(endNetWorth, currency, lang),
  };
}
