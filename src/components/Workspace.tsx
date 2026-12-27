import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { languages } from '../core/languages';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Palette as PaletteIcon,
  PanelRight,
  Settings2,
  SquareTerminal,
  WandSparkles,
  WrapText,
} from 'lucide-react';
import type { EditorView } from '@codemirror/view';
import type { Settings } from '../core/settings';
import { copyText } from '../core/clipboard';
import { downloadFile, fileNameFor } from '../core/download';
import { formatText, InexactNumber, isFormattable, jsonToYaml, yamlToJson } from '../core/format';
import { findSecret } from '../core/secrets';
import { detectLanguage, fillVariables, findBlocks, findVariables } from '../core/snippet';
import { chromeVariables, THEMES } from '../core/themes';
import { convertTimestamp, newPassword, newUuid, sha256 } from '../core/tools';
import { decodeJwt, TRANSFORMS } from '../core/transforms';
import Compare from './Compare';
import { openLink } from './editorFeatures';
import Editor, { type Cursor } from './Editor';
import KeyBar from './KeyBar';
import Palette, { type Command } from './Palette';
import SettingsDialog from './SettingsDialog';

const LANGUAGE_NAMES = languages.map((language) => language.name).sort();
const TEXT_TOOLS = [
  { name: 'Convert JSON to YAML', run: jsonToYaml },
  { name: 'Convert YAML to JSON', run: yamlToJson },
  ...TRANSFORMS,
];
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
  spellcheck: boolean;
  /** The language notes without a choice of their own open with. */
  onDefaultLanguage: (language: string) => void;
  settings: Settings;
  onSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => void;
  theme: string;
  /** The floating bar is shown. */
  bar: boolean;
  onBar: (bar: boolean) => void;
  attach: (view: EditorView) => { notifyContentChange(): void } | undefined;
  onChange: (text: string) => void;
  onLanguage: (language: string) => void;
  onWrap: (wrap: boolean) => void;
  onTheme: (theme: string) => void;
}

