// Loading versioned JSON files (foundation plan §5). Never throws: a missing file gives defaults;
// an unreadable, newer or invalid file is renamed to <file>.corrupt-<timestamp>, logged, and
// replaced by defaults. Older versions are upgraded by pure migration functions.
import { promises as fsp } from 'node:fs';
import { basename } from 'node:path';
import type { z } from 'zod';

export type QuarantineReason =
  'unreadable' | 'notJson' | 'noVersion' | 'newerVersion' | 'noMigration' | 'invalid';

export interface StorageLog {
  /** File names only, never full paths (they contain the user name) or contents. */
  quarantined(details: { file: string; reason: QuarantineReason; movedTo: string | null }): void;
}

/** File operations, replaceable in tests. */
export interface FileOps {
  readFile(path: string): Promise<string>;
  rename(from: string, to: string): Promise<void>;
  exists(path: string): Promise<boolean>;
}

export const nodeFileOps: FileOps = {
  readFile: (path) => fsp.readFile(path, 'utf8'),
  rename: (from, to) => fsp.rename(from, to),
  exists: (path) =>
    fsp.access(path).then(
      () => true,
      () => false,
    ),
};

export interface VersionedFileSpec<T> {
  readonly file: string;
  /** The field holding the version, for example 'version' or 'storeVersion'. */
  readonly versionKey: string;
  readonly currentVersion: number;
  /** Schema of the current version. */
  readonly schema: z.ZodType<T>;
  /** migrations[n] turns a version-n object into a version-(n+1) object. Pure functions. */
  readonly migrations?: Readonly<Record<number, (old: Record<string, unknown>) => Record<string, unknown>>>;
  readonly defaults: () => T;
  readonly log: StorageLog;
  readonly now?: () => Date;
  readonly ops?: FileOps;
}

export type LoadResult<T> =
  | { readonly status: 'missing'; readonly value: T }
  | { readonly status: 'loaded'; readonly value: T }
  /** Upgraded from an older version: the caller should save it. */
  | { readonly status: 'migrated'; readonly value: T; readonly fromVersion: number }
  | { readonly status: 'quarantined'; readonly value: T; readonly reason: QuarantineReason };

export async function loadVersioned<T>(spec: VersionedFileSpec<T>): Promise<LoadResult<T>> {
  const ops = spec.ops ?? nodeFileOps;

  let raw: string;
  try {
    raw = await ops.readFile(spec.file);
  } catch (error) {
    if (isNotFound(error)) return { status: 'missing', value: spec.defaults() };
    return quarantine(spec, ops, 'unreadable');
  }

  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return quarantine(spec, ops, 'notJson');
  }
  if (typeof json !== 'object' || json === null || Array.isArray(json))
    return quarantine(spec, ops, 'invalid');

  let obj = json as Record<string, unknown>;
  const version = obj[spec.versionKey];
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
    return quarantine(spec, ops, 'noVersion');
  }
  if (version > spec.currentVersion) return quarantine(spec, ops, 'newerVersion');

  for (let v = version; v < spec.currentVersion; v++) {
    const migrate = spec.migrations?.[v];
    if (!migrate) return quarantine(spec, ops, 'noMigration');
    try {
      obj = { ...migrate(obj), [spec.versionKey]: v + 1 };
    } catch {
      return quarantine(spec, ops, 'invalid');
    }
  }

  const parsed = spec.schema.safeParse(obj);
  if (!parsed.success) return quarantine(spec, ops, 'invalid');
  return version < spec.currentVersion
    ? { status: 'migrated', value: parsed.data, fromVersion: version }
    : { status: 'loaded', value: parsed.data };
}

async function quarantine<T>(
  spec: VersionedFileSpec<T>,
  ops: FileOps,
  reason: QuarantineReason,
): Promise<LoadResult<T>> {
  let movedTo: string | null = null;
  try {
    const base = `${spec.file}.corrupt-${fileTimestamp((spec.now ?? (() => new Date()))())}`;
    let target = base;
    for (let n = 1; await ops.exists(target); n++) target = `${base}-${n}`;
    await ops.rename(spec.file, target);
    movedTo = basename(target);
  } catch {
    // Could not move it aside (locked, read-only folder). Still continue with defaults.
  }
  spec.log.quarantined({ file: basename(spec.file), reason, movedTo });
  return { status: 'quarantined', value: spec.defaults(), reason };
}

/** 2026-12-25T10:30:00.123Z → 20261225T103000123Z: sortable and valid in Windows file names. */
export function fileTimestamp(date: Date): string {
  return date.toISOString().replace(/[-:.]/g, '');
}

function isNotFound(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT';
}
