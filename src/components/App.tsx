import React from 'react';
import type { EditorView } from '@codemirror/view';
import { fromCodeMode } from '../core/languages';
import { NoteBridge } from '../core/noteBridge';
import { readSettings } from '../core/settings';
import ErrorBoundary from './ErrorBoundary';
import Workspace, { AUTO } from './Workspace';

/** How long to wait for Standard Notes to stream the note before saying so */
const NOTE_WAIT_MS = 5000;

interface AppState {
  text: string;
  noteId: string;
  /** Bumped on every note switch; resets the undo history */
  epoch: number;
  locked: boolean;
  spellcheck: boolean;
  noteReceived: boolean;
  waitTimedOut: boolean;
}

const preview = (text: string) => text.slice(0, 200);

/** Connects to Standard Notes and shows the editor once the note arrives. */
export default class App extends React.Component<Record<string, never>, AppState> {
  bridge: NoteBridge;
  waitTimer?: ReturnType<typeof setTimeout>;

  constructor(props: Record<string, never>) {
    super(props);
    // Nothing is editable until the note arrives: typing would have no note to go to.
    this.state = {
      text: '',
      noteId: '',
      epoch: 0,
      locked: false,
      spellcheck: false,
      noteReceived: false,
      waitTimedOut: false,
    };
    this.bridge = new NoteBridge(
      {
        setEditorRawText: (text, noteId) => this.setState({ text, noteId, noteReceived: true }),
        clearUndoHistory: () => this.setState(({ epoch }) => ({ epoch: epoch + 1 })),
        setSpellcheck: (spellcheck) => {
          if (spellcheck !== this.state.spellcheck) this.setState({ spellcheck });
        },
        setLocked: (locked) => {
          if (locked !== this.state.locked) this.setState({ locked });
        },
      },
      preview
    );
  }

  componentDidMount() {
    this.waitTimer = setTimeout(() => this.setState({ waitTimedOut: true }), NOTE_WAIT_MS);
  }

  componentWillUnmount() {
    clearTimeout(this.waitTimer);
  }

  handleChange = (text: string) => {
    this.setState({ text });
    this.bridge.onEditorValueChanged(text);
  };

  attach = (view: EditorView) =>
    this.bridge.attachEditor(
      view.scrollDOM,
      {
        getOffset: () => view.state.selection.main.head,
        restore: (offset) => {
          view.focus();
          if (offset !== undefined) {
            const anchor = Math.min(offset, view.state.doc.length);
            view.dispatch({ selection: { anchor }, scrollIntoView: true });
          }
          return true;
        },
      },
      {
        moveCaretToEnd: () => {
          view.focus();
          view.dispatch({ selection: { anchor: view.state.doc.length } });
        },
      }
    );

  // Choices live in the component data, never in the note.
  setPreference(key: string, value: string) {
    this.bridge.setPreference(key, value);
    this.forceUpdate();
  }

  preference(key: string, fallback: string): string {
    const value = this.bridge.getPreference(key);
    return typeof value === 'string' ? value : fallback;
  }

  render() {
    const { text, noteId, epoch, locked, noteReceived, waitTimedOut } = this.state;
    if (!noteReceived) {
      return (
        <div className="note-status" role="status">
          {waitTimedOut
            ? 'The note was not received from Standard Notes. Close and reopen it, or restart the app.'
            : 'Waiting for the note...'}
        </div>
      );
    }
    const mobile =
      this.bridge.environment === 'mobile' ||
      ['ios', 'android'].includes(this.bridge.platform ?? '');
    const languageKey = `language:${noteId}`;
    // The choice made here, else the one made in Code, else the default.
    const inherited = this.bridge.codeLanguage && fromCodeMode(this.bridge.codeLanguage);
    return (
      <ErrorBoundary rawText={text} onRawTextChange={this.handleChange} resetKey={epoch}>
        <Workspace
          key={noteId}
          text={text}
          attach={this.attach}
          epoch={epoch}
          locked={locked}
          mobile={mobile}
          language={this.preference(languageKey, inherited || this.preference('language', AUTO))}
          spellcheck={this.state.spellcheck}
          onDefaultLanguage={(language) => this.setPreference('language', language)}
          wrap={this.preference('wrap', 'true') === 'true'}
          theme={this.preference('theme', 'app')}
          bar={this.preference('bar', 'true') === 'true'}
          onBar={(bar) => this.setPreference('bar', String(bar))}
          settings={readSettings((key) => this.bridge.getPreference(key))}
          onSetting={(key, value) => this.setPreference(key, String(value))}
          onChange={this.handleChange}
          onLanguage={(language) => this.setPreference(languageKey, language)}
          onWrap={(wrap) => this.setPreference('wrap', String(wrap))}
          onTheme={(theme) => this.setPreference('theme', theme)}
        />
      </ErrorBoundary>
    );
  }
}
