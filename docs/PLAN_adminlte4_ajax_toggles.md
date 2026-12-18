# Plan: turn activate / deactivate operations into AJAX calls (no page submit)

- Project: `tl20-git` (TestLink 2.0, template `gui/templates/adminlte4`)
- Date: 2026-12-18
- Status: **IMPLEMENTED on branch `2.0.0-20261218-ajax-toggles`** for rows 1-9 (Phases 0-2). Row 10 (Phase 3) was NOT implemented: see "Implementation notes" at the end.
- Decisions taken (2026-12-18): test case version toggle is **included** (Phase 3); **one generic endpoint**; success shows a **short toast, switchable in the TestLink config** (section 3.6).
- Hard rule: **no regressions**. Every phase must be shippable and reversible on its own (feature flag + old path kept).
- Scope: only `gui/templates/adminlte4`. The `dashio` template is unchanged (same rule as `docs/PLAN_adminlte4_native_dialogs.md`).

---

## 1. Goal

Today a click on a toggle icon (`fa-toggle-on` / `fa-toggle-off`) fills two hidden fields, then runs `$('#form').submit()`.
The server runs the change, then **re-renders the whole list page**. The browser reloads, loses scroll position, table sort, filter and page.

Target: the click sends one small background request (`fetch`), the server changes the flag and answers JSON, and the page **updates itself in place**
(icon, tooltip, DataTables sort/search data, and the navbar when needed). No form submit, no page reload.

---

## 2. What I found (analysis of the current code)

### 2.1 Inventory of the toggles in `adminlte4`

| # | Operation | Template (lines) | Hidden fields set | Controller (`case`) | Manager method |
|---|---|---|---|---|---|
| 1 | Test project active / inactive | `project/projectView.tpl` 137-141 | `doAction`, `itemID` | `lib/project/projectEdit.php` `setActive` / `setInactive` | `testproject::setActive/setInactive($id)` (`testproject.class.php` 3750/3759) |
| 2 | Test project requirements on / off | `project/projectView.tpl` 128-135 | `doAction`, `itemID` | `projectEdit.php` `enableRequirements` / `disableRequirements` | `testproject::enableRequirements/disableRequirements` (3804/3814) |
| 3 | Test plan active / inactive | `plan/planView.tpl` 141-145 | `do_action`, `itemID` | `lib/plan/planEdit.php` `setActive` / `setInactive` | `testplan::setActive/setInactive($id)` (`testplan.class.php` 7406/7415) |
| 4 | Test plans bulk active / inactive (checkboxes + buttons) | `plan/planView.tpl` 88-91, 190-193 | `do_action`, `tplan2use[]` | `planEdit.php` `setActiveBulk` / `setInactiveBulk` | same, with an array of ids |
| 5 | Build active / inactive | `plan/buildView.tpl` 110-114 | `do_action`, `build_id` | `lib/plan/buildEdit.php` `setActive` / `setInactive` | `build_mgr::setActive/setInactive` (`build.class.php` 59/68) |
| 6 | Build open / closed | `plan/buildView.tpl` 120-123 | `do_action`, `build_id` | `buildEdit.php` `open` / `close` | `build_mgr::setOpen/setClosed` (76/85) |
| 7 | Platform enabled on design | `platforms/platformsView.tpl` ~100-103 | `doAction`, `platform_id` | platforms controller `enableDesign` / `disableDesign` | `tlPlatform::enableDesign...` (`tlPlatform.class.php` 668) |
| 8 | Platform enabled on execution | `platforms/platformsView.tpl` 107-110 | same | `enableExec` / `disableExec` | `tlPlatform::enableExec...` (691) |
| 9 | Platform open / closed for execution | `platforms/platformsView.tpl` 116-119 | same | `openForExec` / `closeForExec` | `tlPlatform::openForExec/closeForExec` (714/725) |
| 10 | Test case **version** activate / deactivate | `testcases/tcView.tpl` (args `bnt_activate`), viewer templates | submit of the tcView form, `activate_this_tcversion` / `deactivate_this_tcversion` | `lib/testcases/tcEdit.php` ~294 -> `testcaseCommands::setActiveAttr` | `testcase::update_active_status` + audit event `ACTIVATE` / `DEACTIVATE` |

Rows 1-9 are the same pattern: one icon in a table row, one id, one flag. They are the **core scope**.
Row 10 is a different mechanism (it re-renders the full test case view, `show()`), so it gets its **own phase** (Phase 3) after the table-row toggles are stable.

