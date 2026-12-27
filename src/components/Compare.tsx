import { useEffect, useRef, useState } from 'react';
import { EditorState } from '@codemirror/state';
import { EditorView, lineNumbers } from '@codemirror/view';
import { themeExtension } from './editorStyle';

interface CompareProps {
  note: string;
  theme: string;
  onClose: () => void;
}

/** Paste a text, and see how the note differs from it. Neither is changed. */
export default function Compare({ note, theme, onClose }: CompareProps) {
  const [other, setOther] = useState('');
  const [comparing, setComparing] = useState(false);
  const parent = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!comparing) return;
    let view: EditorView | undefined;
    let stale = false;
    import('@codemirror/merge').then(
      ({ unifiedMergeView }) => {
        if (stale) return;
        view = new EditorView({
          parent: parent.current as HTMLDivElement,
          state: EditorState.create({
            doc: note,
            extensions: [
              unifiedMergeView({ original: other, mergeControls: false }),
              EditorState.readOnly.of(true),
              EditorView.editable.of(false),
              lineNumbers(),
              EditorView.lineWrapping,
              themeExtension(theme),
            ],
          }),
        });
      },
      (error: unknown) => console.error('Could not load the comparison:', error)
    );
    return () => {
      stale = true;
      view?.destroy();
    };
  }, [comparing, note, other, theme]);

  return (
    <div className="backdrop">
      <div
        className="dialog wide"
        role="dialog"
        aria-label="Compare"
        onKeyDown={(event) => event.key === 'Escape' && onClose()}
      >
        {comparing ? (
          <>
            <p>Added lines are only in the note, removed lines only in the pasted text.</p>
            <div className="diff" ref={parent} />
          </>
        ) : (
          <textarea
            aria-label="Text to compare with"
            placeholder="Paste the text to compare with the note..."
            spellCheck={false}
            autoFocus
            value={other}
            onChange={(event) => setOther(event.target.value)}
          />
        )}
        <div className="actions">
          <button type="button" onClick={() => setComparing(!comparing)}>
            {comparing ? 'Change text' : 'Compare'}
          </button>
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
