// Typed helpers for the preloads. They expose one function per channel, never ipcRenderer itself,
// and never pass the IpcRendererEvent (which carries the sender) to the page.
import { ipcRenderer } from 'electron';
import type { IpcResult, InvokeArgs, PayloadOf, ResponseOf } from '@shared/ipcTypes';
import type { AppContract, ChannelName, EventName } from '@shared/ipc';

export function invoker<C extends ChannelName>(
  channel: C,
): (...args: InvokeArgs<AppContract, C>) => Promise<IpcResult<ResponseOf<AppContract, C>>> {
  return (...args) => ipcRenderer.invoke(channel, ...args) as Promise<IpcResult<ResponseOf<AppContract, C>>>;
}

export function subscriber<E extends EventName>(
  event: E,
): (callback: (payload: PayloadOf<AppContract, E>) => void) => () => void {
  return (callback) => {
    const listener = (_event: unknown, payload: PayloadOf<AppContract, E>): void => {
      callback(payload);
    };
    ipcRenderer.on(event, listener);
    return () => {
      ipcRenderer.removeListener(event, listener);
    };
  };
}
