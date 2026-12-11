import type {
  Asset,
  Frequency,
  Income,
  Loan,
  MaintenanceTask,
  Owner,
  Payment,
  Project,
  Savings,
  ShoppingItem,
  TaskRecurrence,
} from './types.js';

// Pure calculations, kept free of DOM and i18n so they are easy to test.

const DAY_MS = 86_400_000;

export function todayIso(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number): string {
  return new Date(Date.parse(iso) + days * DAY_MS).toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  return Math.round((Date.parse(toIso) - Date.parse(fromIso)) / DAY_MS);
}

/** Negative when overdue. */
export function daysUntil(iso: string): number {
  return daysBetween(todayIso(), iso);
}

const sum = (values: number[]): number => values.reduce((total, value) => total + value, 0);

const clampPercent = (value: number): number => Math.min(100, Math.max(0, value));

export function toMonthlyOre(amountOre: number, frequency: Frequency): number {
  switch (frequency) {
    case 'yearly':
      return amountOre / 12;
    case 'quarterly':
      return amountOre / 3;
    default:
      return amountOre;
  }
}

export function toAnnualOre(amountOre: number, frequency: Frequency): number {
  return toMonthlyOre(amountOre, frequency) * 12;
}

/** part / whole as a percentage, clamped to 0–100. */
export function shareOf(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return clampPercent((part / whole) * 100);
}

/**
 * The monthly payment on a loan with an amortization: this month's interest on the current balance
 * (yearly rate ÷ 12) plus the monthly amortization. Nothing more, nothing less.
 */
export function loanMonthlyPaymentOre(loan: Loan): number {
  return Math.round((loan.balanceOre * loan.rate) / 1200) + (loan.amortizationOre ?? 0);
}

export function totalDebtOre(loans: Loan[]): number {
  return sum(loans.map((loan) => loan.balanceOre));
}

// ---- Monthly update: savings in, amortization off, on the 1st of each month ----

/** The month a date is in, YYYY-MM. */
export function monthOf(iso: string): string {
  return iso.slice(0, 7);
}

/**
 * The months to apply to a balance that's up to date for updatedThrough (YYYY-MM), oldest first.
 * Empty when it's already current. E.g. through 2026-10 on 2026-12-03 gives 2026-11 and 2026-12.
 */
export function monthsToApply(updatedThrough: string, today: string): string[] {
  const from = monthIndex(updatedThrough) + 1;
  const to = monthIndex(today);
  const months: string[] = [];
  for (let idx = from; idx <= to; idx++) months.push(monthKey(idx));
  return months;
}

/** A savings pot after one month: the monthly amount goes in. Stocks and pension get no return here. */
export function savingsAfterMonth(balanceOre: number, monthlyOre: number | undefined): number {
  return balanceOre + (monthlyOre ?? 0);
}

/** A loan after one month: the amortization comes off. Never below zero. */
export function loanAfterMonth(balanceOre: number, amortizationOre: number | undefined): number {
  return Math.max(0, balanceOre - (amortizationOre ?? 0));
}

/** Share of the original amount already paid off. */
export function loanProgress(originalOre: number, balanceOre: number): number {
  return shareOf(originalOre - balanceOre, originalOre);
}

export function totalLoanProgress(loans: Loan[]): number {
  return loanProgress(sum(loans.map((loan) => loan.originalOre)), totalDebtOre(loans));
}

export function grossAnnualIncomeOre(incomes: Income[]): number {
  return sum(incomes.map((income) => toAnnualOre(income.grossOre, income.frequency)));
}

/** What a loan costs in a month: the amortization plus this month's interest on the balance. None without an amortization. */
export function loanMonthlyOre(loan: Loan): number {
  if ((loan.amortizationOre ?? 0) <= 0 || loan.balanceOre <= 0) return 0;
  return loanMonthlyPaymentOre(loan);
}

