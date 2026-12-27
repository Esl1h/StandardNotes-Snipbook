/** The parts of the editor that the settings turn on and off. */
import {
  acceptCompletion,
  autocompletion,
  closeCompletion,
  completeAnyWord,
  completionStatus,
  moveCompletionSelection,
  startCompletion,
  type CompletionContext,
} from '@codemirror/autocomplete';
import { indentUnit } from '@codemirror/language';
import { EditorState, Prec, type Extension } from '@codemirror/state';
import {
  EditorView,
  highlightTrailingWhitespace,
  highlightWhitespace,
  keymap,
} from '@codemirror/view';
import { findVariables } from '../core/snippet';
import type { Indent, Keys, Settings } from '../core/settings';

export const indentation = (indent: Indent): Extension => [
  indentUnit.of(indent === 'tab' ? '\t' : ' '.repeat(Number(indent))),
  EditorState.tabSize.of(indent === 'tab' ? 4 : Number(indent)),
];

export const whitespace = (on: boolean): Extension =>
  on ? [highlightWhitespace(), highlightTrailingWhitespace()] : [];

/** The names of the note's variables, offered once `{{` is typed. */
function variableNames(context: CompletionContext) {
  const typed = context.matchBefore(/\{\{[\w-]*/);
  if (!typed) return null;
  return {
    from: typed.from + 2,
    options: findVariables(context.state.doc.toString()).map(({ name }) => ({
      label: name,
      type: 'variable',
    })),
  };
}

const whenOpen = (command: (view: EditorView) => boolean) => (view: EditorView) =>
  completionStatus(view.state) === 'active' && command(view);

/**
 * Words of the note, what the language offers and variable names. Tab takes a
 * suggestion, so that Enter always starts a new line.
 */
export const completion = (on: boolean): Extension =>
  on
    ? [
        autocompletion({ defaultKeymap: false }),
        EditorState.languageData.of(() => [
          { autocomplete: completeAnyWord },
          { autocomplete: variableNames },
        ]),
        Prec.highest(
          keymap.of([
            { key: 'Tab', run: whenOpen(acceptCompletion) },
            { key: 'Escape', run: closeCompletion },
            { key: 'ArrowDown', run: whenOpen(moveCompletionSelection(true)) },
            { key: 'ArrowUp', run: whenOpen(moveCompletionSelection(false)) },
            { key: 'Ctrl-Space', run: startCompletion },
          ])
        ),
      ]
    : [];

const URL = /\bhttps?:\/\/[^\s"'`<>)\]}]+/g;

/** The link at a position of the text, if any. */
export function linkAt(text: string, offset: number): string | undefined {
  for (const match of text.matchAll(URL)) {
    if (offset >= match.index && offset <= match.index + match[0].length) {
      return match[0].replace(/[.,;:]+$/, '');
    }
  }
  return undefined;
}

export const openLink = (view: EditorView, position: number): boolean => {
  const line = view.state.doc.lineAt(position);
  const url = linkAt(line.text, position - line.from);
  if (url) window.open(url, '_blank', 'noopener,noreferrer');
  return Boolean(url);
};

/** Ctrl or Cmd and click opens a link; a plain click only places the caret. */
export const links = EditorView.domEventHandlers({
  mousedown: (event, view) => {
    if (!(event.ctrlKey || event.metaKey)) return false;
    const position = view.posAtCoords({ x: event.clientX, y: event.clientY });
    if (position === null || !openLink(view, position)) return false;
    event.preventDefault();
    return true;
  },
});

/** Loaded only when chosen. */
export async function keyBindings(keys: Keys): Promise<Extension> {
  if (keys === 'vim') return (await import('@replit/codemirror-vim')).vim({ status: true });
  // Above the default keys, or Ctrl+A would select all before Emacs sees it.
  if (keys === 'emacs') return Prec.highest((await import('@replit/codemirror-emacs')).emacs());
  return [];
}

export async function minimap(on: Settings['minimap']): Promise<Extension> {
  if (!on) return [];
  const { showMinimap } = await import('@replit/codemirror-minimap');
  return showMinimap.of({
    create: () => ({ dom: document.createElement('div') }),
    displayText: 'blocks',
  });
}
