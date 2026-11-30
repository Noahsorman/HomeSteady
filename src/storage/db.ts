import { STORE_NAMES } from './schema.js';

const DB_NAME = 'homesteady';
// v2 adds balanceChecks (no longer used), v3 projectGoals, v4 assets, v5 balanceUpdates, v6 settings. onupgradeneeded creates missing stores, so existing data is kept.
const DB_VERSION = 6;
const META_STORE = 'meta';

let dbPromise: Promise<IDBDatabase> | undefined;

export function openDb(): Promise<IDBDatabase> {
  dbPromise ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of [...STORE_NAMES, META_STORE]) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' });
        }
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return dbPromise;
}

export async function readAll(store: string): Promise<unknown[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const request = db.transaction(store, 'readonly').objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** Writes several stores in one transaction, so a change is either fully saved or not at all. */
export async function writeAll(writes: { store: string; records: object[] }[]): Promise<void> {
  if (writes.length === 0) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(
      writes.map((write) => write.store),
      'readwrite',
    );
    for (const write of writes) {
      const objectStore = tx.objectStore(write.store);
      for (const record of write.records) objectStore.put(record);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function getMeta(key: string): Promise<string | undefined> {
  const db = await openDb();
  const row = await new Promise<{ id: string; value: string } | undefined>((resolve, reject) => {
    const request = db.transaction(META_STORE, 'readonly').objectStore(META_STORE).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return row?.value;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await writeAll([{ store: META_STORE, records: [{ id: key, value }] }]);
}
