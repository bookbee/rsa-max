// The IPC contract: every channel and event, in one place (foundation plan §3, ADR-0003).
// Feature tasks add their channels here. Main and preloads both import it, so a channel cannot
// exist on one side only.
import { z } from 'zod';
import { defineChannel } from './ipcTypes';

export const LOG_MESSAGE_MAX = 1000;
export const LOG_FIELD_MAX = 500;
export const LOG_FIELDS_MAX_KEYS = 20;

const logFieldValue = z.union([z.string().max(LOG_FIELD_MAX), z.number(), z.boolean(), z.null()]);
import type { Contract } from './ipcTypes';

export const contract = {
  channels: {
    /** Name, version and platform, for the About box and the UI. */
    'app:info': defineChannel({
      request: z.undefined(),
      response: z.strictObject({
        name: z.string(),
        version: z.string(),
        platform: z.enum(['darwin', 'win32']),
      }),
      allowed: ['main'],
    }),
    /** Log lines from windows. The main process limits, redacts and writes them (foundation plan §6). */
    'log:write': defineChannel({
      request: z.strictObject({
        level: z.enum(['info', 'warn', 'error']),
        message: z.string().min(1).max(LOG_MESSAGE_MAX),
        fields: z
          .record(z.string().max(50), logFieldValue)
          .refine((f) => Object.keys(f).length <= LOG_FIELDS_MAX_KEYS, 'too many fields')
          .optional(),
      }),
      response: z.null(),
      allowed: ['main', 'widget'],
    }),
  },
  events: {},
} as const satisfies Contract;

export type AppContract = typeof contract;
export type ChannelName = keyof AppContract['channels'];
export type EventName = keyof AppContract['events'];
