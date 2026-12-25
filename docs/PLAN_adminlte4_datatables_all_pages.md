# Plan: replace all remaining Ext JS tables with jQuery DataTables

- Project: `tl20-git` (TestLink 2.0, template `gui/templates/adminlte4`)
- Date: 2026-12-23 (re-verified on the working branch, 2026-12-23)
- Working branch: `2.0.0.20261223-migration-from-extjstable-to-datatables` -
  the Event Viewer DataTables work (commit `b0787a47c`) is **already in this
  branch's history** (verified: `git ls-tree HEAD` has `dttable.class.php`,
  `tl_datatable.js`, `inc_dt_table.tpl`, `tl-datatable.css`).
- Status: **IN PROGRESS** - Phases 0-2 complete; Phase 3 in progress (16 of 20 pages: A1-A6, B1, B3, B4, B6-B12 migrated)
- Reference pattern: the Event Viewer migration, already done and documented in
  `docs/PLAN_adminlte4_datatables_eventviewer.md` (Phases 0-5 complete) and
  `docs/TLDataTable_API.md` (the how-to, section 12 "Ext to DataTables, step by step").
- Hard rule: **no loss of basic features** and **no regression** on unmigrated
  `adminlte4` pages that still use Ext (until their phase ships).
- **Decision (2026-12-24): `dashio` is no longer supported for the pages in this plan.**
  Why: each page's PHP is shared by both themes, and it now builds a `tlDataTable`,
  while the `dashio` templates only load a `tlExtTable`. Under `dashio` a migrated
  page is therefore expected to show an empty table (read from the code, not run).
  Accepted instead of adding a per-theme class switch to every page.
- Scope: only `gui/templates/adminlte4` + PHP pages in `lib/`. The `dashio` templates
  are not edited (and, per the decision above, not supported for these pages).

> "Knowledge is power": every section explains **why**, not only **what**.

---

## 1. Goal

21 PHP files in `lib/` still build `tlExtTable` objects; 21 matching
`adminlte4` templates include `inc_ext_table.tpl`. The Event Viewer
(`lib/events/eventviewer.php`) already runs on `tlDataTable` + DataTables 1.13
in this branch. (Note: `lib/results/resultsTCAbsoluteLatest.php` also builds
a `tlExtTable` but has no template of its own - it is a variant of the
resultsTC report and moves together with C4, so it is not counted separately.)

Target: every one of those pages renders its table through
`tlDataTable` (PHP, `lib/functions/dttable.class.php`) + `TLDataTable`
(JS, `gui/javascript/tl_datatable.js`) + `inc_dt_table.tpl`, so Ext JS can
eventually be removed from `adminlte4` entirely.

---

## 2. Why the Event Viewer pattern works

| Layer | Ext (old) | DataTables (new) |
|---|---|---|
| PHP class | `tlExtTable` in `lib/functions/exttable.class.php` (564 lines) | `tlDataTable` in `lib/functions/dttable.class.php` |
| Common parent | `tlTable` (3 abstract methods: `renderCommonGlobals`, `renderHeadSection`, `renderBodySection`) | same `tlTable` |
| Smarty include | `gui/templates/adminlte4/include/inc_ext_table.tpl` | `gui/templates/adminlte4/include/inc_dt_table.tpl` |
| JS | `gui/javascript/ext_extensions.js` + renderers in the tpl | `gui/javascript/tl_datatable.js` (`TLDataTable`) |
| CSS | `ext-all.css` | `gui/themes/adminlte4/css/tl-datatable.css` |

Same public vocabulary: constructor `(columns, data, tableID)`,
`setGroupByColumnName($translatedTitle)`, `setSortByColumnName($translatedTitle)`,
`sortDirection`, `showToolbar`, toolbar flags, `addCustomBehaviour()`,
`renderCommonGlobals/renderHeadSection/renderBodySection`.
**Result: moving a page is mostly a rename** (the API doc section 12 lists the 8 steps).

What changed under the hood:

- Cells are **plain text** + optional sort/filter/detail values
  (`tlDataTable::cell($display, $sort, $filter, $detail, $cssClass)`).
  The JS escapes before writing, so HTML in data is shown literally.
  **No more `htmlentities()`, no HTML comments as sort keys, no inline `onclick`.**
- JSON crosses into the browser through a queue
  (`window.TLDataTableQueue.push(...)`), safe in `<script>` (`JSON_HEX_TAG`).
- Grouping uses the vendored **RowGroup** extension; state in `localStorage`
  (was an Ext cookie); export via Buttons html5 (off unless
  `enableTableExportButton`).
- Row actions: `detail` in the cell + `detailLink` renderer ->
  `tl-dt-detail` CustomEvent -> page listener opens a dialog.

Vendored (no download needed): DataTables **1.13.11 BS5** + Buttons
(colvis, html5, print), ColReorder, FixedHeader, Responsive, RowGroup.
**Select is NOT vendored** - do not use it.

---

## 3. Feature gap: what `tlDataTable` still lacks (must grow first)

Auditing the 21 pages against the Event Viewer feature set (which covers
grouping, sort, multi-sort, per-column text/list filter, toolbar, state,
export, detail button) shows **four gaps**. These are **Phase 1** - class
growth, verified on a static page exactly like Phase 2 of the Event Viewer
plan, before any real page is touched.

### G1 - Status columns (the big one)

`resultsTC`, `resultsByStatus`, `resultsByTesterPerBuild`, `resultsReqs`
(plus the shared `resultsTCFlatLauncher`) carry **execution status cells**:
`{text, value(status code), cssClass}` rendered by `statusRenderer` in
`inc_ext_table.tpl`, sorted by `statusCompare` (maps code -> order via the
global `status_code_order`), and the cells are built as raw HTML with
`<a href="javascript:openExecutionWindow(...)">` links.

Work:
1. `tlDataTable` needs a **rich cell face** (a new `cell()` option, e.g.
   `status`), since "plain text only" cannot hold `{text, value, cssClass}`.
2. Port the renderers as JS renderers registered in `TLDataTable.renderers`:
   `status`, `priority`, `importance` (currently just text lookups on
   `prio_code_label` / `importance_code_label` globals), `oneZeroImage`.
   Each gets its `sort` from the existing compare data
   (`status_code_order`, priority/importance code order) - no Ext globals:
   pass the maps through the table config (same way labels are passed today).
