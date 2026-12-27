import { LanguageDescription } from '@codemirror/language';
import { languages } from '@codemirror/language-data';

// Where the first extension of the language list is not the usual one.
const EXTENSIONS: Record<string, string> = {
  C: 'c',
  'C++': 'cpp',
  'Properties files': 'ini',
  Python: 'py',
  Ruby: 'rb',
  YAML: 'yaml',
};

/** A file name from a title and a language: no path or reserved characters. */
export function fileNameFor(title: string, language: string | null): string {
  const name = [...title]
    .filter((char) => char.charCodeAt(0) >= 32 && !'\\/:*?"<>|'.includes(char))
    .join('')
    .replace(/\s+/g, '-')
    .replace(/^[.-]+/, '')
    .slice(0, 80);
  if (language === 'Dockerfile') return 'Dockerfile';
  const found = language && LanguageDescription.matchLanguageName(languages, language, false);
  const extension = (language && EXTENSIONS[language]) || (found && found.extensions[0]);
  return `${name || 'snippet'}.${extension || 'txt'}`;
}

/** Saves `text` as a file through a temporary link. */
export function downloadFile(text: string, fileName: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoked after the click has started the download.
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