/** The loans as monthly costs, so they count alongside the recurring payments. */
export function loanCostPayments(loans: Loan[]): Payment[] {
  return loans
    .filter((loan) => loanMonthlyOre(loan) > 0)
    .map((loan) => ({
      id: `loan-${loan.id}`,
      name: loan.name,
      amountOre: loanMonthlyOre(loan),
      frequency: 'monthly' as const,
      category: 'bill' as const,
    }));
}

/** Every cost in the household: recurring payments plus loans. Used for totals, splits and forecasts. */
export function costsWithLoans(payments: Payment[], loans: Loan[]): Payment[] {
  return [...payments, ...loanCostPayments(loans)];
}

export function monthlyPaymentsOre(payments: Payment[]): number {
  return sum(payments.map((payment) => toMonthlyOre(payment.amountOre, payment.frequency)));
}

/** Net pay per month, with yearly and quarterly income spread out. */
export function netMonthlyIncomeOre(incomes: Income[]): number {
  return sum(incomes.map((income) => toMonthlyOre(income.netOre, income.frequency)));
}

/** Monthly amounts put into savings. Pension is left out: it's usually paid by the employer. */
export function monthlySavingsOre(savings: Savings[]): number {
  return sum(savings.filter((item) => item.kind !== 'pension').map((item) => item.monthlyOre ?? 0));
}

/** Sum of the prices on items. Items without a price count as 0. */
export function itemsTotalOre(items: ShoppingItem[]): number {
  return sum(items.map((item) => item.priceOre ?? 0));
}

/** The price still to pay: the items not yet bought. */
export function itemsToBuyOre(items: ShoppingItem[]): number {
  return itemsTotalOre(items.filter((item) => !item.bought));
}

/** Total monthly cost of all loans. */
export function loansMonthlyOre(loans: Loan[]): number {
  return sum(loans.map(loanMonthlyOre));
}

/** Total debt ÷ gross annual income (skuldkvot). */
export function debtToIncome(debtOre: number, grossAnnualOre: number): number | null {
  return grossAnnualOre > 0 ? debtOre / grossAnnualOre : null;
}

/** Monthly loan payments ÷ gross monthly income. */
export function paymentToIncome(monthlyLoanOre: number, grossMonthlyOre: number): number | null {
  return grossMonthlyOre > 0 ? monthlyLoanOre / grossMonthlyOre : null;
}

/** Share of scheduled upkeep completed on time. */
export function upkeepScore(onTime: number, due: number): number | null {
  return due > 0 ? clampPercent((onTime / due) * 100) : null;
}