export default function Workspace(props: WorkspaceProps) {
  const { text, locked, mobile, language, wrap, settings, bar } = props;
  const [configuring, setConfiguring] = useState(false);
  const toggleKeys = (keys: Settings['keys']) =>
    props.onSetting('keys', settings.keys === keys ? 'default' : keys);
  const view = useRef<EditorView | null>(null);
  const [cursor, setCursor] = useState<Cursor>({ line: 1, column: 1 });
  const [panel, setPanel] = useState(!mobile);
  // Memory only: these are often passwords and tokens, never saved or synced.
  const [values, setValues] = useState<Record<string, string>>({});
  const [status, setStatus] = useState('');
  const [problem, setProblem] = useState('');

  const [palette, setPalette] = useState(false);
  const [comparing, setComparing] = useState(false);
  // Shown beside the note, so what it came from is kept.
  const [result, setResult] = useState<{ title: string; text: string; note?: string }>();

  const variables = useMemo(() => findVariables(text), [text]);
  const blocks = useMemo(() => findBlocks(text), [text]);
  const detected = useMemo(() => detectLanguage(text), [text]);
  const active = language === AUTO ? detected : language === PLAIN ? null : language;
  const secret = useMemo(() => findSecret(text), [text]);
  const hasPanel = variables.length > 0 || blocks.length > 0;

  const copy = (source: string, label: string) =>
    put(fillVariables(source, values, variables), label);

  const put = async (value: string, label: string) => {
    const copied = await copyText(value);
    setStatus(copied ? `${label} copied` : 'The app did not allow copying');
  };

  /** Filled like a copy, so the file is ready to run. */
  const download = (source: string, title: string) => {
    const name = fileNameFor(title, active);
    downloadFile(fillVariables(source, values, variables), name);
    setStatus(`${name} saved`);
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

  /** The selection, or the whole note when nothing is selected. */
  const target = () => {
    const current = view.current;
    if (!current) return null;
    const { from, to } = current.state.selection.main;
    const range = from === to ? { from: 0, to: current.state.doc.length } : { from, to };
    return { current, ...range, text: current.state.sliceDoc(range.from, range.to) };
  };

  const transform = async (name: string, change: (text: string) => string | Promise<string>) => {
    const found = target();
    if (!found || locked) return;
    const before = found.current.state.doc;
    try {
      const insert = await change(found.text);
      // Typing, or another note, while a converter loaded: leave it be.
      if (view.current !== found.current || found.current.state.doc !== before) return;
      found.current.dispatch({ changes: { from: found.from, to: found.to, insert } });
      found.current.focus();
      setStatus(name);
    } catch (error) {
      const reason =
        error instanceof InexactNumber ? error.message : 'the text is not in that format';
      setStatus(`${name} failed: ${reason}`);
    }
  };

  /** The selected text alone, empty without a selection. */
  const selection = () => {
    const state = view.current?.state;
    return state ? state.sliceDoc(state.selection.main.from, state.selection.main.to) : '';
  };

  const show = async (
    title: string,
    make: () => string | Promise<string>,
    failure: string,
    note?: string
  ) => {
    try {
      setResult({ title, text: await make(), note });
    } catch {
      setStatus(failure);
    }
  };

  const commands: Command[] = [
    ...(isFormattable(active) && !locked
      ? [{ name: 'Format document', run: () => void format() }]
      : []),
    ...(locked
      ? []
      : TEXT_TOOLS.map(({ name, run }) => ({ name, run: () => transform(name, run) }))),
    {
      name: 'Decode JWT',
      run: () =>
        void show(
          'Decoded JWT',
          () => decodeJwt(target()?.text ?? ''),
          'Select a JWT to decode it',
          'The signature is not verified.'
        ),
    },
    { name: 'Generate UUID', run: () => void show('UUID', newUuid, 'Could not generate') },
    {
      name: 'Generate password',
      run: () => void show('Password', () => newPassword(), 'Could not generate'),
    },
    {
      name: 'Convert timestamp',
      run: () =>
        void show(
          'Timestamp',
          () => convertTimestamp(selection()),
          'Select a Unix timestamp or a date'
        ),
    },
    {
      name: 'SHA-256',
      run: () =>
        void show(
          'SHA-256',
          () => sha256(target()?.text ?? ''),
          'The app does not allow hashing here'
        ),
    },
    { name: 'Compare with pasted text', run: () => setComparing(true) },
    {
      name: 'Set current language as default',
      run: () => {
        props.onDefaultLanguage(language);
        setStatus('Default language saved');
      },
    },
    { name: 'Settings', run: () => setConfiguring(true) },
    { name: 'Toggle Vim mode', run: () => toggleKeys('vim') },
    { name: 'Toggle Emacs mode', run: () => toggleKeys('emacs') },
    {
      name: 'Open link at cursor',
      run: () => {
        const current = view.current;
        if (!current || !openLink(current, current.state.selection.main.head)) {
          setStatus('No link at the cursor');
        }
      },
    },
    { name: 'Toggle line wrap', run: () => props.onWrap(!wrap) },
    { name: 'Copy note', run: () => void copy(text, 'Note') },
    { name: 'Download as file', run: () => download(text, 'snippet') },
  ];

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && event.key.toLowerCase() === 'p') {
        event.preventDefault();
        setPalette(true);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, []);

  const jump = (offset: number) => {
    view.current?.dispatch({ selection: { anchor: offset }, scrollIntoView: true });
    view.current?.focus();
  };

  return (
    <div
      className="workspace"
      style={{ ...chromeVariables(props.theme), '--zoom': settings.zoom / 100 } as CSSProperties}
    >
      {locked && <p className="notice">This note is locked: it can be read, not edited.</p>}
      <div className="body">
        <div className={bar ? 'editor-area with-bar' : 'editor-area'}>
          {bar ? (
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
                <button
                  type="button"
                  aria-label="Format"
                  title="Format"
                  disabled={locked}
                  onClick={() => void format()}
                >
                  <WandSparkles />
                </button>
              )}
              <label className="icon-select" title="Theme">
                <PaletteIcon />
                <select
                  aria-label="Theme"
                  value={props.theme}
                  onChange={(event) => props.onTheme(event.target.value)}
                >
                  {Object.entries(THEMES).map(([key, { label }]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                aria-label="Wrap"
                title="Wrap lines"
                aria-pressed={wrap}
                onClick={() => props.onWrap(!wrap)}
              >
                <WrapText />
              </button>
              <button
                type="button"
                aria-label="Snippets"
                title="Variables and blocks"
                disabled={!hasPanel}
                aria-pressed={panel}
                onClick={() => setPanel(!panel)}
              >
                <PanelRight />
              </button>
              <button
                type="button"
                aria-label="Commands"
                title="Commands (Ctrl/Cmd+Shift+P)"
                onClick={() => setPalette(true)}
              >
                <SquareTerminal />
              </button>
              <button
                type="button"
                aria-label="Settings"
                title="Settings"
                onClick={() => setConfiguring(true)}
              >
                <Settings2 />
              </button>
              <button
                type="button"
                aria-label="Copy"
                title="Copy the note, filled"
                onClick={() => void copy(text, 'Note')}
              >
                <Copy />
              </button>
              <button
                type="button"
                aria-label="Hide the bar"
                title="Hide the bar"
                onClick={() => props.onBar(false)}
              >
                <ChevronRight />
              </button>
            </header>
          ) : (
            <button
              type="button"
              className="unfold"
              aria-label="Show the bar"
              title="Show the bar"
              onClick={() => props.onBar(true)}
            >
              <ChevronLeft />
            </button>
          )}
          <Editor
            text={text}
            epoch={props.epoch}
            readOnly={locked}
            language={active}
            wrap={wrap}
            settings={settings}
            spellcheck={props.spellcheck}
            bar={bar}
            theme={props.theme}
            onChange={props.onChange}
            attach={props.attach}
            onCursor={setCursor}
            onProblem={setProblem}
            onView={(current) => {
              view.current = current;
            }}
          />
        </div>
        {panel && hasPanel && (
          <aside className="panel" aria-label="Snippets">
            {variables.length > 0 && (
              <section>
                <h2>Variables</h2>
                {variables.map(({ name, fallback, options }) => {
                  const set = (value: string) => setValues({ ...values, [name]: value });
                  return (
                    <label key={name}>
                      <span>{name}</span>
                      {options ? (
                        <select
                          value={values[name] || fallback}
                          onChange={(event) => set(event.target.value)}
                        >
                          {options.map((option, index) => (
                            <option key={index}>{option}</option>
                          ))}
                        </select>
                      ) : (
                        <input
                          value={values[name] ?? ''}
                          placeholder={fallback}
                          autoComplete="off"
                          autoCapitalize="off"
                          spellCheck={false}
                          onChange={(event) => set(event.target.value)}
                        />
                      )}
                    </label>
                  );
                })}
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
                      <button
                        type="button"
                        aria-label={`Download ${block.title}`}
                        title="Download"
                        onClick={() => download(block.body, block.title)}
                      >
                        ↓
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </aside>
        )}
      </div>
      {mobile && !locked && <KeyBar view={() => view.current} vim={settings.keys === 'vim'} />}
      {palette && <Palette commands={commands} onClose={() => setPalette(false)} />}
      {result && (
        <div className="backdrop">
          <div className="dialog" role="dialog" aria-label={result.title}>
            {result.note && <p>{result.note}</p>}
            <pre>{result.text}</pre>
            <div className="actions">
              <button type="button" onClick={() => void put(result.text, result.title)}>
                Copy
              </button>
              <button type="button" autoFocus onClick={() => setResult(undefined)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {configuring && (
        <SettingsDialog
          settings={settings}
          onSetting={props.onSetting}
          onClose={() => setConfiguring(false)}
        />
      )}
      {comparing && <Compare note={text} theme={props.theme} onClose={() => setComparing(false)} />}
      <footer className="status-bar">
        <span role="status">{status}</span>
        {problem && (
          <span className="problem" title={problem}>
            {problem}
          </span>
        )}
        {secret && (
          <button
            type="button"
            className="secret"
            title={`Line ${secret.line} looks like a ${secret.kind}. A {{variable}} keeps it out of the note.`}
            onClick={() => jump(secret.from)}
          >
            ⚠ Secret on line {secret.line}
          </button>
        )}
        <span>
          Ln {cursor.line}, Col {cursor.column}
        </span>
        <span>{active ?? 'Plain text'}</span>
      </footer>
    </div>
  );
}
