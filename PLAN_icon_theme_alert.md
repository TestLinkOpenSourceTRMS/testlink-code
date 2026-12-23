# Plan — Theme-standard alert for the icon feedback (replace native `alert()`)

**Scope.** The Excel / Mail spreadsheet icons on the Pattern-A report pages currently
show their feedback with the **native browser `alert()`** (e.g. `alert('SMTP host not
properly configured!')`). This looks nothing like the rest of the AdminLTE4 GUI. This
plan replaces those native alerts with the **AdminLTE4 theme-standard dialog**, so the
"email config not OK" message (and the export / mail feedback in general) is shown in
the same style as the rest of the application.

**Branch:** `2.0.0.20261223-migration-to-phpoffice-phpspreadsheet`
**Theme:** `adminlte4` (`$tlCfg->theme = 'adminlte4'`, config.inc.php:131)

---

## 1. Background — what the theme offers for alerts (verified in this tree)

| Mechanism | How it's loaded | Count in adminlte4 | Notes |
|-----------|-----------------|--------------------|-------|
| **`TLDialog.alert(title, msg)`** | `{include file="inc_tl_dialogs.tpl"}` → loads `gui/javascript/tl_dialogs.js` | 4 usages | **The theme's own native dialog.** Bootstrap 5 modal markup, styled by `adminlte.min.css`. Has a self-contained "lite" fallback. |
| `bootbox.alert(msg)` | per-page `<script src="{$basehref}third_party/bootbox/bootbox.all.min.js">` | 18 usages | Most common, but a third-party lib, and each page must add its own `<script>` tag. |
| `<div class="alert alert-{success|danger}">` | Bootstrap CSS only | 6 usages | For **server-rendered** one-shot notices (e.g. `codeTrackerEdit.tpl`), not JS-triggered after a `fetch`. |

**Decision: use `TLDialog.alert(title, msg)`** (the include `inc_tl_dialogs.tpl`
describes itself as "native AdminLTE4 / Bootstrap 5 dialogs"). Rationale:
- It is the theme's first-party dialog, not a third-party dependency.
- It is **guarded** (`{if guard_header_smarty(...)}`) and idempotent — safe to include
  on a page that already includes it.
- It needs no per-page `<script>` bootstrap of a third-party lib.
- On pages that also load Ext JS it can transparently forward to `Ext.Msg` if
  `TL_NATIVE_DIALOGS` is disabled, so it respects the existing rollback switch.

### How `TLDialog.alert` renders (from `gui/javascript/tl_dialogs.js`)
- `alert(title, msg, fn, scope)` → `useNative()` path → Bootstrap 5 modal
  (`modal fade tl-dialog`, `modal-header`/`modal-body`, an `OK` button labelled
  `labels.ok`).
- **Labels:** `var labels = { ok: 'OK', ... }` defaults (line 41); the include
  re-labels them from `lang_get('btn_ok')` etc. via `TLDialog.setLabels({...})`, so the
  OK button is localized.
- **Dependency handling (important):** the modal CSS comes from
  `adminlte.min.css` (loaded by `inc_head.tpl`, so it is present on report pages).
  The modal *behaviour* uses `window.bootstrap.Modal` **if** the Bootstrap 5 JS bundle
  is loaded; otherwise `tl_dialogs.js` falls back to its **`presentLite()`** builder,
  which builds the same modal DOM and shows it with the `show`/`in` classes and its own
  Esc/backdrop handling — i.e. it works on report pages that load AdminLTE 4 CSS but
  not the BS5 JS bundle. Either way the dialog is styled by the theme CSS.
- **Rollback switch:** `define('TL_NATIVE_DIALOGS', false)` in
  `custom_config.inc.php` makes `TLDialog` forward to `Ext.Msg` (requires Ext JS).

> Consequence: on the report pages the feedback will appear as a **theme-styled modal
> dialog** (header + message + OK), not a browser `alert()` box. This is the
> "standard alert of the theme adminlte4" the request asks for.

---

## 2. Current state (verified, before change)

Native `alert()` calls that must be converted:

