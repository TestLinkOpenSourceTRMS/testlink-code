# Plan: replace the Ext JS table of the Event Viewer with jQuery DataTables (reusable `tlDataTable` class)

- Project: `tl20-git` (TestLink 2.0, template `gui/templates/adminlte4`)
- Date: 2026-12-21
- Status: **Phases 0-5 DONE (2026-12-21); Phase 6 out of scope.** Branch `2.0.0-20261221-datatables-eventviewer` created from `2.0.0-20261220-flatpickr-datepicker`; nothing committed. No commit until you say "commit".
- Hard rule: **no loss of basic features** (section 4 lists them one by one) and **no regressions** on the other pages that still use Ext tables.
- Scope: only `gui/templates/adminlte4` + the new PHP/JS classes. The `dashio` template is unchanged (same rule as `PLAN_adminlte4_native_dialogs.md` and `PLAN_adminlte4_ajax_toggles.md`).
- Pilot page: **Event Viewer** (`lib/events/eventviewer.php`). The new class is written so the other ~23 pages that use `tlExtTable` can move later with a small diff.

> "Knowledge is power": every section explains **why**, not only **what**, so a person who did not write the original Ext code can follow it.

---

## 1. Goal

Today the event list is drawn by **Ext JS** (`Ext.grid.GridPanel`): PHP builds a PHP object (`tlExtTable`), prints JSON in the page, and a big Smarty include (`inc_ext_table.tpl`) turns that JSON into an Ext grid.

Target: the same table, drawn by **DataTables 1.13.11** (already vendored for adminlte4 in `third_party/datatables/1.13.11/`), built through a **new class with the same shape as the Ext one**, and Ext JS removed from this page.

Other Ext pieces live on the same page and must go too, otherwise Ext JS is still loaded:

| Ext piece on the page | Replacement |
|---|---|
| `Ext.grid.GridPanel` (the table) | DataTables via `tlDataTable` (PHP) + `TLDataTable` (JS) |
| `Ext.Ajax.request` (load event details) | `fetch()` |
| `Ext.Window` + `Ext.TabPanel` (details popup) | Bootstrap 5 modal (AdminLTE 4 style) |
| `x-fieldset` CSS class on the filter form | plain Bootstrap/AdminLTE fieldset or card |

---

## 2. How the original Ext development works (what I found)

Reading this first makes the design obvious: **we copy the same layering, but swap the engine.**

### 2.1 The layers of the Ext table

| Layer | File | Job |
|---|---|---|
| PHP class | `lib/functions/exttable.class.php` (`tlExtTable extends tlTable`) | Holds columns + rows. Prints data as JSON (`buildContent`), columns as Ext config (`buildColumns`), fields (`buildFields`). Options are public flags (`showToolbar`, `groupByColumn`, `sortDirection`, ...). |
| Base class | `lib/functions/table.class.php` (`abstract tlTable`) | Common part: column list, `col_id` generated from the title, `tableID`. |
| Smarty include | `gui/templates/adminlte4/include/inc_ext_table.tpl` | Creates the Ext store, grid, toolbar, filters, renderers (`statusRenderer`, `columnWrap`, ...). |
| JS helpers | `gui/javascript/ext_extensions.js` | `Ext.ux.SlimGridPanel`, `Ext.ux.TableToolbar`, filters, cookie state provider. |

### 2.2 How a page uses it (event viewer)

`lib/events/eventviewer.php`, function `buildExtTable()`:

1. Defines columns: `th_timestamp`, `th_loglevel`, `th_user`, `th_event_description` (type `text`), `th_transaction` (hidden).
2. Builds a matrix of rows. Two **tricks** exist because Ext keeps one value per cell:
   - the timestamp is prefixed with an HTML comment (`<!--1766321293-->`) so text sort = time sort;
   - the description is copied into an HTML comment so filter/sort work on plain text while the cell shows an icon + link (`onClick="showEventDetails(id)"`).
3. Creates `new tlExtTable($columns, $matrixData, 'tl_table_eventviewer')` and sets options: `addCustomBehaviour('text', ['render'=>'columnWrap'])`, `setGroupByColumnName(th_loglevel)`, `setSortByColumnName(th_timestamp)`, `sortDirection='DESC'`, toolbar flags.
4. `$gui->tableSet[] = $table`. The template loops `tableSet` and calls `renderCommonGlobals()`, `include inc_ext_table.tpl`, `renderHeadSection()`, `renderBodySection()`.

`eventviewer.tpl` also owns the popup: `showEventDetails()` (Ext.Ajax to `lib/events/eventinfo.php`) and `showDetailWindow()` (Ext.Window with the returned HTML).

### 2.3 What already exists and can be reused

- DataTables **1.13.11 BS5** + extensions vendored (`docs/adminlte4-pinned-versions.md`): Buttons (colvis, html5, print), ColReorder, FixedHeader, Responsive, **RowGroup**. **Select is NOT included** - do not use it.
- `include/DataTables.inc.tpl`: loads the vendored files and inits simple tables from a selector. Not enough for the event table (no grouping, toolbar, per-column filter), but we reuse the asset loading.
- `TLDialog` (`gui/javascript/tl_dialogs.js`, doc `docs/TLDialog_API.md`): `TLDialog.wait()` replaces the "please wait" box.
- `inc_datepicker.tpl` (flatpickr): already used by the filter form.
- jQuery 3.4.1 stays (migration decision D3).

