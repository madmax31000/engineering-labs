# Security policy

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub security advisories:
https://github.com/madmax31000/engineering-labs/security/advisories/new — do not open a public issue.
Include the affected page or file, steps to reproduce and the impact. You will receive an answer in the
advisory; fixes are credited with the reporter's agreement.

## Scope

- The static site (`public/`, built to `dist/`) and its response headers (`vercel.json`).
- Parsers of untrusted input: WAV and CSV import (`public/workbench/engine.js`), session restore
  (`public/workbench/config.js`), serial input (`public/workbench/serial.js`).
- Generated code exports (Python, MATLAB/Octave) and the build and validation scripts.

Out of scope: the hosting platform itself, browser vulnerabilities, denial of service by submitting very
large files to your own browser (files are capped at 32 MiB and 524,288 samples per channel).

## Design measures

- No server-side processing and no data collection: user files never leave the browser.
- Content-Security-Policy: `default-src 'self'`, `script-src 'self'`, `style-src 'self'`, `object-src 'none'`,
  `base-uri 'none'`, `form-action 'none'`, `frame-ancestors 'none'`; plus `X-Frame-Options: DENY`,
  `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`,
  `Permissions-Policy` (only `serial` allowed, for the page itself) and `Cross-Origin-Opener-Policy:
  same-origin`. Markup without inline script, inline style or event-handler attributes (tested).
- User-provided text (file names, CSV headers, values) is never inserted with `innerHTML`; restored stage
  types are checked against a fixed list. Parsers are strict and reject malformed input with explicit
  errors (unit tests with malformed WAV, CSV and configuration files).
- No runtime dependency; CI actions pinned by commit SHA with a read-only token.
