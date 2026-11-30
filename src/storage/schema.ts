import type {
  Asset,
  BalanceUpdate,
  ProjectGoal,
  Equipment,
  HouseFact,
  Income,
  Loan,
  MaintenanceLog,
  MaintenanceTask,
  Payment,
  Project,
  Savings,
  Settings,
  ShoppingItem,
  ShoppingList,
} from '../domain/types.js';

/** Every record carries this metadata, which sync will rely on later. */
export interface Meta {
  id: string;
  /** ISO timestamp of the last change */
  updatedAt: string;
  /** Id of the device that made the last change */
  updatedBy: string;
  /** Soft delete, so deletions can sync too */
  deleted?: boolean;
}

export interface RecordMap {
  maintenance: MaintenanceTask;
  maintenanceLog: MaintenanceLog;
  equipment: Equipment;
  loans: Loan;
  payments: Payment;
  income: Income;
  savings: Savings;
  projects: Project;
  lists: ShoppingList;
  listItems: ShoppingItem;
  houseFacts: HouseFact;
  balanceUpdates: BalanceUpdate;
  projectGoals: ProjectGoal;
  assets: Asset;
  settings: Settings;
}

export type StoreName = keyof RecordMap;

export const STORE_NAMES = [
  'maintenance',
  'maintenanceLog',
  'equipment',
  'loans',
  'payments',
  'income',
  'savings',
  'projects',
  'lists',
  'listItems',
  'houseFacts',
  'balanceUpdates',
  'projectGoals',
  'assets',
  'settings',
] as const satisfies readonly StoreName[];