Not in scope: the *checkbox* "active" inside edit forms (`planEdit.tpl`, `buildEdit.tpl`, `usersEdit.tpl`); they are saved with the form on purpose.

Note: I did not open the platforms controller file. Its exact name and `case` labels must be confirmed in Phase 0.

### 2.2 How the page refresh works today (the traps)

1. **Server re-renders the full list.** After the toggle, `projectEdit.php` and `planEdit.php` rebuild `$gui->tprojects` / `$gui->tplans`
   (including counts, rights per plan, platform quantity) and render `projectView.tpl` / `planView.tpl` again. A toggle does not change any of those counts,
   so an in-place icon update is enough; the full re-render is not needed to show the new state.
2. **Navbar and left menu depend on the flag.** `planView.tpl` (line ~204) and `projectView.tpl` (line ~170) end with a `doViewReload` script:
   `parent.titlebar.location = navBar.php?tproject_id=...` (navbar only), or `parent.location = index.php?...&projectView=1` when it is the first project.
   `planEdit.php` also runs `initUserEnv(...)` with the comment "CRITIC to update the left side menu".
   **An AJAX toggle must trigger the same navbar reload**, or the plan / project drop-down will show stale data. This is the biggest regression risk.
3. **The old controllers call a method named by the request.** `$tproject_mgr->$m2c(...)` (`projectEdit.php`), `$tplan_mgr->$dynMethod(...)` (`planEdit.php`).
   The value is checked only by the `switch`. In a new endpoint I will use an explicit whitelist instead of a dynamic call from user input.
4. **DataTables.** `projectView.tpl` and `planView.tpl` use DataTables with column filtering and sorting. If the icon is swapped without telling DataTables,
   sort and filter on that column use stale data after the next redraw.
5. **Frames.** Leaf pages run inside a frame; `parent.titlebar` is the navbar frame. Navbar reload code must keep working with that structure.
6. **Session expiry.** A background request cannot show a login page. The repo already has `login.php?action=ajaxcheck` and `TLDialog.loginModal(...)`
   (see `docs/TLDialog_API.md`, section 5). I reuse them.
7. **Errors.** Today an error is a re-rendered page with `user_feedback`. In AJAX it must become a `TLDialog.alert` and the icon must **not** change.
8. **Two Bootstrap versions on leaf pages** (see `docs/PLAN_adminlte4_native_dialogs.md`, 1.3). The new code must not depend on Bootstrap JS. `fetch` plus plain DOM only.
9. **Existing AJAX pattern.** `lib/ajax/*.php` (for example `checkDuplicateName.php`): `require config.inc.php`, `testlinkInitPage($db)`, `G_PARAMS(...)`,
   `has_rights(...)`, `echo json_encode(...)`. I follow it.
10. **Template quirks.** `{` followed by a letter is a Smarty tag, template files use CRLF. So the JavaScript goes into an external `.js` file, not inline in `.tpl`.
11. **CSRF (found during implementation).** `config.inc.php` has `csrf_filter_enabled = TRUE`: a Smarty output filter adds `CSRFName` / `CSRFToken` hidden fields to every `<form>`, and `csrfguard_start()` checks them (only `projectEdit.php` calls it). Tokens are **single use** (stored in the session, removed when checked). The endpoint therefore validates the token and returns the next one in every answer; the client sends requests one at a time.

---

## 3. Design

### 3.1 One generic endpoint

New file `lib/ajax/setItemState.php` (name can change). Input (POST):

| Param | Meaning |
|---|---|
| `entity` | `testproject`, `testplan`, `build`, `platform` |
| `attr` | `active`, `requirements`, `open`, `design`, `exec` |
| `id` | item id (int) |
| `value` | desired state, `0` or `1` |
| `ids[]` | only for bulk (test plans) |
| `tproject_id` | context, as the old forms send it |

Design decisions:
- **Desired state, not "toggle".** The client sends `value=0/1`. Two clicks or two tabs cannot invert each other; the call is idempotent.
- **Whitelist table inside the endpoint**, one row per (entity, attr, value) -> manager class + method + required right + audit text. No dynamic method name from input.
- **Same rights as today.** For each entity I copy the right that the existing controller checks (`checkGUISecurityClearance(... 'mgt_testplan_create' ...)` in `planEdit.php`, the equivalent in `projectEdit.php`, `buildEdit.php`, platforms). Phase 0 lists them exactly.
- **Same managers, same audit/event log.** The endpoint calls the same manager methods the controllers call, so database side effects and event log are identical.
- **POST only**, plus `X-Requested-With: XMLHttpRequest`. Non-matching requests get HTTP 400 / 405.
- **Session check first.** If the session is not valid, answer HTTP 401 + `{"success":false,"code":"session"}`; the client opens the re-login dialog.

