import { seedData } from '../data/dummy.js';
import { getMeta, readAll, setMeta, writeAll } from './db.js';
import { STORE_NAMES, type Meta, type StoreName } from './schema.js';
import { deviceId, stamp } from './repository.js';

// Bump when sample data changes. Each version adds records that are missing; it doesn't wipe the data.
const SEED_VERSION = 5;

// Stores whose sample records are replaced on upgrade. Empty: payments and pots can be edited now,
// so replacing them would overwrite the user's own numbers.
const REFRESHED_STORES: StoreName[] = [];

/** Fills the database with sample data on first launch, and adds new sample records on upgrade. */
export async function seedIfEmpty(): Promise<void> {
  const current = Number((await getMeta('seedVersion')) ?? 0);
  if (current >= SEED_VERSION) return;

  const device = await deviceId();
  const records = seedData();

  const writes: { store: string; records: object[] }[] = [];
  for (const store of STORE_NAMES) {
    const rows: object[] | undefined = records[store];
    if (!rows) continue;

    const existingIds = new Set(((await readAll(store)) as Meta[]).map((record) => record.id));
    const toWrite = REFRESHED_STORES.includes(store)
      ? rows
      : rows.filter((row) => !existingIds.has((row as Meta).id));

    if (toWrite.length > 0) {
      writes.push({ store, records: toWrite.map((row) => stamp(row, device)) });
    }
  }

  await writeAll(writes);
  await setMeta('seedVersion', String(SEED_VERSION));
}
