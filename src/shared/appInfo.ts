/** Information about the app that is safe to share with every process. */
export const APP_NAME = 'RSA-max';

export type Platform = 'darwin' | 'win32';

export function isSupportedPlatform(p: string): p is Platform {
  return p === 'darwin' || p === 'win32';
}
