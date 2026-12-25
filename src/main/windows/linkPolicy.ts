import { RSA_TEST_BUILD } from '@shared/buildFlags';
import type { LinkPolicy } from './security';

/**
 * Hosts in-app links may open. Assumption (foundation plan §4): none yet in production, because the
 * app has no external links: [PLACEHOLDER: hosts for in-app links, e.g. a help page].
 * Test builds add example.com (reserved for testing, RFC 2606) so F1-AC11 can be tested end to end.
 */
export const linkPolicy: LinkPolicy = Object.freeze({
  allowedHosts: RSA_TEST_BUILD ? ['example.com'] : [],
});
