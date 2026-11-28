import { getMeta, readAll, setMeta, writeAll } from './db.js';
import type { Meta, RecordMap, StoreName } from './schema.js';

let cachedDeviceId: string | undefined;

export function newId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** A stable id for this browser, created once and kept in the meta store. */
export async function deviceId(): Promise<string> {
  if (!cachedDeviceId) {
    cachedDeviceId = (await getMeta('deviceId')) ?? (await createDeviceId());
  }
  return cachedDeviceId;
}

async function createDeviceId(): Promise<string> {
  const id = newId();
  await setMeta('deviceId', id);
  return id;
}

/** Adds sync metadata to a record. Used for every write. */
export function stamp(record: object, updatedBy: string): object {
  return { ...record, updatedAt: nowIso(), updatedBy, deleted: false };
}

export async function saveRecord<S extends StoreName>(store: S, record: RecordMap[S]): Promise<void> {
  await writeAll([{ store, records: [stamp(record, await deviceId())] }]);
}

/** Soft delete: the record stays in the store, marked as deleted, so the deletion can sync. */
export async function deleteRecord(store: StoreName, id: string): Promise<void> {
  const existing = ((await readAll(store)) as Meta[]).find((record) => record.id === id);
  if (!existing) return;
  await writeAll([
    {
      store,
      records: [{ ...existing, updatedAt: nowIso(), updatedBy: await deviceId(), deleted: true }],
    },
  ]);
}
