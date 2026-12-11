export type Frequency = 'monthly' | 'quarterly' | 'yearly';

/** How often an upkeep task repeats. Longer than payments: some things are done every 10 years. */
export type TaskRecurrence =
  | 'every2w'
  | 'monthly'
  | 'every2m'
  | 'quarterly'
  | 'halfYearly'
  | 'yearly'
  | 'every2y'
  | 'every3y'
  | 'every5y'
  | 'every6y'
  | 'every10y'
  | 'once';

export type Owner = 'you' | 'partner' | 'shared';

export interface Loan {
  id: string;
  name: string;
  kind: 'mortgage' | 'car' | 'other';
  originalOre: number;
  /** What's owed now. The monthly update takes the amortization off on the 1st; edit it to correct it. */
  balanceOre: number;
  /**
   * The month the balance is up to date for, YYYY-MM. The monthly update applies each month after it.
   * Left out on older records, which are brought up to date once without a change.
   */
  updatedThrough?: string;
  /**
   * Older records only: the date the balance was true. Converted once by the monthly update
   * (see storage/monthly.ts) and then removed.
   */
  balanceDate?: string;
  /** Monthly repayment of the loan itself, in öre. Left out means the balance stays as entered. */
  amortizationOre?: number;
  /** Annual interest rate in percent, e.g. 3.2 */
  rate: number;
}

/** Something owned that counts towards net worth, such as the house or a car, at its estimated value. */
/** Household settings. One record, id 'money'. Kept in its own store so it's in backups. */
export interface Settings {
  id: string;
  /** How much you want in the safety margin. Unset means no margin. Separate from the savings pots. */
  safetyMarginOre?: number;
  /** How much is in the safety margin now, entered by hand. */
  safetyHaveOre?: number;
  /** The two people's names. Left out means "You" and "Partner" are shown. */
  person1Name?: string;
  person2Name?: string;
  /** True when you are person 1. Left out means you are person 1. */
  meIsPerson1?: boolean;
  /**
   * How shared costs are split, 0–100. 0 = by share of the costs, 100 = by share of the income, in between
   * = a mix of both. Left out means 0. A shared cost with its own percentage ignores this.
   */
  incomeSplitPercent?: number;
}

export interface Asset {
  id: string;
  name: string;
  valueOre: number;
}

export type PaymentCategory = 'bill' | 'subscription' | 'food' | 'other';

/**
 * A recurring cost: bills, subscriptions, and food as an estimate (estimated: true). Loans are their own kind
 * of cost (see Loan), so a payment is never tied to a loan.
 */
export interface Payment {
  id: string;
  name: string;
  amountOre: number;
  frequency: Frequency;
  /** Day of the month it's due, for monthly items. Left out for estimates such as food. */
  dueDay?: number;
  /** Next due date, YYYY-MM-DD. Used for quarterly and yearly items (e.g. car inspection in March). */
  nextDueDate?: string;
  category?: PaymentCategory;
  estimated?: boolean;
  /** Who pays. Left out on older records, which count as shared 50/50. */
  owner?: Owner;
  /** Who you pay: the supplier or agency, e.g. Vattenfall. Shown under the cost. */
  provider?: string;
  /** For shared costs: the part you pay, 0–100 %. Left out means the Settings split. */
  yourSharePercent?: number;
}

export interface Income {
  id: string;
  name: string;
  owner: Owner;
  grossOre: number;
  netOre: number;
  frequency: Frequency;
}

/**
 * 'pot': money in the bank set aside. 'investment' (stocks, funds) and 'pension' are growth money: they count
 * towards the next million, and they are never free to spend on projects.
 */
export type SavingsKind = 'pot' | 'investment' | 'pension';

/** A savings pot. A bank pot can pay for projects (see Project.potId). No deadlines. */
export interface Savings {
  id: string;
  name: string;
  /** What's in the pot now. The monthly update adds monthlyOre on the 1st; edit it to correct it. */
  balanceOre: number;
  /** The month the balance is up to date for, YYYY-MM. Left out on older records. See Loan.updatedThrough. */
  updatedThrough?: string;
  /** Left out on older records, which are all 'pot'. */
  kind?: SavingsKind;
  /** Whose the money is. Left out on older records, which show as not set. */
  owner?: 'you' | 'partner';
  /** Expected yearly return in percent, for investment and pension. Left out means 0. */
  returnPercent?: number;
  /** Amount put in each month. Added by the monthly update; for stocks and pension, only this (no return). */
  monthlyOre?: number;
  /** Optional "idea" the pot can pay for, e.g. Thailand. */
  ideaName?: string;
  ideaOre?: number;
}

