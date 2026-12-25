// Launches the built test app with its own empty userData folder (RSA_USER_DATA), so tests never
// touch the real profile or each other. Extra environment variables are passed through.
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { _electron as electron } from '@playwright/test';
import type { ElectronApplication, Page } from '@playwright/test';

export interface LaunchedApp {
  readonly app: ElectronApplication;
  readonly page: Page;
  readonly userData: string;
  /** Closes the app and deletes its folder (kept if keepFolder is set). */
  close(): Promise<void>;
}

export async function launchApp(
  options: { env?: Record<string, string>; keepFolder?: boolean; userData?: string } = {},
): Promise<LaunchedApp> {
  const userData = options.userData ?? mkdtempSync(join(tmpdir(), 'rsa-e2e-'));
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(process.env))
    if (value !== undefined && !key.startsWith('RSA_')) env[key] = value;
  Object.assign(env, { RSA_USER_DATA: userData }, options.env);

  const app = await electron.launch({ args: ['.'], env });
  const page = await app.firstWindow();
  await page.waitForLoadState('domcontentloaded');
  return {
    app,
    page,
    userData,
    async close() {
      await app.close();
      if (!options.keepFolder) rmSync(userData, { recursive: true, force: true, maxRetries: 3 });
    },
  };
}