Response (always JSON):

```json
{ "success": true, "entity": "testplan", "attr": "active", "id": 12, "value": 1,
  "refresh": ["navbar"], "message": "" }
```
```json
{ "success": false, "code": "rights|session|invalid|error", "message": "localised text" }
```

`refresh` tells the client what else must be reloaded: `navbar` (project and plan), `frame` (first-project case), `tree` (test case version, see Phase 3), nothing for builds and platforms.

The `entity` list therefore also contains `tcversion` (`attr=active`, `id` = tcversion id, plus `tcase_id`).

### 3.2 One generic client script

New file `gui/javascript/tl_toggle.js` (ES5, no dependencies, same style as `tl_dialogs.js`), loaded by a new include `include/inc_tl_toggle.tpl`
that also sets the endpoint URL and the localised messages (same idea as `inc_tl_dialogs.tpl`).

Markup change in templates: replace the inline `onclick="...submit()"` with data attributes.

```html
<i class="fas fa-toggle-on" title="..."
   data-tl-toggle data-entity="testplan" data-attr="active"
   data-id="12" data-value="1"></i>
```

Client behaviour (event delegation on `document`, so it also works after DataTables redraw / paging):
1. Click -> ignore if the icon is busy; mark it busy (`aria-busy`, reduced opacity, `pointer-events:none`).
2. `fetch(url, {method:'POST', credentials:'same-origin', body})` with the **opposite** of the current `data-value`.
3. On success: swap `fa-toggle-on` <-> `fa-toggle-off`, `title` (`active_click_to_change` / `inactive_click_to_change`, passed as data attributes so no label lookup in JS), and `data-value`.
   Update the cell's `data-order` / `data-search` and call DataTables `cell.invalidate()` when the table is a DataTable.
4. If `refresh` contains `navbar`: run the same logic as the old `doViewReload` script (see 3.3).
5. On failure: restore the icon, show `TLDialog.alert(title, escapeHTML(message))`.
6. On `session`: `TLDialog.loginModal(...)`, then repeat the call once after a correct login.
7. Network error: same as failure, with a generic message.
8. Keep it keyboard accessible: `role="button"`, `tabindex="0"`, `aria-pressed`, Enter / Space trigger the click.

### 3.3 Navbar refresh helper

`TLToggle.refreshNavBar(tprojectId)` is a copy of the current `doViewReload` logic, written once:
`parent.titlebar.location = (href without query) + '?tproject_id=' + id`.
Special case kept from `projectView.tpl`: when the user has **no project left to work with** (the "first project" branch), reload the whole frame (`index.php?...&projectView=1`) as today.
Phase 0 verifies with the running app which of the two branches each toggle really takes, and the endpoint returns `refresh: ["navbar"]` or `["frame"]` accordingly.

### 3.4 Bulk test plan operation

The two bulk buttons (`setActiveBulk` / `setInactiveBulk`) keep their `validateActiveInactiveBulk()` check, but instead of submit they:
collect the checked `tplan2use[...]` ids, call the endpoint with `ids[]`, and update every affected row icon from the response (`updated: [ids]`).
The checkbox selection is kept after the call.

### 3.5 Short toast on success (configurable)

After a successful change the client shows a small non-blocking toast, for example "Test plan 'X' deactivated", that disappears by itself.

- **Own lightweight toast in `tl_toggle.js`** (a positioned `div` with `role="status"` / `aria-live="polite"`, AdminLTE 4 / Bootstrap 5 CSS classes). No Bootstrap JS: leaf pages may not have the BS5 JS (see 2.2 point 8).
- **Text comes from the server** (`message` field of the JSON, localised with `lang_get`), so it is correct in every language. New keys in `locale/*/strings.txt`, English fallback.
- **Errors are never a toast.** They stay a `TLDialog.alert` (the user must notice them).
- **Config option** in `config.inc.php` (override in `custom_config.inc.php`):

```php
/** AJAX activate/deactivate toggles (adminlte4 template) */
$tlCfg->gui->ajax_toggles = new stdClass();
$tlCfg->gui->ajax_toggles->show_toast = true;     // true: short toast after success; false: silent icon change
$tlCfg->gui->ajax_toggles->toast_timeout_ms = 4000; // how long the toast stays
```

