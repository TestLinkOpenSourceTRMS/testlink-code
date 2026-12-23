# Plan — Fix: Excel & Mail icons "do nothing" on the Test Result Matrix

## Context
- **App:** TestLink (PHP 8.5, Apache, `C:\var\environment\Apache24\htdocs\tl20-git`).
- **Page:** *Test Result Matrix: Results of Test Cases for all Builds*
  - Entry point: `lib/results/resultsTC.php`
  - Template: `gui/templates/adminlte4/results/resultsTC.tpl` (mirror: `gui/templates/dashio/results/resultsTC.tpl`)
- **Symptom:** Clicking the two small icons (Excel + envelope) under the title produces no visible effect.

## How it works today (root cause)

Both icons are `<input type="image">` buttons inside one `<form>` (template lines 34–51):

```
<form name="resultsTC" id="resultsTC" METHOD="POST"
      target="avoidPageRefreshWhenSendindMail"
      action="lib/results/resultsTC.php?format=3&do_action=result&tplan_id=...&buildListForExcel=...">
   <input type="image" name="exportSpreadSheet" src="{page_excel.png}">
   <input type="image" name="sendSpreadSheetByMail" src="{email.png}">
</form>
...
<iframe name="avoidPageRefreshWhenSendindMail" style="display:none;"></iframe>   <!-- line 82 -->
```

- `format=3` = `FORMAT_XLS`. Backend (`lib/results/displayMgr.php::initArgsForReports`) picks the mode from the click:
  - `exportSpreadSheet_x` present  -> `getSpreadsheetBy = 'download'` -> `createSpreadsheet()` -> `downloadXls()` (XLS attachment).
  - `sendSpreadSheetByMail_x` present -> `getSpreadsheetBy = 'email'` -> `email_send_wrapper()` -> `exit()`.
- **Root cause:** the form `target` is a **hidden iframe**. On click, the POST succeeds and the server emits the XLS (or sends the mail), but the response is rendered **inside the invisible iframe**. The main window never changes, so it *looks like nothing happened* — no visible download, no feedback.

### Why the current UX fails
1. **Excel:** the download response lands in a hidden frame → user sees no file and no page change. (Some browsers fire a download from a hidden frame, but it is inconsistent and there is zero confirmation.)
2. **Mail:** `createSpreadsheet()` calls `exit()` after `email_send_wrapper()` with nothing shown to the user, and it **silently fails** because SMTP is not configured (see below).

### Config blocker (mail path)
`config.inc.php`:
```
$g_smtp_host    = '[smtp_host_not_configured]';
$g_from_email   = '[from_email_not_configured]';
$g_smtp_port    = 25;
```
Even if the button worked, the "mail" action cannot deliver until SMTP host/credentials + a valid `from_email` are set.

## Goals
1. Clicking **Excel** visibly triggers the spreadsheet download (or shows a clear error).
2. Clicking **Mail** sends the report and shows the user clear success/failure feedback (including a clear message when SMTP is not configured).
3. No hidden-iframe blind spots: every action produces a visible outcome.

---

## Actions

### Phase 0 — Reproduce & confirm (diagnose)
- [ ] **0.1** Browser: open the Test Result Matrix for TAICO-DOG / QAZ, DevTools → **Network**, click the Excel icon.
      - Confirm a request `lib/results/resultsTC.php?format=3&do_action=result&...&exportSpreadSheet=1&...` is fired, and whether the **response** is a valid XLS (200, `application/vnd.ms-excel`) or a 500/HTML error.
      - Check **Console** for JS errors, and **Sources** to confirm the response went into the `avoidPageRefreshWhenSendindMail` frame.
- [ ] **0.2** Do the same for the **Mail** icon (`...&sendSpreadSheetByMail=1&...`).
- [ ] **0.3** Read TestLink error log to confirm backend errors:
      - Path from `config.inc.php` `$tlCfg->log_path` (default `/var/testlink/logs/`, or the OS-specific override near lines 393–395). Find the configured log file, grep for `resultsTC`, `downloadXls`, `email`, `from_email`, `SMTP`.
