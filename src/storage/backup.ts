import { readAll, writeAll } from './db.js';
import { STORE_NAMES, type Meta } from './schema.js';
import { nowIso } from './repository.js';

const FORMAT = 'homesteady-backup';
const VERSION = 1;

interface BackupFile {
  format: string;
  version: number;
  exportedAt: string;
  stores: Record<string, unknown>;
}

/** All stores as one JSON document, including deleted records. */
export async function exportBackup(): Promise<string> {
  const entries = await Promise.all(STORE_NAMES.map(async (name) => [name, await readAll(name)] as const));
  const backup: BackupFile = {
    format: FORMAT,
    version: VERSION,
    exportedAt: nowIso(),
    stores: Object.fromEntries(entries),
  };
  return JSON.stringify(backup, null, 2);
}

/**
 * Merges a backup into the local data. For each record the newer updatedAt wins,
 * the same rule sync will use. Returns how many records were written.
 */
export async function importBackup(text: string): Promise<number> {
  const parsed: unknown = JSON.parse(text);
  if (!isBackup(parsed)) throw new Error('Not a Homesteady backup');

  const writes: { store: string; records: object[] }[] = [];
  let applied = 0;

  for (const name of STORE_NAMES) {
    const incoming = parsed.stores[name];
    if (!Array.isArray(incoming)) continue;

    const existing = new Map(((await readAll(name)) as Meta[]).map((record) => [record.id, record] as const));
    const newer = (incoming as unknown[]).filter(isMeta).filter((record) => {
      const current = existing.get(record.id);
      return !current || record.updatedAt > current.updatedAt;
    });

    if (newer.length > 0) {
      writes.push({ store: name, records: newer });
      applied += newer.length;
    }
  }

  await writeAll(writes);
  return applied;
}

function isBackup(value: unknown): value is BackupFile {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as BackupFile;
  return (
    candidate.format === FORMAT &&
    candidate.version === VERSION &&
    typeof candidate.stores === 'object' &&
    candidate.stores !== null
  );
}

function isMeta(value: unknown): value is Meta {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Meta;
  return typeof candidate.id === 'string' && typeof candidate.updatedAt === 'string';
}
