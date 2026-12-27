import { acceptCompletion, insertBracket } from '@codemirror/autocomplete';
import {
  cursorCharLeft,
  cursorCharRight,
  cursorLineDown,
  cursorLineUp,
  indentLess,
  indentMore,
  redo,
  undo,
} from '@codemirror/commands';
import type { EditorView } from '@codemirror/view';

const SYMBOLS = ['{', '}', '[', ']', '(', ')', '|', '/', '\\', '-', '_', '=', '$', '"', "'", '`'];

const COMMANDS: Array<[string, string, (view: EditorView) => boolean]> = [
  // Like the Tab key: it takes the suggestion when one is open.
  ['⇥', 'Indent', (view) => acceptCompletion(view) || indentMore(view)],
  ['⇤', 'Outdent', indentLess],
  ['↶', 'Undo', undo],
  ['↷', 'Redo', redo],
  ['←', 'Left', cursorCharLeft],
  ['→', 'Right', cursorCharRight],
  ['↑', 'Up', cursorLineUp],
  ['↓', 'Down', cursorLineDown],
];

const type = (view: EditorView, symbol: string) => {
  const bracket = insertBracket(view.state, symbol);
  view.dispatch(bracket ?? view.state.replaceSelection(symbol), {
    scrollIntoView: true,
    userEvent: 'input.type',
  });
};

/** The keys a phone keyboard hides, one tap away above it. */
export default function KeyBar({ view, vim }: { view: () => EditorView | null; vim: boolean }) {
  const run = (action: (view: EditorView) => unknown) => () => {
    const current = view();
    if (current) action(current);
  };
  return (
    // Keeps the focus, and so the phone keyboard, on the editor.
    <div
      className="key-bar"
      role="toolbar"
      aria-label="Code keys"
      onPointerDown={(event) => event.preventDefault()}
    >
      {vim && (
        // Phone keyboards have no Escape, and Vim cannot do without it.
        <button
          type="button"
          onClick={run((current) => {
            void import('@replit/codemirror-vim').then(({ getCM, Vim }) => {
              const editor = getCM(current);
              if (editor) Vim.handleKey(editor, '<Esc>', 'user');
            });
          })}
        >
          Esc
        </button>
      )}
      {COMMANDS.map(([label, name, command]) => (
        <button key={name} type="button" aria-label={name} onClick={run(command)}>
          {label}
        </button>
      ))}
      {SYMBOLS.map((symbol) => (
        <button key={symbol} type="button" onClick={run((current) => type(current, symbol))}>
          {symbol}
        </button>
      ))}
    </div>
  );
}
