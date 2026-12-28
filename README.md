# StandardNotes Snipbook

![StandardNotes Snipbook: your code, encrypted, with you](assets/head.png)

[![CI](https://github.com/Esl1h/StandardNotes-Snipbook/actions/workflows/ci.yml/badge.svg)](https://github.com/Esl1h/StandardNotes-Snipbook/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Esl1h/StandardNotes-Snipbook)](https://github.com/Esl1h/StandardNotes-Snipbook/releases/latest)
[![License](https://img.shields.io/github/license/Esl1h/StandardNotes-Snipbook)](LICENSE)

<img src="assets/logo.png" alt="StandardNotes Snipbook logo" width="200" align="right">

Snipbook is an evolution of the **Code** editor of
[Standard Notes](https://standardnotes.com), rebuilt on the current
[CodeMirror 6](https://codemirror.net). It does what Code does and adds what
snippets and procedures need: fields to fill, blocks to copy, syntax checks
and local tools.

It is not an IDE and does not try to replace your workflow. It has no
terminal, file tree or extensions, and it never runs your code. It lets you
carry your snippets, scripts and configs with you, end-to-end encrypted like
every other note. The note stays plain text, so it remains readable,
searchable, exportable and portable.

![Snipbook running a note with variables and blocks](.github/screenshots/snipbook-app.png)

## Everything Code does

| Code                                     | Snipbook                                                          |
| ---------------------------------------- | ----------------------------------------------------------------- |
| CodeMirror 5                             | CodeMirror 6                                                      |
| Syntax highlighting for many languages   | 140+ languages, loaded when used, detected from the content       |
| Language of each note                    | Taken over, then kept per note                                    |
| Caret restored and scroll to end         | The same                                                          |
| Set as Default language                  | Command palette, **Set current language as default**              |
| Vim mode                                 | Command palette, **Toggle Vim mode**, with an `Esc` key on phones |
| Search, match highlighting, jump to line | `Ctrl/Cmd+F` or `Alt+F`, `Ctrl/Cmd+Alt+G`                         |
| Line numbers and line wrap               | Line numbers, and a wrap switch                                   |
| Spell check set per note                 | Follows the same switch                                           |

A language already picked in Code for a note is kept. Code's default,
JavaScript, is not taken over, so that the content can be detected. The
reopened note also comes back to where the caret was.

Django, Jinja2, Tornado and Twig are highlighted with the Jinja mode, and
ERB, EJS, ASP.NET, JSP, Smarty and Soy as HTML. HAML, Slim and
reStructuredText have no mode here: such a note opens and edits as text.

## Features

### Snippets

1. Variables: `{{host}}`, `{{user=root}}` or `{{env=dev|staging|prod}}`
   become fields in a side panel, the last one as a list. **Copy** returns
   the filled text. Typed values stay in memory and are never saved
2. Blocks: comment lines such as `# %% Backup`, `// %% Deploy` or
   `-- %% Query` make an index, with copy and download buttons per block
3. Download the whole note or a block as a file, with the extension of its
   language
4. A warning in the status bar points at what looks like a key, token or
   password written into the note. It is a hint from a few patterns, not a
   guarantee

### Editing

1. Multiple cursors, rectangular selection, folding, bracket matching and
   closing, indentation guides and bracket colors
2. Syntax errors marked on their line for JSON, YAML, TOML, XML and INI
3. **Format** for JSON, YAML, SQL and XML; variables are kept as written
4. Themes: the app theme, One Dark, GitHub Light and the 16 of
   [ThemeMirror](https://thememirror.net), Dracula among them
5. A floating bar that folds away, and a key bar on phones with indent,
   undo, arrows and the symbols keyboards hide
6. Optional Vim or Emacs keys, off on locked notes
7. Autocomplete of the note's words, language keywords and variable names;
   `Tab` accepts, so `Enter` always starts a new line
8. Settings: keys, indentation, font size, white space and a minimap
9. `Ctrl/Cmd` and click opens a link; on phones, **Open link at cursor** in
   the command palette

### Tools

Open the command palette with `Ctrl/Cmd+Shift+P` or the **Commands** button.
Everything runs locally, so nothing has to be pasted into a website.

- Convert JSON to YAML and back
- Base64 and URL encoding and decoding
- Decode a JWT (the signature is not verified)
- Sort lines, remove duplicates, trim spaces, change case
- Generate a UUID or a password, convert timestamps, hash with SHA-256
- Compare the note with a pasted text

## Screenshots

The Dracula theme:

![Dracula theme](.github/screenshots/snipbook-dracula.png)

The settings, with white space and the minimap on:

![Settings](.github/screenshots/snipbook-settings.png)

The command palette:

![Command palette](.github/screenshots/snipbook-commands.png)

Comparing the note with a pasted text:

![Comparison with pasted text](.github/screenshots/snipbook-compare.png)

On a phone, with the key bar:

<img src=".github/screenshots/snipbook-phone.png" alt="Snipbook on a phone" width="300">

## Quick start

1. In Standard Notes, open **Preferences > Plugins** and paste
   `https://esli.cafe/StandardNotes-Snipbook/ext.json` into **Install Custom Plugin**.
2. Create a note, open the **Editor** menu and pick **Snipbook**.
3. Write a command with a variable in it:

```sh
# %% Login
ssh {{user=root}}@{{host}}
```

4. Fill `host` in the side panel and press **Copy** on the block.

Your note is still plain text. To remove the plugin, uninstall it under
**Preferences > Plugins**.

## Installation

1. Run the Standard Notes web or desktop app.
2. Click the **Preferences** (gear) icon.
3. Select **Plugins** in the Preferences menu.
4. Scroll to the bottom and paste this URL into the
   **Install Custom Plugin** box:

   ```
   https://esli.cafe/StandardNotes-Snipbook/ext.json
   ```

5. Confirm the installation.
6. Create a new note, open the **Editor** menu and pick **Snipbook**.

The app checks that URL for updates, so new releases arrive on their own.
Each [release](https://github.com/Esl1h/StandardNotes-Snipbook/releases/latest)
also carries the packaged build as `extension.zip`.

### Self-hosting

The hosted build is plain static files. Unzip `extension.zip` from a release
(or run `npm run build` and take `build/`), serve the files over HTTPS with
CORS enabled, and change `url`, `download_url`, `latest_url` and
`thumbnail_url` in `ext.json` to your host. To keep both the hosted and your
copy installed, also change `identifier`.

## Verifying a release

Each release attaches a `SHA256SUMS` file and a build provenance attestation
next to `extension.zip`. To check a download:

```sh
sha256sum -c SHA256SUMS
gh attestation verify extension.zip -R Esl1h/StandardNotes-Snipbook
```

The release tags (`vX.Y.Z`) are GPG signed by the maintainer:

```sh
curl -sL https://github.com/Esl1h.gpg | gpg --import
git verify-tag vX.Y.Z
```

## Note format

The note body is the code itself. Snipbook adds no metadata to it, and
opening a note never changes it. The two conventions it reads are ordinary
text in any other editor:

- `{{name}}`, `{{name=default}}` or `{{name=a|b}}`. Names have no spaces or
  dots, so Helm and Jinja expressions such as `{{ .Values.x }}` are left alone
- A comment marker (`#`, `//`, `--` or `;`) followed by `%% Title`

Choices such as language, theme and Vim mode are kept in the editor's data in
your Standard Notes account, never in the note.

## Compatibility

- Standard Notes web app and desktop app (Windows, macOS, Linux)
- Standard Notes mobile apps (iOS and Android): the panel moves below the
  code and the key bar appears. The e2e suite drives the editor through a
  host with the mobile app's opaque origin
- Downloads and hashing depend on what the app allows the editor to do, and
  may not work on every platform

## Privacy and network

The note is stored by Standard Notes and encrypted with the rest of your
data. The editor has no telemetry, no AI features and no server of its own,
and it never runs the code of a note. Its Content Security Policy allows
scripts and connections only from the plugin's own origin.

Copying or downloading a filled snippet puts its values on the system
clipboard or on disk, outside the encryption. See [SECURITY.md](SECURITY.md).

## Development and running locally

```sh
npm ci
npm start          # dev server on port 3005
```

The editor waits for Standard Notes to send the note, so it needs a host. To
test inside your app, run `npm run build && npm run server` and install
`http://localhost:3000/ext.dev.json`, a separate extension named
**Snipbook (Dev)**.

### Checks

CI runs these on every push and pull request:

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm run check:build
npm run check:lockfile
npm run e2e        # run `npx playwright install chromium` once first
```

### Releases

1. On a branch, run `npm run version:bump -- X.Y.Z` and
   `npm run changelog -- --tag vX.Y.Z`, then commit as
   `chore(release): vX.Y.Z` and merge the pull request.
2. On `main`, once its CI run is green, push a signed tag:

```sh
git tag -s vX.Y.Z -m vX.Y.Z && git push origin vX.Y.Z
```

The `Release` workflow publishes `extension.zip` with checksums and
provenance, and deploys the hosted build to GitHub Pages.

## Roadmap

- Keep up with Standard Notes, CodeMirror and the dependencies
- Test long sessions and downloads in the web, desktop and mobile apps

What it will not do:

- Run code, or become an IDE with a file tree, terminal or language servers
- Add a backend, accounts or telemetry
- Change the plain text note format, or store anything about you outside your
  Standard Notes account

## Project documents

- [SECURITY.md](SECURITY.md): scope and how to report a vulnerability
- [CONTRIBUTING.md](CONTRIBUTING.md) and the [Code of Conduct](CODE_OF_CONDUCT.md)
- [CHANGELOG.md](CHANGELOG.md) and the decision records in [`docs/adr/`](docs/adr/)

## Credits and license

- Built on [Standard Notes](https://standardnotes.com) and
  [CodeMirror](https://codemirror.net). The component relay is vendored from
  Standard Notes. Themes from [ThemeMirror](https://thememirror.net) (MIT).
  Not affiliated with or endorsed by Standard Notes
- Licensed under [AGPL-3.0](LICENSE) or later
