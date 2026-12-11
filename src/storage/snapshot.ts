import * as calc from '../domain/calc.js';
import type { HouseFact } from '../domain/types.js';
import { readAll } from './db.js';
import { STORE_NAMES, type Meta, type RecordMap, type StoreName } from './schema.js';

/** Everything the screens need, loaded from IndexedDB. Deleted records are left out. */
export type Snapshot = { [S in StoreName]: (RecordMap[S] & Meta)[] };

let current: Snapshot | undefined;

/** Synchronous access for rendering. Throws if called before the first load. */
export function data(): Snapshot {
  if (!current) throw new Error('Data has not been loaded yet');
  return current;
}

/**
 * House facts were key/value before. Older records are read as title/description, so nothing is lost.
 * The stored record is not rewritten; it's rewritten the next time it's saved.
 */
function withFactFields(facts: (Meta & Partial<HouseFact> & { key?: string; value?: string })[]): Snapshot['houseFacts'] {
  return facts.map(({ key, value, ...fact }) => {
    const description = fact.description ?? value;
    return {
      ...fact,
      id: fact.id as string,
      title: fact.title ?? key ?? '',
      ...(description ? { description } : {}),
    } as Snapshot['houseFacts'][number];
  });
}

/** Reloads from IndexedDB and tells the UI to re-render. */
export async function reloadSnapshot(): Promise<void> {
  const raw = await Promise.all(STORE_NAMES.map((name) => readAll(name)));
  const entries = STORE_NAMES.map((name, index) => [
    name,
    (raw[index] as Meta[]).filter((record) => !record.deleted),
  ]);
  const loaded = Object.fromEntries(entries) as unknown as Snapshot;
  current = { ...loaded, houseFacts: withFactFields(loaded.houseFacts) };
  window.dispatchEvent(new Event('data-changed'));
}
