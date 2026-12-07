# Phase 2 verification report (theme=adminlte4, parallel template tree)

Date: 2026-12-07 (UTC)
Method: `gui/templates/dashio/` cloned verbatim to `gui/templates/adminlte4/`
(excluding the `dashio-template/` vendor tree), `$tlCfg->theme` temporarily
set to `'adminlte4'`, Smarty `gui/templates_c/` cleared, then
`tools/phase2-verify-capture.js` (clone of the Phase 0 baseline capture tool,
Playwright, chromium, viewport 1440x900, login admin/admin) run against the
15-page smoke matrix. Config reverted to `'dashio'` immediately after.

## Result

| Check | Result |
|---|---|
| Clone completeness (SHA256, all 266 files, relative paths) | **byte-identical** to `gui/templates/dashio/` (vendor tree excluded) |
| `php -l` (config.inc.php, lib/functions/tlsmarty.inc.php) | clean |
| Per-page metrics (status, finalUrl, console errors/warnings, uncaught, 404s, phpError, frames) | **15/15 identical to the Phase 0 Dashio baseline** |
| Screenshots, byte-identical to Phase 0 baseline | **14/15** |
| Screenshots, also byte-identical to Phase 1 run2 capture | 14/15 |
| New console errors vs baseline | none |
| New asset 404s vs baseline | none |

## The one differing page: eventviewer (live data drift, proven)

`eventviewer` renders the **live DB event log**. Between the Phase 0 baseline
capture and this run, 7 more audit rows were written (the Phase 1/2
verification logins) and one pre-existing `WARNING` row became visible:

- Phase 0 baseline: `AUDIT (4 items)`, 1440x900, generated 11:36:02.
- This run (theme=adminlte4): `AUDIT (11 items)`, 1440x938 (same box, more
  rows), first pixel difference at row 267 = the table body.

Proof it is data drift, not a rendering change:
1. Per-page metrics are identical to the baseline, including the exact same
   3 pre-existing asset 404s (order-insensitive) and the same console errors.
2. Crop comparison of the divergence zone (`ev-p2-p0-crop.png` vs
   `ev-p2-p2-crop.png`, committed in `docs/adminlte4-phase2-verify/`) shows
   identical layout, headers, and styling; the adminlte4 tree shows the same
   4 baseline rows plus 7 newer login/logout rows.
3. The visible `WARNING` row (`Undefined array key "DataTablesLengthMenu"`
   in `DataTables.inc.tpl`) was logged at 12:40:55 during the Phase 1
   session, i.e. **while `theme` was still `'dashio'`** — a pre-existing
   environment quirk, not a Phase 2 effect.

No other page differs. `home`, `projectView`, `usersView`, `usersAssign`,
`cfieldsView`, `cfieldsAssign`, `keywordsView`, `platformsView`, `reqOverview`,
`reqMonitor`, `tcSearch`, `metricsDash`, `planView`, `fullTextSearch` are
byte-identical to the Phase 0 baseline (and to the Phase 1 run2 capture).

Note on `tplan_id`: the Phase 0 baseline also had no test plan selected
(`tplan_id: null`), so the 8 plan-scoped pages were skipped in both runs.
The 15-page project-scoped matrix is exactly what is compared, 1:1.

## Static analysis aid (task 2.3)

`tools/phase2-inventory.js` scans `gui/templates/adminlte4/` for remaining
Dashio-only references and emits the Phase 3-4 work queue:
`docs/adminlte4-phase2-inventory/inventory-report.md` (+ `inventory-data.json`).

Totals: **68 lines in 8 files** out of 266 scanned.

| Category | Lines | Files |
|---|---|---|
| `dashioHome` / `dashioHomeURL` Smarty vars | 42 | 6 |
| Bootstrap 3.x asset paths (`third_party/bootstrap/3.4.1`, `bootstrap.min.css`) | 4 | 2 |
| `jquery.dcjqaccordion` (retired in Phase 3) | 1 | 1 |
| `jquery.nicescroll` (retired in Phase 3) | 1 | 1 |
| other "dashio" occurrences (demo markup in `content.tpl`, credits, title) | 20 | 5 |

All 8 files are chrome templates and shared includes (`main.tpl`,
`navBar.tpl`, `login/login-dashio.tpl`, `mainPage.tpl`, `content.tpl`,
`include/inc_head.tpl`, `include/supportJS.inc.tpl`,
`include/bootstrap.inc.tpl`) — i.e. exactly the Phase 3 (chrome) scope, plus
the shared `inc_head.tpl` asset block that Phase 4 step 4.0 rewrites once.
Leaf page templates contain **zero** Dashio-only asset references of their own.

## Exit criteria (Phase 2) - met

- 2.1 Copy complete: 266/266 files, byte-identical, vendor tree excluded: **yes**.
- 2.2 Both themes render; `theme='adminlte4'` renders identically to Dashio
  (15/15 metrics, 14/15 byte-identical screenshots, 1 proven data drift): **yes**.
- 2.3 Static analysis aid + inventory list committed: **yes**
  (`tools/phase2-inventory.js`, `docs/adminlte4-phase2-inventory/`).
- Tag: `adminlte4-phase-2`.

## Artifacts

- `docs/adminlte4-phase2-verify/` - this capture (15 pages) + the two
  eventviewer drift crops.
- `docs/adminlte4-phase2-inventory/` - inventory report + raw JSON.
- `tools/phase2-verify-capture.js` - reproducible capture harness
  (Phase 0 tool with output dir redirected).
- `tools/phase2-inventory.js` - reproducible inventory scan.
