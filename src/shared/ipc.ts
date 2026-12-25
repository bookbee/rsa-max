// The IPC contract: every channel and event, in one place (foundation plan §3, ADR-0003).
// Feature tasks add their channels here. Main and preloads both import it, so a channel cannot
// exist on one side only.
import { z } from 'zod';
import { defineChannel } from './ipcTypes';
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
  },
  events: {},
} as const satisfies Contract;

export type AppContract = typeof contract;
export type ChannelName = keyof AppContract['channels'];
export type EventName = keyof AppContract['events'];
