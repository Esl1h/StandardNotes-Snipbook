/**
 * Editor themes. `app` follows the Standard Notes theme; those with an
 * `extension` come from ThemeMirror (https://thememirror.net, MIT), and the
 * colors kept here paint the bar, the panel and the dialogs to match.
 */
import type { Extension } from '@codemirror/state';
import {
  amy,
  ayuLight,
  barf,
  bespin,
  birdsOfParadise,
  boysAndGirls,
  clouds,
  cobalt,
  coolGlow,
  espresso,
  noctisLilac,
  rosePineDawn,
  smoothy,
  solarizedLight,
  tomorrow,
} from 'thememirror';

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

export interface Theme {
  label: string;
  palette: Palette;
  extension?: Extension;
}

type MirrorRow = [string, Extension, string, string, string];

const MIRROR: Record<string, MirrorRow> = {
  amy: ['Amy', amy, '#200020', '#D0D0FF', '#60B0FF'],
  'ayu-light': ['Ayu Light', ayuLight, '#fcfcfc', '#5c6166', '#fa8d3e'],
  barf: ['Barf', barf, '#15191E', '#EEF2F7', '#697A8E'],
  bespin: ['Bespin', bespin, '#2e241d', '#BAAE9E', '#5EA6EA'],
  'birds-of-paradise': ['Birds of Paradise', birdsOfParadise, '#3b2627', '#E6E1C4', '#EF5D32'],
  'boys-and-girls': ['Boys and Girls', boysAndGirls, '#000205', '#FFFFFF', '#E60065'],
  clouds: ['Clouds', clouds, '#fff', '#000', '#AF956F'],
  cobalt: ['Cobalt', cobalt, '#00254b', '#FFFFFF', '#FF9D00'],
  'cool-glow': ['Cool Glow', coolGlow, '#060521', '#E0E0E0', '#2BF1DC'],
  espresso: ['Espresso', espresso, '#FFFFFF', '#000000', '#2F6F9F'],
  'noctis-lilac': ['Noctis Lilac', noctisLilac, '#f2f1f8', '#0c006b', '#ff5792'],
  'rose-pine-dawn': ['Rosé Pine Dawn', rosePineDawn, '#faf4ed', '#575279', '#286983'],
  smoothy: ['Smoothy', smoothy, '#FFFFFF', '#000000', '#D8B229'],
  'solarized-light': ['Solarized Light', solarizedLight, '#fef7e5', '#586E75', '#859900'],
  tomorrow: ['Tomorrow', tomorrow, '#FFFFFF', '#4D4D4C', '#8959A8'],
};

const mirrored = ([label, extension, background, foreground, accent]: MirrorRow): Theme => ({
  label,
  extension,
  palette: {
    background,
    foreground,
    accent,
    muted: `color-mix(in srgb, ${foreground} 60%, ${background})`,
    keyword: accent,
    string: foreground,
    number: `color-mix(in srgb, ${accent} 60%, ${foreground})`,
    property: `color-mix(in srgb, ${accent} 30%, ${foreground})`,
    type: foreground,
  },
});

const OWN: Record<string, Theme> = {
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

export const THEMES: Record<string, Theme> = {
  ...OWN,
  ...Object.fromEntries(Object.entries(MIRROR).map(([key, row]) => [key, mirrored(row)])),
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
