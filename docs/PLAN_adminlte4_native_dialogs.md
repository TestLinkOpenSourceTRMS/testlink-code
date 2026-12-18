# Plan: replace Ext JS message boxes with native AdminLTE 4 / Bootstrap 5 modals

- Project: `tl20-git` (TestLink 2.0, template `gui/templates/adminlte4`)
- Date: 2026-12-18
- Status: PLAN ONLY. No source file has been modified.
- Hard rule: **no regressions**. Every phase must be shippable and reversible on its own.

---

## 1. What I found (analysis of the current code)

### 1.1 Ext JS message box usage in the `adminlte4` template

Only **first-party** code was counted (`third_party/ext-js` is excluded: it is the library itself).

| API used | Count | Where |
|---|---|---|
| `Ext.Msg.confirm` | 14 | helpers + templates (see 1.2) |
| `Ext.Msg.prompt` | 6 | requirement log / revision messages |
| `Ext.Msg.alert` / `Ext.MessageBox.alert` | 4 | `inc_del_onclick.tpl`, `platformsAssign.tpl`, `ext_extensions.js` |
| `Ext.Msg.wait` + `progressBar.hide()` | 1 | `events/eventviewer.tpl` |
| `Ext.MessageBox.buttonText.yes/no` | 2 | `inc_del_onclick.tpl` (button localisation) |

### 1.2 Call sites (all in `gui/templates/adminlte4` unless noted)

| File | Dialog | Callback checks |
|---|---|---|
| `include/inc_del_onclick.tpl` | `delete_confirmation()` -> confirm; `alert_message()`, `alert_message_html()` -> alert; `init_yes_no_buttons()` | `btn == 'yes'` in `defaultAction()` |
| `testcases/include/aliens.inc.tpl` | confirm | forwarded to `pFunction(btn,...)` |
| `testcases/include/keywords.inc.tpl` | confirm | same |
| `testcases/include/object_keywords.inc.tpl` | confirm | same |
| `testcases/include/platforms.inc.tpl` | confirm | same |
| `testcases/include/relations.inc.tpl` | confirm | same |
| `requirements/reqViewVersions.tpl` | confirm (`relation_delete_confirmation`) + prompt (`ask4log`, multiline) | forwarded / `'ok'` |
| `requirements/include/reqSpecViewJS.inc.tpl` | prompt (`ask4log`, multiline) | `'ok'` |
| `requirements/reqEdit.tpl` | 2 x prompt (log message, revision) | `'ok'` |
| `requirements/reqSpecEdit.tpl` | 2 x prompt (log message, revision) | `'ok'` |
| `plugins/pluginView.tpl` | 2 x confirm (install / uninstall) | `'yes'` |
| `plan/tc_exec_unassign_all.tpl` | confirm (`warn_remove_testers`) | forwarded to `remove_testers(btn)` |
| `platforms/platformsAssign.tpl` | alert (Smarty labels inside the JS string) | none |
| `events/eventviewer.tpl` | wait (`Ext.Msg.wait`), closed with `progressBar.hide()` | none |
| `gui/javascript/ext_extensions.js` (shared) | alert inside an **Ext.Window** (re-login form) | none |

Indirect callers (NOT edited, they only call the helpers above): `delete_confirmation(...)` is used by ~12 templates
(planView, buildView, keywordsView, issueTrackerView, codeTrackerView, cfieldsEdit, attachments, ...), and
`alert_message(...)` by ~15 places including the shared `gui/javascript/execSetResults.js` and `testlink_library.js`.
**Because all of them go through `inc_del_onclick.tpl`, migrating that one file moves most of the UI with a tiny diff.**

### 1.3 Facts that shape the design (read these, they are the regression traps)

1. **Two Bootstrap versions coexist.**
   - Frame pages (`main.tpl`, `mainPage.tpl`, `navBar.tpl`) load `third_party/bootstrap/5.3.9/dist/js/bootstrap.bundle.min.js`.
   - Leaf pages load `supportJS.inc.tpl`, which loads **Bootstrap 3.4.1** (`lib/bootstrap/js/bootstrap.min.js`) and the AdminLTE core JS, because DataTables (BS3 flavour) still needs it.
   - `inc_head.tpl` (used by leaf pages) loads AdminLTE CSS (Bootstrap 5 CSS) but **no Bootstrap 5 JS**.
   - Consequence: `window.bootstrap.Modal` may **not exist** on the pages that show these dialogs. Just adding the BS5 bundle can also override jQuery plugins (`$.fn.modal`, `tooltip`, `dropdown`...) that BS3-based code uses. This is the main risk of the whole task.