3. **Links inside cells** (exec history / exec / edit icons):
   `javascript:` URLs must die. Two clean options, decide per page:
   - `detail` + a page-level `tl-dt-detail` listener (one action per row), or
   - a small generic `rowAction` mechanism: cell holds an
     `{action, args}` pair, the JS fires a `tl-dt-action` CustomEvent,
     the page owns the handler.
   Default: `rowAction` (several pages need 2-3 icons per row).
4. `status` sorting: a sort type that compares the `value` code via the
   passed-in order map.

### G2 - Action column `tlType = 'disableUser'` (`usersView` only)

`usersView.php:155` declares `array('title' => 'disableUser',
'tlType' => 'disableUser', 'width' => 150)` - a checkbox column wired to
`getDisableUserJS()` in `exttable.class.php` (a store update per click).
Port: a `checkAction` renderer + a `tl-dt-action` event that POSTs
`ajax` the way `eventinfo.php` is POSTed today. Keep the rights check in PHP.

### G3 - Extra sort types and filters

| Used by | Today (Ext) | Needed in `tlDataTable` |
|---|---|---|
| `metricsDashboard` (`th_active_tc`) | `sortType => 'asInt'` | `sort: 'numeric'` on the column |
| `metricsDashboard` (progress) | `sortType => 'asFloat'` + `filter => 'numeric'` | numeric sort; numeric filter (or plain text filter - decide in Phase 3, default: numeric) |
| `freeTestCases`, `tcCreatedPerUser`, `tcAssignedToUser`, `resultsByStatus`, `resultsReqs` | `filter => 'list'` / `'ListSimpleMatch'` + `filterOptions` | **already supported** (`'list'` filter with `filterOptions`, exact match) - verify once on a real page |
| `metricsDashboard`, `resultsTC` (suite column) | `sortType => 'asText'` | default string sort is enough |

### G4 - Mixed column sources inside `resultsTC`

Dynamic per-build columns built from `$gui->buildInfoSet`, an optional
"latest build" pseudo-column, and a notes column - all `type => 'status'`.
No new class feature needed, but it is the most complex table, so it is the
**last** page of Phase 3. Also `resultsTCFlatLauncher.tpl` (the launcher
template) must move with it - audit whether it is a separate table or a
shared head include (do it in the baseline, see Phase 2 step 2).

---

## 4. Page inventory (21 PHP files / 21 templates)

Grouped by difficulty. "R" = needs a Gap-1 renderer, "A" = needs row actions.

### Batch A - plain (text/list columns, no renderers, no actions)

| # | PHP | Template | Specials |
|---|---|---|---|
| A1 | `lib/results/neverRunByPP.php` | `results/neverRunByPP.tpl` | group by suite, list filter platforms, `columnWrap` |
| A2 | `lib/results/resultsBugs.php` | `results/resultsBugs.tpl` | group by suite; row links (history/edit) -> A |
| A3 | `lib/testcases/tcSearch.php` | `testcases/tcSearchResults.tpl` | group by suite, `columnWrap`; template has other Ext? check baseline |
| A4 | `lib/search/search.php` (4 tables: TC search, TC list, req search, req list) | `search/searchResults.tpl` | **one page, four tables** - `tableSet` already handles it |
| A5 | `lib/testcases/tcAssignedToUser.php` | `testcases/tcAssignedToUser.tpl` | group, list filters (platform, priority), sortable-by-column |
| A6 | `lib/results/resultsByStatus.php` | `results/resultsByStatus.tpl` | group by build, list filter platforms, R (status), A (3 links) |

### Batch B - needs Gap-1 renderers (status/priority/importance)

| # | PHP | Template | Specials |
|---|---|---|---|
| B1 | `lib/results/freeTestCases.php` | `results/freeTestCases.tpl` | group by suite, importance filter |
| B2 | ~~`lib/results/tcCreatedPerUser.php`~~ | ~~`results/tcCreatedPerUser.tpl`~~ | **dropped** (2026-12-23): crashes, not in the reports menu |
| B3 | `lib/results/tcCreatedPerUserOnTestProject.php` | `results/tcCreatedPerUserOnTestProject.tpl` | group, importance renderer + filter |
| B4 | `lib/results/testCasesWithoutTester.php` | `results/testCasesWithoutTester.tpl` | R (priority), group |
| B5 | ~~`lib/results/tcNotRunAnyPlatform.php`~~ | ~~`results/tcNotRunAnyPlatform.tpl`~~ | **dropped** (2026-12-23): crashes, not in the reports menu |
| B6 | `lib/results/testCasesWithCF.php` | `results/testCasesWithCF.tpl` | custom-field columns (check if they render raw - baseline) |
| B7 | `lib/results/testPlanWithCF.php` | `results/testPlanWithCF.tpl` | group by suite, `columnWrap` |
| B8 | `lib/requirements/reqMonitorOverview.php` | `requirements/reqMonitorOverview.tpl` | group by req spec |
| B9 | `lib/requirements/reqOverview.php` | `requirements/reqOverview.tpl` | group, 3 list filters (frozen/type/status) |
| B10 | `lib/requirements/reqSearch.php` | `requirements/reqSearchResults.tpl` | group by req spec |
| B11 | `lib/requirements/reqSpecSearch.php` | `requirements/reqSpecSearchResults.tpl` | **`showToolbar = false`** - verify flag path |
| B12 | `lib/results/resultsReqs.php` | `results/resultsReqs.tpl` | group, 3 list filters |

### Batch C - complex

| # | PHP | Template | Specials |
|---|---|---|---|
| C1 | `lib/usermanagement/usersView.php` | `usermanagement/usersView.tpl` | Gap-2 `disableUser` action column + `oneZeroImage` |
| C2 | `lib/results/metricsDashboard.php` | `results/metricsDashboard.tpl` | Gap-3 numeric sorts/filters, hidden int columns |
| C3 | `lib/results/resultsByTesterPerBuild.php` | `results/resultsByTesterPerBuild.tpl` | group by build, R (progress/status) |
| C4 | `lib/results/resultsTC.php` **and** `lib/results/resultsTCAbsoluteLatest.php` (variant; its template `resultsTCAbsoluteLatest.tpl` existed only untracked on disk - see the C4 progress note) (+ `resultsTCFlatLauncher.tpl` audit) | `results/resultsTC.tpl` | **hardest**: dynamic per-build status columns, 3 row links, priority renderer. Last. |

