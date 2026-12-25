// Launch-time switches from the environment (foundation plan §8). Pure: the environment is passed in.
// RSA_MOCK_SCENARIO is read by every build, for demos (F3 decision, approved 2026-12-25).
// The other switches are read only by test builds: index.ts calls readTestControls behind
// __RSA_TEST_BUILD__, so production bundles do not contain it.
import { isAbsolute } from 'node:path';

export type MockSection = 'kpis' | 'chart' | 'table';

export type MockScenario =
  | { readonly kind: 'normal' }
  | { readonly kind: 'slow' }
  | { readonly kind: 'fail'; readonly section: MockSection }
  | { readonly kind: 'failAfterFirst' }
  | { readonly kind: 'stale' };

export interface DemoControls {
  readonly mockScenario: MockScenario;
  /** Problems found while reading switches. Logged; never fatal. */
  readonly warnings: readonly string[];
}

export interface TestControls extends DemoControls {
  /** Added to the real time. 0 when RSA_TEST_CLOCK is not set. */
  readonly clockOffsetMs: number;
  /** Absolute folder to use instead of the normal userData folder. */
  readonly userDataDir: string | null;
  /** RSA_TEST_AUTH=1 selects the TestAuthProvider (F2). */
  readonly testAuth: boolean;
  /** RSA_TEST_USER picks a TestAuthProvider fixture (F2). */
  readonly testUser: string | null;
}

type Env = Readonly<Record<string, string | undefined>>;
type Parsed<T> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: string };

const NORMAL: MockScenario = Object.freeze({ kind: 'normal' });

export function parseMockScenario(raw: string | undefined): Parsed<MockScenario> {
  const value = (raw ?? '').trim();
  switch (value) {
    case '':
    case 'normal':
      return { ok: true, value: NORMAL };
    case 'slow':
      return { ok: true, value: { kind: 'slow' } };
    case 'fail-after-first':
      return { ok: true, value: { kind: 'failAfterFirst' } };
    case 'stale':
      return { ok: true, value: { kind: 'stale' } };
    case 'fail:kpis':
    case 'fail:chart':
    case 'fail:table':
      return { ok: true, value: { kind: 'fail', section: value.slice(5) as MockSection } };
    default:
      return {
        ok: false,
        error:
          'RSA_MOCK_SCENARIO must be normal, slow, fail:kpis, fail:chart, fail:table, fail-after-first or stale',
      };
  }
}

const UNIT_MS: Record<string, number> = { d: 86_400_000, h: 3_600_000, m: 60_000, s: 1_000 };

/**
 * RSA_TEST_CLOCK, either:
 * - a shift: +7d, -30m, +7d2h30m (units d, h, m, s); or
 * - a date and time to start from, then keep running: 2026-12-25T09:00 (local) or with a zone, …Z.
 * Returns the offset from the real time in milliseconds.
 */
export function parseClockOffset(raw: string | undefined, realNowMs: number): Parsed<number> {
  const value = (raw ?? '').trim();
  if (value === '') return { ok: true, value: 0 };

  const shift = /^([+-])((?:\d+[dhms])+)$/.exec(value);
  if (shift) {
    const [, sign, parts = ''] = shift;
    let ms = 0;
    for (const [, n = '0', unit = 's'] of parts.matchAll(/(\d+)([dhms])/g))
      ms += Number(n) * (UNIT_MS[unit] ?? 0);
    return { ok: true, value: sign === '-' ? -ms : ms };
  }

  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})?$/.test(value)) {
    const target = new Date(value).getTime();
    if (!Number.isNaN(target)) return { ok: true, value: target - realNowMs };
  }
  return {
    ok: false,
    error: 'RSA_TEST_CLOCK must be a shift such as +7d or -30m, or a time such as 2026-12-25T09:00',
  };
}

export function parseUserDataDir(raw: string | undefined): Parsed<string | null> {
  const value = (raw ?? '').trim();
  if (value === '') return { ok: true, value: null };
  if (!isAbsolute(value)) return { ok: false, error: 'RSA_USER_DATA must be an absolute path' };
  return { ok: true, value };
}

export function parseTestUser(raw: string | undefined): Parsed<string | null> {
  const value = (raw ?? '').trim();
  if (value === '') return { ok: true, value: null };
  if (!/^[a-z][a-z0-9-]{0,31}$/.test(value))
    return { ok: false, error: 'RSA_TEST_USER must be a fixture name such as alice' };
  return { ok: true, value };
}

export function readDemoControls(env: Env): DemoControls {
  const warnings: string[] = [];
  const scenario = parseMockScenario(env['RSA_MOCK_SCENARIO']);
  if (!scenario.ok) warnings.push(`${scenario.error}; using normal`);
  return { mockScenario: scenario.ok ? scenario.value : NORMAL, warnings };
}

export function readTestControls(env: Env, realNowMs: number): TestControls {
  const demo = readDemoControls(env);
  const warnings = [...demo.warnings];
  const take = <T>(parsed: Parsed<T>, fallback: T, note: string): T => {
    if (parsed.ok) return parsed.value;
    warnings.push(`${parsed.error}; ${note}`);
    return fallback;
  };
  const testAuthRaw = (env['RSA_TEST_AUTH'] ?? '').trim();
  if (testAuthRaw !== '' && testAuthRaw !== '0' && testAuthRaw !== '1')
    warnings.push('RSA_TEST_AUTH must be 1 or 0; ignored');
  return {
    ...demo,
    clockOffsetMs: take(parseClockOffset(env['RSA_TEST_CLOCK'], realNowMs), 0, 'using the real time'),
    userDataDir: take(parseUserDataDir(env['RSA_USER_DATA']), null, 'using the normal folder'),
    testAuth: testAuthRaw === '1',
    testUser: take(parseTestUser(env['RSA_TEST_USER']), null, 'ignored'),
    warnings,
  };
}

/** A short description for the startup log. No paths (they contain the user name). */
export function describeControls(controls: DemoControls | TestControls): Record<string, unknown> {
  const scenario =
    controls.mockScenario.kind === 'fail'
      ? `fail:${controls.mockScenario.section}`
      : controls.mockScenario.kind;
  if (!('clockOffsetMs' in controls)) return { mockScenario: scenario };
  return {
    mockScenario: scenario,
    clockOffsetMs: controls.clockOffsetMs,
    userDataOverride: controls.userDataDir !== null,
    testAuth: controls.testAuth,
    testUser: controls.testUser,
  };
}
