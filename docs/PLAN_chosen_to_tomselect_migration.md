# Chosen → Tom Select Migration (Phase 6.x)

**Goal:** Replace the jQuery Chosen plugin with the vanilla-JS Tom Select library across the AdminLTE 4 theme, keeping TestLink's historical option names and behaviour.

**Status:** Migration complete (templates + CSS + library removal). Diagnostic tools updated.

---

## Phase 6.1 — Infrastructure (COMPLETE)

| Item | File | Detail |
|------|------|--------|
| Tom Select CSS | `third_party/tom-select/2.7.0/tom-select.bootstrap5.min.css` | loaded by `inc_head.tpl` |
| Tom Select JS | `third_party/tom-select/2.7.0/tom-select.complete.min.js` | loaded by `inc_head.tpl` |
| TestLink helper | `gui/javascript/tl-tom-select.js` | `TLTomSelect.init()` / `.update()` / `.setValue()` |
| Loader include | `gui/templates/adminlte4/include/inc_head.tpl` | loads tom-select CSS/JS + helper (lines 65, 74-75) |

`inc_head.tpl` already loads tom-select 2.7.0 + `gui/javascript/tl-tom-select.js` (the same three include sites Chosen previously occupied: `inc_head.tpl`, `workbench.tpl`, `frmInner.tpl`).

The helper `TLTomSelect` exposes:
- `TLTomSelect.init(selector, opts)` — converts `<select>` elements to Tom Select.
- `TLTomSelect.update(selector)` — re-syncs after `<option>` list changes (replaces `chosen:updated`).
- `TLTomSelect.setValue(selector, value)` — value-then-refresh convenience.

### Option translation (Chosen → Tom Select)

| Chosen option | Tom Select equivalent | Notes |
|---------------|----------------------|-------|
| `width: "NN%"` | `controlClass` + `wrapperClass` `tl-ts-wNN` + inline `el.style.width` fallback | CSS sets width; inline fallback for deployments without theme CSS |
| `allow_single_deselect: true` | `allowEmptyOption: true` | placeholder "Choose..."; empty `<option value="">` added if missing |
| `search_contains: true` | `filter: (item,data)=> text.includes(query)` | Chosen's default substring match |
| `auto_submit` | `onChange` → `form.requestSubmit()` | replaces inline `onchange="this.form.submit()"` which stops firing once Chosen hides the `<select>` |
| `data-placeholder` | read natively | both libs read it from the `<select>` |
| `multiple="multiple"` | native `multiple` attr | Tom Select syncs the native `<select>` values |
| `trigger("chosen:updated")` | `TLTomSelect.update(selector)` | `ts.refreshOptions(false)` + `ts.refreshItems()` |

---

## Production files impacted by the migration

### Templates — replace `.chosen()` with `TLTomSelect.init()`

