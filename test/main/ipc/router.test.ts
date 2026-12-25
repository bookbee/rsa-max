import { beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createRouter, IpcError, payloadBytes } from '../../../src/main/ipc/router';
import type { RouterLog, SenderInfo } from '../../../src/main/ipc/router';
import { createEventSender } from '../../../src/main/ipc/events';
import { defineChannel, defineEvent, MAX_PAYLOAD_BYTES } from '../../../src/shared/ipcTypes';
import type { Contract } from '../../../src/shared/ipcTypes';

const testContract = {
  channels: {
    'test:echo': defineChannel({
      request: z.strictObject({ text: z.string() }),
      response: z.strictObject({ text: z.string() }),
      allowed: ['main'],
    }),
    'test:whoami': defineChannel({
      request: z.undefined(),
      response: z.strictObject({ kind: z.string(), widgetId: z.string().nullable() }),
      allowed: ['main', 'widget'],
    }),
    'test:fails': defineChannel({
      request: z.strictObject({ how: z.enum(['ipcError', 'error', 'string']) }),
      response: z.strictObject({}),
      allowed: ['main'],
    }),
    'test:leaky': defineChannel({
      request: z.undefined(),
      response: z.strictObject({ name: z.string() }),
      allowed: ['main'],
    }),
    'test:unregistered': defineChannel({ request: z.undefined(), response: z.null(), allowed: ['main'] }),
  },
  events: {
    'event:test:tick': defineEvent({ payload: z.strictObject({ n: z.number() }), to: ['widget'] }),
  },
} as const satisfies Contract;

const MAIN_ID = 1;
const WIDGET_ID = 2;
const SPLASH_ID = 3;
const senders = new Map<number, SenderInfo>([
  [MAIN_ID, { kind: 'main' }],
  [WIDGET_ID, { kind: 'widget', widgetId: 'w-own' }],
  [SPLASH_ID, { kind: 'splash' }],
]);

const SECRET = 'RSA-TEST-SECRET-router';
let log: {
  rejected: ReturnType<typeof vi.fn<RouterLog['rejected']>>;
  handlerFailed: ReturnType<typeof vi.fn<RouterLog['handlerFailed']>>;
  badResponse: ReturnType<typeof vi.fn<RouterLog['badResponse']>>;
};

function setup() {
  log = {
    rejected: vi.fn<RouterLog['rejected']>(),
    handlerFailed: vi.fn<RouterLog['handlerFailed']>(),
    badResponse: vi.fn<RouterLog['badResponse']>(),
  };
  const router = createRouter(testContract, { resolveSender: (id) => senders.get(id), log });
  router.register('test:echo', (req) => ({ text: req.text }));
  router.register('test:whoami', (_req, ctx) => ({
    kind: ctx.sender.kind,
    widgetId: ctx.sender.widgetId ?? null,
  }));
  router.register('test:fails', (req) => {
    if (req.how === 'ipcError') throw new IpcError('domainNotAllowed', 'Use your company account.');
    if (req.how === 'error') throw new Error(`database exploded with ${SECRET}`);
    // eslint-disable-next-line @typescript-eslint/only-throw-error -- testing a non-Error throw
    throw SECRET;
  });
  // Returns a field the schema does not allow, as a handler accidentally leaking a token would.
  router.register('test:leaky', () => ({ name: 'ok', token: SECRET }) as unknown as { name: string });
  return router;
}

const invalid = { ok: false, error: { code: 'invalidRequest', message: 'The request was not valid.' } };
let router: ReturnType<typeof setup>;
beforeEach(() => {
  router = setup();
});

describe('router: the four plan cases', () => {
  it('accepts a valid request', async () => {
    expect(await router.dispatch('test:echo', MAIN_ID, [{ text: 'hi' }])).toEqual({
      ok: true,
      value: { text: 'hi' },
    });
  });

  it('rejects an unknown field', async () => {
    expect(await router.dispatch('test:echo', MAIN_ID, [{ text: 'hi', extra: 1 }])).toEqual(invalid);
    expect(log.rejected).toHaveBeenCalledWith(expect.objectContaining({ reason: 'schemaMismatch' }));
  });

  it('rejects a wrongly typed field', async () => {
    expect(await router.dispatch('test:echo', MAIN_ID, [{ text: 42 }])).toEqual(invalid);
  });

  it('rejects a window type that may not call the channel', async () => {
    expect(await router.dispatch('test:echo', WIDGET_ID, [{ text: 'hi' }])).toEqual(invalid);
    expect(await router.dispatch('test:echo', SPLASH_ID, [{ text: 'hi' }])).toEqual(invalid);
    expect(log.rejected).toHaveBeenCalledWith(
      expect.objectContaining({ reason: 'senderNotAllowed', senderKind: 'widget' }),
    );
  });
});

