/** Syntax palettes. `app` follows the Standard Notes theme. */

export interface Palette {
  background: string;
  foreground: string;
  muted: string;
  accent: string;
  keyword: string;
  string: string;
  number: string;
  property: string;
  type: string;
}

const sn = (name: string) => `var(--sn-stylekit-${name}-color)`;
// Leaned toward the text color so they stay readable on light and dark themes.
const tone = (name: string) => `color-mix(in srgb, ${sn(name)} 60%, ${sn('foreground')})`;

export const THEMES: Record<string, { label: string; palette: Palette }> = {
  app: {
    label: 'App theme',
    palette: {
      background: `var(--sn-stylekit-editor-background-color, ${sn('background')})`,
      foreground: `var(--sn-stylekit-editor-foreground-color, ${sn('foreground')})`,
      muted: 'var(--muted)',
      accent: sn('info'),
      keyword: sn('info'),
      string: tone('success'),
      number: tone('warning'),
      property: tone('info'),
      type: tone('danger'),
    },
  },
  'one-dark': {
    label: 'One Dark',
    palette: {
      background: '#282c34',
      foreground: '#abb2bf',
      muted: '#8b93a3',
      accent: '#528bff',
      keyword: '#c678dd',
      string: '#98c379',
      number: '#d19a66',
      property: '#e06c75',
      type: '#e5c07b',
    },
  },
  github: {
    label: 'GitHub Light',
    palette: {
      background: '#ffffff',
      foreground: '#1f2328',
      muted: '#59636e',
      accent: '#0969da',
      keyword: '#cf222e',
      string: '#0a3069',
      number: '#0550ae',
      property: '#6639ba',
      type: '#953800',
    },
  },
  dracula: {
    label: 'Dracula',
    palette: {
      background: '#282a36',
      foreground: '#f8f8f2',
      muted: '#8e9ac2',
      accent: '#bd93f9',
      keyword: '#ff79c6',
      string: '#f1fa8c',
      number: '#bd93f9',
      property: '#50fa7b',
      type: '#8be9fd',
    },
  },
};

/**
 * Re-declares the app's theme variables for a fixed palette, so the bar, the
 * panel and the dialogs follow it too. `app` overrides nothing.
 */
export function chromeVariables(name: string): Record<string, string> {
  if (name === 'app' || !THEMES[name]) return {};
  const { background, foreground, accent } = THEMES[name].palette;
  const mix = (amount: number) => `color-mix(in srgb, ${foreground} ${amount}%, ${background})`;
  return {
    '--sn-stylekit-background-color': background,
    '--sn-stylekit-foreground-color': foreground,
    '--sn-stylekit-contrast-background-color': mix(6),
    '--sn-stylekit-contrast-foreground-color': foreground,
    '--sn-stylekit-secondary-background-color': mix(14),
    '--sn-stylekit-border-color': mix(20),
    '--sn-stylekit-info-color': accent,
    '--sn-stylekit-info-contrast-color': background,
    '--muted': mix(70),
  };
}
