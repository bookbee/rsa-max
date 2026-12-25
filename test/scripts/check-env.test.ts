import { describe, expect, it } from 'vitest';
import { checkEnv, missingVars, REQUIRED_VARS } from '../../scripts/check-env.mjs';

const complete = {
  RSA_GOOGLE_CLIENT_ID: 'id.apps.googleusercontent.com',
  RSA_GOOGLE_CLIENT_SECRET: 'not-a-real-secret',
  RSA_ALLOWED_DOMAIN: 'example.com',
};

describe('check-env', () => {
  it('lists the three variables from the plan', () => {
    expect(REQUIRED_VARS).toEqual(['RSA_GOOGLE_CLIENT_ID', 'RSA_GOOGLE_CLIENT_SECRET', 'RSA_ALLOWED_DOMAIN']);
  });

  it('passes when all are present', () => {
    expect(missingVars(complete)).toEqual([]);
    expect(checkEnv(complete)).toBeNull();
  });

  it('names a single missing variable', () => {
    const { RSA_ALLOWED_DOMAIN: _omit, ...rest } = complete;
    expect(missingVars(rest)).toEqual(['RSA_ALLOWED_DOMAIN']);
    expect(checkEnv(rest)).toContain('missing RSA_ALLOWED_DOMAIN.');
  });

  it('treats blank values as missing and names all of them', () => {
    const env = { ...complete, RSA_GOOGLE_CLIENT_ID: '  ', RSA_GOOGLE_CLIENT_SECRET: '' };
    expect(missingVars(env)).toEqual(['RSA_GOOGLE_CLIENT_ID', 'RSA_GOOGLE_CLIENT_SECRET']);
  });

  it('never includes values in the message', () => {
    const env = { ...complete, RSA_ALLOWED_DOMAIN: '' };
    expect(checkEnv(env)).not.toContain(complete.RSA_GOOGLE_CLIENT_SECRET);
  });
});
