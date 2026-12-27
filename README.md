# StandardNotes Snipbook

A snippet and code editor for [Standard Notes](https://standardnotes.com).
The note stays plain text.

## Features

1. Syntax highlighting, detected from the content or chosen per note
2. Variables: `{{host}}` or `{{user=root}}` become fields; **Copy** returns
   the filled text. Typed values stay in memory and are never saved
3. Blocks: comment lines such as `# %% Backup` or `// %% Deploy` make an
   index with one copy button per block
4. Key bar on phones: indent, undo, arrows and the symbols keyboards hide
5. Search and replace, multiple cursors, folding, line wrap
6. Command palette (`Ctrl/Cmd+Shift+P`): base64, URL encoding, sort and
   deduplicate lines, case, JWT decoding. All run locally, on the selection
   or the whole note
7. JSON and YAML: the syntax error marked on its line, and a **Format**
   button. Variables are accepted as values. XML errors are marked too

The palette also picks the syntax theme: the app theme, One Dark, GitHub
Light or Dracula. Indentation guides and bracket colors are always on.

## Development

```sh
npm ci
npm start          # dev server on port 3005
npm test
npm run e2e
npm run build && npm run server   # then install http://localhost:3000/ext.dev.json
```

## License

AGPL-3.0-or-later
