// The log:write channel: windows send log lines; the main process limits and redacts them.
import type { AppContract } from '@shared/ipc';
import type { Router } from '../ipc/router';
import type { Logger } from './logger';

export const RENDERER_LOG_LIMIT_PER_MINUTE = 100;

/** Allows `limit` calls per window per minute; later calls in that minute are dropped. */
export function createRateLimiter(limit: number, now: () => number = Date.now) {
  const windows = new Map<string, { start: number; count: number; warned: boolean }>();
  return {
    /** 'ok', 'drop', or 'dropFirst' (the first drop in this minute, worth one warning). */
    take(key: string): 'ok' | 'drop' | 'dropFirst' {
      const t = now();
      let w = windows.get(key);
      if (!w || t - w.start >= 60_000) {
        w = { start: t, count: 0, warned: false };
        windows.set(key, w);
      }
      w.count++;
      if (w.count <= limit) return 'ok';
      if (w.warned) return 'drop';
      w.warned = true;
      return 'dropFirst';
    },
  };
}

export function registerRendererLog(router: Router<AppContract>, logger: Logger, now?: () => number): void {
  const limiter = createRateLimiter(RENDERER_LOG_LIMIT_PER_MINUTE, now);
  router.register('log:write', (request, { sender }) => {
    const source = sender.widgetId ? `widget:${sender.widgetId}` : sender.kind;
    const verdict = limiter.take(source);
    if (verdict === 'dropFirst')
      logger.warn('Too many log lines from a window; dropping for a minute', { source });
    if (verdict !== 'ok') return null;
    const scoped = logger.child(`renderer.${sender.kind}`);
    scoped[request.level](request.message, request.fields);
    return null;
  });
}