/** One change made by the monthly update, e.g. "Travel +1 500 kr". */
export interface BalanceChange {
  kind: 'savings' | 'loan';
  /** The pot's or loan's id. */
  refId: string;
  /** The name at the time, so the log still reads well if it's renamed or deleted later. */
  name: string;
  /** Positive for savings put in, negative for a loan paid down. */
  changeOre: number;
  balanceAfterOre: number;
}

/** What the monthly update did for one month. Shown at the bottom of the settings page. */
export interface BalanceUpdate {
  id: string;
  /** The month that was applied, YYYY-MM. */
  month: string;
  /** When it ran, YYYY-MM-DD. Later than the month's 1st if the app wasn't opened then. */
  doneAt: string;
  changes: BalanceChange[];
}

export interface MaintenanceTask {
  id: string;
  title: string;
  category: string;
  /** YYYY-MM-DD */
  nextDue: string;
  /** 'once' tasks are removed when they're done. */
  recurrence: TaskRecurrence;
  assignee: Owner;
  equipmentId?: string;
  /**
   * The months the task applies in, e.g. 4 to 10 for watering the greenhouse. Wraps the year end when
   * fromMonth is after toMonth (11 to 3). Left out means all year.
   */
  fromMonth?: number;
  toMonth?: number;
  /**
   * Older records only: the built-in "Update total balance" task opened the balance form. The total balance
   * is gone, so the monthly update removes tasks that have this.
   */
  opens?: 'balance';
}

/** One completed occurrence of a maintenance task. */
export interface MaintenanceLog {
  id: string;
  taskId: string;
  /** The due date this completion belongs to, YYYY-MM-DD */
  dueDate: string;
  /** When it was actually done, YYYY-MM-DD */
  doneAt: string;
  doneBy: Owner;
  note?: string;
}

export interface Equipment {
  id: string;
  name: string;
  category: string;
  brand: string;
  model: string;
  /** YYYY-MM-DD */
  warrantyUntil?: string;
  /** The year it was installed or bought. */
  installedYear?: number;
  /** How many years it's expected to last. With installedYear, it gives the year to replace it. */
  lifespanYears?: number;
}

export type ProjectStatus = 'planned' | 'inProgress' | 'done';

export interface Project {
  id: string;
  name: string;
  status: ProjectStatus;
  budgetOre: number;
  spentOre: number;
  /**
   * The savings pot that pays for the project. Each project counts on the whole pot. Raising spentOre
   * takes the difference out of the pot. Left out: the project shows "Choose a pot".
   */
  potId?: string;
  /** Order on the Projects page: 1 is first. Left out sorts last. Only affects order, not affordability. */
  priority?: number;
  /** Expected return on the project in percent per year, e.g. 8. Left out when there's none. */
  roiPercent?: number;
  description?: string;
  /** Cover photo as a data: URL, resized when picked. Left out to show the letter cover. */
  image?: string;
}

/**
 * A milestone of a project, e.g. "Cabinets" in "Kitchen refresh". Called a part goal in older code.
 * Its items live in a hidden list linked by goalId, which is never shown on its own.
 */
export interface ProjectGoal {
  id: string;
  projectId: string;
  name: string;
  done: boolean;
  description?: string;
}

export interface ShoppingList {
  id: string;
  name: string;
  archived?: boolean;
  /** Set when the list is a buy list for a part goal. Left out for standalone lists. */
  goalId?: string;
}

export type ItemKind = 'material' | 'service';

export interface ShoppingItem {
  id: string;
  listId: string;
  name: string;
  bought: boolean;
  /** Optional link to where the item can be bought. http or https only. */
  url?: string;
  /** Optional price in öre. Lists and projects add these up. */
  priceOre?: number;
  /** Whether the price is for a material or a service. Left out when not set. */
  kind?: ItemKind;
}

/** A fact about the house, e.g. title "Built" and description "1968". Descriptions allow **bold**. */
export interface HouseFact {
  id: string;
  title: string;
  description?: string;
}
