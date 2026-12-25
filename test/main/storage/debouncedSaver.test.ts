import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDebouncedSaver } from '../../../src/main/storage/debouncedSaver';

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

function recordingSaver(delayMs = 500) {
  const writes: unknown[] = [];
  const errors: unknown[] = [];
  const saver = createDebouncedSaver<{ i: number }>({
    delayMs,
    write: (data) => {
      writes.push(data);
      return Promise.resolve();
    },
    onError: (e) => errors.push(e),
  });
  return { saver, writes, errors };
}

describe('createDebouncedSaver', () => {
  it('turns a burst of 100 changes into one write of the last state', async () => {
    const { saver, writes } = recordingSaver();
    for (let i = 0; i < 100; i++) {
      saver.schedule({ i });
      await vi.advanceTimersByTimeAsync(10);
    }
    expect(writes).toEqual([]);
    await vi.advanceTimersByTimeAsync(500);
    expect(writes).toEqual([{ i: 99 }]);
    expect(saver.hasPending).toBe(false);
  });

  it('waits for 500 ms of quiet by default', async () => {
    const { saver, writes } = recordingSaver();
    saver.schedule({ i: 1 });
    await vi.advanceTimersByTimeAsync(499);
    expect(writes).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(writes).toHaveLength(1);
  });

  it('flush writes pending data at once, and only once', async () => {
    const { saver, writes } = recordingSaver();
    saver.schedule({ i: 7 });
    await saver.flush();
    expect(writes).toEqual([{ i: 7 }]);
    await vi.advanceTimersByTimeAsync(1000);
    expect(writes).toHaveLength(1);
  });

  it('flush with nothing pending writes nothing', async () => {
    const { saver, writes } = recordingSaver();
    await saver.flush();
    expect(writes).toHaveLength(0);
  });

  it('never runs two writes at once, and flush waits for the one in progress', async () => {
    let active = 0;
    let maxActive = 0;
    const done: number[] = [];
    const saver = createDebouncedSaver<{ i: number }>({
      delayMs: 10,
      write: async (data) => {
        active++;
        maxActive = Math.max(maxActive, active);
        await new Promise((r) => setTimeout(r, 100)); // slow disk
        done.push(data.i);
        active--;
      },
      onError: () => undefined,
    });
    saver.schedule({ i: 1 });
    await vi.advanceTimersByTimeAsync(20); // first write starts
    saver.schedule({ i: 2 });
    const flushed = saver.flush(); // second write queued behind the first
    await vi.advanceTimersByTimeAsync(300);
    await flushed;
    expect(done).toEqual([1, 2]);
    expect(maxActive).toBe(1);
  });

  it('reports a failed write and keeps working', async () => {
    let fail = true;
    const writes: unknown[] = [];
    const errors: unknown[] = [];
    const saver = createDebouncedSaver<{ i: number }>({
      write: (data) => {
        if (fail) return Promise.reject(new Error('disk full'));
        writes.push(data);
        return Promise.resolve();
      },
      onError: (e) => errors.push(e),
    });
    saver.schedule({ i: 1 });
    await saver.flush();
    expect(errors).toHaveLength(1);
    fail = false;
    saver.schedule({ i: 2 });
    await saver.flush();
    expect(writes).toEqual([{ i: 2 }]);
  });
});
