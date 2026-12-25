// Rules every real channel must follow (foundation plan §3).
import { describe, expect, it } from 'vitest';
import { contract } from '../../src/shared/ipc';
import { WINDOW_KINDS } from '../../src/shared/windowKinds';

const channels = Object.entries(contract.channels);

describe('IPC contract', () => {
  it('has at least one channel', () => {
    expect(channels.length).toBeGreaterThan(0);
  });

  it.each(channels)('%s rejects unknown fields and wrong types', (_name, spec) => {
    expect(spec.request.safeParse({ unexpectedField: true }).success).toBe(false);
    expect(spec.request.safeParse('a string').success).toBe(false);
  });

  it.each(channels)('%s is allowed for at least one known window type, never the splash', (_name, spec) => {
    expect(spec.allowed.length).toBeGreaterThan(0);
    for (const kind of spec.allowed) expect(WINDOW_KINDS).toContain(kind);
    expect(spec.allowed).not.toContain('splash');
  });

  it('channel names follow area:action, event names start with event:', () => {
    for (const name of Object.keys(contract.channels)) expect(name).toMatch(/^[a-z]+:[a-zA-Z]+$/);
    for (const name of Object.keys(contract.events)) expect(name).toMatch(/^event:[a-z]+:[a-zA-Z]+$/);
  });
});
