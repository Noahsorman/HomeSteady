import { isBankPot, monthOf, SETTINGS_ID, snapToSeason, todayIso, type Season } from '../domain/calc.js';
import { RECURRENCE_LABELS, TASK_RECURRENCES } from '../domain/recurrence.js';
import type {
  Asset,
  Equipment,
  Frequency,
  HouseFact,
  Income,
  MaintenanceTask,
  Loan,
  Owner,
  Payment,
  PaymentCategory,
  Project,
  ProjectGoal,
  ProjectStatus,
  Savings,
  SavingsKind,
  Settings,
  ShoppingItem,
  TaskRecurrence,
  ShoppingList,
} from '../domain/types.js';
import { getLang, type TKey } from '../i18n/index.js';
import { defaultProjectPotId } from '../storage/monthly.js';
import { deleteRecord, newId, saveRecord } from '../storage/repository.js';
import { data, type Snapshot } from '../storage/snapshot.js';
import { hasText, oreToText, parseDecimal, parseOre, type EntityEditor, type FieldDef, type Values } from '../ui/sheet.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const FREQUENCIES: Frequency[] = ['monthly', 'quarterly', 'yearly'];
const CATEGORIES: PaymentCategory[] = ['bill', 'subscription', 'food', 'other'];
const OWNERS: Owner[] = ['you', 'partner', 'shared'];
const LOAN_KINDS: Loan['kind'][] = ['mortgage', 'car', 'other'];

// Option labels are translation keys; the sheet translates them when it renders.
const FREQUENCY_LABELS: Record<Frequency, TKey> = {
  monthly: 'freq.monthly',
  quarterly: 'freq.quarterly',
  yearly: 'freq.yearly',
};
const CATEGORY_LABELS: Record<PaymentCategory, TKey> = {
  bill: 'category.bill',
  subscription: 'category.subscription',
  food: 'category.food',
  other: 'category.other',
};
const OWNER_LABELS: Record<Owner, TKey> = {
  you: 'common.you',
  partner: 'common.partner',
  shared: 'common.shared',
};
const LOAN_KIND_LABELS: Record<Loan['kind'], TKey> = {
  mortgage: 'kind.mortgage',
  car: 'kind.car',
  other: 'kind.other',
};

const FREQUENCY_OPTIONS = FREQUENCIES.map((value) => ({ value, label: FREQUENCY_LABELS[value] }));
const CATEGORY_OPTIONS = CATEGORIES.map((value) => ({ value, label: CATEGORY_LABELS[value] }));
const OWNER_OPTIONS = OWNERS.map((value) => ({ value, label: OWNER_LABELS[value] }));
const LOAN_KIND_OPTIONS = LOAN_KINDS.map((value) => ({ value, label: LOAN_KIND_LABELS[value] }));
const SAVINGS_KINDS: SavingsKind[] = ['pot', 'investment', 'pension'];
const SAVINGS_KIND_LABELS: Record<SavingsKind, TKey> = {
  pot: 'savingsKind.pot',
  investment: 'savingsKind.investment',
  pension: 'savingsKind.pension',
};
const SAVINGS_KIND_OPTIONS = SAVINGS_KINDS.map((value) => ({ value, label: SAVINGS_KIND_LABELS[value] }));
// Savings belong to one of you, never to both: a shared pot is split by the costs, not by its owner.
const PERSON_OPTIONS = [
  { value: 'you', label: 'common.you' as TKey },
  { value: 'partner', label: 'common.partner' as TKey },
];

