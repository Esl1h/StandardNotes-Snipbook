# Contributing to StandardNotes Snipbook

A small, focused editor for snippets and code. By taking part you agree to
follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Before opening a PR

```sh
npm ci
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build && npm run check:build
npm run e2e        # run `npx playwright install chromium` once first
```

A feature comes with tests, and a bug fix with a regression test that fails
without the fix.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/): one logical
change per commit. `CHANGELOG.md` is generated from them.

## Scope

The note stays plain text that is useful without the plugin. Features that
write data or UI state into the note, fetch anything at runtime, run the
code of a note or add a dependency from a git URL do not fit the project.
