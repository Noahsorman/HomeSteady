import { formatKr, formatMonthKey, formatNumber, formatRatio, householdNames, ownerLabel, payerLabel } from '../format.js';
import { t, type TKey } from '../i18n/index.js';
import * as calc from '../domain/calc.js';
import type { Frequency, Loan, PaymentCategory } from '../domain/types.js';
import type { Snapshot } from '../storage/snapshot.js';
import { data } from '../storage/snapshot.js';
import { esc } from '../ui/escape.js';
import { card, list, progressBar, row, section } from '../ui/components.js';
import { addButton, openAttrs, openNewAttrs } from '../ui/sheet.js';

const CATEGORY_KEYS: Record<PaymentCategory, TKey> = {
  bill: 'category.bill',
  subscription: 'category.subscription',
  food: 'category.food',
  other: 'category.other',
};

const FREQUENCY_KEYS: Record<Frequency, TKey> = {
  monthly: 'freq.monthly',
  quarterly: 'freq.quarterly',
  yearly: 'freq.yearly',
};

/**
 * How a month figure compares with a typical month. Within 5 % is left plain. Beyond that it's coloured,
 * and bold beyond 20 %. Income and result: above normal is green, below is yellow (a negative result is red).
 * Costs: above normal is red, below is yellow.
 */
function figureTone(value: number, normal: number, kind: 'income' | 'costs' | 'result'): string {
  if (normal === 0) return '';
  const diff = (value - normal) / Math.abs(normal);
  if (Math.abs(diff) <= 0.05) return '';
  const strong = Math.abs(diff) > 0.2 ? '-strong' : '';
  if (kind === 'costs') return diff > 0 ? `tone-bad${strong}` : `tone-warn${strong}`;
  if (kind === 'result' && value < 0) return `tone-bad${strong}`;
  return diff > 0 ? `tone-good${strong}` : `tone-warn${strong}`;
}

/**
 * The month at a glance. Costs are what's due this month, so a quarterly or yearly item shows up in its month.
 * Each figure is coloured against a typical month: the median of the costs due over the next twelve months.
 */
function monthCard(d: Snapshot): string {
  const dueOre = calc.dueCostsNext12Ore(d.payments, calc.todayIso());
  const incomeOre = calc.netMonthlyIncomeOre(d.income);
  const costsOre = dueOre[0] ?? 0;
  const typicalCostsOre = calc.median(dueOre);
  const resultOre = incomeOre - costsOre;
  const typicalResultOre = incomeOre - typicalCostsOre;
  const savingsOre = calc.monthlySavingsOre(d.savings);
  const afterSavingsOre = resultOre - savingsOre;
  const typicalAfterSavingsOre = typicalResultOre - savingsOre;
  const stat = (label: string, ore: number, tone: string): string =>
    `<div><div class="stat-label">${esc(label)}</div><div class="stat-value ${tone}">${esc(formatKr(ore))}</div></div>`;
  return card(`
    <div class="grid-2">
      ${stat(t('money.netIncome'), incomeOre, figureTone(incomeOre, incomeOre, 'income'))}
      ${stat(t('money.costs'), costsOre, figureTone(costsOre, typicalCostsOre, 'costs'))}
      ${stat(t('money.result'), resultOre, figureTone(resultOre, typicalResultOre, 'result'))}
      ${stat(t('money.resultAfterSavings'), afterSavingsOre, figureTone(afterSavingsOre, typicalAfterSavingsOre, 'result'))}
    </div>
  `);
}

/**
 * Who pays what: the monthly average of the costs each of you pays, and for each cost your partner's share.
 * The split follows the setting in Settings: costs, income, or a mix.
 */
