# component-relay (vendored)

The TypeScript sources of [`@standardnotes/component-relay`](https://github.com/standardnotes/component-relay) 2.3.2, at commit `164428640ba59e31e7ca3ca932b7d7521594f17c` (the commit the other Standard Notes plugins pin), under the AGPL-3.0 in `LICENSE`. See `docs/adr/0007-no-git-dependencies.md` for why they are copied here instead of installed.

Changes from upstream:

- `snjs-types.ts` is added, and the imports from `@standardnotes/snjs` point to it: the relay imports snjs for type names only
- `Types/MessagePayload.ts` imports `ComponentAction` from `./ComponentAction` instead of snjs
- `ComponentRelay.ts` ignores messages whose `event.source` is a window other than `contentWindow.parent` (first line of the message handler), so another window cannot register as the host; a null source stays allowed for the native mobile app. Keep this line when refreshing the vendored copy
- Caret restoring and scroll to end are ported from upstream commit `632daf1ac731e77bb1bc0ef8db21160868de6048` (the one the stock Code editor pins): `CaretTracker.ts` and `ScrollContainer.ts` are copied as they are, and `ComponentRelay.ts` has `registerCaretHandler`, `registerScrollContainer` and their messages
- `ComponentRelay.ts` empties `pendingSaveItems` when a note switch flushes a pending save; upstream sends that note again with the next save
- `ComponentRelay.ts` keeps a sent message only while a reply is expected; upstream keeps them all
