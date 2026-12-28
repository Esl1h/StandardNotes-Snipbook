import ComponentRelay from '../vendor/component-relay/ComponentRelay';
import { EchoGuard } from './echoGuard';

/**
 * Plain-text note bridge to Standard Notes over the component relay, as in
 * the Kanban plugin: streams the note in, saves the text with its preview,
 * and keeps the editor's preferences in the component data.
 */

export interface StreamedNote {
  uuid: string;
  isMetadataUpdate?: boolean;
  content: {
    text?: string;
    /** The note's spell check switch in the app's menu. */
    spellcheck?: boolean;
    preview_plain?: string;
    preview_html?: string;
    appData?: Record<string, Record<string, unknown> | undefined>;
  };
}

export interface NoteBridgeDelegate {
  setEditorRawText(text: string, noteId: string): void;
  clearUndoHistory(): void;
  /** Called on every stream, metadata updates included: locking is one. */
  setLocked(locked: boolean): void;
  /** Called on every stream too. */
  setSpellcheck?(spellcheck: boolean): void;
}

// The part of ComponentRelay used here; tests pass a fake.
export interface CaretHandler {
  getOffset(): number | undefined;
  restore(offset: number | undefined): boolean;
}

export interface ScrollHandlers {
  moveCaretToEnd(): void;
}

export interface Relay {
  registerCaretHandler?(handler: CaretHandler): { notifyTextLoaded(): void };
  registerScrollContainer?(
    element: HTMLElement,
    options: ScrollHandlers
  ): { notifyContentChange(): void };
  streamContextItem(callback: (note: StreamedNote) => void): void;
  saveItemWithPresave(note: StreamedNote, presave: () => void): void;
  /** Drops the payloads of prior saves, so a long session does not hold a note copy per save. */
  releaseSavedPayloads(): void;
  getComponentDataValueForKey(key: string): unknown;
  setComponentDataValueForKey(key: string, value: unknown): void;
  readonly environment?: string;
  readonly platform?: string;
}

const createRelay = (): Relay => {
  const relay: ComponentRelay = new ComponentRelay({
    targetWindow: window,
    options: { coallesedSaving: true, coallesedSavingDelay: 350 },
    onReady: () => {
      if (relay.platform) {
        document.documentElement.classList.add(relay.platform);
      }
    },
    handleRequestForContentHeight: () => undefined,
  });
  return relay as unknown as Relay;
};

const isLocked = (note: StreamedNote): boolean =>
  note.content?.appData?.['org.standardnotes.sn']?.locked === true;

export class NoteBridge {
  private note?: StreamedNote;
  private echoGuard = new EchoGuard();
  // The text the user is looking at: last saved here or streamed in.
  private lastSaved?: string;
  // The note whose text the editor shows. A metadata-only stream of the
  // next note can arrive before its text, so this.note alone cannot tell
  // when the text switches notes.
  private shownNoteId?: string;

  constructor(
    private delegate: NoteBridgeDelegate,
    private preview: (text: string) => string,
    private relay: Relay = createRelay()
  ) {
    relay.streamContextItem((note) => {
      // A metadata-only item of another note has no text yet: the editor still
      // shows the previous one, and what is typed belongs there.
      if (!note.isMetadataUpdate || note.uuid === this.shownNoteId) {
        this.note = note;
      }
      this.delegate.setLocked(isLocked(note));
      this.delegate.setSpellcheck?.(note.content?.spellcheck === true);
      if (note.isMetadataUpdate) {
        return;
      }
      const isNewNote = this.shownNoteId !== note.uuid;
      this.shownNoteId = note.uuid;
      const text = note.content?.text || '';
      if (isNewNote) {
        this.lastSaved = undefined;
      }
      if (this.echoGuard.isStaleEcho(note.uuid, text, this.lastSaved ?? text)) {
        return;
      }
      this.delegate.setEditorRawText(text, note.uuid);
      // The editor now shows this text, so a late echo of an older save
      // must be compared against it, not against the save it replaced.
      this.lastSaved = text;
      if (isNewNote) {
        this.delegate.clearUndoHistory();
      }
    });
  }

  get environment(): string | undefined {
    return this.relay.environment;
  }

  /** The app restores the caret of a reopened note, and offers to scroll to its end. */
  attachEditor(element: HTMLElement, caret: CaretHandler, scroll: ScrollHandlers) {
    this.relay.registerCaretHandler?.(caret).notifyTextLoaded();
    return this.relay.registerScrollContainer?.(element, scroll);
  }

  /**
   * The language picked for this note in the stock Code editor, which the app
   * sends with the note. Its default, JavaScript, is left to detection, since
   * Code stores it without anyone choosing it.
   */
  get codeLanguage(): string | undefined {
    const components = this.note?.content?.appData?.['org.standardnotes.sn.components'];
    const modes = Object.values(components ?? {}).map(
      (data) => (data as { mode?: unknown } | undefined)?.mode
    );
    return modes.find((mode): mode is string => typeof mode === 'string' && mode !== 'JavaScript');
  }

  get platform(): string | undefined {
    return this.relay.platform;
  }

  /** Reads a value the app keeps on the component item (not on the note). */
  getPreference(key: string): unknown {
    return this.relay.getComponentDataValueForKey(key);
  }

  setPreference(key: string, value: unknown): void {
    this.relay.setComponentDataValueForKey(key, value);
  }

  onEditorValueChanged(text: string): void {
    const note = this.note;
    if (!note || isLocked(note)) {
      return;
    }
    this.lastSaved = text;
    this.echoGuard.recordSave(text);
    // Before the new save: the prior payloads each hold a full note copy.
    this.relay.releaseSavedPayloads();
    const apply = () => {
      note.content.text = text;
      note.content.preview_plain = this.preview(text);
      note.content.preview_html = undefined;
    };
    // Now too: a save of another note can take this one's place in the queue.
    apply();
    this.relay.saveItemWithPresave(note, apply);
  }
}