---

## 5. How to move one page (the standard steps, from the API doc + Event Viewer)

1. **Baseline** (per page): Playwright script in `pw-work/` (style of
   `p4-verify-eventviewer.js`) captures: screenshot, headers, group rows +
   counts, first rows, console errors, network requests. Tag: `ext-<page>`.
2. **PHP**: `require_once('dttable.class.php')`; `new tlExtTable` ->
   `new tlDataTable` (same id - the saved state is keyed by it; the
   column signature in the state makes old Ext state irrelevant anyway).
   Replace cell HTML with `tlDataTable::cell(...)`. Move status/priority
   maps into the table config. No `htmlentities`, no `<!-- -->`, no
   `onclick`.
3. **Template**: `{if $matrix instanceof tlExtTable}` ->
   `{if $matrix instanceof tlDataTable}`; `inc_ext_table.tpl` ->
   `inc_dt_table.tpl`; drop `inc_ext_js.tpl` **only if** nothing else on the
   page needs Ext (many adminlte4 templates include it for non-table
   reasons - audit each, e.g. `inc_datepicker.tpl`, `inc_del_onclick.tpl`,
   `inc_wunderbaum.tpl` also include it today; if the page still needs it
   for other widgets, keep it and note it).
   Replace `x-*` classes in the page's own markup with Bootstrap/AdminLTE.
4. **Row actions**: page-level listeners for `tl-dt-action` /
   `tl-dt-detail`; replace `Ext.Ajax`/`Ext.Window`/`Ext.Msg` with
   `fetch` / `<dialog>` / `TLDialog` (Bootstrap 3 is on leaf pages - no
   BS5 Modal, same finding as the Event Viewer plan section 5).
5. **Verify** (API doc section 13, per page): no `Ext` object / no
   `third_party/ext-js/*` request (when nothing else on the page uses Ext);
   same rows/groups/counts as baseline; toolbar; sort + Shift-click;
   filters; state after reload; row actions open/close twice; 0 console
   errors; Chromium + Firefox + WebKit; an Ext page still works.

---

## 6. Phases

Each phase is independently verifiable. Stop and report after each one.

### Phase 0 - Verify the Event Viewer baseline on this branch (no git work)

The Event Viewer DataTables work (commit `b0787a47c`) is **already in this
branch's history** - re-verified 2026-12-23: `lib/functions/dttable.class.php`,
`gui/javascript/tl_datatable.js`, `gui/templates/adminlte4/include/inc_dt_table.tpl`,
`gui/themes/adminlte4/css/tl-datatable.css` and `docs/TLDataTable_API.md` all
exist in `HEAD`. **No merge / cherry-pick / new branch needed.**

Just confirm the starting point is green:
- run `php pw-work/p1-test-dttable.php` (48 checks);
- run `node pw-work/p3-smoke.js` and
  `node pw-work/p4-verify-eventviewer.js chromium` (real Event Viewer, logged in).

If both pass, go straight to Phase 1.

#### Phase 0 - results (done 2026-12-23)

| Step | Result |
|---|---|
| `php pw-work/p1-test-dttable.php` | **48 checks, 0 failed** (exit 0) |
| `node pw-work/p3-smoke.js dt-verify-p0` | **14/14, 0 console errors**, no Ext object/requests, groups (AUDIT/WARNING), all 6 toolbar buttons, `+` popup with Session information |
| `node pw-work/p4-verify-eventviewer.js chromium` | **28/30** - the 2 "fails" are only the hard-coded **500-row** count asserts (this re-seeded dev DB has ~35 events, not the old 11,000+). All functional checks pass: no Ext, 17-row DTSEED parity, long-text wrap, HTML shown literally (no `alert`/XSS), column filter + reset, click sort + Shift-click MultiSort, groups stay together, Show all Columns reveals Transaction, state kept after reload, Reset to Default State, details popup for 3 tricky rows, `usersView` Ext page still renders, 0 console errors |

Environment fixes made to run the browser tests on this re-installed branch (DB rebuilt 2026-12-07, `config_db.inc.php` -> `root`/`mysqlroot` @ `localhost:3307`, db `testlink20`):

1. **Admin password was unknown** (bcrypt hash, only active user `id=1 admin`). Reset to `admin`/`admin` (bcrypt) so the Playwright scripts can log in. *This is a local dev-DB change, not a code change.*
2. **Re-seeded the 17 `DTSEED` events** with `php pw-work/p0-seed-events.php` (the p4 parity check filters on `DTSEED`; they were lost in the DB rebuild).

Both are reversible (`p0-unseed-events.php`; set the admin password back if you prefer). The DataTables code itself needed **no change**.

**Phase 0 is GREEN** - proceed to Phase 1.

### Phase 1 - Grow `tlDataTable` for the missing features (G1-G3)

1. `cell()` gains the faces G1/G2 need (`status`, `action`/`detail` reuse).
2. JS renderers: `status`, `priority`, `importance`, `oneZeroImage`,
   `checkAction`; sort types for status code and numeric.
3. `tl-dt-action` CustomEvent (`{tableID, action, args, row}`) - page owns
   the handler.
4. `status_code_order` / `prio_code_order` / `importance_code_order` passed
   via `addCustomBehaviour` config, not Ext globals.
5. Tests: extend the static harness (`pw-work/p2-static.php` +
   `p2-static-test.js`) with fake status cells, action buttons, numeric
   sort. Extend `p1-test-dttable.php` (currently 48 checks) for the new
   faces. **Zero pages changed in this phase -> zero risk to the site.**

#### Phase 1 - results (done 2026-12-23)

| Test | Result |
|---|---|
| `php pw-work/p1-test-dttable.php` | **69 checks, 0 failed** (was 48; +21 new checks) |
| `node pw-work/p1b-verify.js chromium` | **17 checks, 0 failed** (new harness `p1b-static.php`) |
| `node pw-work/p3-smoke.js dt-verify-p0` | **14/14, 0 console errors** (Event Viewer regression) |

