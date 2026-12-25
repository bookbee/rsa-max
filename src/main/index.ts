// Composition root of the main process. The startup sequence arrives in F1-T02.
import { homedir } from 'node:os';
import { join } from 'node:path';
import { app, ipcMain } from 'electron';
import type { BrowserWindow } from 'electron';
import { APP_NAME } from '@shared/appInfo';
import { RSA_TEST_BUILD } from '@shared/buildFlags';
import { contract } from '@shared/ipc';
import { createOffsetClock, systemClock } from './app/clock';
import { describeControls, readDemoControls, readTestControls } from './app/testControls';
import { isGoogleConfigured } from './config';
import { registerAppHandlers } from './ipc/appHandlers';
import { bindRouter } from './ipc/bindIpc';
import { createRouter } from './ipc/router';
import { createLogger } from './logging/logger';
import { registerRendererLog } from './logging/rendererLog';
import { createSecureWindow, loadPage, setWindowLogger, windowKindOf } from './windows/secureWindow';

// Sandbox every renderer by default, on top of each window's own sandbox setting (F1-R13).
app.enableSandbox();

// Launch switches (foundation plan §8). Test builds read all of them; production builds only the
// demo scenario, and the bundler drops readTestControls from them.
const testControls = RSA_TEST_BUILD ? readTestControls(process.env, Date.now()) : null;
const controls = testControls ?? readDemoControls(process.env);

// Must run before anything reads a path (the logger included), so test runs touch only their folder.
if (testControls?.userDataDir) {
  const dir = testControls.userDataDir;
  app.setPath('userData', dir);
  app.setPath('sessionData', dir);
  app.setPath('logs', join(dir, 'logs'));
  app.setPath('crashDumps', join(dir, 'crashDumps'));
}

/** The app's clock. Feature modules receive it; test builds can shift it (foundation plan §8). */
export const clock = testControls?.clockOffsetMs
  ? createOffsetClock(testControls.clockOffsetMs)
  : systemClock;

const logger = createLogger({
  dir: app.getPath('logs'),
  homeDir: homedir(),
  level: RSA_TEST_BUILD ? 'debug' : 'info',
  mirrorToConsole: RSA_TEST_BUILD,
});
const ipcLog = logger.child('ipc');
setWindowLogger(logger.child('windows'));

// Widget IDs join the sender info in F4-T03; until then only the window type is known.
const router = createRouter(contract, {
  resolveSender: (id) => {
    const kind = windowKindOf(id);
    return kind ? { kind } : undefined;
  },
  log: {
    rejected: (d) => {
      ipcLog.warn('Request rejected', d);
    },
    handlerFailed: (d) => {
      ipcLog.error('Handler failed', d);
    },
    badResponse: (d) => {
      ipcLog.error('Handler returned an invalid response', d);
    },
  },
});
registerAppHandlers(router);
registerRendererLog(router, logger);

async function createMainWindow(): Promise<BrowserWindow> {
  const win = createSecureWindow('main', { width: 1200, height: 800, title: APP_NAME, show: false });
  win.once('ready-to-show', () => {
    win.show();
  });
  await loadPage(win, 'main');
  return win;
}

logger.info('Starting', {
  version: app.getVersion(),
  build: RSA_TEST_BUILD ? 'test' : 'production',
  platform: process.platform,
  googleSignIn: isGoogleConfigured() ? 'configured' : 'not configured',
  appTime: clock.now().toISOString(),
  ...describeControls(controls),
});
for (const warning of controls.warnings) logger.warn('Launch setting ignored', { warning });

app
  .whenReady()
  .then(() => {
    bindRouter(router, ipcMain);
    return createMainWindow();
  })
  .catch((error: unknown) => {
    logger.error('Startup failed', error);
    app.exit(1);
  });

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
