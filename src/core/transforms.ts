/** Text tools of the command palette. All run locally. */

const bytesToBase64 = (text: string) =>
  btoa(Array.from(new TextEncoder().encode(text), (byte) => String.fromCharCode(byte)).join(''));

const base64ToText = (encoded: string) => {
  const binary = atob(encoded.replace(/\s/g, '').replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
};

/** Keeps the final line break out of the sorted lines. */
const onLines = (change: (lines: string[]) => string[]) => (text: string) => {
  const end = text.endsWith('\n') ? '\n' : '';
  return change(text.slice(0, text.length - end.length).split('\n')).join('\n') + end;
};

export const TRANSFORMS: Array<{ name: string; run: (text: string) => string }> = [
  { name: 'Base64 encode', run: bytesToBase64 },
  { name: 'Base64 decode', run: base64ToText },
  { name: 'URL encode', run: encodeURIComponent },
  { name: 'URL decode', run: decodeURIComponent },
  { name: 'Sort lines', run: onLines((lines) => [...lines].sort((a, b) => a.localeCompare(b))) },
  { name: 'Remove duplicate lines', run: onLines((lines) => [...new Set(lines)]) },
  { name: 'Trim trailing spaces', run: (text) => text.replace(/[ \t]+$/gm, '') },
  { name: 'Uppercase', run: (text) => text.toUpperCase() },
  { name: 'Lowercase', run: (text) => text.toLowerCase() },
];

/** Header and payload of a JWT. The signature is not verified. */
export function decodeJwt(token: string): string {
  const parts = token.trim().split('.');
  if (parts.length !== 3) throw new Error('Not a JWT');
  const [header, payload] = parts.slice(0, 2).map((part) => JSON.parse(base64ToText(part)));
  return JSON.stringify({ header, payload }, null, 2);
}
