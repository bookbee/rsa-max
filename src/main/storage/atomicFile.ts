// Atomic JSON files (foundation plan §5): write <file>.tmp, flush it to disk, then rename over <file>.
// A crash at any point leaves either the old file or the new one, never half of one.
import { promises as fsp } from 'node:fs';
import * as fs from 'node:fs';

/** Windows can briefly lock a file (antivirus, indexer): retry the rename a few times. */
const RENAME_RETRY_CODES = new Set(['EPERM', 'EACCES', 'EBUSY']);
const RENAME_ATTEMPTS = 5;
const RENAME_DELAY_MS = 40;

export function tempPathFor(file: string): string {
  return `${file}.tmp`;
}

export async function writeJsonAtomic(file: string, data: unknown): Promise<void> {
  const tmp = tempPathFor(file);
  const handle = await fsp.open(tmp, 'w', 0o600);
  try {
    await handle.writeFile(`${JSON.stringify(data, null, 2)}\n`, 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
  await renameWithRetry(tmp, file);
}

/** For the last save on quit, where waiting on a promise is not possible. */
export function writeJsonAtomicSync(file: string, data: unknown): void {
  const tmp = tempPathFor(file);
  const fd = fs.openSync(tmp, 'w', 0o600);
  try {
    fs.writeFileSync(fd, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  for (let attempt = 1; ; attempt++) {
    try {
      fs.renameSync(tmp, file);
      return;
    } catch (error) {
      if (attempt >= RENAME_ATTEMPTS || !isRetryable(error)) throw error;
      // Synchronous wait: only reached on Windows lock contention during quit.
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, RENAME_DELAY_MS);
    }
  }
}

async function renameWithRetry(from: string, to: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await fsp.rename(from, to);
      return;
    } catch (error) {
      if (attempt >= RENAME_ATTEMPTS || !isRetryable(error)) throw error;
      await new Promise((resolve) => setTimeout(resolve, RENAME_DELAY_MS * attempt));
    }
  }
}

function isRetryable(error: unknown): boolean {
  return error instanceof Error && 'code' in error && RENAME_RETRY_CODES.has(String(error.code));
}
