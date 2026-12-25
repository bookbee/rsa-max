import { mkdtempSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tempPathFor, writeJsonAtomic, writeJsonAtomicSync } from '../../../src/main/storage/atomicFile';

const tmpFile = () => join(mkdtempSync(join(tmpdir(), 'rsa-atomic-')), 'data.json');

describe('writeJsonAtomic', () => {
  it('writes the data and leaves no temporary file', async () => {
    const file = tmpFile();
    await writeJsonAtomic(file, { a: 1 });
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ a: 1 });
    expect(readdirSync(join(file, '..'))).toEqual(['data.json']);
  });

  it('replaces an existing file completely', async () => {
    const file = tmpFile();
    await writeJsonAtomic(file, { long: 'x'.repeat(1000) });
    await writeJsonAtomic(file, { short: true });
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ short: true });
  });

  it('recovers from a crash that left a half-written temporary file', async () => {
    const file = tmpFile();
    await writeJsonAtomic(file, { version: 1 });
    writeFileSync(tempPathFor(file), '{"version": 2, "trunc'); // simulated crash before the rename
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ version: 1 }); // old file intact
    await writeJsonAtomic(file, { version: 3 });
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ version: 3 });
    expect(readdirSync(join(file, '..'))).toEqual(['data.json']);
  });

  it.skipIf(process.platform === 'win32')('creates files readable by the user only', async () => {
    const file = tmpFile();
    await writeJsonAtomic(file, {});
    expect(statSync(file).mode & 0o777).toBe(0o600);
  });

  it('fails clearly when the folder does not exist', async () => {
    await expect(writeJsonAtomic(join(tmpFile(), 'missing', 'x.json'), {})).rejects.toThrow(/ENOENT/);
  });
});

describe('writeJsonAtomicSync', () => {
  it('writes the data and leaves no temporary file', () => {
    const file = tmpFile();
    writeJsonAtomicSync(file, { quit: true });
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ quit: true });
    expect(readdirSync(join(file, '..'))).toEqual(['data.json']);
  });
});