- [ ] **0.4** Confirm PHP can write to `config_get('temp_dir')` (XLS is built in a temp file first — `resultsTC.php` line ~445).
- **Decision gate:** for each icon, record which failure mode applies: (a) request never fires, (b) fires but 500, (c) fires + 200 but swallowed by the hidden frame. This determines how much of Phases 1–3 is needed.

### Phase 1 — Fix the Excel export (visible download) — *core fix* — ✅ DONE
- [x] **1.1** In `gui/templates/adminlte4/results/resultsTC.tpl`: **Option B implemented.**
      - Removed the `target="avoidPageRefreshWhenSendindMail"` attribute from the `<form>`.
      - Removed the hard-coded hidden `<iframe name="avoidPageRefreshWhenSendindMail">`.
      - Added a vanilla-JS handler on both icons. On click: `preventDefault()`, hide the other button, set the form `target` to a **temporary iframe** created at click time, `form.submit()`, then remove the temp iframe after `onload` (+800 ms) so the browser runs the download while the main page stays put. A 120 s safety timeout cleans up if `onload` never fires.
      - Net effect: the main window no longer depends on a permanently-hidden iframe; the XLS download is triggered by the browser from the top-level form submit, and the page keeps showing the matrix.
- [x] **1.2** The old hidden `<iframe>` was removed; a temporary one is now created/destroyed per click.
- [x] **1.3** Dashio mirror: **not in use** (theme = adminlte4) → left untouched.
- [x] **1.4** Compiled cache cleared: deleted `gui/templates_c/f86f79c5308e95086fbac77b029a5e0c0b5b449c_0.file.resultsTC.tpl.php`. Confirmed `TLSmarty` (Smarty ^4.2) sets no `COMPILE`/`COMPILED` override → default recompile-on-change is active, so the next request regenerates from the edited source.
- **Verified:**
  - JS extracted and linted with `node --check` → **syntax OK**.
  - `grep` for `avoidPageRefreshWhenSendindMail` in the template → **0 hits** (no dangling references).
  - `$tlCfg->theme = 'adminlte4'` confirmed; `gui/templates/adminlte4/results/resultsTC.tpl` is the active file.
- **Acceptance (manual, needs a logged-in browser):** clicking Excel → browser downloads `resultsTC_*.xls`; the matrix page remains visible; no JS console errors.

### Phase 2 — Fix the Mail action (visible feedback)
The mail path currently `exit()`s silently inside `createSpreadsheet()` (`lib/results/resultsTC.php` lines ~451–467) with **no user feedback**, and it fails when SMTP is unset.
- [ ] **2.1** In `lib/results/resultsTC.php::createSpreadsheet()`, when `getSpreadsheetBy == 'email'`:
      - Wrap the send in try/catch.
      - On success: render a small confirmation in the **visible** page (reuse the `emailSent.tpl` pattern already used by `displayMgr.php::displayReport`), not `exit()` into a hidden frame.
      - On failure (or when `from_email`/`smtp_host` are unconfigured): show a clear message, e.g. "Mail could not be sent: SMTP is not configured".
- [ ] **2.2** Guard the mail button on the client: if it cannot deliver, show the same "SMTP not configured" message instead of firing a doomed request (simplest: let the backend return the readable message and display it via `alert()`/toast instead of `exit()`).
- [ ] **2.3** (Ops, required for mail to actually work) configure SMTP in `config.inc.php`: `$g_smtp_host`, `$g_smtp_port`, `$g_smtp_username`, `$g_smtp_password`, `$g_smtp_connection_mode` (ssl/tls), and a valid `$g_from_email`. Without this, the mail icon can never deliver — surface a helpful error instead (2.1/2.2).
- **Acceptance:** clicking Mail → visible "Sent to X" on success, or a clear "SMTP not configured / send failed" on failure. Never a silent no-op.

### Phase 3 — Hardening & consistency
- [ ] **3.1** Add a minimal JS click handler on the two icons: show a brief "Working…" state (disable buttons), catch network/`onerror`, surface the message.
- [ ] **3.2** Confirm sibling reports are not affected (same `<input type="image">` + `export_as_spreadsheet` pattern: `resultsGeneral.tpl`, `resultsByStatus.tpl`, `resultsByTSuite.tpl`, `neverRunByPP.tpl`, `execTimelineStats.tpl`). If they also hide behind an iframe, fix them the same way; otherwise leave as-is.
- [ ] **3.3** Update `CHANGELOG` with the fix.

