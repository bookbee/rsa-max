// Minimal sandboxed preload, so each window carries the same preload cost as the real app will.
const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('rsa', Object.freeze({ spike: true }));