### 2.4 Facts about the current page that shape the plan

- `getEventsFor(..., 500, ...)`: **at most 500 rows** reach the page, and date/user/level filtering is done **by the server** (form POST). So **client-side** DataTables is the right size. Do not add server-side processing.
- `th_transaction` is declared `hidden`, but `buildColumns()` **skips hidden columns completely** (comment in the code: "just an experiment"), so the column is **never sent to the grid**. Verified in Phase 0: "Show all Columns" adds nothing in the Ext table (4 headers before and after). Earlier text of this plan said otherwise; that was wrong. See Q7.
- Rows are grouped by log level (screenshot: `Log level: AUDIT (40 Items)`, `Log level: L18N (59 Items)`).
- The description is escaped with `htmlentities()` **in PHP** and injected as HTML. The new class sends **plain text** and JS escapes it (section 6.4).
- `eventinfo.php` already returns an HTML **fragment** (`events/eventinfo.tpl`). It stays unchanged and is shown inside the modal.

---

## 3. Design: a class "as in the original development"

Same three layers as the Ext table, same public vocabulary, so the page code looks the same.

```
lib/functions/dttable.class.php        NEW  PHP  class tlDataTable extends tlTable
gui/javascript/tl_datatable.js         NEW  JS   class TLDataTable (global, like TLDialog)
gui/templates/adminlte4/include/inc_dt_table.tpl   NEW  loads assets + boots every table of $gui->tableSet
gui/themes/adminlte4/css/tl-datatable.css   NEW  CSS for group rows, toolbar, filter row (separate file like tl-flatpickr.css; tl-ui.css untouched)
```

`tlExtTable` and `inc_ext_table.tpl` are **not touched**. Pages migrate one at a time.

### 3.1 PHP class `tlDataTable` (file `lib/functions/dttable.class.php`)

- `extends tlTable` (same constructor: `__construct($columns, $data, $tableID)`), so `col_id` generation and localized `title_key` keep working. (Phase 0 checks that `tlTable` has no abstract method we must implement.)
- **Same public flags as `tlExtTable`**, same defaults: `showToolbar`, `toolbarExpandCollapseGroupsButton`, `toolbarShowAllColumnsButton`, `toolbarDefaultStateButton`, `toolbarRefreshButton`, `toolbarResetFiltersButton`, `showExportButton` (from `config_get('enableTableExportButton')`), `storeTableState`, `allowMultiSort`, `groupByColumn`, `hideGroupedColumn`, `showGroupItemsCount`, `sortByColumn`, `sortDirection`.
- **Same methods**: `addCustomBehaviour($type, $behaviour)`, `setGroupByColumnName($name)`, `setSortByColumnName($name)`, `renderCommonGlobals()`, `renderHeadSection()`, `renderBodySection()`.
- Differences (internal only):
  - `buildContent()` -> JSON rows. A cell is either a scalar or `['display'=>..., 'sort'=>..., 'filter'=>...]`. This replaces the HTML-comment tricks. DataTables calls this *orthogonal data*: one cell, three views (what you see, what you sort by, what you search).
  - `buildColumns()` -> JSON column definitions (`title`, `data` index, `visible`, `width`, `type`, `className`, `filter`).
  - `buildConfig()` -> one JSON object with the options (group column, default order, labels, flags). Replaces `getGridSettings()` / `getGridViewConfig()`.
  - `renderHeadSection()` prints `<script>` with `TLDataTable.register(tableID, {columns, data, config})`. No global arrays (`store[]`, `grid[]`) as in Ext.
  - `renderBodySection()` prints `<table id="{tableID}" class="table table-sm table-striped w-100"></table>`.
- `status`, `priority`, `importance` custom types: **not needed for the event viewer**. In phase 1 the class accepts `addCustomBehaviour()` and maps `render` / `sort` names to JS renderers registered in `TLDataTable.renderers`; the status/priority renderers are ported only when a page needs them (listed in section 9).

### 3.2 JS class `TLDataTable` (file `gui/javascript/tl_datatable.js`)

Global object style like `TLDialog` (IIFE, `win.TLDataTable`). One instance per table.

```js
const t = TLDataTable.register('tl_table_eventviewer', { columns, data, config });
// public methods, same names as the Ext toolbar buttons:
t.expandAll();  t.collapseAll();  t.showAllColumns();
t.resetState();  t.refresh();  t.resetFilters();
```

Internals (what each piece uses):

| Need | Implementation |
|---|---|
| Table | `$('#id').DataTable({ data, columns, order, ... })` |
| Grouping + item count | **RowGroup** extension: `startRender` draws the group row `Log level: AUDIT (40 Items)` |
| Expand / collapse groups | RowGroup has no collapse: keep a `Set` of collapsed group names, click on the group row toggles it, rows get class `d-none` in `drawCallback` (`columns.adjust()` after) |
| Show all columns | Buttons **colvis** (a column chooser) + a plain "Show all" action calling `columns().visible(true)` |
| Per-column filter | second header row with an `<input>` per column (`column(i).search(...)`); list filters later via `<select>` |
| Reset filters | clear every header input + `search('')` + `draw()` |
| Multi-sort | built-in: **Shift + click** on a header adds a sort column (replaces drag-to-toolbar; hint text in the toolbar) |
| Save state | `stateSave: true`, key = `tableID` (localStorage, replaces the Ext cookie). "Reset to default state" = `state.clear()` + reload defaults |
| Refresh | re-draw (`rows().invalidate().draw()`); the page data does not change without a form submit, same as Ext |
| Export | Buttons **html5** (CSV/Excel), only if `showExportButton` |
| Text wrap | CSS (`white-space: normal`), replaces the `columnWrap` renderer |
| i18n | labels passed from Smarty (`lang_get`), plus a DataTables `language` object |