const savings: EntityEditor = {
  titleNew: 'editor.potNew',
  titleEdit: 'editor.potEdit',
  fields: (): FieldDef[] => [
    { key: 'name', label: 'f.name', kind: 'text' },
    // Stocks and pension are left out for now (household budget only). Put back to bring them back.
    // { key: 'kind', label: 'f.kind', kind: 'select', options: SAVINGS_KIND_OPTIONS },
    { key: 'owner', label: 'f.owner', kind: 'select', options: PERSON_OPTIONS },
    { key: 'balance', label: 'f.balance', kind: 'money' },
    { key: 'monthly', label: 'f.monthly', kind: 'money' },
    // { key: 'returnPercent', label: 'f.returnPercent', kind: 'number' },
    { key: 'idea', label: 'f.idea', kind: 'text' },
    { key: 'ideaCost', label: 'f.ideaCost', kind: 'money' },
  ],
  initial: (d, id) => {
    const pot = d.savings.find((item) => item.id === id);
    return {
      name: pot?.name ?? '',
      kind: pot?.kind ?? 'pot',
      owner: pot?.owner ?? 'you',
      returnPercent: pot?.returnPercent === undefined ? '' : String(pot.returnPercent),
      balance: oreToText(pot?.balanceOre),
      monthly: oreToText(pot?.monthlyOre),
      idea: pot?.ideaName ?? '',
      ideaCost: oreToText(pot?.ideaOre),
    };
  },
  save: async (id, values) => {
    const name = (values.name ?? '').trim();
    if (name === '') return 'editor.errName';
    const balanceOre = parseOre(values.balance);
    if (balanceOre === null) return 'editor.errAmount';

    const monthlyOre = hasText(values.monthly) ? parseOre(values.monthly) : undefined;
    if (monthlyOre === null) return 'editor.errAmount';

    // An idea needs both a name and a cost, or neither.
    const ideaName = (values.idea ?? '').trim() || undefined;
    const ideaOre = hasText(values.ideaCost) ? parseOre(values.ideaCost) : undefined;
    if (ideaOre === null) return 'editor.errAmount';
    if ((ideaName === undefined) !== (ideaOre === undefined)) return 'editor.errIdea';

    const kind = SAVINGS_KINDS.includes(values.kind as SavingsKind) ? (values.kind as SavingsKind) : 'pot';
    const owner = values.owner === 'partner' ? 'partner' : 'you';
    // Return only matters for stocks and pension; it's ignored for a bank pot.
    const returnPercent = kind !== 'pot' && hasText(values.returnPercent) ? parseDecimal(values.returnPercent) : undefined;
    if (returnPercent === null || (returnPercent !== undefined && (returnPercent < -50 || returnPercent > 50))) {
      return 'editor.errReturn';
    }

    const record: Savings = {
      id: id ?? newId(),
      name,
      balanceOre,
      // What's typed in is the balance now: next month's savings are added on the 1st.
      updatedThrough: monthOf(todayIso()),
      owner,
      ...(kind !== 'pot' ? { kind } : {}),
      ...(returnPercent !== undefined ? { returnPercent } : {}),
      ...(monthlyOre !== undefined ? { monthlyOre } : {}),
      ...(ideaName !== undefined && ideaOre !== undefined ? { ideaName, ideaOre } : {}),
    };
    await saveRecord('savings', record);
    return null;
  },
  remove: (id) => deleteRecord('savings', id),
};

/** The safety margin: what you want in it and what you have. One record, opened without an id; leave the target empty for no margin. */
const safetyMargin: EntityEditor = {
  titleNew: 'editor.marginTitle',
  titleEdit: 'editor.marginTitle',
  fields: (): FieldDef[] => [
    { key: 'margin', label: 'f.margin', kind: 'money' },
    { key: 'have', label: 'f.marginHave', kind: 'money' },
  ],
  initial: (d) => {
    const settings = d.settings.find((item) => item.id === SETTINGS_ID);
    return { margin: oreToText(settings?.safetyMarginOre), have: oreToText(settings?.safetyHaveOre) };
  },
  save: async (_id, values) => {
    const marginOre = hasText(values.margin) ? parseOre(values.margin) : undefined;
    const haveOre = hasText(values.have) ? parseOre(values.have) : undefined;
    if (marginOre === null || haveOre === null) return 'editor.errAmount';
    const current = data().settings.find((item) => item.id === SETTINGS_ID);
    const { safetyMarginOre: _margin, safetyHaveOre: _have, ...rest } = current ?? { id: SETTINGS_ID };
    const record: Settings = {
      ...rest,
      id: SETTINGS_ID,
      ...(marginOre ? { safetyMarginOre: marginOre } : {}),
      ...(haveOre !== undefined ? { safetyHaveOre: haveOre } : {}),
    };
    await saveRecord('settings', record);
    return null;
  },
  remove: async () => {},
};

const household: EntityEditor = {
  titleNew: 'editor.householdTitle',
  titleEdit: 'editor.householdTitle',
  fields: (): FieldDef[] => [
    { key: 'person1', label: 'f.person1', kind: 'text' },
    { key: 'person2', label: 'f.person2', kind: 'text' },
    { key: 'me1', label: 'f.isPerson1', kind: 'check' },
    { key: 'split', label: 'f.incomeSplit', kind: 'number' },
  ],
  initial: (d) => {
    const settings = d.settings.find((item) => item.id === SETTINGS_ID);
    return {
      person1: settings?.person1Name ?? '',
      person2: settings?.person2Name ?? '',
      me1: (settings?.meIsPerson1 ?? true) ? 'on' : '',
      split: String(settings?.incomeSplitPercent ?? 0),
    };
  },
  save: async (_id, values) => {
    const split = parseDecimal(values.split ?? '0');
    if (split === null || split < 0 || split > 100) return 'editor.errShare';
    const person1 = (values.person1 ?? '').trim();
    const person2 = (values.person2 ?? '').trim();
    const current = data().settings.find((item) => item.id === SETTINGS_ID);
    const { person1Name: _p1, person2Name: _p2, meIsPerson1: _me, incomeSplitPercent: _split, ...rest } = current ?? {
      id: SETTINGS_ID,
    };
    const record: Settings = {
      ...rest,
      id: SETTINGS_ID,
      ...(person1 !== '' ? { person1Name: person1 } : {}),
      ...(person2 !== '' ? { person2Name: person2 } : {}),
      meIsPerson1: values.me1 === 'on',
      incomeSplitPercent: split,
    };
    await saveRecord('settings', record);
    return null;
  },
  remove: async () => {},
};

