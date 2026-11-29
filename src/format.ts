import type { Owner, Payment } from './domain/types.js';
import { getLang, t, type TKey } from './i18n/index.js';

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

export function ownerLabel(owner: Owner): string {
  return t(OWNER_KEYS[owner]);
}

/** Who pays a cost: "You", "Partner", or "Shared · you 60 %". Older costs with no owner count as shared 50/50. */
export function payerLabel(payment: Payment): string {
  const owner = payment.owner ?? 'shared';
  if (owner !== 'shared') return ownerLabel(owner);
  const percent = Math.round(payment.yourSharePercent ?? 50);
  return `${ownerLabel('shared')} · ${t('money.yourSharePart', { percent: formatNumber(percent) })}`;
}
