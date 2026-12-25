// What each preload exposes on window.rsa. Types only. Grows as feature channels are added.
import type { IpcResult, ResponseOf } from './ipcTypes';
import type { AppContract } from './ipc';

export interface MainApi {
  readonly app: {
    readonly info: () => Promise<IpcResult<ResponseOf<AppContract, 'app:info'>>>;
  };
}

/** Widget windows get a much smaller API, scoped to their own widget (F4-T03). */
export type WidgetApi = Readonly<Record<string, never>>;