const payments: EntityEditor = {
  titleNew: 'editor.paymentNew',
  titleEdit: 'editor.paymentEdit',
  fields: (d): FieldDef[] => [
    { key: 'name', label: 'f.name', kind: 'text' },
    { key: 'provider', label: 'f.provider', kind: 'text' },
    { key: 'category', label: 'f.category', kind: 'select', options: CATEGORY_OPTIONS },
    { key: 'owner', label: 'f.owner', kind: 'select', options: OWNER_OPTIONS },
    { key: 'yourShare', label: 'f.yourShare', kind: 'number' },
    { key: 'amount', label: 'f.amount', kind: 'money' },
    { key: 'frequency', label: 'f.frequency', kind: 'select', options: FREQUENCY_OPTIONS },
    { key: 'dueDay', label: 'f.dueDay', kind: 'number' },
    { key: 'nextDueDate', label: 'f.nextDue', kind: 'date' },
    { key: 'estimated', label: 'f.estimated', kind: 'check' },
  ],
  initial: (d, id) => {
    const payment = d.payments.find((item) => item.id === id);
    return {
      name: payment?.name ?? '',
      provider: payment?.provider ?? '',
      category: payment?.category ?? 'bill',
      owner: payment?.owner ?? 'shared',
      // Empty means the share follows the split in Settings.
      yourShare: payment?.yourSharePercent === undefined ? '' : String(payment.yourSharePercent),
      amount: oreToText(payment?.amountOre),
      frequency: payment?.frequency ?? 'monthly',
      dueDay: payment?.dueDay === undefined ? '' : String(payment.dueDay),
      nextDueDate: payment?.nextDueDate ?? '',
      estimated: payment?.estimated ? 'on' : '',
    };
  },
  save: async (id, values) => {
    const name = (values.name ?? '').trim();
    if (name === '') return 'editor.errName';
    const provider = (values.provider ?? '').trim();
    const amountOre = parseOre(values.amount);
    if (amountOre === null) return 'editor.errAmount';

    const frequency = values.frequency as Frequency;
    if (!FREQUENCIES.includes(frequency)) return 'editor.errAmount';

    let dueDay: number | undefined;
    let nextDueDate: string | undefined;
    if (frequency === 'monthly') {
      if (hasText(values.dueDay)) {
        const day = parseDecimal(values.dueDay);
        if (day === null || !Number.isInteger(day) || day < 1 || day > 31) return 'editor.errDay';
        dueDay = day;
      }
    } else {
      // Quarterly and yearly items need the next date, so they can be placed in the forecast.
      if (!ISO_DATE.test(values.nextDueDate ?? '')) return 'editor.errNextDue';
      nextDueDate = values.nextDueDate;
    }

    // Shared costs need your share of them, as a percentage. Your own or the partner's are all yours or none.
    const owner = OWNERS.includes(values.owner as Owner) ? (values.owner as Owner) : 'shared';
    let yourSharePercent: number | undefined;
    if (owner === 'shared' && hasText(values.yourShare)) {
      yourSharePercent = parseDecimal(values.yourShare) ?? -1;
      if (yourSharePercent < 0 || yourSharePercent > 100) return 'editor.errShare';
    }

    const record: Payment = {
      id: id ?? newId(),
      name,
      ...(provider !== '' ? { provider } : {}),
      amountOre,
      frequency,
      category: CATEGORIES.includes(values.category as PaymentCategory) ? (values.category as PaymentCategory) : 'other',
      owner,
      ...(yourSharePercent !== undefined ? { yourSharePercent } : {}),
      ...(dueDay !== undefined ? { dueDay } : {}),
      ...(nextDueDate !== undefined ? { nextDueDate } : {}),
      ...(values.estimated === 'on' ? { estimated: true } : {}),
    };
    await saveRecord('payments', record);
    return null;
  },
  remove: (id) => deleteRecord('payments', id),
};