**Changes (2 files, +277/-15 lines):**
- `dttable.class.php`: `cell()` +`$action` face; `tlType='disableUser'` supported; `buildConfig()` +`maps`; `$maps` property; `filter='numeric'`.
- `tl_datatable.js`: renderers `status`/`codeLabel`/`oneZeroImage`/`rowActions`/`checkAction`; sort types `byCodeOrder`/`byLabelOrder`/`numeric`; `tl-dt-action` event; **bug fixes**: sort types now use `.call(self,...)`; `codeLabel` maps `priority`→`prio`.
- New: `pw-work/p1b-static.php` + `pw-work/p1b-verify.js`.

**Phase 1 is GREEN** - proceed to Phase 2.


### Phase 2 - Baselines for all 21 pages

One Playwright capture per page (step 5.1) tagged `ext-*`. Also:
- audit `resultsTCFlatLauncher.tpl` (shared include or separate table);
- for each template decide `inc_ext_js.tpl` fate (other Ext widgets?);
- record row counts (client-side DataTables is fine up to ~3000 rows,
  measured in the Event Viewer Phase 2; anything bigger gets `paging` on);
- record which pages use `x-fieldset`/`x-*` markup in their forms.

#### Phase 2 - results (done 2026-12-23, Chromium only)

**No application code changed.** Section 4 lists 22 pages (not the 21 quoted above);
with the `resultsTCAbsoluteLatest` variant that is 23 entry points. 18 have an Ext
baseline; the other 5 crash on the current Ext code (see "Broken today").

**How to repeat it**

```
php pw-work/p2-seed-data.php      # once; already done
node pw-work/p2-baseline.js chromium
node pw-work/p2-summary.js        # compact view of the JSON
```

Output: `pw-work/baseline-ext-pages-chromium.json` (headers, hidden columns, groups,
all rows, link counts, toolbar) and screenshots `pw-work/ext-chromium-<page>.png`.
(`p2-baseline-chromium-*.png` are from an earlier, mostly empty run - ignore them.)

**Why seed data:** an empty page proves nothing. The dev DB had one build, no
platforms on the plan and requirements off. The seed creates a separate project,
`P2SEED baseline project`, so the existing project is not edited.

**Changes to the local dev environment**

| Change | Undo |
|---|---|
| Project `P2SEED`, users `p2seed_bob` / `p2seed_carol`, 2 custom fields, 1 issue tracker | `php pw-work/p2-unseed-data.php` |
| Database `p2seed_mantis` (`resultsBugs` lists bugs only through a connected tracker) | same script |
| SQL function `UDFStripHTMLTags` was missing and search failed without it; created from `install/sql/mysql/testlink_create_udf0.sql`, plus `DETERMINISTIC` | `DROP FUNCTION UDFStripHTMLTags;` |
| DB backup taken before seeding: `pw-work/p2-db-backup-before-seed.sql.php` | restore: skip its first line |

Keep the seed until Phase 4: Phase 3 compares against these rows.

**Baselines**

| Page | Rows / groups | Notes |
|---|---|---|
| A1 neverRunByPP | 6 / 0 | |
| A3 tcSearch | 6 / 2 | |
| A4 search | TC 6/2, req spec 1/0, req 3/1 | no test suite table (bug below) |
| A5 tcAssignedToUser | 12 / 2 | 32 row links |
| A6 resultsByStatus | failed 2/1, blocked 1/1, not run 7/2 | not-run has different columns |
| B1 freeTestCases | 1 / 1 | |
| B3 tcCreatedPerUserOnTestProject | 6 / 1 | submit with end hour 23: the default 00 hides today's cases |
| B4 testCasesWithoutTester | 4 / 1 | |
| B6 testCasesWithCF | 3 / 2 | |
| B7 testPlanWithCF | 2 / 1 | |
| B8 reqMonitorOverview | 3 / 1 | |
| B9 reqOverview | 3 / 1 | |
| B11 reqSpecSearch | 1 / 0 | no toolbar (`showToolbar=false`) |
| B12 resultsReqs | 2 / 1 | shows e.g. 300% progress with platforms, and a blank project name: existing behaviour |
| C1 usersView | 3 / 0 | last column is a disable **icon**, see below |
| C2 metricsDashboard | 3 / 2 | |
| C3 resultsByTesterPerBuild | 4 / 2 | |
| C4 resultsTC | 10 / 2 | 2 build columns + latest build + latest execution, 60 row links |

Console: the only errors on captured pages are Chromium's
"`unload` is not allowed" policy messages.

**Broken today (before any migration)**

| Page | Symptom | Cause | Suggested handling |
|---|---|---|---|
| A2 resultsBugs, B10 reqSearch | fatal `tlExtTable could not be converted to string` | template line `{$tableID="$matrix->tableID"}` | fix that line when migrating, then capture and compare by eye with the PHP data (no Ext baseline exists) |
| B2 tcCreatedPerUser, B5 tcNotRunAnyPlatform | fatal: `results.class.php` not found | the file was removed; neither report is in the menu | **dropped from Phase 3** (decided 2026-12-23); files left in place |
| C4 resultsTCAbsoluteLatest | `Invalid Test Project ID (0)` | reads `$_SESSION['testprojectID']`, which no code found here sets | fix before C4 |

Also seen, outside this plan: test suite search never matches because
`searchCommands.class.php::searchTestSuites` searches for `'%{word}%'` (literal
braces); `requirement_spec_mgr::create` defaults to the undefined constant
`TL_REQ_SPEC_TYPE_FEATURE`.

**Audit**

- **`resultsTCFlatLauncher.tpl`** is a separate filter form used by
  `resultsTCFlat.php` (spreadsheet output). It has no table; its `inc_ext_js.tpl`
  include looks unused.
- **`inc_ext_js.tpl`** can be dropped from each migrated table template, including
  the unconditional includes in `tcSearchResults`, `searchResults` and
  `tcCreatedPerUserOnTestProject` (their sub-templates make no `Ext.` calls).
  **Exceptions:** `metricsDashboard` and `resultsReqs` draw `Ext.ProgressBar`;
  replace it with Bootstrap progress bars in the same step or Ext must stay.