2. **Ext JS must stay loaded.** `inc_del_onclick.tpl` itself includes `inc_ext_js.tpl`, and the same pages use `Ext.Ajax`, `Ext.ProgressBar`, grids and the tree. Only the *message boxes* are replaced. Do not remove any Ext include.
3. **Ext callback contract** (callers depend on it): `fn(btn, text)` where `btn` is the string `'yes' | 'no' | 'ok' | 'cancel'`. Dismissing with X / Esc reports `'cancel'` (or `'no'` for some boxes), never "yes"/"ok". The callback runs **after** the box is closed, asynchronously.
4. **Ext shows `title` and `msg` as HTML.** `alert_message()` escapes both first; `alert_message_html()` and `delete_confirmation()` (title) do not. The new code must keep exactly this (HTML in, no new escaping, no lost escaping), otherwise text changes or XSS regressions appear.
5. **Button labels are localised in two ways.** Yes/No via `init_yes_no_buttons()` on `<body onload>`; OK/Cancel come from the Ext locale file (`ext-lang-xx.js`). The new modals must get localised Yes/No/OK/Cancel/Close from `lang_get` (keys already exist: `Yes`, `No`, `btn_ok`, `btn_cancel`, `btn_close`).
6. **Ext box is a singleton and is modal.** A second call replaces the first. The new code must not stack two backdrops.
7. **The `dashio` template also has the same files.** Out of scope: leave `gui/templates/dashio` untouched so it keeps working. `gui/javascript/*.js` are shared, so they must not be changed to anything adminlte4-specific.
8. `Ext.Msg.alert` in `ext_extensions.js` is shown *on top of an `Ext.Window`* (z-index ~9000+). A Bootstrap modal (z-index 1055) would appear **behind** it. See decision D3.

---

## 2. Target design

### 2.1 One small facade: `TLDialog` (new file `gui/javascript/tl_dialogs.js`)

Same argument order and same callback contract as Ext, so each call site changes by **renaming only**:

```js
TLDialog.alert(title, msgHtml, fn, scope)                  // fn('ok')
TLDialog.confirm(title, msgHtml, fn, scope)                // fn('yes' | 'no' | 'cancel')
TLDialog.prompt(title, msgHtml, fn, scope, multiline, val) // fn('ok' | 'cancel', text)
TLDialog.wait(msgHtml, title)  ->  { hide(), update(msgHtml) }   // replaces Ext.Msg.wait + .hide()
TLDialog.setLabels({ yes, no, ok, cancel, close, wait })   // replaces Ext.MessageBox.buttonText
```

Why a facade and not copy-pasting modal HTML into 14 templates: one place to test, one place to fix, call sites stay a one-word diff, and rollback is a flag.

### 2.2 Rendering (Bootstrap 5 markup that AdminLTE 4 already styles)

- Build the standard BS5 structure: `.modal.fade > .modal-dialog.modal-dialog-centered > .modal-content > .modal-header/.modal-body/.modal-footer`, buttons `btn btn-primary` / `btn btn-secondary`, `btn-close` in the header, `role="dialog" aria-modal="true" aria-labelledby`.
- AdminLTE 4 CSS (`adminlte.min.css`) already contains the Bootstrap 5 modal CSS, so **no new CSS framework**. Add only a few lines to `gui/themes/adminlte4/css/testlink.css` if needed (z-index, wait spinner).
- Dark mode works for free (`data-bs-theme`).
- Wait dialog: `modal-sm`, `spinner-border`, no buttons, `data-bs-backdrop="static" data-bs-keyboard="false"`.
- Prompt: `<input class="form-control">` or `<textarea class="form-control" rows="4">` when `multiline`; Enter submits single-line; OK disabled state NOT added (Ext allowed empty text, keep it).
- Callback fires on `hidden.bs.modal` (after close animation), exactly once, then the DOM node is disposed.
- If a dialog is already open: close it first / queue the new one, never two backdrops.

### 2.3 Driver choice (resolves risk 1.3.1) - decided by a spike in Phase 0

`TLDialog` talks to a tiny internal "driver" with `show(el)` / `hide(el)`:

- **Driver A (preferred):** native `bootstrap.Modal` from BS 5.3.9 when `window.bootstrap && bootstrap.Modal` exists.
- **Driver B (fallback, zero library conflict):** the same markup, shown by adding `show` + `d-block` and a `.modal-backdrop.fade.show`, Esc / backdrop click handled in ~40 lines of JS, focus restored to the opener. No Bootstrap JS needed, so BS3 jQuery plugins can't be disturbed.
- Pages that have only BS3 JS: either use Driver B, or load the BS5 bundle with jQuery integration disabled (`<body data-bs-no-jquery>`; verify in the spike on the exact 5.3.9 file) so `$.fn.modal` of BS3 is untouched. Pick the one that passes the spike.

### 2.4 Safety switch

`window.TL_NATIVE_DIALOGS = true|false` (set from one Smarty line in `inc_del_onclick.tpl`). When `false`, `TLDialog.*` forwards to the original `Ext.Msg.*` with identical arguments. This is the rollback and also lets us A/B test in the same build.

---

## 3. Decisions to confirm before coding

| # | Question | My default |
|---|---|---|
| D1 | Only `adminlte4` template, leave `dashio` as is? | Yes |
| D2 | Keep `TL_NATIVE_DIALOGS` flag for one release, then remove the Ext fallback? | Yes |
| D3 | `ext_extensions.js` re-login alert (inside an Ext.Window): migrate or keep? | **Replace the whole re-login popup** with a native modal that shows the error inline (see section 10). No second dialog, so no z-index conflict. |
| D4 | Use bootbox (`third_party/bootbox`)? | No. Requirement is the native AdminLTE/Bootstrap 5 modal, and bootbox adds a dependency on a specific Bootstrap version. |

---

## 4. Step-by-step implementation

Each step ends with its own check. Do not start the next step if a check fails.

### Phase 0 - Baseline and spike (no product change)

1. Work on a branch: `git switch -c feature/adminlte4-native-dialogs` (the working tree already has untracked files; do not commit them).
2. Record the **before** behaviour with Playwright (the repo has a `pw-work` folder; or your `playwright-loubuotin` project): for each row of the section 1.2 table, trigger the dialog and save a screenshot plus the resulting URL / form state. These become the regression baseline.
3. Spike on one leaf page that includes `inc_del_onclick.tpl` (e.g. `plan/planView.tpl`): in the browser console check `typeof bootstrap`, `typeof $.fn.modal`, `$.fn.modal.Constructor.VERSION`. Write the result in this file under "Spike result".
4. Decide Driver A vs B (2.3) per page family and record it.
5. Check `remove_testers(btn)` in `tc_exec_unassign_all.tpl` and every `pFunction` passed to `delete_confirmation` for which `btn` values they accept (so we know whether dismissal must be `'no'` or `'cancel'`).

### Phase 1 - Add the facade, change nothing else

1. Create `gui/javascript/tl_dialogs.js` (API in 2.1, drivers in 2.3, flag in 2.4).
2. Add the few CSS lines to `gui/themes/adminlte4/css/testlink.css` only if the spike showed a need.
3. In `inc_del_onclick.tpl`, **after** the existing `{include file="inc_ext_js.tpl"}`, add the script tag for `tl_dialogs.js` and a Smarty block that calls `TLDialog.setLabels` with `lang_get` values for `Yes, No, btn_ok, btn_cancel, btn_close`. Keep `init_yes_no_buttons()` and `$body_onload` exactly as they are (other templates reference them).
4. Check: load 3 pages, confirm no JS console error and that nothing visibly changed (facade is loaded but unused).

### Phase 2 - Migrate the shared helpers in `inc_del_onclick.tpl` (biggest effect, smallest diff)

1. `delete_confirmation()`: `Ext.Msg.confirm(` -> `TLDialog.confirm(` (same args; keep `safe_title = title` unescaped and `safe_name = escapeHTML(o_name)`).
2. `alert_message()` and `alert_message_html()`: `Ext.MessageBox.alert(` -> `TLDialog.alert(` (keep the `escapeHTML` calls where they are).
3. `init_yes_no_buttons(yes,no)`: keep the function, make it also call `TLDialog.setLabels({yes:yes,no:no})` **and** keep setting `Ext.MessageBox.buttonText` (so the Ext fallback still shows localised text).
4. Check (manual + Playwright): delete a keyword, platform, build, plan, milestone, custom field, attachment, bug link; trigger an "empty title/filename" alert. Verify: title, message text, Yes/No labels in 2 languages (it_IT and en_GB), Esc / X / backdrop = no action, Yes = same URL as before.

