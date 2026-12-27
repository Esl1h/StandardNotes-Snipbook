/** Pure text rules of Snipbook: variables, blocks and language detection. */

// No spaces or dots, so Helm, Jinja and Go templates (`{{ .Values.x }}`) are left alone.
const VARIABLE = /\{\{([A-Za-z_][\w-]*)(?:=([^{}\n]*))?\}\}/g;
// `# %% Title`, `// %% Title`, `-- %% Title`.
const BLOCK = /^[ \t]*(?:#|\/\/|--|;)[ \t]*%%[ \t]*(.*)$/;

export interface Variable {
  name: string;
  fallback: string;
  /** From `{{name=a|b|c}}`; the first is the default. */
  options?: string[];
}

// No spaces around the bars, so a shell pipe in a default stays a default.
const OPTIONS = /^[^|\s]+(\|[^|\s]+)+$/;

export function findVariables(text: string): Variable[] {
  const found = new Map<string, string>();
  for (const [, name, fallback = ''] of text.matchAll(VARIABLE)) {
    if (!found.get(name)) found.set(name, fallback);
  }
  return [...found].map(([name, raw]) => {
    if (!OPTIONS.test(raw)) return { name, fallback: raw };
    const options = raw.split('|');
    return { name, fallback: options[0], options };
  });
}

/**
 * Replaces each variable with the typed value, or else its default. One with
 * neither stays as written, so a missing value is visible in what is pasted.
 * `defaults` comes from the whole note, so a block copied alone keeps them.
 */
export function fillVariables(
  text: string,
  values: Record<string, string>,
  defaults: Variable[] = findVariables(text)
): string {
  const fallbacks = new Map(defaults.map((v) => [v.name, v.fallback]));
  return text.replace(VARIABLE, (match, name: string) => {
    const typed = Object.hasOwn(values, name) ? values[name] : '';
    return typed || fallbacks.get(name) || match;
  });
}

export interface Block {
  title: string;
  /** Offset of the marker line. */
  from: number;
  /** The lines under the marker, up to the next one. */
  body: string;
}

export function findBlocks(text: string): Block[] {
  const blocks: Array<{ title: string; from: number; lines: string[] }> = [];
  let offset = 0;
  for (const line of text.split('\n')) {
    const marker = BLOCK.exec(line);
    if (marker) {
      blocks.push({
        title: marker[1].trim() || `Block ${blocks.length + 1}`,
        from: offset,
        lines: [],
      });
    } else {
      blocks.at(-1)?.lines.push(line);
    }
    offset += line.length + 1;
  }
  // Blank lines around the body go, the indentation of its first line stays.
  return blocks.map(({ title, from, lines }) => ({
    title,
    from,
    body: lines
      .join('\n')
      .replace(/^\s*\n/, '')
      .trimEnd(),
  }));
}

const SHEBANGS: Array<[RegExp, string]> = [
  [/python/, 'Python'],
  [/node|deno|bun/, 'JavaScript'],
  [/ruby/, 'Ruby'],
  [/perl/, 'Perl'],
  [/sh\b/, 'Shell'],
];

// First match wins, so the more specific rules come first.
const HINTS: Array<[RegExp, string]> = [
  [/^FROM \S+/, 'Dockerfile'],
  [/^\s*<\?xml/, 'XML'],
  [/^\s*<(!doctype|html|div)/i, 'HTML'],
  [/^\s*(SELECT|INSERT INTO|UPDATE|CREATE (TABLE|VIEW|INDEX)|ALTER TABLE)\b/im, 'SQL'],
  [/^package \w+\s*$/m, 'Go'],
  [/^(fn |use \w+::|pub (fn|struct) )/m, 'Rust'],
  [/^(def \w+\(.*\):|from [\w.]+ import |import \w+\s*$)/m, 'Python'],
  [/^(const |let |export |function |import .+ from )/m, 'JavaScript'],
  [/^(sudo|apt|dnf|ssh|scp|cd|git|docker|podman|kubectl|curl|echo|export|systemctl) /m, 'Shell'],
  [/^[\w.-]+:([ \t]+\S.*)?\n([ \t]*(- |[\w.-]+:))/m, 'YAML'],
];

/** The language name in `@codemirror/language-data`, or null for plain text. */
export function detectLanguage(text: string): string | null {
  const shebang = /^#!.*$/m.exec(text.slice(0, text.indexOf('\n') + 1 || text.length));
  if (shebang) {
    return SHEBANGS.find(([pattern]) => pattern.test(shebang[0]))?.[1] ?? null;
  }
  // By its opening, so broken JSON is still detected and gets its error shown.
  if (/^\s*(\{\s*["}]|\[\s*["{[\]\d])/.test(text)) return 'JSON';
  // A section followed by `key=value` with a bare value; TOML quotes its strings.
  if (/^\s*([#;].*\n\s*)*\[[^\]\n]+\][ \t]*\n/.test(text) && /^[\w.-]+[ \t]*=/m.test(text)) {
    const toml = /=[ \t]*(["'[{]|true\b|false\b)/.test(text);
    return toml ? 'TOML' : 'Properties files';
  }
  // Block markers and leading comments say nothing about the language.
  const code = text.replace(/^[ \t]*(#|\/\/).*\n/gm, '');
  return HINTS.find(([pattern]) => pattern.test(code))?.[1] ?? null;
}
