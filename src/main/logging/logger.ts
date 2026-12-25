// The app's one logger (foundation plan §6). Main process only. Every message and field is redacted
// before it is written. Files rotate: main.log plus main.1.log … main.4.log, 1 MB each.
import * as fs from 'node:fs';
import { join } from 'node:path';
import { redact, redactString } from './redact';
import type { RedactOptions } from './redact';

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
const LEVEL_ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export interface Logger {
  debug(message: string, fields?: unknown): void;
  info(message: string, fields?: unknown): void;
  warn(message: string, fields?: unknown): void;
  error(message: string, fields?: unknown): void;
  /** A logger whose lines are tagged with a scope, for example "ipc" or "storage". */
  child(scope: string): Logger;
}

export interface LoggerOptions {
  readonly dir: string;
  readonly baseName?: string;
  readonly maxBytes?: number;
  readonly maxFiles?: number;
  readonly level?: LogLevel;
  readonly homeDir?: string;
  /** Also print lines to the console (test builds). */
  readonly mirrorToConsole?: boolean;
  readonly now?: () => Date;
}

export function logFileName(baseName: string, index: number): string {
  return index === 0 ? `${baseName}.log` : `${baseName}.${index}.log`;
}

export function createLogger(options: LoggerOptions): Logger {
  const baseName = options.baseName ?? 'main';
  const maxBytes = options.maxBytes ?? 1024 * 1024;
  const maxFiles = options.maxFiles ?? 5;
  const minLevel = LEVEL_ORDER[options.level ?? 'info'];
  const now = options.now ?? (() => new Date());
  const redactOptions: RedactOptions = options.homeDir ? { homeDir: options.homeDir } : {};
  const current = join(options.dir, logFileName(baseName, 0));

  let size = -1; // unknown until the first write
  let failed = false;

  const rotate = (): void => {
    const oldest = join(options.dir, logFileName(baseName, maxFiles - 1));
    fs.rmSync(oldest, { force: true });
    for (let i = maxFiles - 2; i >= 0; i--) {
      const from = join(options.dir, logFileName(baseName, i));
      if (fs.existsSync(from)) fs.renameSync(from, join(options.dir, logFileName(baseName, i + 1)));
    }
    size = 0;
  };

  const write = (level: LogLevel, scope: string | null, message: string, fields: unknown): void => {
    if (LEVEL_ORDER[level] < minLevel) return;
    let line: string;
    try {
      const safeFields = fields === undefined ? '' : ` ${JSON.stringify(redact(fields, redactOptions))}`;
      const tag = scope ? ` [${scope}]` : '';
      line = `${now().toISOString()} ${level.toUpperCase()}${tag} ${redactString(message, redactOptions)}${safeFields}\n`;
    } catch {
      line = `${now().toISOString()} ERROR [logger] could not format a log line\n`;
    }
    if (options.mirrorToConsole) {
      (level === 'error' ? console.error : level === 'warn' ? console.warn : console.log)(line.trimEnd());
    }
    try {
      if (size < 0) {
        fs.mkdirSync(options.dir, { recursive: true });
        size = fs.existsSync(current) ? fs.statSync(current).size : 0;
      }
      const bytes = Buffer.byteLength(line, 'utf8');
      if (size > 0 && size + bytes > maxBytes) rotate();
      fs.appendFileSync(current, line, { encoding: 'utf8', mode: 0o600 });
      size += bytes;
      failed = false;
    } catch {
      // Logging must never break the app. Report the first failure in a row on the console only.
      if (!failed) console.error('RSA-max: could not write the log file');
      failed = true;
      size = -1;
    }
  };

  const make = (scope: string | null): Logger => ({
    debug: (m, f) => {
      write('debug', scope, m, f);
    },
    info: (m, f) => {
      write('info', scope, m, f);
    },
    warn: (m, f) => {
      write('warn', scope, m, f);
    },
    error: (m, f) => {
      write('error', scope, m, f);
    },
    child: (s) => make(scope ? `${scope}.${s}` : s),
  });
  return make(null);
}

/** A logger that discards everything, for tests and before the real one exists. */
export const silentLogger: Logger = {
  debug: () => undefined,
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
  child: () => silentLogger,
};