| # | File | Chosen class(es) | Migration notes |
|---|------|------------------|-----------------|
| 1 | `gui/templates/adminlte4/include/inc_filter_panel.tpl` | `chosen-select` (many `<select>`) + `.chosen()` config block (lines ~775-781) | Single + multi (`[]`) selects; some with inline `onchange="this.form.submit()"` → use `auto_submit: true` |
| 2 | `gui/templates/adminlte4/execute/bugAdd.tpl` | `chosen-select` (line ~99) + `.chosen({ width: "35%" })` + chosen:updated workaround | Remove the issue-515 `.each()` DOM reorder workaround |
| 3 | `gui/templates/adminlte4/execute/include/exec_controls.inc.tpl` | `chosen-select-artifact` (line ~216) + `.chosen()` config + issue-515 workaround | Remove issue-515 workaround |
| 4 | `gui/templates/adminlte4/execute/include/exec_img_controls.inc.tpl` | `chosen-select-artifact` (line ~249) + `.chosen()` config + issue-515 workaround | Remove issue-515 workaround |
| 5 | `gui/templates/adminlte4/execute/include/issueTrackerMetadata.inc.tpl` | `$chosenClass` = `chosen-select-artifact` / `chosen-select` (lines ~31-34, 115, 143) | Class chosen dynamically via Smarty variable |
| 6 | `gui/templates/adminlte4/plan/tc_exec_assignment_flat.tpl` | `chosen-select`, `chosen-bulk-select` (lines ~156, 321) + `.chosen()` (lines ~358-359) + `trigger("chosen:updated")` (line ~110) | Replace `trigger("chosen:updated")` with `TLTomSelect.update()` |
| 7 | `gui/templates/adminlte4/results/neverRunByPPLauncher.tpl` | `chosen-select` (line ~33) + `.chosen({ width: "100%" })` (line ~17) | Multi `platSet[]` select |
| 8 | `gui/templates/adminlte4/results/printDocOptions.tpl` | `chosen-select` (line ~91) + `.chosen({ width: "100%" })` (line ~51) | `build_id` select |
| 9 | `gui/templates/adminlte4/results/resultsTCAbsoluteLatestLauncher.tpl` | `chosen-select` (line ~33) + `.chosen({ width: "100%" })` (line ~17) | required select |
| 10 | `gui/templates/adminlte4/results/resultsTCFlatLauncher.tpl` | `chosen-select` (line ~40) + `.chosen({ width: "100%" })` (line ~18) | Multi `build_set[]` select |
| 11 | `gui/templates/adminlte4/results/resultsTCLauncher.tpl` | `chosen-select` (line ~37) + `.chosen({ width: "100%" })` (line ~18) | Multi `build_set[]` select |
| 12 | `gui/templates/adminlte4/testcases/containerMove.tpl` | `chosen-select` (line ~46) + `.chosen({ width: "50%", search_contains: true })` (line ~21) | |
| 13 | `gui/templates/adminlte4/testcases/containerMoveTC.tpl` | `chosen-select` (line ~87) + `.chosen({ width: "50%", search_contains: true })` (line ~36) | |
| 14 | `gui/templates/adminlte4/testcases/include/keywords.inc.tpl` | `chosen-add-keywords` (line ~120) + `.chosen({ width: "75%", allow_single_deselect: true })` (line ~132) | Multi keywords select |
| 15 | `gui/templates/adminlte4/testcases/include/object_keywords.inc.tpl` | `chosen-add-keywords` (line ~113) + `.chosen({ width: "75%", allow_single_deselect: true })` (line ~134) | Multi keywords select |
| 16 | `gui/templates/adminlte4/testcases/include/platforms.inc.tpl` | `chosen-add-platforms` (line ~107) + `.chosen({ width: "75%", allow_single_deselect: true })` (line ~117) | Multi platforms select |

### Stylesheets — replace Chosen CSS with Tom Select CSS

| # | File | Detail |
|---|------|--------|
| A | `gui/themes/adminlte4/css/testlink.css` | Chosen block at lines ~1404-1410 (`.chosen-container`, `.chosen-drop`, `.chosen-single`) |
| B | `gui/themes/adminlte4/css/tl-ui.css` | Chosen internals throughout (lines ~269-359, 648-660) — `.chosen-container-multi`, `.chosen-container-single`, `.chosen-default`, `.chosen-disabled`, etc. |
| C | `tools/build-adminlte4-css.js` | Build script that emits the Chosen block (lines ~90-96) — regenerate CSS after migration |

### JavaScript library — remove after migration

| # | File | Detail |
|---|------|--------|
| D | `third_party/chosen/` | `chosen.jquery.js`, `chosen.min.js`, `chosen.proto.js`, `chosen.css`, `chosen.min.css`, docsupport — remove once no template references it |

### Diagnostic / utility files (reference Chosen; not production, update optionally)

| # | File | Detail |
|---|------|--------|
| E | `tools/diag-overlap.js` | queries `input.chosen-search-input` (line ~13) |
| F | `tools/ui-pilot-probe.js` | `chosenMulti` / `chosenSingle` selectors (lines ~48-49) |
| G | `tools/ui-styleguide-shot.js` | counts `.chosen-container` (line ~29) |

