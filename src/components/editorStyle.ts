/** The look of the editor: palette, indentation guides and bracket colors. */
import { HighlightStyle, indentUnit, syntaxHighlighting, syntaxTree } from '@codemirror/language';
import { RangeSetBuilder, type Extension } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  ViewPlugin,
  type DecorationSet,
  type ViewUpdate,
} from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { THEMES, type Palette } from '../core/themes';

const syntaxColors = (palette: Palette) => [
  syntaxHighlighting(
    HighlightStyle.define([
      { tag: [tags.keyword, tags.tagName], color: palette.keyword, fontWeight: '600' },
      { tag: [tags.string, tags.regexp], color: palette.string },
      { tag: [tags.number, tags.atom, tags.bool], color: palette.number },
      { tag: [tags.propertyName, tags.attributeName, tags.variableName], color: palette.property },
      { tag: [tags.typeName, tags.className], color: palette.type },
      { tag: [tags.comment, tags.meta], color: palette.muted, fontStyle: 'italic' },
    ])
  ),
  EditorView.theme({
    '&': { backgroundColor: palette.background, color: palette.foreground },
    '.cm-gutters': { backgroundColor: 'transparent', border: 'none', color: palette.muted },
    '.cm-cursor': { borderLeftColor: palette.foreground },
  }),
];

export function themeExtension(name: string): Extension {
  const { palette, extension } = THEMES[name] ?? THEMES.app;
  const soft = (amount: number) => `color-mix(in srgb, ${palette.accent} ${amount}%, transparent)`;
  return [
    // First, to win over a theme's own: an opaque active line hides the selection.
    EditorView.theme({
      '&': {
        height: '100%',
        fontSize: 'calc(var(--sn-stylekit-font-size-editor) * var(--zoom, 1))',
        '--bracket-1': palette.keyword,
        '--bracket-2': palette.number,
        '--bracket-3': palette.property,
        '--guide': `color-mix(in srgb, ${palette.muted} 35%, transparent)`,
      },
      '&.cm-focused': { outline: 'none' },
      '.cm-scroller': { fontFamily: 'var(--sn-stylekit-monospace-font, monospace)' },
      '.cm-selectionBackground, &.cm-focused > .cm-scroller > .cm-selectionLayer .cm-selectionBackground':
        { backgroundColor: soft(30) },
      '.cm-activeLine': { backgroundColor: soft(8) },
      '.cm-activeLineGutter': { backgroundColor: soft(8) },
      '.bracket-0': { color: 'var(--bracket-1)' },
      '.bracket-1': { color: 'var(--bracket-2)' },
      '.bracket-2': { color: 'var(--bracket-3)' },
    }),
    extension ?? syntaxColors(palette),
  ];
}

// Beyond this, scanning on every keystroke would be felt while typing.
const MAX_SCANNED = 100_000;

/** A vertical line at each indentation step of the leading white space. */
function guides(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  const unit = view.state.facet(indentUnit);
  const step = unit === '\t' ? view.state.tabSize : unit.length;
  for (const { from, to } of view.visibleRanges) {
    for (let at = from; at <= to;) {
      const line = view.state.doc.lineAt(at);
      const space = /^[ \t]*/.exec(line.text)![0];
      const width = space.replace(/\t/g, ' '.repeat(view.state.tabSize)).length;
      if (width > step) {
        // The first 6px are the line's own padding; column 0 gets no guide.
        const style =
          `background-image: repeating-linear-gradient(to right, var(--guide) 0 1px, transparent 1px ${step}ch);` +
          `background-position: calc(6px + ${step}ch) 0; background-repeat: no-repeat;` +
          `background-size: ${width - step}ch 100%`;
        builder.add(line.from, line.from, Decoration.line({ attributes: { style } }));
      }
      at = line.to + 1;
    }
  }
  return builder.finish();
}

const OPEN = '([{';
const CLOSE = ')]}';

/** Colors brackets by depth, skipping those inside strings and comments. */
function brackets(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>();
  if (view.state.doc.length > MAX_SCANNED) return builder.finish();
  const text = view.state.doc.toString();
  const tree = syntaxTree(view.state);
  let depth = 0;
  for (let at = 0; at < text.length; at++) {
    const opens = OPEN.includes(text[at]);
    if (!opens && !CLOSE.includes(text[at])) continue;
    if (/string|comment|regexp/i.test(tree.resolveInner(at, 1).name)) continue;
    if (!opens) depth = Math.max(0, depth - 1);
    builder.add(at, at + 1, Decoration.mark({ class: `bracket-${depth % 3}` }));
    if (opens) depth++;
  }
  return builder.finish();
}

const decorate = (build: (view: EditorView) => DecorationSet) =>
  ViewPlugin.fromClass(
    class {
      decorations: DecorationSet;
      constructor(view: EditorView) {
        this.decorations = build(view);
      }
      update(update: ViewUpdate) {
        if (
          update.docChanged ||
          update.viewportChanged ||
          update.startState.facet(indentUnit) !== update.state.facet(indentUnit) ||
          syntaxTree(update.startState) !== syntaxTree(update.state)
        ) {
          this.decorations = build(update.view);
        }
      }
    },
    { decorations: (plugin) => plugin.decorations }
  );

export const indentGuides = decorate(guides);
export const bracketColors = decorate(brackets);
