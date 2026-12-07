# Phase 3 verification report (theme=adminlte4, visible chrome)

Date: 2026-12-07 (UTC)
Method: two Playwright captures (chromium, viewport 1440x900, login admin/admin)
on the final Phase 3 code:

1. `tools/phase3-verify-capture.js` with `$tlCfg->theme = 'adminlte4'`
   -> `docs/adminlte4-phase3-verify/` (15-page project-scoped matrix).
2. `tools/phase3-dashio-capture.js` with `$tlCfg->theme = 'dashio'`
   -> `docs/adminlte4-phase3-dashio-verify/` (same matrix, regression proof).

Verifiers: `tools/phase3-verify.js` (adminlte4 vs Phase 0 baseline,
regression rules) and `tools/phase3-dashio-verify.js` (dashio vs Phase 0
baseline, must be identical). Config left at the committed default `'dashio'`
(it flips to `'adminlte4'` as the default in Phase 5).

## Result

| Check | Result |
|---|---|
| adminlte4 15-page matrix vs baseline: status, console errors, uncaught JS, 404s, frames | **15/15 no regression** |
| adminlte4 matrix: login works, no login walls | 15/15 (login ok, project switcher live) |
| adminlte4 matrix: new PHP errors vs baseline | none (metricsDash fatal is pre-existing in both themes, see below) |
| adminlte4 matrix: AdminLTE 4 chrome actually served (not silent fallback) | confirmed (top bar, sidebar, footer badge, `home.png`) |
| dashio 15-page matrix vs baseline: all 9 metric fields | **15/15 byte-identical** |
| dashio 15-page matrix: screenshots | **14/15 byte-identical** + 1 proven non-deterministic (home, see below) |

## Bugs found and fixed during verification

1. **Login fatal (adminlte4).** `login-adminlte4.tpl` line 34 used the
   `|last` Smarty modifier, which this Smarty build does not provide
   (`unknown modifier 'last'` at compile time). Fix: compute the background
   file name in PHP in `renderLoginScreen()` (`login.php`,
   `$guiObj->loginBgName = basename(str_replace('\\','/',trim(...)))`) and
   reduce the template line to `{$loginBgName = $gui->loginBgName}`.
   Login page verified: HTTP 200, `login-card`, `login-form`,
   `adminlte.min.css`, background image URL present, no fatal.
2. **Malformed Smarty comment closers (adminlte4).** Five comments used
   `... #}` (a space + hash) instead of `*}` as the closing tag, which the
   compiler rejects:
   - `navBar.tpl` line 107 (`{* the place for test plans is always displayed #}`)
     -- this one FATAL'd the whole titlebar frame, so the project/plan
     switchers never rendered and all matrix pages ran at `tproject_id=0`.
   - `frmInner.tpl` lines 29-30 and 33 (2 comments)
   - `workbench.tpl` lines 25-26 and 29 (2 comments)

   All fixed to close with `*}`. A whole-tree scan
   (`node -e` scan of `gui/templates/adminlte4/`) confirms every Smarty
   comment now closes with `*}`; the `{#VAR#}` config placeholders
   (`load_config`) are a separate, legitimate syntax and were untouched.
   After the fix the titlebar renders, `tproject_id=1` is read from the
   live select, and the matrix runs at the correct project scope (matching
   the Phase 0 baseline scope).

## Notes

- **metricsDash `[PHP-ERR]`** appears in the adminlte4 capture and is
  pre-existing: `Fatal error: Uncaught TypeError: array_keys(): Argument #1
  ($array) must be of type array, null given in
  lib/results/metricsDashboard.php:167`. The same fatal is present in the
  Phase 0 Dashio baseline capture (shared lib code, PHP 8.x, empty project).
  The verifier therefore flags phpError only when it is new vs baseline.
- **dashio `home.png`** differs by 856 px from the baseline, all inside the
  titlebar native `<select>` bbox (x1124-1322, y21-44: pill border +
  dropdown arrow, per the committed red-on-white heatmap
  docs/adminlte4-phase3-dashio-verify/home-select-diff-heatmap.png, with the
  side-by-side crops in the same dir). Proven non-determinism of the native control
  rendering, not a code effect: the committed Phase 1 code produced
  baseline-hash `14a3023d...` in one capture (control-verify) and
  `778db796...` in the next (phase1-verify) with no code change between;
  this run reproduced `778db796...`. Cropped side-by-side comparison shows
  the two variants visually identical. All 9 metric fields are
  byte-identical.
- **eventviewer** screenshot drift: same live-log exception as Phase 1/2
  (each capture logs one more admin login).
- No test plan exists in this environment (`tplan_id` null in every run),
  so the 8 plan-scoped pages were skipped in both runs, matching the
  baseline. The 15-page project-scoped matrix is what is compared, 1:1.

## Artifacts

- `docs/adminlte4-phase3-verify/` -- adminlte4 matrix: screenshots + `phase3-data.json`
- `docs/adminlte4-phase3-dashio-verify/` -- dashio regression matrix: screenshots + `phase3-dashio-data.json`
- `tools/phase3-verify-capture.js`, `tools/phase3-dashio-capture.js` -- capture tools (built from the Phase 0 baseline tool)
- `tools/phase3-verify.js`, `tools/phase3-dashio-verify.js` -- verifiers
  (adminlte4 regression rules; dashio identity rules), re-runnable as
  `node tools/phase3-verify.js` / `node tools/phase3-dashio-verify.js`
- `tools/png-diff.js` -- pixel-diff utility used to locate the home.png diff
  (`node tools/png-diff.js <a.png> <b.png>`)

Exit criteria met: with `theme='adminlte4'` login, shell, sidebar, project
switcher, and all 15 content pages render without regression; with
`theme='dashio'` the full matrix is unchanged. Tag `adminlte4-phase-3`.
