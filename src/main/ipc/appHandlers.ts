import { app } from 'electron';
import { APP_NAME, isSupportedPlatform } from '@shared/appInfo';
import type { AppContract } from '@shared/ipc';
import type { Router } from './router';

export function registerAppHandlers(router: Router<AppContract>): void {
  router.register('app:info', () => {
    const platform = process.platform;
    if (!isSupportedPlatform(platform)) throw new Error('Unsupported platform');
    return { name: APP_NAME, version: app.getVersion(), platform };
  });
}