const income: EntityEditor = {
  titleNew: 'editor.incomeNew',
  titleEdit: 'editor.incomeEdit',
  fields: (): FieldDef[] => [
    { key: 'name', label: 'f.name', kind: 'text' },
    { key: 'owner', label: 'f.owner', kind: 'select', options: OWNER_OPTIONS },
    { key: 'gross', label: 'f.gross', kind: 'money' },
    { key: 'net', label: 'f.net', kind: 'money' },
    { key: 'frequency', label: 'f.frequency', kind: 'select', options: FREQUENCY_OPTIONS },
  ],
  initial: (d, id) => {
    const item = d.income.find((entry) => entry.id === id);
    return {
      name: item?.name ?? '',
      owner: item?.owner ?? 'you',
      gross: oreToText(item?.grossOre),
      net: oreToText(item?.netOre),
      frequency: item?.frequency ?? 'monthly',
    };
  },
  save: async (id, values) => {
    const name = (values.name ?? '').trim();
    if (name === '') return 'editor.errName';
    const grossOre = parseOre(values.gross);
    const netOre = parseOre(values.net);
    if (grossOre === null || netOre === null) return 'editor.errAmount';
    const frequency = values.frequency as Frequency;
    if (!FREQUENCIES.includes(frequency)) return 'editor.errAmount';

    const record: Income = {
      id: id ?? newId(),
      name,
      owner: OWNERS.includes(values.owner as Owner) ? (values.owner as Owner) : 'you',
      grossOre,
      netOre,
      frequency,
    };
    await saveRecord('income', record);
    return null;
  },
  remove: (id) => deleteRecord('income', id),
};

const loans: EntityEditor = {
  titleNew: 'editor.loanNew',
  titleEdit: 'editor.loanEdit',
  fields: (): FieldDef[] => [
    { key: 'name', label: 'f.name', kind: 'text' },
    { key: 'kind', label: 'f.kind', kind: 'select', options: LOAN_KIND_OPTIONS },
    { key: 'original', label: 'f.original', kind: 'money' },
    { key: 'balance', label: 'f.balanceNow', kind: 'money' },
    { key: 'amortization', label: 'f.amortization', kind: 'money' },
    { key: 'rate', label: 'f.rate', kind: 'number' },
  ],
  initial: (d, id) => {
    const loan = d.loans.find((item) => item.id === id);
    return {
      name: loan?.name ?? '',
      kind: loan?.kind ?? 'mortgage',
      original: oreToText(loan?.originalOre),
      balance: oreToText(loan?.balanceOre),
      amortization: oreToText(loan?.amortizationOre),
      rate: loan === undefined ? '' : String(loan.rate),
    };
  },
  save: async (id, values) => {
    const name = (values.name ?? '').trim();
    if (name === '') return 'editor.errName';
    const originalOre = parseOre(values.original);
    const balanceOre = parseOre(values.balance);
    if (originalOre === null || balanceOre === null) return 'editor.errAmount';
    // Monthly amortization is optional. Left empty, the balance stays as entered.
    let amortizationOre: number | undefined;
    if (hasText(values.amortization)) {
      amortizationOre = parseOre(values.amortization) ?? undefined;
      if (amortizationOre === undefined) return 'editor.errAmount';
    }
    const rate = parseDecimal(values.rate);
    if (rate === null || rate < 0) return 'editor.errRate';

    const record: Loan = {
      id: id ?? newId(),
      name,
      kind: LOAN_KINDS.includes(values.kind as Loan['kind']) ? (values.kind as Loan['kind']) : 'other',
      originalOre,
      balanceOre,
      // What's typed in is the balance now: next month's amortization comes off on the 1st.
      updatedThrough: monthOf(todayIso()),
      ...(amortizationOre !== undefined ? { amortizationOre } : {}),
      rate,
    };
    await saveRecord('loans', record);
    return null;
  },
  remove: async (id) => {
    await deleteRecord('loans', id);
  },
};

const PROJECT_STATUSES: ProjectStatus[] = ['planned', 'inProgress', 'done'];
const PROJECT_STATUS_LABELS: Record<ProjectStatus, TKey> = {
  planned: 'projects.status.planned',
  inProgress: 'projects.status.inProgress',
  done: 'projects.status.done',
};
const PROJECT_STATUS_OPTIONS = PROJECT_STATUSES.map((value) => ({ value, label: PROJECT_STATUS_LABELS[value] }));