Look and feel: BS5 styling of the vendored bundle, group row style and toolbar with AdminLTE 4 classes (`btn btn-sm btn-outline-secondary`, Font Awesome 6 icons already in the theme).

### 3.3 Template include `inc_dt_table.tpl`

Small on purpose (the Ext one has 260 lines of grid code; here the logic lives in the `.js` file):

1. `{include file="DataTables.inc.tpl"}` (vendored CSS/JS, no selector -> no auto init).
2. `<script src="gui/javascript/tl_datatable.js">`.
3. `lang_get` labels -> `TLDataTable.setLabels({...})`.
4. `TLDataTable.bootAll()` on `DOMContentLoaded`.

Usage in a page template (same loop as today):

```smarty
{foreach from=$gui->tableSet key=idx item=matrix name="initializer"}
  {if $smarty.foreach.initializer.first}
    {$matrix->renderCommonGlobals()}
    {if $matrix instanceof tlDataTable}{include file="inc_dt_table.tpl"}{/if}
  {/if}
  {$matrix->renderHeadSection()}
{/foreach}
```

---

## 4. Feature parity (what must NOT be lost)

Checked against the screenshot and `inc_ext_table.tpl`.

| # | Ext feature (today) | DataTables replacement | Status in plan |
|---|---|---|---|
| 1 | Grouping by log level, header `Log level: X (N Items)` | RowGroup `startRender` | must |
| 2 | Expand / Collapse Groups button | `TLDataTable.expandAll/collapseAll` | must |
| 3 | Default sort: timestamp DESC | `order: [[tsCol,'desc']]`, sort by orthogonal `sort` value | must |
| 4 | Sort by click on header | built in | must |
| 5 | **MultiSort** (drag header to toolbar) | Shift+click on headers + toolbar hint | **changes how**, same result |
| 6 | Show all Columns button (in Ext it shows nothing extra for this page, see 2.4) | colvis + "show all" | must (button kept; see Q7) |
| 7 | Reset to Default State | `state.clear()` + defaults | must |
| 8 | Refresh | `invalidate().draw()` | must |
| 9 | Reset Filters | clear header inputs | must |
| 10 | Column filter (string) on every column | header input per column | must |
| 11 | Remember layout between visits | `stateSave` in localStorage | must (storage changes: cookie -> localStorage) |
| 12 | Long description wraps | CSS | must |
| 13 | `+` icon in the description opens the details popup | delegated click on `button[data-event-id]` -> modal | must |
| 14 | Optional export button (`enableTableExportButton`) | Buttons html5 | must (flag kept) |
| 15 | Empty result -> message `no_events` | unchanged (PHP shows `warning_msg`, no table drawn) | unchanged |
| 16 | Hide the grouped column | `columnDefs.visible=false` for the group column | must |
| 17 | Column resize / drag reorder | not in the screenshot's toolbar; ColReorder is vendored, **optional** | open question Q2 |

New (free with DataTables, off by default to keep parity): global search box, paging. See Q1.

---

## 5. Details popup (Ext.Window -> Bootstrap modal)

- Server side: **no change**. `lib/events/eventinfo.php` + `events/eventinfo.tpl` still return the fragment (log level, timestamp, source, description, session info).
- Client side:
  1. Click on the `+` button (delegated handler on the table body, **no inline `onClick`**).
  2. `TLDialog.wait(strPleaseWait)`.
  3. `fetch('lib/events/eventinfo.php', {method:'POST', body: id=<id>})` (same endpoint, same POST parameter `id`, same session cookie; see section 6.2).
  4. Put the HTML in `#eventDetailsBody` of a Bootstrap modal (`modal-lg`, `modal-dialog-scrollable`), `modal.show()`, hide the wait box.
  5. Title = `title_eventinfo`; Close button = `btn_close`.
- The "Event details" single tab of the screenshot becomes the modal body (the tab panel had only one tab).
- The modal markup goes at the end of `eventviewer.tpl` (replaces the `x-hidden` div). Closing with X, Esc, backdrop or the button works out of the box.

---

## 6. Phases

Each phase can be verified alone. Stop and report after each one.

### Phase 0 - Baseline and checks (no code change)

1. Create the branch (no commit until you say so).
2. Capture **baseline screenshots** of the event viewer with Playwright (`pw-work/`, same style as the p1..p5 scripts): default view, group collapsed, "show all columns", popup open. They are the "before" for the comparison.
3. Confirm the vendored bundle really contains what we need, in the browser console: `$.fn.dataTable.RowGroup`, `$.fn.dataTable.Buttons`, `$.fn.dataTable.ext.buttons.colvis`, `$.fn.dataTable.ext.buttons.csvHtml5`.
4. Check `tlTable` for abstract methods; check `enableTableExportButton` default.
5. Seed test data: many events of every level (there is `pw-work/phase4-seed.php` as a model for seeding), including the awkward ones from section 8.