function splitSection(d: Snapshot): string {
  const settings = d.settings.find((item) => item.id === calc.SETTINGS_ID);
  const split = calc.costSplit(d.payments, d.income, settings?.incomeSplitPercent ?? 0);
  if (split.payments.length === 0) return card(`<p class="muted">${esc(t('money.whoPaysEmpty'))}</p>`);
  const names = householdNames();
  const shareOf = (ore: number): string => formatNumber(split.totalOre > 0 ? (ore / split.totalOre) * 100 : 0, 1);
  const totals = `
    <div class="split"><span>${esc(names.me)}</span><span>${esc(formatKr(split.meOre))} · ${esc(shareOf(split.meOre))} %</span></div>
    <div class="split"><span>${esc(names.partner)}</span><span>${esc(formatKr(split.partnerOre))} · ${esc(shareOf(split.partnerOre))} %</span></div>
    <p class="muted small">${esc(
      t('money.splitHint', {
        me: names.me,
        mePercent: formatNumber(split.defaultMePercent, 0),
        partner: names.partner,
        partnerPercent: formatNumber(100 - split.defaultMePercent, 0),
      }),
    )}</p>`;
  const perCost = [...split.payments]
    .sort((a, b) => b.meOre + b.partnerOre - (a.meOre + a.partnerOre))
    .map((item) =>
      row({
        title: item.payment.name,
        sub: t('money.partnerPays', { name: names.partner, percent: formatNumber(100 - item.mePercent, 0) }),
        aside: `${formatKr(item.partnerOre)}${t('money.perMonth')}`,
        attrs: openAttrs('payments', item.payment.id),
      }),
    )
    .join('');
  return card(totals) + list(perCost);
}

function overview(d: Snapshot): string {
  // Net worth is left out for now: the app covers the household budget only. Kept here to bring it back.
  // const netWorth = calc.netWorthOre(d.savings, d.assets, d.loans);
  // const savingsOre = d.savings.reduce((total, pot) => total + pot.balanceOre, 0);
  // const assetsOre = d.assets.reduce((total, asset) => total + asset.valueOre, 0);
  // const parts = t('money.netWorthParts', {
  //   savings: formatKr(savingsOre),
  //   assets: formatKr(assetsOre),
  //   loans: formatKr(calc.totalDebtOre(d.loans)),
  // });
  //   <div class="stat-label">${esc(t('money.netWorth'))}</div>
  //   <div class="stat-value">${esc(formatKr(netWorth))}</div>
  //   <div class="muted small">${esc(parts)}</div>
  return card(`
    <div class="stat-label">${esc(t('money.monthlyOutgoings'))}</div>
    <div class="stat-value">${esc(formatKr(calc.monthlyPaymentsOre(d.payments)))}${esc(t('money.perMonth'))}</div>`);
}

/**
 * The safety margin: what you want in it and what you have, both entered by hand and kept apart from
 * the savings pots. Tapping it opens the form. Red when there's less than the target.
 */
function marginRow(d: Snapshot): string {
  const settings = d.settings.find((item) => item.id === calc.SETTINGS_ID);
  const marginOre = settings?.safetyMarginOre;
  const short = calc.marginShortfallOre(marginOre, settings?.safetyHaveOre);
  const have = formatKr(settings?.safetyHaveOre ?? 0);
  const attrs = openNewAttrs('safetyMargin');
  if (marginOre === undefined || short === null) {
    return list(row({ title: t('money.safetyMargin'), sub: t('money.marginNotSet'), aside: '–', attrs }));
  }
  const status =
    short > 0
      ? `<div class="row-sub tone-alert">${esc(t('money.marginShort', { amount: formatKr(short), have }))}</div>`
      : `<div class="row-sub tone-ok">${esc(t('money.marginOk', { have }))}</div>`;
  return list(`<li class="row"${attrs}>
    <div class="row-main">
      <div class="row-title">${esc(t('money.safetyMargin'))}</div>
      ${status}
    </div>
    <div class="row-aside">${esc(formatKr(marginOre))}</div>
  </li>`);
}

function debtProgress(d: Snapshot): string {
  const debt = calc.totalDebtOre(d.loans);
  const paid = calc.totalLoanProgress(d.loans);
  return card(`
    <h3 class="card-title">${esc(t('money.debtProgress'))}</h3>
    ${progressBar(paid, 'money')}
    <div class="split muted small">
      <span>${esc(t('money.paidOff', { percent: formatNumber(paid) }))}</span>
      <span>${esc(t('money.remaining'))}: ${esc(formatKr(debt))}</span>
    </div>`);
}

