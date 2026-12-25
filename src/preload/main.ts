// Preload for the main window: exposes the typed MainApi and nothing else.
import { contextBridge } from 'electron';
import type { MainApi } from '@shared/api';
import { invoker } from './ipcClient';

const api: MainApi = {
  app: Object.freeze({ info: invoker('app:info') }),
  log: Object.freeze({ write: invoker('log:write') }),
};

contextBridge.exposeInMainWorld('rsa', Object.freeze(api));