describe('router: other checks', () => {
  it('rejects a sender the factory did not create', async () => {
    expect(await router.dispatch('test:echo', 999, [{ text: 'hi' }])).toEqual(invalid);
  });

  it('rejects unknown and unregistered channels, and inherited property names', async () => {
    expect(await router.dispatch('test:nope', MAIN_ID, [])).toEqual(invalid);
    expect(await router.dispatch('test:unregistered', MAIN_ID, [])).toEqual(invalid);
    expect(await router.dispatch('toString', MAIN_ID, [])).toEqual(invalid);
    expect(await router.dispatch('__proto__', MAIN_ID, [])).toEqual(invalid);
  });

  it('accepts a payload at exactly 64 KB and rejects one byte more, before parsing', async () => {
    const overhead = payloadBytes({ text: '' }) ?? 0;
    const atLimit = { text: 'a'.repeat(MAX_PAYLOAD_BYTES - overhead) };
    expect(payloadBytes(atLimit)).toBe(MAX_PAYLOAD_BYTES);
    expect((await router.dispatch('test:echo', MAIN_ID, [atLimit])).ok).toBe(true);
    const over = { text: 'a'.repeat(MAX_PAYLOAD_BYTES - overhead + 1) };
    expect(await router.dispatch('test:echo', MAIN_ID, [over])).toEqual(invalid);
    expect(log.rejected).toHaveBeenLastCalledWith(expect.objectContaining({ reason: 'tooLarge' }));
  });

  it('counts bytes, not characters', () => {
    expect(payloadBytes('é')).toBe(4); // "é" in quotes: 1 + 2 + 1
  });

  it('rejects extra arguments and unserialisable input', async () => {
    expect(await router.dispatch('test:echo', MAIN_ID, [{ text: 'a' }, { text: 'b' }])).toEqual(invalid);
    expect(await router.dispatch('test:echo', MAIN_ID, [{ text: 10n }])).toEqual(invalid);
    expect(log.rejected).toHaveBeenLastCalledWith(expect.objectContaining({ reason: 'notSerialisable' }));
  });

  it('requires no argument for channels without input', async () => {
    expect((await router.dispatch('test:whoami', MAIN_ID, [])).ok).toBe(true);
    expect(await router.dispatch('test:whoami', MAIN_ID, [{}])).toEqual(invalid);
  });
});

describe('router: sender context', () => {
  it('gives the widget ID from the main-process map, never from the request', async () => {
    expect(await router.dispatch('test:whoami', WIDGET_ID, [])).toEqual({
      ok: true,
      value: { kind: 'widget', widgetId: 'w-own' },
    });
    // A page naming another widget is rejected as an unknown field.
    expect(await router.dispatch('test:whoami', WIDGET_ID, [{ widgetId: 'w-other' }])).toEqual(invalid);
  });
});

describe('router: errors and responses', () => {
  it('passes an IpcError code and message through', async () => {
    expect(await router.dispatch('test:fails', MAIN_ID, [{ how: 'ipcError' }])).toEqual({
      ok: false,
      error: { code: 'domainNotAllowed', message: 'Use your company account.' },
    });
  });

  it('hides other errors behind a generic internal error', async () => {
    for (const how of ['error', 'string'] as const) {
      const result = await router.dispatch('test:fails', MAIN_ID, [{ how }]);
      expect(result).toEqual({ ok: false, error: { code: 'internal', message: 'Something went wrong.' } });
      expect(JSON.stringify(result)).not.toContain(SECRET);
    }
    expect(log.handlerFailed).toHaveBeenCalledWith({ channel: 'test:fails', errorName: 'Error' });
  });

  it('refuses a response with fields outside its schema', async () => {
    const result = await router.dispatch('test:leaky', MAIN_ID, []);
    expect(result).toEqual({ ok: false, error: { code: 'internal', message: 'Something went wrong.' } });
    expect(JSON.stringify(result)).not.toContain(SECRET);
    expect(log.badResponse).toHaveBeenCalledTimes(1);
  });

  it('never logs payloads or error messages', async () => {
    await router.dispatch('test:echo', MAIN_ID, [{ text: SECRET, [SECRET]: 1 }]);
    await router.dispatch('test:echo', WIDGET_ID, [{ text: SECRET }]);
    await router.dispatch('test:echo', MAIN_ID, [{ text: SECRET.repeat(5000) }]);
    await router.dispatch('test:fails', MAIN_ID, [{ how: 'error' }]);
    await router.dispatch('test:leaky', MAIN_ID, []);
    const logged = JSON.stringify([
      log.rejected.mock.calls,
      log.handlerFailed.mock.calls,
      log.badResponse.mock.calls,
    ]);
    expect(logged).not.toContain(SECRET);
  });
});

describe('router: registration', () => {
  it('refuses channels outside the contract and duplicate handlers', () => {
    expect(() => {
      // @ts-expect-error -- not in the contract
      router.register('test:nope', () => null);
    }).toThrow(/not in contract/);
    expect(() => {
      router.register('test:echo', (req) => req);
    }).toThrow(/already registered/);
  });
});

describe('event sender', () => {
  const kindOf = (id: number) => senders.get(id)?.kind;
  const events = createEventSender(testContract, kindOf);
  const target = (id: number) => ({ id, send: vi.fn() });

  it('sends a valid payload to an allowed window type', () => {
    const t = target(WIDGET_ID);
    events.send(t, 'event:test:tick', { n: 1 });
    expect(t.send).toHaveBeenCalledWith('event:test:tick', { n: 1 });
  });

  it('refuses other window types and invalid payloads', () => {
    expect(() => {
      events.send(target(MAIN_ID), 'event:test:tick', { n: 1 });
    }).toThrow(/not for window type main/);
    expect(() => {
      events.send(target(WIDGET_ID), 'event:test:tick', { n: 'x' } as unknown as { n: number });
    }).toThrow(/Invalid payload/);
  });
});
