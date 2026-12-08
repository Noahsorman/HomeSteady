import { formatKr, formatNumber } from '../format.js';
import { t, type TKey } from '../i18n/index.js';
import * as calc from '../domain/calc.js';
import type { Affordability, AffordabilityStatus } from '../domain/calc.js';
import type { ItemKind, Project, ProjectGoal, ProjectStatus, ShoppingItem, ShoppingList } from '../domain/types.js';
import { data, type Snapshot } from '../storage/snapshot.js';
import { esc, rich } from '../ui/escape.js';
import { card, progressBar, type Tone } from '../ui/components.js';
import { addButton, openAttrs } from '../ui/sheet.js';

export type ProjectsSegment = 'projects' | 'lists';

const STATUS_KEYS: Record<ProjectStatus, TKey> = {
  planned: 'projects.status.planned',
  inProgress: 'projects.status.inProgress',
  done: 'projects.status.done',
};

function segmented(active: ProjectsSegment): string {
  const button = (value: ProjectsSegment, label: string): string =>
    `<button class="seg" type="button" data-action="projects-segment" data-value="${value}" aria-pressed="${active === value}">${esc(label)}</button>`;
  return `<div class="segmented" role="group">${button('projects', t('projects.segment.projects'))}${button('lists', t('projects.segment.lists'))}</div>`;
}

// Colour shows when the project's remaining budget can be paid from its pot.
const AFFORD_COLOR: Record<AffordabilityStatus, string> = {
  now: 'var(--ok)',
  soon: 'var(--money)',
  later: 'var(--alert)',
  none: 'var(--text-muted)',
};

function affordText(result: Affordability): string {
  switch (result.status) {
    case 'now':
      return t('projects.affordNow');
    case 'soon':
      return t('projects.affordIn', { months: result.months ?? 0 });
    case 'later':
      return t('projects.affordLater', { months: result.months ?? 0 });
    default:
      return t('projects.affordNone');
  }
}

/** A round tick that works with one tap, without opening a form. */
function tick(action: 'toggle-item' | 'toggle-goal', id: string, done: boolean, label: string): string {
  return `<button class="check-btn" type="button" data-action="${action}" data-value="${esc(id)}" aria-label="${esc(label)}" aria-pressed="${done}"><span class="check${done ? ' is-checked' : ''}" aria-hidden="true"></span></button>`;
}

const KIND_KEYS: Record<ItemKind, TKey> = { material: 'kind.material', service: 'kind.service' };

function itemRow(item: ShoppingItem): string {
  // Only http and https links are saved (see the item editor), so these are safe to open.
  const link = item.url
    ? `<a class="item-link" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(t('lists.link'))} ↗</a>`
    : '';
  const price =
    item.priceOre === undefined
      ? ''
      : `<span class="item-price muted small">${esc(formatKr(item.priceOre))}${item.kind ? ` · ${esc(t(KIND_KEYS[item.kind]))}` : ''}</span>`;
  return `<li class="item${item.bought ? ' is-bought' : ''}">
    ${tick('toggle-item', item.id, item.bought, t('lists.toggle', { name: item.name }))}
    <span class="item-name"${openAttrs('listItems', item.id)}>${esc(item.name)}</span>
    ${price}
    ${link}
  </li>`;
}

/** Totals of a list: what's still to buy and the whole list. Empty when no item has a price. */
function priceTotals(items: ShoppingItem[]): string {
  if (!items.some((item) => item.priceOre !== undefined)) return '';
  return `<span class="muted small">${esc(t('lists.toBuy', { amount: formatKr(calc.itemsToBuyOre(items)) }))} · ${esc(t('lists.total', { amount: formatKr(calc.itemsTotalOre(items)) }))}</span>`;
}

/** One buy list: its title, progress, items, and a button to add an item to it. */
function buyList(list: ShoppingList, items: ShoppingItem[]): string {
  const bought = items.filter((item) => item.bought).length;
  return `<div class="buy-list">
    <div class="split">
      <h4 class="buy-list-title"${openAttrs('lists', list.id)}>${esc(list.name)}</h4>
      <span class="muted small">${esc(t('lists.progress', { done: bought, total: items.length }))}</span>
      ${addButton('listItems', 'lists.addItem', { preset: ['listId', list.id], small: true })}
    </div>
    ${priceTotals(items) ? `<div>${priceTotals(items)}</div>` : ''}
    ${progressBar(calc.shareOf(bought, items.length), 'ok')}
    <ul class="items">${items.map(itemRow).join('')}</ul>
  </div>`;
}

