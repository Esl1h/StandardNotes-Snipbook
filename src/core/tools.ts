/** Generators and converters of the command palette. All run locally. */
import { v4 as uuid } from 'uuid';

export const newUuid = () => uuid();

// Without look-alikes (0 O 1 l I) and without what shells and URLs interpret.
const ALPHABET = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789-_.+=';

export function newPassword(length = 24): string {
  // Bytes past the last whole multiple are dropped, so no character is favoured.
  const limit = 256 - (256 % ALPHABET.length);
  let password = '';
  while (password.length < length) {
    for (const byte of crypto.getRandomValues(new Uint8Array(length))) {
      if (byte < limit && password.length < length) password += ALPHABET[byte % ALPHABET.length];
    }
  }
  return password;
}

/** Unix seconds or milliseconds to ISO, a date to seconds, and nothing to now. */
export function convertTimestamp(text: string, now = Date.now()): string {
  const value = text.trim();
  const unix = /^\d{10}(\d{3})?$/.test(value);
  const time = !value
    ? now
    : unix
      ? Number(value) * (value.length === 10 ? 1000 : 1)
      : Date.parse(value);
  if (Number.isNaN(time)) throw new Error('Not a timestamp or date');
  return `${new Date(time).toISOString()}\n${Math.floor(time / 1000)}`;
}

export async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
