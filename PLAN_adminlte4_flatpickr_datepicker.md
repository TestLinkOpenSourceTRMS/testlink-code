# Plan: Replace ExtJS Date Picker with the AdminLTE 4 Standard Picker (Flatpickr)

**Status:** Draft (ready for execution)
**Date:** 2026-12-20
**Branch:** `2.0.0-20261220-flatpickr-datepicker` (created from the AdminLTE 4 worktree; open one PR per phase)
**Related:** `MIGRATION_dashio_to_adminlte4.md` (all its rules still apply, especially D1, D3, D4 and rule 4: the Dashio tree stays read-only)

---

## 1. Goal

Replace the current date pickers in the AdminLTE 4 theme with the standard date picker
of the AdminLTE 4 (Bootstrap 5) template.

AdminLTE 4 ships **no bundled date picker**. Its official "Recommended Integrations"
documentation (https://adminlte.io/themes/v4/docs/integrations.html, "Form widgets →
Date / time picker — Flatpickr") designates **Flatpickr** as the standard date/time
picker, pinned at **v4.6.13** in the docs. Flatpickr is MIT-licensed, vanilla JS
(no jQuery required, coexists with our jQuery 3.4.1), ~45 kB gzipped, and works
identically inside our iframe leaf pages.

So "the AdminLTE 4 standard date picker" = **Flatpickr 4.6.13**, vendored locally
(no CDN, per decision D4 of the main migration).

---

## 2. Current State (verified facts)

### 2.1 Current picker engine: ExtJS 2.x DatePicker

- Implementation: `showCal()` / `onSelect()` in `gui/javascript/testlink_library.js`
  (lines ~1242-1344). `showCal(calDivId, inputId, format)` creates
  `new Ext.DatePicker({renderTo, format, idField})` into a hidden absolutely-positioned
  `<div id="...-cal">`; `onSelect` writes the formatted value back into the input and
  destroys the picker.
- Engine loaded per page by `gui/templates/adminlte4/include/inc_ext_js.tpl`
  (`ext-all.js` + `ext-all.css`, `TL_EXTJS_RELATIVE_PATH` → `third_party/ext-js/`).
  A few pages load `ext-all.css` directly (`usermanagement/usersEdit.tpl` line 131,
  `testcases/containerView.tpl` line 69, `plan/tc_exec_unassign_all.tpl` line 15).
- ExtJS is still required on many pages for other widgets (grids, TableGrid export,
  trees, drag/drop). **ExtJS is NOT removed in this project** (decision D3 of the main
  migration keeps it; removal is a separate future effort).

### 2.2 Templates using the ExtJS date picker (adminlte4 tree, 12 files)

| # | Template | Pickers |
|---|---|---|
| 1 | `gui/templates/adminlte4/events/eventviewer.tpl` | startDate, endDate |
| 2 | `gui/templates/adminlte4/plan/buildEdit.tpl` | release_date |
| 3 | `gui/templates/adminlte4/plan/planMilestonesEdit.tpl` | target_date, start_date (repeatable rows) |
| 4 | `gui/templates/adminlte4/requirements/reqSearchForm.tpl` | creation_date_from/to, modification_date_from/to |
| 5 | `gui/templates/adminlte4/results/resultsMoreBuildsGUI.tpl` | selected_start_date, selected_end_date |
| 6 | `gui/templates/adminlte4/results/tcCreatedPerUserOnTestProjectGUI.inc.tpl` | selected_start_date, selected_end_date |
| 7 | `gui/templates/adminlte4/searchForm.tpl` (root) | creation_date_from/to, modification_date_from/to |
| 8 | `gui/templates/adminlte4/search/searchForm.tpl` | creation_date_from/to, modification_date_from/to |
| 9 | `gui/templates/adminlte4/search/searchGUI.inc.tpl` | creation_date_from/to |
| 10 | `gui/templates/adminlte4/testcases/include/tcSearchGUI.inc.tpl` | creation_date_from/to |
| 11 | `gui/templates/adminlte4/testcases/tcSearchForm.tpl` | creation_date_from/to, modification_date_from/to |
| 12 | `gui/templates/adminlte4/usermanagement/usersEdit.tpl` | expiration_date |

No usages in `plugins/` or `custom/` (verified). The `dashio/` tree has identical
mirrors, which stay untouched.

### 2.3 Repeated markup pattern (one per date field)

```smarty
<input type="text" name="creation_date_from" id="creation_date_from"
       value="{$gui->creation_date_from}"
       onclick="showCal('creation_date_from-cal','creation_date_from','{$gsmarty_datepicker_format}');"
       readonly />
<img title="{$labels.show_calender}" src="{$smarty.const.TL_THEME_IMG_DIR}/calendar.gif"
     onclick="showCal('creation_date_from-cal','creation_date_from','{$gsmarty_datepicker_format}');" >
<img title="{$labels.clear_date}" src="{$smarty.const.TL_THEME_IMG_DIR}/trash.png"
     onclick="javascript:var x = document.getElementById('creation_date_from'); x.value = '';" >
<div id="creation_date_from-cal" style="position:absolute;width:240px;left:300px;z-index:1;"></div>
```

Variations: some inputs are not `readonly`, the icon order/attributes differ, and the
picker `<div>` may be omitted when the input's `onclick` is the only trigger.

### 2.4 Date format contract

- `lib/functions/tlsmarty.inc.php` (line 344) assigns
  `gsmarty_datepicker_format` = `str_replace('%','',$tlCfg->locales_date_format[$locale])`.
- `cfg/const.inc.php` (line 299) defines `locales_date_format` (strftime tokens):
  e.g. `en_US => %m/%d/%Y`, `de_DE => %d.%m.%Y`, `ja_JP => %Y/%m/%d`, `zh_CN => %Y-%m-%d`.
- Result: `gsmarty_datepicker_format` ∈ { `d.m.Y`, `d/m/Y`, `m/d/Y`, `Y/m/d`, `d-m-Y`, `Y-m-d` }.
- **Key fact:** strftime `Y`/`m`/`d` map 1:1 to Flatpickr `dateFormat` tokens `Y`, `m`,
  `d` (case-sensitive). No token conversion is needed; pass
  `{$gsmarty_datepicker_format}` directly as flatpickr `dateFormat`.
- The value stored in the input is parsed server-side with the **same** locale format
  (`lib/functions/date_api.php`, `cfield_mgr.class.php`, …). The input value format
  therefore **must not change** — only the widget. Flatpickr writes back with the same
  `dateFormat`, so the server contract is preserved.

### 2.5 Asset wiring that already exists (adminlte4 tree)

- `inc_head.tpl` loads: `{$adminlteHomeURL}css/adminlte.min.css`, FontAwesome 6,
  theme `testlink.css`, optional `tl-ui.css` (global flag `$tlCfg->gui->tl_ui_enabled`),
  `gui/javascript/testlink_library.js`, jQuery 3.4.1 (`TL_JQUERY`), Chosen.
- `adminlteHome` / `adminlteHomeURL` Smarty variables are set in
  `lib/functions/tlsmarty.inc.php` (line ~148) → `third_party/adminlte/4.10.4/dist/`.
- `include/inc_ext_js.tpl` demonstrates the per-include guard pattern
  (`guard_header_smarty('inc_ext_js.tpl')`) so repeated includes render once.

---

## 3. Target State

- **Flatpickr 4.6.13** vendored at `third_party/flatpickr/4.6.13/dist/` (min CSS + min
  JS + needed `l10n/` files) with `VENDOR.txt` (version, source URL, SHA256), committed.
  No CDN (D4), matching the pinned-vendor practice of the main migration.
- New Smarty variables (additive): `flatpickrHome` / `flatpickrHomeURL` in
  `tlsmarty.inc.php`.
- New shared include `gui/templates/adminlte4/include/inc_datepicker.tpl`:
  - loads flatpickr CSS/JS **once per page** (own `guard_header_smarty('inc_datepicker.tpl')` guard),
  - loads the locale module for `$smarty.session.locale` (fallback `en`),
  - auto-initializes every `input.tl-datepicker` on the page with
    `dateFormat = {$gsmarty_datepicker_format}` (passed inline by the include, as the
    include is rendered server-side with the same Smarty scope),
  - exposes `window.tlClearDatepicker(inputEl)` for the "clear date" trash icon.
- The 12 templates use the new compact markup (no `showCal`, no `*-cal` divs, no
  `calendar.gif`):

```smarty
<input type="text" class="form-control tl-datepicker" name="creation_date_from"
       id="creation_date_from" value="{$gui->creation_date_from}" readonly />
<img title="{$labels.clear_date}" src="{$smarty.const.TL_THEME_IMG_DIR}/trash.png"
     onclick="tlClearDatepicker(document.getElementById('creation_date_from'));" />
```

- `showCal()` / `onSelect()` in `gui/javascript/testlink_library.js` are **kept
  untouched**: that file is shared by both theme trees, and the read-only Dashio tree
  still calls them. They become dead code in the adminlte4 theme only.
- Server behavior, form field names, id attributes, and the value format are
  unchanged → zero API/DB impact, and `templateConfiguration()` / `$g_tpl`
  per-page overrides keep working (they are relative to the theme root).

---

## 4. Key Decisions

| # | Decision | Rationale |
|---|---|---|
| PD1 | **Flatpickr 4.6.13** is the replacement. | It is the picker the AdminLTE 4 template officially recommends (v4 docs, "Recommended Integrations"); AdminLTE 4 bundles none. Lightweight, vanilla JS, MIT, active. |
| PD2 | **Vendor locally under `third_party/flatpickr/4.6.13/`** (dist min css/js + the `l10n` locales we support). | Main-migration rule D4: offline intranet installs, reproducible builds, no CDN drift. Same `VENDOR.txt` convention as AdminLTE itself. |
| PD3 | **One shared include `inc_datepicker.tpl` with a page guard** instead of repeating `<link>`/`<script>` in the 12 templates. | Mirrors `inc_ext_js.tpl`; keeps the asset list in one place; safe against double-include via `guard_header_smarty`. |
| PD4 | **Keep the exact locale date-format string** (`{$gsmarty_datepicker_format}`) as flatpickr `dateFormat`. | Tokens map 1:1 (`Y`,`m`,`d`); the stored input format must stay identical for the server-side parsers. No `altFormat`/`altInput`. |
| PD5 | **Keep `showCal()`/`onSelect()` in `testlink_library.js`.** | The file is shared with the read-only Dashio tree; removing them would break the old theme. No shared-JS edit in this project at all. |
| PD6 | **Keep `inc_ext_js.tpl` / ExtJS as-is on these pages.** | Most of the 12 pages still need ExtJS for grids/TableGrid; removing ExtJS is a separate project. Removing the picker does not change what ExtJS loads. (Optional Phase 4 may drop ExtJS only where it was loaded for the picker alone — flagged, not committed.) |
| PD7 | **No config kill-switch for the picker itself.** | Rollback is a git revert of the phase PR (or the whole `$tlCfg->theme` switch back to Dashio). A picker-level flag would double the template conditionals for no benefit; the theme flag already covers it. |
| PD8 | **Flatpickr locale modules per TestLink locale**, mapping `$smarty.session.locale` → flatpickr `l10n` file (cs, de, en, es, fi, fr, id, it, ja, ko, nl, pl, pt, ru, zh; `en_US`/`en_GB` → `en`; `pt_PT` → `pt`; `zh_CN` → `zh`). Month/day names and first-day-of-week then follow the user locale, as the ExtJS picker did via `ext-lang-*.js`. | Parity with current UX; zero template cost. |
| PD9 | **CSS polish in `gui/themes/adminlte4/`** (small flatpickr override block: z-index above modals/frames, `data-bs-theme`/`tl-ui` dark mode, input-group corner radius), never inside the vendored tree. | Keeps vendor files pristine (like AdminLTE's own Select2-compat approach). |

---

## 5. Phases

Rules (inherited from the main migration): one PR per phase; `php -l` clean; smoke
matrix + screenshots into `docs/adminlte4-baseline/`; tag
`flatpickr-phase-N` after each; never touch `gui/templates/dashio/`; no DB/API changes.

### Phase DP-1 — Vendor Flatpickr + wiring (additive only, no user-visible change)

- 1.1 Download the official Flatpickr **4.6.13** release (jsDelivr/npm tarball) into
      `third_party/flatpickr/4.6.13/dist/`:
      - `flatpickr.min.css`
      - `flatpickr.min.js`
      - `l10n/`: `cs.js de.js en.js es.js fi.js fr.js id.js it.js ja.js ko.js nl.js
        pl.js pt.js ru.js zh.js`
      Add `VENDOR.txt` (name, version, source URL, date, SHA256 of each file).
- 1.2 `lib/functions/tlsmarty.inc.php` (additive, next to the `adminlteHome*` block):
      - `$this->adminlteHome`-style: assign `flatpickrHome` / `flatpickrHomeURL`
        pointing at `third_party/flatpickr/4.6.13/dist/` (URL = `$basehref` + path).
- 1.3 Create `gui/templates/adminlte4/include/inc_datepicker.tpl`:
      - `{if guard_header_smarty('inc_datepicker.tpl')}` wrapper (same key-uniqueness
        comment as in `inc_ext_js.tpl`).
      - `<link rel="stylesheet" href="{$flatpickrHomeURL}flatpickr.min.css">`
      - `<script src="{$flatpickrHomeURL}flatpickr.min.js"></script>`
      - Locale mapping from `$smarty.session.locale` (if/elseif chain like
        `inc_ext_js.tpl`), `<script src="{$flatpickrHomeURL}l10n/{ldelim}$fp_locale{rdelim}.js">`
        with `en` fallback.
      - Inline init script:
        ```javascript
        // init after DOM ready (leaf pages are classic, non-module)
        function tlInitDatepickers(root) {
          (root || document).querySelectorAll('input.tl-datepicker:not([data-fp-init])').forEach(function (el) {
            el.setAttribute('data-fp-init', '1');
            flatpickr(el, {
              dateFormat: "{$gsmarty_datepicker_format}",   // e.g. "d.m.Y" - identical to ExtJS format
              allowInput: false,
              locale: window.__tlFlatpickrLocale || undefined,
              onClose: function (selectedDates, dateStr) { /* value already written by flatpickr */ }
            });
          });
        }
        window.tlClearDatepicker = function (el) {
          if (el && el._flatpickr) { el._flatpickr.clear(); }
          else if (el) { el.value = ''; }
        };
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', function () { tlInitDatepickers(); });
        } else { tlInitDatepickers(); }
        ```
        (`window.__tlFlatpickrLocale` is set by the locale file include — flatpickr
        locale files register into `flatpickr.l10ns`; the include selects it by name.)
- 1.4 `php -l` on the touched PHP; render one page with `theme='adminlte4'`:
      no picker on any page yet (no `tl-datepicker` class anywhere), zero console
      errors, Dashio theme pixel-identical.
- **Exit:** assets + variables + include committed; tag `flatpickr-phase-1`.

### Phase DP-2 — Swap markup in the 12 templates (the visible change)

For each of the 12 files in section 2.2, per date field:

1. Replace the 4-line ExtJS block (input `onclick=showCal` + `calendar.gif` icon +
   trash icon + `*-cal` `<div>`) with the 2-line Flatpickr block of section 3
   (input `class="... tl-datepicker"` + trash icon calling `tlClearDatepicker(...)`).
   - Preserve each template's existing id/name/`readonly` state exactly.
   - Keep the icon `title="{$labels.show_calender}"` accessible: the input itself now
     opens the picker; optionally add `title="{$labels.show_calender}"` to the input
     and drop the `calendar.gif` image.
   - `planMilestonesEdit.tpl` repeatable rows: verify the init still picks up rows
     added after load (none are added dynamically in this template — the rows are
     server-rendered; confirm during implementation, and if any row is inserted by JS,
     call `tlInitDatepickers(container)` after insertion).
2. Add `{include file="inc_datepicker.tpl"}` at the head of each of the 12 templates
   (next to the existing `inc_head.tpl` / `inc_ext_js.tpl` includes).
3. Do **not** remove `inc_ext_js.tpl` (PD6).
4. Do **not** touch `testlink_library.js`, `cfg/`, `lib/` PHP, or the dashio tree.

Smoke matrix (per phase PR): the 12 pages in the main migration's section 7.1 matrix,
on at least 3 locales (`en_US`, `de_DE`, `zh_CN` to cover `m/d/Y`, `d.m.Y`, `Y-m/d`),
verifying for every picker:

- opens on input click, closes on outside click, keyboard accessible (Esc closes);
- pre-filled value renders and is preselected in the calendar;
- selected date is written into the input in the **exact** locale format and the form
  submits successfully (no server "invalid date" message);
- clear (trash) icon empties the input AND the next open does not re-show a stale
  selection;
- works inside the iframe frame model (positioning, no clipping, above other page
  elements incl. modals/feedback windows).

**Exit:** all 12 pages green on the matrix; screenshots committed; tag `flatpickr-phase-2`.

### Phase DP-3 — Localization, theming, small fixes (polish)

- 3.1 Verify the flatpickr locale of each of the 18 TestLink locales renders native
      month/day names and the locale's first day of week; fix the mapping table in
      `inc_datepicker.tpl` where needed.
- 3.2 `gui/themes/adminlte4/css/` (append to `testlink.css` or a new
      `tl-flatpickr.css` imported by it):
      - `.flatpickr-calendar { z-index: 2000; }` (above `.modal`'s 1055 and the
        frame chrome; tune to the actual stacking context),
      - dark-mode rules under `html[data-bs-theme="dark"]` / `html.tl-ui` so the
        calendar follows the Consistent UI layer,
      - `.tl-ui input.tl-datepicker` height/padding so the input keeps the standard
        form-control metrics (flatpickr does not restyle the input, only the calendar).
- 3.3 Fix anything the Phase DP-2 matrix surfaced (edge locales, readonly handling,
      value-format mismatches).

**Exit:** screenshots; tag `flatpickr-phase-3`.

### Phase DP-4 — Optional cleanup (separate PR, only if requested)

- 4.1 On the 12 pages, check whether `inc_ext_js.tpl` (or a direct `ext-all.css`
      include, e.g. `usersEdit.tpl`) is still needed for any non-picker widget; if a
      page no longer uses any ExtJS component, drop the include there.
- 4.2 Remove now-unused `show_calender` label fetches from `lang_get` lists in the
      touched templates (keep the locale key itself; the Dashio tree still uses it).
- 4.3 Consider deleting the ExtJS picker code from `testlink_library.js` **only when
      the Dashio tree is removed** (main migration Phase 6+). Not now (PD5).

---

## 6. Risks & Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Flatpickr parses a pre-filled value that doesn't match `dateFormat` (e.g. legacy value in DB in another format) | Picker opens on wrong/empty date | Same failure class existed with ExtJS; `onSelect` previously blanked unparseable values. Keep `allowInput:false`; on parse failure flatpickr leaves the input value untouched (no data loss). Verify in matrix. |
| Server parses input with locale format but user submits an empty string after clear | Same as today (current trash icon already allows empty) | No behavior change; server already handles empty date fields on these forms. |
| Z-index/stacking: calendar hidden behind modal, help popup, or frame chrome | Picker unusable in some views | Phase DP-3.2 explicit z-index; test with `show_help` popup and feedback dialog open. |
| `planMilestonesEdit.tpl` dynamic rows | Rows inserted by JS would miss init | `tlInitDatepickers(container)` is exported for re-init; verify during DP-2 (expected: rows are server-rendered). |
| Locale file missing for a TestLink locale | English calendar instead of localized | Fallback to `en` in the mapping; all 18 mapped locales have flatpickr modules (listed in PD8). |
| Vendored file corruption / wrong version | Picker broken on install | `VENDOR.txt` with SHA256; commit the tree; smoke matrix covers it. |
| Double-include of the asset block (some pages include both `inc_head.tpl` and other heads) | Duplicate scripts, init twice | Page guard (`guard_header_smarty`) + `data-fp-init` attribute prevents double init. |
| `readonly` inputs + `allowInput:false` | User can't type the date | Identical to current UX (ExtJS picker also blocked typing; fields were `readonly` in most templates). Intentional parity. |

---

## 7. Rollback

- **Per phase:** `git revert` of the phase PR. DP-1 is additive and invisible; reverting
  DP-2 restores the ExtJS picker markup verbatim (the old `showCal` path still exists
  and is untouched, PD5).
- **Whole theme:** set `$tlCfg->theme` back to `'dashio'` — the Dashio tree and its
  ExtJS pickers are completely unaffected by this project.

---

## 8. Explicit Non-Goals

- No changes to `gui/templates/dashio/**` (read-only reference).
- No removal/reduction of ExtJS (PD6), no jQuery removal (main migration D3).
- No changes to `lib/` PHP logic, `cfg/const.inc.php` formats, DB, REST API, or
  `templateConfiguration()`.
- No time-pickers: all current fields are date-only; if a time variant is needed later,
  flatpickr supports `enableTime` as a follow-up.
- No CDN usage anywhere (D4).

---

## 9. Open Questions (to confirm during DP-1, do not block the plan)

1. ~~Confirm the current branch policy...~~ **RESOLVED (2026-12-20): dedicated
   branch `2.0.0-20261220-flatpickr-datepicker` created; all phases run there.**
2. ~~Whether the root-level `gui/templates/adminlte4/searchForm.tpl` and
   `gui/templates/adminlte4/search/searchForm.tpl` are both live...~~ **RESOLVED
   (2026-12-20): both are live — maintain both. Phase DP-2 swaps every date field in
   both files; neither file is removed or deduplicated in this project.**
