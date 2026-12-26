# PLAN: fix Tom Select layout issues (adminlte4)

Date: 2026-12-26
Branch at analysis time: `2.0.0-20261225-chosen-to-tom-select-migration` (HEAD `65428eaab`)
Scope: `gui/templates/adminlte4`, `gui/themes/adminlte4`, `gui/javascript/tl-tom-select.js`. No vendor file changes.

## 1. Summary

- The glitch in the screenshot (small empty boxes over each select, `[Any]` out of place, detached dropdown) comes from the **committed** helper `tl-tom-select.js`, which replaced Tom Select's own class names (`ts-wrapper`, `ts-control`). Without them the vendor CSS does not apply, so the internal text input shows as a second box.
- The **uncommitted OpenCode changes already fix this** in a reproduction of the filter panel.
- Remaining work: make sure browsers load the new files, fix three behaviour regressions found during discovery, check every page, and commit the two unrelated topics separately.

### How this was verified

A static harness (headless Chromium) with the real AdminLTE CSS, `testlink.css`, `tl-ui.css`, Tom Select 2.7.0 and the helper, using hand-written markup modelled on the filter panel. The "committed" variant was rebuilt from the git diff (helper options only, with the current CSS).

**Not verified on the running application** (no sign-in). Phase 4 does that.

| Check | Committed helper | Working tree |
|---|---|---|
| Extra boxes over selects | Yes, matches screenshot | No |
| `.ts-wrapper` position | `static` | `relative` |
| Dropdown placement | Wrong (screenshot) | Under its control |

## 2. State left by the OpenCode run (uncommitted)

| File | Content | Topic |
|---|---|---|
| `gui/javascript/tl-tom-select.js` | Keep default classes, `hidePlaceholder`, multi placeholder | Tom Select. Also a trailing navbar comment that belongs to the other topic: remove it |
| `gui/themes/adminlte4/css/tl-ui.css` | Selectors moved to real 2.7.0 markup; missing `)` fixed in the `:has()` form-table rule | Tom Select (the `:has()` fix affects **all** form tables) |
| `gui/themes/adminlte4/css/testlink.css` | First hunks: Tom Select. Last hunk (`#users-assign`): users assign UX | **Mixed**: split with `git add -p` |
| `index.php`, `lib/general/navBar.php`, `navBar.tpl`, `usersAssign.php`, `usersAssign.tpl`, `menu.inc.tpl` | Users assign / navbar project work | Not Tom Select |
| `docs/PLAN_*assign*`, `docs/PLAN_usersAssign_*`, `docs/ux-findings-*` | Notes for that work | Not Tom Select |

## 3. Discovery: where Tom Select is used

Loaded by `include/inc_head.tpl`, `frmInner.tpl`, `workbench.tpl`.

| Template | Selector / width | Pages | What to check |
|---|---|---|---|
| `include/inc_filter_panel.tpl` | `.chosen-select`, `select[data-cfield="list"]` / 85% | `testcases/tcTree`, `execute/execNavigator`, `plan/planTCNavigator`, `plan/planAddTCNavigator`, `requirements/reqSpecListTree` (results navigator not included) | Screenshot page; settings selects submit on change; blank option (3.2) |
| `plan/tc_exec_assignment_flat.tpl` | `.chosen-select`, `.chosen-bulk-select` / 100% | Assign execution | Bulk assign refresh (3.1); selects inside table cells |
| `testcases/containerMove.tpl`, `containerMoveTC.tpl` | `.chosen-select` / 50% | Move / copy | Search (3.3) |
| `testcases/include/keywords.inc.tpl`, `object_keywords.inc.tpl` | `.chosen-add-keywords` / 75% | Test case and suite view | Multi select width, dropdown not clipped |
| `testcases/include/platforms.inc.tpl` | `.chosen-add-platforms` / 75% | Test case view | Same |
| `execute/include/exec_controls.inc.tpl`, `exec_img_controls.inc.tpl` | `.chosen-select-artifact` / 35% | Execution (issue fields) | Narrow width inside tables |
| `execute/include/issueTrackerMetadata.inc.tpl` | sets `chosen-select` or `chosen-select-artifact` | `bugAdd`, execution, issue on step | Confirm the step variant gets initialised |
| `execute/bugAdd.tpl` | `.chosen-select` / 35% | Add issue popup | Popup size, dropdown visible |
| `results/*Launcher.tpl` (4 files), `printDocOptions.tpl`, `neverRunByPPLauncher.tpl` | `.chosen-select` / 100% | Report launchers | Multi select height, placeholder |
| `lib/functions/cfield_mgr.class.php` (line 683) | `data-cfield="list"` | Custom fields | Initialised only by the filter panel |

