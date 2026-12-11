import { migrateLoanLinks } from './storage/loanLinks.js';
import { renderShell } from './components/shell.js';
import { todayIso } from './domain/calc.js';
import { getLang, setLang, type Lang } from './i18n/index.js';
import { getRoute, type Route } from './router.js';
import { billsDialog, renderHome } from './pages/home.js';
import { renderUpkeep } from './pages/upkeep.js';
import { renderMoney } from './pages/money.js';
import { renderProjects, type ProjectsSegment } from './pages/projects.js';
import { renderHouse } from './pages/house.js';
import { renderMore, setMoreStatus } from './pages/more.js';
import { completeTask } from './storage/actions.js';
import { exportBackup, importBackup } from './storage/backup.js';
import { seedIfEmpty } from './storage/seed.js';
import { runMonthlyUpdate } from './storage/monthly.js';
import { data, reloadSnapshot } from './storage/snapshot.js';
import { saveRecord } from './storage/repository.js';
import { EDITORS, isEntityKey } from './editors/entities.js';
import { renderSheet, type SheetState, type Values } from './ui/sheet.js';

export interface PageContext {
  projectsSegment: ProjectsSegment;
}

const pages: Record<Route, (ctx: PageContext) => string> = {
  home: () => renderHome(),
  upkeep: () => renderUpkeep(),
  money: () => renderMoney(),
  projects: ({ projectsSegment }) => renderProjects(projectsSegment),
  house: () => renderHouse(),
  more: () => renderMore(),
};

// Minimal UI state that is not part of the route
let projectsSegment: ProjectsSegment = 'projects';
// The record sheet currently open, if any
let sheet: SheetState | null = null;
// The costs dialog from the Home screen: 0 = this month, 1 = next month. Null when closed.
let bills: { offset: 0 | 1 } | null = null;

function renderSheetFor(state: SheetState): string {
  const editor = EDITORS[state.entity as keyof typeof EDITORS];
  return renderSheet(state, state.id === null ? editor.titleNew : editor.titleEdit, editor.fields(data(), state.id));
}

export async function mountApp(root: HTMLElement): Promise<void> {
  const render = (): void => {
    document.documentElement.lang = getLang();
    const page = pages[getRoute()]({ projectsSegment });
    root.innerHTML =
      renderShell(getRoute(), page) +
      (sheet ? renderSheetFor(sheet) : '') +
      (bills && !sheet ? billsDialog(data(), bills.offset) : '');
    revealShowMore(root);
  };

  // Registered before the first load: reloadSnapshot() fires this event once the data is ready.
  window.addEventListener('data-changed', render);

  root.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (target?.dataset.action === 'toggle-desc') {
      toggleDescription(target);
      return;
    }
    if (target?.dataset.action === 'toggle-more') {
      toggleMore(target);
      return;
    }
    if (target) void handleAction(target.dataset, render);
  });

  // Enter in a sheet form saves it.
  root.addEventListener('submit', (event) => {
    const form = event.target as HTMLFormElement;
    if (form.dataset.form !== 'editor') return;
    event.preventDefault();
    void saveSheet(form, render);
  });

  // Keyboard: Enter or Space on a tappable row opens it, like a button.
  root.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const target = event.target as HTMLElement;
    if (target.dataset.action === 'open-editor') {
      event.preventDefault();
      void handleAction(target.dataset, render);
    }
  });

  root.addEventListener('change', (event) => {
    const input = event.target as HTMLInputElement;
    if (input.dataset.action === 'import-backup') void handleImport(input, render);
  });

  await seedIfEmpty();
  await reloadSnapshot();
  if (await migrateLoanLinks()) await reloadSnapshot();
  await applyMonthlyUpdate();
  window.addEventListener('hashchange', render);
  // A phone keeps the app open for days: catch the 1st of the month when it comes back into view.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void applyMonthlyUpdate();
  });
}

/** Savings in and amortization off for any new month, then a fresh snapshot if anything changed. */
async function applyMonthlyUpdate(): Promise<void> {
  if (await runMonthlyUpdate()) await reloadSnapshot();
}

/** String fields from a data-preset attribute. Anything that isn't a plain string value is ignored. */
function parsePreset(text: string): Values {
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== 'object' || parsed === null) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, value]) => typeof value === 'string')) as Values;
  } catch {
    return {};
  }
}

/** Shows "Show more" under each description that is cut off. Measured after render, so it fits the screen width. */
function revealShowMore(root: HTMLElement): void {
  for (const text of root.querySelectorAll<HTMLElement>('.desc.is-clamped')) {
    const button = text.nextElementSibling as HTMLElement | null;
    if (button) button.hidden = text.scrollHeight <= text.clientHeight + 1;
  }
}

/** Opens or closes one description in place, without a full render. */
function toggleDescription(button: HTMLElement): void {
  const text = button.previousElementSibling;
  if (!text) return;
  const clamped = text.classList.toggle('is-clamped');
  button.textContent = (clamped ? button.dataset.more : button.dataset.less) ?? '';
}