### Phase 3 - Migrate the remaining call sites (rename only, in this order, one commit per group)

Group A - confirms that forward to a callback:
`testcases/include/{aliens,keywords,object_keywords,platforms,relations}.inc.tpl`, `requirements/reqViewVersions.tpl` (relation delete), `plan/tc_exec_unassign_all.tpl`, `plugins/pluginView.tpl` (2).

Group B - prompts:
`requirements/reqEdit.tpl` (2), `requirements/reqSpecEdit.tpl` (2), `requirements/reqViewVersions.tpl` (`ask4log`), `requirements/include/reqSpecViewJS.inc.tpl` (`ask4log`).
Keep the 5th argument semantics: `Ext.Msg.prompt(t, m, fn, this, true)` -> `TLDialog.prompt(t, m, fn, this, true)` = multiline textarea. Make sure the typed text is passed as the 2nd callback argument and that **empty text is still accepted** (unchanged behaviour).

Group C - alert and wait:
`platforms/platformsAssign.tpl` (the Smarty `{literal}` split inside the string must be preserved byte for byte), `events/eventviewer.tpl` (`progressBar = TLDialog.wait(strPleaseWait)`; the two `progressBar.hide()` calls stay valid because `wait()` returns an object with `hide()`).

After each group: run the matching rows of the test matrix (section 5).

### Phase 4 - Shared JS and leftovers

1. `gui/javascript/ext_extensions.js`: implement section 10 (re-login modal). This removes the last `Ext.Msg` call.
2. Re-run the repo-wide search; the only remaining hits in `adminlte4` must be the Ext fallback inside `tl_dialogs.js`:
   `Get-ChildItem gui\templates\adminlte4,gui\javascript -Recurse | Select-String 'Ext\.(Msg|MessageBox)\b'`
3. Do **not** remove `inc_ext_js.tpl` includes or the Ext library.

### Phase 5 - Hardening and cleanup

1. Accessibility: focus goes to the default button (Yes / OK / input), focus returns to the element that opened the dialog, Tab stays inside the modal.
2. Check dialogs inside the frame layout (tree frame / work frame): the modal must cover the frame that called it, like Ext did.
3. Remove `TL_NATIVE_DIALOGS` fallback only after one release with no reports.
4. Document the `TLDialog` API in `docs/` (short page with the 5 functions and an example).

---

## 5. Regression test matrix (run after every phase)

| Area | Action | Expected |
|---|---|---|
| Keywords / platforms / builds / plans / milestones / issue + code trackers / custom fields | click delete icon | modal with localised Yes/No; Yes deletes; No / X / Esc does nothing |
| Attachments, bug links, script links | delete icon | same; correct id deleted |
| TC detail: keyword, platform, relation, alien remove | remove link | confirm; callback receives right ids |
| Requirement edit / spec edit / view versions | save with "log message" or "revision" required | prompt (textarea where multiline); OK submits form with `log_message` filled; Cancel keeps the page |
| Requirement relation delete | delete relation | confirm, then relation removed |
| Plugins | install / uninstall | confirm; only Yes submits |
| Plan: remove all testers | click | confirm; only Yes triggers removal |
| Platforms assign | move platform that has linked TCs | alert; nothing is moved |
| Event viewer | click an event | wait dialog, then details; dialog is closed on success **and** on failure |
| Empty form validations (execute export, cfields import/export/edit, TC title) | submit empty | alert with correct title and escaped text |
| Languages | it_IT, en_GB, de_DE | button labels localised, no `undefined` |
| Keyboard | Enter in prompt, Esc, Tab | Enter = OK (single line); Esc = cancel; focus trapped |
| Rapid double click on a delete icon | - | only one dialog, one request |
| Pages with BS3 plugins (DataTables, tooltips, dropdowns) | load, sort, hover | unchanged (proves no jQuery plugin override) |
| Dashio template | open 3 pages | still uses Ext boxes, unchanged |
| Flag off (`TL_NATIVE_DIALOGS=false`) | repeat 3 rows | old Ext boxes, unchanged |

