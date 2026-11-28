import { dueText, formatKr, formatMonthKey, formatNumber } from '../format.js';
import { t } from '../i18n/index.js';
import * as calc from '../domain/calc.js';
import type { Snapshot } from '../storage/snapshot.js';
import { data } from '../storage/snapshot.js';
import { esc } from '../ui/escape.js';
import { list, progressBar, row, taskCheck, type Tone } from '../ui/components.js';
import { planInputs } from './plan.js';

interface Tile {
  href: string;
  label: string;
  value: string;
  caption: string;
  tone?: Tone;
  /** 0–100. Shows a bar under the value, e.g. for a savings goal. */
  progress?: number;
}

function tile({ href, label, value, caption, tone, progress }: Tile): string {
  const valueClass = tone ? `tile-value tone-${tone}` : 'tile-value';
  const bar = progress === undefined ? '' : progressBar(progress, tone ?? 'ok');
  return `<a class="card tile" href="${href}">
    <span class="tile-label">${esc(label)}</span>
    <span class="${valueClass}">${esc(value)}</span>
    ${bar}
    <span class="tile-caption">${esc(caption)}</span>
  </a>`;
}

/** Scheduled costs this month, and next month as the caption. */
function billsTile(d: Snapshot): Tile | null {
  if (d.payments.length === 0) return null;
  const [thisMonth, nextMonth] = calc.forecastMonths({
    freeBalanceOre: 0,
    netMonthlyOre: 0,
    potContributionsMonthlyOre: 0,
    payments: d.payments,
    todayIso: calc.todayIso(),
    months: 2,
  });
  return {
    href: '#/money',
    label: t('home.bills'),
    value: formatKr(thisMonth.scheduledOre),
    caption: t('home.billsNext', { month: formatMonthKey(nextMonth.month), amount: formatKr(nextMonth.scheduledOre) }),
    tone: thisMonth.heavy ? 'money' : undefined,
  };
}

/** Free balance after the safety margin, with the monthly free cash flow. */
function freeTile(d: Snapshot): Tile {
  const plan = planInputs(d);
  if (plan === null) {
    return { href: '#/money', label: t('home.free'), value: '–', caption: t('home.freeNoBalance') };
  }
  const free = plan.freeOre - plan.marginOre;
  const flow = `${plan.cashFlowOre >= 0 ? '+' : '−'}${formatKr(Math.abs(plan.cashFlowOre))}${t('money.perMonth')}`;
  return {
    href: '#/money',
    label: t('home.free'),
    value: formatKr(free),
    caption: t('home.freeFlow', { flow }),
    tone: free < 0 ? 'alert' : undefined,
  };
}

/** One tile per savings pot with a goal, e.g. Thailand 62 %. */
function goalTiles(d: Snapshot): Tile[] {
  return d.savings
    .filter((pot) => pot.ideaOre !== undefined && pot.ideaOre > 0)
    .map((pot) => {
      const goal = pot.ideaOre ?? 0;
      const percent = calc.shareOf(pot.balanceOre, goal);
      const left = goal - pot.balanceOre;
      return {
        href: '#/money',
        label: pot.ideaName ?? pot.name,
        value: `${formatNumber(Math.floor(percent))} %`,
        caption: left > 0 ? t('home.goalLeft', { amount: formatKr(left) }) : t('home.goalReached'),
        tone: 'ok' as Tone,
        progress: percent,
      };
    });
}

function projectTile(d: Snapshot): Tile | null {
  const plan = planInputs(d);
  if (plan === null) return null;
  const next = calc.nextAffordableProject(d.projects, plan.freeOre, plan.marginOre, plan.cashFlowOre);
  if (next === null) return null;
  const { status, months } = next.result;
  const value = status === 'now' ? t('home.projectNow') : months === null ? '–' : t('home.inMonths', { months });
  return {
    href: '#/projects',
    label: t('home.nextProject'),
    value,
    caption: next.project.name,
    tone: status === 'now' ? 'ok' : status === 'soon' ? 'money' : undefined,
  };
}

function upkeepTile(d: Snapshot): Tile | null {
  const task = calc.nextTask(d.maintenance);
  if (task === null) return null;
  const days = calc.daysUntil(task.nextDue);
  return {
    href: '#/upkeep',
    label: t('home.nextUpkeep'),
    value: dueText(days),
    caption: task.title,
    tone: days < 0 ? 'alert' : days <= 7 ? 'money' : undefined,
  };
}

/** Stocks, funds and pension passing the next whole million. */
function millionTile(d: Snapshot): Tile {
  const next = calc.nextMillion(d.savings);
  // No pot is marked as stocks or pension yet: say how to get the card going instead of hiding it.
  if (next === null) {
    return { href: '#/money', label: t('home.nextMillionEmpty'), value: '–', caption: t('home.millionSetup') };
  }
  const millions = formatNumber(next.targetOre / 100_000_000);
  // How far into the current million: 2.4 M saved shows 40 % towards 3 M.
  const progress = calc.shareOf(next.currentOre - (next.targetOre - 100_000_000), 100_000_000);
  return {
    href: '#/money',
    label: t('home.nextMillion', { millions }),
    value: next.months === null ? '–' : t('home.inMonths', { months: next.months }),
    caption: t('home.millionNow', { amount: formatKr(next.currentOre) }),
    progress,
  };
}

export function renderHome(): string {
  const d = data();
  const today = calc.todayIso();

  const overdue = d.maintenance.filter((task) => calc.daysUntil(task.nextDue) < 0);
  const dueSoon = d.maintenance.filter((task) => {
    const days = calc.daysUntil(task.nextDue);
    return days >= 0 && days <= 7;
  });
  // Null when nothing was done in the last 30 days and nothing is overdue: there's nothing to score yet.
  const score = calc.upkeepScoreFrom(d.maintenanceLog, today, overdue.length);

  let status = t('home.onTrack');
  let tone: Tone = 'ok';
  if (dueSoon.length > 0) {
    status = t('home.dueSoon', { count: dueSoon.length });
    tone = 'money';
  }
  if (overdue.length > 0) {
    status = t('home.overdueCount', { count: overdue.length });
    tone = 'alert';
  }

  const priorities = [...d.maintenance].sort((a, b) => a.nextDue.localeCompare(b.nextDue)).slice(0, 5);

  const tiles = [
    billsTile(d),
    freeTile(d),
    ...goalTiles(d),
    projectTile(d),
    upkeepTile(d),
    millionTile(d),
  ].filter((item): item is Tile => item !== null);

  return `
    <section class="card hero">
      <p class="eyebrow">${esc(t('home.welcome'))}</p>
      <h2 class="hero-title">${esc(t('home.title'))}</h2>
      <div class="hero-meta">
        <span class="status tone-${tone}">${esc(status)}</span>
        <span>${score === null ? esc(t('home.noScore')) : esc(t('home.percent', { percent: formatNumber(score) }))}</span>
      </div>
      ${progressBar(score ?? 100, tone)}
    </section>

    <section class="tiles">${tiles.map(tile).join('')}</section>

    <section class="section">
      <div class="section-head">
        <h2 class="section-title">${esc(t('home.priorities'))}</h2>
        <a href="#/upkeep">${esc(t('home.seeAll'))}</a>
      </div>
      ${list(
        priorities
          .map((task) =>
            row({
              leading: taskCheck(task),
              title: task.title,
              sub: `${dueText(calc.daysUntil(task.nextDue))} · ${task.category}`,
            }),
          )
          .join(''),
      )}
    </section>`;
}
