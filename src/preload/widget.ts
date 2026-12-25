// Preload for widget windows. The scoped widget API arrives in F4-T03.
import { contextBridge } from 'electron';
import type { WidgetApi } from '@shared/api';
import { invoker } from './ipcClient';

const api: WidgetApi = {
  log: Object.freeze({ write: invoker('log:write') }),
};

contextBridge.exposeInMainWorld('rsa', Object.freeze(api));
