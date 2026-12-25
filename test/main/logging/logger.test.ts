import { chmodSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { createLogger, logFileName } from '../../../src/main/logging/logger';

const tmp = () => mkdtempSync(join(tmpdir(), 'rsa-log-'));
const NOW = () => new Date('2026-12-25T10:00:00.000Z');

describe('createLogger', () => {
  it('writes timestamped, levelled, scoped lines with redacted fields', () => {
    const dir = tmp();
    const log = createLogger({ dir, now: NOW, homeDir: '/Users/someone' });
    log.info('Starting', { version: '0.1.0' });
    log.child('auth').warn('Exchange failed at /Users/someone/x', { access_token: 'RSA-TEST-SECRET-1' });
    const text = readFileSync(join(dir, 'main.log'), 'utf8');
    expect(text).toBe(
      '2026-12-25T10:00:00.000Z INFO Starting {"version":"0.1.0"}\n' +
        '2026-12-25T10:00:00.000Z WARN [auth] Exchange failed at ~/x {"access_token":"[REDACTED]"}\n',
    );
  });

  it('skips levels below the minimum', () => {
    const dir = tmp();
    const log = createLogger({ dir, level: 'warn' });
    log.debug('d');
    log.info('i');
    log.error('e');
    expect(readFileSync(join(dir, 'main.log'), 'utf8')).toMatch(/^\S+ ERROR e\n$/);
  });

  it('rotates at the size limit and keeps 5 files', () => {
    const dir = tmp();
    const log = createLogger({ dir, maxBytes: 1000, maxFiles: 5, now: NOW });
    const line = 'x'.repeat(150); // about 190 bytes a line, so 5 lines a file
    for (let i = 0; i < 60; i++) log.info(`${i} ${line}`);
    const files = readdirSync(dir).sort();
    expect(files).toEqual(['main.1.log', 'main.2.log', 'main.3.log', 'main.4.log', 'main.log']);
    for (const f of files) expect(readFileSync(join(dir, f)).length).toBeLessThanOrEqual(1000);
    expect(readFileSync(join(dir, 'main.log'), 'utf8')).toContain(' 59 ');
    expect(readFileSync(join(dir, 'main.4.log'), 'utf8')).not.toContain(' 0 x'); // oldest dropped
  });

  it('continues an existing file and counts its size', () => {
    const dir = tmp();
    writeFileSync(join(dir, 'main.log'), 'y'.repeat(950));
    createLogger({ dir, maxBytes: 1000 }).info('this line does not fit');
    expect(readdirSync(dir).sort()).toEqual(['main.1.log', 'main.log']);
  });

  it('never throws when the folder cannot be written', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const dir = tmp();
    const blocked = join(dir, 'file-not-folder');
    writeFileSync(blocked, '');
    const log = createLogger({ dir: blocked });
    expect(() => {
      log.info('one');
      log.info('two');
    }).not.toThrow();
    expect(errors).toHaveBeenCalledTimes(1); // reported once, not on every line
    errors.mockRestore();
    if (process.platform !== 'win32') chmodSync(dir, 0o700);
  });

  it('names rotated files main.log, main.1.log …', () => {
    expect([0, 1, 4].map((i) => logFileName('main', i))).toEqual(['main.log', 'main.1.log', 'main.4.log']);
  });
});
