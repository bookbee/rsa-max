import { describe, expect, it, vi } from 'vitest';
import { contract } from '../../../src/shared/ipc';
import { createRouter } from '../../../src/main/ipc/router';
import { createRateLimiter, registerRendererLog } from '../../../src/main/logging/rendererLog';
import type { Logger } from '../../../src/main/logging/logger';

function fakeLogger() {
  const lines: { scope: string; level: string; message: string; fields: unknown }[] = [];
  const make = (scope: string): Logger => ({
    debug: (message, fields) => lines.push({ scope, level: 'debug', message, fields }),
    info: (message, fields) => lines.push({ scope, level: 'info', message, fields }),
    warn: (message, fields) => lines.push({ scope, level: 'warn', message, fields }),
    error: (message, fields) => lines.push({ scope, level: 'error', message, fields }),
    child: (s) => make(scope ? `${scope}.${s}` : s),
  });
  return { logger: make(''), lines };
}

function setup() {
  const { logger, lines } = fakeLogger();
  let t = 0;
  const router = createRouter(contract, {
    resolveSender: (id) =>
      id === 1 ? { kind: 'main' } : id === 2 ? { kind: 'widget', widgetId: 'w1' } : { kind: 'splash' },
    log: { rejected: vi.fn(), handlerFailed: vi.fn(), badResponse: vi.fn() },
  });
  registerRendererLog(router, logger, () => t);
  return { router, lines, advance: (ms: number) => (t += ms) };
}

describe('log:write', () => {
  it('writes lines from main and widget windows with their scope', async () => {
    const { router, lines } = setup();
    expect(
      await router.dispatch('log:write', 1, [{ level: 'warn', message: 'slow chart', fields: { ms: 900 } }]),
    ).toEqual({
      ok: true,
      value: null,
    });
    await router.dispatch('log:write', 2, [{ level: 'error', message: 'render failed' }]);
    expect(lines).toEqual([
      { scope: 'renderer.main', level: 'warn', message: 'slow chart', fields: { ms: 900 } },
      { scope: 'renderer.widget', level: 'error', message: 'render failed', fields: undefined },
    ]);
  });

  it.each([
    ['a message over 1000 characters', { level: 'info', message: 'a'.repeat(1001) }],
    ['an empty message', { level: 'info', message: '' }],
    ['a level windows may not use', { level: 'debug', message: 'x' }],
    ['a nested field', { level: 'info', message: 'x', fields: { a: { b: 1 } } }],
    ['a field over 500 characters', { level: 'info', message: 'x', fields: { a: 'b'.repeat(501) } }],
    [
      'more than 20 fields',
      {
        level: 'info',
        message: 'x',
        fields: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`k${i}`, i])),
      },
    ],
    ['an unknown field', { level: 'info', message: 'x', extra: true }],
  ])('rejects %s', async (_label, request) => {
    const { router, lines } = setup();
    expect((await router.dispatch('log:write', 1, [request])).ok).toBe(false);
    expect(lines).toEqual([]);
  });

  it('is not available to the splash window', async () => {
    const { router } = setup();
    expect((await router.dispatch('log:write', 3, [{ level: 'info', message: 'x' }])).ok).toBe(false);
  });

  it('drops lines over 100 a minute per window, warning once, then recovers', async () => {
    const { router, lines, advance } = setup();
    for (let i = 0; i < 150; i++)
      await router.dispatch('log:write', 1, [{ level: 'info', message: `m${i}` }]);
    await router.dispatch('log:write', 2, [{ level: 'info', message: 'widget still heard' }]);
    expect(lines.filter((l) => l.scope === 'renderer.main')).toHaveLength(100);
    expect(lines.filter((l) => l.level === 'warn')).toHaveLength(1);
    expect(lines.some((l) => l.message === 'widget still heard')).toBe(true);
    advance(60_000);
    await router.dispatch('log:write', 1, [{ level: 'info', message: 'after a minute' }]);
    expect(lines.at(-1)?.message).toBe('after a minute');
  });
});

describe('createRateLimiter', () => {
  it('reports the first drop separately', () => {
    const limiter = createRateLimiter(2, () => 0);
    expect(['a', 'a', 'a', 'a'].map((k) => limiter.take(k))).toEqual(['ok', 'ok', 'dropFirst', 'drop']);
  });
});
