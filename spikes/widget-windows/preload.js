// Sandboxed preload: a fixed, small API per window type, like the real app (ADR-0003).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('spike', Object.freeze({
  // dashboard
  pin: (kpi, point, method) => ipcRenderer.invoke('pin', { kpi: String(kpi), point, method: String(method) }),
  log: (event, data) => ipcRenderer.send('log', { event: String(event), data }),
  // widget (the main process identifies the widget by the sender, not by an argument)
  widgetMenu: () => ipcRenderer.send('widget-menu'),
  openMain: () => ipcRenderer.send('open-main'),
  onHighlight: (cb) => ipcRenderer.on('highlight', () => cb()),
}));
