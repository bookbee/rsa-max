// Pure security rules for windows (foundation plan §4, F1-R13). No Electron imports, so they unit-test in Node.
import { pathToFileURL } from 'node:url';

/** Hosts that in-app links may open in the system browser. https only. */
export interface LinkPolicy {
  readonly allowedHosts: readonly string[];
}

/** True if `url` may be opened in the system browser: https, no credentials, host on the list. */
export function isAllowedExternalUrl(url: string, policy: LinkPolicy): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.protocol !== 'https:') return false;
  if (parsed.username !== '' || parsed.password !== '') return false;
  const host = parsed.hostname.toLowerCase();
  return policy.allowedHosts.some((allowed) => host === allowed.toLowerCase());
}

/** Where the app's own pages come from: the dev server in development, bundled files otherwise. */
export interface AppPageSource {
  readonly devServerOrigin: string | null;
  readonly rendererDir: string;
}

/** True if `url` is one of the app's own pages, so navigating to it is allowed. */
export function isAppPage(url: string, source: AppPageSource): boolean {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (source.devServerOrigin !== null && parsed.origin === new URL(source.devServerOrigin).origin)
    return true;
  if (parsed.protocol !== 'file:') return false;
  const base = pathToFileURL(source.rendererDir).href.replace(/\/?$/, '/');
  // Compare without query or hash; reject any path that climbs out of the renderer folder.
  const path = `${parsed.protocol}//${parsed.host}${parsed.pathname}`;
  let decoded: string;
  try {
    decoded = decodeURIComponent(parsed.pathname);
  } catch {
    return false; // malformed escapes are never an app page
  }
  return path.toLowerCase().startsWith(base.toLowerCase()) && !decoded.includes('..');
}

/**
 * Content Security Policy for every page. Production: only the app's own files, no inline or eval.
 * Development adds what Vite's hot reload needs (inline preamble, websocket to the dev server).
 */
export function contentSecurityPolicy(mode: 'production' | 'development'): string {
  const dev = mode === 'development';
  return [
    "default-src 'self'",
    dev ? "script-src 'self' 'unsafe-inline'" : "script-src 'self'",
    dev ? "style-src 'self' 'unsafe-inline'" : "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    dev ? "connect-src 'self' ws://localhost:* http://localhost:*" : "connect-src 'self'",
    "object-src 'none'",
    // The app embeds no frames and starts no workers.
    "frame-src 'none'",
    "worker-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
  ].join('; ');
}
