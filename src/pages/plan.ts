import * as calc from '../domain/calc.js';
import type { Snapshot } from '../storage/snapshot.js';

/** The numbers every planning view uses, so the Money and Projects pages always agree. */
export interface PlanInputs {
  totalOre: number;
  freeOre: number;
  marginOre: number;
  cashFlowOre: number;
  netMonthlyOre: number;
  potsMonthlyOre: number;
}

/** Null until the total balance has been entered once. */
export function planInputs(d: Snapshot): PlanInputs | null {
  const totalOre = calc.latestBalanceOre(d.balanceChecks);
  if (totalOre === null) return null;

  const netMonthlyOre = calc.netMonthlyIncomeOre(d.income);
  const potsMonthlyOre = calc.potContributionsOre(d.savings);
  return {
    totalOre,
    freeOre: calc.freeBalanceOre(totalOre, d.savings),
    // The safety margin is an amount set by hand, not a share of income.
    marginOre: d.settings.safetyMarginOre ?? 0,
    cashFlowOre: calc.monthlyFreeCashFlowOre(netMonthlyOre, d.payments, potsMonthlyOre),
    netMonthlyOre,
    potsMonthlyOre,
  };
}
