/** Checking and formatting of JSON and YAML that may hold `{{variables}}`. */

export type Formattable = 'JSON' | 'YAML';

export const isFormattable = (language: string | null): language is Formattable =>
  language === 'JSON' || language === 'YAML';

export interface Problem {
  /** Offset in the text, or null when the parser gives no position. */
  from: number | null;
  message: string;
}

const VARIABLE = /\{\{[A-Za-z_][\w-]*(?:=[^{}\n]*)?\}\}/g;

/** Digits of the same length are valid wherever a value goes, and keep offsets. */
const mask = (text: string) => text.replace(VARIABLE, (match) => '1'.repeat(match.length));

async function prettify(text: string, language: Formattable): Promise<string> {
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

export async function checkSyntax(text: string, language: Formattable): Promise<Problem | null> {
  if (!text.trim()) return null;
  const masked = mask(text);
  try {
    // Prettier's JSON parser lets comments and trailing commas through.
    if (language === 'JSON') JSON.parse(masked);
    else await prettify(masked, language);
    return null;
  } catch (error) {
    const message = (error instanceof Error ? error.message : String(error)).split('\n')[0];
    // Prettier gives line and column; JSON.parse sometimes only a position.
    const at = (error as { loc?: { start?: { line: number; column: number } } }).loc?.start;
    const position = /at position (\d+)/.exec(message)?.[1];
    if (at) {
      const before = masked.split('\n').slice(0, at.line - 1);
      return { from: before.reduce((sum, line) => sum + line.length + 1, at.column - 1), message };
    }
    if (position) return { from: Number(position), message };
    if (language === 'JSON') {
      // Neither: Prettier finds most of the places JSON.parse rejects.
      try {
        await prettify(masked, language);
      } catch (parseError) {
        const found = (parseError as { loc?: { start?: { line: number; column: number } } }).loc
          ?.start;
        if (found) {
          const before = masked.split('\n').slice(0, found.line - 1);
          const from = before.reduce((sum, line) => sum + line.length + 1, found.column - 1);
          return { from, message };
        }
      }
    }
    return { from: null, message };
  }
}

export async function formatText(text: string, language: Formattable): Promise<string> {
  const variables: string[] = [];
  // A number no document is likely to hold stands for each variable.
  const held = text.replace(VARIABLE, (match) => `7305900${variables.push(match) - 1}0950`);
  const formatted = await prettify(held, language);
  return formatted.replace(
    /7305900(\d+)0950/g,
    (match, index) => variables[Number(index)] ?? match
  );
}
