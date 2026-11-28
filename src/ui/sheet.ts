import { t, type TKey } from '../i18n/index.js';
import type { Snapshot } from '../storage/snapshot.js';
import { esc } from './escape.js';

/** Form values as typed by the user. Checkboxes are 'on' when ticked, absent otherwise. */
export type Values = Record<string, string>;

export interface FieldDef {
  key: string;
  label: TKey;
  /**
   * 'hidden' keeps a value in the form without showing it, e.g. the list a new item belongs to.
   * 'longtext' is a multi-line text box. 'image' picks a photo; its value is a data: URL (see readImageFields in app.ts).
   */
  kind: 'text' | 'longtext' | 'money' | 'number' | 'date' | 'select' | 'check' | 'hidden' | 'image';
  options?: SelectOption[];
}

/** A select option: a translation key, or plain text such as a loan's name. */
export type SelectOption = { value: string; label: TKey } | { value: string; text: string };

function optionText(option: SelectOption): string {
  return 'label' in option ? t(option.label) : option.text;
}

/** What the sheet needs to show and save one kind of record. */
export interface EntityEditor {
  titleNew: TKey;
  titleEdit: TKey;
  /** The fields to show. `id` is null for a new record. */
  fields(d: Snapshot, id: string | null): FieldDef[];
  initial(d: Snapshot, id: string | null): Values;
  /** Saves the record. Returns the text key of the problem when the values are not valid. */
  save(id: string | null, values: Values): Promise<TKey | null>;
  remove(id: string): Promise<void>;
}

/** The sheet currently open, if any. Kept in the app, rendered on top of the page. */
export interface SheetState {
  entity: string;
  id: string | null;
  values: Values;
  error?: TKey;
  confirmDelete?: boolean;
}

/** Attributes that make a row open its record for editing. Trusted: built from escaped values. */
export function openAttrs(entity: string, id: string): string {
  return ` data-action="open-editor" data-entity="${esc(entity)}" data-id="${esc(id)}" role="button" tabindex="0"`;
}

/** Like openAttrs, for a record type that has no id of its own, such as the balance. */
export function openNewAttrs(entity: string): string {
  return ` data-action="open-editor" data-entity="${esc(entity)}" role="button" tabindex="0"`;
}

const PLUS_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round"/></svg>';

/**
 * A small round "+" that opens an empty form for a new record. The label is kept for screen readers and as a tooltip.
 * `preset` fills one field of the new record, e.g. the list a new item belongs to.
 */
export function addButton(
  entity: string,
  label: TKey,
  options: { preset?: [key: string, value: string]; small?: boolean } = {},
): string {
  const text = esc(t(label));
  const preset = options.preset
    ? ` data-preset-key="${esc(options.preset[0])}" data-preset-value="${esc(options.preset[1])}"`
    : '';
  const classes = options.small ? 'add-icon small' : 'add-icon';
  return `<button class="${classes}" type="button" data-action="open-editor" data-entity="${esc(entity)}"${preset} aria-label="${text}" title="${text}">${PLUS_ICON}</button>`;
}

/** Parses a decimal typed with a dot or a comma. Null if it isn't a number. */
export function parseDecimal(text: string | undefined): number | null {
  if (text === undefined) return null;
  const cleaned = text.trim().replace(/\s/g, '').replace(',', '.');
  if (cleaned === '') return null;
  const value = Number(cleaned);
  return Number.isFinite(value) ? value : null;
}

/** Kronor as typed, to öre. Null if it isn't a number or is negative. */
export function parseOre(text: string | undefined): number | null {
  const value = parseDecimal(text);
  return value === null || value < 0 ? null : Math.round(value * 100);
}

export function hasText(text: string | undefined): boolean {
  return text !== undefined && text.trim() !== '';
}

/** Öre back to the text shown in the form, e.g. 150000 → "1500". */
export function oreToText(ore: number | undefined): string {
  return ore === undefined ? '' : String(ore / 100);
}

function renderField(field: FieldDef, value: string): string {
  const label = esc(t(field.label));
  const name = esc(field.key);

  if (field.kind === 'hidden') {
    return `<input type="hidden" name="${name}" value="${esc(value)}">`;
  }
  if (field.kind === 'longtext') {
    return `<label class="field"><span>${label}</span><textarea name="${name}" rows="4">${esc(value)}</textarea></label>`;
  }
  if (field.kind === 'image') {
    // The current image stays in the hidden input. A newly picked file replaces it when the form is saved.
    const preview = value
      ? `<img class="image-preview" src="${esc(value)}" alt="">
         <label class="field check-field"><input type="checkbox" name="${name}__remove"><span>${esc(t('f.removeImage'))}</span></label>`
      : '';
    return `<div class="field image-field"><span>${label}</span>${preview}
      <input type="hidden" name="${name}" value="${esc(value)}">
      <input type="file" name="${name}__file" accept="image/*"></div>`;
  }
  if (field.kind === 'check') {
    return `<label class="field check-field"><input type="checkbox" name="${name}"${value === 'on' ? ' checked' : ''}><span>${label}</span></label>`;
  }
  if (field.kind === 'select') {
    const options = (field.options ?? [])
      .map((option) => `<option value="${esc(option.value)}"${option.value === value ? ' selected' : ''}>${esc(optionText(option))}</option>`)
      .join('');
    return `<label class="field"><span>${label}</span><select name="${name}">${options}</select></label>`;
  }
  const type = field.kind === 'date' ? 'date' : 'text';
  const mode = field.kind === 'money' || field.kind === 'number' ? ' inputmode="decimal"' : '';
  return `<label class="field"><span>${label}</span><input name="${name}" type="${type}" value="${esc(value)}"${mode}></label>`;
}

export function renderSheet(state: SheetState, title: TKey, fields: FieldDef[]): string {
  // Hidden fields are still in the form, so they're saved with the rest.
  const inputs = fields.map((field) => renderField(field, state.values[field.key] ?? '')).join('');
  const error = state.error ? `<p class="status-msg error" role="alert">${esc(t(state.error))}</p>` : '';
  let remove = '';
  if (state.id !== null) {
    remove = state.confirmDelete
      ? `<button class="btn danger" type="button" data-action="delete-record">${esc(t('editor.yesDelete'))}</button>`
      : `<button class="btn danger" type="button" data-action="ask-delete">${esc(t('editor.delete'))}</button>`;
  }

  return `
    <div class="sheet-backdrop" data-action="close-editor"></div>
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(t(title))}">
      <form data-form="editor" novalidate>
        <div class="split">
          <h2 class="card-title">${esc(t(title))}</h2>
          <button class="icon-btn" type="button" data-action="close-editor" aria-label="${esc(t('editor.close'))}">×</button>
        </div>
        ${inputs}
        ${error}
        <div class="sheet-actions">
          ${remove}
          <button class="btn" type="button" data-action="close-editor">${esc(t('editor.cancel'))}</button>
          <button class="btn primary" type="submit">${esc(t('editor.save'))}</button>
        </div>
      </form>
    </div>`;
}