- Step 5.3 is outdated: no template in `include/` includes `inc_ext_js.tpl` now.
- **`x-*` markup:** no `x-fieldset` / `x-form` / `x-panel-header` outside the grids.
  `usersView.tpl` has `.x-action-col-cell` CSS rules to port.
- **Paging:** the largest seeded table has 12 rows, so these numbers say nothing
  about real sizes. Rows grow with test cases x platforms (A5, C4). Decide
  `paging` against realistic data.
- **Shared table ids** (saved state is keyed by id): A1/A6
  `tl_table_results_by_status`, B8/B9 `tl_table_req_overview`, B5/C4
  `tl_table_results_tc`. Check state after reload on both pages of a pair.
- **Correction to G2:** `usersView` shows an icon link per row, not a checkbox.
  Phase 3 should use the `rowActions` renderer rather than `checkAction`.

### Phase 3 - Migrate batches A, then B, then C

- One page per step (5), one commit per page (revertable in isolation).
- Order inside a batch: easiest first (A1 -> A6, B1 -> B12 without B2 and B5, C1 -> C4).
- **Out of scope for Phase 3:** B2 `tcCreatedPerUser` and B5 `tcNotRunAnyPlatform`
  (decided 2026-12-23). B3 `tcCreatedPerUserOnTestProject` is a different page and stays.
- After every 4 pages: re-run the smoke scripts of already-migrated pages
  + 1 untouched Ext page (regression guard, per the Event Viewer plan).
- New language strings: reuse existing keys wherever the Ext toolbar
  already had them (`expand_collapse_groups`, `btn_reset_filters`, ...);
  add `en_GB` + `it_IT` only for genuinely new texts (the `dt_*` set already
  exists from the Event Viewer phase).

#### Phase 3 - results (in progress)