#### Phase 0 - results (done 2026-12-21)

| Step | Result |
|---|---|
| 1. Branch | `2.0.0-20261221-datatables-eventviewer` created. Untracked files only (no commit). |
| 2. Baseline | `pw-work/p0-baseline-eventviewer.js` (run: `node p0-baseline-eventviewer.js <tag>`). Output for tag `ext-before` and `ext-seeded`: `p0-<tag>-01-default.png`, `-02-collapsed.png`, `-03-all-columns.png`, `-04-popup.png`, and `baseline-eventviewer-<tag>.json` (headers, groups + counts, toolbar, first rows, popup text). Toolbar confirmed: Expand/Collapse Groups, Show all Columns, Reset to Default State, Refresh, Reset Filters, MultiSort. |
| 3. Bundle check | `pw-work/p0-bundle-check.js`, in a real browser: DataTables **1.13.11**, jQuery 3.4.1, **RowGroup, Buttons, colvis, csvHtml5, excelHtml5, ColReorder, FixedHeader, Responsive, JSZip all present; Select absent** (as documented). The plan can rely on them. |
| 4. Class checks | `tlTable` has exactly **3 abstract methods**: `renderCommonGlobals()`, `renderHeadSection()`, `renderBodySection()`. `tlDataTable` must implement all three (already in section 3.1). `enableTableExportButton` is `DISABLED` in `config.inc.php` (line 2119), so the export button stays off by default (Q5 confirmed). |
| 5. Test data | `pw-work/p0-seed-events.php` adds 17 events tagged `DTSEED` (levels INFO, DEBUG, ERROR, WARNING, AUDIT, L18N; `<script>`, quotes, `&`, `<!-- -->`, `-->`, unicode, newlines, a 1200-char text, a user without account). Remove them with `php pw-work/p0-unseed-events.php`. **They are in the dev DB now.** |

What Phase 0 taught us (use these as test inputs in Phase 4):

1. **The 500-row cap is already reached** on this data: 500 rows rendered (AUDIT 43, L18N 59, WARNING 398). The database holds 11,413 warnings (mostly PHP 8.5 notices), so the page is a free **worst-case performance test**. With the seed, 6 groups appear: AUDIT 44, DEBUG 3, ERROR 2, INFO 4, L18N 60, WARNING 387.
2. Level codes (`lib/functions/logger.class.php`): ERROR=1, WARNING=2, INFO=4, DEBUG=8, AUDIT=16, L18N=32. The DB had no INFO/DEBUG rows before seeding; groups are shown **sorted alphabetically**, not by code. `tlDataTable` must keep that order.
3. How **Ext renders the awkward texts** (reference in `baseline-eventviewer-ext-seeded.json`, key `seededRowsRendered`): all 17 rows show the text **literally** (the `<script>` tag is shown as text, no alert fires; `<!-- hidden -->` and `<b>bold</b>` are visible as typed; unicode intact; newlines collapse to a space). The new table must give the same visible result. Note the Ext cell is built from escaped HTML, so the new JS must escape (section 6.4 / risk table).
4. Page-level console errors on the baseline: 2x `Permissions policy violation: unload is not allowed` (browser warning from Ext). They are **pre-existing**; the target is 0 errors in the new page.
5. Popup (Ext) content, for comparison: Log level, Timestamp, Source, Description, then "Session information" with User and Session ID when the event has a transaction.
### Phase 1 - PHP class `tlDataTable`

1. Create `lib/functions/dttable.class.php` (section 3.1).
2. No page uses it yet -> **zero risk** to the running site.
3. Test with a tiny CLI script in `pw-work/` (like `check-views.php`): build a table, print `renderHeadSection()`, verify the JSON is valid (`json_decode`), columns/hidden flags/orthogonal cells correct.

#### Phase 1 - results (done 2026-12-21)

Created `lib/functions/dttable.class.php` (class `tlDataTable extends tlTable`) and its test `pw-work/p1-test-dttable.php`.
Run the test with `php pw-work/p1-test-dttable.php` (exit code 0 = ok). **Result: 48 checks, 0 failed.** `php -l` clean on PHP 8.5.
Nothing includes the new class yet; the event viewer was re-run afterwards (`ext-after-p1`) and behaves exactly as in Phase 0.

**What the class gives a page** (same vocabulary as `tlExtTable`):

| Same as Ext | New / different |
|---|---|
| constructor `(columns, data, tableID)`, `title_key`, `col_id` (verified **identical col_id list** to `tlExtTable`) | `tlDataTable::cell($display, $sort, $filter, $detail, $cssClass)` builds a cell with several faces (replaces the HTML-comment tricks) |
| `addCustomBehaviour`, `setGroupByColumnName`, `setSortByColumnName`, `sortDirection` | `buildConfig()` instead of `getGridSettings()` / `getGridViewConfig()` |
| flags: `showToolbar`, `toolbar*Button`, `showExportButton`, `storeTableState`, `allowMultiSort`, `hideGroupedColumn`, `showGroupItemsCount` | new flags: `columnFilters`, `paging`, `pageLength`, `showGlobalSearch`, `allowColumnReorder` (defaults chosen for Ext parity, Q1/Q2) |
| `renderCommonGlobals()`, `renderHeadSection()`, `renderBodySection()` (the 3 abstract methods of `tlTable`) | body is `<table id="{tableID}" class="table table-sm ... tl-dt">` (Ext used `{tableID}_target`) |

