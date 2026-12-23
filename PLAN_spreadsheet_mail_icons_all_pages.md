# Plan — Spreadsheet/Mail icon audit across all report pages

**Date:** 2026-12-23
**Scope:** every page that carries the Excel-export icon and/or the send-by-mail icon.
**Context:** the Test Result Matrix (`resultsTC`) icons were fixed in commit `6d06b8bf9` (fetch-based template handler + JSON mail feedback, see `PLAN_fix_resultsTC_excel_mail_icons.md`). This plan documents what the same icons look like **everywhere else**, what is broken or divergent, and the actions to make the behavior uniform.

**Scope note (2026-12-23):** the **dashio theme is being deprecated** — all template changes below target `gui/templates/adminlte4/` only. dashio copies are left as-is (they keep working through their existing native/Pattern-B behavior until the theme is removed).

---

## 1. Complete inventory (verified by repo sweep, 2026-12-23)

Two themes carry report templates: `gui/templates/adminlte4/results/` and `gui/templates/dashio/results/` (no other theme defines these pages; `custom/` holds only test-case templates). A repo-wide sweep for `exportSpreadSheet | sendSpreadSheetByMail | reportByMail | sendByEmail | avoidPageRefreshWhenSendindMail` found exactly the 12 templates below.

| # | Page (report) | Template (both themes) | Excel icon | Mail icon | Icon routing on submit | Current state |
|---|---|---|---|---|---|---|
| 1 | Test Result Matrix | `resultsTC.tpl` | `exportSpreadSheet` (image) | `sendSpreadSheetByMail` (image) | one form; `name_x`/`name_y` of clicked icon | **adminlte4: FIXED** (fetch JS + JSON backend, `6d06b8bf9`). **dashio: out of scope** (theme being deprecated; still the old iframe form). |
| 2 | Never Run by Platform | `neverRunByPP.tpl` | `exportSpreadSheet` (image) | `sendSpreadSheetByMail` (image) | one form, `target="avoidPageRefreshWhenSendindMail"`, hidden iframe | Pattern A (see 2.1). Native submit → mail **works but no feedback**; download navigates to `.xls`. |
| 3 | Results by Status | `resultsByStatus.tpl` | `exportSpreadSheet` (image) | `sendSpreadSheetByMail` (image) | one form + hidden iframe, same as #2 | Pattern A. Same behavior as #2. |
| 4 | Results by Test Suite | `resultsByTSuite.tpl` | `exportSpreadSheet` (image) | `reportByMail` (image, **separate form** with hidden `sendByEmail=1`) | two forms, separate actions | Pattern B (see 2.2). **Latent bug:** backend action URLs point at `resultsGeneral.php` (see 2.3). |
| 5 | Results General (by Build) | `resultsGeneral.tpl` | `exportSpreadSheet` (image) | `reportByMail` (image, separate form) | two forms | Pattern B. Correct. |
| 6 | Execution Timeline Stats | `execTimelineStats.tpl` | `exportSpreadSheet` (image) | `reportByMail` (image, separate form) | two forms | Pattern B. Correct. |
| 7 | Test Result Matrix (flat) | `resultsTCFlatLauncher.tpl` | — none in template | — none | n/a | `resultsTCFlat.php` has a download-only `createSpreadsheet()` (no mail branch). Export icon absent by design? (see 2.4) |
| 8 | Absolute Latest Matrix | `resultsTCAbsoluteLatest.php` | — no template in repo | — no template | n/a | Backend-only dead mail branch (see 2.5). |

All of #2–#6 exist in **both** themes and the two theme copies are byte-identical in the icon/form regions. **Only the adminlte4 copies are in scope** (dashio is being deprecated).

### 1.1 Why the icons work (or don't) at the protocol level

* Native `<input type=image>` submit: the browser includes `name_x` / `name_y` of the clicked button in the POST body. That is how the backend chooses the action:
  * `resultsTC.php` / `resultsByStatus.php` / `resultsTCAbsoluteLatest.php`: `sendSpreadSheetByMail_x` → `getSpreadsheetBy='email'`, else `exportSpreadSheet_x` → `'download'`.
  * `neverRunByPP.php`: identical, via `$cx = 'sendSpreadSheetByMail_x'` (lines 194-199).
  * Pattern B pages (`resultsGeneral`, `execTimelineStats`, `resultsByTSuite`): the hidden `sendByEmail=1` field → `$args->format = FORMAT_MAIL_HTML` (`displayMgr.php:93`, `resultsGeneral.php:208`); the spreadsheet form uses `format=FORMAT_XLS&spreadsheet=1`.