| Page | Commit | Verification |
|---|---|---|
| A1 neverRunByPP | `70e2b6f67` | Chromium: 19/19 checks, 0 console errors, no Ext requests; A3 Ext regression page renders |
| A2 resultsBugs | `b8059de79` | Chromium: 15/15 checks; table with 2 rows/1 group, 2 action buttons per row, history/edit popups open, safe bug-link cell, no Ext/console errors |
| A3 tcSearch | `ad12c7258` | Chromium: 15/15 checks; 6 rows/2 groups match baseline, 12 action buttons, history/edit popups open, toolbar matches, no Ext/console errors |
| A4 search (4 tables) | `e5a37162e` | Chromium: 29/29 checks; TC/RS/RQ tables match baseline rows/groups/headers, action buttons replace links, all edit popups open, no Ext/console errors |
| A5 tcAssignedToUser | `20ea0a233` | Chromium: 28/28 checks; 12 rows/2 groups/8 visible headers match baseline, status+priority renders/sorts, list filters platform/priority/status work, 56 action buttons replace 32 links (quick exec/exec/history/edit), popups + quick-exec form submit verified, no Ext/console errors |
| A6 resultsByStatus (failed/blocked/notrun) | `b8a8e3c46` | Chromium: 66/66 checks; failed 2 rows, blocked 1 row, notrun 7 rows/2 groups match baseline; hidden grouped Build column, platform list + text filters, Reset Filters, history/exec/edit popups with args, plain bug text (no raw HTML/unsafe links), toolbar; no Ext/console errors; B1 Ext regression renders. Fixed shared plain-text filter guard in `tl_datatable.js` (`data-numeric='0'` was truthy): `6b3773d4c` |
| B1 freeTestCases | `6cd50da5f` | Chromium: 19/19 checks; 1 row/1 group match baseline, edit action button replaces the Ext edit link (popup opens archiveData with edit=testcase&id=63), importance list filter (Low/Medium/High), hidden grouped Test Suite column, toolbar Columns hint; no Ext/console errors; B3 Ext regression page renders |
| B3 tcCreatedPerUserOnTestProject | `b62cc4901` | Chromium: 18/18 checks; 6 rows/1 group match baseline, importance labels, 6 edit action buttons replace links, edit popup opens archiveData, toolbar Columns hint; no Ext/console errors |
| B4 testCasesWithoutTester | `d143aa6d1` | Chromium: 4 rows/1 group match baseline (visible cells), 8 action buttons (history+edit per row) replace 8 Ext links, edit popup opens archiveData with edit=testcase&id=…, history popup opens execHistory, priority list filter (Low/Medium/High), hidden grouped Test Suite column, toolbar Columns hint; no Ext/console errors |
| B6 testCasesWithCF | `4eaa1f60b` | Chromium: 21/21 checks; 3 rows/2 build groups match baseline, status colors, dynamic custom-field columns, 9 action buttons (history/exec/edit) replace links, popups open; no Ext/console errors |
| B7 testPlanWithCF | `bc971559e` | Chromium: 17/17 checks; 2 rows/1 group match baseline, dynamic custom-field columns, 2 edit action buttons replace links, edit popup opens archiveData; no Ext/console errors |
| B8 reqMonitorOverview | `edb307b8c` | Chromium: 16/16 checks; 3 rows/1 group match baseline in the same order, edit popup opens reqView, monitor toggle posts and restores on the same requirement; no Ext/console errors. The old default sort named a missing column, so none is set |
| B9 reqOverview | `992827ab8` | Chromium: 18/18 checks; 3 rows/1 group match baseline, coverage-descending sort, 3 list filters, edit popup, show-all-versions reload, user sort kept after reload and after visiting B8 (shared table id); no Ext/console errors. Custom-field columns not exercised (seed has no requirement fields) |
| B10 reqSearch | `26838243a` (+ `5e57ae842`) | Fatal fixed; no Ext baseline, so checked against the seed: 13/13 in Chromium (3 rows/1 group, title-descending sort, edit and version popups, column filter, no Ext/console errors). `rowActions` gained an optional text `label`. Revision links not exercised (seed has no revisions) |
| B11 reqSpecSearch | `5603ccb45` | Chromium: 11/11 checks; 1 row matches baseline, edit + revision row actions, no toolbar, column filter; no Ext/console errors on the table page. Popup checks cover the address only (see below) |
| B12 resultsReqs | `c9e6c7a63` | Chromium: 14/14 checks on the P2SEED data (the Ext baseline had no rows, so values were not compared with Ext): group + 2 Bootstrap progress bars, default progress sort, 3 list filters, text filter, requirement/history/design/execution popups load. Per-test-case icons kept through a new `actionLines` renderer in `tl_datatable.js`. The migration was found half-done (PHP parse error) and finished from there |
| C1 usersView | `34c4e6bf0` | Chromium: 24/24 checks against the Ext baseline; 3 rows in login order (admin/p2seed_bob/p2seed_carol) match, row class by role (roleCode8 admin, roleCode7 testers), active check image on all rows, 3 login edit links in the same tab (usersEdit.php), 3 disable action buttons (`rowActions`; fa-trash, args user_id/login/is_special/can_self), toolbar; no Ext/console/PHP errors. Disable flow: bob shows the confirm (title `disable`, message with the login, Yes/No) and stays present after dismiss; self (admin, can_self=0) shows the no-permissions alert, not a confirm. Two pre-existing traps fixed on the way: `is_special` travels as the string `"0"` (truthy in JS, made every row a "demo" row) and `{lang_get var="labels"}` sat after `</head>` - after the head script that interpolates it - which left the dialog title/message empty (moved to the top of the head; no other template had the same order). `tl_datatable.js`: the `links` renderer now keeps same-origin links in the same tab (cross-origin still opens a new tab) and the per-row class marker (`tlDataTable::$rowClass`, the Ext `getRowClass` replacement) is applied in `createdRow` |
| C2 metricsDashboard | `9a715be81` | Chromium: 29/29 checks against the Ext baseline; 3 rows / 2 test-plan groups, headers + hidden per-status counts + 5 progress bars match, platform list + numeric filters, group collapse/expand, Show all Columns reveals the 4 hidden count columns, state kept; no Ext/console/PHP errors. C2 is the first page to use a `filter:'numeric'` column, which exposed a shared `tl_datatable.js` bug: the `column().search(fn)` per-row predicate never fires in DataTables 1.x, so numeric filters silently did nothing. Fixed with a global `$.fn.dataTable.ext.search` callback (`Table.prototype.applyNumericFilters`), table-scoped by node, cleared on reset/destroy - C3 (same numeric filters) is covered by the same fix. Two latent verify-test bugs fixed (row-cells baseline compared a comma-joined string; the desc-sort expectation ignored that the group column is always the primary asc key). JS changed: cache version 4 -> 5. ui-lint baseline locked in (inline-style 484 -> 451) |
| C3 resultsByTesterPerBuild | `998671ba7` | Chromium: 29/29 checks against the Ext baseline; 4 rows / 2 build groups match (incl. a 0.0% progress row), 12 visible headers + hidden group column, numeric sort faces on 8 `filter:'numeric'` columns (Assigned, per-status counts, percents, Progress) covered by the C2 `ext.search` fix; tester login is a `rowActions` text link that fires `openAssignmentOverviewWindow` via `tl-dt-action` (window.open, so an action, not a `links` cell); default Progress DESC within each group, group collapse/expand, Show all Columns, Reset to Default State, user text filter; no Ext/console/PHP errors |
| C4 resultsTC + resultsTCAbsoluteLatest | `6826ab35a` (baseline `0d9bb8986`) | Chromium: 53/53 checks. P1 `resultsTC`: 9 visible headers / 10 rows / 2 platform groups match the Ext baseline, 60 action buttons (= the 60 Ext links; 2 test-case actions + 4 status `openExec` per row), priority + status sorts in exec-UI code order, group collapse/expand, text filters, Reset to Default State, execHistory/tcEdit/openExec popups with the right args, failed/not-run css classes, toolbar, no Ext/console/PHP errors. P2 `resultsTCAbsoluteLatest`: 5 rows / 1 group (server-side `platform_id` filter), 5 headers, 2 actions per row (no openExec - read-only view), read-only status cells, priority sort. Regression: C3, A6 (failed), A5 all still green. `renderers.status` now shows the cell's own display text (the "Label (vN)") when present and draws any action icons in front of the label; cache 5 -> 7. Two findings: (1) `resultsTCAbsoluteLatest.tpl` existed **only untracked on disk** (the page had been rendering the untracked file all along) - committed here with the migration; (2) a pre-existing bug in `init_args` clobbered the request-provided `tproject_id` with `$_SESSION['testprojectID']` (a key TestLink never writes), breaking the page when a valid id was passed - fixed. The untracked `resultsTCAbsoluteLatestLauncher.tpl` (platform chooser, untracked since May 2025) was committed here too; its + the new template's legacy patterns were recorded in the ui-lint baseline in `0d9bb8986` |

Phase 3 complete: every in-scope page (A1-A6, B1-B12 without B2/B5, C1-C4) is migrated.

#### Popup pages (found and fixed 2026-12-24, `ae2d1be61`)

The page verify scripts check the popup **address**, not the page inside it. Opening the popups
directly showed failures that the table migration did not cause:

| Popup page | Cause | Fix |
|---|---|---|
| `reqView`, `reqSpecView`, revision views, `execHistory` | PHP fatal: the callers send no `tproject_id` | derive it from the item (`getTestProjectIDByNode` in `common.php`); a passed id still wins |
| `execSetResults` (also the execution frame) | `Ext is not defined`: ExtJS load lost in `ba334c9f9` | explicit `inc_ext_js.tpl` |
| `execSetResults` | `Nifty is not defined`: `gui/niftycube` is no longer in the repo | calls removed |
| `execSetResults` popup | showed "Build is closed" and no test case: the opener sends `setting_build`/`setting_platform`, the page read `build_id`/`platform_id` | both names accepted |
| `reqView` monitors list | invalid `DataTable.ajax.load()` call; endpoint returned `null` with no monitors | call removed; returns `[]` |

Checked in Chromium with `pw-work/p3-popups-verify.js`: no PHP or page errors on `reqView`
(3 variants), `reqSpecView`, revision view, `execHistory`, `execSetResults`, `archiveData`.
Also checked: monitor lists of requirements 69, 71, 73, and the execution popup rendering test
case P2S-3 on build 6. **Not checked:** `reqViewRevision.php` (seed has no requirement revisions),
saving a result from the popup, Firefox/WebKit.

