import { useEffect, useRef } from 'react';
import { closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  bracketMatching,
  foldGutter,
  foldKeymap,
  HighlightStyle,
  indentOnInput,
  LanguageDescription,
  syntaxHighlighting,
} from '@codemirror/language';
import { languages } from '@codemirror/language-data';
import { linter, lintGutter } from '@codemirror/lint';
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search';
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
import { tags } from '@lezer/highlight';
import { checkSyntax, isFormattable, type Formattable } from '../core/format';

/** Marks transactions that sync the view with the prop, so they are not saved back. */
const External = Annotation.define<boolean>();

// Token colors from the theme variables, leaned toward the text color so
// they stay readable on light and dark themes.
const tone = (color: string) =>
  `color-mix(in srgb, var(--sn-stylekit-${color}-color) 60%, var(--sn-stylekit-foreground-color))`;

const highlight = HighlightStyle.define([
  { tag: [tags.keyword, tags.tagName], color: 'var(--sn-stylekit-info-color)', fontWeight: '600' },
  { tag: [tags.string, tags.regexp], color: tone('success') },
  { tag: [tags.number, tags.atom, tags.bool], color: tone('warning') },
  { tag: [tags.propertyName, tags.attributeName, tags.variableName], color: tone('info') },
  { tag: [tags.typeName, tags.className], color: tone('danger') },
  { tag: [tags.comment, tags.meta], color: 'var(--muted)', fontStyle: 'italic' },
]);

const theme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor:
      'var(--sn-stylekit-editor-background-color, var(--sn-stylekit-background-color))',
    color: 'var(--sn-stylekit-editor-foreground-color, var(--sn-stylekit-foreground-color))',
    fontSize: 'var(--sn-stylekit-font-size-editor)',
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--sn-stylekit-monospace-font, monospace)' },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    border: 'none',
    color: 'var(--muted)',
  },
  '.cm-cursor': { borderLeftColor: 'var(--sn-stylekit-foreground-color)' },
  '.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground':
    { backgroundColor: 'color-mix(in srgb, var(--sn-stylekit-info-color) 30%, transparent)' },
  '.cm-activeLine': {
    backgroundColor: 'color-mix(in srgb, var(--sn-stylekit-info-color) 8%, transparent)',
  },
});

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
  onChange: (text: string) => void;
  onCursor: (cursor: Cursor) => void;
  onView: (view: EditorView | null) => void;
  /** The syntax error in JSON or YAML, as text, or empty. */
  onProblem: (problem: string) => void;
}

const lockedState = (readOnly: boolean) => [
  EditorState.readOnly.of(readOnly),
  EditorView.editable.of(!readOnly),
];

const syntaxCheck = (language: Formattable, report: (problem: string) => void) => [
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

export default function Editor(props: EditorProps) {
  const { text, epoch, readOnly, language, wrap } = props;
  const parent = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const slots = useRef({
    locked: new Compartment(),
    language: new Compartment(),
    wrap: new Compartment(),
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
          syntaxHighlighting(highlight),
          theme,
          search({ top: true }),
          slots.current.locked.of(lockedState(latest.current.readOnly)),
          slots.current.language.of([]),
          slots.current.wrap.of(latest.current.wrap ? EditorView.lineWrapping : []),
          EditorView.contentAttributes.of({ 'aria-label': 'Code', tabindex: '0' }),
          keymap.of([
            ...closeBracketsKeymap,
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
    return () => {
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

  // Grammars are separate chunks, fetched only for the language in use.
  useEffect(() => {
    let stale = false;
    const apply = (extension: Parameters<Compartment['reconfigure']>[0]) => {
      if (!stale) {
        viewRef.current?.dispatch({ effects: slots.current.language.reconfigure(extension) });
      }
    };
    const checks = isFormattable(language)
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