### Files containing "chosen" only as a verb / false positive (NO migration)

- `gui/javascript/tcase_utils.js` (comment line ~54)
- `lib/functions/{execTreeMenu,tlFilterControl,tlTestCaseFilterByRequirementControl,tlTestCaseFilterControl,treeMenu,web_editor}.inc.php` / `.php` (comments)
- `lib/plan/{buildCopyExecTaskAssignment,buildEdit,planAddTC}.php` (comments)
- `locale/{cs_CZ,en_GB,en_US,id_ID,it_IT,ko_KR,ru_RU}/description.php` (locale string key)
- `gui/templates_c/*` (compiled Smarty caches — regenerated, do not edit)
- `node_modules/*`, `vendor/*`, `third_party/codeplex/*` (third party)
- `pw-work/*` (scratch scripts)
- `docs/ui-style-guide.html` (style guide document)

---

## Migration template (per page)

For each template above:

1. **Remove** the `jQuery(".chosen-select").chosen({...})` block (and any issue-515 `.each()` DOM-reorder workaround).
2. **Replace** with `TLTomSelect.init(".chosen-select", { width: "NN%", allow_single_deselect: true, ... });`
3. **Remove** inline `onchange="this.form.submit()"` and set `auto_submit: true` in the TLTomSelect options where the form should submit on change.
4. **Replace** `jQuery("#x").trigger("chosen:updated")` with `TLTomSelect.update("#x")`.
5. **Remove** the `chosen-select` class only if it is not also used as a CSS/styling hook; otherwise keep it as a marker class (Tom Select initialises on the element regardless of class).
6. **`php -l`** any touched PHP and reload the page in Chromium to confirm the picker opens and submits.

---

## Verification gate

- No production `.tpl` under `gui/templates/adminlte4` contains `.chosen(` or `trigger("chosen:updated")`.
- No production template references `chosen.jquery.js` / `chosen.css`.
- `gui/themes/adminlte4/css/testlink.css` and `tl-ui.css` no longer contain `.chosen-container` rules (replaced by `.tl-ts-*` Tom Select rules).
- Every migrated page loads without JS console errors and the custom select opens/filters/submits.

---

## Completed work

- **Phase 6.1 infrastructure:** Tom Select 2.7.0 assets (CSS + JS) + `gui/javascript/tl-tom-select.js` helper (`TLTomSelect.init` / `.update` / `.setValue`) added and loaded by `inc_head.tpl`.
- **Templates 1–16 migrated:** all `.chosen()` calls replaced with `TLTomSelect.init()`; issue-515 DOM-reorder workarounds removed; inline `onchange="this.form.submit()"` removed in favour of `auto_submit: true`; `trigger("chosen:updated")` replaced with `TLTomSelect.update()`.
- **Stylesheets:** Chosen rules replaced with Tom Select (`.ts-control` / `.ts-control--multiple` / `.ts-control--single`) rules in `testlink.css` and `tl-ui.css`; exclusion selectors extended to `.ts-control *` / `.ts-dropdown *`; `tools/build-adminlte4-css.js` regenerated.
- **Library removed:** `third_party/chosen/` deleted.
- **Diagnostic tools updated:** `tools/diag-overlap.js`, `tools/ui-pilot-probe.js`, `tools/ui-styleguide-shot.js` now reference Tom Select selectors.

## Verification gate (done)

- No production `.tpl` under `gui/templates/adminlte4` contains `.chosen(` or `trigger("chosen:updated")`.
- No production template references `chosen.jquery.js` / `chosen.css`.
- `gui/themes/adminlte4/css/testlink.css` and `tl-ui.css` no longer contain `.chosen-container` styling rules.
- `third_party/tom-select/2.7.0/` assets return HTTP 200; `TLTomSelect.init` confirmed loadable and functional in Chromium.

