import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { fileTimestamp, loadVersioned, nodeFileOps } from '../../../src/main/storage/versionedFile';
import type { StorageLog, VersionedFileSpec } from '../../../src/main/storage/versionedFile';

// Example file: v1 had { version, name }, v2 added theme, v3 renamed name to displayName.
const schema = z.strictObject({
  version: z.literal(3),
  displayName: z.string(),
  theme: z.enum(['system', 'light', 'dark']),
});
type Settings = z.infer<typeof schema>;
const defaults = (): Settings => ({ version: 3, displayName: '', theme: 'system' });
const migrations = {
  1: (old: Record<string, unknown>) => ({ ...old, theme: 'system' }),
  2: ({ name, ...rest }: Record<string, unknown>) => ({ ...rest, displayName: name }),
};
const NOW = new Date('2026-12-25T10:30:00.123Z');

let dir: string;
let file: string;
let log: { quarantined: ReturnType<typeof vi.fn<StorageLog['quarantined']>> };
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'rsa-versioned-'));
  file = join(dir, 'settings.json');
  log = { quarantined: vi.fn<StorageLog['quarantined']>() };
});

const spec = (over: Partial<VersionedFileSpec<Settings>> = {}): VersionedFileSpec<Settings> => ({
  file,
  versionKey: 'version',
  currentVersion: 3,
  schema,
  migrations,
  defaults,
  log,
  now: () => NOW,
  ...over,
});
const write = (content: unknown) => {
  writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
};

describe('loadVersioned', () => {
  it('gives defaults for a missing file and moves nothing', async () => {
    expect(await loadVersioned(spec())).toEqual({ status: 'missing', value: defaults() });
    expect(log.quarantined).not.toHaveBeenCalled();
  });

  it('loads a current file', async () => {
    write({ version: 3, displayName: 'Alice', theme: 'dark' });
    expect(await loadVersioned(spec())).toEqual({
      status: 'loaded',
      value: { version: 3, displayName: 'Alice', theme: 'dark' },
    });
  });

  it('migrates step by step from version 1', async () => {
    write({ version: 1, name: 'Bob' });
    expect(await loadVersioned(spec())).toEqual({
      status: 'migrated',
      fromVersion: 1,
      value: { version: 3, displayName: 'Bob', theme: 'system' },
    });
    expect(existsSync(file)).toBe(true); // migration does not touch the file; the caller saves
  });

  it.each([
    ['not JSON', '{"version": 3, "displayName": "trunc', 'notJson'],
    ['an array', [1, 2], 'invalid'],
    ['no version', { displayName: 'x' }, 'noVersion'],
    ['a string version', { version: '3' }, 'noVersion'],
    ['a newer version', { version: 4, displayName: 'x', theme: 'dark' }, 'newerVersion'],
    ['an invalid field', { version: 3, displayName: 'x', theme: 'purple' }, 'invalid'],
    ['an unknown field', { version: 3, displayName: 'x', theme: 'dark', extra: 1 }, 'invalid'],
  ] as const)('sets aside a file with %s, then uses defaults', async (_label, content, reason) => {
    write(content);
    const result = await loadVersioned(spec());
    expect(result).toEqual({ status: 'quarantined', value: defaults(), reason });
    expect(existsSync(file)).toBe(false);
    const moved = `settings.json.corrupt-${fileTimestamp(NOW)}`;
    expect(readdirSync(dir)).toEqual([moved]);
    expect(log.quarantined).toHaveBeenCalledWith({ file: 'settings.json', reason, movedTo: moved });
  });

  it('sets aside a file whose migration is missing or throws', async () => {
    write({ version: 1, name: 'x' });
    expect(await loadVersioned(spec({ migrations: { 1: migrations[1] } }))).toMatchObject({
      reason: 'noMigration',
    });
    write({ version: 2, name: 'x', theme: 'dark' });
    const throwing = {
      2: () => {
        throw new Error('bad');
      },
    };
    expect(await loadVersioned(spec({ migrations: throwing }))).toMatchObject({ reason: 'invalid' });
  });

  it('keeps earlier quarantined copies instead of overwriting them', async () => {
    write('nope');
    await loadVersioned(spec());
    write('nope again');
    await loadVersioned(spec());
    const stamp = fileTimestamp(NOW);
    expect(readdirSync(dir).sort()).toEqual([
      `settings.json.corrupt-${stamp}`,
      `settings.json.corrupt-${stamp}-1`,
    ]);
    expect(readFileSync(join(dir, `settings.json.corrupt-${stamp}`), 'utf8')).toBe('nope');
  });

  it('never throws, even when the file cannot be read or moved', async () => {
    const ops = {
      ...nodeFileOps,
      readFile: () => Promise.reject(Object.assign(new Error('denied'), { code: 'EACCES' })),
      rename: () => Promise.reject(new Error('read-only folder')),
    };
    expect(await loadVersioned(spec({ ops }))).toEqual({
      status: 'quarantined',
      value: defaults(),
      reason: 'unreadable',
    });
    expect(log.quarantined).toHaveBeenCalledWith({
      file: 'settings.json',
      reason: 'unreadable',
      movedTo: null,
    });
  });

  it('logs file names only, never the folder or contents', async () => {
    write({ version: 3, displayName: 'RSA-TEST-SECRET-x', theme: 'nope' });
    await loadVersioned(spec());
    const logged = JSON.stringify(log.quarantined.mock.calls);
    expect(logged).not.toContain(dir);
    expect(logged).not.toContain('RSA-TEST-SECRET-');
  });
});

describe('fileTimestamp', () => {
  it('is sortable and has no characters Windows forbids', () => {
    expect(fileTimestamp(NOW)).toBe('20261225T103000123Z');
    expect(fileTimestamp(NOW)).not.toMatch(/[<>:"/\\|?*]/);
  });
});
