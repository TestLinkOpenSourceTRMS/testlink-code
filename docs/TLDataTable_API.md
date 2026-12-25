# TLDataTable: DataTables tables for the adminlte4 template

Knowledge is power: this page explains **what happens**, not only what to type. Read section 1 first; it is short.

`tlDataTable` (PHP) + `TLDataTable` (JS) replace the Ext JS grid (`tlExtTable` + `inc_ext_table.tpl` + `ext_extensions.js`) with **jQuery DataTables 1.13 (Bootstrap 5 styling)**. It keeps the same layers, the same toolbar and almost the same PHP code, so moving a page is mostly a rename.

Scope: only `gui/templates/adminlte4`. The `dashio` template still uses Ext. As of 2026-12-25 (Phase 5 of `PLAN_adminlte4_datatables_all_pages.md`) every in-scope `adminlte4` page is on this class (21 pages); the Event Viewer (`lib/events/eventviewer.php`) was the first user and remains the reference example.

## 1. How it works (the picture in your head)

```
PHP page                      Smarty template                    Browser
--------                      ---------------                    -------
new tlDataTable(cols,rows,id) renderCommonGlobals()              tl_datatable.js
  rows = plain text cells     include inc_dt_table.tpl  -----------> loads DataTables, CSS, labels
                              renderHeadSection() --- prints JSON --> TLDataTableQueue.push({...})
                              renderBodySection() --- prints <table id=...> --> TLDataTable builds the grid
```

1. PHP does **not** write HTML for the rows. It prints the data as JSON inside a `<script>`.
2. `tl_datatable.js` reads that JSON and draws the table. It does not matter if the data or the script comes first (a small queue handles both orders).
3. Cell text is **plain text**. The JS escapes it before it goes into the page, so `<b>`, `<script>` or `&amp;` in an event description are shown literally and are harmless. **Never put HTML in a cell.**

Same layers as Ext, side by side:

| Layer | Ext (old) | DataTables (new) |
|---|---|---|
| PHP class | `tlExtTable` in `exttable.class.php` | `tlDataTable` in `dttable.class.php` |
| Common parent | `tlTable` (3 methods to implement: `renderCommonGlobals`, `renderHeadSection`, `renderBodySection`) | the same `tlTable` |
| Smarty include | `inc_ext_table.tpl` | `inc_dt_table.tpl` |
| JS | `ext_extensions.js` | `gui/javascript/tl_datatable.js` (`TLDataTable`) |
| CSS | `ext-all.css` | `gui/themes/adminlte4/css/tl-datatable.css` |

## 2. Quick start

### 2.1 In the PHP page

```php
require_once('dttable.class.php');          // instead of exttable.class.php

$columns = array();
$columns[] = array('title_key' => 'th_timestamp', 'width' => 15);
$columns[] = array('title_key' => 'th_loglevel',  'width' => 15);
$columns[] = array('title_key' => 'th_user',      'width' => 15);
$columns[] = array('title_key' => 'th_event_description', 'type' => 'text');
$columns[] = array('title_key' => 'th_transaction', 'hidden' => 'true');   // hidden by default

$rows = array();
foreach ($events as $e) {
  $rows[] = array(
    // cell(display, sort, filter, detail)  see 3
    tlDataTable::cell(localized_date($e->timestamp), $e->timestamp),
    (string)$e->getLogLevel(),
    $userName,
    tlDataTable::cell($text, null, $text, $e->dbID),    // "+" button for this row
    $e->transactionID
  );
}

$table = new tlDataTable($columns, $rows, 'tl_table_eventviewer');   // the id must be unique on the page
$table->addCustomBehaviour('text', array('render' => 'detailLink'));
$table->setGroupByColumnName(lang_get('th_loglevel'));
$table->setSortByColumnName(lang_get('th_timestamp'));
$table->sortDirection = 'DESC';
$gui->tableSet[] = $table;
```

