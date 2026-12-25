// The only way to create a window (foundation plan §4, F1-R13).
import { join } from 'node:path';
import { app, BrowserWindow, session, shell } from 'electron';
import type { BrowserWindowConstructorOptions, WebContents } from 'electron';
import { isAllowedExternalUrl, isAppPage } from './security';
import type { AppPageSource } from './security';
import type { WindowKind } from '@shared/windowKinds';
import { linkPolicy } from './linkPolicy';
import { silentLogger } from '../logging/logger';
import type { Logger } from '../logging/logger';

export type { WindowKind };

const PRELOADS: Record<WindowKind, string | null> = {
  main: 'main.js',
  widget: 'widget.js',
  splash: null,
};

/** Options a caller may set. webPreferences are fixed by the factory and cannot be passed. */
export type SecureWindowOptions = Omit<BrowserWindowConstructorOptions, 'webPreferences'>;

const kinds = new Map<number, WindowKind>();

/** The window type of a sender, filled in only by this factory. Used by the IPC router (F0-T07). */
export function windowKindOf(webContentsId: number): WindowKind | undefined {
  return kinds.get(webContentsId);
}

export function pageSource(): AppPageSource {
  const devServer = process.env['ELECTRON_RENDERER_URL'];
  return {
    devServerOrigin: !app.isPackaged && devServer ? devServer : null,
    rendererDir: join(__dirname, '../renderer'),
  };
}

export async function loadPage(win: BrowserWindow, page: WindowKind): Promise<void> {
  const source = pageSource();
  if (source.devServerOrigin !== null) await win.loadURL(`${source.devServerOrigin}/${page}/index.html`);
  else await win.loadFile(join(source.rendererDir, page, 'index.html'));
}

export function createSecureWindow(kind: WindowKind, options: SecureWindowOptions = {}): BrowserWindow {
  installAppGuards();
  const preload = PRELOADS[kind];
  const win = new BrowserWindow({
    ...options,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      nodeIntegrationInWorker: false,
      nodeIntegrationInSubFrames: false,
      webSecurity: true,
      allowRunningInsecureContent: false,
      experimentalFeatures: false,
      webviewTag: false,
      navigateOnDragDrop: false,
      // Off: on Windows the spellchecker downloads dictionaries from Google's servers.
      spellcheck: false,
      devTools: !app.isPackaged,
      ...(preload ? { preload: join(__dirname, '../preload', preload) } : {}),
    },
  });
  const id = win.webContents.id;
  kinds.set(id, kind);
  win.webContents.once('destroyed', () => kinds.delete(id));
  return win;
}

let guardsInstalled = false;
let log: Logger = silentLogger;

/** Called once at startup so window guards can log. */
export function setWindowLogger(logger: Logger): void {
  log = logger;
}

/** App-wide guards, applied to every web contents, including any not made by the factory. */
export function installAppGuards(): void {
  if (guardsInstalled) return;
  guardsInstalled = true;

  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_wc, _permission, callback) => {
    callback(false);
  });
  ses.setPermissionCheckHandler(() => false);
  ses.setDevicePermissionHandler(() => false);

  app.on('web-contents-created', (_event, contents) => {
    guardWebContents(contents);
  });
}

function openIfAllowed(url: string): void {
  if (isAllowedExternalUrl(url, linkPolicy)) {
    shell.openExternal(url).catch((error: unknown) => {
      log.error('Could not open external link', {
        errorName: error instanceof Error ? error.name : typeof error,
      });
    });
  } else {
    // Do not log the URL itself: it could carry personal data.
    log.warn('Blocked a link that is not on the allow-list');
  }
}

/** Any error while checking counts as "not allowed", so a navigation is never let through by mistake. */
function isAllowedAppPage(url: string): boolean {
  try {
    return isAppPage(url, pageSource());
  } catch {
    return false;
  }
}

function guardWebContents(contents: WebContents): void {
  contents.on('will-navigate', (event, url) => {
    if (isAllowedAppPage(url)) return;
    event.preventDefault();
    openIfAllowed(url);
  });
  contents.on('will-redirect', (event, url) => {
    if (!isAllowedAppPage(url)) event.preventDefault();
  });
  contents.on('will-attach-webview', (event) => {
    event.preventDefault();
  });
  contents.setWindowOpenHandler(({ url }) => {
    openIfAllowed(url);
    return { action: 'deny' };
  });
}
