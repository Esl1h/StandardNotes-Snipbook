# 2. No git dependencies

Date: 2026-12-27

## Status

Accepted

## Context

A dependency pinned to a git commit runs install scripts from code no registry has reviewed.

## Decision

Every dependency comes from the npm registry; `scripts/check-lockfile.mjs` fails CI before `npm ci` otherwise.

## Consequences

The component relay is vendored in `src/vendor/` with its license.