---

## Verification checklist (must pass)
- [ ] Excel icon → real `.xls` file downloaded with correct rows/columns for the current build set.
- [ ] Mail icon (SMTP configured) → email received with attached XLS; page shows "Sent to <addr>".
- [ ] Mail icon (SMTP **not** configured) → clear on-screen error, no blank/silent result.
- [ ] No JS errors in DevTools console; request handled in the top frame or by a JS handler, not a hidden iframe.
- [ ] Template change picked up (compiled cache cleared); behaviour identical across adminlte4 and dashio themes.
- [ ] Regression: the normal matrix (no click) still renders; other reports unaffected.

## Files touched (expected)
| File | Change |
|------|--------|
| `gui/templates/adminlte4/results/resultsTC.tpl` | Remove hidden-iframe form target; visible download; mail feedback |
| `gui/templates/dashio/results/resultsTC.tpl` | Mirror of the adminlte4 change (if dashio in use) |
| `lib/results/resultsTC.php` | `createSpreadsheet()` mail branch: try/catch + user-visible feedback instead of silent `exit()` |
| `config.inc.php` | (Ops) configure `smtp_host/port/user/pass/from_email` |
| `gui/templates_c/...resultsTC.tpl.php` | Clear compiled cache (or auto-recompile) |
| `CHANGELOG` | Note the fix |

## Phase 0 findings (executed)

**Environment** (confirmed):
- Theme in use: **adminlte4** (only `gui/templates/adminlte4/` needs editing — the dashio mirror is a separate theme not in use).
- Chosen fix approach for Excel: **Option B** (page stays, file downloads via JS).
- Mail deliverable: **clear "not configured" error** is acceptable (real SMTP not required).
- PHP 8.5.0; Apache at `C:\var\environment\Apache24`; app URL root `http://127.0.0.1/tl20-git/`.
- `TESTLINK_LOG_PATH` / `TESTLINK_TEMPLATES_C` env overrides: **not set**.
- TestLink log path default `/var/testlink/logs/` (Unix) is **not present** on this Windows box — TestLink's own `tlog`/`tLog` writes are likely landing nowhere (a secondary bug). Effective diagnostic log is Apache: `C:\var\environment\Apache24\logs\error.log` + `access.log`.

**Stack / dependencies (all OK):**
- `vendor/autoload.php` present; `phpoffice/phpspreadsheet ^5.13` installed (552 files).
- Verified class_exists: `Spreadsheet`, `IOFactory`, `Style\Border`, `Style\Fill` → **all OK**.
- `downloadXls()` (`lib/functions/common.php:1355`), `email_send_wrapper()`/`email_send()` (`lib/functions/email_api.php:31/59`) → **all present**.
- System temp dir writable. `config_get('temp_dir')` = `gui/templates_c/` (also the Smarty cache).

**The root cause — PROVEN from `access.log`:**
Every Excel/Mail icon click is a **POST that returns HTTP 200, body 534 bytes**:
```
POST /tl20-git/lib/results/resultsTC.php?format=3&do_action=result&tplan_id=2&tproject_id=1&buildListForExcel= ...  200  534
```
- **No** large `application/vnd.ms-excel` attachment response, and **no** 500.
- 534 bytes = the rendered *HTML page* (the form view with `printDate` set), **not** an XLS download.
- Because the form's `target` is the hidden iframe, that 534-byte HTML renders invisibly → the main window never changes → "nothing happens."
- No PHP fatal/notice is logged for these POSTs → the backend is *not* crashing; it is intentionally re-rendering the page into the hidden frame instead of emitting the file.

**Conclusion:** the bug is **not** a missing dependency or crash. It is the **hidden-iframe form target + backend re-render** combination. Phase 1 (visible download via JS, Option B) is the primary fix and is sufficient for Excel. Phase 2 (mail) is then reduced to: detect SMTP-not-configured and show a clear on-screen message (no real mail required).

**Note on the `buildListForExcel=` being empty:** on the matrix view the build list is empty (all builds selected) until the user narrows via the build chooser; the export re-derives the active build set server-side, so an empty value is expected and not a blocker.

---