const projects: EntityEditor = {
  titleNew: 'editor.projectNew',
  titleEdit: 'editor.projectEdit',
  fields: (d): FieldDef[] => [
    { key: 'name', label: 'f.name', kind: 'text' },
    { key: 'status', label: 'f.status', kind: 'select', options: PROJECT_STATUS_OPTIONS },
    {
      key: 'potId',
      label: 'f.pot',
      kind: 'select',
      // Only bank pots: stocks and pension don't pay for projects.
      options: [
        { value: '', label: 'f.noPot' },
        ...d.savings.filter(isBankPot).map((pot) => ({ value: pot.id, text: pot.name })),
      ],
    },
    { key: 'budget', label: 'f.budget', kind: 'money' },
    { key: 'spent', label: 'f.spentFromPot', kind: 'money' },
    { key: 'priority', label: 'f.priority', kind: 'number' },
    { key: 'roi', label: 'f.roi', kind: 'number' },
    { key: 'description', label: 'f.description', kind: 'longtext' },
    { key: 'image', label: 'f.image', kind: 'image' },
  ],
  initial: (d, id) => {
    const project = d.projects.find((item) => item.id === id);
    return {
      name: project?.name ?? '',
      status: project?.status ?? 'planned',
      // A new project starts on the projects pot, if there is one.
      potId: project ? (project.potId ?? '') : (defaultProjectPotId(d.savings) ?? ''),
      budget: oreToText(project?.budgetOre),
      spent: oreToText(project?.spentOre ?? 0),
      priority: project?.priority === undefined ? '' : String(project.priority),
      roi: project?.roiPercent === undefined ? '' : String(project.roiPercent),
      description: project?.description ?? '',
      image: project?.image ?? '',
    };
  },
  save: async (id, values) => {
    const name = (values.name ?? '').trim();
    if (name === '') return 'editor.errName';
    const budgetOre = parseOre(values.budget);
    if (budgetOre === null) return 'editor.errAmount';
    // Spent can be left empty for a project that hasn't started.
    const spentOre = hasText(values.spent) ? parseOre(values.spent) : 0;
    if (spentOre === null) return 'editor.errAmount';
    const status = values.status as ProjectStatus;
    if (!PROJECT_STATUSES.includes(status)) return 'editor.errAmount';

    // Priority only orders the projects: 1 is first. Left empty, the project sorts last.
    let priority: number | undefined;
    if (hasText(values.priority)) {
      const parsed = parseDecimal(values.priority);
      if (parsed === null || !Number.isInteger(parsed) || parsed < 1) return 'editor.errPriority';
      priority = parsed;
    }
    let roiPercent: number | undefined;
    if (hasText(values.roi)) {
      const parsed = parseDecimal(values.roi);
      if (parsed === null || parsed < -100 || parsed > 1000) return 'editor.errRoi';
      roiPercent = parsed;
    }

    const potId = values.potId ?? '';
    const pot = data().savings.find((item) => item.id === potId);
    if (potId !== '' && pot === undefined) return 'editor.errChoice';

    const description = (values.description ?? '').trim();
    const image = values.image ?? '';
    const record: Project = {
      id: id ?? newId(),
      name,
      status,
      budgetOre,
      spentOre,
      ...(pot !== undefined ? { potId: pot.id } : {}),
      ...(priority !== undefined ? { priority } : {}),
      ...(roiPercent !== undefined ? { roiPercent } : {}),
      ...(description ? { description } : {}),
      ...(image.startsWith('data:image/') ? { image } : {}),
    };
    // Money spent comes out of the pot: raising "spent" by 10 000 takes 10 000 from it, lowering it puts
    // the difference back. May go below zero, which shows the pot is overdrawn.
    const before = data().projects.find((item) => item.id === id)?.spentOre ?? 0;
    const change = spentOre - before;
    await saveRecord('projects', record);
    if (pot !== undefined && change !== 0) {
      await saveRecord('savings', { ...pot, balanceOre: pot.balanceOre - change });
    }
    return null;
  },
  remove: (id) => deleteRecord('projects', id),
};

const lists: EntityEditor = {
  titleNew: 'editor.listNew',
  titleEdit: 'editor.listEdit',
  // A milestone's items live in a hidden list made for it (see listItems), so lists aren't linked by hand here.
  fields: (): FieldDef[] => [
    { key: 'name', label: 'f.name', kind: 'text' },
    { key: 'goalId', label: 'f.goal', kind: 'hidden' },
    { key: 'archived', label: 'f.archived', kind: 'check' },
  ],
  initial: (d, id) => {
    const list = d.lists.find((item) => item.id === id);
    return { name: list?.name ?? '', goalId: list?.goalId ?? '', archived: list?.archived ? 'on' : '' };
  },
  save: async (id, values) => {
    const name = (values.name ?? '').trim();
    if (name === '') return 'editor.errName';
    const record: ShoppingList = {
      id: id ?? newId(),
      name,
      ...(values.goalId ? { goalId: values.goalId } : {}),
      ...(values.archived === 'on' ? { archived: true } : {}),
    };
    await saveRecord('lists', record);
    return null;
  },
  // A list's items go with it.
  remove: async (id) => {
    for (const item of data().listItems) {
      if (item.listId === id) await deleteRecord('listItems', item.id);
    }
    await deleteRecord('lists', id);
  },
};

// Only the title of a part goal, with its project in front: "Kitchen refresh · Cabinets".
function goalTitle(d: Snapshot, goalId: string): string {
  const goal = d.projectGoals.find((item) => item.id === goalId);
  const project = d.projects.find((item) => item.id === goal?.projectId);
  return goal ? (project ? `${project.name} · ${goal.name}` : goal.name) : '';
}

const ITEM_KIND_OPTIONS = [
  { value: '', text: '—' },
  { value: 'material', label: 'kind.material' as TKey },
  { value: 'service', label: 'kind.service' as TKey },
];

