/**
 * The languages of `@codemirror/language-data`, plus the names the stock Code
 * editor offered that it lacks. Template dialects without a mode of their own
 * are highlighted as HTML.
 */
import { LanguageDescription, LanguageSupport, StreamLanguage } from '@codemirror/language';
import { languages as base } from '@codemirror/language-data';

const jinja = async () => (await import('@codemirror/lang-jinja')).jinja();
const html = async () => (await import('@codemirror/lang-html')).html();

const EXTRA: Array<[string, () => Promise<LanguageSupport>]> = [
  ['Django', jinja],
  ['Jinja2', jinja],
  ['Tornado', jinja],
  ['Twig', jinja],
  ['ASP.NET', html],
  ['Embedded JavaScript', html],
  ['Embedded Ruby', html],
  ['Java Server Pages', html],
  ['Smarty', html],
  ['Soy', html],
  [
    'GitHub Flavored Markdown',
    async () => {
      const { markdown, markdownLanguage } = await import('@codemirror/lang-markdown');
      return markdown({ base: markdownLanguage });
    },
  ],
  [
    'PEG.js',
    async () => {
      const { pegjs } = await import('@codemirror/legacy-modes/mode/pegjs');
      return new LanguageSupport(StreamLanguage.define(pegjs));
    },
  ],
];

export const languages: LanguageDescription[] = [
  ...base,
  ...EXTRA.map(([name, load]) => LanguageDescription.of({ name, load })),
];

/** The name used here for a mode name of the stock Code editor, or null. */
export function fromCodeMode(mode: string): string | null {
  const renamed: Record<string, string> = {
    'Plain Text': 'plain',
    'TypeScript-JSX': 'TSX',
    'Vue.js Component': 'Vue',
    'Haskell (Literate)': 'Haskell',
  };
  return (
    renamed[mode] ?? LanguageDescription.matchLanguageName(languages, mode, false)?.name ?? null
  );
}
