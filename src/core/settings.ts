/** Editing choices, kept as strings in the component data, never in the note. */

export type Keys = 'default' | 'vim' | 'emacs';
export type Indent = '2' | '4' | 'tab';

export interface Settings {
  keys: Keys;
  indent: Indent;
  /** Font size, in percent of the app's editor size. */
  zoom: number;
  whitespace: boolean;
  minimap: boolean;
  autocomplete: boolean;
}

export const ZOOMS = [80, 90, 100, 110, 125, 150, 175, 200];

/** Unknown stored values fall back to the defaults. */
export function readSettings(read: (key: string) => unknown): Settings {
  const oneOf = <T extends string>(key: string, allowed: readonly T[]): T =>
    allowed.find((value) => value === read(key)) ?? allowed[0];
  const zoom = Number(read('zoom'));
  return {
    keys: oneOf('keys', ['default', 'vim', 'emacs']),
    indent: oneOf('indent', ['2', '4', 'tab']),
    zoom: ZOOMS.includes(zoom) ? zoom : 100,
    whitespace: read('whitespace') === 'true',
    minimap: read('minimap') === 'true',
    autocomplete: read('autocomplete') !== 'false',
  };
}