const listItems: EntityEditor = {
  titleNew: 'editor.itemNew',
  titleEdit: 'editor.itemEdit',
  fields: (d, id): FieldDef[] => [
    // A new item always goes to the list or milestone it was added from, so neither is asked for.
    ...(id === null
      ? [
          { key: 'listId', label: 'f.list', kind: 'hidden' } as FieldDef,
          { key: 'goalId', label: 'f.goal', kind: 'hidden' } as FieldDef,
        ]
      : [
          {
            key: 'listId',
            label: 'f.list',
            kind: 'select',
            // A milestone's list is hidden, so it's shown by the milestone's name.
            options: d.lists
              .filter((list) => !list.archived || list.id === d.listItems.find((item) => item.id === id)?.listId)
              .map((list) => ({ value: list.id, text: list.goalId ? goalTitle(d, list.goalId) : list.name })),
          } as FieldDef,
        ]),
    { key: 'name', label: 'f.name', kind: 'text' },
    { key: 'price', label: 'f.price', kind: 'money' },
    { key: 'kind', label: 'f.kind', kind: 'select', options: ITEM_KIND_OPTIONS },
    { key: 'url', label: 'f.link', kind: 'text' },
    { key: 'bought', label: 'f.bought', kind: 'check' },
  ],
  initial: (d, id) => {
    const item = d.listItems.find((entry) => entry.id === id);
    return {
      listId: item?.listId ?? '',
      name: item?.name ?? '',
      price: oreToText(item?.priceOre),
      kind: item?.kind ?? '',
      url: item?.url ?? '',
      bought: item?.bought ? 'on' : '',
    };
  },
  save: async (id, values) => {
    const name = (values.name ?? '').trim();
    if (name === '') return 'editor.errName';
    const url = normaliseUrl(values.url);
    if (url === null) return 'editor.errUrl';
    // A price is optional; left empty it isn't counted.
    let priceOre: number | undefined;
    if (hasText(values.price)) {
      const parsed = parseOre(values.price);
      if (parsed === null) return 'editor.errAmount';
      priceOre = parsed;
    }
    const kind = values.kind === 'material' || values.kind === 'service' ? values.kind : undefined;

    // Added from a milestone: use its hidden list, made the first time an item is added.
    let listId = values.listId ?? '';
    if (listId === '' && values.goalId) {
      const goal = data().projectGoals.find((entry) => entry.id === values.goalId);
      if (!goal) return 'editor.errList';
      const existing = data().lists.find((list) => list.goalId === goal.id);
      if (existing) {
        listId = existing.id;
      } else {
        listId = newId();
        await saveRecord('lists', { id: listId, name: goal.name, goalId: goal.id });
      }
    }
    if (!data().lists.some((list) => list.id === listId) && !values.goalId) return 'editor.errList';

    const record: ShoppingItem = {
      id: id ?? newId(),
      listId,
      name,
      bought: values.bought === 'on',
      ...(url !== undefined ? { url } : {}),
      ...(priceOre !== undefined ? { priceOre } : {}),
      ...(kind !== undefined ? { kind } : {}),
    };
    await saveRecord('listItems', record);
    return null;
  },
  remove: (id) => deleteRecord('listItems', id),
};

/**
 * Empty → undefined. Adds https:// when the scheme is missing, and only accepts http and https.
 * Null when it's not a usable link.
 */
function normaliseUrl(text: string | undefined): string | undefined | null {
  const trimmed = (text ?? '').trim();
  if (trimmed === '') return undefined;
  const withScheme = /^[a-z]+:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed.href : null;
  } catch {
    return null;
  }
}

const projectGoals: EntityEditor = {
  titleNew: 'editor.goalNew',
  titleEdit: 'editor.goalEdit',
  fields: (): FieldDef[] => [
    { key: 'projectId', label: 'f.project', kind: 'hidden' },
    { key: 'name', label: 'f.name', kind: 'text' },
    { key: 'description', label: 'f.description', kind: 'longtext' },
    { key: 'done', label: 'f.done', kind: 'check' },
  ],
  initial: (d, id) => {
    const goal = d.projectGoals.find((item) => item.id === id);
    return {
      projectId: goal?.projectId ?? '',
      name: goal?.name ?? '',
      description: goal?.description ?? '',
      done: goal?.done ? 'on' : '',
    };
  },
  save: async (id, values) => {
    const name = (values.name ?? '').trim();
    if (name === '') return 'editor.errName';
    if (!data().projects.some((project) => project.id === values.projectId)) return 'editor.errProject';
    const description = (values.description ?? '').trim();
    const record: ProjectGoal = {
      id: id ?? newId(),
      projectId: values.projectId,
      name,
      done: values.done === 'on',
      ...(description ? { description } : {}),
    };
    await saveRecord('projectGoals', record);
    return null;
  },
  // Its buy lists and their items go with it.
  remove: async (id) => {
    for (const list of data().lists.filter((item) => item.goalId === id)) {
      for (const item of data().listItems.filter((entry) => entry.listId === list.id)) {
        await deleteRecord('listItems', item.id);
      }
      await deleteRecord('lists', list.id);
    }
    await deleteRecord('projectGoals', id);
  },
};