/** Adds months and clamps the day to the end of the target month (31 Jan + 1 month = 28/29 Feb). */
export function addMonthsIso(iso: string, months: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const total = year * 12 + (month - 1) + months;
  const targetYear = Math.floor(total / 12);
  const targetMonth = total % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, lastDay);
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(clampedDay).padStart(2, '0')}`;
}

export type RepeatingRecurrence = Exclude<TaskRecurrence, 'once'>;

/** Months between two occurrences of a repeating task. Payment frequencies fit in here too. */
export const RECURRENCE_MONTHS: Record<RepeatingRecurrence, number> = {
  monthly: 1,
  every2w: 0,
  every2m: 2,
  quarterly: 3,
  halfYearly: 6,
  yearly: 12,
  every2y: 24,
  every3y: 36,
  every5y: 60,
  every6y: 72,
  every10y: 120,
};

/** Biweekly tasks step by days; every other recurrence steps by months (RECURRENCE_MONTHS). */
const RECURRENCE_DAYS: Partial<Record<RepeatingRecurrence, number>> = { every2w: 14 };

/** One step forward (sign 1) or back (sign -1) in a recurrence. */
function stepIso(iso: string, recurrence: RepeatingRecurrence, sign: 1 | -1): string {
  const days = RECURRENCE_DAYS[recurrence];
  if (days !== undefined) return addDaysIso(iso, sign * days);
  return addMonthsIso(iso, sign * RECURRENCE_MONTHS[recurrence]);
}

/** The next due date after a completed occurrence, counted from the scheduled date. */
export function nextDueAfter(dueIso: string, recurrence: RepeatingRecurrence): string {
  return stepIso(dueIso, recurrence, 1);
}

/** The months a task applies in. Without both months it applies all year. */
export interface Season {
  fromMonth?: number;
  toMonth?: number;
}

export function inSeason(iso: string, season: Season): boolean {
  if (season.fromMonth === undefined || season.toMonth === undefined) return true;
  const month = Number(iso.slice(5, 7));
  return season.fromMonth <= season.toMonth
    ? month >= season.fromMonth && month <= season.toMonth
    : month >= season.fromMonth || month <= season.toMonth;
}

/** A date outside the season moves to the first day of the next season, so e.g. winter is skipped. */
export function snapToSeason(iso: string, season: Season): string {
  if (season.fromMonth === undefined || inSeason(iso, season)) return iso;
  const year = Number(iso.slice(0, 4));
  const start = (y: number): string => `${y}-${String(season.fromMonth).padStart(2, '0')}-01`;
  const thisYear = start(year);
  return thisYear > iso ? thisYear : start(year + 1);
}

/**
 * A recurring task can be ticked once its due date is within one interval from today, e.g. a monthly task
 * due in 3 weeks but not one due in 5 weeks. So ticking pushes it at most about two intervals ahead,
 * and ticking again and again can't push it years away. One-time tasks can always be ticked.
 */
export function canCompleteTask(task: { nextDue: string; recurrence: TaskRecurrence }, today: string): boolean {
  if (task.recurrence === 'once') return true;
  return task.nextDue <= nextDueAfter(today, task.recurrence);
}

/** The first day a recurring task can be ticked: one interval before it's due. */
export function completableFrom(nextDue: string, recurrence: RepeatingRecurrence): string {
  return stepIso(nextDue, recurrence, -1);
}

/**
 * The due date after ticking a task. Done early or on time: one interval after the date it was due,
 * so the schedule keeps its rhythm. Done late: one interval after today, so it isn't still overdue.
 */
export function nextDueOnCompletion(dueIso: string, recurrence: RepeatingRecurrence, today: string): string {
  return nextDueAfter(dueIso > today ? dueIso : today, recurrence);
}

/** Savings and assets (such as the house) minus all loans. */
export function netWorthOre(savings: Savings[], assets: Asset[], loans: Loan[]): number {
  return (
    sum(savings.map((item) => item.balanceOre)) + sum(assets.map((item) => item.valueOre)) - totalDebtOre(loans)
  );
}

/**
 * Upkeep score for the last 30 days. A completion is on time if it was done on or before its due date.
 * Tasks that are overdue and still open count as not on time.
 */
export function upkeepScoreFrom(
  logs: { dueDate: string; doneAt: string }[],
  today: string,
  overdueOpen: number,
): number | null {
  const windowStart = addDaysIso(today, -30);
  const recent = logs.filter((log) => log.doneAt >= windowStart && log.doneAt <= today);
  const onTime = recent.filter((log) => log.doneAt <= log.dueDate).length;
  return upkeepScore(onTime, recent.length + overdueOpen);
}

// ---- Planning: affordability and the forecast ----

export const HORIZON_MONTHS = 24;
/** Projects affordable within this many months are shown as "soon" (amber). */
export const SOON_MONTHS = 3;
/** A month is heavy when its scheduled costs are this many times the average month. */
export const HEAVY_MONTH_FACTOR = 1.2;

/** Index of the month in a running count: year × 12 + month (0-based). */
export function monthIndex(iso: string): number {
  const [year, month] = iso.split('-').map(Number);
  return year * 12 + (month - 1);
}

/** Inverse of monthIndex, as YYYY-MM. */
export function monthKey(index: number): string {
  const year = Math.floor(index / 12);
  return `${year}-${String((index % 12) + 1).padStart(2, '0')}`;
}

/** A bank pot: money in the bank, the kind that can pay for projects. */
export const isBankPot = (item: Savings): boolean => (item.kind ?? 'pot') === 'pot';

/** The id of the single settings record. */
export const SETTINGS_ID = 'money';

/** How much is missing from the safety margin: 0 when it's covered, null when no margin is set. */
export function marginShortfallOre(marginOre: number | undefined, haveOre: number | undefined): number | null {
  if (marginOre === undefined || marginOre <= 0) return null;
  return Math.max(0, marginOre - (haveOre ?? 0));
}
const isGrowth = (item: Savings): boolean => item.kind === 'investment' || item.kind === 'pension';

export interface NextMillion {
  /** The million being aimed at, in öre, e.g. 3 000 000 kr when 2.4 M is saved. */
  targetOre: number;
  currentOre: number;
  /** Months until stocks and pension reach the target. Null if it won't within 50 years. */
  months: number | null;
}

/**
 * When stocks, funds and pension together pass the next whole million kronor.
 * Each pot grows by its own expected return, compounded monthly, plus its monthly amount.
 * Null when there are no such pots.
 */
export function nextMillion(savings: Savings[]): NextMillion | null {
  const pots = savings.filter(isGrowth);
  if (pots.length === 0) return null;
  const million = 100_000_000; // 1 000 000 kr in öre
  const currentOre = sum(pots.map((pot) => pot.balanceOre));
  const targetOre = (Math.floor(currentOre / million) + 1) * million;

  const balances = pots.map((pot) => pot.balanceOre);
  for (let month = 1; month <= 600; month++) {
    pots.forEach((pot, i) => {
      const monthlyRate = (pot.returnPercent ?? 0) / 100 / 12;
      balances[i] = balances[i] * (1 + monthlyRate) + (pot.monthlyOre ?? 0);
    });
    if (sum(balances) >= targetOre) return { targetOre, currentOre, months: month };
  }
  return { targetOre, currentOre, months: null };
}

export type AffordabilityStatus = 'now' | 'soon' | 'later' | 'none';

export interface Affordability {
  status: AffordabilityStatus;
  /** Whole months until affordable, rounded up. Null when nothing is put into the pot each month. */
  months: number | null;
}

/**
 * When can a project's remaining budget be paid from its pot? Each project counts on the whole pot:
 * (remaining − pot balance) ÷ the pot's monthly savings, rounded up.
 */
export function affordability(remainingOre: number, potBalanceOre: number, potMonthlyOre: number): Affordability {
  const needed = remainingOre - potBalanceOre;
  if (needed <= 0) return { status: 'now', months: 0 };
  if (potMonthlyOre <= 0) return { status: 'none', months: null };
  const months = Math.ceil(needed / potMonthlyOre);
  return { status: months <= SOON_MONTHS ? 'soon' : 'later', months };
}

/** A project's affordability from its pot. Null when it's done, fully paid, or has no pot. */
export function projectAffordability(project: Project, savings: Savings[]): Affordability | null {
  const remaining = project.budgetOre - project.spentOre;
  if (project.status === 'done' || remaining <= 0) return null;
  const pot = savings.find((item) => item.id === project.potId);
  if (pot === undefined) return null;
  return affordability(remaining, pot.balanceOre, pot.monthlyOre ?? 0);
}

/** Whether a quarterly or yearly payment falls due in the month with the given index. */
function dueInMonth(payment: Payment, monthIdx: number, startIdx: number): boolean {
  if (payment.frequency === 'monthly' || payment.nextDueDate === undefined) return false;
  const step = payment.frequency === 'yearly' ? 12 : 3;
  let first = monthIndex(payment.nextDueDate);
  // An overdue due date is moved forward to its next occurrence within the forecast.
  if (first < startIdx) first += Math.ceil((startIdx - first) / step) * step;
  return monthIdx >= first && (monthIdx - first) % step === 0;
}

/** Every cost due in the month: all monthly costs, plus quarterly and yearly ones that fall in that month. */
export function paymentsDueInMonth(payments: Payment[], monthIdx: number, startIdx: number): Payment[] {
  return payments.filter((payment) => payment.frequency === 'monthly' || dueInMonth(payment, monthIdx, startIdx));
}

/**
 * The part of a cost that's yours. Your own costs are all yours, the partner's are none, and a shared cost is
 * split by its own yourSharePercent, or by defaultMePercent (from costSplit) when it has none.
 * Older costs without an owner count as shared.
 */
export function yourPartOre(payment: Payment, defaultMePercent: number): number {
  switch (payment.owner) {
    case 'you':
      return payment.amountOre;
    case 'partner':
      return 0;
    default:
      return Math.round((payment.amountOre * clampPercent(payment.yourSharePercent ?? defaultMePercent)) / 100);
  }
}

export interface Amortization {
  /** Interest in the next month, in öre. */
  interestOre: number;
  /** What the next monthly payment repays of the loan itself, in öre. Negative if it doesn't cover interest. */
  repaidOre: number;
  /** Months until the loan is paid off at this payment. Null if the payment never covers the interest. */
  monthsLeft: number | null;
  /** Interest still to pay until the end, in öre. Null when monthsLeft is null. */
  interestLeftOre: number | null;
}

/**
 * Splits a monthly loan payment into interest and repayment, and works out how long the loan runs at the
 * same payment. The rate is the yearly rate in percent, and interest is charged monthly (rate ÷ 12).
 */
export function amortization(balanceOre: number, rate: number, monthlyOre: number): Amortization {
  const monthlyRate = rate / 100 / 12;
  const interestOre = Math.round(balanceOre * monthlyRate);
  const repaidOre = monthlyOre - interestOre;
  if (balanceOre <= 0) return { interestOre: 0, repaidOre: 0, monthsLeft: 0, interestLeftOre: 0 };
  if (monthlyOre <= interestOre) return { interestOre, repaidOre, monthsLeft: null, interestLeftOre: null };

  const months =
    monthlyRate === 0
      ? Math.ceil(balanceOre / monthlyOre)
      : Math.ceil(-Math.log(1 - (monthlyRate * balanceOre) / monthlyOre) / Math.log(1 + monthlyRate));
  return { interestOre, repaidOre, monthsLeft: months, interestLeftOre: months * monthlyOre - balanceOre };
}

/** Monthly set-aside needed for yearly and quarterly costs, spread across the year. */
export function yearlySpreadOre(payments: Payment[]): number {
  return sum(
    payments
      .filter((payment) => payment.frequency !== 'monthly')
      .map((payment) => toMonthlyOre(payment.amountOre, payment.frequency)),
  );
}

export interface MonthForecast {
  /** YYYY-MM */
  month: string;
  /** All costs due this month: monthly costs plus yearly and quarterly items that fall due. */
  scheduledOre: number;
  /** Names of the yearly and quarterly items due this month. */
  dueNames: string[];
  /** Scheduled costs are well above an average month. */
  heavy: boolean;
}

/** The costs due in each coming month, starting with this one. Used for the costs card and heavy months. */
export function forecastMonths(input: {
  payments: Payment[];
  todayIso: string;
  months?: number;
}): MonthForecast[] {
  const months = input.months ?? HORIZON_MONTHS;
  const baseMonthlyOre = sum(
    input.payments.filter((payment) => payment.frequency === 'monthly').map((payment) => payment.amountOre),
  );
  const averageMonthOre = baseMonthlyOre + yearlySpreadOre(input.payments);
  const startIdx = monthIndex(input.todayIso);

  const result: MonthForecast[] = [];
  for (let i = 0; i < months; i++) {
    const idx = startIdx + i;
    const due = input.payments.filter((payment) => dueInMonth(payment, idx, startIdx));
    const scheduled = baseMonthlyOre + sum(due.map((payment) => payment.amountOre));
    result.push({
      month: monthKey(idx),
      scheduledOre: scheduled,
      dueNames: due.map((payment) => payment.name),
      heavy: scheduled > averageMonthOre * HEAVY_MONTH_FACTOR,
    });
  }
  return result;
}

// ---- Home screen picks ----

/**
 * The unfinished project that can be paid for soonest from its pot: affordable now first, then fewest months.
 * Null when no project with a pot has money left to pay.
 */
export function nextAffordableProject(
  projects: Project[],
  savings: Savings[],
): { project: Project; result: Affordability } | null {
  let best: { project: Project; result: Affordability } | null = null;
  const rank = (result: Affordability): number => result.months ?? Number.POSITIVE_INFINITY;
  for (const project of projects) {
    const result = projectAffordability(project, savings);
    if (result === null) continue;
    if (best === null || rank(result) < rank(best.result)) best = { project, result };
  }
  return best;
}

/** The task due first, overdue ones included. Null when there are no tasks. */
export function nextTask(tasks: MaintenanceTask[]): MaintenanceTask | null {
  return tasks.reduce<MaintenanceTask | null>((first, task) => (first === null || task.nextDue < first.nextDue ? task : first), null);
}

/** The middle value. With an even count, the average of the two middle values. 0 for an empty list. */
export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? ((sorted[middle - 1] ?? 0) + (sorted[middle] ?? 0)) / 2 : (sorted[middle] ?? 0);
}

/** What's due in each of the next twelve months, starting with this one. Quarterly and yearly items land in their month. */
export function dueCostsNext12Ore(payments: Payment[], todayIso: string): number[] {
  return forecastMonths({ payments, todayIso, months: 12 }).map((month) => month.scheduledOre);
}

export interface PaymentSplit {
  payment: Payment;
  /** Your share of this cost, 0–100 %. The partner pays the rest. */
  mePercent: number;
  /** Monthly average, in öre, that you pay. */
  meOre: number;
  /** Monthly average, in öre, that your partner pays. */
  partnerOre: number;
}

export interface CostSplit {
  /** Monthly average of all costs, in öre. */
  totalOre: number;
  meOre: number;
  partnerOre: number;
  /** The share used for shared costs without their own percentage, 0–100 %. */
  defaultMePercent: number;
  payments: PaymentSplit[];
}

/**
 * Splits the monthly average of every cost between you and your partner.
 * A cost owned by one person goes fully to that person. A shared cost uses its own percentage if one is set,
 * otherwise the default: your share of the costs and your share of the income, mixed by incomeWeightPercent
 * (0 = costs only, 100 = income only). Shared incomes count half each. With no costs or incomes to go by, 50 %.
 */
export function costSplit(payments: Payment[], incomes: Income[], incomeWeightPercent: number): CostSplit {
  const monthly = (payment: Payment): number => toMonthlyOre(payment.amountOre, payment.frequency);
  const ownerOf = (owner: Owner | undefined): Owner => owner ?? 'shared';
  const costsOf = (owner: Owner): number => sum(payments.filter((p) => ownerOf(p.owner) === owner).map(monthly));
  const meCosts = costsOf('you');
  const partnerCosts = costsOf('partner');
  const costShare = meCosts + partnerCosts > 0 ? (meCosts / (meCosts + partnerCosts)) * 100 : 50;

  const incomeOf = (owner: Owner): number => {
    const monthlyNet = (income: Income): number => toMonthlyOre(income.netOre, income.frequency);
    return sum(incomes.map((income) => (ownerOf(income.owner) === owner ? monthlyNet(income) : 0)));
  };
  const incomeTotal = sum(incomes.map((income) => toMonthlyOre(income.netOre, income.frequency)));
  const meIncome = incomeOf('you') + incomeOf('shared') / 2;
  const incomeShare = incomeTotal > 0 ? (meIncome / incomeTotal) * 100 : 50;

  const weight = clampPercent(incomeWeightPercent) / 100;
  const defaultMePercent = (1 - weight) * costShare + weight * incomeShare;

  const split: PaymentSplit[] = payments.map((payment) => {
    const amount = monthly(payment);
    const owner = ownerOf(payment.owner);
    const mePercent =
      owner === 'you' ? 100 : owner === 'partner' ? 0 : clampPercent(payment.yourSharePercent ?? defaultMePercent);
    const meOre = Math.round((amount * mePercent) / 100);
    return { payment, mePercent, meOre, partnerOre: amount - meOre };
  });
  const meOre = sum(split.map((item) => item.meOre));
  const totalOre = sum(payments.map(monthly));
  return { totalOre, meOre, partnerOre: totalOre - meOre, defaultMePercent, payments: split };
}
