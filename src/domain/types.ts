export type Frequency = 'monthly' | 'quarterly' | 'yearly';

/** How often an upkeep task repeats. Longer than payments: some things are done every 10 years. */
export type TaskRecurrence =
  | 'monthly'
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
  balanceOre: number;
  /** Annual interest rate in percent, e.g. 3.2 */
  rate: number;
}

/** Something owned that counts towards net worth, such as the house or a car, at its estimated value. */
export interface Asset {
  id: string;
  name: string;
  valueOre: number;
}

export type PaymentCategory = 'bill' | 'subscription' | 'food' | 'other';

/**
 * A recurring cost. Loan payments link to a loan via loanId and are shown under that loan.
 * Everything else is a monthly cost: bills, subscriptions, and food as an estimate (estimated: true).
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
  loanId?: string;
  category?: PaymentCategory;
  estimated?: boolean;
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
 * 'pot': money in the bank set aside, part of the total balance. 'investment' (stocks, funds) and 'pension'
 * are held elsewhere, so they're not in the bank balance, and they count towards the next million.
 */
export type SavingsKind = 'pot' | 'investment' | 'pension';

/** A savings pot. Never used for projects. No deadlines. */
export interface Savings {
  id: string;
  name: string;
  balanceOre: number;
  /** Left out on older records, which are all 'pot'. */
  kind?: SavingsKind;
  /** Expected yearly return in percent, for investment and pension. Left out means 0. */
  returnPercent?: number;
  /** Amount put in each month. */
  monthlyOre?: number;
  /** Optional "idea" the pot can pay for, e.g. Thailand. */
  ideaName?: string;
  ideaOre?: number;
}

/** A manual entry of the total money in all accounts (pots included), on a given date. */
export interface BalanceCheck {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  totalOre: number;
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
  /** Tapping the task opens this record instead of the task form, e.g. the balance check. */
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
}

export type ProjectStatus = 'planned' | 'inProgress' | 'done';

export interface Project {
  id: string;
  name: string;
  status: ProjectStatus;
  budgetOre: number;
  spentOre: number;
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

export interface ShoppingItem {
  id: string;
  listId: string;
  name: string;
  bought: boolean;
  /** Optional link to where the item can be bought. http or https only. */
  url?: string;
}

/** Key/value facts about the house, e.g. key "builtYear", value "1968". */
export interface HouseFact {
  id: string;
  key: string;
  value: string;
}