`$text` must be a **string**. Some objects (the event description is a `tlMetaString`) turn into text only with `(string)`; without the cast you would see their JSON.

### 2.2 In the Smarty template

```smarty
{foreach from=$gui->tableSet key=idx item=matrix name="initializer"}
  {if $smarty.foreach.initializer.first}
    {$matrix->renderCommonGlobals()}
    {if $matrix instanceof tlDataTable}{include file="inc_dt_table.tpl"}{/if}
  {/if}
  {$matrix->renderHeadSection()}
{/foreach}
...
{* in the body, where the table must appear: *}
{foreach from=$gui->tableSet item=matrix}{$matrix->renderBodySection()}{/foreach}
```

Do **not** include `inc_ext_js.tpl` for a page that only has DataTables: that is what removes Ext from the page. `inc_head.tpl` already loads jQuery.

## 3. Cells: display, sort, filter, detail

A cell is either a plain value (`'admin'`) or built with `tlDataTable::cell()`:

```php
tlDataTable::cell($display, $sort = null, $filter = null, $detail = null, $cssClass = null)
```

| Part | Used for | Default |
|---|---|---|
| `display` | the text the user sees | (required) |
| `sort` | the value used when sorting. Use the raw timestamp or number here | `display` |
| `filter` | the text the column filter box searches | `display` |
| `detail` | an id handed to the "+" button (`detailLink` renderer) | none |
| `cssClass` | extra CSS class on the cell | none |

This replaces the Ext trick of hiding a sort key in an HTML comment (`<!--123-->...`). **Do not use HTML comments any more.** Example: show `21/12/2026 14:51:20` but sort by the unix time behind it:

```php
tlDataTable::cell('21/12/2026 14:51:20', 1797864680)
```

## 4. Columns

Each column is an array. Keys:

| Key | Meaning |
|---|---|
| `title_key` | language key of the header (translated with `lang_get`). `title` gives an already translated text |
| `width` | relative width (percent-like), as in Ext |
| `type` | `'text'` (default for text) or a custom type you register (see 5) |
| `hidden` | `'true'` = not visible at start. With Ext a hidden column never reached the grid; with DataTables it is there and can be shown with "Show all Columns" or the "Columns" button |
| `hideable` | `false` = cannot be hidden by the user |
| `filter` | omitted = text filter box; `'list'` = drop-down (give the choices in `'filterOptions' => array(...)`, exact match); `'none'` or `false` = no filter box for this column |

A column type that does not exist (for example an Ext-only one such as `tlType`) **throws an error on purpose**. A loud error is better than a silently wrong table.

## 5. Custom behaviour (renderers and sorting)

```php
$table->addCustomBehaviour('text', array('render' => 'detailLink'));
```

Built-in renderers (in `tl_datatable.js`):

| Name | What it shows |
|---|---|
| `columnWrap` | the text, wrapped over several lines (long text is never cut) |
| `detailLink` | a "+" button (needs `detail` in the cell) followed by the wrapped text |

Your own renderer, in JS:

```js
TLDataTable.renderers.myBadge = function (data, type, row, meta) {
  // data = the cell object {display, sort, filter, detail}; `type` is 'display', 'sort', 'filter' ...
  if (type !== 'display') { return data.sort != null ? data.sort : data.display; }
  return '<span class="badge text-bg-secondary">' + TLDataTable.esc(data.display) + '</span>';
};
```

**Rule: always pass text through `TLDataTable.esc()`** before concatenating it into HTML.

## 6. Table options (PHP properties)

