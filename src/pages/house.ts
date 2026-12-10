import { formatDate } from '../format.js';
import * as calc from '../domain/calc.js';
import { t, type TKey } from '../i18n/index.js';
import { data } from '../storage/snapshot.js';
import { esc, rich } from '../ui/escape.js';
import { list, section } from '../ui/components.js';
import { addButton, openAttrs } from '../ui/sheet.js';

// Known house facts get a translated label; other keys are shown as they are.
const FACT_KEYS: Record<string, TKey> = {
  builtYear: 'house.builtYear',
};

export function renderHouse(): string {
  const d = data();

  const thisYear = Number(calc.todayIso().slice(0, 4));
  const equipmentRows = d.equipment
    .map((item) => {
      // With an installed year and a lifespan, the year to replace it is installed + lifespan.
      const replaceYear =
        item.installedYear !== undefined && item.lifespanYears !== undefined ? item.installedYear + item.lifespanYears : undefined;
      const overdue = replaceYear !== undefined && replaceYear < thisYear;
      const asideText =
        replaceYear !== undefined
          ? t(overdue ? 'house.replaceOverdue' : 'house.replaceBy', { year: replaceYear })
          : item.warrantyUntil
            ? t('house.warrantyUntil', { date: formatDate(item.warrantyUntil) })
            : item.category;
      const sub = [item.brand, item.model, item.installedYear === undefined ? '' : t('house.installedIn', { year: item.installedYear })]
        .filter((part) => part !== '')
        .join(' · ');
      return `<li class="row"${openAttrs('equipment', item.id)}><div class="row-main"><div class="row-title">${esc(item.name)}</div>${sub ? `<div class="row-sub">${esc(sub)}</div>` : ''}</div><div class="row-aside${overdue ? ' tone-bad-strong' : ''}">${esc(asideText)}</div></li>`;
    })
    .join('');

  // Title and description only. The description can use **bold**, so it's rendered here rather than by row().
  const factRows = d.houseFacts
    .map((fact) => {
      const known = FACT_KEYS[fact.title];
      const sub = fact.description ? `<div class="row-sub">${rich(fact.description)}</div>` : '';
      return `<li class="row"${openAttrs('houseFacts', fact.id)}><div class="row-main"><div class="row-title">${esc(known ? t(known) : fact.title)}</div>${sub}</div></li>`;
    })
    .join('');

  return [
    section(t('house.equipment'), list(equipmentRows), addButton('equipment', 'house.addEquipment')),
    section(t('house.facts'), list(factRows), addButton('houseFacts', 'house.addFact')),
  ].join('');
}
