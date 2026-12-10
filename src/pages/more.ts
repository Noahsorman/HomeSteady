import { formatDate, formatKr, formatMonthKey } from '../format.js';
import { getLang, t, type Lang, type TKey } from '../i18n/index.js';
import { data } from '../storage/snapshot.js';
import { esc } from '../ui/escape.js';
import { card, list, row, section } from '../ui/components.js';
import { openNewAttrs } from '../ui/sheet.js';
import { householdNames } from '../format.js';

// Message shown after an export or import, set by app.ts
let status: { key: TKey; vars: Record<string, string | number> } | undefined;

export function setMoreStatus(key: TKey, vars: Record<string, string | number> = {}): void {
  status = { key, vars };
}

export function renderMore(): string {
  const current = getLang();
  const languageButton = (lang: Lang, label: string): string =>
    `<button class="seg" type="button" data-action="set-lang" data-value="${lang}" aria-pressed="${current === lang}">${esc(label)}</button>`;

  const statusHtml = status ? `<p class="status-msg" role="status">${esc(t(status.key, status.vars))}</p>` : '';

  return [
    section(
      t('more.language'),
      card(`<div class="segmented">${languageButton('en', t('more.english'))}${languageButton('sv', t('more.swedish'))}</div>`),
    ),
    section(
      t('more.data'),
      card(`
        <p class="muted small">${esc(t('more.dataHint'))}</p>
        <div class="split">
          <button class="btn" type="button" data-action="export-backup">${esc(t('more.exportButton'))}</button>
          <label class="btn">
            ${esc(t('more.importButton'))}
            <input class="visually-hidden" type="file" accept="application/json,.json" data-action="import-backup" />
          </label>
        </div>
        ${statusHtml}`),
    ),
    section(t('more.theme'), list(row({ title: t('more.themeDark') }))),
    list(
      [
        row({
          title: t('more.household'),
          sub: `${householdNames().me} · ${householdNames().partner}`,
          attrs: openNewAttrs('household'),
        }),
        row({ title: t('more.notifications'), aside: t('more.comingSoon') }),
      ].join(''),
    ),
    section(t('more.updates'), updatesLog()),
  ].join('');
}

/** How many months of the monthly update log to show. Older ones stay stored and in backups. */
const LOG_MONTHS = 12;

/**
 * What the monthly update did, newest month first: the savings put in and the loans paid down.
 * Each row is one month, e.g. "December 2026" with "Travel +1 500 kr · Mortgage −5 000 kr".
 */
function updatesLog(): string {
  const updates = [...data().balanceUpdates].sort((a, b) => b.month.localeCompare(a.month)).slice(0, LOG_MONTHS);
  const hint = `<p class="muted small">${esc(t('more.updatesHint'))}</p>`;
  if (updates.length === 0) return card(`${hint}<p class="muted">${esc(t('more.updatesEmpty'))}</p>`);
  const rows = updates
    .map((update) => {
      const changes = update.changes
        .map((change) => `${change.name} ${change.changeOre > 0 ? '+' : '−'}${formatKr(Math.abs(change.changeOre))}`)
        .join(' · ');
      return row({
        title: formatMonthKey(update.month),
        sub: changes,
        aside: update.doneAt.slice(0, 7) === update.month ? '' : t('more.updatesLate', { date: formatDate(update.doneAt) }),
      });
    })
    .join('');
  return `${hint}${list(rows)}`;
}
