/** Spots credentials written into a note, to suggest a variable instead. */

const PATTERNS: Array<[string, RegExp]> = [
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['AWS access key', /\b(AKIA|ASIA)[0-9A-Z]{16}\b/],
  ['GitHub token', /\b(gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{60})/],
  ['Slack token', /\bxox[baprs]-[A-Za-z0-9-]{20}/],
  ['Google API key', /\bAIza[0-9A-Za-z_-]{35}/],
  ['JWT', /\beyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{8,}/],
  // A literal value only: variables, `$VAR` and `<placeholder>` are what to use.
  [
    'password or token',
    /(password|passwd|secret|token|api[_-]?key)["']?[ \t]*[=:][ \t]*(["'](?![$<{])[^"'\n]{8,}["']|(?![$<{"'(])[^\s"'()]*\d[^\s"'()]*(?=\s|$))/i,
  ],
];

export interface Secret {
  kind: string;
  line: number;
  from: number;
}

/** The first one in the text, or null. */
export function findSecret(text: string): Secret | null {
  let from = 0;
  for (const [index, line] of text.split('\n').entries()) {
    const found = PATTERNS.find(([, pattern]) => pattern.test(line));
    if (found) return { kind: found[0], line: index + 1, from };
    from += line.length + 1;
  }
  return null;
}
