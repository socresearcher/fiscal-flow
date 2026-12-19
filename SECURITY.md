# Security policy

## Supported versions

Only the latest release (the `main` branch) receives fixes.

## Reporting a vulnerability

Please do **not** open a public issue for security problems. Use GitHub's
[private vulnerability reporting](../../security/advisories/new) on this repository.

## How the app is built

- Static files only: no server code, no accounts, no cookies, no analytics.
- A content security policy without `unsafe-inline` and `unsafe-eval` limits the app to its own files
  (`app/index.html` and `app/_headers`).
- Texts from the data package are written with `textContent`, never as HTML.
- The current view is stored only in the browser (`localStorage`) and in the address of the page.
