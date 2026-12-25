// Log lines from a window reach the main log file, redacted (foundation plan §6, F2-R12).
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { launchApp } from './helpers/launch';

const JWT = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJSU0EtVEVTVC1TRUNSRVQtIn0.RSA-TEST-SECRET-signature';

test('window log lines are written to the main log, redacted', async () => {
  const launched = await launchApp();
  try {
    const { page } = launched;
    const logFile = join(launched.userData, 'logs', 'main.log');
    const start = existsSync(logFile) ? statSync(logFile).size : 0;
    const tag = `e2e-${Date.now()}`;

    const result = await page.evaluate(
      ([t, jwt]) =>
        window.rsa.log.write({
          level: 'warn',
          message: `${t} exchange failed for ${jwt} by alice@example.com`,
          fields: { idToken: 'RSA-TEST-SECRET-field', ms: 12 },
        }),
      [tag, JWT] as const,
    );
    expect(result).toEqual({ ok: true, value: null });

    await expect.poll(() => readFileSync(logFile, 'utf8').slice(start)).toContain(tag);
    const written = readFileSync(logFile, 'utf8').slice(start);
    const line = written.split('\n').find((l) => l.includes(tag)) ?? '';
    expect(line).toContain('WARN [renderer.main]');
    expect(line).toContain('exchange failed for [REDACTED] by a***@example.com');
    expect(line).toContain('"idToken":"[REDACTED]","ms":12');
    expect(written).not.toContain('RSA-TEST-SECRET-');
  } finally {
    await launched.close();
  }
});
