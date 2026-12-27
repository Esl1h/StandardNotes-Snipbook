import { useMemo, useRef, useState } from 'react';
import { languages } from '@codemirror/language-data';
import type { EditorView } from '@codemirror/view';
import { copyText } from '../core/clipboard';
import { formatText, isFormattable } from '../core/format';
import { detectLanguage, fillVariables, findBlocks, findVariables } from '../core/snippet';
import Editor, { type Cursor } from './Editor';
import KeyBar from './KeyBar';

const LANGUAGE_NAMES = languages.map((language) => language.name).sort();
export const AUTO = 'auto';
export const PLAIN = 'plain';

interface WorkspaceProps {
  text: string;
  epoch: number;
  locked: boolean;
  mobile: boolean;
  /** `auto`, `plain` or a language name. */
  language: string;
  wrap: boolean;
  onChange: (text: string) => void;
  onLanguage: (language: string) => void;
  onWrap: (wrap: boolean) => void;
}

export default function Workspace(props: WorkspaceProps) {
  const { text, locked, mobile, language, wrap } = props;
  const view = useRef<EditorView | null>(null);
  const [cursor, setCursor] = useState<Cursor>({ line: 1, column: 1 });
  const [panel, setPanel] = useState(!mobile);
  // Memory only: these are often passwords and tokens, never saved or synced.
  const [values, setValues] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const [problem, setProblem] = useState('');

  const variables = useMemo(() => findVariables(text), [text]);
  const blocks = useMemo(() => findBlocks(text), [text]);
  const detected = useMemo(() => detectLanguage(text), [text]);
  const active = language === AUTO ? detected : language === PLAIN ? null : language;
  const hasPanel = variables.length > 0 || blocks.length > 0;

  const copy = async (source: string, label: string) => {
    const copied = await copyText(fillVariables(source, values, variables));
    setStatus(copied ? `${label} copied` : 'The app did not allow copying');
  };

  const format = async () => {
    const current = view.current;
    if (!current || !isFormattable(active)) return;
    const before = current.state.doc.toString();
    try {
      const after = await formatText(before, active);
      // Typing, or another note, while the formatter loaded: leave it be.
      if (view.current !== current || current.state.doc.toString() !== before) return;
      if (after !== before) {
        // A user edit: saved to the note, and undo brings the old text back.
        current.dispatch({ changes: { from: 0, to: before.length, insert: after } });
      }
      setStatus('Formatted');
    } catch {
      setStatus('Fix the error before formatting');
    }
  };

  const jump = (offset: number) => {
    view.current?.dispatch({ selection: { anchor: offset }, scrollIntoView: true });
    view.current?.focus();
  };

  return (
    <div className="workspace">
      <header className="top-bar">
        <select
          aria-label="Language"
          value={language}
          onChange={(event) => props.onLanguage(event.target.value)}
        >
          <option value={AUTO}>Auto ({detected ?? 'Plain text'})</option>
          <option value={PLAIN}>Plain text</option>
          {LANGUAGE_NAMES.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        {isFormattable(active) && (
          <button type="button" disabled={locked} onClick={() => void format()}>
            Format
          </button>
        )}
        <button type="button" aria-pressed={wrap} onClick={() => props.onWrap(!wrap)}>
          Wrap
        </button>
        <button
          type="button"
          disabled={!hasPanel}
          aria-pressed={panel}
          onClick={() => setPanel(!panel)}
        >
          Snippets
        </button>
        <button type="button" className="primary" onClick={() => void copy(text, 'Note')}>
          Copy
        </button>
      </header>
      {locked && <p className="notice">This note is locked: it can be read, not edited.</p>}
      <div className="body">
        <Editor
          text={text}
          epoch={props.epoch}
          readOnly={locked}
          language={active}
          wrap={wrap}
          onChange={props.onChange}
          onCursor={setCursor}
          onProblem={setProblem}
          onView={(current) => {
            view.current = current;
          }}
        />
        {panel && hasPanel && (
          <aside className="panel" aria-label="Snippets">
            {variables.length > 0 && (
              <section>
                <h2>Variables</h2>
                {variables.map(({ name, fallback }) => (
                  <label key={name}>
                    <span>{name}</span>
                    <input
                      value={values[name] ?? ''}
                      placeholder={fallback}
                      autoComplete="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      onChange={(event) => setValues({ ...values, [name]: event.target.value })}
                    />
                  </label>
                ))}
              </section>
            )}
            {blocks.length > 0 && (
              <section>
                <h2>Blocks</h2>
                <ul>
                  {blocks.map((block) => (
                    <li key={block.from}>
                      <button type="button" className="title" onClick={() => jump(block.from)}>
                        {block.title}
                      </button>
                      <button
                        type="button"
                        aria-label={`Copy ${block.title}`}
                        onClick={() => void copy(block.body, block.title)}
                      >
                        Copy
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        )}
      </div>
      {mobile && !locked && <KeyBar view={() => view.current} />}
      <footer className="status-bar">
        <span role="status">{status}</span>
        {problem && (
          <span className="problem" title={problem}>
            {problem}
          </span>
        )}
        <span>
          Ln {cursor.line}, Col {cursor.column}
        </span>
        <span>{active ?? 'Plain text'}</span>
      </footer>
    </div>
  );
}