function ratios(d: Snapshot): string {
  const debt = calc.totalDebtOre(d.loans);
  const annualIncome = calc.grossAnnualIncomeOre(d.income);
  const dti = calc.debtToIncome(debt, annualIncome);
  const pti = calc.paymentToIncome(calc.monthlyLoanPaymentsOre(d.payments), annualIncome / 12);

  return card(`
    <div class="grid-2">
      <div>
        <div class="stat-label">${esc(t('money.debtToIncome'))}</div>
        <div class="stat-value">${dti === null ? '–' : esc(formatRatio(dti))}</div>
      </div>
      <div>
        <div class="stat-label">${esc(t('money.paymentToIncome'))}</div>
        <div class="stat-value">${pti === null ? '–' : esc(`${formatNumber(pti * 100, 1)} %`)}</div>
        ${pti === null ? '' : progressBar(pti * 100, 'money')}
      </div>
    </div>
    <p class="muted small">${esc(t('money.ratioHint'))}</p>`);
}

// Assets only feed net worth, which is left out for now. Kept to bring it back.
function assetList(d: Snapshot): string {
  if (d.assets.length === 0) return card(`<p class="muted">${esc(t('money.noAssets'))}</p>`);
  return list(
    d.assets.map((asset) => row({ title: asset.name, aside: formatKr(asset.valueOre), attrs: openAttrs('assets', asset.id) })).join(''),
  );
}

/**
 * With a monthly amortization entered: the repayment, and how long it takes from the current balance.
 * Without one: the split of the linked monthly payment into interest and repayment.
 */
function amortizationLines(loan: Loan, currentOre: number, monthlyOre: number): string {
  if (loan.amortizationOre !== undefined && loan.amortizationOre > 0) {
    const monthsLeft = Math.ceil(currentOre / loan.amortizationOre);
    const interest = Math.round((currentOre * loan.rate) / 100 / 12);
    if (currentOre <= 0) return '';
    return `<div class="row-sub">${esc(t('money.amortRepays', { repaid: formatKr(loan.amortizationOre), months: monthsLeft }))}</div>
      <div class="row-sub">${esc(t('money.interestNow', { interest: formatKr(interest) }))}</div>`;
  }
  return monthlyOre > 0 ? amortizationText(calc.amortization(currentOre, loan.rate, monthlyOre)) : '';
}

/** Interest and repayment of the next payment, and how long the loan runs at this payment. */
function amortizationText(amort: calc.Amortization): string {
  if (amort.monthsLeft === null) {
    return `<div class="row-sub alert">${esc(t('money.amortNever'))}</div>`;
  }
  if (amort.monthsLeft === 0) return '';
  const years = Math.floor(amort.monthsLeft / 12);
  const months = amort.monthsLeft % 12;
  return `<div class="row-sub">${esc(t('money.amortSplit', { interest: formatKr(amort.interestOre), repaid: formatKr(amort.repaidOre) }))}</div>
    <div class="row-sub">${esc(t('money.amortLeft', { years, months, interest: formatKr(amort.interestLeftOre ?? 0) }))}</div>`;
}

function loanList(d: Snapshot): string {
  return list(
    d.loans
      .map((loan) => {
        const monthly = d.payments
          .filter((payment) => payment.loanId === loan.id)
          .reduce((total, payment) => total + calc.toMonthlyOre(payment.amountOre, payment.frequency), 0);
        const current = loan.balanceOre;
        const paid = calc.loanProgress(loan.originalOre, current);
        const amortLines = amortizationLines(loan, current, monthly);
        const payingLinks = d.payments
          .filter((payment) => payment.loanId === loan.id)
          .map(
            (payment) =>
              `<button class="btn small-btn" type="button" data-action="open-editor" data-entity="payments" data-id="${esc(payment.id)}">${esc(t('money.editPayment', { name: payment.name }))}</button>`,
          )
          .join('');
        return `<li class="row row-stack"${openAttrs('loans', loan.id)}>
          <div class="row-main">
            <div class="row-title">${esc(loan.name)}</div>
            <div class="row-sub">${esc(t('money.balance'))} ${esc(formatKr(current))} · ${esc(t('money.rate'))} ${esc(formatNumber(loan.rate, 1))} %</div>
            ${amortLines}
            ${progressBar(paid, 'money')}
            <div class="chips">${payingLinks}</div>
          </div>
          <div class="row-aside">${esc(`${formatKr(monthly)}${t('money.perMonth')}`)}</div>
        </li>`;
      })
      .join(''),
  );
}

