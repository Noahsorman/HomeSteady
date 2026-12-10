import { formatDate } from '../format.js';
import * as calc from '../domain/calc.js';
import type { Equipment } from '../domain/types.js';
import { t, type TKey } from '../i18n/index.js';
import { data } from '../storage/snapshot.js';
import { esc, rich } from '../ui/escape.js';
import { groupTitle, list, previewList, section } from '../ui/components.js';
import { addButton, openAttrs } from '../ui/sheet.js';

// Known house facts get a translated label; other keys are shown as they are.
const FACT_KEYS: Record<string, TKey> = {
  builtYear: 'house.builtYear',
};

export function renderHouse(): string {
  const d = data();

  const thisYear = Number(calc.todayIso().slice(0, 4));
  const equipmentRow = (item: Equipment): string => {
      // With an installed year and a lifespan, the year to replace it is installed + lifespan.
      const replaceYear =
        item.installedYear !== undefined && item.lifespanYears !== undefined ? item.installedYear + item.lifespanYears : undefined;
      const overdue = replaceYear !== undefined && replaceYear < thisYear;
      const asideText =
        replaceYear !== undefined
          ? t(overdue ? 'house.replaceOverdue' : 'house.replaceBy', { year: replaceYear })
          : item.warrantyUntil
            ? t('house.warrantyUntil', { date: formatDate(item.warrantyUntil) })
            : '';
      const sub = [item.brand, item.model, item.installedYear === undefined ? '' : t('house.installedIn', { year: item.installedYear })]
        .filter((part) => part !== '')
        .join(' · ');
      return `<li class="row"${openAttrs('equipment', item.id)}><div class="row-main"><div class="row-title">${esc(item.name)}</div>${sub ? `<div class="row-sub">${esc(sub)}</div>` : ''}</div><div class="row-aside${overdue ? ' tone-bad-strong' : ''}">${esc(asideText)}</div></li>`;
  };

  // Grouped by category (alphabetical), with the items in each group by name. No category counts as Other.
  const byCategory = new Map<string, Equipment[]>();
  for (const item of d.equipment) {
    const key = item.category.trim() || t('category.other');
    byCategory.set(key, [...(byCategory.get(key) ?? []), item]);
  }
  const equipmentBody = [...byCategory.keys()]
    .sort((a, b) => a.localeCompare(b))
    .map((category, index) => {
      const items = (byCategory.get(category) ?? []).sort((a, b) => a.name.localeCompare(b.name));
      return groupTitle(category, '', index) + previewList(items.map(equipmentRow));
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
    section(t('house.equipment'), equipmentBody || list(''), addButton('equipment', 'house.addEquipment')),
    section(t('house.facts'), list(factRows), addButton('houseFacts', 'house.addFact')),
  ].join('');
}
