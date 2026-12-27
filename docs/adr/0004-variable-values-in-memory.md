# 4. Variable values are never stored

Date: 2026-12-27

## Status

Accepted

## Context

Variables often hold passwords, tokens and host names.

## Decision

Typed values live only in the memory of the open editor and are dropped on note switch. Choices such as language and theme go to the component data.

## Consequences

Values are typed again after reopening a note.
