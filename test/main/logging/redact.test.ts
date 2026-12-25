import { describe, expect, it } from 'vitest';
import { isSensitiveKey, redact, REDACTED, redactString } from '../../../src/main/logging/redact';

// Realistic-looking but fake values. Nothing here is a real credential.
const JWT = 'eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiIxMjMiLCJlbWFpbCI6InhAeS56In0.c2lnbmF0dXJlLXZhbHVlLWhlcmU';
const ACCESS = 'ya29.a0AfB_byFAKEFAKEFAKEFAKE-abc_123';
const REFRESH = '1//0gFAKEFAKEFAKEFAKE-xyz';
const AUTH_CODE = '4/0AeaYSHFAKEFAKEFAKEFAKE';
const MARKER = 'RSA-TEST-SECRET-';

describe('isSensitiveKey', () => {
  it.each([
    'token',
    'accessToken',
    'access_token',
    'id_token',
    'refreshToken',
    'idtoken',
    'clientSecret',
    'client_secret',
    'code',
    'authCode',
    'code_verifier',
    'codeVerifier',
    'Authorization',
    'password',
    'set-cookie',
    'Cookie',
    'credentials',
    'apiKey',
    'api_key',
    'passphrase',
    // Errs on the safe side: any key containing a sensitive word is removed.
    'tokenCount',
  ])('%s is sensitive', (key) => {
    expect(isSensitiveKey(key)).toBe(true);
  });

  it.each(['reason', 'errorName', 'channel', 'kind', 'widgetId', 'version', 'file'])(
    '%s is not sensitive',
    (key) => {
      expect(isSensitiveKey(key)).toBe(false);
    },
  );
});

describe('redactString', () => {
  it.each([
    ['a JWT', `verified ${JWT} ok`, `verified ${REDACTED} ok`],
    ['a Google access token', `got ${ACCESS}`, `got ${REDACTED}`],
    ['a Google refresh token', `got ${REFRESH}`, `got ${REDACTED}`],
    ['a Google authorization code', `code ${AUTH_CODE}`, `code ${REDACTED}`],
    ['a Bearer header', 'Authorization: Bearer abc.def-ghi', `Authorization: Bearer ${REDACTED}`],
    [
      'secrets in a callback URL',
      'GET /oauth2/callback?state=s123&code=c456&scope=email',
      `GET /oauth2/callback?state=${REDACTED}&code=${REDACTED}&scope=email`,
    ],
    ['an email address', 'signed in as alice.smith@example.com', 'signed in as a***@example.com'],
  ])('removes %s', (_label, input, expected) => {
    expect(redactString(input)).toBe(expected);
  });

  it('leaves ordinary text alone', () => {
    const text = 'Loaded settings.json v1.2.3 from accounts.google.com in 120 ms';
    expect(redactString(text)).toBe(text);
  });

  it('replaces the home folder with ~', () => {
    expect(redactString('/Users/someone/Library/Logs/x', { homeDir: '/Users/someone' })).toBe(
      '~/Library/Logs/x',
    );
    expect(redactString('C:\\Users\\someone\\AppData', { homeDir: 'C:\\Users\\someone' })).toBe('~\\AppData');
  });

  it('cuts long values and says how much was cut', () => {
    const out = redactString('a'.repeat(2500));
    expect(out).toHaveLength(2000 + '… [500 more characters]'.length);
    expect(out.endsWith('… [500 more characters]')).toBe(true);
  });
});

describe('redact', () => {
  it('removes sensitive keys at any depth, and token-shaped strings anywhere', () => {
    const input = {
      user: { name: 'A', session: { idToken: `${MARKER}1`, nested: [{ accessToken: `${MARKER}2` }] } },
      response: { body: `{"id_token":"${JWT}"}` },
      list: [ACCESS, 'fine'],
      code: `${MARKER}3`,
    };
    const out = redact(input);
    expect(out).toEqual({
      user: { name: 'A', session: { idToken: REDACTED, nested: [{ accessToken: REDACTED }] } },
      response: { body: `{"id_token":"${REDACTED}"}` },
      list: [REDACTED, 'fine'],
      code: REDACTED,
    });
    expect(JSON.stringify(out)).not.toContain(MARKER);
  });

  it('handles errors, keeping name and redacted message and stack', () => {
    const error = new Error(`exchange failed for ${JWT}`);
    const out = redact(error, { homeDir: '/nowhere' }) as Record<string, string>;
    expect(out['name']).toBe('Error');
    expect(out['message']).toBe(`exchange failed for ${REDACTED}`);
    expect(out['stack']).not.toContain(JWT);
  });

  it('survives circular, deep, wide and odd values', () => {
    const circular: Record<string, unknown> = { a: 1 };
    circular['self'] = circular;
    expect(redact(circular)).toEqual({ a: 1, self: '[Circular]' });

    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 10; i++) deep = { d: deep };
    expect(JSON.stringify(redact(deep))).toContain('[Too deep]');

    const wide = Array.from({ length: 60 }, (_, i) => i);
    expect((redact(wide) as unknown[]).at(-1)).toBe('[10 more items]');

    expect(redact({ big: 10n, fn: () => 1, u: undefined, d: new Date(0) })).toEqual({
      big: '10n',
      fn: '[function]',
      u: null,
      d: '1970-01-01T00:00:00.000Z',
    });
  });

  it('never throws, even on objects that throw when read', () => {
    const hostile = new Proxy(
      {},
      {
        ownKeys: () => {
          throw new Error('nope');
        },
      },
    );
    expect(redact({ hostile })).toEqual({ hostile: '[Unreadable]' });
  });
});

describe('redactString on very long input', () => {
  it('still removes a token near the start and reports the full length cut', () => {
    const huge = `prefix ${JWT} ${'x'.repeat(5_000_000)}`;
    const started = Date.now();
    const out = redactString(huge);
    expect(Date.now() - started).toBeLessThan(500);
    expect(out).toContain(`prefix ${REDACTED}`);
    expect(out).not.toContain('eyJ');
    expect(out).toMatch(/… \[\d+ more characters\]$/);
    expect(out.length).toBeLessThan(2100);
  });
});
