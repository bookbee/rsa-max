// window.rsa as the renderers see it. Main window pages get MainApi; widget pages get WidgetApi.
import type { MainApi } from '@shared/api';

export {};

declare global {
  interface Window {
    readonly rsa: MainApi;
  }
}
