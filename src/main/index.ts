// Composition root of the main process. F0-T02 scaffold: one placeholder window.
// The secure window factory (F0-T06) and the startup sequence (F1-T02) replace this.
import { join } from 'node:path';
import { app, BrowserWindow } from 'electron';
import { APP_NAME } from '@shared/appInfo';
import { RSA_TEST_BUILD } from '@shared/buildFlags';
import { isGoogleConfigured } from './config';

function rendererUrl(page: 'main' | 'widget' | 'splash'): { url: string } | { file: string } {
  const devServer = process.env['ELECTRON_RENDERER_URL'];
  if (!app.isPackaged && devServer) return { url: `${devServer}/${page}/index.html` };
  return { file: join(__dirname, `../renderer/${page}/index.html`) };
}

async function createMainWindow(): Promise<BrowserWindow> {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: APP_NAME,
    show: false,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      preload: join(__dirname, '../preload/main.js'),
    },
  });
  win.once('ready-to-show', () => {
    win.show();
  });
  const target = rendererUrl('main');
  if ('url' in target) await win.loadURL(target.url);
  else await win.loadFile(target.file);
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
