// Preload for the main window. F0-T07 replaces this with the typed IPC API.
import { contextBridge } from 'electron';

contextBridge.exposeInMainWorld('rsa', Object.freeze({ scaffold: true }));
