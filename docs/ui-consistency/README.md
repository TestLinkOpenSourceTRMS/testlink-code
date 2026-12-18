# UI consistency - working folder

Part of `docs/PLAN_adminlte4_ui_consistency.md`. Scope: `gui/templates/adminlte4` only.

## Contents

| path | what |
|---|---|
| `baseline/` | "Before" capture of the whole matrix (Phase 0): `<WxH>/<page>.png`, `matrix.json`, `summary.md` |
| `<label>/` | Any later run (one folder per phase, e.g. `p05-buttons/`) |
| `<label>/compare-vs-*.md` | Output of `tools/ui-compare.js` |

## Tools

```
node tools/ui-matrix.js --label <name>                 # capture (74 captures, about 1 minute)
node tools/ui-matrix.js --label x --only planView,assignExec_feat
node tools/ui-compare.js baseline <name>               # diff two runs (exit 2 = differences)
```

Needs the app at `http://localhost/tl20-git/` and the `admin`/`admin` test login.
Per page and viewport (1440x900, 1000x800) the matrix records: screenshot, HTTP status,
console errors, 404s, uncaught errors, PHP error text, horizontal overflow, overlapping
controls, legacy-skin buttons (`navbar.gif` background), buttons without `.btn`,
inline-style count and body font.

## How to read a comparison

- **Metrics must be identical** on a phase that only touches code that cannot change
  rendering (Phase 0, Phase 1). Any change in status, console errors, 404s, overflow,
  overlaps or button counters is a regression until explained.
- **Screenshots**: two runs of the same code are not byte-identical. At baseline time 13
  of 74 screenshots differed between two runs, by 20 to about 2,400 pixels (clocks,
  anti-aliasing); every metric was identical. Treat a screenshot difference as a flag to
  look at, with `node tools/png-diff.js a.png b.png` for the size and position.
  Pages marked `non-deterministic` (home, eventviewer) are reported but never counted.
- A page marked `UNRESOLVED` is a guessed URL, not a regression.

## Baseline (Phase 0)

Captured on branch `2.0.0-20261218-ui-p00-baseline` (code identical to
`2.0.0-20261218-assign-exec-ux`). Project id 1, plan id 2.

## Decision: `testlink.css` is hand-maintained (Phase 1)

`gui/themes/adminlte4/css/testlink.css` was produced once by
`tools/build-adminlte4-css.js`. Since then 5+ commits edited the output by hand, so the
generator no longer reproduces it, and running it would erase those edits.

- `testlink.css` now carries a "MAINTENANCE NOTE" header: edit it directly.
- `tools/build-adminlte4-css.js` exits with an error unless `TL_ALLOW_CSS_REGEN=1` is set.
  It is kept only as a record of the first build.
- The generator reads its chrome CSS from git commit `4d71ac5b5`, so it cannot be
  revived without rewriting it. If a generated build is wanted again, it is a new tool.
- Every CSS change from Phase 2 on goes in `tl-ui.css` (opt-in under `html.tl-ui`) or in
  a commented block at the end of `testlink.css`; bump the `?v=N` in
  `lib/functions/tlsmarty.inc.php` when `testlink.css` changes.
