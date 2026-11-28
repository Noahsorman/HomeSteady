import { getLang, t, type Lang, type TKey } from '../i18n/index.js';
import { esc } from '../ui/escape.js';
import { card, list, row, section } from '../ui/components.js';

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
        row({ title: t('more.household'), aside: t('more.comingSoon') }),
        row({ title: t('more.notifications'), aside: t('more.comingSoon') }),
      ].join(''),
    ),
  ].join('');
}
