// IPC router (foundation plan §3, ADR-0003). Pure: no Electron imports, so it is unit-tested directly.
// Every request passes four checks before its handler runs:
//   1. the channel is known and has a handler;
//   2. the sender's window type may call it (the type comes from the main process, never the page);
//   3. the payload is at most 64 KB (checked before parsing, so oversized input costs nothing);
//   4. the request matches the channel's strict schema.
// Responses are checked against their schema too, so a handler cannot leak extra fields.
import { BASE_ERROR_CODES, MAX_PAYLOAD_BYTES } from '@shared/ipcTypes';
import type { Contract, IpcResult, ParsedRequestOf, ResponseOf } from '@shared/ipcTypes';
import type { WindowKind } from '@shared/windowKinds';

/** Who sent a request, as the main process knows it. */
export interface SenderInfo {
  readonly kind: WindowKind;
  /** Set for widget windows only, from the main process's own map (F4-R16). */
  readonly widgetId?: string;
}

export interface HandlerContext {
  readonly sender: SenderInfo;
}

/** Throw from a handler to return a specific error code to the page. */
export class IpcError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'IpcError';
  }
}

export type RejectReason =
  | 'unknownChannel'
  | 'senderNotAllowed'
  | 'tooManyArguments'
  | 'notSerialisable'
  | 'tooLarge'
  | 'schemaMismatch';

/** Log hooks. Never given the payload, only names, reasons and sizes. */
export interface RouterLog {
  rejected(details: {
    channel: string;
    reason: RejectReason;
    senderKind?: WindowKind;
    detail?: string;
  }): void;
  handlerFailed(details: { channel: string; errorName: string }): void;
  badResponse(details: { channel: string; issues: string }): void;
}

export type Handler<K extends Contract, C extends keyof K['channels'] & string> = (
  request: ParsedRequestOf<K, C>,
  context: HandlerContext,
) => ResponseOf<K, C> | Promise<ResponseOf<K, C>>;

export interface RouterDeps {
  /** Looks up a sender by its webContents id. Undefined for anything the factory did not create. */
  readonly resolveSender: (webContentsId: number) => SenderInfo | undefined;
  readonly log: RouterLog;
}

const INVALID: IpcResult<never> = Object.freeze({
  ok: false,
  error: Object.freeze({ code: BASE_ERROR_CODES.invalidRequest, message: 'The request was not valid.' }),
});
const INTERNAL: IpcResult<never> = Object.freeze({
  ok: false,
  error: Object.freeze({ code: BASE_ERROR_CODES.internal, message: 'Something went wrong.' }),
});

export interface Router<K extends Contract> {
  register<C extends keyof K['channels'] & string>(channel: C, handler: Handler<K, C>): void;
  dispatch(channel: string, senderId: number, args: readonly unknown[]): Promise<IpcResult<unknown>>;
  registeredChannels(): string[];
}

export function createRouter<K extends Contract>(contract: K, deps: RouterDeps): Router<K> {
  const handlers = new Map<string, (request: unknown, context: HandlerContext) => unknown>();

  return {
    register(channel, handler) {
      if (!Object.hasOwn(contract.channels, channel)) throw new Error(`Channel not in contract: ${channel}`);
      if (handlers.has(channel)) throw new Error(`Handler already registered: ${channel}`);
      handlers.set(channel, handler as (request: unknown, context: HandlerContext) => unknown);
    },

    registeredChannels() {
      return [...handlers.keys()];
    },

    async dispatch(channel, senderId, args) {
      // 1. Known channel with a handler.
      const spec = Object.hasOwn(contract.channels, channel) ? contract.channels[channel] : undefined;
      const handler = handlers.get(channel);
      if (!spec || !handler) {
        deps.log.rejected({ channel, reason: 'unknownChannel' });
        return INVALID;
      }

      // 2. Sender's window type, as recorded by the main process.
      const sender = deps.resolveSender(senderId);
      if (!sender || !spec.allowed.includes(sender.kind)) {
        deps.log.rejected({
          channel,
          reason: 'senderNotAllowed',
          ...(sender ? { senderKind: sender.kind } : {}),
        });
        return INVALID;
      }

      // 3. One argument at most, serialisable, and at most 64 KB.
      if (args.length > 1) {
        deps.log.rejected({ channel, reason: 'tooManyArguments', senderKind: sender.kind });
        return INVALID;
      }
      const raw = args[0];
      const size = payloadBytes(raw);
      if (size === null) {
        deps.log.rejected({ channel, reason: 'notSerialisable', senderKind: sender.kind });
        return INVALID;
      }
      if (size > MAX_PAYLOAD_BYTES) {
        deps.log.rejected({ channel, reason: 'tooLarge', senderKind: sender.kind, detail: `${size} bytes` });
        return INVALID;
      }

      // 4. Strict schema.
      const parsed = spec.request.safeParse(raw);
      if (!parsed.success) {
        // Issue codes and paths only: messages can echo field names the page chose.
        const issues = parsed.error.issues.map((i) => `${i.code}@${i.path.join('.') || '(root)'}`).join(', ');
        deps.log.rejected({ channel, reason: 'schemaMismatch', senderKind: sender.kind, detail: issues });
        return INVALID;
      }

      let result: unknown;
      try {
        result = await handler(parsed.data, { sender });
      } catch (error) {
        if (error instanceof IpcError)
          return { ok: false, error: { code: error.code, message: error.message } };
        deps.log.handlerFailed({ channel, errorName: error instanceof Error ? error.name : typeof error });
        return INTERNAL;
      }

      const checked = spec.response.safeParse(result);
      if (!checked.success) {
        const issues = checked.error.issues
          .map((i) => `${i.code}@${i.path.join('.') || '(root)'}`)
          .join(', ');
        deps.log.badResponse({ channel, issues });
        return INTERNAL;
      }
      return { ok: true, value: checked.data };
    },
  };
}

/** UTF-8 size of the JSON form, or null if it cannot be represented as JSON. */
export function payloadBytes(value: unknown): number | null {
  try {
    const json = JSON.stringify(value === undefined ? null : value);
    return Buffer.byteLength(json, 'utf8');
  } catch {
    return null;
  }
}