**Decisions taken while writing it** (all small; tell me if you disagree):

1. **Hand-over to the browser = a queue**, not a function call: `renderHeadSection()` prints `(window.TLDataTableQueue = window.TLDataTableQueue || []).push({tableID, columns, data, config})`. `tl_datatable.js` (Phase 2) empties the queue when it starts, so the order "script first" or "data first" does not matter and a missing script never throws in the page.
2. **Safe inside `<script>`**: JSON is written with `JSON_HEX_TAG` (`<` becomes `\u003C`). Tested with `</script>`, `</SCRIPT>`, `<!--`, `<script>` inside the text. Broken UTF-8 is replaced by U+FFFD instead of making the whole table empty (`JSON_INVALID_UTF8_SUBSTITUTE`). A real json error throws an exception (never an empty table).
3. **Hidden columns are sent** with `"visible": false` (Q7 default). `tlExtTable` dropped them.
4. **Loud errors** instead of silent wrong output: unknown group/sort title (Ext used the first column silently), a row with more cells than columns, Ext-only `tlType` columns (`disableUser`, to be ported with `usersView`), and a renderer name that is not a plain JS identifier.
5. Short rows are padded with `''`; rows may have named keys; `$this->data` is never modified (the Ext class changed it by reference).

**Contract for Phase 2** (what `tl_datatable.js` must read from the queue item):

```
columns[]: {idx, id, title, width|null, visible, type|null, render|null, sortType|null,
            orderable, hideable, filter:{type:'string'|'list'|'none', options|null}}
data[][]:  cell = plain value  OR  {display, sort?, filter?, detail?, cssClass?}
config:    {tableID, title, groupBy(col_id|null), hideGroupedColumn, showGroupItemsCount,
            sortBy(col_id|null), sortDirection:'asc'|'desc', multiSort, columnFilters,
            columnReorder, paging, pageLength, globalSearch, stateSave,
            toolbar:{show, expandCollapseGroups, showAllColumns, defaultState, refresh,
                     resetFilters, export}}
```
### Phase 2 - JS class `TLDataTable` + CSS

1. Create `gui/javascript/tl_datatable.js` and `inc_dt_table.tpl`.
2. Add the small CSS block (group row, toolbar, wrap) in the adminlte4 theme CSS only.
3. Test on a **throw-away static HTML** page with fake data first (fast to iterate), then in the real template in Phase 3.

#### Phase 2 - results (done 2026-12-21)

New files (all new, **no tracked file changed**; `git diff` is empty):

| File | What |
|---|---|
| `gui/javascript/tl_datatable.js` | `TLDataTable` (ES5 IIFE, same style as `tl_dialogs.js`) |
| `gui/themes/adminlte4/css/tl-datatable.css` | toolbar, group rows, filter row, text wrap, details button. Uses Bootstrap 5 CSS variables, so it follows the AdminLTE light/dark theme |
| `gui/templates/adminlte4/include/inc_dt_table.tpl` | guarded include: vendored DataTables, the CSS, the JS, localized labels |
| `pw-work/p2-static.php` | login-free test page: the **real PHP class** feeds the **real JS class** with 500 fake events (same level distribution as the dev DB). Options: `?order=data-first`, `?rows=3000`, `?paging=1`, `?export=1`, `?state=0` |
| `pw-work/p2-static-test.js` | browser test: `cd pw-work; node p2-static-test.js` -> **47 checks, 0 failed**. Screenshots `p2-static-*.png` |
| `pw-work/p2-tpl-check.php` | compiles and renders `inc_dt_table.tpl` with the real `TLSmarty`: `php pw-work/p2-tpl-check.php` -> **7 checks, 0 failed** |

What the browser test proves (each line is a check):

- Draws with **no console error and no failed request**; headers Timestamp / User / Description (group column and the hidden Transaction column are not shown).
- Groups `Log level: X (N Items)` in alphabetical order, newest event first inside each group; "+" button on every row.
- **Awkward texts are shown literally** (script tag, quotes, `<b>`, `<!-- -->`, unicode, newlines, 1200 characters, `</SCRIPT>`): no element created from the data, no alert fired.
- Expand/Collapse button, click on a group header, Enter key on a focused group header.
- Column filters (match, no match message, User filter), **Reset Filters**.
- Sorting by click, **Shift+click MultiSort** (`[[3,asc],[2,asc]]`), groups stay together while sorting.
- **Show all Columns** (Transaction appears, group column stays hidden, group header spans 4 columns), column chooser (lists the 4 columns, not the group column).
- Layout **remembered after reload** (filter text, shown column) and **Reset to Default State** really resets, also after another reload.
- The "+" button fires the `tl-dt-detail` event with the event id. Refresh keeps everything.
- Works with the data printed **before** the script (queue), paging option, CSV export downloads `tl_table_static.csv`, `state=0` removes the reset button.
- **Speed**: 500 rows ready in about 160-180 ms, 3000 rows in about 800-930 ms.
- The Ext event viewer still works exactly as before (Phase 0 script re-run).