const RECURRENCES = TASK_RECURRENCES;
const RECURRENCE_OPTIONS = RECURRENCES.map((value) => ({ value, label: RECURRENCE_LABELS[value] }));

/** Month names for the season pickers, in the app's language. */
function monthOptions(): { value: string; text: string }[] {
  const format = new Intl.DateTimeFormat(getLang() === 'sv' ? 'sv-SE' : 'en-GB', { month: 'long' });
  return Array.from({ length: 12 }, (_, index) => {
    const name = format.format(new Date(2026, index, 1));
    return { value: String(index + 1), text: name.charAt(0).toUpperCase() + name.slice(1) };
  });
}

const maintenance: EntityEditor = {
  titleNew: 'editor.taskNew',
  titleEdit: 'editor.taskEdit',
  fields: (d): FieldDef[] => [
    { key: 'title', label: 'f.title', kind: 'text' },
    { key: 'category', label: 'f.category', kind: 'text' },
    { key: 'nextDue', label: 'f.nextDue', kind: 'date' },
    { key: 'recurrence', label: 'f.recurrence', kind: 'select', options: RECURRENCE_OPTIONS },
    { key: 'seasonFrom', label: 'f.seasonFrom', kind: 'select', options: [{ value: '', label: 'f.seasonAll' }, ...monthOptions()] },
    { key: 'seasonTo', label: 'f.seasonTo', kind: 'select', options: [{ value: '', label: 'f.seasonAll' }, ...monthOptions()] },
    { key: 'assignee', label: 'f.responsible', kind: 'select', options: OWNER_OPTIONS },
    {
      key: 'equipment',
      label: 'f.equipment',
      kind: 'select',
      options: [{ value: '', label: 'f.noEquipment' }, ...d.equipment.map((item) => ({ value: item.id, text: item.name }))],
    },
  ],
  initial: (d, id) => {
    const task = d.maintenance.find((item) => item.id === id);
    return {
      title: task?.title ?? '',
      category: task?.category ?? '',
      nextDue: task?.nextDue ?? todayIso(),
      recurrence: task?.recurrence ?? 'yearly',
      seasonFrom: task?.fromMonth === undefined ? '' : String(task.fromMonth),
      seasonTo: task?.toMonth === undefined ? '' : String(task.toMonth),
      assignee: task?.assignee ?? 'you',
      equipment: task?.equipmentId ?? '',
    };
  },
  save: async (id, values) => {
    const title = (values.title ?? '').trim();
    if (title === '') return 'editor.errName';
    const category = (values.category ?? '').trim();
    if (category === '') return 'editor.errCategory';
    if (!ISO_DATE.test(values.nextDue ?? '')) return 'editor.errDate';
    const recurrence = values.recurrence as TaskRecurrence;
    if (!RECURRENCES.includes(recurrence)) return 'editor.errChoice';
    const assignee = values.assignee as Owner;
    if (!OWNERS.includes(assignee)) return 'editor.errChoice';
    if (values.equipment && !data().equipment.some((item) => item.id === values.equipment)) return 'editor.errChoice';
    const fromMonth = values.seasonFrom ? Number(values.seasonFrom) : undefined;
    const toMonth = values.seasonTo ? Number(values.seasonTo) : undefined;
    if ((fromMonth === undefined) !== (toMonth === undefined)) return 'editor.errChoice';
    const season: Season = { fromMonth, toMonth };

    // Keeps the "opens balance" link of the built-in balance task when its details are edited.
    const existing = data().maintenance.find((item) => item.id === id);
    const record: MaintenanceTask = {
      id: id ?? newId(),
      title,
      category,
      nextDue: snapToSeason(values.nextDue, season),
      recurrence,
      assignee,
      ...(fromMonth !== undefined && toMonth !== undefined ? { fromMonth, toMonth } : {}),
      ...(values.equipment ? { equipmentId: values.equipment } : {}),
      ...(existing?.opens ? { opens: existing.opens } : {}),
    };
    await saveRecord('maintenance', record);
    return null;
  },
  // Its log entries go with it.
  remove: async (id) => {
    for (const log of data().maintenanceLog.filter((entry) => entry.taskId === id)) {
      await deleteRecord('maintenanceLog', log.id);
    }
    await deleteRecord('maintenance', id);
  },
};

