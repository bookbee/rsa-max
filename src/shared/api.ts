// What each preload exposes on window.rsa. Types only. Grows as feature channels are added.
import type { IpcResult, RequestOf, ResponseOf } from './ipcTypes';
import type { AppContract } from './ipc';

export interface MainApi {
  readonly app: {
    readonly info: () => Promise<IpcResult<ResponseOf<AppContract, 'app:info'>>>;
  };
  readonly log: LogApi;
}

export interface LogApi {
  readonly write: (entry: RequestOf<AppContract, 'log:write'>) => Promise<IpcResult<null>>;
}

/** Widget windows get a much smaller API, scoped to their own widget (F4-T03). */
export interface WidgetApi {
  readonly log: LogApi;
}