/**
 * A description cut to a few lines. "Show more" is revealed after render, only when the text is cut
 * (see revealShowMore in app.ts).
 */
function description(text: string | undefined): string {
  if (!text) return '';
  return `<div class="desc-wrap">
    <p class="desc is-clamped">${rich(text)}</p>
    <button class="link-btn" type="button" data-action="toggle-desc" data-more="${esc(t('common.showMore'))}" data-less="${esc(t('common.showLess'))}" hidden>${esc(t('common.showMore'))}</button>
  </div>`;
}

/** Every item under the project's milestones. */
function projectItems(project: Project, d: Snapshot): ShoppingItem[] {
  const goalIds = new Set(d.projectGoals.filter((goal) => goal.projectId === project.id).map((goal) => goal.id));
  const listIds = new Set(d.lists.filter((list) => list.goalId !== undefined && goalIds.has(list.goalId)).map((list) => list.id));
  return d.listItems.filter((item) => listIds.has(item.listId));
}

/** A milestone with its items listed straight under it. The items' list is hidden plumbing. */
function goalBlock(goal: ProjectGoal, d: Snapshot): string {
  const listIds = new Set(d.lists.filter((list) => list.goalId === goal.id && !list.archived).map((list) => list.id));
  const items = d.listItems.filter((item) => listIds.has(item.listId));
  const bought = items.filter((item) => item.bought).length;
  return `<div class="goal">
    <div class="goal-head">
      ${tick('toggle-goal', goal.id, goal.done, t('projects.toggleGoal', { name: goal.name }))}
      <h4 class="goal-title${goal.done ? ' is-bought' : ''}"${openAttrs('projectGoals', goal.id)}>${esc(goal.name)}</h4>
      ${items.length > 0 ? `<span class="muted small">${esc(t('lists.progress', { done: bought, total: items.length }))}</span>` : ''}
      ${addButton('listItems', 'lists.addItem', { preset: ['goalId', goal.id], small: true })}
    </div>
    ${description(goal.description)}
    ${priceTotals(items) ? `<div>${priceTotals(items)}</div>` : ''}
    ${items.length > 0 ? progressBar(calc.shareOf(bought, items.length), 'ok') : ''}
    ${items.length > 0 ? `<ul class="items">${items.map(itemRow).join('')}</ul>` : ''}
  </div>`;
}

const SAFE_IMAGE = /^data:image\/[a-z+.-]+;base64,[A-Za-z0-9+/=]+$/;

// No image needed: the cover falls back to a gradient with the first letter. "⋯" opens the project form.
function cover(project: Project): string {
  const menu = `<button class="cover-menu" type="button"${openAttrs('projects', project.id)} aria-label="${esc(t('projects.edit', { name: project.name }))}" title="${esc(t('projects.edit', { name: project.name }))}">⋯</button>`;
  // Checked strictly: the image goes into a style, and a backup file could hold anything.
  const image = project.image && SAFE_IMAGE.test(project.image) ? project.image : '';
  const style = image ? ` style="background-image:url('${image}')"` : '';
  const letter = image ? '' : `<span aria-hidden="true">${esc(project.name.charAt(0))}</span>`;
  return `<div class="cover${image ? ' has-image' : ''}"${style}>${letter}${menu}</div>`;
}

/**
 * Which pot pays for the project, and when its remaining budget is covered. Each project counts on the
 * whole pot. Without a pot: a chip that opens the project form to pick one.
 */
