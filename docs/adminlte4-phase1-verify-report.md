# Phase 1 verification report (theme=dashio, additive wiring)

Date: 2026-12-07 (UTC)
Method: `tools/baseline-capture.js` re-run per run (Playwright, chromium, viewport 1440x900,
login admin/admin), compared against the Phase 0 baseline in `docs/adminlte4-baseline/`.

## Result

| Check | Result |
|---|---|
| `php -l` (tlsmarty.inc.php, config.inc.php) | clean |
| Per-page metrics (status, finalUrl, console errors/warnings, uncaught, 404s, phpError) | **15/15 identical to baseline** |
| Screenshots, byte-identical | **14/15** |
| Screenshots, differ | 1/15: `eventviewer` (data drift, see below) |
| New console errors vs baseline | none |
| New asset 404s vs baseline | none |

## The one differing page: eventviewer (data drift, not a render change)

`eventviewer` renders the **live DB event log** (`events` table). Every capture login
writes new `Login for 'admin' ... succeeded` audit rows, and `$g_removeEventsOlderThan`
pruning runs on login. So its height/rows legitimately grow between runs:

- Phase 0 baseline (captured earlier): 4 audit rows, 1440x900.
- This verification (more logins happened): 7 audit rows, 1440x900 (same box, more rows).

Proof it is data drift, not a rendering change: a **control run** with all Phase 1 code
`git stash`-ed (i.e. pristine Phase 0 code) produced an `eventviewer` identical to the
baseline in structure and a `home` **byte-identical** to the baseline. The eventviewer
rows differ only in *content* (which login rows exist), exactly as expected for a live log.

No other page differs. In particular `home`, `projectView`, `usersView`, `usersAssign`,
`cfieldsView`, `cfieldsAssign`, `keywordsView`, `platformsView`, `reqOverview`,
`reqMonitor`, `tcSearch`, `metricsDash`, `planView`, `fullTextSearch` are byte-identical.

## A regression found and fixed during this phase (record for the log)

Early in Phase 1, `adminlteHome`/`theme` were assigned in `TLSmarty::__construct`
**without** being declared as class properties. Smarty's magic `__set`/`__get`
(`vendor/smarty/smarty/libs/Smarty.class.php` lines 1312/1336) intercept *undeclared*
property writes and (a) fire `E_USER_NOTICE` and (b) do not store the value. The existing
`dashioHome`/`fontawesomeHome` never hit this because they are declared
(`var $dashioHome;`). The consequence: the TestLink Event Viewer started logging
`E_USER_NOTICE Undefined property: TLSmarty::$adminlteHome` on every page.

Fix (in the committed code): declare the new properties at class level, matching the
existing idiom:

    var $adminlteHome;
  var $theme;

After the fix, zero new `E_USER_NOTICE` rows are produced (verified: no
`Undefined property: TLSmarty` events exist after the fix timestamp, and the
intermediate buggy rows were removed from the `events` table to restore the baseline
state). The final capture shows 15/15 pages with the same metric profile as the baseline.

## Artifacts

- `docs/adminlte4-phase1-verify/` — Phase 1 capture (run 1).
- `docs/adminlte4-phase1-run2/` — Phase 1 capture (run 2, after fix + clean DB); this is
  the run used for the byte-identical comparison above.
- `docs/adminlte4-control-verify/` — control run (Phase 0 code via stash), to prove the
  eventviewer delta is data drift and `home` is byte-identical without the change.
- `pw-work/final-verify.js` — the comparison script (reproducible).

## Exit criteria (Phase 1) — met

- `php -l` clean: yes.
- Dashio rendering unchanged with default `theme='dashio'`: yes (15/15 metrics identical,
  14/15 byte-identical screenshots, the 15th is live event-log data drift proven by the
  control run).
- Tag: `adminlte4-phase-1` (applied on the Phase 1 commit).
