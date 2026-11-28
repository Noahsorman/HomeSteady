import * as calc from '../domain/calc.js';
import type { MaintenanceTask } from '../domain/types.js';
import { formatDate } from '../format.js';
import { t } from '../i18n/index.js';
import { esc } from './escape.js';

export type Tone = 'ok' | 'money' | 'alert';

export function progressBar(percent: number, tone: Tone = 'ok'): string {
  const width = Math.min(100, Math.max(0, percent));
  return `<div class="progress tone-${tone}" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(width)}"><span style="width:${width.toFixed(1)}%"></span></div>`;
}

export function card(inner: string, classes = ''): string {
  return `<div class="card ${classes}">${inner}</div>`;
}

/** A titled block. `action` is trusted HTML, e.g. addButton() from sheet.ts, shown at the right of the title. */
export function section(title: string, body: string, action = ''): string {
  const head = action
    ? `<div class="section-head"><h2 class="section-title">${esc(title)}</h2>${action}</div>`
    : `<h2 class="section-title">${esc(title)}</h2>`;
  return `<section class="section">${head}${body}</section>`;
}

/** A list of rows. `leading` is trusted HTML (e.g. checkCircle()); other text is escaped. */
export function list(items: string): string {
  return card(`<ul class="list">${items}</ul>`, 'flush');
}

export interface RowOptions {
  title: string;
  sub?: string;
  aside?: string;
  leading?: string;
  /** Trusted attributes, e.g. openAttrs() from sheet.ts, to make the row tappable. */
  attrs?: string;
}

export function row({ title, sub, aside, leading = '', attrs = '' }: RowOptions): string {
  return `<li class="row"${attrs}>${leading}<div class="row-main"><div class="row-title">${esc(title)}</div>${sub ? `<div class="row-sub">${esc(sub)}</div>` : ''}</div>${aside ? `<div class="row-aside">${esc(aside)}</div>` : ''}</li>`;
}

export function checkCircle(): string {
  return '<span class="check" aria-hidden="true"></span>';
}

/** The tick for a maintenance task, greyed out while the task is too far ahead to be done. */
export function taskCheck(task: MaintenanceTask): string {
  const today = calc.todayIso();
  if (task.recurrence === 'once' || calc.canCompleteTask(task, today)) {
    return checkButton(task.id, t('upkeep.complete'));
  }
  const from = formatDate(calc.completableFrom(task.nextDue, task.recurrence));
  return checkButton(task.id, t('upkeep.complete'), t('upkeep.notYet', { date: from }));
}

/** A tappable check that marks a maintenance task as done. */
export function checkButton(taskId: string, label: string, notYet?: string): string {
  if (notYet) {
    // Too far ahead to tick: shown, but greyed out, with the reason as the tooltip.
    return `<button class="check-btn" type="button" disabled aria-label="${esc(notYet)}" title="${esc(notYet)}"><span class="check" aria-hidden="true"></span></button>`;
  }
  return `<button class="check-btn" type="button" data-action="complete-task" data-value="${esc(taskId)}" aria-label="${esc(label)}"><span class="check" aria-hidden="true"></span></button>`;
}