| Property | Default | Meaning |
|---|---|---|
| `groupByColumn` / `setGroupByColumnName($title)` | none | group rows by that column (header "Title: value (N Items)", click to collapse) |
| `hideGroupedColumn` | `true` | do not repeat the grouped column in every row |
| `showGroupItemsCount` | `true` | the "(N Items)" in the group header |
| `sortByColumn` / `setSortByColumnName($title)`, `sortDirection` | none, `'DESC'` | initial sort (inside each group) |
| `allowMultiSort` | `true` | Shift+click on a header adds a sort column (see 7) |
| `showToolbar` | `true` | the button bar above the table |
| `toolbarExpandCollapseGroupsButton`, `toolbarShowAllColumnsButton`, `toolbarDefaultStateButton`, `toolbarRefreshButton`, `toolbarResetFiltersButton` | `true` | the individual buttons |
| `showExportButton` | from `config_get('enableTableExportButton')` (off) | CSV / Excel buttons |
| `columnFilters` | `true` | one filter box per column |
| `paging`, `pageLength` | `false`, `50` | page the rows (off: all rows, like Ext) |
| `showGlobalSearch` | `false` | one search box for the whole table |
| `allowColumnReorder` | `false` | drag columns (off in v1) |
| `storeTableState` | `true` | remember the layout (see 8) |

`setGroupByColumnName()` and `setSortByColumnName()` take the **translated title** and throw if no column has it (typos are found at once).

## 7. What the user can do

- **Sort**: click a header. **MultiSort**: hold **Shift** and click more headers. (Ext used drag and drop; there is no drag and drop here.)
- **Filter**: type in the box under a header. It is a plain, case-insensitive "contains" search (not a word search), like the Ext filter. **Reset Filters** clears all boxes.
- **Groups**: click the group header, or **Expand/Collapse Groups**. Groups always stay together, whatever the sort.
- **Columns**: **Show all Columns** or the **Columns** button (choose which are visible).
- **Reset to Default State**: sort, columns, filters and groups back to the page defaults.
- **Refresh**: reloads the page (the data comes from the server).

## 8. Remembered layout

Sort, hidden columns and filters are stored in the browser (`localStorage`, key built from the table id) and restored on the next visit. A *signature* of columns and grouping is saved too: if a developer changes the columns, the old saved state is ignored instead of breaking the table. To test with a clean state use **Reset to Default State** or clear the site data.

## 9. JavaScript API

```js
TLDataTable.setLabels({...});     // translated texts (done in inc_dt_table.tpl)
var t = TLDataTable.get('tl_table_eventviewer');   // the instance
t.dt                               // the DataTables API object
t.expandAll(); t.collapseAll(); t.toggleAllGroups(); t.showAllColumns();
t.resetState(); t.resetFilters(); t.refresh(); t.destroy();
TLDataTable.renderers / .sortTypes / .register / .esc
```

Events (native `CustomEvent`, they bubble, fired on the `<table>`):

| Event | `detail` | When |
|---|---|---|
| `tl-dt-ready` | `{tableID}` | the table is built |
| `tl-dt-detail` | `{tableID, id}` | the "+" button of a row was clicked; `id` is the cell `detail` |

The Event Viewer listens to `tl-dt-detail` and opens the details dialog:

```js
document.addEventListener('tl-dt-detail', function (e) { showEventDetails(e.detail.id); });
```

## 10. Texts and languages

`inc_dt_table.tpl` reads the labels with `lang_get` and passes them to `TLDataTable.setLabels`. Keys used: `expand_collapse_groups`, `show_all_columns`, `show_all_columns_tooltip`, `default_state`, `button_refresh`, `btn_reset_filters`, `multisort`, `dt_columns`, `dt_filter`, `dt_no_match`, `dt_item`, `dt_items`, `dt_multisort_tip`, `show_eventdetails`.

New keys (`dt_*`) exist in `en_GB` and `it_IT`. In other languages `lang_get` falls back to `en_GB` **and writes an L18N event** for each missing key (they show up in the Event Viewer itself). Add the key to a locale to silence it.

## 11. Gotchas

