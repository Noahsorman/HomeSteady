import * as calc from './domain/calc.js';
import type { Owner, Payment } from './domain/types.js';
import { getLang, t, type TKey } from './i18n/index.js';
import { data } from './storage/snapshot.js';

const locale = (): string => (getLang() === 'sv' ? 'sv-SE' : 'en-GB');

/** Plain number formatting in the current language. */
export function formatNumber(value: number, digits = 0): string {
  return new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(value);
}

/** Amounts are stored in öre (1/100 kr). */
export function formatKr(ore: number): string {
  return `${formatNumber(Math.round(ore / 100))} kr`;
}

export function formatRatio(value: number): string {
  return `${formatNumber(value, 1)}×`;
}

/** Dates are stored as YYYY-MM-DD and shown in UTC to avoid day shifts. */
export function formatDate(iso: string): string {
  return new Intl.DateTimeFormat(locale(), {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(iso));
}

/** Month keys are YYYY-MM, shown as e.g. "December 2026" in the current language. */
export function formatMonthKey(key: string): string {
  return new Intl.DateTimeFormat(locale(), {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${key}-01T00:00:00Z`));
}

export function dueText(days: number): string {
  if (days < 0) return t('common.overdue');
  if (days === 0) return t('common.today');
  return t('common.dueIn', { days });
}

const OWNER_KEYS: Record<Owner, TKey> = {
  you: 'common.you',
  partner: 'common.partner',
  shared: 'common.shared',
};

/** The two people's names as set in Settings. Falls back to "You" and "Partner" until they're set. */
export function householdNames(): { me: string; partner: string } {
  const settings = data().settings.find((item) => item.id === calc.SETTINGS_ID);
  const meIsPerson1 = settings?.meIsPerson1 ?? true;
  const first = settings?.person1Name?.trim() ?? '';
  const second = settings?.person2Name?.trim() ?? '';
  const mine = meIsPerson1 ? first : second;
  const theirs = meIsPerson1 ? second : first;
  return {
    me: mine || t('common.you'),
    partner: theirs || t('common.partner'),
  };
}

export function ownerLabel(owner: Owner): string {
  if (owner === 'shared') return t(OWNER_KEYS[owner]);
  const names = householdNames();
  return owner === 'you' ? names.me : names.partner;
}

/** Your share of a shared cost that has no percentage of its own: what the Settings split gives. */
function defaultMePercent(): number {
  const d = data();
  const settings = d.settings.find((item) => item.id === calc.SETTINGS_ID);
  return calc.costSplit(calc.costsWithLoans(d.payments, d.loans), d.income, settings?.incomeSplitPercent ?? 0).defaultMePercent;
}

/** Who pays a cost: a name, or "Shared · Anna 60 %". Shared costs without their own share follow the Settings split. */
export function payerLabel(payment: Payment): string {
  const owner = payment.owner ?? 'shared';
  if (owner !== 'shared') return ownerLabel(owner);
  const percent = Math.round(payment.yourSharePercent ?? defaultMePercent());
  return `${ownerLabel('shared')} · ${t('money.yourSharePart', { name: householdNames().me, percent: formatNumber(percent) })}`;
}