- The page passes the two values to the script from `inc_tl_toggle.tpl`; with `show_toast = false` no toast element is created.
- Toasts do not stack up: a new toast replaces the previous one. Several toggles in a row stay readable.

### 3.6 Safety net

- Feature flag in `custom_config.inc.php`: `define('TL_AJAX_TOGGLES', false);` (separate from the toast option above) switches the templates back to the old inline `onclick` submit (the Smarty `{if}` renders one or the other). Same idea as `TL_NATIVE_DIALOGS`.
- The old controller `case`s stay untouched. They still work for the fallback and for any bookmarked or scripted caller.
- No change to the REST API (`lib/api`) or XML-RPC.

---

## 4. Phases (each one shippable alone)

### Phase 0: preparation (no behaviour change)
1. For each entity, record from the existing controller: required right, parameters, manager call, audit/event text, and what `initUserEnv` / navbar needs afterwards. Locate the platforms controller.
2. Confirm in the running app which navbar branch (navbar only vs whole frame) each project / plan toggle takes.
3. Record a baseline: for each of the 10 toggles, the DB value before / after and the event-log line. This is the reference for the "same result" test.
4. Confirm whether any CSRF mechanism exists.
5. Add the `TL_AJAX_TOGGLES` flag (default `false`) and a `lib/ajax/setItemState.php` skeleton with the whitelist table.

### Phase 1: test plans and test projects (rows 1, 2, 3, 4)
1. Implement the endpoint for `testproject` (`active`, `requirements`) and `testplan` (`active`, bulk).
2. Implement `tl_toggle.js` and `inc_tl_toggle.tpl`.
3. Change `projectView.tpl` and `planView.tpl`: data attributes instead of inline submit; include the new script.
4. Navbar refresh and DataTables invalidate as in 3.2 / 3.3.
5. Turn the flag on in the dev environment and run the test list of section 6.

### Phase 2: builds and platforms (rows 5, 6, 7, 8, 9)
Add `build` (`active`, `open`) and `platform` (`design`, `exec`, `open`) to the whitelist; change `buildView.tpl` and `platformsView.tpl`. No navbar refresh needed.
Check on platforms that changing these flags does not alter other columns (the delete icon vs heart icon depends on `linked_count`, not on these flags).

### Phase 3: test case version activate / deactivate (row 10) - INCLUDED
Today the button submits the tcView form (`activate_this_tcversion` / `deactivate_this_tcversion`); `tcEdit.php` calls `testcaseCommands::setActiveAttr`, which runs
`update_active_status`, `update_last_modified`, writes the audit event (`ACTIVATE` / `DEACTIVATE`), then re-renders the test case view and exits.

Plan:
1. **Phase 3a - analysis (no code change).** In the running app, list everything on the test case page that depends on the version's active flag:
   the inactive message (`tcversion_is_inactive_msg`), the activate / deactivate button and its label, other buttons that are hidden or disabled when inactive
   (execute, add to test plan, edit), the "last modified" fields, and how the left tree shows an inactive test case.
2. **Endpoint.** Add `entity=tcversion`, `attr=active` to the whitelist. It must repeat exactly the three steps of `setActiveAttr`
   (`update_active_status`, `update_last_modified` with the current user, `logAuditEvent` with the same `audit_tcversion_activated` / `audit_tcversion_deactivated` text),
   and the same right check as `tcEdit.php`. Refactor into a small shared function only if it can be done without changing `setActiveAttr` behaviour; otherwise call the same manager methods side by side.
3. **Client update in place.** The response returns the new state; the script updates: banner on / off, button label and `data-value`, the dependent buttons found in 3a,
   the "last modified" text (returned by the server, localised), and the left tree node style if the tree shows it (`refresh: ["tree"]`, implemented as a targeted node update, or a tree reload that keeps the expanded state, whichever 3a shows to be safe).
4. **If an element cannot be updated safely in place**, that single element triggers a **partial reload** of the version block through `fetch` of the same view and replacement of its container, never a full page submit.
5. Keep the old submit path behind the same flag.
6. Special care: a version that is linked to a test plan, a frozen version, and a user without the edit right (button not drawn today, so must not be drawn / usable in the new version either).

### Phase 4: cleanup
Remove the flag only after a full test cycle in the real environment; keep the old controller `case`s one more release.

---

## 5. Risks and how they are handled