- **Bootstrap 3 on leaf pages**: `bootstrap.inc.tpl` loads Bootstrap 3 JS, so `bootstrap.Modal` (BS5) does not exist there. Do not load the BS5 bundle (see `docs/TLDialog_API.md`). Use `TLDialog` for messages or a native `<dialog>` (as the Event Viewer does).
- **Smarty and JavaScript**: a `{` followed by a letter starts a Smarty tag. Wrap JS in `{literal}...{/literal}` and pass values in with `{$var|escape:javascript}`, or use `{ldelim}` / `{rdelim}`.
- **Line endings**: `.tpl` files in the repo use CRLF. Keep them. Do not save templates with a BOM.
- **PHP 8**: guard arrays before `count()` (a query without rows may return `null`).
- **Table id**: must be unique per page and is used for the saved state.
- **No HTML in cells**, no HTML comments for sorting, no inline `onclick` in cell text: use `cell()` and events.
- **Big tables**: 500 rows build in about 0.2 s, 3000 rows in under 1 s. Above that, turn `paging` on.

## 12. Ext to DataTables, step by step (moving another page)

1. `require_once('dttable.class.php')`; `new tlExtTable` becomes `new tlDataTable`.
2. Remove HTML from cells: no `htmlentities`, no `<a>`, no `<img>`, no `<!--sortkey-->`. Use `tlDataTable::cell(display, sort, filter, detail)`.
3. Replace custom Ext renderers by `detailLink` / `columnWrap` or register your own JS renderer.
4. Template: `inc_ext_table.tpl` becomes `inc_dt_table.tpl`; drop `inc_ext_js.tpl` if nothing else on the page needs Ext.
5. Body: `renderBodySection()` prints the `<table>`; there is no `_target` div.
6. Replace `Ext.Ajax`, `Ext.Window`, `Ext.Msg` in the page by `fetch`, a dialog and `TLDialog`.
7. Replace `x-fieldset` and other `x-*` classes in the same template by Bootstrap/AdminLTE markup.
8. Run the checks of section 13.

## 13. Test checklist for a new page

1. `typeof Ext === 'undefined'` and no request to `third_party/ext-js/*` (if the page has no other Ext widget).
2. Same rows, same groups and same counts as before; the long text wraps; text with `<script>`, `<b>`, `&` and `<!-- -->` is shown literally and nothing runs.
3. Toolbar: Expand/Collapse, Show all Columns, Reset to Default State, Refresh, Reset Filters, Columns.
4. Sort, Shift+click MultiSort (groups stay together), column filter, reload (state kept), Reset to Default State.
5. Row actions (the "+" button) open and close more than once; a failed request shows an error message, not an empty box.
6. Console without errors; test in Chromium, Firefox and WebKit (Playwright).
7. A page that still uses `tlExtTable` still works.

Reusable scripts (in `pw-work/`): `p1-test-dttable.php` (PHP class, 48 checks), `p2-static.php` + `p2-static-test.js` (class + JS without login, 47 checks), `p3-smoke.js` and `p4-verify-eventviewer.js [chromium|firefox|webkit]` (real Event Viewer, 30 checks).

## 14. Files

| File | Role |
|---|---|
| `lib/functions/dttable.class.php` | PHP class `tlDataTable` |
| `gui/javascript/tl_datatable.js` | `TLDataTable` (builds and drives the table) |
| `gui/themes/adminlte4/css/tl-datatable.css` | styles (toolbar, group rows, filters, "+" button) |
| `gui/templates/adminlte4/include/inc_dt_table.tpl` | loads everything and sets the labels |
| `gui/templates/adminlte4/events/eventviewer.tpl`, `lib/events/eventviewer.php` | reference example (first user) |
| `third_party/datatables/1.13.11/` | vendored DataTables, RowGroup, Buttons, JSZip (no Select extension: do not use it) |
| `docs/PLAN_adminlte4_datatables_eventviewer.md` | plan, decisions and test results of each phase |

Rollback: `git revert` of a page's migration commit puts that page's Ext table back (the Ext classes were audited in Phase 5 and stay in the tree until dashio is retired).