Decisions and findings (tell me if you disagree):

1. **Group stays together with `orderFixed`**: the group column is always the first sort key (`orderFixed.pre`), the user's click sort comes after it. This is the DataTables way to get the Ext behaviour "sort inside the groups".
2. **Cell text is never written as HTML.** Every cell goes through a render function that escapes; renderers (`columnWrap`, `detailLink`) must use `TLDataTable.esc()`. The sort type is forced to `num`/`string` per column so DataTables does not "guess" HTML and strip `<...>` from texts while sorting.
3. **Column `width` = percent of the table** (the Ext `forceFit` weights 15/15/15 map well). Columns without width share the rest.
4. **Details popup hook**: the "+" button fires a native event, no inline `onClick`. In Phase 3 the page listens: `document.addEventListener('tl-dt-detail', e => showEventDetails(e.detail.id))`.
5. **Bug found by the test and fixed**: `initComplete` ran before the instance had its `dt` property (crash "reading 'column' of null").
6. Colvis/export use the DataTables **Buttons** extension; its BS5 markup has no `dt-button` class (selectors use `buttons-colvis`, `buttons-csv`).
7. State key = table id + page path (DataTables default), plus a signature of columns/grouping: a saved layout from an older column set is ignored instead of breaking the table.

Known limits (not blockers):

- **ColReorder** (`allowColumnReorder`) is wired but **not tested** with the two-row header: it stays off (Q2).
- The filter boxes use DataTables "smart" search (words are ANDed, case-insensitive). The Ext string filter was a simple "contains". Close enough; tell me if you want exact "contains".
- `inc_dt_table.tpl` was rendered stand-alone (`p2-tpl-check.php`) but **not yet inside the real event viewer page**: that is Phase 3.

**To decide at the start of Phase 3 - new language strings.** All Ext toolbar texts already exist in `locale/*/strings.txt`. These do not, and the JS has English defaults for them:

| JS label | Needed text | Proposed key |
|---|---|---|
| `colvis` | "Columns" | `dt_columns` |
| `filter` | "Filter" | `dt_filter` |
| `noMatch` | "No matching records found" | `dt_no_match` |
| `item` / `items` | "Item" / "Items" (Ext hard-coded English) | `dt_item`, `dt_items` |
| `multisortTip` | Shift+click text. The existing `multisort_tooltip` describes **drag and drop to the toolbar**, which no longer exists | `multisort_tooltip_shift` |

Default: add them to `en_GB` and `it_IT` only; other languages fall back to English (I will verify that `lang_get` falls back to `en_GB` for a missing key before relying on it). `show_eventdetails` (the "+" tooltip) already exists.
### Phase 3 - Switch the Event Viewer

`lib/events/eventviewer.php`:
- `require_once('dttable.class.php')`; rename `buildExtTable()` -> `buildDataTable()`.
- Row cells: timestamp as `['display'=>localized, 'sort'=>$event->timestamp]`; description as `['display'=>text, 'filter'=>text, 'id'=>$event->dbID]` (plain text, **no** `htmlentities`, no comments, no inline `onClick`).
- `new tlDataTable($columns, $matrixData, 'tl_table_eventviewer')`; same option calls as today (`setGroupByColumnName`, `setSortByColumnName`, `sortDirection`, toolbar flags).

`gui/templates/adminlte4/events/eventviewer.tpl`:
- Remove `inc_ext_js.tpl` and the `instanceof tlExtTable` branch; add `tlDataTable` + `inc_dt_table.tpl`.
- Replace `showEventDetails` / `showDetailWindow` (Ext) with the `fetch` + modal code of section 5.
- Replace the `x-fieldset` fieldsets of the filter form with AdminLTE/Bootstrap markup (`fieldset` + `legend`, or a `card`) and keep the **same input names** (`logLevel[]`, `testers[]`, `startDate`, `endDate`, `doAction`, `apply`, `clear`).
- Keep `inc_tl_dialogs.tpl` (wait box) and `inc_datepicker.tpl`.
- Do **not** touch the Clear Events logic (`doAction=clear`) or the rights checks.

### Phase 3 - results (2026-12-21)

The real Event Viewer now uses `tlDataTable`. Nothing is committed.

