// Sample data, written to IndexedDB on first launch (see storage/seed.ts).
// Dates are relative to the day the data is seeded. Amounts are in öre (kr × 100).
import { addDaysIso, todayIso } from '../domain/calc.js';
import type { RecordMap, StoreName } from '../storage/schema.js';

export type SeedData = { [S in StoreName]?: RecordMap[S][] };

const kr = (amount: number): number => amount * 100;

export function seedData(): SeedData {
  const today = todayIso();
  const inDays = (days: number): string => addDaysIso(today, days);

  return {
    maintenance: [
      { id: 'm1', title: 'Test smoke alarms', category: 'Safety', nextDue: inDays(27), recurrence: 'monthly', assignee: 'you' },
      { id: 'm2', title: 'Replace smoke alarms', category: 'Safety', nextDue: inDays(27), recurrence: 'yearly', assignee: 'partner' },
      { id: 'm3', title: 'Test the residual current device', category: 'Electrical', nextDue: inDays(27), recurrence: 'quarterly', assignee: 'you' },
      { id: 'm4', title: 'Clean gutters', category: 'Exterior', nextDue: inDays(-17), recurrence: 'yearly', assignee: 'partner' },
      { id: 'm5', title: 'Service heat pump', category: 'Heating', nextDue: inDays(80), recurrence: 'yearly', assignee: 'you', equipmentId: 'e1' },
      { id: 'm6', title: 'Update total balance', category: 'Money', nextDue: inDays(3), recurrence: 'monthly', assignee: 'you', opens: 'balance' },
      { id: 'm7', title: 'Clean the garage', category: 'Home', nextDue: inDays(150), recurrence: 'yearly', assignee: 'shared' },
    ],

    // Ten completions in the last 30 days, two of them late: 8 of 10 on time
    maintenanceLog: [
      { id: 'log1', taskId: 'm1', dueDate: inDays(-25), doneAt: inDays(-25), doneBy: 'you' },
      { id: 'log2', taskId: 'm2', dueDate: inDays(-24), doneAt: inDays(-24), doneBy: 'partner' },
      { id: 'log3', taskId: 'm3', dueDate: inDays(-22), doneAt: inDays(-22), doneBy: 'you' },
      { id: 'log4', taskId: 'm1', dueDate: inDays(-20), doneAt: inDays(-20), doneBy: 'you' },
      { id: 'log5', taskId: 'm2', dueDate: inDays(-18), doneAt: inDays(-18), doneBy: 'partner' },
      { id: 'log6', taskId: 'm3', dueDate: inDays(-15), doneAt: inDays(-13), doneBy: 'you' },
      { id: 'log7', taskId: 'm1', dueDate: inDays(-12), doneAt: inDays(-12), doneBy: 'you' },
      { id: 'log8', taskId: 'm2', dueDate: inDays(-10), doneAt: inDays(-10), doneBy: 'partner' },
      { id: 'log9', taskId: 'm3', dueDate: inDays(-6), doneAt: inDays(-6), doneBy: 'you' },
      { id: 'log10', taskId: 'm1', dueDate: inDays(-3), doneAt: inDays(-1), doneBy: 'you' },
    ],

    equipment: [
      { id: 'e1', name: 'Heat pump', category: 'Heating', brand: 'Example', model: 'HP-200', warrantyUntil: inDays(900) },
      { id: 'e2', name: 'Fridge', category: 'Appliance', brand: 'Example', model: 'Cool 3', warrantyUntil: inDays(200) },
      { id: 'e3', name: 'Lawnmower', category: 'Garden', brand: 'Example', model: 'Mow 40' },
      { id: 'e4', name: 'Family car', category: 'Vehicle', brand: 'Example', model: 'Estate 5' },
    ],

    loans: [
      { id: 'l1', name: 'Mortgage', kind: 'mortgage', originalOre: kr(3_200_000), balanceOre: kr(2_650_000), rate: 3.2 },
      { id: 'l2', name: 'Car loan', kind: 'car', originalOre: kr(180_000), balanceOre: kr(96_000), rate: 5.9 },
    ],

    payments: [
      { id: 'p1', name: 'Mortgage payment', amountOre: kr(12_400), frequency: 'monthly', dueDay: 25, loanId: 'l1' },
      { id: 'p2', name: 'Car loan payment', amountOre: kr(3_150), frequency: 'monthly', dueDay: 5, loanId: 'l2' },
      { id: 'p3', name: 'Electricity', amountOre: kr(1_725), frequency: 'monthly', dueDay: 12, category: 'bill' },
      { id: 'p4', name: 'Water', amountOre: kr(450), frequency: 'quarterly', nextDueDate: inDays(35), category: 'bill' },
      { id: 'p5', name: 'Home insurance', amountOre: kr(3_720), frequency: 'yearly', nextDueDate: inDays(60), category: 'bill' },
      { id: 'p9', name: 'Car inspection', amountOre: kr(1_200), frequency: 'yearly', nextDueDate: inDays(120), category: 'bill' },
      { id: 'p10', name: 'Car service', amountOre: kr(9_500), frequency: 'yearly', nextDueDate: inDays(10), category: 'bill' },
      { id: 'p6', name: 'Netflix', amountOre: kr(149), frequency: 'monthly', dueDay: 8, category: 'subscription' },
      { id: 'p7', name: 'F1 TV', amountOre: kr(99), frequency: 'monthly', dueDay: 15, category: 'subscription' },
      { id: 'p8', name: 'Food', amountOre: kr(6_000), frequency: 'monthly', category: 'food', estimated: true },
    ],

    income: [
      { id: 'i1', name: 'Salary', owner: 'you', grossOre: kr(42_000), netOre: kr(29_000), frequency: 'monthly' },
      { id: 'i2', name: 'Salary', owner: 'partner', grossOre: kr(38_000), netOre: kr(26_000), frequency: 'monthly' },
    ],

    // Pots are part of the total balance. They never fund projects.
    savings: [
      { id: 's1', name: 'Emergency fund', balanceOre: kr(85_000) },
      { id: 's2', name: 'Travel', balanceOre: kr(22_000), monthlyOre: kr(1_500), ideaName: 'Thailand', ideaOre: kr(35_000) },
      { id: 's3', name: 'Pension', balanceOre: kr(60_000), monthlyOre: kr(1_000) },
      { id: 's4', name: 'Hobby', balanceOre: kr(8_000), monthlyOre: kr(500) },
    ],

    // Total money in all accounts, pots included: 205 000 kr, of which 30 000 kr is free
    balanceChecks: [{ id: 'b1', date: today, totalOre: kr(205_000) }],

    projects: [
      { id: 'pr1', name: 'Kitchen refresh', status: 'inProgress', budgetOre: kr(150_000), spentOre: kr(62_000) },
      { id: 'pr2', name: 'Garden fence', status: 'planned', budgetOre: kr(45_000), spentOre: 0 },
      { id: 'pr3', name: 'Bathroom', status: 'done', budgetOre: kr(90_000), spentOre: kr(88_500) },
    ],

    lists: [
      { id: 'li1', name: 'Grocery' },
      { id: 'li2', name: 'Christmas gifts' },
      { id: 'li3', name: 'Kitchen cabinets', goalId: 'pg1' },
    ],

    projectGoals: [
      { id: 'pg1', projectId: 'pr1', name: 'Cabinets', done: false },
      { id: 'pg2', projectId: 'pr1', name: 'Countertop', done: false },
      { id: 'pg3', projectId: 'pr1', name: 'Lighting', done: true },
    ],

    listItems: [
      { id: 'ki1', listId: 'li3', name: 'Cabinet doors', bought: false },
      { id: 'ki2', listId: 'li3', name: 'Hinges', bought: true },
      { id: 'g1', listId: 'li1', name: 'Milk', bought: true },
      { id: 'g2', listId: 'li1', name: 'Eggs', bought: true },
      { id: 'g3', listId: 'li1', name: 'Coffee', bought: false },
      { id: 'g4', listId: 'li1', name: 'Bread', bought: false },
      { id: 'c1', listId: 'li2', name: 'Board game', bought: false },
      { id: 'c2', listId: 'li2', name: 'Scarf', bought: true },
      { id: 'c3', listId: 'li2', name: 'Book', bought: false },
    ],

    houseFacts: [{ id: 'f1', key: 'builtYear', value: '1968' }],
  };
}
