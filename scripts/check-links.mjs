// Checks every relative link in the repository's Markdown files: the target file or folder must
// exist, and a #section anchor must match a heading in the target (GitHub's heading ids).
//   node scripts/check-links.mjs     exits 1 and lists broken links if any
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';

/** GitHub's heading id: lower case, punctuation removed, spaces to hyphens. */
export function slug(heading) {
  return heading
    .trim()
    .toLowerCase()
    .replace(/[`*_~]/g, '')
    .replace(/[^\p{L}\p{N}\s-]/gu, '')
    .replace(/\s/g, '-');
}

export function headingIds(markdown) {
  const ids = new Set();
  const counts = new Map();
  let inFence = false;
  for (const line of markdown.split('\n')) {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence) continue;
    const m = /^#{1,6}\s+(.*?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const base = slug(m[1] ?? '');
    const n = counts.get(base) ?? 0;
    counts.set(base, n + 1);
    ids.add(n === 0 ? base : `${base}-${n}`);
  }
  return ids;
}

/** Relative links in a Markdown text, skipping fenced code and inline code. */
export function relativeLinks(markdown) {
  const links = [];
  let inFence = false;
  markdown.split('\n').forEach((line, i) => {
    if (/^\s*```/.test(line)) inFence = !inFence;
    if (inFence) return;
    const text = line.replace(/`[^`]*`/g, '');
    for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1] ?? '';
      if (/^[a-z][a-z0-9+.-]*:/i.test(target)) continue; // https:, mailto: …
      links.push({ line: i + 1, target });
    }
  });
  return links;
}

export function checkRepository(root = process.cwd()) {
  const files = execFileSync('git', ['ls-files', '*.md'], { cwd: root, encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
  const problems = [];
  const idsCache = new Map();
  const idsOf = (file) => {
    if (!idsCache.has(file)) idsCache.set(file, headingIds(readFileSync(join(root, file), 'utf8')));
    return idsCache.get(file);
  };
  for (const file of files) {
    for (const { line, target } of relativeLinks(readFileSync(join(root, file), 'utf8'))) {
      const [path = '', anchor] = target.split('#');
      const resolved = path === '' ? file : normalize(join(dirname(file), decodeURI(path)));
      if (!existsSync(join(root, resolved))) {
        problems.push(`${file}:${line}: missing ${target}`);
        continue;
      }
      if (
        anchor &&
        resolved.endsWith('.md') &&
        statSync(join(root, resolved)).isFile() &&
        !idsOf(resolved).has(anchor)
      ) {
        problems.push(`${file}:${line}: no heading #${anchor} in ${resolved}`);
      }
    }
  }
  return { files: files.length, problems };
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('check-links.mjs')) {
  const { files, problems } = checkRepository();
  if (problems.length > 0) {
    console.error(problems.join('\n'));
    console.error(`${problems.length} broken link(s) in ${files} Markdown files.`);
    process.exit(1);
  }
  console.log(`All relative links resolve (${files} Markdown files).`);
}