Changed files:
- `lib/events/eventviewer.php`: `require_once('dttable.class.php')`; `buildExtTable()` replaced by `buildDataTable()`. Cells are plain text (no `htmlentities`, no HTML comments, no inline `onClick`). The timestamp cell is `cell(localized text, raw timestamp)`, the description cell is `cell(text, null, text, dbID)` with the `detailLink` renderer. The description is a `tlMetaString` object, so it is cast with `(string)` (without the cast the table showed raw JSON). Filter, Clear Events and rights code untouched.
- `gui/templates/adminlte4/events/eventviewer.tpl`: no `inc_ext_js.tpl`, no Ext. `inc_dt_table.tpl` is included for a `tlDataTable`. The filter form keeps the same input names (`logLevel[]`, `testers[]`, `startDate`, `endDate`, `apply`, `clear`, `doAction`) but uses plain Bootstrap/flex markup instead of `x-fieldset`. `showEventDetails(id)` now uses `fetch` and a native `<dialog>` (title `title_eventinfo`, Close button, Esc and backdrop click close it). It listens to the `tl-dt-detail` event. If the answer is not the event fragment (HTTP error, session timeout) a `TLDialog.alert` with `dt_load_error` is shown.
- `gui/templates/adminlte4/include/inc_dt_table.tpl`: passes all localized labels to `TLDataTable.setLabels` (Columns, Filter, no match, Item/Items, MultiSort tip, show details); CSS version `?v=2`.
- `locale/en_GB/strings.txt`, `locale/it_IT/strings.txt`: new keys `dt_columns`, `dt_filter`, `dt_no_match`, `dt_item`, `dt_items`, `dt_multisort_tip`, `dt_load_error` (+ `show_eventdetails` in it_IT). Other locales fall back to en_GB, as already happens for other keys that are missing there (fi_FI, id_ID, ko_KR, ru_RU lack the Ext toolbar keys too); the fallback writes one L18N event per missing key and page view.

Why a native `<dialog>`: the page loads Bootstrap 3 JS (`bootstrap.inc.tpl`), so `bootstrap.Modal` (BS5) does not exist, and `docs/TLDialog_API.md` forbids loading the BS5 bundle on leaf pages.

Test `pw-work/p3-smoke.js` (real page, logged in): 14 checks, 0 failed, 0 console errors, no request to Ext files, `typeof Ext === 'undefined'`. 500 rows in 6 groups, toolbar buttons present, "+" opens the dialog with Log level / Timestamp / Source / Description / Session information, Close and Esc close it, second open works, Expand/Collapse hides rows, filter AUDIT + Apply shows only the AUDIT group.

Status: Phases 0, 1, 2 and 3 DONE; Phases 4-5 not started.

### Phase 4 - Verification (the last task before reporting)

Automated (Playwright, same scripts style as `pw-work`) + manual:

1. **No Ext on the page**: `typeof Ext === 'undefined'` and no request to `third_party/ext-js/*` in the network log.
2. Parity checklist, row by row from section 4.
3. Filter form: each filter (level, user, dates) + Apply; Clear Events (needs `events_mgt` right) and the table/filters reset after it.
4. Popup: opens for the first, the last and a collapsed-group row; shows the same data as before; closes with X, Esc, button; opens a second time.
5. Edge cases (section 8).
6. Browser console: no errors; no warning from DataTables (`DataTables warning: ...`).
7. Compare with the Phase 0 screenshots (layout, widths, group rows).
8. Regression: open one page that still uses `tlExtTable` (e.g. users view, a results page) and confirm it is unchanged.
9. Edge/Firefox pass (modern browsers only, as in `adminlte4-pinned-versions.md`).

### Phase 4 - results (2026-12-21)

Script `pw-work/p4-verify-eventviewer.js [chromium|firefox|webkit]` (real page, logged in, 30 checks): **0 failed in Chromium, Firefox and WebKit**.

Covered: no Ext object / no Ext requests / no `x-grid3` or `x-fieldset` on the page; 500 rows loaded; the 17 `DTSEED` rows match the Ext baseline (level, user, text), long text (1225 chars) wraps completely, HTML (`<b>`, `<script>`, `<!-- -->`) is shown literally and no `alert()` fires, unicode row has no replacement characters; details popup for the three tricky rows; column filter and Reset Filters; click sort and Shift+click MultiSort (groups stay together); Show all Columns, state after reload, Reset to Default State; user filter, date filter (today and a range with no events), Clear Events button present (not clicked); datepicker opens; `usersView.php` still renders its Ext table; 0 console errors (the known "unload" permissions-policy message of Ext pages is ignored). Re-run of earlier scripts: `p3-smoke.js` 14/14, `p2-static-test.js` 47/47, `p1-test-dttable.php` 48/48.

Problems found and fixed in this phase:
1. **Fatal error when a filter finds no events** (`count(null)` in `eventviewer.php`, PHP 8; also present in the original code): now `is_array($gui->events) && count(...)`. The "no events" message is shown.
2. **Column filter used DataTables word search** ("Login for" matched any row containing both words). Now a plain case-insensitive substring search like the Ext filter (`search(v, false, false)`); `tl_datatable.js?v=2`.

Known differences from Ext (intended): no drag and drop of column headers (MultiSort is Shift+click), no Ext grid menu/column menu (use the "Columns" button), the Transaction column can be shown (it never could in Ext).

Not done: manual check in Edge, and tests with a non-English user locale beyond it_IT strings.

Status: Phases 0-4 DONE; Phase 5 (documentation) not started.

### Phase 5 - Documentation

- `docs/TLDataTable_API.md`: how to build a table in PHP (columns, orthogonal cells, options) and the JS methods, with the event viewer as the worked example. Written for a **beginner test designer / page developer**: what each flag does and what the user sees.
- Add a line to `docs/UI_STYLE_GUIDE.md` and a tick to `docs/UI_PR_CHECKLIST.md`.
- Update `docs/adminlte4-smoke-checklist.md` with the event viewer steps.

### Phase 5 - results (2026-12-21)

