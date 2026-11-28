import { en } from './en.js';
import { sv } from './sv.js';

export type Lang = 'en' | 'sv';
export type TKey = keyof typeof en;

const dictionaries: Record<Lang, Record<TKey, string>> = { en, sv };
const STORAGE_KEY = 'homesteady.lang';

/** Saved choice first, then the device language, then English. */
export function getLang(): Lang {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === 'en' || saved === 'sv') return saved;
  return navigator.language.toLowerCase().startsWith('sv') ? 'sv' : 'en';
}

export function setLang(lang: Lang): void {
  localStorage.setItem(STORAGE_KEY, lang);
}

export function t(key: TKey, vars: Record<string, string | number> = {}): string {
  let text = dictionaries[getLang()][key];
  for (const [name, value] of Object.entries(vars)) {
    text = text.replace(`{${name}}`, String(value));
  }
  return text;
}
