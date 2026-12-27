import { useEffect, useRef } from 'react';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  indentOnInput,
  LanguageDescription,
} from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { linter, lintGutter } from '@codemirror/lint';
import {
  highlightSelectionMatches,
  openSearchPanel,
  search,
  searchKeymap,
} from '@codemirror/search';
import { Annotation, Compartment, EditorState, Transaction } from '@codemirror/state';
import {
  crosshairCursor,
  drawSelection,
  EditorView,
  highlightActiveLine,
  keymap,
  lineNumbers,
  rectangularSelection,
} from '@codemirror/view';
import { bracketColors, indentGuides, themeExtension } from './editorStyle';
import { checkSyntax, isCheckable, type Checkable } from '../core/format';

/** Marks transactions that sync the view with the prop, so they are not saved back. */
const External = Annotation.define<boolean>();

export interface Cursor {
  line: number;
  column: number;
}

interface EditorProps {
  text: string;
  /** Bumped on every note switch; recreates the view and its undo history. */
  epoch: number;
  readOnly: boolean;
  /** A name from `@codemirror/language-data`, or null for plain text. */
  language: string | null;
  wrap: boolean;
  vim: boolean;
  spellcheck: boolean;
  /** Whether the floating bar covers the top of the editor, padding the text. */
  bar: boolean;
  /** A key of `THEMES`. */
  theme: string;
  onChange: (text: string) => void;
  onCursor: (cursor: Cursor) => void;
  onView: (view: EditorView | null) => void;
  /** Registers the caret and the scroller with the app. */
  attach: (view: EditorView) => { notifyContentChange(): void } | undefined;
  /** The syntax error in JSON or YAML, as text, or empty. */
  onProblem: (problem: string) => void;
}

const lockedState = (readOnly: boolean) => [
  EditorState.readOnly.of(readOnly),
  EditorView.editable.of(!readOnly),
];

const syntaxCheck = (language: Checkable, report: (problem: string) => void) => [
  lintGutter(),
  linter(async ({ state }) => {
    const problem = await checkSyntax(state.doc.toString(), language);
    if (!problem) {
      report('');
      return [];
    }
    const { from, message } = problem;
    const line = from === null ? null : state.doc.lineAt(Math.min(from, state.doc.length));
    report(line ? `Line ${line.number}: ${message}` : message);
    return line ? [{ from: line.from, to: line.to, severity: 'error' as const, message }] : [];
  }),
];

const spellchecking = (on: boolean) => EditorView.contentAttributes.of({ spellcheck: String(on) });

export default function Editor(props: EditorProps) {
  const { text, epoch, readOnly, language, wrap, theme, vim, spellcheck, bar } = props;
  const parent = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const slots = useRef({
    locked: new Compartment(),
    language: new Compartment(),
    wrap: new Compartment(),
    theme: new Compartment(),
    vim: new Compartment(),
    spellcheck: new Compartment(),
  });
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
  });

  useEffect(() => {
    const view = new EditorView({
      parent: parent.current as HTMLDivElement,
      state: EditorState.create({
        doc: latest.current.text,
        extensions: [
          slots.current.vim.of([]),
          slots.current.spellcheck.of(spellchecking(latest.current.spellcheck)),
          lineNumbers(),
          foldGutter(),
          history(),
          drawSelection(),
          EditorState.allowMultipleSelections.of(true),
          rectangularSelection(),
          crosshairCursor(),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          highlightActiveLine(),
          highlightSelectionMatches(),
          slots.current.theme.of(themeExtension(latest.current.theme)),
          indentGuides,
          bracketColors,
          search({ top: true }),
          slots.current.locked.of(lockedState(latest.current.readOnly)),
          slots.current.language.of([]),
          slots.current.wrap.of(latest.current.wrap ? EditorView.lineWrapping : []),
          EditorView.contentAttributes.of({ 'aria-label': 'Code', tabindex: '0' }),
          keymap.of([
            ...closeBracketsKeymap,
            // The search shortcut of the stock Code editor.
            { key: 'Alt-f', run: openSearchPanel },
            ...searchKeymap,
            ...foldKeymap,
            ...defaultKeymap,
            ...historyKeymap,
            indentWithTab,
          ]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !update.transactions.some((tr) => tr.annotation(External))) {
              latest.current.onChange(update.state.doc.toString());
            }
            if (update.selectionSet || update.docChanged) {
              const { head } = update.state.selection.main;
              const line = update.state.doc.lineAt(head);
              latest.current.onCursor({ line: line.number, column: head - line.from + 1 });
            }
          }),
        ],
      }),
    });
    viewRef.current = view;
    latest.current.onView(view);
    const scroller = latest.current.attach(view);
    const resized = new ResizeObserver(() => scroller?.notifyContentChange());
    resized.observe(view.contentDOM);
    return () => {
      resized.disconnect();
      latest.current.onView(null);
      view.destroy();
      viewRef.current = null;
    };
  }, [epoch]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || view.state.doc.toString() === text) return;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: text },
      annotations: [External.of(true), Transaction.addToHistory.of(false)],
    });
  }, [text]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: slots.current.locked.reconfigure(lockedState(readOnly)),
    });
  }, [readOnly]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: slots.current.wrap.reconfigure(wrap ? EditorView.lineWrapping : []),
    });
  }, [wrap, epoch]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: slots.current.theme.reconfigure(themeExtension(theme)),
    });
  }, [theme, epoch]);

  useEffect(() => {
    viewRef.current?.dispatch({
      effects: slots.current.spellcheck.reconfigure(spellchecking(spellcheck)),
    });
  }, [spellcheck, epoch]);

  // The padding comes from a class outside the editor, which CodeMirror does
  // not watch: without a new measure the line numbers stay where they were.
  useEffect(() => {
    viewRef.current?.requestMeasure();
  }, [bar]);

  // Off on a locked note: Vim commands edit even a read only document.
  useEffect(() => {
    let stale = false;
    const apply = (extension: Parameters<Compartment['reconfigure']>[0]) => {
      if (!stale) {
        viewRef.current?.dispatch({ effects: slots.current.vim.reconfigure(extension) });
      }
    };
    if (!vim || readOnly) {
      apply([]);
    } else {
      import('@replit/codemirror-vim').then(
        (module) => apply(module.vim({ status: true })),
        (error: unknown) => console.error('Could not load the Vim mode:', error)
      );
    }
    return () => {
      stale = true;
    };
  }, [vim, readOnly, epoch]);

  // Grammars are separate chunks, fetched only for the language in use.
  useEffect(() => {
    let stale = false;
    const apply = (extension: Parameters<Compartment['reconfigure']>[0]) => {
      if (!stale) {
        viewRef.current?.dispatch({ effects: slots.current.language.reconfigure(extension) });
      }
    };
    const checks = isCheckable(language)
      ? syntaxCheck(language, (problem) => {
          if (!stale) latest.current.onProblem(problem);
        })
      : [];
    latest.current.onProblem('');
    const found = language && LanguageDescription.matchLanguageName(languages, language, false);
    if (!found) {
      apply(checks);
    } else {
      found.load().then(
        (support) => apply([support, checks]),
        (error: unknown) => {
          console.error(`Could not load the ${language} grammar:`, error);
          apply(checks);
        }
      );
    }
    return () => {
      stale = true;
    };
  }, [language, epoch]);

  return <div className="editor" ref={parent} />;
}
