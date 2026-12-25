import { describe, expect, it } from 'vitest';
import { checkRepository, headingIds, relativeLinks, slug } from '../../scripts/check-links.mjs';

describe('check-links', () => {
  it('makes GitHub heading ids', () => {
    expect(slug('8. Test strategy')).toBe('8-test-strategy');
    expect(slug('How tasks work (all task files)')).toBe('how-tasks-work-all-task-files');
    expect(slug('Build `progress` & evidence')).toBe('build-progress--evidence');
  });

  it('numbers repeated headings and ignores code blocks', () => {
    const ids = headingIds('# A\n## A\n```\n# Not a heading\n```\n### B');
    expect([...ids]).toEqual(['a', 'a-1', 'b']);
  });

  it('finds relative links only, outside code', () => {
    const md =
      'See [plan](plan.md#1-toolchain), [site](https://example.com) and `[x](not-a-link.md)`.\n```\n[y](nope.md)\n```';
    expect(relativeLinks(md)).toEqual([{ line: 1, target: 'plan.md#1-toolchain' }]);
  });

  it('passes on this repository', () => {
    expect(checkRepository().problems).toEqual([]);
  });
});
