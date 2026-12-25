// Redaction (foundation plan §6, F2-R12, M6). Runs on everything before it is written to a log.
// Pure, so it is unit-tested directly.

export const REDACTED = '[REDACTED]';

/** Key words whose values are always removed. A key is split into words: accessToken → access, token. */
const SENSITIVE_WORDS = new Set([
  'token',
  'secret',
  'code',
  'verifier',
  'authorization',
  'password',
  'passphrase',
  'cookie',
  'credential',
  'credentials',
  'apikey',
]);

const STRING_RULES: readonly { readonly pattern: RegExp; readonly replace: string }[] = [
  // Authorization header values.
  { pattern: /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, replace: `$1 ${REDACTED}` },
  // Secrets in URL query strings or fragments (the loopback callback carries code and state).
  {
    pattern:
      /([?&#](?:code|state|nonce|token|access_token|id_token|refresh_token|client_secret|code_verifier|password)=)[^&#\s"']*/gi,
    replace: `$1${REDACTED}`,
  },
  // JWTs: three base64url parts, the first starting with eyJ ({"), or any three long base64url parts.
  { pattern: /\beyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*/g, replace: REDACTED },
  { pattern: /\b[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, replace: REDACTED },
  // Google OAuth access tokens, refresh tokens and authorization codes.
  { pattern: /\bya29\.[A-Za-z0-9._-]+/g, replace: REDACTED },
  { pattern: /\b1\/\/[A-Za-z0-9_-]{10,}/g, replace: REDACTED },
  { pattern: /\b4\/[A-Za-z0-9_-]{10,}/g, replace: REDACTED },
  // Email addresses: keep the first character and the domain (useful for domain rejections).
  {
    pattern: /\b([A-Za-z0-9])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+\.[A-Za-z]{2,})\b/g,
    replace: '$1***@$2',
  },
];

export interface RedactOptions {
  /** The user's home folder, shown as ~ so paths do not reveal the user name. */
  readonly homeDir?: string;
  readonly maxStringLength?: number;
  readonly maxDepth?: number;
  readonly maxArrayItems?: number;
  readonly maxKeys?: number;
}

const DEFAULTS = { maxStringLength: 2000, maxDepth: 6, maxArrayItems: 50, maxKeys: 50 };

export function isSensitiveKey(key: string): boolean {
  const words = key
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
  if (words.some((w) => SENSITIVE_WORDS.has(w))) return true;
  // Also catch run-together forms such as "accesstoken" or "clientsecret".
  const joined = words.join('');
  return ['token', 'secret', 'password', 'verifier', 'cookie', 'apikey'].some((w) => joined.endsWith(w));
}

export function redactString(text: string, options: RedactOptions = {}): string {
  const max = options.maxStringLength ?? DEFAULTS.maxStringLength;
  // Shorten very long input before the patterns run, so a huge string cannot stall the main process.
  // The margin keeps any token that reaches into the final `max` characters whole, so it is still caught.
  const workLimit = max + 8192;
  let out = text.length > workLimit ? text.slice(0, workLimit) : text;
  if (options.homeDir && options.homeDir.length > 1) out = out.split(options.homeDir).join('~');
  for (const rule of STRING_RULES) out = out.replace(rule.pattern, rule.replace);
  if (text.length > workLimit || out.length > max) {
    out = `${out.slice(0, max)}… [${text.length - Math.min(max, out.length)} more characters]`;
  }
  return out;
}

/** Returns a redacted, JSON-safe copy. Never throws. */
export function redact(value: unknown, options: RedactOptions = {}): unknown {
  const seen = new WeakSet<object>();
  const maxDepth = options.maxDepth ?? DEFAULTS.maxDepth;
  const maxItems = options.maxArrayItems ?? DEFAULTS.maxArrayItems;
  const maxKeys = options.maxKeys ?? DEFAULTS.maxKeys;

  const walk = (v: unknown, depth: number): unknown => {
    if (v === null || typeof v === 'boolean' || typeof v === 'number') return v;
    if (v === undefined) return null;
    if (typeof v === 'string') return redactString(v, options);
    if (typeof v === 'bigint') return `${v.toString()}n`;
    if (typeof v === 'function' || typeof v === 'symbol') return `[${typeof v}]`;
    if (typeof v !== 'object') return '[unknown]';
    if (seen.has(v)) return '[Circular]';
    if (depth >= maxDepth) return '[Too deep]';
    seen.add(v);

    if (v instanceof Error) {
      return {
        name: v.name,
        message: redactString(v.message, options),
        ...(v.stack ? { stack: redactString(v.stack, options) } : {}),
        ...('code' in v && typeof v.code === 'string' ? { errno: v.code } : {}),
      };
    }
    if (v instanceof Date) return Number.isNaN(v.getTime()) ? 'Invalid Date' : v.toISOString();
    if (Array.isArray(v)) {
      const items = v.slice(0, maxItems).map((item) => walk(item, depth + 1));
      if (v.length > maxItems) items.push(`[${v.length - maxItems} more items]`);
      return items;
    }

    const out: Record<string, unknown> = {};
    let entries: [string, unknown][];
    try {
      entries = Object.entries(v);
    } catch {
      return '[Unreadable]';
    }
    for (const [key, val] of entries.slice(0, maxKeys)) {
      const safeKey = redactString(key, { ...options, maxStringLength: 100 });
      out[safeKey] = isSensitiveKey(key) ? REDACTED : walk(val, depth + 1);
    }
    if (entries.length > maxKeys) out['…'] = `[${entries.length - maxKeys} more keys]`;
    return out;
  };

  try {
    return walk(value, 0);
  } catch {
    return '[Unloggable]';
  }
}
