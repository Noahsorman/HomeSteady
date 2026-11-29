import { getMeta, readAll } from './db.js';
import { STORE_NAMES, type Meta, type RecordMap, type StoreName } from './schema.js';

/** App-wide settings, kept in the meta store rather than in a record list. */
export interface Settings {
  /** Kept back from the free balance, in öre. Left out until it's set. */
  safetyMarginOre?: number;
}

/** Everything the screens need, loaded from IndexedDB. Deleted records are left out. */
export type Snapshot = { [S in StoreName]: (RecordMap[S] & Meta)[] } & { settings: Settings };

let current: Snapshot | undefined;

/** Synchronous access for rendering. Throws if called before the first load. */
export function data(): Snapshot {
  if (!current) throw new Error('Data has not been loaded yet');
  return current;
}

/** Reloads from IndexedDB and tells the UI to re-render. */
export async function reloadSnapshot(): Promise<void> {
  const raw = await Promise.all(STORE_NAMES.map((name) => readAll(name)));
  const entries = STORE_NAMES.map((name, index) => [
    name,
    (raw[index] as Meta[]).filter((record) => !record.deleted),
  ]);
  const margin = await getMeta('safetyMarginOre');
  const settings: Settings = margin === undefined ? {} : { safetyMarginOre: Number(margin) };
  current = { ...(Object.fromEntries(entries) as unknown as Omit<Snapshot, 'settings'>), settings };
  window.dispatchEvent(new Event('data-changed'));
}