Also compare screenshots with the Phase 0 baseline and watch the browser console: zero new errors, zero warnings from `tl_dialogs.js`.

---

## 6. Risks and mitigations

| Risk | Mitigation |
|---|---|
| BS5 JS not present, or BS5 overrides BS3 jQuery plugins | Phase 0 spike, Driver B or `data-bs-no-jquery`, DataTables/tooltip rows in the matrix |
| Callback fires too early / twice | fire only on `hidden.bs.modal`, guard with a "done" flag, test double click |
| HTML escaping changed | keep `escapeHTML` calls where they are, insert title/msg exactly like Ext (HTML), add one test with `<b>` and quotes in a name |
| Smarty `{literal}` strings in templates break | change only the `Ext.Msg.xxx` token, then render the page and check the compiled output has no JS syntax error |
| Ext modal and BS modal overlapping | D3: keep the Ext.Window alert on Ext |
| Hidden dependency on Ext being loaded by `inc_del_onclick.tpl` | never remove the include |
| Large unrelated change set in the working tree | dedicated branch, commit only files from this plan |

## 7. Rollback

1. Fast: set `TL_NATIVE_DIALOGS=false` (back to Ext boxes, no redeploy of templates).
2. Full: `git revert` the phase commits (they are small and independent: P1 facade, P2 helpers, P3-A, P3-B, P3-C).

## 8. Files touched (expected)

New: `gui/javascript/tl_dialogs.js`.
Edited: `gui/templates/adminlte4/include/inc_del_onclick.tpl`, the 12 templates listed in section 1.2, optionally `gui/themes/adminlte4/css/testlink.css`.
Not edited: `third_party/*`, `gui/templates/dashio/*`, `gui/javascript/execSetResults.js`, `testlink_library.js`.

## 9. Spike result and implementation log

Phase 0 (static analysis, 2026-12-18):
- BS5 bundle (`third_party/bootstrap/5.3.9`) is loaded only by the frame pages (`main.tpl`, `mainPage.tpl`, `navBar.tpl`). The 31 leaf templates using `supportJS.inc.tpl` load Bootstrap 3.4.1 JS and no BS5 JS; `inc_head.tpl` loads only the AdminLTE CSS. jQuery is 2.2.4.
- `adminlte.min.css` (4.10.4) contains the modal, backdrop, btn-close and spinner rules.
- Every callback in `adminlte4` tests only `'yes'` or `'ok'` (checked all `pFunction` targets and `remove_testers`), so dismissal (`'cancel'`) can never trigger an action.
- Decision: both drivers implemented. Leaf pages use the "lite" driver (same markup, no BS JS, no jQuery plugin conflict); pages with the BS5 bundle use `bootstrap.Modal`.

Phase 1 (done): `gui/javascript/tl_dialogs.js` created (alert, confirm, prompt, wait, setLabels, loginModal; Ext fallback via flag or missing CSS). `include/inc_del_onclick.tpl` loads it and sets the localised labels. No call site changed yet.
- Rollback switch: `define('TL_NATIVE_DIALOGS', false);` in `custom_config.inc.php`.
- Tested in a browser harness (outside the repo): lite driver 36/36, Bootstrap driver 19/19, flag off and missing-CSS fallback OK. Smarty 4.6.1 compiles the template.
- NOT yet tested inside the running application.

Phase 2 (done, partially verified in the running app, 2026-12-18): `inc_del_onclick.tpl` helpers (`delete_confirmation`, `alert_message`, `alert_message_html`, `init_yes_no_buttons`) now call `TLDialog`.
- Bug found and fixed while compiling: `{yes: .., no: ..}` inside a `.tpl` is parsed by Smarty as a tag; object literals must use `{ldelim}`/`{rdelim}`. Always compile-check templates (Smarty 4.6.1) after editing.
- Bug found in the real app (not in the harness): some leaf pages (keywords, plans, builds, platforms) also load `third_party/bootstrap/3.4.1` CSS AFTER AdminLTE. Bootstrap 3 reveals a fading modal only with class `in`, so the dialog was in the DOM but invisible (opacity 0). Fix: the lite driver adds both `show` and `in`. Rule for later phases: test every page family with its real stylesheets.
- Verified on keywordsView (real data, Yes click stubbed, nothing deleted): dialog visible, Esc gives `cancel`, No gives `no`, Yes gives `yes` once with the right id, no Ext box, Bootstrap 3 `$.fn.modal` untouched. Verified on planView, buildView, platformsView: wrapper and helpers present. `alert_message_html` / `alert_message` verified on platformsView (HTML title/msg as before, escaped text stays text, scroll lock released, console clean).
- NOT verified: opening the dialog from the real delete icons on plan/build/platform pages, and the Driver A (Bootstrap 5 bundle) path on real frame pages. Do NOT click Yes on real pages: some pages pass their own delete callback (`jsCallDeleteFile`) that a test stub does not cover.