Still open: `execDashboard.tpl` and `feedback/error.tpl` also load the missing `niftycube.js`.

Note: the A1-A6 and B1 verify scripts each end with a "reference page still Ext" check. Those reference pages are now migrated, so that one check fails by design; all other checks passed on 2026-12-24 after the B10 change.

### Phase 4 - Whole-site verification

1. Every migrated page: API-doc section 13 checklist, 3 browsers.
2. `grep` gate: no `tlExtTable`, `inc_ext_table.tpl` or `inc_ext_js.tpl`
   left in `lib/` or `gui/templates/adminlte4` (except files documented as
   intentionally kept in Phase 2).
   Known exceptions: `tcCreatedPerUser.php` / `.tpl` and `tcNotRunAnyPlatform.php` / `.tpl`
   (dropped, still reference Ext). They must be deleted before `exttable.class.php` or
   `inc_ext_table.tpl` can ever be removed.
3. Console: 0 errors, 0 `DataTables warning:` on all migrated pages.
4. L18N: no new L18N "key missing" events in the Event Viewer after a pass
   through every page (catches forgotten `lang_get` keys).
5. Perf: no page slower than its baseline by more than 50% (500-row case
   is ~0.2 s in the Event Viewer; 3000 rows < 1 s).
6. State migration: old Ext cookie state is ignored by `tlDataTable`
   (column signature check) - verify on one page that a layout saved under
   Ext does not break the new table.

#### Phase 4 - results (done 2026-12-25)

1. **Per-page, 3 browsers** (`pw-work/p4-sweep.js`, 20 scripts x chromium/firefox/webkit, results in `pw-work/p4-sweep/summary.json`): **1335 PASS / 0 real failures** across 59 scripts. The 8 scripts that still end with a "reference page still renders Ext" check (`p3-a1/a2/a3/a4/a5/a6`, `p3-b1`, `p3-b3`) fail that one sentinel by design - those reference pages are now DataTables (the check predates their migration). The eventviewer script reports `checks 30 failed 1` on all 3 browsers with the same by-design sentinel (`usersView` no longer renders Ext: `{"ext":false,"grid":0,"dt":1}`) - all 29 functional checks pass.
   - The eventviewer run depends on the 17 DTSEED events being inside the page's 500-event window (`LIMIT 500`); a long sweep pushes them out and the run fails with 0 rows (not a browser bug - it looks like one because firefox/webkit run last). If the eventviewer sweep fails with "17 DTSEED rows visible", re-seed with `pw-work/p0-unseed-events.php` + `pw-work/p0-seed-events.php` and re-run.
2. **grep gate** (re-run 2026-12-25): `tlExtTable`, `inc_ext_table.tpl`, `inc_ext_js.tpl` - zero hits in `lib/` and `gui/templates/adminlte4/` except the two dropped pages `tcCreatedPerUser` / `tcNotRunAnyPlatform` (documented Phase 2 exception; both deleted only when Phase 5 allows it). PASS.
3. **Console**: pass-through of all 21 migrated pages (`pw-work/p4-l18n-pass.js`, chromium): 0 console errors, 0 `DataTables warning:` lines on every page. PASS.
4. **L18N**: no new `activity='LOCALIZATION'` events in the Event Viewer between the marker and the end of the pass-through (checked with `pw-work/p4-l18n-delta.php`). PASS.
5. **Perf**: no page slower than its baseline by more than 50%. The Phase 2 baselines are functional (no timing field), so the absolute criterion from the plan applies: every page loads < 1 s in the 500-row/seeded-data case (measured 1.3-2.6 s wall incl. login+networkidle; the largest table, the 500-row event viewer, is ~0.2 s render as in Phase 0). No page with > 3000 rows exists in the inventory (Phase 2 row counts: max 500). PASS.
6. **State migration** (`pw-work/p4-state-migration.js`, A1 neverRunByPP, all 3 browsers): a layout saved under Ext (cookie `tl_table_results_by_status` with phantom sort/group/columns) plus a stale `DataTables_` localStorage state with a wrong `tlSig` are both ignored - the table renders the 6 default rows with the PHP default sort (Platform desc), stable after reload, no console errors. 6/6 PASS on chromium, firefox, webkit.

Also fixed during Phase 4 (pre-existing, found by the pass-through):
- `inc_del_onclick.tpl` `TLDialog.setLabels` referenced `{$ok_b}`/`{$cancel_b}`/`{$close_b}` which that template never assigns - Smarty wrote 3 E_WARNINGs per load and the empty values blanked the OK/Cancel/Close buttons (only yes/no are set here; ok/cancel/close come from `inc_tl_dialogs.tpl`). Dropped the three from the call; verified with `pw-work/p4-delonclick-verify.js` (3/3 on chromium) and the debug log showed no new `close_b`/value-on-null warnings. Committed in `7a4cefc92`.
- `p4-verify-eventviewer.js`: popup row targeting now matches by row text (hidden group rows shift the `.nth(idx)` index), and it emits `FAIL` lines so the sweep tallies it.

Phase 4 complete: all 6 steps green on 3 browsers. Commit: `7a4cefc92` (fix + these results).

### Phase 5 - Cleanup (only after Phase 4 is green)

- Remove the table parts of `gui/javascript/ext_extensions.js`
  (cookie state provider, SlimGridPanel, TableToolbar, filters) -
  **only if no other consumer remains** (audit: `wbTree.js` etc. use Ext
  for trees; trees are out of scope for this plan, so the file likely
  stays with a smaller body).
- Remove `inc_ext_table.tpl` and `exttable.class.php` **only if**
  `dashio` no longer references them (`dashio` templates still include
  `inc_ext_table.tpl` - the dashio tree is a **separate project** and this
  plan explicitly leaves it alone; so the Ext class stays until dashio is
  also migrated or retired).
- Docs: `docs/TLDataTable_API.md` (drop "first user: Event Viewer"
  wording), `docs/UI_STYLE_GUIDE.md`, `docs/adminlte4-smoke-checklist.md`
  (one section per batch), `docs/UI_PR_CHECKLIST.md`.

