// Contract machinery shared by the main process and the preloads (foundation plan §3, ADR-0003).
// Type-level only apart from defineChannel/defineEvent, so preloads stay free of zod at runtime.
import type { z } from 'zod';
import type { WindowKind } from './windowKinds';

export const MAX_PAYLOAD_BYTES = 64 * 1024;

export interface ChannelSpec<Req extends z.ZodType = z.ZodType, Res extends z.ZodType = z.ZodType> {
  /** Use z.strictObject for objects so unknown fields are rejected; z.undefined() for no input. */
  readonly request: Req;
  readonly response: Res;
  /** Window types allowed to call the channel. */
  readonly allowed: readonly WindowKind[];
}

export interface EventSpec<P extends z.ZodType = z.ZodType> {
  readonly payload: P;
  /** Window types the main process may send the event to. */
  readonly to: readonly WindowKind[];
}

export interface Contract {
  readonly channels: Readonly<Record<string, ChannelSpec>>;
  readonly events: Readonly<Record<string, EventSpec>>;
}

export function defineChannel<Req extends z.ZodType, Res extends z.ZodType>(
  spec: ChannelSpec<Req, Res>,
): ChannelSpec<Req, Res> {
  return spec;
}

export function defineEvent<P extends z.ZodType>(spec: EventSpec<P>): EventSpec<P> {
  return spec;
}

/** Errors that cross IPC carry a code and a message only, never a stack trace. */
export interface IpcErrorShape {
  readonly code: string;
  readonly message: string;
}

export type IpcResult<T> =
  { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: IpcErrorShape };

/** Codes every channel can return. Feature channels add their own (for example F2's AuthErrorCode). */
export const BASE_ERROR_CODES = {
  invalidRequest: 'invalidRequest',
  internal: 'internal',
} as const;

type Channels<K extends Contract> = K['channels'];
type Events<K extends Contract> = K['events'];
export type RequestOf<K extends Contract, C extends keyof Channels<K>> = z.input<Channels<K>[C]['request']>;
export type ParsedRequestOf<K extends Contract, C extends keyof Channels<K>> = z.output<
  Channels<K>[C]['request']
>;
export type ResponseOf<K extends Contract, C extends keyof Channels<K>> = z.output<
  Channels<K>[C]['response']
>;
export type PayloadOf<K extends Contract, E extends keyof Events<K>> = z.output<Events<K>[E]['payload']>;

/** Argument list for invoking a channel: none when the request schema is z.undefined(). */
export type InvokeArgs<K extends Contract, C extends keyof Channels<K>> =
  RequestOf<K, C> extends undefined ? [] : [request: RequestOf<K, C>];
