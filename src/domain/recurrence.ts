import type { TKey } from '../i18n/index.js';
import type { TaskRecurrence } from './types.js';

/** Every task interval, in the order the task form lists them. */
export const TASK_RECURRENCES: TaskRecurrence[] = [
  'every2w',
  'monthly',
  'every2m',
  'quarterly',
  'halfYearly',
  'yearly',
  'every2y',
  'every3y',
  'every5y',
  'every6y',
  'every10y',
  'once',
];

export const RECURRENCE_LABELS: Record<TaskRecurrence, TKey> = {
  every2w: 'freq.every2w',
  monthly: 'freq.monthly',
  every2m: 'freq.every2m',
  quarterly: 'freq.quarterly',
  halfYearly: 'freq.halfYearly',
  yearly: 'freq.yearly',
  every2y: 'freq.every2y',
  every3y: 'freq.every3y',
  every5y: 'freq.every5y',
  every6y: 'freq.every6y',
  every10y: 'freq.every10y',
  once: 'freq.once',
};
