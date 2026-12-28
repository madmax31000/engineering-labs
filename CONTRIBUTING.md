# Contributing

Contributions are welcome: scientific corrections, new experiments, translations, accessibility and bug fixes.
Licence: to be decided by the owner — until a licence is published, please open an issue before preparing a
large contribution.

## Before you start

- Scientific anomaly: use the **Scientific anomaly** issue form (see [EXPERT-REVIEW](docs/EXPERT-REVIEW.md)).
- Bug: use the **Bug report** form. Security issue: follow [SECURITY.md](SECURITY.md), not a public issue.
- New experiment or larger change: open an issue describing the scientific content and its independent
  reference first.

## Rules

- Follow [DEVELOPMENT.md](docs/DEVELOPMENT.md): computed results only, seeded randomness, stated hypotheses,
  published references, every option covered by a validation case, independent references (no circular
  check), a mutation check of the new validation.
- French and English texts must both be professional; French uses “vous”.
- No dependency at runtime; no inline script or style (CSP); no tracking.
- Do not mention unrelated projects in the interface.

## Checks required before a pull request

```bash
npm test && npm run lint && npm run format:check
python3 scripts/validate-science.py --check
python3 scripts/validate-workbench.py --check && python3 scripts/validate-advanced.py --check
npm run build && (node scripts/serve.mjs --dist &) && npm run e2e
node scripts/traceability.mjs && node scripts/references.mjs   # if experiments or references changed
```

Describe in the pull request what was verified and how, and fill in the template.
