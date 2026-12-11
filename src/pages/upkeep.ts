import { dueText, ownerLabel } from '../format.js';
import { getLang, t, type TKey } from '../i18n/index.js';
import { openSuggestions, suggestionText } from '../data/upkeepSuggestions.js';
import { esc } from '../ui/escape.js';
import * as calc from '../domain/calc.js';
import { RECURRENCE_LABELS } from '../domain/recurrence.js';
import type { MaintenanceTask } from '../domain/types.js';
import { data } from '../storage/snapshot.js';
import { list, row, section, taskCheck } from '../ui/components.js';
import { addButton, openAttrs } from '../ui/sheet.js';

/** The months a task applies in, e.g. "apr–okt", or "" when it runs all year. */
function seasonLabel(task: MaintenanceTask): string {
  if (task.fromMonth === undefined || task.toMonth === undefined) return '';
  const format = new Intl.DateTimeFormat(getLang() === 'sv' ? 'sv-SE' : 'en-GB', { month: 'short' });
  const name = (month: number): string => format.format(new Date(2026, month - 1, 1));
  return `${name(task.fromMonth)}–${name(task.toMonth)}`;
}

function taskRow(task: MaintenanceTask): string {
  const attrs = openAttrs('maintenance', task.id);
  const season = seasonLabel(task);
  const equipment = task.equipmentId ? data().equipment.find((item) => item.id === task.equipmentId)?.name : undefined;
  return row({
    leading: taskCheck(task),
    title: task.title,
    sub: [
      dueText(calc.daysUntil(task.nextDue)),
      equipment,
      task.category,
      t(RECURRENCE_LABELS[task.recurrence]),
      season,
      ownerLabel(task.assignee),
    ]
      .filter((part): part is string => part !== undefined && part !== '')
      .join(' · '),
    attrs,
  });
}

export function renderUpkeep(): string {
  const groups: { key: TKey; tasks: MaintenanceTask[] }[] = [
    { key: 'upkeep.group.overdue', tasks: [] },
    { key: 'upkeep.group.thisWeek', tasks: [] },
    { key: 'upkeep.group.thisMonth', tasks: [] },
    { key: 'upkeep.group.later', tasks: [] },
  ];

  const sorted = [...data().maintenance].sort((a, b) => a.nextDue.localeCompare(b.nextDue));
  for (const task of sorted) {
    const days = calc.daysUntil(task.nextDue);
    const index = days < 0 ? 0 : days <= 7 ? 1 : days <= 30 ? 2 : 3;
    groups[index].tasks.push(task);
  }

  const sections = groups
    .filter((group) => group.tasks.length > 0)
    .map((group) => section(t(group.key), list(group.tasks.map(taskRow).join(''))))
    .join('');

  return `<div class="page-actions">${addButton('maintenance', 'upkeep.add')}</div>${sections}${suggestions()}`;
}

/**
 * Recommended tasks not on the list yet, folded away at the bottom. Tapping one opens the task form
 * with title, category and interval filled in; the due date is left for the user to pick.
 */
function suggestions(): string {
  const open = openSuggestions(data().maintenance.map((task) => task.title));
  if (open.length === 0) return '';
  const lang = getLang();
  const rows = open
    .map((item) => {
      const { title, category } = suggestionText(item, lang);
      const preset = esc(JSON.stringify({ title, category, recurrence: item.recurrence }));
      return row({
        leading: `<span class="suggest-plus" aria-hidden="true">+</span>`,
        title,
        sub: `${category} · ${t(RECURRENCE_LABELS[item.recurrence])}`,
        attrs: ` data-action="open-editor" data-entity="maintenance" data-preset="${preset}" role="button" tabindex="0"`,
      });
    })
    .join('');
  return `<details class="section suggestions">
    <summary class="section-title">${esc(t('upkeep.suggestions', { count: open.length }))}</summary>
    <p class="muted small">${esc(t('upkeep.suggestionsHint'))}</p>
    ${list(rows)}
  </details>`;
}