* **Therefore the native (Pattern A) forms are *not* mis-routed** — clicking the mail icon does send the email. The defects are UX/feedback, plus one latent routing-URL bug (#4), plus the Phase-1 *JS* variant of `resultsTC` (which used `form.submit()` with no submitter and *was* mis-routed; that is the bug already fixed in `6d06b8bf9`).

---

## 2. Findings

### 2.1 Pattern A (one form + hidden iframe) — `neverRunByPP`, `resultsByStatus`, and old `resultsTC` (dashio copy out of scope)

Front-end:
```html
<form ... METHOD="POST" target="avoidPageRefreshWhenSendindMail" action="...">
  <input type="image" name="exportSpreadSheet" ...>
  <input type="image" name="sendSpreadSheetByMail" ...>
</form>
<iframe name="avoidPageRefreshWhenSendindMail" style="display:none;"></iframe>
```

Behavior today:
* **Excel icon** → whole form POSTs, `getSpreadsheetBy='download'`, `downloadXls()` sends the `.xls` **to the hidden iframe** (`target=`). Browser downloads the file; page stays. *Works, no feedback* (fine).
* **Mail icon** → `getSpreadsheetBy='email'`. Backend (`neverRunByPP.php:456-472`, `resultsByStatus.php:808-823`):
  * `email_send_wrapper(... 'exit_on_error' => true ...)`;
  * on **success**: nothing is sent back → the hidden iframe goes blank. User sees **no confirmation at all** (silent success).
  * on **SMTP-unconfigured**: `email_send()` returns `$op` without erroring (it only `exit`s when `Send()` throws), so the response is a **200 with empty body** → silent no-op.
  * on **send failure**: `exit_on_error=true` → `echo "PROBLEMS SENDING MAIL TO: ..."` + `exit` — plain text is written **into the hidden iframe**, which the user never sees → silent failure.
* **dashio `resultsTC.tpl`**: still the *pre-fix* variant of this exact pattern (form `target="avoidPageRefreshWhenSendindMail"`, iframe at line 82, no fetch JS); its mail icon ends up **silent** against the now-JSON backend. **Out of scope** — the dashio theme is being deprecated and will be removed rather than synced.

### 2.2 Pattern B (two forms + hidden `sendByEmail` + `FORMAT_MAIL_HTML`) — `resultsGeneral`, `execTimelineStats`, `resultsByTSuite` (adminlte4 in scope; dashio copies out of scope)

Front-end: two independent POST forms; mail form posts to `{$gui->actionSendMail}` (`format=FORMAT_MAIL_HTML`), spreadsheet form to `{$gui->actionSpreadsheet}` (`format=FORMAT_XLS&spreadsheet=1`). No iframe, no JS.

Behavior today:
* **Excel icon** → `downloadXls()` → download. Fine.
* **Mail icon** → `displayReport(... FORMAT_MAIL_HTML ...)` → `generateHtmlEmail()` sends the report **as an HTML email body** (different artifact than Pattern A's `.xls` attachment), then:
  * `resultsGeneral.tpl` is the special-cased branch (`displayMgr.php:162-168`): re-renders the page with a `mailFeedBack` message ("mail sent to …" / "Warning: Problems sending mail…").
  * `execTimelineStats` / `resultsByTSuite` hit the `default` branch → the browser **navigates** to `feedback/emailSent.tpl` (full page leave, then user must go back).
* Success/failure **is visible** (unlike Pattern A), and `generateHtmlEmail` guards empty recipient (`displayMgr.php:121`) — but the feedback UX is inconsistent (inline for General, page-leave for the other two).
* Note: Pattern B sends an **HTML report email** (no attachment); Pattern A sends an **.xls attachment** with subject-only body. Users get different artifacts per page.

### 2.3 Latent bug — `resultsByTSuite` action URLs point to `resultsGeneral.php`

`lib/results/resultsByTSuite.php:152-160`:
```php
$gui->actionSendMail = $gui->basehref . "lib/results/resultsGeneral.php?format=" . FORMAT_MAIL_HTML . ...
$gui->actionSpreadsheet = $gui->basehref . "lib/results/resultsGeneral.php?format=" . FORMAT_XLS . "&spreadsheet=1" . ...
```
Both icons on the *Results by Test Suite* page actually run the **General (by Build)** report: mail sends the General report HTML, and the Excel icon downloads the **General** spreadsheet instead of the suite report. (Suspected copy/paste from `resultsGeneral.php:267-275`.) The suite page's own `createSpreadsheet()` is therefore only reachable if the URL were corrected.

### 2.4 `resultsTCFlat` — export path exists in backend, no icon in template

`resultsTCFlat.php:296` `createSpreadsheet($gui,$args)` builds and `downloadXls()` a flat matrix (no mail branch, no `getSpreadsheetBy`). The launcher template `resultsTCFlatLauncher.tpl` contains **no** export icon, so the download path is currently unreachable from the GUI. Decide: add the icon (download-only, no mail) or document as intentional.

### 2.5 `resultsTCAbsoluteLatest` — dead mail branch

`resultsTCAbsoluteLatest.php:407-426` contains the classic Pattern A email branch (`exit_on_error=true`, `exit()`), and `:92-95` reads the `*_x` fields — but `templateConfiguration()` (`common.php:756-772`) resolves its template to `resultsTCAbsoluteLatest.tpl`, which **does not exist** in either theme (only `resultsTCLauncher.tpl` / `resultsTCFlatLauncher.tpl` are present). The report is reachable via `lnl.php` (`cfg/reports.cfg.php:137-143`) but can't render its matrix page. The mail/export code is dead.

### 2.6 Repeated backend block

The Pattern A email branch is copy-pasted with `exit_on_error=true` + bare `exit()` in **four** places: `resultsTC.php` (already improved), `neverRunByPP.php:456-472`, `resultsByStatus.php:808-823`, `resultsTCAbsoluteLatest.php:407-426`. The same four language strings (`stmp_host_unconfigured`, `error_sendreport_no_email_credentials`, `mail_sent_to`, `send_mail_ko`) are reused — they exist in all locales.

---

## 3. Proposed actions

Priority order; each step is independently shippable.

### Step 1 (P0) — ~~sync the dashio `resultsTC` template~~ — **DROPPED**
* The dashio theme is being deprecated, so `gui/templates/dashio/results/resultsTC.tpl` is **out of scope** (leave as-is). Its silent-mail leftover (see 2.1) disappears with the theme. No PHP change was needed or made.

### Step 2 (P1) — extract a shared backend mail helper, then apply to Pattern A pages
*(was Step 2; Step 1 dropped)*
* Move the mail logic out of each `createSpreadsheet()`. Suggested home: `lib/results/displayMgr.php` (already required by all four backends) — or a new `lib/results/spreadsheetMail.php`:
  ```php
  function spreadsheetMailSendAndRespond($gui, $args, $tmpfname, $prefix) {
    // pre-checks: smtp_host blank/'[smtp_host_not_configured]' -> stmp_host_unconfigured
    //             blank $args->user->emailAddress          -> error_sendreport_no_email_credentials
    // email_send_wrapper(..., 'exit_on_error'=>false) inside try/catch -> send_mail_ko . $e->getMessage()
    // success -> sprintf(lang_get('mail_sent_to'), $toAddress)
    // @unlink($tmpfname); then:
    //   flush ob_*; header('Content-Type: application/json; charset=utf-8');
    //   echo json_encode(['ok'=>..., 'msg'=>...]); exit();
  }
  ```
* Refactor `resultsTC.php` to call it (removes the current local `spreadsheetMailJsonResponse()` + inline pre-checks; behavior identical).
* Apply to `neverRunByPP.php` (replace 456-472) and `resultsByStatus.php` (replace 808-823). `resultsTCAbsoluteLatest.php` left as-is (see Step 6).
* Verify each with the isolated 4-scenario runner used for `resultsTC` (SMTP-unset / no-recipient / OK-SMTP / download) — all must emit the same JSON shapes.

### Step 3 (P1) — front-end: fetch handler for Pattern A pages + shared template include
* Create a shared Smarty include: `gui/templates/adminlte4/results/include/spreadsheet_mail_action.inc.tpl` holding the `{literal}` fetch handler from the fixed adminlte4 `resultsTC.tpl`, parameterized by `{$formId}` / icon element ids.
* In `neverRunByPP.tpl` and `resultsByStatus.tpl` (adminlte4 only):
  * remove `target="avoidPageRefreshWhenSendindMail"` from the form and delete the hidden iframe;
  * keep the optional `platSet[]`/`build_set` selects (they remain normal form fields, cloned by `FormData`);
  * add the shared fetch include; wire `exportSpreadSheet` → blob download, `sendSpreadSheetByMail` → JSON alert.
* Result: mail gets visible feedback (same alerts as resultsTC), Excel download unchanged, page never navigates.

### Step 4 (P1) — fix `resultsByTSuite` action URLs (2.3)
* `lib/results/resultsByTSuite.php:152-160`: point `actionSendMail` / `actionSpreadsheet` at `lib/results/resultsByTSuite.php` (its own `createSpreadsheet()` at line 176 already exists).
* Regression-check: suite page mail now sends the *suite* report HTML; Excel icon downloads the *suite* spreadsheet.

### Step 5 (P2, optional) — bring Pattern B to the same UX
Pattern B is functional; convert only if consistent UX is wanted:
* `resultsGeneral`, `execTimelineStats`, `resultsByTSuite` (adminlte4 only): replace the mail form POST with a fetch of the existing `actionSendMail` URL; have the `FORMAT_MAIL_HTML` path return JSON instead of rendering `emailSent.tpl` / the special-cased inline block (i.e., `displayReport()`/`generateHtmlEmail()` gains a `json=1` mode reusing the same helper as Step 2); show the result via `alert()`.
* Decisions needed: (a) keep sending an HTML-report email (Pattern B) or switch to the `.xls` attachment (Pattern A) for uniform artifacts; (b) whether the `emailSent.tpl` navigation is relied upon by any workflow.
* If left as-is: at minimum unify the feedback (make `execTimelineStats`/`resultsByTSuite` use the inline `mailFeedBack` branch instead of page-leave to `emailSent.tpl`).

### Step 6 (P2) — clean up dead code
* `resultsTCAbsoluteLatest.php`: either create the missing `resultsTCAbsoluteLatest.tpl` (then bring it into line with Steps 2-3) or remove the dead `createSpreadsheet()` email branch + `_x` routing and the report entry in `cfg/reports.cfg.php`. Decide with the product owner which is intended.
* `resultsTCFlat.php`: add a download-only export icon to `resultsTCFlatLauncher.tpl` (reuse Step 3's include with mail disabled) if the flat matrix export is wanted in the GUI; otherwise document the omission.

### Step 7 — QA checklist (manual, adminlte4 theme)
For each of `resultsTC`, `neverRunByPP`, `resultsByStatus` (and after Step 4/5: `resultsByTSuite`, `resultsGeneral`, `execTimelineStats`):
1. Excel icon → real `.xls` downloaded (server filename), page + both icons stay visible.
2. Mail icon, SMTP unset → alert "SMTP host not properly configured!" — no download, no silent no-op.
3. Mail icon, SMTP ok + user email → alert "mail sent to <addr>"; mail arrives with `.xls` (Pattern A) / HTML body (Pattern B, until Step 5 decision).
4. Mail icon, user has no email address → "Email for this user is not specified" alert.
5. Page never navigates; matrix remains after each action (the whole point of dropping the iframe).
6. `php -l` on touched PHP; `node --check` on extracted template JS; confirm no leftover `avoidPageRefreshWhenSendindMail` references.

---

## 4. Non-goals / notes
* **dashio theme is being deprecated — out of scope.** No template changes under `gui/templates/dashio/`; the dashio `resultsTC` silent-mail leftover (see 2.1) is accepted and removed with the theme. Backend fixes (Steps 2, 4) are theme-agnostic PHP and apply regardless.
* No change to report data/content, `downloadXls()` filename scheme, or `lnl.php` direct links.
* `lib/functions/common.php` (`downloadXls` PhpSpreadsheet aliases) already landed in `6d06b8bf9` and serves all pages.
* Pattern A `platSet[]` multi-select (neverRunByPP) must keep working through the fetch path (`FormData` handles arrays natively; the server's `R_PARAMS` for `platSet` stays untouched).
* `email_sent`/`emailSent.tpl` templates stay as-is unless Step 5 is executed.

---

## 5. ACTUALS (2026-12-23) — shipped, verified, and remaining

### 5.1 What landed

**Commit `81c9e2d56` — backend shared mail helper (Pattern A):**
* New `lib/results/spreadsheetMail.php`: `spreadsheetMailSendAndRespond($gui,$args,$tmpfname,$prefix)` (pre-checks SMTP host + recipient, `email_send_wrapper(... exit_on_error=false)` in try/catch, success/failure message) and `spreadsheetMailJsonResponse(&$op)` (flushes output buffers, `Content-Type: application/json`, echoes `{"ok":...,"msg":...}`, `exit()`).
* Applied to `neverRunByPP.php` and `resultsByStatus.php` (replaced the old `exit_on_error=true` + bare `exit()` blocks from 2.1/2.6).
* Fixed `resultsByTSuite.php` action URLs (2.3): `actionSendMail` / `actionSpreadsheet` now point at `resultsByTSuite.php`, not `resultsGeneral.php`.

**Commit `1145864fe` — front-end fetch handler (Pattern A):**
* New shared include `gui/templates/adminlte4/results/include/spreadsheetMailAction.inc.tpl` (the `{literal}` `fetch()` handler, parameterized by form id + icon ids). Clones the form `FormData` and appends the *clicked* icon's `name_x`/`name_y` coordinate fields, so the backend's `_x`-based routing works under `fetch`.
* Wired into `neverRunByPP.tpl` and `resultsByStatus.tpl` (adminlte4): removed `target="avoidPageRefreshWhenSendindMail"` and the hidden iframe. Excel → blob download via a temp `<a download>` (server `Content-Disposition` filename); Mail → JSON → `alert()`. Page never navigates, icons never hidden.

**Uncommitted hardening (this change, 6 files):**
* `lib/results/neverRunByPP.php`:
  * `buildMatrix($dataSet, &$args, $options, $platforms, $cfSet)` → reordered to `buildMatrix($dataSet, &$args, $platforms, $options, $cfSet)` so a required-by-value parameter is not preceded by one with a default (PHP 8.0 deprecation that was prepended as text to the `.xls`/JSON body).
  * `array_flip($argsObj->platSet)` guarded with `is_null(...)` (a `null` `platSet` otherwise triggered `array_flip(null)`).
  * `createSpreadsheet()`: empty-dataset guard — `is_null($gui->dataSet)` now answers the GUI with a localized `no_spreadsheet_data` JSON message instead of a `count(null)` TypeError (PHP 8). Uses a `stdClass` `$op` because `spreadsheetMailJsonResponse()` reads object props.
* `lib/results/resultsByStatus.php`: same `buildMatrix()` parameter reorder + same empty-dataset guard in its `createSpreadsheet()`.
* `locale/{en_US,en_GB,de_DE,cs_CZ}/strings.txt`: added `$TLS_no_spreadsheet_data`. English (en_US/en_GB) + German (de_DE) are fully translated; **cs_CZ carries the English message as an untranslated placeholder** (TestLink convention for unfilled locale entries).

### 5.2 Verification (real HTTP e2e, MySQL `localhost:3307` / `testlink20`)

Seeded a platform-linked test case, then drove both icons per page over HTTP with an API key:

| Page | Excel icon | Mail icon (SMTP unset) |
|---|---|---|
| `resultsTC` | real OLE2 `.xls` | `{"ok":false,"msg":"SMTP host not properly configured!"}` |
| `resultsByStatus` | clean `.xls` (5120 B) | JSON; empty dataset → localized `no_spreadsheet_data` JSON (no TypeError) |
| `neverRunByPP` | clean `.xls` (4608 B, OLE2, **no deprecation text in body**) | JSON (same as above) |
| `resultsByTSuite` | suite spreadsheet (URL fixed) | suite report HTML mail |

* **Bug 2 (mail icon downloaded the file) is gone** — every mail icon returns `Content-Type: application/json` and no attachment.
* **Deprecation no longer corrupts output** — export `.xls` bodies are clean (buildMatrix parameter reorder).
* **Empty report no longer fatals** — returns a localized message (new guard).
* `php -l` clean on both backends; template JS `node --check` clean.
* All seeded rows removed and `script_key`s cleared; `platforms` restored to 3 rows, `testplan_platforms` to 0, `testplan_tcversions id=4` platform back to 0.

### 5.3 Remaining (not done)

* **Manual browser check** — the Browser Agent Bridge was unresponsive, so the in-browser flow (Excel icon → `.xls` with matrix + icons still visible; Mail icon → alert) was verified at the HTTP/protocol level only, not by clicking. Re-run the Step 7 QA checklist once the bridge is up.
* **Step 5** (Pattern B JSON UX) and **Step 6** (dead-code cleanup: `resultsTCAbsoluteLatest.php`, `resultsTCFlat`) are still open P2/optional items.
* SMTP is **not configured** in this environment (`[smtp_host_not_configured]`), so the mail icon correctly surfaces "SMTP host not properly configured!" rather than delivering; a real-delivery test needs a configured SMTP relay.
