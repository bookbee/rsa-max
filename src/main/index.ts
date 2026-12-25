// Composition root of the main process. The startup sequence arrives in F1-T02.
import { app } from 'electron';
import type { BrowserWindow } from 'electron';
import { APP_NAME } from '@shared/appInfo';
import { RSA_TEST_BUILD } from '@shared/buildFlags';
import { isGoogleConfigured } from './config';
import { createSecureWindow, loadPage } from './windows/secureWindow';

async function createMainWindow(): Promise<BrowserWindow> {
  const win = createSecureWindow('main', { width: 1200, height: 800, title: APP_NAME, show: false });
  win.once('ready-to-show', () => {
    win.show();
  });
  await loadPage(win, 'main');
  return win;
}

// Replaced by the redacting logger in F0-T09. Logs no configuration values.
console.info(
  `${APP_NAME}: ${RSA_TEST_BUILD ? 'test' : 'production'} build, Google sign-in ${isGoogleConfigured() ? 'configured' : 'not configured'}`,
);

app
  .whenReady()
  .then(createMainWindow)
  .catch((error: unknown) => {
    console.error('Startup failed', error);
    app.exit(1);
  });

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
