import { formatDate } from '../format.js';
import { t, type TKey } from '../i18n/index.js';
import { data } from '../storage/snapshot.js';
import { esc, rich } from '../ui/escape.js';
import { list, row, section } from '../ui/components.js';
import { addButton, openAttrs } from '../ui/sheet.js';

// Known house facts get a translated label; other keys are shown as they are.
const FACT_KEYS: Record<string, TKey> = {
  builtYear: 'house.builtYear',
};

export function renderHouse(): string {
  const d = data();

  const equipmentRows = d.equipment
    .map((item) =>
      row({
        title: item.name,
        sub: [item.brand, item.model].filter((part) => part !== '').join(' '),
        aside: item.warrantyUntil ? t('house.warrantyUntil', { date: formatDate(item.warrantyUntil) }) : item.category,
        attrs: openAttrs('equipment', item.id),
      }),
    )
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
