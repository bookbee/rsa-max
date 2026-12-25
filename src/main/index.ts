// Composition root of the main process. The startup sequence arrives in F1-T02.
import { app, ipcMain } from 'electron';
import type { BrowserWindow } from 'electron';
import { APP_NAME } from '@shared/appInfo';
import { RSA_TEST_BUILD } from '@shared/buildFlags';
import { isGoogleConfigured } from './config';
import { contract } from '@shared/ipc';
import { registerAppHandlers } from './ipc/appHandlers';
import { bindRouter } from './ipc/bindIpc';
import { createRouter } from './ipc/router';
import { createSecureWindow, loadPage, windowKindOf } from './windows/secureWindow';

// Widget IDs join the sender info in F4-T03; until then only the window type is known.
const router = createRouter(contract, {
  resolveSender: (id) => {
    const kind = windowKindOf(id);
    return kind ? { kind } : undefined;
  },
  // Replaced by the redacting logger in F0-T09. These calls never include payloads.
  log: {
    rejected: (d) => {
      console.warn('IPC request rejected', d);
    },
    handlerFailed: (d) => {
      console.error('IPC handler failed', d);
    },
    badResponse: (d) => {
      console.error('IPC handler returned an invalid response', d);
    },
  },
});
registerAppHandlers(router);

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
  .then(() => {
    bindRouter(router, ipcMain);
    return createMainWindow();
  })
  .catch((error: unknown) => {
    console.error('Startup failed', error);
    app.exit(1);
  });

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