Phase 3 (done, 2026-12-18): all remaining `Ext.Msg.*` calls in `gui/templates/adminlte4` renamed to `TLDialog.*` (13 templates, 17 calls). Only the re-login alert in `ext_extensions.js` is left (section 10, Phase 4).
- New guarded include `include/inc_tl_dialogs.tpl` loads `tl_dialogs.js` + labels once per page. `inc_del_onclick.tpl` now includes it instead of the inline Phase 1 block. It is also included by the templates whose page does NOT load `inc_del_onclick.tpl`: `pluginView`, `platformsAssign`, `eventviewer`, `aliens/keywords/object_keywords/platforms/relations.inc.tpl`, `reqSpecViewJS.inc.tpl`. Without it those pages would throw "TLDialog is not defined". Rule: any template that calls `TLDialog` must either include `inc_del_onclick.tpl` or `inc_tl_dialogs.tpl`.
- Static checks: all 15 touched templates compile with Smarty 4.6.1, pass `php -l`, and their rendered inline JS passes `node --check`. No bare-LF line endings introduced.
- Verified in the running app: pluginView (install + uninstall confirm, No does not submit), eventviewer (wait dialog appears with spinner, closes, Ext detail window still opens, no leftover backdrop), platformsAssign (page loads, wrapper once), test case view (keyword / platform / relation remove confirms, Esc closes), reqSpecEdit create form (multiline prompt: focus, OK returns ('ok', text)). Console clean on all.
- Verified later (2026-12-18, after creating test data, see below): `tc_exec_unassign_all` (No = no submit, Yes = one submit), `reqEdit` (log + revision prompts, ok and cancel paths), `reqViewVersions` / `reqView` (relation delete confirm, `ask4log`), `reqSpecView` (`ask4log`). Still NOT verified in the running app: the `platformsAssign` alert (needs a platform with linked test cases), the alien confirm, and every "Yes" click on real data (only a stubbed form submit was exercised).

Phase 3 addendum (2026-12-18)
- Pre-existing bug fixed in `requirements/reqViewVersions.tpl`: `relation_delete_confirmation()` called `title.escapeHTML()`, a Prototype-style method that does not exist on this page (same on `HEAD` and in `dashio`), so the confirm threw before opening. Now `escapeHTML(title)`, the helper from `inc_del_onclick.tpl`.
- Pre-existing, NOT touched: `requirements/reqMonitors.tpl:27` `$('#monitors').DataTable.ajax.load()` throws on every `reqView` page load (plus a DataTables error after it). It is on `HEAD` and unrelated to dialogs.
- Test data created in the local dev DB (safe to delete from the UI): requirement spec `DLG-SPEC` (id 23), requirement `DLG-REQ-1` (id 25), test case TDOG-4 (id 21, version id 22) linked to test plan 2 and assigned to the admin user in build 1. Created with the normal forms and, for the plan link and assignment, a throwaway PHP script outside the repo (`%TEMP%\tldialog-harness\seed.php`, uses `testplan::link_tcversions` and `assignment_mgr::assign`).

---

## Phase 4 (done, 2026-12-18): re-login modal

Changes
- `gui/javascript/ext_extensions.js`, `Ext.ux.requireSessionAndSubmit`: `showLoginForm()` now calls `TLDialog.loginModal(...)` when `window.TLDialog` exists and `TL_NATIVE_DIALOGS !== false`. Otherwise it runs the original Ext.Window (kept, renamed `showExtLoginForm`, unchanged). The same fallback is used if the modal CSS is missing. `dashio` does not load `TLDialog`, so it keeps the Ext window.
- Login still uses `Ext.Ajax` against the same two URLs (`login.php?action=ajaxcheck` / `ajaxlogin`, POST `tl_login`, `tl_password`), still returns `false`, and submits the original form only after a successful login.
- The server reason is shown inside the dialog (`.alert-danger`), so the second `Ext.Msg.alert` is gone from the native path. Title is passed as HTML (`titleHtml: true`) because `timeout_info` contains `<br>`.
- `login.php` `processAjaxCheck()` returns one extra key, `bad_user_passwd` (localized), used when the server gives an empty reason (SSO-disabled setups) or the request fails. Old clients ignore the key.
- `gui/javascript/tl_dialogs.js`: `loginModal` accepts `titleHtml`.
- No template change was needed: the five callers (`tcEdit`, `tcStepEdit`, `containerEdit`, `reqEdit`, `reqSpecEdit`) all load `TLDialog` already.

