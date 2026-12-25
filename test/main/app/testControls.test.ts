import { describe, expect, it } from 'vitest';
import { createOffsetClock } from '../../../src/main/app/clock';
import {
  describeControls,
  parseClockOffset,
  parseMockScenario,
  parseTestUser,
  parseUserDataDir,
  readDemoControls,
  readTestControls,
} from '../../../src/main/app/testControls';

const NOW = Date.parse('2026-12-25T12:00:00Z');
const DAY = 86_400_000;
const absolute = process.platform === 'win32' ? 'C:\\Temp\\rsa-e2e-1' : '/tmp/rsa-e2e-1';

describe('parseMockScenario', () => {
  it.each([
    [undefined, { kind: 'normal' }],
    ['', { kind: 'normal' }],
    ['normal', { kind: 'normal' }],
    [' slow ', { kind: 'slow' }],
    ['fail:kpis', { kind: 'fail', section: 'kpis' }],
    ['fail:chart', { kind: 'fail', section: 'chart' }],
    ['fail:table', { kind: 'fail', section: 'table' }],
    ['fail-after-first', { kind: 'failAfterFirst' }],
    ['stale', { kind: 'stale' }],
  ])('%s → %o', (raw, expected) => {
    expect(parseMockScenario(raw)).toEqual({ ok: true, value: expected });
  });

  it.each(['fast', 'fail', 'fail:', 'fail:header', 'FAIL:kpis', 'slow,stale'])('rejects %s', (raw) => {
    expect(parseMockScenario(raw).ok).toBe(false);
  });
});

describe('parseClockOffset', () => {
  it.each([
    [undefined, 0],
    ['', 0],
    ['+7d', 7 * DAY],
    ['-30m', -30 * 60_000],
    ['+7d2h30m', 7 * DAY + 2 * 3_600_000 + 30 * 60_000],
    ['+45s', 45_000],
    ['2026-12-25T09:00:00Z', -3 * 3_600_000],
    ['2026-12-25T13:30+01:00', 30 * 60_000],
  ])('%s → %d ms', (raw, expected) => {
    expect(parseClockOffset(raw, NOW)).toEqual({ ok: true, value: expected });
  });

  it('reads a time without a zone as local time', () => {
    const result = parseClockOffset('2026-12-25T09:00', NOW);
    expect(result).toEqual({ ok: true, value: new Date(2026, 11, 25, 9, 0).getTime() - NOW });
  });

  it.each(['7d', '+7', '+7w', '+d', 'tomorrow', '2026-13-45T99:99', '2026-12-25', '+7d ago'])(
    'rejects %s',
    (raw) => {
      expect(parseClockOffset(raw, NOW).ok).toBe(false);
    },
  );
});

describe('parseUserDataDir and parseTestUser', () => {
  it('accepts an absolute folder only', () => {
    expect(parseUserDataDir(absolute)).toEqual({ ok: true, value: absolute });
    expect(parseUserDataDir('')).toEqual({ ok: true, value: null });
    expect(parseUserDataDir('relative/folder').ok).toBe(false);
  });

  it('accepts simple fixture names only', () => {
    expect(parseTestUser('alice')).toEqual({ ok: true, value: 'alice' });
    expect(parseTestUser('../etc').ok).toBe(false);
    expect(parseTestUser('Alice').ok).toBe(false);
  });
});

describe('readDemoControls (every build)', () => {
  it('reads the scenario and nothing else', () => {
    const controls = readDemoControls({
      RSA_MOCK_SCENARIO: 'stale',
      RSA_TEST_CLOCK: '+7d',
      RSA_USER_DATA: absolute,
    });
    expect(controls).toEqual({ mockScenario: { kind: 'stale' }, warnings: [] });
    expect(describeControls(controls)).toEqual({ mockScenario: 'stale' });
  });

  it('falls back to normal with a warning, so a demo still starts', () => {
    const controls = readDemoControls({ RSA_MOCK_SCENARIO: 'chaos' });
    expect(controls.mockScenario).toEqual({ kind: 'normal' });
    expect(controls.warnings).toEqual([expect.stringContaining('using normal')]);
  });
});

describe('readTestControls (test builds)', () => {
  it('has safe defaults when nothing is set', () => {
    expect(readTestControls({}, NOW)).toEqual({
      mockScenario: { kind: 'normal' },
      clockOffsetMs: 0,
      userDataDir: null,
      testAuth: false,
      testUser: null,
      warnings: [],
    });
  });

  it('reads every switch', () => {
    const controls = readTestControls(
      {
        RSA_MOCK_SCENARIO: 'fail:chart',
        RSA_TEST_CLOCK: '+7d',
        RSA_USER_DATA: absolute,
        RSA_TEST_AUTH: '1',
        RSA_TEST_USER: 'bob',
      },
      NOW,
    );
    expect(controls).toMatchObject({
      mockScenario: { kind: 'fail', section: 'chart' },
      clockOffsetMs: 7 * DAY,
      userDataDir: absolute,
      testAuth: true,
      testUser: 'bob',
      warnings: [],
    });
    // The startup log says a folder override is in use, never the path itself.
    expect(describeControls(controls)).toEqual({
      mockScenario: 'fail:chart',
      clockOffsetMs: 7 * DAY,
      userDataOverride: true,
      testAuth: true,
      testUser: 'bob',
    });
  });

  it('ignores each bad value with its own warning and never throws', () => {
    const controls = readTestControls(
      {
        RSA_MOCK_SCENARIO: 'x',
        RSA_TEST_CLOCK: 'soon',
        RSA_USER_DATA: 'rel',
        RSA_TEST_AUTH: 'yes',
        RSA_TEST_USER: '!',
      },
      NOW,
    );
    expect(controls).toMatchObject({
      mockScenario: { kind: 'normal' },
      clockOffsetMs: 0,
      userDataDir: null,
      testAuth: false,
      testUser: null,
    });
    expect(controls.warnings).toHaveLength(5);
  });
});

describe('createOffsetClock', () => {
  it('keeps running from the shifted time', () => {
    let real = NOW;
    const clock = createOffsetClock(7 * DAY, () => real);
    expect(clock.now().toISOString()).toBe('2027-01-01T12:00:00.000Z');
    real += 1000;
    expect(clock.nowMs()).toBe(NOW + 7 * DAY + 1000);
  });
});