### 3.1 `TLTomSelect.update()` does not refresh the control (confirmed)

`update()` calls `refreshOptions()` and `refreshItems()`. Neither re-reads the native `<select>`. In the test the same calls put the native selection **back to the old value**. `tc_exec_assignment_flat.tpl` line 110 calls it after bulk assign, so testers may not be applied.

Fix:

```js
function update(selector) {
  var el = typeof selector === 'string' ? document.querySelector(selector) : selector;
  if (el && el.tomselect) { el.tomselect.sync(); }
}
```

`setValue()` uses `update()`, so it is fixed too. Note that the instance property is `el.tomselect`, not `el._tomselect`.

### 3.2 A blank option is added to single selects (visible in dropdowns)

With `allow_single_deselect`, the helper **inserts** an empty `<option>` when none exists. Chosen never did that. It shows as an empty row, and on settings selects (test plan, build, platform, with `onchange` submit) a user can pick it and submit an empty value.

Fix: remove the insertion block and keep `allowEmptyOption` only for selects that already have an empty option. Test that `[Any]` filters still reset correctly.

### 3.3 Single selects with a value cannot be searched (confirmed)

Typing in a single select that already has a selection does not filter. Chosen offered a search box there; `containerMove` relies on it (`search_contains`).

Fix: `plugins: isMultiple ? [] : ['dropdown_input']` (tested: filtering works). In the test the first typed character was lost when typing straight after the click: check this by hand. Then check the focus ring and height of the search box against `tl-ui.css`.

### 3.4 Lower priority

- A dropdown inside a container with `overflow: auto/hidden` is clipped (confirmed in the harness). Apply `dropdownParent: 'body'` **only** where Phase 4 finds it.
- `tl-ui.css?v=33` was not bumped although the file changed. `tl-tom-select.js` has no version parameter.
- Placeholders `Choose...` and `Select Some Options` are hard-coded English. Optional: localise later.

## 4. Phases

Each phase is committed only when you say "commit".

### Phase 0: separate and protect the existing work
1. `git diff --output=../tl20-opencode-backup.patch` (outside the repo). Untracked docs are not in this patch.
2. Stage only the Tom Select hunks (`git add -p` for `testlink.css`).
3. Remove the navbar comment at the end of `tl-tom-select.js`.

Done when: `git diff --cached` shows only Tom Select changes.

### Phase 1: cache busting
1. Bump `tl-ui.css?v=34` in `inc_head.tpl`, `login/inc_auth_head.tpl`, `mainPage.tpl`.
2. Add `?v=1` to `tl-tom-select.js` in `inc_head.tpl`, `frmInner.tpl`, `workbench.tpl` (bump on each later change).
3. Bump `testlink.css?v=3` where it has a version. `inc_head.tpl` loads it through `$css` without one: use Ctrl+F5 there, or add a version in `tlsmarty`.

Done when: after a normal reload, the Test Specification filters look correct.

### Phase 2: helper behaviour (3.1, 3.2, 3.3)
One fix at a time, in that order.

Done when: bulk assign shows and saves the chosen testers; no blank rows; typing filters a single select that has a value.

### Phase 3: per-page layout
Fix only what Phase 4 shows, in `tl-ui.css`, scoped to the page. Use the existing `tl-ts-wNN` classes for widths.

### Phase 4: check on the running application
For each row in section 3, in Chrome, Edge and Firefox, light and dark theme:

- [ ] One box per select, one chevron on single selects
- [ ] Dropdown opens under its control and is not clipped
- [ ] Multi select grows with its items and does not overlap the next row
- [ ] Label and control stay aligned (because of the `:has()` fix, also check form tables **without** Tom Select)
- [ ] Narrow navigator pane: nothing wider than the panel
- [ ] Disabled state, focus ring, keyboard (Tab, arrows, Enter, Esc)
- [ ] Form submits the same parameters as before
- [ ] No console errors

## 5. Rollback

All changes are CSS, one JS file and version strings. Revert the phase commit. Do not revert the helper's class-name fix, or the screenshot glitch returns.
