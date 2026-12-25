import { describe, expect, it } from 'vitest';
import { APP_NAME, isSupportedPlatform } from '@shared/appInfo';

describe('appInfo', () => {
  it('names the app', () => {
    expect(APP_NAME).toBe('RSA-max');
  });

  it('accepts only macOS and Windows', () => {
    expect(isSupportedPlatform('darwin')).toBe(true);
    expect(isSupportedPlatform('win32')).toBe(true);
    expect(isSupportedPlatform('linux')).toBe(false);
  });
});
