import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';
import react from '@vitejs/plugin-react';

const shared = resolve(__dirname, 'src/shared');

export default defineConfig({
  main: {
    resolve: { alias: { '@shared': shared } },
    build: { rolldownOptions: { input: { index: resolve(__dirname, 'src/main/index.ts') } } },
  },
  preload: {
    resolve: { alias: { '@shared': shared } },
    build: {
      rolldownOptions: {
        // Sandboxed preloads must be CommonJS, one bundle per window type.
        input: {
          main: resolve(__dirname, 'src/preload/main.ts'),
          widget: resolve(__dirname, 'src/preload/widget.ts'),
        },
        output: { format: 'cjs', entryFileNames: '[name].js' },
      },
    },
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    resolve: { alias: { '@shared': shared } },
    plugins: [react()],
    build: {
      minify: true,
      rolldownOptions: {
        input: {
          main: resolve(__dirname, 'src/renderer/main/index.html'),
          widget: resolve(__dirname, 'src/renderer/widget/index.html'),
          splash: resolve(__dirname, 'src/renderer/splash/index.html'),
        },
      },
    },
  },
});
