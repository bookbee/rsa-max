// Preload for widget windows. F4-T03 replaces this with the scoped widget API.
import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('rsa', Object.freeze({ scaffold: true }));
