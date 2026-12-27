# StandardNotes Snipbook

<img src="assets/icon.svg" alt="Snipbook logo" width="140" align="right">

A snippet and code editor for [Standard Notes](https://standardnotes.com).
The note stays plain text.

![Snipbook with variables and blocks](.github/screenshots/snipbook-app.png)

![Snipbook with the Dracula theme](.github/screenshots/snipbook-dracula.png)

## Install

In Standard Notes, open Preferences > Plugins and paste:

```
https://esli.cafe/StandardNotes-Snipbook/ext.json
```

Then pick **Snipbook** as the editor of a note.

## Features

1. Syntax highlighting, detected from the content or chosen per note
2. Variables: `{{host}}`, `{{user=root}}` or `{{env=dev|prod}}` (a list)
   become fields; **Copy** returns
   the filled text. Typed values stay in memory and are never saved
3. Blocks: comment lines such as `# %% Backup` or `// %% Deploy` make an
   index with copy and download buttons per block; the whole note downloads
   from the command palette
4. Key bar on phones: indent, undo, arrows and the symbols keyboards hide
5. Search and replace, multiple cursors, folding, line wrap
6. Command palette (`Ctrl/Cmd+Shift+P`): base64, URL encoding, sort and
   deduplicate lines, case, JWT decoding, JSON to YAML and back, UUID and
   password generators, timestamps, SHA-256, and a comparison of the note
   with pasted text. All run locally, on the selection
   or the whole note
7. JSON and YAML: the syntax error marked on its line, and a **Format**
   button. Variables are accepted as values. **Format** also lays out SQL and XML. TOML, XML and INI errors are marked too

The floating bar folds away from the button at its end. Its theme menu picks: the app theme, One Dark, GitHub
Light or Dracula. Indentation guides and bracket colors are always on.

Vim mode is optional (the **Vim** button), with an `Esc` key on phones. It
is off on locked notes.

A warning in the status bar points at what looks like a key, token or
password written into the note. It is a hint from a few patterns, not a
guarantee.

## Development

```sh
npm ci
npm start          # dev server on port 3005
npm test
npm run e2e
npm run build && npm run server   # then install http://localhost:3000/ext.dev.json
```

## Releases

```sh
npm run version:bump -- x.y.z
npm run changelog -- --tag vx.y.z
git commit -am "chore(release): vx.y.z"
git tag -s vx.y.z -m vx.y.z
git push --follow-tags
```

The release workflow needs a green CI run for the commit, publishes
`extension.zip` with checksums and provenance, and deploys GitHub Pages.
Check a download with `gh attestation verify extension.zip -R Esl1h/StandardNotes-Snipbook`.

## License

AGPL-3.0-or-later