// Bills, subscriptions and food. Loan payments are left out here; they're shown under their loan.
function monthlyCostsList(d: Snapshot): string {
  const costs = d.payments.filter((payment) => payment.loanId === undefined);
  const rows = costs.map((payment) => {
    const parts = [
      t(CATEGORY_KEYS[payment.category ?? 'other']),
      t(FREQUENCY_KEYS[payment.frequency]),
      payerLabel(payment),
      payment.dueDay !== undefined ? t('money.dueDay', { day: payment.dueDay }) : '',
      payment.estimated ? t('money.estimate') : '',
    ];
    return row({
      title: payment.name,
      attrs: openAttrs('payments', payment.id),
      sub: parts.filter((part) => part !== '').join(' · '),
      aside: formatKr(payment.amountOre),
    });
  });

  rows.push(
    row({ title: t('money.total'), aside: formatKr(calc.monthlyPaymentsOre(costs)) + t('money.perMonth') }),
  );
  return list(rows.join(''));
}

function incomeList(d: Snapshot): string {
  return list(
    d.income
      .map((item) =>
        row({
          title: `${ownerLabel(item.owner)} · ${item.name}`,
          attrs: openAttrs('income', item.id),
          sub: `${t('money.gross')} ${formatKr(item.grossOre)} · ${t('money.net')} ${formatKr(item.netOre)}`,
          aside: t(FREQUENCY_KEYS[item.frequency]),
        }),
      )
      .join(''),
  );
}

// Savings pots: no deadlines. An optional "idea" shows when the pot can pay for it.
// Only bank pots: stocks and pension are left out for now, as the app covers the household budget.
function potsList(d: Snapshot): string {
  return list(
    d.savings
      .filter(calc.isBankPot)
      .map((pot) => {
        const owner = pot.owner === undefined ? '' : ` · ${ownerLabel(pot.owner)}`;
        const monthly = (pot.monthlyOre ? ` · ${formatKr(pot.monthlyOre)}${t('money.perMonth')}` : '') + owner;
        let idea = '';
        if (pot.ideaName !== undefined && pot.ideaOre !== undefined) {
          const reached = pot.balanceOre >= pot.ideaOre;
          idea = `<div class="row-sub">${esc(t('money.idea', { name: pot.ideaName, amount: formatKr(pot.ideaOre) }))}</div>
            ${progressBar(calc.shareOf(pot.balanceOre, pot.ideaOre), 'ok')}
            ${reached ? `<div class="row-sub">${esc(t('money.ideaReached', { name: pot.ideaName }))}</div>` : ''}`;
        }
        return `<li class="row row-stack"${openAttrs('savings', pot.id)}>
          <div class="row-main">
            <div class="row-title">${esc(pot.name)}</div>
            <div class="row-sub">${esc(t('money.balance'))} ${esc(formatKr(pot.balanceOre))}${esc(monthly)}</div>
            ${idea}
          </div>
        </li>`;
      })
      .join(''),
  );
}

// Heavy months over the forecast horizon, and what to set aside for yearly costs.
function forecastList(d: Snapshot): string {
  const months = calc.forecastMonths({ payments: d.payments, todayIso: calc.todayIso() });
  const notable = months.filter((month) => month.heavy);

  const rows = [
    row({
      title: t('money.setAside'),
      sub: t('money.setAsideHint'),
      aside: `${formatKr(calc.yearlySpreadOre(d.payments))}${t('money.perMonth')}`,
    }),
    ...notable.map((month) =>
      row({
        title: `${formatMonthKey(month.month)} · ${t('money.heavyMonth')}`,
        sub: month.dueNames.join(', '),
        aside: formatKr(month.scheduledOre),
      }),
    ),
  ];
  if (notable.length === 0) {
    rows.push(row({ title: t('money.noHeavy') }));
  }
  return list(rows.join(''));
}

export function renderMoney(): string {
  const d = data();
  return [
    monthCard(d),
    section(t('money.whoPays'), splitSection(d)),
    overview(d),
    section(t('money.safetyMargin'), marginRow(d)),
    debtProgress(d),
    ratios(d),
    section(t('money.forecast'), forecastList(d)),
    // Left out with net worth for now:
    // section(t('money.assets'), assetList(d), addButton('assets', 'money.addAsset')),
    section(t('money.loans'), loanList(d), addButton('loans', 'money.addLoan')),
    section(t('money.monthlyCosts'), monthlyCostsList(d), addButton('payments', 'money.addPayment')),
    section(t('money.income'), incomeList(d), addButton('income', 'money.addIncome')),
    section(t('money.savings'), potsList(d), addButton('savings', 'money.addPot')),
  ].join('');
}