| Risk | Handling |
|---|---|
| Stale navbar / left menu after a project or plan toggle | `refresh` field + `TLToggle.refreshNavBar()`; tested explicitly (6.2) |
| DataTables sort / filter on the old value | `data-order`, `data-search`, `cell.invalidate()` |
| Double click / two tabs | busy state + desired-state parameter (idempotent) |
| Session expired | HTTP 401 + re-login dialog, one retry |
| Missing rights | same right checks as the old controller; error dialog, icon not changed |
| Dynamic method name from user input | explicit whitelist in the endpoint |
| Bootstrap 3 / 5 conflict on leaf pages | no Bootstrap JS needed; `fetch` + DOM only |
| Smarty `{` in JS, CRLF | JS in external file; keep CRLF in the edited `.tpl` files |
| Behaviour differs from old path | baseline from Phase 0 compared field by field; flag allows instant rollback |
| Audit / event log missing | endpoint calls the same manager methods; event lines compared in tests |

---

## 6. Test plan

Use disposable test data only (never test on real projects).

### 6.1 Per toggle (all 10 + bulk)
1. Click: icon, tooltip and `aria` state change, no page reload (Network tab: one `fetch`, no navigation; scroll position and table sort/filter/page are kept).
2. Reload the page: the state is still the new one (it was really saved).
3. DB value and event-log line are identical to the Phase 0 baseline for the old path.
4. Click twice quickly: one request in flight, final state correct.
5. Click again to return to the original state.

### 6.1b Toast
- `show_toast = true`: toast appears after success, text localised, disappears after `toast_timeout_ms`, does not block clicks, read by screen reader.
- `show_toast = false`: no toast, no empty container in the DOM.
- Errors always use the dialog, regardless of the option.
- Two toggles in a row: one toast at a time.

### 6.2 Side effects
- Test project toggle: navbar project list is updated; selected project behaviour matches the old behaviour.
- Test plan toggle: the plan drop-down in the navbar and the left menu match the old behaviour.
- Plan bulk: only checked rows change; selection is kept; the "nothing checked" warning still works.
- Test case version: audit event (`ACTIVATE` / `DEACTIVATE`) and `last modified` identical to the old path; banner, buttons and tree node match the old re-rendered page; works for frozen version, version linked to a plan, and a read-only user.

### 6.3 Errors and edge cases
- User without the right: error dialog, icon unchanged, DB unchanged.
- Session expired: login dialog, then the action completes once.
- Server error / network off: error dialog, icon restored.
- DataTables: sort by the toggle column after a change, filter, change page, toggle on page 2.
- Flag `TL_AJAX_TOGGLES = false`: old behaviour fully restored.
- Console clean on every page; no second backdrop from dialogs.

### 6.4 Automation
The repo's Playwright setup (`pw-work`) can cover 6.1 and 6.3 with a spec per page (project list, plan list, build list, platform list): click, assert icon class, reload, assert persisted state, assert no navigation event.

---

## 7. Files that will change

| File | Change |
|---|---|
| `lib/ajax/setItemState.php` | NEW: endpoint (whitelist, rights, JSON) |
| `gui/javascript/tl_toggle.js` | NEW: click handler, fetch, DOM and DataTables update, navbar refresh |
| `gui/templates/adminlte4/include/inc_tl_toggle.tpl` | NEW: loads the script, endpoint URL, messages |
| `gui/templates/adminlte4/project/projectView.tpl` | data attributes on 2 toggles |
| `gui/templates/adminlte4/plan/planView.tpl` | data attributes on 1 toggle, bulk buttons |
| `gui/templates/adminlte4/plan/buildView.tpl` | data attributes on 2 toggles (Phase 2) |
| `gui/templates/adminlte4/platforms/platformsView.tpl` | data attributes on 3 toggles (Phase 2) |
| `gui/templates/adminlte4/testcases/tcView.tpl`, `testcases/include/tcViewViewer.inc.tpl`, `tcView_viewer.tpl` | activate / deactivate button + dependent elements (Phase 3) |
| `custom_config.inc.php` / `config.inc.php` | flag `TL_AJAX_TOGGLES`; options `$tlCfg->gui->ajax_toggles->show_toast`, `toast_timeout_ms` |
| `locale/*/strings.txt` | NEW keys: toast texts per entity (activated / deactivated / opened / closed ...), generic "operation failed" |
| `docs/` | short API note for the endpoint, as done for TLDialog |

Existing controllers (`projectEdit.php`, `planEdit.php`, `buildEdit.php`, platforms, `tcEdit.php`) are **not** modified.

