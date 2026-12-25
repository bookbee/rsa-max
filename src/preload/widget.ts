// Preload for widget windows. The scoped widget API arrives in F4-T03.
import { contextBridge } from 'electron';
import type { WidgetApi } from '@shared/api';

const api: WidgetApi = {};

contextBridge.exposeInMainWorld('rsa', Object.freeze(api));
