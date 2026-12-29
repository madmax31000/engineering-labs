# Development guide

## Setup

- Node.js ≥ 20 (CI uses 22). No `npm install` is needed: the site has no dependency; formatting and lint run
  through `npx` with pinned versions (Prettier 3.4.2, ESLint 10.17.0).
- Python ≥ 3.10 for the validators: `python3 -m pip install -r requirements.txt` (numpy 2.2.4, scipy 1.15.3);
  `-r requirements-dev.txt` adds ruff.
- A Chromium or Chrome binary for the end-to-end suite (`CHROME=/path/to/chrome` to choose one).

| Command | Purpose |
|---|---|
| `npm run dev` | Serve `public/` on http://127.0.0.1:4173 with the production headers |
| `npm run build` | Build `dist/` (82 experiment pages, catalogue, sitemap) |
| `npm run serve:dist` | Serve `dist/` like Vercel (`cleanUrls`, 404 page) |
| `npm test` | `node --test tests/*.test.js` (portable Node 20 → 22+) |
| `npm run lint` / `npm run format:check` / `npm run format` | ESLint / Prettier |
| `npm run e2e` | End-to-end checks against a running server (`BASE`, default http://127.0.0.1:4173) |
| `python3 scripts/validate-science.py [--check]` | Experiment validation (writes `public/signal/validation.json` unless `--check`) |
| `python3 scripts/validate-workbench.py [--check]`, `validate-advanced.py [--check]` | Workbench validation |
| `node scripts/traceability.mjs`, `node scripts/references.mjs` | Regenerate `docs/TRACEABILITY.md`, `docs/REFERENCES.md` |

## Adding an experiment

1. **Model.** Add an object to a group module (for new work: `public/signal/research/*.js`, registered in
   `research/index.js`). Shape: see [ARCHITECTURE](ARCHITECTURE.md#experiment-module). Rules:
   - `run(state)` computes every displayed value from the parameters. Never display a predetermined
     result; closed-form models are allowed when presented as such.
   - Random quantities use a seeded generator so results are deterministic.
   - French uses the formal imperative (“vous”); every label is translated; French numbers are converted to
     decimal comma by the UI. `tests/i18n.test.js` fails on labels identical in both languages unless they
     are shared technical terms.
   - `theory` states the hypotheses, conventions and limits.
   - Formulas use the source notation of `math-source.js` (`frac{a}{b}`, `abs(x)`, `sum{n=0}{N−1}`,
     sub/superscripts with `_` and `^`, `text{fr|en}` for words).
2. **Metadata.** Add the level and prerequisites in `public/signal/metadata.js`; add `refs` (keys of
   `bibliography.js`) on the module or rely on the chapter default. Only cite published works you can check.
3. **Stress cases.** `stress: [{...}, …]` on the module (or in `scripts/export-models.mjs`). Every option
   value of every choice field must appear in at least one validated case: the validator fails otherwise.
   Update the reviewed inventory `CASE_COUNTS` in `scripts/validate-science.py` (one entry per model, number
   of cases including the default): any difference with the export fails. Default states are validated as
   the user sees them, noise included.
4. **Validation.** Add a branch to `check(ctx)` in `scripts/science/<group>.py` (return `True` when the id is
   handled). `ctx` provides `id, s (state), r (result), p(i, j, k)` (plot data), `eq(actual, expected, level,
   what, atol, rtol)`, `true(cond, level, what)`, `met(n)` and the level constants.
   - Use an **independent** reference: a NumPy/SciPy routine computing the quantity from the inputs (L1), a
     closed form, quadrature or theory reached by another path (L2). An L3 re-implementation of the same
     algorithm only detects coding errors; label it L3. Properties alone are L4.
   - Never compare a result with itself, never re-type the JavaScript formula and call it independent.
   - Regenerate inputs in Python from the parameters whenever possible instead of reading plotted data back.
   - Justify each tolerance in a comment (floating-point bound, statistical confidence band, truncation).
5. **Tests.** Behavioural tests in `tests/` (e.g. a monotonic trend, a known limit, an exact identity).
6. **Mutation check.** Inject a small fault in the model (sign, factor 1.001, wrong window), run
   `python3 scripts/validate-science.py --check`, confirm it exits 1, then revert. A validator that does not
   catch the fault is not yet a validation.
7. **Run everything**: `npm test && npm run lint && npm run format:check && python3 scripts/validate-science.py`
   then `node scripts/traceability.mjs && node scripts/references.mjs`, `npm run build` and the e2e suite.

## Conventions

- Prettier: print width 100, single quotes, no trailing commas, `arrowParens: avoid` (`.prettierrc.json`).
- No inline script, inline style or `on…=` attribute: the CSP forbids them (`tests/site.test.js`).
- Analysis windows are periodic (SciPy `get_window` convention); FIR design windows are symmetric.
- One-sided amplitude spectra double every bin except DC and Nyquist.

## Deployment (Vercel)

`vercel.json`: no framework, `installCommand` does nothing, `buildCommand: npm run build`,
`outputDirectory: dist`, `cleanUrls: true`, security headers on every path. Designed for the free plan (static files only, no serverless function); no other
service is required. Production deployment and the public release are decided by the owner.