const equipment: EntityEditor = {
  titleNew: 'editor.equipNew',
  titleEdit: 'editor.equipEdit',
  fields: (): FieldDef[] => [
    { key: 'name', label: 'f.name', kind: 'text' },
    { key: 'category', label: 'f.category', kind: 'text' },
    { key: 'brand', label: 'f.brand', kind: 'text' },
    { key: 'model', label: 'f.model', kind: 'text' },
    { key: 'warranty', label: 'f.warranty', kind: 'date' },
    { key: 'installed', label: 'f.installed', kind: 'number' },
    { key: 'lifespan', label: 'f.lifespan', kind: 'number' },
  ],
  initial: (d, id) => {
    const item = d.equipment.find((entry) => entry.id === id);
    return {
      name: item?.name ?? '',
      category: item?.category ?? '',
      brand: item?.brand ?? '',
      model: item?.model ?? '',
      warranty: item?.warrantyUntil ?? '',
      installed: item?.installedYear === undefined ? '' : String(item.installedYear),
      lifespan: item?.lifespanYears === undefined ? '' : String(item.lifespanYears),
    };
  },
  save: async (id, values) => {
    const name = (values.name ?? '').trim();
    if (name === '') return 'editor.errName';
    const category = (values.category ?? '').trim();
    if (category === '') return 'editor.errCategory';
    if (hasText(values.warranty) && !ISO_DATE.test(values.warranty ?? '')) return 'editor.errDate';
    // Both are optional. A lifespan only means something with a year to count from, but it's kept either way.
    let installedYear: number | undefined;
    if (hasText(values.installed)) {
      const parsed = parseDecimal(values.installed);
      if (parsed === null || !Number.isInteger(parsed) || parsed < 1900 || parsed > 2100) return 'editor.errYear';
      installedYear = parsed;
    }
    let lifespanYears: number | undefined;
    if (hasText(values.lifespan)) {
      const parsed = parseDecimal(values.lifespan);
      if (parsed === null || !Number.isInteger(parsed) || parsed < 1 || parsed > 200) return 'editor.errLifespan';
      lifespanYears = parsed;
    }

    const record: Equipment = {
      id: id ?? newId(),
      name,
      category,
      brand: (values.brand ?? '').trim(),
      model: (values.model ?? '').trim(),
      ...(hasText(values.warranty) ? { warrantyUntil: values.warranty } : {}),
      ...(installedYear !== undefined ? { installedYear } : {}),
      ...(lifespanYears !== undefined ? { lifespanYears } : {}),
    };
    await saveRecord('equipment', record);
    return null;
  },
  // Maintenance tasks for this item stay, but are no longer linked to it.
  remove: async (id) => {
    for (const task of data().maintenance.filter((entry) => entry.equipmentId === id)) {
      await saveRecord('maintenance', { ...task, equipmentId: undefined });
    }
    await deleteRecord('equipment', id);
  },
};

const houseFacts: EntityEditor = {
  titleNew: 'editor.factNew',
  titleEdit: 'editor.factEdit',
  fields: (): FieldDef[] => [
    { key: 'title', label: 'f.name', kind: 'text' },
    { key: 'description', label: 'f.description', kind: 'longtext' },
  ],
  initial: (d, id) => {
    const fact = d.houseFacts.find((item) => item.id === id);
    return { title: fact?.title ?? '', description: fact?.description ?? '' };
  },
  save: async (id, values) => {
    const title = (values.title ?? '').trim();
    if (title === '') return 'editor.errName';
    const description = (values.description ?? '').trim();
    const record: HouseFact = { id: id ?? newId(), title, ...(description ? { description } : {}) };
    await saveRecord('houseFacts', record);
    return null;
  },
  remove: (id) => deleteRecord('houseFacts', id),
};

const assets: EntityEditor = {
  titleNew: 'editor.assetNew',
  titleEdit: 'editor.assetEdit',
  fields: (): FieldDef[] => [
    { key: 'name', label: 'f.name', kind: 'text' },
    { key: 'value', label: 'f.assetValue', kind: 'money' },
  ],
  initial: (d, id) => {
    const asset = d.assets.find((item) => item.id === id);
    return { name: asset?.name ?? '', value: oreToText(asset?.valueOre) };
  },
  save: async (id, values) => {
    const name = (values.name ?? '').trim();
    if (name === '') return 'editor.errName';
    const valueOre = parseOre(values.value);
    if (valueOre === null) return 'editor.errAmount';
    const record: Asset = { id: id ?? newId(), name, valueOre };
    await saveRecord('assets', record);
    return null;
  },
  remove: (id) => deleteRecord('assets', id),
};

export const EDITORS = {
  assets,
  maintenance,
  equipment,
  houseFacts,
  savings,
  safetyMargin,
  household,
  payments,
  income,
  loans,
  projects,
  projectGoals,
  lists,
  listItems,
} satisfies Record<string, EntityEditor>;
export type EntityKey = keyof typeof EDITORS;

export function isEntityKey(value: string | undefined): value is EntityKey {
  return value !== undefined && value in EDITORS;
}