- `docs/TLDataTable_API.md` (new, written for beginners: how the pieces talk, cells, columns, renderers, options, what the user can do, saved layout, JS API and events, texts, gotchas, Ext to DataTables steps, test checklist, files).
- `docs/UI_STYLE_GUIDE.md`: new section "DataTables tables (tlDataTable)".
- `docs/UI_PR_CHECKLIST.md`: new section 6 for pages with a data table.
- `docs/adminlte4-smoke-checklist.md`: new section 15 "Event Viewer (DataTables)", 8 items.
- Not changed: `docs/ui-style-guide.html` and the golden PNGs of `tools/ui-styleguide-check.js` (the check was not run; run it with `--update` only if you want the table in the style guide page).

Status: Phases 0-5 DONE. Phase 6 (other `tlExtTable` pages) is out of scope. Nothing committed.
### Phase 6 - Later (not part of this task)

Move the other `tlExtTable` pages one by one (list in section 9). Only after the last page moved: remove `ext_extensions.js` table parts. That is a separate decision.

---

## 7. Files touched

| File | Action |
|---|---|
| `lib/functions/dttable.class.php` | new |
| `gui/javascript/tl_datatable.js` | new |
| `gui/templates/adminlte4/include/inc_dt_table.tpl` | new |
| `lib/events/eventviewer.php` | edit (build function, require) |
| `gui/templates/adminlte4/events/eventviewer.tpl` | edit (includes, popup, filter form markup) |
| `gui/themes/adminlte4/css/tl-datatable.css` | new (separate file, `tl-ui.css` stays untouched) |
| `docs/TLDataTable_API.md`, `docs/UI_STYLE_GUIDE.md`, `docs/UI_PR_CHECKLIST.md`, `docs/adminlte4-smoke-checklist.md` | new / edit |
| `lib/events/eventinfo.php`, `events/eventinfo.tpl`, `exttable.class.php`, `inc_ext_table.tpl`, dashio tree | **not touched** |

---

## 8. Risks and edge cases

| Risk | Why | Mitigation |
|---|---|---|
| Description contains HTML / quotes / `<!--` | Current code relies on `htmlentities` + comments | Send plain text; render with DataTables `render.text()` / `textContent`; test with `<script>`, `&`, quotes, very long text |
| Sort by time breaks | Ext used a comment trick | Orthogonal `sort` value = raw timestamp; test sorting by every column |
| Collapsed groups + paging | A page can show only collapsed rows | Paging **off** by default (parity with Ext, which shows all <=500 rows) |
| 500 rows x grouping speed | Client side rendering | 500 rows is small for DataTables; measure in Phase 4 |
| L18N flood (59+ rows of the same level) | Seen in the screenshot | Included in the test data |
| State saved by an old layout | `stateSave` key reused after the column set changes | Key includes `tableID`; add a column-count check to discard stale state |
| `Select` extension | Not vendored; DT2-only version throws on 1.13 | Not used |
| Filter-form look after removing Ext CSS | `x-fieldset` is styled by Ext CSS | Replaced in Phase 3 and screenshot-compared |
| jQuery 3.4.1 | Old but pinned | DataTables 1.13 supports it |
| Locale / `timestamp_format` | Display string is built in PHP | Unchanged; only the sort value is added |
| Session timeout during the details request | `fetch` gets the login page | Check `response.ok` and content type; show `TLDialog.alert` with the localized error instead of a blank modal |

Rollback: the work is additive (new files + two edited page files). `git revert` of the branch brings back the Ext table; `tlExtTable` is untouched.

---

## 9. Pages that still use `tlExtTable` (for the later phase)

`requirements/reqMonitorOverview, reqOverview, reqSearchResults, reqSpecSearchResults`, `results/freeTestCases, metricsDashboard, neverRunByPP, resultsBugs, resultsByStatus, resultsByTesterPerBuild, resultsReqs, resultsTC, tcCreatedPerUser, tcCreatedPerUserOnTestProject, tcNotRunAnyPlatform, testCasesWithCF, testCasesWithoutTester, testPlanWithCF`, `search/searchResults`, `testcases/tcAssignedToUser, tcSearchResults`, `usermanagement/usersView`.

The results pages need the **status / priority / importance** renderers and list filters (`statusRenderer`, `statusCompare`, `buildStatusFilterOptions` in the Ext class); `usersView` needs the `disableUser` action column. These are the features `tlDataTable` will have to grow, **one page at a time**.

---

## 10. Open questions (I proceed with the default if you do not answer)

| # | Question | Default |
|---|---|---|
| Q1 | Paging or one long list (Ext showed all rows)? Global search box? | No paging, no global search (parity) |
| Q2 | Keep column drag-reorder / resize (ColReorder vendored)? | Off (not visible in the current toolbar) |
| Q3 | MultiSort: accept Shift+click instead of dragging headers to the toolbar? | Yes, with a hint in the toolbar |
| Q4 | Feature flag to switch back to the Ext table without a revert? | No, plain `git revert` |
| Q5 | Export (CSV/Excel) button: only when `enableTableExportButton` is on, as today? | Yes |
| Q6 | Keep the state in localStorage (per browser) instead of the Ext cookie? | Yes |
| Q7 | Ship the Transaction column (hidden, switchable with Show all Columns)? It is what the original code intended, but never worked in Ext. | Yes, hidden by default |