---

## 8. Decisions

| # | Question | Decision |
|---|---|---|
| 1 | Test case version activate / deactivate | **Included** (Phase 3) |
| 2 | Endpoint | **One generic** `lib/ajax/setItemState.php` |
| 3 | Feedback on success | **Short toast**, switchable with `$tlCfg->gui->ajax_toggles->show_toast` (section 3.5) |
| 4 | Other "item xxx" toggles | No answer yet. The inventory in 2.1 is the scope; new items are added to the whitelist table and a template, without changing the design |


---

## 9. Implementation notes (2026-12-18)

Branch: `2.0.0-20261218-ajax-toggles` (from `2.0.0-20261218-change-alert`).

### Done (rows 1-9)
- `lib/ajax/setItemState.php`: POST + `X-Requested-With` only; session check (JSON 401, no redirect); CSRF token check and renewal; whitelist of entity / attr / value -> manager method; same rights as the old controllers (`mgt_modify_product`, `mgt_testplan_create`, `testplan_create_build`, `platform_management`); audit line when the right is missing; JSON answers with localised messages.
- `gui/javascript/tl_toggle.js` + `include/inc_tl_toggle.tpl`: click / Enter / Space, one request at a time, icon swap, DataTables cell invalidate, toast, error dialog (`TLDialog.alert`), navbar frame reload and left menu refresh after test project / test plan changes.
- Templates: `projectView.tpl` (active, requirements), `planView.tpl` (active + the two bulk buttons), `buildView.tpl` (active, open), `platformsView.tpl` (design, exec, open). The old markup stays in the `{else}` branch.
- `config.inc.php`: `$tlCfg->gui->ajax_toggles->show_toast` (default TRUE) and `toast_timeout_ms` (4000).
- `locale/en_GB/strings.txt`: 23 new `ajax_tgl_*` keys (the repo has only `en_GB`).

### Differences from the design above
- **Flag default is ON.** `define('TL_AJAX_TOGGLES', false);` in `custom_config.inc.php` brings back the old submit icons.
- **Session expired:** the client shows the message, then goes to `login.php?note=expired` (same target as the old redirect). It does not use `TLDialog.loginModal`, because that dialog is tied to the Ext re-login flow.
- **Platform QA hooks kept:** the cell attributes `data-qa-enable_on_design` / `data-qa-enable_on_execution` are updated in place, so existing Playwright selectors keep working.
- **Left menu:** the sidebar is part of each page and depends on the number of test plans, so after a project / plan change the script reads the page again and replaces only `#nav-accordion` (open sub-menus stay open).

### Phase 3 (row 10): not implemented, premise not confirmed
No template of `adminlte4` or `dashio` draws an activate / deactivate button for a test case version. `gui/templates/*/testcases/tcView.tpl` passes `args_activate_deactivate*` to the viewer, but the viewer never uses it, and no file sends `activate_this_tcversion` / `deactivate_this_tcversion`. The branch in `lib/testcases/tcEdit.php` (~line 294) and `testcaseCommands::setActiveAttr` can only be reached by a hand-made request. There is nothing to convert; adding the endpoint without a button would be dead code. Decision needed: leave as is, or add a new button in a later task.

### Checked in the running app (admin session, localhost)
- Project: requirements toggle on and back (icon, toast, no navigation, saved after reload).
- Test plan: single toggle on and back, bulk on and off; left menu went 23 -> 36 -> 23 links.
- Platform: design, exec, open on and back; QA cell attributes follow.
- Build: active and open on and back.
- Endpoint: 400 without the header, 403 with a wrong or missing CSRF token.
- All items were put back in their original state.

### Not checked
- Behaviour inside the frame layout (`parent.titlebar` navbar reload) and with an expired session.
- `TL_AJAX_TOGGLES = false` and `show_toast = false` at run time (the templates compile).
- A user without the rights (the check follows the old controllers but was not exercised).

### Toast position (changed after first review)
The first version showed the toast at the bottom right of the window, where users did not see it. Now: the toast appears **right above the icon that was clicked** (below it when there is no room; for the bulk buttons, above the button), centred on it, with a check mark, white border and stronger colour. It does not take mouse clicks, so it never hides or blocks the other icons of the row. It stays 4 seconds (`toast_timeout_ms`, default 4000). Without a visible anchor it goes to the top right, below the top bar. The changed table row also flashes green for a moment, so the change is visible even when `show_toast` is false.