**Shared include — `gui/templates/adminlte4/results/include/spreadsheetMailAction.inc.tpl`**
(used by `neverRunByPP.tpl` and `resultsByStatus.tpl`) — **LF line endings**:
- L82  `.catch(... { alert('Spreadsheet export failed: ' + err.message); })`
- L98  `alert('Spreadsheet sent by mail: ' + (data.msg || 'ok'));`
- L100 `alert((data && data.msg) ? data.msg : 'Mail could not be sent.');`
- L103 `.catch(... { alert('Mail action failed: ' + err.message); })`

**Inline handler — `gui/templates/adminlte4/results/resultsTC.tpl`** (Test Result
Matrix) — **CRLF line endings**:
- L139, L155, L157, L160 (same four shapes)

Localized messages already produced by the backend (these are the "email config not
OK" strings that get surfaced):
- `lang_get('stmp_host_unconfigured')` → "SMTP host not properly configured!"
- `lang_get('error_sendreport_no_email_credentials')` → no-recipient case
- `lang_get('mail_sent_to')` → success ("…sent to %s")
- empty-dataset guard (`stmp_report_empty_dataset`)

The `warning`/`info` **titles** exist in the locale (`$TLS_warning = "Warning"`;
`info` is used across the theme).

---

## 3. Target design

Add a small, theme-aware helper **inside each handler** (kept local so the change stays
contained to the icon JS and doesn't touch shared app JS):

```js
// Show feedback using the AdminLTE4 theme dialog (TLDialog), with a graceful
// fallback so the feedback is never lost. msg may contain no HTML; escape it.
function showNotice(title, msg) {
  var text = String(msg == null ? '' : msg);
  if (typeof window.TLDialog === 'function' ||
      (window.TLDialog && typeof window.TLDialog.alert === 'function')) {
    window.TLDialog.alert(title, text);            // theme-standard dialog
  } else if (typeof window.bootbox !== 'undefined' && window.bootbox.alert) {
    window.bootbox.alert(text);                      // secondary theme mechanism
  } else {
    window.alert(text);                              // last-resort (should not happen)
  }
}
```

Then replace each native `alert(...)`:

| Current | Replacement |
|---------|-------------|
| `alert('Spreadsheet export failed: ' + err.message)` | `showNotice(tWarn, 'Spreadsheet export failed: ' + err.message)` |
| `alert('Spreadsheet sent by mail: ' + (data.msg \|\| 'ok'))` | `showNotice(tInfo, 'Spreadsheet sent by mail: ' + (data.msg \|\| 'ok'))` |
| `alert((data && data.msg) ? data.msg : 'Mail could not be sent.')` | `showNotice(tWarn, (data && data.msg) ? data.msg : 'Mail could not be sent.')` |
| `alert('Mail action failed: ' + err.message)` | `showNotice(tWarn, 'Mail action failed: ' + err.message)` |

where the titles are passed in as Smarty vars and exposed to JS:

```
var tWarn = "{$title_warning|escape:'javascript'}";
var tInfo = "{$title_info|escape:'javascript'}";
```

- **Title choice:** `warning` for all error / not-OK cases (including
  "SMTP host not properly configured!" and "Mail could not be sent."), `info` for the
  success case ("sent to …"). This matches the theme's use of `warning`/`info` labels.
- **`data.msg` is trusted, localized server output** (it comes from our own
  `lang_get`/`sprintf`), so passing it straight to the dialog body is consistent with
  how the backend already emits it. The *client-constructed* strings are plain text.

---

## 4. Files to change (4) and exact edits

### 4.1 `gui/templates/adminlte4/results/include/spreadsheetMailAction.inc.tpl` (LF)
1. At the top of the `<script>` block (next to the existing `__smaFormId` /
   `__smaFallbackFname` vars), add the two title vars and the `showNotice()` helper.
2. Replace the four `alert(...)` calls (L82, L98, L100, L103) with `showNotice(...)`.
3. Extend the header comment's "Include with" to pass the titles (or set sensible
   defaults inside the helper if the vars are empty — see 4.4).

Because `showNotice` already falls back, the include does **not strictly need**
`inc_tl_dialogs.tpl` to be present, but to actually *use* the theme dialog the page
must load it (step 4.2/4.3). The fallback keeps the page safe if it isn't.

### 4.2 `gui/templates/adminlte4/results/neverRunByPP.tpl`
Add the theme-dialog include so `TLDialog` is available (and localized). Place it
near the other shared includes / just before the handler include:
```
{include file="include/inc_tl_dialogs.tpl"}
```
(Confirm the exact relative form — sibling includes in this tree use the
`results/...` form resolved from the template root; `inc_tl_dialogs.tpl` lives in
`adminlte4/include/`, so the include path is `include/inc_tl_dialogs.tpl`.)

### 4.3 `gui/templates/adminlte4/results/resultsByStatus.tpl`
Same as 4.2.

### 4.4 `gui/templates/adminlte4/results/resultsTC.tpl` (CRLF)
1. Add `{include file="include/inc_tl_dialogs.tpl"}` (CRLF).
2. In its inline handler: add the same two title vars + `showNotice()` helper and
   replace its four `alert(...)` calls (L139, L155, L157, L160) with `showNotice(...)`.

**Title values without a `{lang_get}` in the handler:** the simplest robust approach is
to set the two titles from the locale in the *including* template and pass them in,
defaulting inside the helper when absent:
```
var tWarn = "{$title_warning|escape:'javascript'}";  // e.g. lang_get('warning')
var tInfo = "{$title_info|escape:'javascript'}";     // e.g. lang_get('info')
```
If a page doesn't assign `$title_warning`/`$title_info`, the helper falls back to the
localized defaults by using Smarty's `default` modifier at assignment:
```
var tWarn = "{$title_warning|default:'Warning'|escape:'javascript'}";
var tInfo = "{$title_info|default:'Info'|escape:'javascript'}";
```
(Preferred: assign the real localized strings once per page via `{lang_get var=...}`
so it is fully localized; the `default:` keeps the include self-sufficient.)

---

## 5. Line-ending hazard (do not corrupt files)

- `spreadsheetMailAction.inc.tpl` is **LF-only** (CRLF=0).
- `resultsTC.tpl` is **CRLF** (168/168).
- `neverRunByPP.tpl` / `resultsByStatus.tpl`: verify before editing.

The `edit` tool can fail on CRLF/LF mismatch (seen earlier in this project). For
multi-line or ambiguous regions, apply edits with an exact byte match (e.g. a throwaway
node script doing `\r\n`-joined replacements), then delete the script. Keep LF files LF
and CRLF files CRLF.

---

## 6. Verification

1. **JS syntax:** extract each modified `<script>` block and run `node --check`.
2. **php -l / Smarty compile:** no PHP changes here, but re-load each page to force a
   clean Smarty recompile (templates_c).
3. **Browser e2e** (Browser Agent Bridge), per page (resultsTC, resultsByStatus
   `type=b`, neverRunByPP):
   - Mail icon with **SMTP not configured** (current env) → a **theme-styled dialog**
     titled *Warning* showing "SMTP host not properly configured!", **not** a native
     browser `alert()`. Matrix + icons stay visible; no download.
   - Mail icon with SMTP **configured** (temp local sink, as done before) → *Info*
     dialog "…sent to X", and the sink captures the message.
   - Excel icon → `.xls` downloads; page unchanged.
   - Confirm the dialog shows the **localized OK** button and Esc/backdrop dismiss it.
   - Confirm the `TLDialog` **lite fallback** path (no BS5 JS) still renders the
     dialog on these report pages (this is the expected path here).
4. **Rollback check:** with `define('TL_NATIVE_DIALOGS', false)` and Ext JS present,
   confirm it forwards to `Ext.Msg` (no crash).
5. **UI-lint guardrail:** run the adminlte4 UI lint; no rule may go up vs baseline
   (the change is JS-only, so it should be neutral).

---

## 7. Out of scope
- Changing the backend JSON contract (`{ok, msg}`) — unchanged.
- Converting other unrelated native `alert()`s elsewhere in the theme.
- Pattern-B report pages (not part of the shared include).

---

## 8. Open decision (pick before implementing)
- **A (recommended):** `TLDialog.alert(title, msg)` via `{include file="include/inc_tl_dialogs.tpl"}` — theme-native, localized, no third-party lib.
- **B:** `bootbox.alert(msg)` — most-used in the theme but adds a per-page `<script>` for a third-party lib and has no title.

Default to **A** unless a page already depends on bootbox and not on the dialogs
include; in that case B is acceptable for that page for consistency.
