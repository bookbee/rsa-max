import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'electron-vite';
import react from '@vitejs/plugin-react';
import { checkEnv } from './scripts/check-env.mjs';

const shared = resolve(__dirname, 'src/shared');

// Modes: `electron-vite dev` (development) and `--mode test` make a test build;
// `electron-vite build` (production) makes a production build and needs the Google variables.
export default defineConfig(({ mode }) => {
  const isTestBuild = mode !== 'production';
  const env = { ...loadEnv(mode, __dirname, 'RSA_'), ...pickRsaVars(process.env) };
  if (!isTestBuild) {
    const error = checkEnv(env);
    if (error) throw new Error(error);
  }

  const flags = { __RSA_TEST_BUILD__: JSON.stringify(isTestBuild) };
  // Google values go into the main bundle only, never the preload or renderer bundles.
  const mainOnly = {
    __RSA_GOOGLE_CLIENT_ID__: JSON.stringify(env['RSA_GOOGLE_CLIENT_ID'] ?? ''),
    __RSA_GOOGLE_CLIENT_SECRET__: JSON.stringify(env['RSA_GOOGLE_CLIENT_SECRET'] ?? ''),
    __RSA_ALLOWED_DOMAIN__: JSON.stringify(env['RSA_ALLOWED_DOMAIN'] ?? ''),
  };

  return {
    main: {
      define: { ...flags, ...mainOnly },
      resolve: { alias: { '@shared': shared } },
      build: { rolldownOptions: { input: { index: resolve(__dirname, 'src/main/index.ts') } } },
    },
    preload: {
      define: flags,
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
      define: flags,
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
  };
});

function pickRsaVars(source: NodeJS.ProcessEnv): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (key.startsWith('RSA_') && value !== undefined) out[key] = value;
  }
  return out;
}
