import { describe, expect, it } from 'vitest';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { contentSecurityPolicy, isAllowedExternalUrl, isAppPage } from '../../../src/main/windows/security';

describe('isAllowedExternalUrl', () => {
  const policy = { allowedHosts: ['example.com', 'Help.Example.org'] };

  it.each([
    ['https://example.com/page', true],
    ['https://EXAMPLE.com/', true],
    ['https://help.example.org/a?b=c#d', true],
    ['http://example.com/', false], // https only
    ['https://sub.example.com/', false], // exact host only
    ['https://example.com.evil.test/', false],
    ['https://user:pw@example.com/', false], // no credentials
    ['https://evil.test/?u=https://example.com', false],
    ['file:///etc/passwd', false],
    ['javascript:alert(1)', false],
    ['mailto:someone@example.com', false],
    ['not a url', false],
    ['', false],
  ])('%s → %s', (url, expected) => {
    expect(isAllowedExternalUrl(url, policy)).toBe(expected);
  });

  it('allows nothing with an empty list (production default)', () => {
    expect(isAllowedExternalUrl('https://example.com/', { allowedHosts: [] })).toBe(false);
  });
});

describe('isAppPage', () => {
  const rendererDir = join('/', 'app', 'out', 'renderer');
  const built = { devServerOrigin: null, rendererDir };
  const page = (p: string): string => pathToFileURL(join(rendererDir, p)).href;

  it('accepts bundled pages, with query or hash', () => {
    expect(isAppPage(page('main/index.html'), built)).toBe(true);
    expect(isAppPage(`${page('widget/index.html')}?x=1#y`, built)).toBe(true);
  });

  it('rejects files outside the renderer folder', () => {
    expect(isAppPage(pathToFileURL(join('/', 'app', 'out', 'main', 'index.js')).href, built)).toBe(false);
    expect(isAppPage(pathToFileURL(join('/', 'app', 'out', 'renderer-evil', 'x.html')).href, built)).toBe(
      false,
    );
    expect(isAppPage(`${pathToFileURL(rendererDir).href}/%2e%2e/main/index.js`, built)).toBe(false);
  });

  it('rejects remote pages and junk', () => {
    expect(isAppPage('https://example.com/', built)).toBe(false);
    expect(isAppPage('about:blank', built)).toBe(false);
    expect(isAppPage('nope', built)).toBe(false);
  });

  it('accepts the dev server only when one is configured', () => {
    const dev = { devServerOrigin: 'http://localhost:5173', rendererDir };
    expect(isAppPage('http://localhost:5173/main/index.html', dev)).toBe(true);
    expect(isAppPage('http://localhost:5174/main/index.html', dev)).toBe(false);
    expect(isAppPage('http://localhost:5173/main/index.html', built)).toBe(false);
  });
});

describe('contentSecurityPolicy', () => {
  it('production allows no inline script, eval or remote sources', () => {
    const csp = contentSecurityPolicy('production');
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self';");
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toMatch(/https?:/);
    expect(csp).toContain("object-src 'none'");
  });

  it('development never allows eval', () => {
    expect(contentSecurityPolicy('development')).not.toContain('unsafe-eval');
  });
});

describe('isAppPage hardening', () => {
  it('rejects malformed escapes instead of throwing', () => {
    const rendererDir = join('/', 'app', 'out', 'renderer');
    const bad = `${pathToFileURL(rendererDir).href}/main/%E0%A4%A.html`;
    expect(() => isAppPage(bad, { devServerOrigin: null, rendererDir })).not.toThrow();
    expect(isAppPage(bad, { devServerOrigin: null, rendererDir })).toBe(false);
  });

  it('production CSP allows no frames or workers', () => {
    expect(contentSecurityPolicy('production')).toContain("frame-src 'none'");
    expect(contentSecurityPolicy('production')).toContain("worker-src 'none'");
  });
});
