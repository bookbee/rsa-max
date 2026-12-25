// Connects the pure router to Electron's ipcMain.
import type { IpcMain, IpcMainInvokeEvent } from 'electron';
import { BASE_ERROR_CODES } from '@shared/ipcTypes';
import type { Contract, IpcResult } from '@shared/ipcTypes';
import type { Router } from './router';

const SUBFRAME_REJECTED: IpcResult<never> = Object.freeze({
  ok: false,
  error: Object.freeze({ code: BASE_ERROR_CODES.invalidRequest, message: 'The request was not valid.' }),
});

/** Only a window's top-level page may call the backend, never a subframe. */
export function isFromMainFrame(event: IpcMainInvokeEvent): boolean {
  const frame = event.senderFrame;
  const main = event.sender.mainFrame;
  return frame !== null && frame.processId === main.processId && frame.routingId === main.routingId;
}

export function bindRouter<K extends Contract>(router: Router<K>, ipcMain: IpcMain): void {
  for (const channel of router.registeredChannels()) {
    ipcMain.handle(channel, (event, ...args: unknown[]) => {
      if (!isFromMainFrame(event)) return SUBFRAME_REJECTED;
      return router.dispatch(channel, event.sender.id, args);
    });
  }
}
