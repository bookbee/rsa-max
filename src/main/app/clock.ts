// The app's clock. Every module that needs the time takes a Clock, so tests can move time
// (foundation plan §8): unit tests pass a fake, end-to-end tests shift it with RSA_TEST_CLOCK.
export interface Clock {
  now(): Date;
  nowMs(): number;
}

export const systemClock: Clock = {
  now: () => new Date(),
  nowMs: () => Date.now(),
};

/** A running clock shifted by a fixed number of milliseconds. */
export function createOffsetClock(offsetMs: number, base: () => number = Date.now): Clock {
  return {
    now: () => new Date(base() + offsetMs),
    nowMs: () => base() + offsetMs,
  };
}