## Open questions (resolved)
1. **Theme:** `adminlte4` → edit only `gui/templates/adminlte4/results/resultsTC.tpl` (dashio mirror untouched).
2. **Excel behaviour:** Option B (page stays, file downloads via JS).
3. **Mail:** deliverable = clear "SMTP not configured" on-screen error (real SMTP not required for this fix).


---

## Phase 2  ACTUALS (executed 2026-12-23)

**Phase 1 regression found (root cause of the two reported bugs):** the Phase 1 JS used `e.preventDefault()` + `form.submit()`. `form.submit()` submits **without a submitter**, so the browser sends **no** `name_x`/`name_y` coordinate fields. The backend distinguishes the icons only via `sendSpreadSheetByMail_x` / `exportSpreadSheet_x` (`displayMgr.php::initArgsForReports`), so `getSpreadsheetBy` was always `null` and the backend always ran `downloadXls()`. **Result: the Mail icon downloaded the spreadsheet** (bug 2). Separately, the Phase 1 JS hid both icons and restored them only on the temp-iframe `onload` / a 120 s timer; an attachment download does not reliably fire `onload` in a hidden frame, **so the icons stayed hidden** (bug 1).

**Implemented (supersedes the Phase 1 approach):**
- `resultsTC.tpl`: fetch-based handler (in `{literal}...{/literal}`, codebase convention). `buildFormData(icon)` clones the form fields and appends the **clicked** icon coordinate fields explicitly, so the backend picks the right action. Excel: the fetch response is the `.xls` file, saved via a temporary `<a download>` using the server filename from `Content-Disposition`. Mail: the fetch response is JSON `{ok,msg}`, shown via `alert()`. No iframe, the page never navigates, and the icons are never hidden.
- `lib/results/resultsTC.php::createSpreadsheet()` email branch: pre-checks (smtp_host blank or `[smtp_host_not_configured]` -> `stmp_host_unconfigured`; no recipient email -> `error_sendreport_no_email_credentials`), send wrapped in try/catch (`exit_on_error=false`), success msg `mail_sent_to`, plus a new helper `spreadsheetMailJsonResponse($op)` that flushes output buffers and returns `application/json {ok,msg}` before `exit()`. Never a silent no-op again.
- `lib/functions/common.php` (already in the working tree before this change): `downloadXls()` accepts the PhpSpreadsheet writer aliases `Xls`/`Xlsx`; `downloadContentsToFile()` guards the `Content-Type` option.

**Verified:**
- `php -l` on `lib/results/resultsTC.php` and `lib/functions/common.php` -> no syntax errors.
- JS extracted from the template -> `node --check` -> syntax OK.
- `{literal}` inside `<script>` matches the existing convention (e.g. `execute/execExport.tpl`).
- Sibling reports (`resultsGeneral.tpl` etc.) untouched.

**Manual browser check (confirmed by user, 2026-12-23):**
- [x] Excel icon -> `.xls` downloaded; matrix page stays visible; icons remain visible.
- [x] Mail icon (SMTP not configured, as in this env) -> alert "SMTP host not properly configured!" - no download, no silent no-op.
- [ ] Mail icon (SMTP configured) -> "Spreadsheet sent by mail: mail sent to <addr>" (untestable in this env; success path covered by code-level verification below).

**Backend code-level verification (executed 2026-12-23):** the committed `createSpreadsheet()` + `spreadsheetMailJsonResponse()` were extracted verbatim and driven through 4 scenarios in an isolated PHP runner (stubs for config/lang/spreadsheet/mail):
- Mail, `smtp_host = [smtp_host_not_configured]` -> `{"ok":false,"msg":"SMTP host not properly configured!"}`, `email_send_wrapper` not called.
- Mail, SMTP ok but user has no email address -> `{"ok":false,"msg":"Email for this user is not specified, "}`, no send.
- Mail, SMTP ok + recipient -> `email_send_wrapper` called, `{"ok":true,"msg":"mail sent to user@example.com"}`.
- Excel (`getSpreadsheetBy='download'`) -> `downloadXls()` called with a generated file, mail path untouched.
Routing also confirmed: `sendSpreadSheetByMail_x` -> `email`, `exportSpreadSheet_x` -> `download` (`displayMgr.php::initArgsForReports`).