Verified in the running app (tcEdit page, expired session simulated by rewriting only the `ajaxcheck` reply; logins hit the real server)
1. Valid session: form submitted once, no dialog.
2. Expired: modal with localized title (two lines), Login Name / Password, "Log in", focus in the user field, no close button.
3. Esc and backdrop click do not close it.
4. Wrong password: server text shown inside the dialog, password cleared and focused, user name kept, button enabled again, one dialog and one backdrop.
5. Enter key submits.
6. Request failure: fallback text shown, dialog stays, button enabled.
7. Correct login: dialog and backdrop removed, scroll lock released, original form submitted exactly once, session valid afterwards.
8. `TL_NATIVE_DIALOGS = false`: original Ext window appears, no native modal.
9. Screenshot: centered, backdrop visible. Console clean on the page.

Known limits
- A request failure shows the "wrong login name or password" text (the only localized string available); the server reason is used when there is one.
- Browsers that cached the old `ext_extensions.js` keep the Ext window until the file is refreshed (harmless fallback). Bump the script URL version if this matters.
- Not tested: a genuinely expired server session (cookie removed) and the other four callers' pages; they share the same code path.

---

## Phase 5 (done, 2026-12-18): accessibility, frame layout, documentation

No source code changed in this phase. Everything below was checked in the running app.

Accessibility (keywordsView, lite driver)
- alert, confirm, prompt and wait: `role="dialog"`, `aria-modal="true"`, `aria-labelledby` and `aria-describedby` point to existing, non-empty elements; the close button has an `aria-label`; every button has a name and `type="button"`.
- Focus: moves into the dialog on open (primary button, textarea for prompts, user name for login); Tab and Shift+Tab wrap inside it (6 Tab presses stay inside, Shift+Tab from the first and Tab from the last element wrap and are `preventDefault`ed); on close focus returns to the opener.
- The multiline prompt field is labelled; the wait dialog has a live region and a `role="status"` spinner.
- Not done: the page behind the dialog is not marked `inert`/`aria-hidden` (`aria-modal` covers current screen readers). Revisit only if an accessibility audit asks for it.

Frame layout
- `index.php` frames (`titlebar` = navBar, `mainframe` = mainPage) have `bootstrap.Modal` but no `TLDialog` and no Ext: no dialog is opened there today, so nothing changes for them.
- To exercise Driver A (the `bootstrap.Modal` path) in a real frame page, `tl_dialogs.js` was injected into `mainPage` at runtime: confirm (Yes, Esc), multiline prompt (OK returns text), alert and wait all open and close, a Bootstrap modal instance is used, no leftover backdrop or `modal-open` class, `body.style.overflow` restored to the page's own value (`hidden`, set by the AdminLTE layout, same on a fresh load).
- Test-only artefact: dispatching a synthetic `keydown` on `document` makes AdminLTE's own key listener throw (`t.matches is not a function`); real key presses target an element and are fine.

Documentation
- `docs/TLDialog_API.md`: API, callback contract, HTML-in/HTML-out rule, Smarty gotchas, rollback table, accessibility notes, checklist for new call sites.

Open items (not part of this task)
- Phase 6, later: after one release without problems, remove the Ext fallback (`TL_NATIVE_DIALOGS`, the `ext:` branches in `tl_dialogs.js`, the old Ext window in `ext_extensions.js`, the two `Ext.MessageBox.buttonText` lines in `inc_del_onclick.tpl`). Do not do this while `dashio` still uses `ext_extensions.js`.
- Still never run against real data: every "Yes" path, the `platformsAssign` alert and the alien confirm.
- Pre-existing, untouched: `reqMonitors.tpl:27` DataTables error on requirement pages.
- Nothing is committed.