/** Shows or hides the rows past the first few of the list just before this button. */
function toggleMore(button: HTMLElement): void {
  const box = button.previousElementSibling;
  if (!box) return;
  const showing = button.dataset.expanded !== '1';
  for (const extra of box.querySelectorAll<HTMLElement>('[data-extra]')) extra.hidden = !showing;
  button.dataset.expanded = showing ? '1' : '';
  button.textContent = (showing ? button.dataset.less : button.dataset.more) ?? '';
}

async function handleAction(dataset: DOMStringMap, render: () => void): Promise<void> {
  const { action, value } = dataset;

  if (action === 'set-lang' && (value === 'en' || value === 'sv')) {
    setLang(value as Lang);
    render();
  }

  if (action === 'projects-segment' && (value === 'projects' || value === 'lists')) {
    projectsSegment = value;
    render();
  }

  if (action === 'open-bills') {
    bills = { offset: 0 };
    render();
  }

  if (action === 'bills-month' && (value === '0' || value === '1')) {
    bills = { offset: value === '0' ? 0 : 1 };
    render();
  }

  if (action === 'close-dialog') {
    bills = null;
    render();
  }

  if (action === 'complete-task' && value) {
    await completeTask(value);
    await reloadSnapshot();
  }

  if (action === 'open-editor' && isEntityKey(dataset.entity)) {
    const id = dataset.id ?? null;
    const editor = EDITORS[dataset.entity];
    // A "+ Add" button inside a project or list opens a new record already linked to it.
    // A suggestion fills several fields at once, sent as JSON in data-preset.
    const preset: Values = dataset.presetKey && dataset.presetValue ? { [dataset.presetKey]: dataset.presetValue } : {};
    if (dataset.preset) Object.assign(preset, parsePreset(dataset.preset));
    sheet = { entity: dataset.entity, id, values: { ...editor.initial(data(), id), ...preset } };
    render();
  }

  // Tick straight from a list or a part goal, without opening the form
  if (action === 'toggle-item' && value) {
    const item = data().listItems.find((entry) => entry.id === value);
    if (item) {
      await saveRecord('listItems', { ...item, bought: !item.bought });
      await reloadSnapshot();
    }
  }

  if (action === 'toggle-goal' && value) {
    const goal = data().projectGoals.find((entry) => entry.id === value);
    if (goal) {
      await saveRecord('projectGoals', { ...goal, done: !goal.done });
      await reloadSnapshot();
    }
  }

  if (action === 'close-editor') {
    sheet = null;
    render();
  }

  if (action === 'ask-delete' && sheet) {
    sheet = { ...sheet, confirmDelete: true };
    render();
  }

  if (action === 'delete-record' && sheet?.id) {
    const current = sheet;
    sheet = null;
    await EDITORS[current.entity as keyof typeof EDITORS].remove(current.id as string);
    await reloadSnapshot();
  }

  if (action === 'export-backup') {
    const text = await exportBackup();
    downloadFile(`homesteady-backup-${todayIso()}.json`, text);
    setMoreStatus('more.exported');
    render();
  }
}

async function saveSheet(form: HTMLFormElement, render: () => void): Promise<void> {
  const current = sheet;
  if (!current) return;

  // Unticked checkboxes are missing from FormData, which is what the editors expect.
  const values = await readFormValues(new FormData(form));
  const error = await EDITORS[current.entity as keyof typeof EDITORS].save(current.id, values);
  if (error) {
    sheet = { ...current, values, error };
    render();
    return;
  }
  sheet = null;
  await reloadSnapshot();
}

/**
 * Form values as strings. An image field sends `<key>__file` (a picked photo) and `<key>__remove`;
 * these become one `<key>` holding a resized data: URL, or empty when the image is removed.
 */
async function readFormValues(formData: FormData): Promise<Values> {
  const values: Values = {};
  const files: [string, File][] = [];
  for (const [key, entry] of formData.entries()) {
    if (typeof entry === 'string') values[key] = entry;
    else if (key.endsWith('__file') && entry.size > 0) files.push([key.slice(0, -'__file'.length), entry]);
  }
  for (const key of Object.keys(values)) {
    if (key.endsWith('__remove')) {
      values[key.slice(0, -'__remove'.length)] = '';
      delete values[key];
    }
  }
  for (const [key, file] of files) {
    values[key] = await resizeImage(file, 1200);
  }
  return values;
}

/** A JPEG data: URL no wider or taller than `max` pixels, so photos stay small in storage and backups. */
async function resizeImage(file: File, max: number): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL('image/jpeg', 0.82);
}

async function handleImport(input: HTMLInputElement, render: () => void): Promise<void> {
  const file = input.files?.[0];
  if (!file) return;

  try {
    const count = await importBackup(await file.text());
    setMoreStatus('more.imported', { count });
    await reloadSnapshot();
    // An older backup may hold pots and loans from before this month: bring them up to date too.
    await applyMonthlyUpdate();
  } catch {
    setMoreStatus('more.importError');
    render();
  } finally {
    input.value = '';
  }
}

function downloadFile(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
