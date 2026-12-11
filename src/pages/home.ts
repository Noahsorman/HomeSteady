import { dueText, formatKr, formatMonthKey, formatNumber, payerLabel } from '../format.js';
import { t, type TKey } from '../i18n/index.js';
import * as calc from '../domain/calc.js';
import type { PaymentCategory } from '../domain/types.js';
import type { Snapshot } from '../storage/snapshot.js';
import { data } from '../storage/snapshot.js';
import { esc } from '../ui/escape.js';
import { list, progressBar, row, taskCheck, type Tone } from '../ui/components.js';

const CATEGORY_KEYS: Record<PaymentCategory, TKey> = {
  bill: 'category.bill',
  subscription: 'category.subscription',
  food: 'category.food',
  other: 'category.other',
};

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

/** Scheduled costs this month and next month, side by side. Tapping it opens the list of costs. */
function billsTile(d: Snapshot): string {
  if (calc.costsWithLoans(d.payments, d.loans).length === 0) return '';
  const [thisMonth, nextMonth] = calc.forecastMonths({ payments: calc.costsWithLoans(d.payments, d.loans), todayIso: calc.todayIso(), months: 2 });
  return `<button class="card tile tile-bills" type="button" data-action="open-bills">
    <span class="tile-label">${esc(t('home.bills'))}</span>
    <span class="bills-pair">
      <span class="bills-cell">
        <span class="tile-caption">${esc(t('home.thisMonth'))}</span>
        <span class="tile-value${thisMonth.heavy ? ' tone-money' : ''}">${esc(formatKr(thisMonth.scheduledOre))}</span>
      </span>
      <span class="bills-cell">
        <span class="tile-caption">${esc(formatMonthKey(nextMonth.month))}</span>
        <span class="tile-value">${esc(formatKr(nextMonth.scheduledOre))}</span>
      </span>
    </span>
  </button>`;
}

/** The costs due in this month (offset 0) or next month (offset 1), with the part that's yours. */
export function billsDialog(d: Snapshot, offset: 0 | 1): string {
  const todayIdx = calc.monthIndex(calc.todayIso());
  const monthIdx = todayIdx + offset;
  const due = calc.paymentsDueInMonth(calc.costsWithLoans(d.payments, d.loans), monthIdx, todayIdx);
  const total = due.reduce((sum, payment) => sum + payment.amountOre, 0);
  const settings = d.settings.find((item) => item.id === calc.SETTINGS_ID);
  const defaultMePercent = calc.costSplit(calc.costsWithLoans(d.payments, d.loans), d.income, settings?.incomeSplitPercent ?? 0).defaultMePercent;
  const yours = due.reduce((sum, payment) => sum + calc.yourPartOre(payment, defaultMePercent), 0);
  const month = formatMonthKey(calc.monthKey(monthIdx));

  const toggle = ([0, 1] as const)
    .map(
      (value) =>
        `<button class="seg" type="button" data-action="bills-month" data-value="${value}" aria-pressed="${value === offset}">${esc(t(value === 0 ? 'home.thisMonth' : 'home.nextMonth'))}</button>`,
    )
    .join('');
  const rows = due
    .map((payment) =>
      row({
        title: payment.name,
        sub: [t(CATEGORY_KEYS[payment.category ?? 'other']), payerLabel(payment)].join(' · '),
        aside: formatKr(payment.amountOre),
      }),
    )
    .join('');
  const footer = row({ title: t('home.billsTotal'), sub: t('home.billsYours', { amount: formatKr(yours) }), aside: formatKr(total) });
  const title = t('home.billsTitle', { month });

  return `
    <div class="sheet-backdrop" data-action="close-dialog"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="split">
        <h2 class="card-title">${esc(title)}</h2>
        <button class="icon-btn" type="button" data-action="close-dialog" aria-label="${esc(t('editor.close'))}">×</button>
      </div>
      <div class="segmented" role="group">${toggle}</div>
      ${due.length === 0 ? `<p class="muted">${esc(t('home.billsEmpty'))}</p>` : list(rows + footer)}
    </div>`;
}

/**
 * One tile per savings pot, with its balance. A pot with a goal (e.g. Thailand) shows how far it has come;
 * one without shows what goes in each month.
 */
function savingsTiles(d: Snapshot): Tile[] {
  // Bank pots only: stocks and pension are left out for now.
  return d.savings.filter(calc.isBankPot).map((pot) => {
    const goal = pot.ideaOre ?? 0;
    if (goal > 0) {
      const percent = calc.shareOf(pot.balanceOre, goal);
      const left = goal - pot.balanceOre;
      return {
        href: '#/money',
        label: pot.ideaName ? `${pot.name} · ${pot.ideaName}` : pot.name,
        value: formatKr(pot.balanceOre),
        caption:
          left > 0
            ? t('home.goalProgress', { percent: formatNumber(Math.floor(percent)), amount: formatKr(left) })
            : t('home.goalReached'),
        tone: 'ok' as Tone,
        progress: percent,
      };
    }
    return {
      href: '#/money',
      label: pot.name,
      value: formatKr(pot.balanceOre),
      caption: pot.monthlyOre ? t('home.potMonthly', { amount: formatKr(pot.monthlyOre) }) : t('home.potNoMonthly'),
      tone: pot.balanceOre < 0 ? ('alert' as Tone) : undefined,
    };
  });
}

/** Only shown when there's less in the safety margin than you want; nothing to say while it's covered. */
function marginTile(d: Snapshot): Tile | null {
  const settings = d.settings.find((item) => item.id === calc.SETTINGS_ID);
  const marginOre = settings?.safetyMarginOre;
  const short = calc.marginShortfallOre(marginOre, settings?.safetyHaveOre);
  if (marginOre === undefined || short === null || short === 0) return null;
  return {
    href: '#/money',
    label: t('home.marginShort'),
    value: `−${formatKr(short)}`,
    caption: t('home.marginCaption', { have: formatKr(settings?.safetyHaveOre ?? 0), margin: formatKr(marginOre) }),
    tone: 'alert',
  };
}

function projectTile(d: Snapshot): Tile | null {
  const next = calc.nextAffordableProject(d.projects, d.savings);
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

/**
 * Stocks, funds and pension passing the next whole million.
 * Not shown for now: stocks and pension are left out while the app covers the household budget.
 */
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
    marginTile(d),
    ...savingsTiles(d),
    projectTile(d),
    upkeepTile(d),
    // millionTile(d),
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

    <section class="tiles">${billsTile(d)}${tiles.map(tile).join('')}</section>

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
