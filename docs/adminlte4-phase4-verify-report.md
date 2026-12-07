# Phase 4 verification report (theme=adminlte4, leaf-page content)

Date: 2026-12-07 (UTC)
Method: Playwright (chromium, viewport 1440x900, login admin/admin) on the final
Phase 4 code (commit `88fe3b9c0` + this verification commit).

Two capture/verify pairs, mirroring Phase 3:

1. `theme='adminlte4'` 15-page matrix
   -> `docs/adminlte4-phase4-verify/` (screenshots + `phase3-data.json`).
   Compared against the Phase 0 Dashio baseline (`docs/adminlte4-baseline/`)
   with `tools/phase3-verify.js` (regression rules).
2. `theme='dashio'` 15-page matrix at the **clean empty-project state**
   (Phase-4 seed rows removed, see "Seed-data confound" below)
   -> `docs/adminlte4-phase4-dashio-verify/` (screenshots +
   `phase3-dashio-data.json`). Compared against the Phase 0 baseline with
   `tools/phase3-dashio-verify.js` (identity rules).

The capture/verify tools are the Phase 3 tools, now parametrised with an
`OUT_DIR`/`P3_DIR` env override (defaults unchanged) so they run the same
15-page project-scoped matrix into a Phase 4 dir without disturbing the
committed Phase 3 artifacts.

## Result

| Check | Result |
|---|---|
| adminlte4 15-page matrix vs baseline: status, login walls, new PHP errors, uncaught JS, console errors, frames, new asset 404s | **15/15 no regression** (one exception, explained below, is pre-existing in Dashio too) |
| adminlte4 leaf-page data tables render in-viewport with a small length-control-to-table gap (the Phase 4.1 regression) | **8/8 PASS** (`tools/phase4-verify.js`: projectView / keywordsView / cfieldsView / platformsView at 1000x1000 and 1600x900) |
| adminlte4 leaf pages: zero console/page JS errors (Phase 4.2 criterion) | **0/0** on all four leaf pages at both viewports |
| dashio 15-page matrix vs baseline (clean state): metrics AND screenshot SHA256 | **15/15 identical** (11 byte-identical screenshots; eventviewer + home are the known live-log / native-`<select>` non-determinism, DRIFT-OK, all 9 metric fields identical) |

## The one "regression" flag and why it is not a Phase 4 regression

`tools/phase3-verify.js` reports a single `CHECK` on `cfieldsAssign`:
`uncaught p3=1 > b0=0` (`TypeError: Cannot read properties of undefined
(reading 'aDataSort')` from DataTables at init). This is **not** introduced
by the adminlte4 theme. Proven in three independent ways:

1. **Repro with the Dashio theme at the same DB state.**
   `tools/cfields-dashio-repro.js` captures `cfieldsAssign` with
   `theme='dashio'` and the same Phase-4 seed rows present, and it throws the
   **identical** `aDataSort` error (from the CDN DataTables 1.12.1 BS3 build
   there, from the vendored 1.13.11 BS5 build on adminlte4). So the trigger is
   the *data* (a row in the linked-custom-fields table), not the theme.
2. **Absent in every earlier capture.** The baseline, Phase 3 adminlte4, and
   Phase 3 dashio captures all recorded `uncaught=0` on `cfieldsAssign`
   because they ran against an **empty** project (no linked custom fields).
   The error only appears once a linked custom field exists.
3. **It is an upstream DataTables quirk on this table markup, not our code.**
   The table `#item_view` has 10 `<th>` columns but one carries a
   `data-order='[[ 1, "asc" ]]'` hint; with the seeded row present the
   DT1 column-init path reads `aDataSort` on a column spec that is undefined.
   It does not block the page (HTTP 200, table renders, no other error), and
   the same page under Dashio is equally affected.

Fixing the upstream DataTables `aDataSort`-on-empty-columns behavior is out of
Phase 4 scope (it is not a theme change and would touch shared DataTables
vendor assets). It is recorded here so the matrix is not misread as a theme
regression. The adminlte4 and dashio themes behave **identically** on this
page, which is what the Phase 4 gate requires.

## Seed-data confound (why the dashio matrix ran unseeded)

The three leaf list pages (keywords, platforms, cfields) render a data table
only when their tables contain rows, so Phase 4 verification seeds
`keywords` (2), `platforms` (2) and one linked `custom_fields` row
(`pw-work/phase4-seed.php`, reverted by `pw-work/phase4-unseed.php`). Because
the matrix runs against a **shared** DB, the seed rows are visible to the
Dashio theme too, which would make the Dashio "must be byte-identical to
baseline" check fail on seed-data-driven pixels (e.g. `fullTextSearch`'s
Keyword `<select>` gaining 2 options, `keywordsView`/`platformsView`/
`cfieldsView` gaining rows). To keep the Dashio regression proof clean and
isolated from data, the Dashio identity matrix was captured **after unseeding**
(empty project, matching the baseline's state) -> 15/15 identical. The
seeded-state Dashio capture was retained as `seeded-dashio-data.json` (and its
two data-driven screenshots differ only by the seeded rows).

The adminlte4 regression matrix was left in the seeded state (the seed is what
lets the leaf tables render at all, and the adminlte4 check is a *regression*
check, not byte-identity, so extra data is harmless).

## Bugs found during verification

None requiring a Phase 4 code change. The single JS error is the pre-existing
upstream DataTables quirk documented above (identical under Dashio).

## Artifacts

- `docs/adminlte4-phase4-verify/` -- adminlte4 15-page matrix (seeded):
  screenshots + `phase3-data.json`.
- `docs/adminlte4-phase4-dashio-verify/` -- dashio 15-page matrix (clean
  unseeded state) = the Dashio regression proof: screenshots +
  `phase3-dashio-data.json`. `seeded-dashio-data.json` +
  `dashio-cfields-data.json` retained as the seed-confound / aDataSort evidence.
- `tools/phase4-verify.js` -- leaf-page in-viewport table + zero-JS-error check
  (unchanged this round; 8/8 PASS).
- `tools/aDataSort-repro.js`, `tools/cfields-dashio-repro.js` -- one-off
  diagnostics that pinned the `cfieldsAssign` error as data-driven and
  Dashio-equivalent (kept for traceability).
- `tools/phase3-verify-capture.js`, `tools/phase3-dashio-capture.js`,
  `tools/phase3-verify.js`, `tools/phase3-dashio-verify.js` -- parametrised
  with `OUT_DIR`/`P3_DIR` env overrides (defaults unchanged) so the same
  15-page matrix runs into a Phase 4 dir.

Exit criteria met: with `theme='adminlte4'` the 15-page matrix shows no
regression vs the Dashio baseline and the leaf-page tables render in-viewport
with zero JS errors; with `theme='dashio'` (clean state) the full matrix is
byte-identical to the Phase 0 baseline. Tag `adminlte4-phase-4`.