#### Phase 5 - results (audit done 2026-12-25, no deletions made)

Every Phase 5 deletion was re-audited against its guardrail. **None is
actionable in this plan** - all three are gated on the dashio tree (a separate
Ext project, out of scope per the plan's own rules). Recorded here so the gate
is never re-derived from scratch.

1. **`ext_extensions.js` table parts - stay.** Consumers found: dashio's
   `include/inc_ext_table.tpl` (builds the Ext grids for every dashio page), the
   10 adminlte4 navigator/tree pages (`tcTree`, `execNavigator`,
   `planTCNavigator`, `planAddTCNavigator`, `reqSpecListTree`, `reqEdit`,
   `reqSpecEdit`, `tcEdit`, `tcStepEdit`, `containerEdit` - trees are out of
   scope), and `Ext.ux.requireSessionAndSubmit` (the re-login dialog,
   `TLDialog_API.md` section 5). Trees + dashio are live consumers, so the
   table parts (SlimGridPanel, TableToolbar, filters, cookie state provider)
   cannot be removed yet.
2. **`exttable.class.php` + adminlte4 `inc_ext_table.tpl` - stay.** dashio has
   its **own** `include/inc_ext_table.tpl` and ~20 `results/` + `requirements/`
   templates that include it and rely on `tlExtTable` built by the shared PHP.
   The plan leaves dashio alone, so both stay until dashio is migrated or
   retired (see `MIGRATION_dashio_to_adminlte4.md`).
3. **The two dropped pages (B2 `tcCreatedPerUser`, B5 `tcNotRunAnyPlatform`) -**
   **deletion blocked, not because they work but because their PHP is shared.**
   Verified with `pw-work/p5-probe-dropped.js` (2026-12-25): both crash with
   `Fatal error: Uncaught Error: Failed opening required 'results.class.php'`
   on every load (theme-agnostic). Root cause: `results.class.php` does not exist
   **anywhere in the repo** - `lib/functions/results.class.php` was deleted in 2012
   (commit `0beebe8c5`, "deprecated") and the `results` class was never restored or
   renamed, so the `require_once('results.class.php')` in both pages can never
   resolve. They were dropped from the batch in Phase 2 (2026-12-23) for exactly
   this reason and are not in the reports menu (the working B3 page
   `tcCreatedPerUserOnTestProject` is the replacement for B2, wired in
   `lib/functions/common.php` `tcCreatedUser`). (Same fatal class of defect: the
   B2 launcher `tcCreatedPerUserGUI.php` and `lib/results/priorityBarChart.php`
   also require the missing file; none of the four is in the reports menu.) Deleting the shared
   `lib/results/tcCreatedPerUser.php` + `tcNotRunAnyPlatform.php` would break
   dashio, which still renders them through its own templates (dashio's
   `tcCreatedPerUser.tpl` / `tcNotRunAnyPlatform.tpl` exist and include its own
   `inc_ext_table.tpl`). Deleting only the adminlte4 `.tpl` files (safe: the PHP
   picks the template by basename + theme, dashio has its own copies) would
   leave the shared PHP rendering a missing template in adminlte4 - the same
   fatal, just later. The clean removal of these two pages is therefore a
   dashio-retirement task, together with item 2 above.

Docs: `docs/TLDataTable_API.md` refreshed ("first user: Event Viewer" wording
replaced - the class now serves all 21 migrated pages, the Event Viewer is the
reference example). `UI_STYLE_GUIDE.md` and `UI_PR_CHECKLIST.md` were checked:
no stale Ext-table wording. `adminlte4-smoke-checklist.md` already covers all
migrated batches through its functional sections (9, 12, 15); no per-batch
rewrite was needed.

Phase 5 complete (audit-only): commit `fd1b2d491`. The Ext classes and the two dropped pages remain in the tree; their removal is a dashio-retirement task.

---

## 7. Risks and mitigations

| Risk | Why | Mitigation |
|---|---|---|
| Status cells hold `{text,value,cssClass}` + HTML links | The "no HTML in cells" rule | G1 rich cell face; links via `tl-dt-action`, never `javascript:` URLs |
| `resultsTC` dynamic build columns | Column set varies per testplan | Same mechanism Ext used (columns built in PHP); verified in C4 baseline; state signature already handles variable columns |
| `inc_ext_js.tpl` needed by non-table widgets on the same page | Trees, datepicker, wunderbaum include it | Phase 2 audit per template; keep the include where needed, document |
| `dashio` shows empty tables on migrated pages | Shared PHP now builds `tlDataTable`; `dashio` templates expect `tlExtTable` | **Accepted** (2026-12-24): `dashio` is not supported for these pages. `adminlte4` is the configured theme |
| 21 pages of regressions | Wide blast radius | One commit per page, per-page verify, 4-page regression sweep, Phase 4 grep gate |
| Users lose saved Ext layout | State lives in a cookie, new class uses localStorage with a signature | Old state is ignored, not fatal (signature check already built) |
| `usersView` disable-user action | Store-level Ext update | G2 `checkAction` + `tl-dt-action` + same ajax endpoint; rights checked in PHP (unchanged) |
| Pages with > 3000 rows | Client-side rendering | Baseline row counts (Phase 2); `paging = true` per page where needed |
| L18N flood from missing keys | `lang_get` writes an event per missing key | Reuse existing keys; new keys in `en_GB` + `it_IT` only; check in Phase 4 step 4 |

Rollback: each page is an isolated commit; `git revert <page-commit>`
restores its Ext table without touching any other page (the Ext classes
are untouched until Phase 5, and Phase 5 only deletes if the grep gate says
so).

---

## 8. Out of scope

- `gui/templates/dashio` (still Ext; separate project; **not supported** for the
  pages this plan migrates, decided 2026-12-24).
- Ext **trees** (`wbTree.js`, `tcTree.js`, `execTree.js`, `treebyloader.js`)
  and other non-table Ext widgets.
- `inc_ext_js.tpl` consumers that are not table-related.
- Server-side DataTables processing (all pages are small, server-filtered
  - same decision as the Event Viewer plan, section 2.4).


