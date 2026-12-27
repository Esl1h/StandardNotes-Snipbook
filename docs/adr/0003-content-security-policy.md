# 3. Content Security Policy at build time

Date: 2026-12-27

## Status

Accepted

## Context

The plugin holds note content inside the app, so an injected script would read it. The host injects its theme stylesheet from places that differ per platform.

## Decision

Built pages carry a CSP meta tag: scripts only from the plugin origin, no eval or inline code. Styles, fonts and images stay open for the host theme.

## Consequences

A dependency that needs eval has to be replaced.
