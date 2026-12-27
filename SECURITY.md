# Security Policy

## Supported versions

Only the latest release receives security fixes.

## Reporting a vulnerability

Use GitHub's private vulnerability reporting (Security tab > Report a
vulnerability) instead of opening a public issue. Include the affected
version and, if possible, the note content that triggers the problem.

## Scope

- The editor runs entirely client side and never executes the note
- Nothing is transmitted anywhere except through Standard Notes itself
- Values typed into variable fields stay in memory: they are not written to
  the note, the component data or local storage. Copying puts the filled text
  on the system clipboard, which other programs can read
- Decoding a JWT does not verify its signature
