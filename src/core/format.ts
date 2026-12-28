/** Checking of JSON, YAML, TOML, XML and INI, and formatting of JSON, YAML, SQL and XML, with `{{variables}}`. */

// Language names of `@codemirror/language-data` and their `sql-formatter` dialect.
const SQL = {
  SQL: 'sql',
  MySQL: 'mysql',
  PostgreSQL: 'postgresql',
  'MariaDB SQL': 'mariadb',
} as const;
export type Formattable = 'JSON' | 'YAML' | 'XML' | keyof typeof SQL;
// The name `@codemirror/language-data` gives INI files.
export const INI = 'Properties files';
export type Checkable = 'JSON' | 'YAML' | 'TOML' | 'XML' | typeof INI;

export const isFormattable = (language: string | null): language is Formattable =>
  ['JSON', 'YAML', 'XML'].includes(language ?? '') || Object.hasOwn(SQL, language ?? '');

export const isCheckable = (language: string | null): language is Checkable =>
  ['JSON', 'YAML', 'TOML', 'XML', INI].includes(language ?? '');

export interface Problem {
  /** Offset in the text, or null when the parser gives no position. */
  from: number | null;
  message: string;
}

const VARIABLE = /\{\{[A-Za-z_][\w-]*(?:=[^{}\n]*)?\}\}/g;

/** Digits of the same length are valid wherever a value goes, and keep offsets. */
const mask = (text: string) => text.replace(VARIABLE, (match) => '1'.repeat(match.length));

async function prettify(text: string, language: 'JSON' | 'YAML'): Promise<string> {
  const { format } = await import('prettier/standalone');
  if (language === 'YAML') {
    const yaml = await import('prettier/plugins/yaml');
    return format(text, { parser: 'yaml', plugins: [yaml] });
  }
  const [babel, estree] = await Promise.all([
    import('prettier/plugins/babel'),
    import('prettier/plugins/estree'),
  ]);
  return format(text, { parser: 'json', plugins: [babel, estree.default] });
}

const offsetOf = (text: string, line: number, column: number) =>
  text
    .split('\n')
    .slice(0, line - 1)
    .reduce((sum, current) => sum + current.length + 1, column - 1);

/** The browser's own parser; its report is worded differently in each engine. */
function checkXml(text: string): Problem | null {
  const failure = new DOMParser()
    .parseFromString(text, 'application/xml')
    .querySelector('parsererror');
  if (!failure) return null;
  const report = failure.textContent ?? '';
  const at = /line (?:number )?(\d+)(?:,| at)? column (\d+)/i.exec(report);
  const reason = /column \d+: *([^\n]+)/i.exec(report)?.[1];
  return {
    from: at ? offsetOf(text, Number(at[1]), Number(at[2])) : null,
    message: reason ?? 'Invalid XML',
  };
}

/**
 * INI has no standard, so this rejects only what no dialect reads: a broken
 * section header, a value without a key, or words without `=` or `:`.
 */
function checkIni(text: string): Problem | null {
  let from = 0;
  let continued = false;
  for (const line of text.split('\n')) {
    const content = line.trim();
    const skipped = continued || !content || /^[#;!]/.test(content) || /^\s/.test(line);
    continued = content.endsWith('\\');
    if (!skipped) {
      const message = content.startsWith('[')
        ? !/^\[[^\]]*(\]|\][ \t]*[#;].*)$/.test(content) && 'Unclosed section header'
        : /^[=:]/.test(content)
          ? 'Value without a key'
          : !/[=:]/.test(content) &&
            /\s/.test(content) &&
            !content.startsWith('!') &&
            'Missing = or :';
      if (message) return { from, message };
    }
    from += line.length + 1;
  }
  return null;
}

export async function checkSyntax(text: string, language: Checkable): Promise<Problem | null> {
  if (!text.trim()) return null;
  const masked = mask(text);
  if (language === 'XML') return checkXml(masked);
  if (language === INI) return checkIni(masked);
  try {
    // Prettier's JSON parser lets comments and trailing commas through.
    if (language === 'JSON') JSON.parse(masked);
    else if (language === 'TOML') (await import('smol-toml')).parse(masked);
    else await prettify(masked, language);
    return null;
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).split('\n')[0];
    // Prettier gives line and column; JSON.parse sometimes only a position.
    const at = (error as { loc?: { start?: { line: number; column: number } } }).loc?.start;
    const position = /at position (\d+)/.exec(message)?.[1];
    // smol-toml puts them on the error itself.
    const { line, column } = error as { line?: number; column?: number };
    if (language === 'TOML' && line && column) {
      return { from: offsetOf(masked, line, column), message };
    }
    if (at) return { from: offsetOf(masked, at.line, at.column), message };
    if (position) return { from: Number(position), message };
    if (language === 'JSON') {
      // Neither: Prettier finds most of the places JSON.parse rejects.
      try {
        await prettify(masked, language);
      } catch (parseError) {
        const found = (parseError as { loc?: { start?: { line: number; column: number } } }).loc
          ?.start;
        if (found) return { from: offsetOf(masked, found.line, found.column), message };
      }
    }
    return { from: null, message };
  }
}

/** Runs `change` with each variable held by a number, and puts them back after. */
async function holding(text: string, change: (held: string) => Promise<string>): Promise<string> {
  const variables: string[] = [];
  // A number no document is likely to hold stands for each variable. Its fixed
  // width tells it from digits beside it, and it is still a safe integer.
  const held = text.replace(VARIABLE, (match) => {
    const index = String(variables.push(match) - 1).padStart(5, '0');
    return `7305900${index}0950`;
  });
  const changed = await change(held);
  return changed.replace(
    /7305900(\d{5})0950/g,
    (match, index) => variables[Number(index)] ?? match
  );
}

async function reformat(text: string, language: Formattable): Promise<string> {
  if (language === 'JSON' || language === 'YAML') return prettify(text, language);
  if (language === 'XML') {
    const { default: xml } = await import('xml-formatter');
    const formatted = xml(text, {
      indentation: '  ',
      collapseContent: true,
      lineSeparator: '\n',
      throwOnFailure: true,
    });
    return `${formatted}\n`;
  }
  const { format } = await import('sql-formatter');
  return `${format(text, { language: SQL[language], keywordCase: 'preserve' })}\n`;
}

export const formatText = (text: string, language: Formattable) =>
  holding(text, (held) => reformat(held, language));

export class InexactNumber extends Error {
  constructor() {
    super('a number is too large to keep exact');
  }
}

const JSON_TOKEN = /"(?:\\.|[^"\\])*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g;

export const jsonToYaml = (text: string) =>
  holding(text, async (held) => {
    const { stringify } = await import('yaml');
    const value: unknown = JSON.parse(held);
    const inexact = held
      .match(JSON_TOKEN)
      ?.some((token) => /^-?\d+$/.test(token) && !Number.isSafeInteger(Number(token)));
    if (inexact) throw new InexactNumber();
    return stringify(value);
  });

export const yamlToJson = (text: string) =>
  holding(text, async (held) => {
    const { parse } = await import('yaml');
    const exact = (_key: string, value: unknown) => {
      if (typeof value !== 'bigint') return value;
      if (!Number.isSafeInteger(Number(value))) throw new InexactNumber();
      return Number(value);
    };
    return `${JSON.stringify(parse(held, { intAsBigInt: true }), exact, 2)}\n`;
  });
