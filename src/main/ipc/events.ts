// Sending typed events from main to windows (foundation plan §3). Pure apart from the target interface.
import type { Contract, PayloadOf } from '@shared/ipcTypes';
import type { WindowKind } from '@shared/windowKinds';

export interface EventTarget {
  readonly id: number;
  send(channel: string, payload: unknown): void;
}

export interface EventSender<K extends Contract> {
  send<E extends keyof K['events'] & string>(target: EventTarget, event: E, payload: PayloadOf<K, E>): void;
}

/** Throws on a window type the event is not for, or an invalid payload: both are programming errors. */
export function createEventSender<K extends Contract>(
  contract: K,
  kindOf: (webContentsId: number) => WindowKind | undefined,
): EventSender<K> {
  return {
    send(target, event, payload) {
      const spec = Object.hasOwn(contract.events, event) ? contract.events[event] : undefined;
      if (!spec) throw new Error(`Event not in contract: ${event}`);
      const kind = kindOf(target.id);
      if (!kind || !spec.to.includes(kind))
        throw new Error(`Event ${event} is not for window type ${kind ?? 'unknown'}`);
      const parsed = spec.payload.safeParse(payload);
      if (!parsed.success) throw new Error(`Invalid payload for event ${event}`);
      target.send(event, parsed.data);
    },
  };
}