function potLine(project: Project, d: Snapshot): string {
  const remaining = project.budgetOre - project.spentOre;
  if (project.status === 'done' || remaining <= 0) return '';
  const pot = d.savings.find((item) => item.id === project.potId);
  if (pot === undefined) {
    return `<div><button class="chip chip-btn" type="button"${openAttrs('projects', project.id)}>${esc(t('projects.choosePot'))}</button></div>`;
  }
  const result = calc.projectAffordability(project, d.savings);
  const afford = result === null ? '' : `<span class="chip" style="color:${AFFORD_COLOR[result.status]}">${esc(affordText(result))}</span>`;
  return `<div class="chip-row">
    ${afford}
    <span class="chip">${esc(t('projects.fromPot', { name: pot.name, amount: formatKr(pot.balanceOre) }))}</span>
  </div>`;
}

/**
 * The planned budget next to the cost, the total of the priced items under the project. Shown once any
 * item has a price. The difference says whether the cost is over or under the plan.
 */
function costLines(project: Project, d: Snapshot): string {
  const items = projectItems(project, d);
  if (!items.some((item) => item.priceOre !== undefined)) return '';
  const costOre = calc.itemsTotalOre(items);
  const gap = project.budgetOre - costOre;
  return `<div class="split small">
      <span>${esc(t('projects.plannedBudget'))} ${esc(formatKr(project.budgetOre))}</span>
      <span>${esc(t('projects.cost'))} ${esc(formatKr(costOre))}</span>
    </div>
    <div class="small ${gap < 0 ? 'tone-alert' : 'muted'}">${esc(t(gap < 0 ? 'projects.overPlan' : 'projects.underPlan', { amount: formatKr(Math.abs(gap)) }))}</div>`;
}

function projectCard(project: Project, d: Snapshot): string {
  const percent = calc.shareOf(project.spentOre, project.budgetOre);
  const tone: Tone = project.spentOre > project.budgetOre ? 'alert' : project.status === 'done' ? 'ok' : 'money';

  const goals = d.projectGoals.filter((goal) => goal.projectId === project.id);
  return `<div class="card">
    <div class="project">
      ${cover(project)}
      <div class="split">
        <h3 class="card-title"${openAttrs('projects', project.id)}>${esc(project.name)}</h3>
        <span class="chip-row">
          ${project.roiPercent === undefined ? '' : `<span class="chip">${esc(t('projects.roi', { percent: formatNumber(project.roiPercent, 1) }))}</span>`}
          <span class="chip">${esc(t(STATUS_KEYS[project.status]))}</span>
        </span>
      </div>
      ${description(project.description)}
      ${potLine(project, d)}
      ${progressBar(percent, tone)}
      <div class="split muted small">
        <span>${esc(t('projects.spent'))} ${esc(formatKr(project.spentOre))}</span>
        <span>${esc(t('projects.left'))} ${esc(formatKr(project.budgetOre - project.spentOre))}</span>
      </div>
      ${costLines(project, d)}
      <div class="sub-head">
        <h4 class="sub-title">${esc(t('projects.goals'))}</h4>
        ${addButton('projectGoals', 'projects.addGoal', { preset: ['projectId', project.id], small: true })}
      </div>
      ${goals.length > 0 ? goals.map((goal) => goalBlock(goal, d)).join('') : `<p class="muted small">${esc(t('projects.noGoals'))}</p>`}
    </div>
  </div>`;
}

/** A standalone list, such as groceries or Christmas gifts. */
function standaloneList(list: ShoppingList, items: ShoppingItem[]): string {
  return card(`<div class="project">${buyList(list, items)}</div>`);
}

/** Projects by priority, 1 first. Projects without a priority come last. Ties keep name order. */
function byPriority(projects: Project[]): Project[] {
  const rank = (project: Project): number => project.priority ?? Number.MAX_SAFE_INTEGER;
  return [...projects].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}

export function renderProjects(segment: ProjectsSegment): string {
  const d = data();
  const body =
    segment === 'projects'
      ? byPriority(d.projects).map((project) => projectCard(project, d)).join('')
      : d.lists
          // Buy lists for a part goal live under their project, not here.
          .filter((list) => !list.archived && list.goalId === undefined)
          .map((list) => standaloneList(list, d.listItems.filter((item) => item.listId === list.id)))
          .join('');
  const add = segment === 'projects' ? addButton('projects', 'projects.add') : addButton('lists', 'lists.add');
  return `<div class="page-toolbar">${segmented(segment)}${add}</div><div class="stack">${body}</div>`;
}
