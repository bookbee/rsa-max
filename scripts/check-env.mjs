// Checks the build-time configuration (foundation plan §7, F5-R5).
// Used by electron.vite.config.ts for production builds, and runnable on its own:
//   node scripts/check-env.mjs          reads .env if present, then the environment
// Never prints values, only variable names.
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Variables a production build needs. Keep in step with .env.example. */
export const REQUIRED_VARS = Object.freeze([
  'RSA_GOOGLE_CLIENT_ID',
  'RSA_GOOGLE_CLIENT_SECRET',
  'RSA_ALLOWED_DOMAIN',
]);

/**
 * @param {Record<string, string | undefined>} env
 * @returns {string[]} names of required variables that are missing or blank
 */
export function missingVars(env) {
  return REQUIRED_VARS.filter((name) => (env[name] ?? '').trim() === '');
}

/**
 * @param {Record<string, string | undefined>} env
 * @returns {string | null} an error message naming every missing variable, or null
 */
export function checkEnv(env) {
  const missing = missingVars(env);
  if (missing.length === 0) return null;
  return (
    `Production build stopped: missing ${missing.join(', ')}. ` +
    'Copy .env.example to .env and fill it in, or set the variables in the environment.'
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (existsSync('.env')) process.loadEnvFile('.env');
  const error = checkEnv(process.env);
  if (error) {
    console.error(error);
    process.exit(1);
  }
  console.log('Configuration complete.');
}
