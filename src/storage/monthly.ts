import * as calc from '../domain/calc.js';
import type { BalanceChange, Loan, Savings } from '../domain/types.js';
import { getLang } from '../i18n/index.js';
import { getMeta, setMeta } from './db.js';
import { deleteRecord, newId, saveRecord } from './repository.js';
import { data } from './snapshot.js';

/** Names the automatic project pot can have, in either language. Used to find one made earlier. */
const PROJECT_POT_NAMES = { en: 'Project savings', sv: 'Projektsparande' } as const;

/** The pot new projects start on: the one made for projects, if it's still there and still a bank pot. */
export function defaultProjectPotId(savings: Savings[]): string | undefined {
  const names = Object.values(PROJECT_POT_NAMES).map((name) => name.toLowerCase());
  return savings.find((item) => calc.isBankPot(item) && names.includes(item.name.trim().toLowerCase()))?.id;
}

let running: Promise<boolean> | undefined;

/**
 * Brings savings and loans up to date for the current month, and runs the one-time changes from the
 * move to pots. Returns true when anything was written, so the caller reloads the snapshot.
 * Safe to call often: it does nothing once everything is current. Calls made while it runs share the result.
 */
export function runMonthlyUpdate(today: string = calc.todayIso()): Promise<boolean> {
  running ??= (async () => {
    try {
      const removed = await removeBalanceTask();
      const potMade = await ensureProjectPot(today);
      const rolled = await rollBalances(today);
      return removed || potMade || rolled;
    } finally {
      running = undefined;
    }
  })();
  return running;
}

/** The "Update total balance" task opened a form that no longer exists. Its log entries stay. */
async function removeBalanceTask(): Promise<boolean> {
  const tasks = data().maintenance.filter((task) => task.opens === 'balance');
  for (const task of tasks) await deleteRecord('maintenance', task.id);
  return tasks.length > 0;
}

/**
 * Once: makes sure there's a pot for projects, and links projects without a pot to it.
 * Remembered in the meta store, so a pot the user deletes on purpose isn't made again.
 */
async function ensureProjectPot(today: string): Promise<boolean> {
  if ((await getMeta('projectPotId')) !== undefined) return false;
  const d = data();
  const existingId = defaultProjectPotId(d.savings);
  let pot: Savings | undefined = d.savings.find((item) => item.id === existingId);
  if (pot === undefined) {
    pot = { id: newId(), name: PROJECT_POT_NAMES[getLang()], balanceOre: 0, updatedThrough: calc.monthOf(today) };
    await saveRecord('savings', pot);
  }
  for (const project of d.projects.filter((item) => item.potId === undefined)) {
    await saveRecord('projects', { ...project, potId: pot.id });
  }
  await setMeta('projectPotId', pot.id);
  return true;
}

/**
 * For each month since a pot or loan was last brought up to date: the monthly savings go in and the
 * amortization comes off. Each applied month is logged with what changed.
 */
async function rollBalances(today: string): Promise<boolean> {
  const d = data();
  const current = calc.monthOf(today);
  const changesByMonth = new Map<string, BalanceChange[]>();
  const log = (month: string, change: BalanceChange): void => {
    changesByMonth.set(month, [...(changesByMonth.get(month) ?? []), change]);
  };
  let wrote = false;

  for (const pot of d.savings) {
    // Older records: taken as correct for this month, without a change.
    if (pot.updatedThrough === undefined) {
      await saveRecord('savings', { ...pot, updatedThrough: current });
      wrote = true;
      continue;
    }
    const months = calc.monthsToApply(pot.updatedThrough, today);
    if (months.length === 0) continue;
    let balance = pot.balanceOre;
    for (const month of months) {
      const next = calc.savingsAfterMonth(balance, pot.monthlyOre);
      if (next !== balance) {
        log(month, { kind: 'savings', refId: pot.id, name: pot.name, changeOre: next - balance, balanceAfterOre: next });
      }
      balance = next;
    }
    await saveRecord('savings', { ...pot, balanceOre: balance, updatedThrough: current });
    wrote = true;
  }

  for (const loan of d.loans) {
    if (loan.updatedThrough === undefined) {
      await saveRecord('loans', convertOldLoan(loan, today));
      wrote = true;
      continue;
    }
    const months = calc.monthsToApply(loan.updatedThrough, today);
    if (months.length === 0) continue;
    let balance = loan.balanceOre;
    for (const month of months) {
      const next = calc.loanAfterMonth(balance, loan.amortizationOre);
      if (next !== balance) {
        log(month, { kind: 'loan', refId: loan.id, name: loan.name, changeOre: next - balance, balanceAfterOre: next });
      }
      balance = next;
    }
    await saveRecord('loans', { ...loan, balanceOre: balance, updatedThrough: current });
    wrote = true;
  }

  for (const [month, changes] of changesByMonth) {
    await saveRecord('balanceUpdates', { id: newId(), month, doneAt: today, changes });
  }
  return wrote;
}

/**
 * An older loan had a balance on a date and was rolled forward on the fly. Its balance today becomes the
 * stored balance, so nothing jumps, and balanceDate is dropped.
 */
function convertOldLoan(loan: Loan, today: string): Loan {
  const { balanceDate, ...rest } = loan;
  let balanceOre = loan.balanceOre;
  if (balanceDate !== undefined && loan.amortizationOre !== undefined && loan.amortizationOre > 0) {
    const months = Math.max(0, calc.monthIndex(today) - calc.monthIndex(balanceDate));
    balanceOre = Math.max(0, loan.balanceOre - loan.amortizationOre * months);
  }
  return { ...rest, balanceOre, updatedThrough: calc.monthOf(today) };
}
