# TLDialog: native dialogs for the adminlte4 template

`TLDialog` (file `gui/javascript/tl_dialogs.js`) replaces the Ext JS message boxes (`Ext.Msg.alert / confirm / prompt / wait`) with Bootstrap 5 modals styled by AdminLTE 4. It keeps the **same arguments and the same callback contract as Ext**, so migrating a call is a rename.

Scope: only `gui/templates/adminlte4`. The `dashio` template is unchanged and still uses Ext.

---

## 1. Quick start

Add the include once in the page head, after `inc_head.tpl`. Pages that already include `inc_del_onclick.tpl` get it automatically.

```smarty
{include file="inc_tl_dialogs.tpl"}
```

Then use it in JavaScript:

```js
TLDialog.confirm('Remove keyword', 'Really remove keyword KW_X?', function (btn) {
  if (btn == 'yes') {
    // do the work
  }
});
```

Rule of thumb: **a template that calls `TLDialog` must include either `inc_del_onclick.tpl` or `inc_tl_dialogs.tpl`.** Without one of them the page throws `TLDialog is not defined`. The include is guarded, so including it twice is harmless.

---

## 2. API

| Call | Callback `fn(btn, text)` receives | Closed with X / Esc / backdrop |
|---|---|---|
| `TLDialog.alert(title, msg, fn, scope)` | `'ok'` | `'ok'` |
| `TLDialog.confirm(title, msg, fn, scope)` | `'yes'` or `'no'` | `'cancel'` |
| `TLDialog.prompt(title, msg, fn, scope, multiline, value)` | `'ok'` + `text`, or `'cancel'` | `'cancel'` |
| `TLDialog.wait(msg, title)` | no callback; returns a handle | not dismissible |
| `TLDialog.setLabels({yes, no, ok, cancel, close, wait})` | sets button texts | |
| `TLDialog.isOpen()` | `true` while a dialog is on screen | |
| `TLDialog.loginModal(options)` | used by `Ext.ux.requireSessionAndSubmit` (see 5) | not dismissible |

Handle returned by every call: `hide()`, `update(msg)` (also `updateText`), `isOpen()`.

Behaviour you can rely on:
- The callback runs **once, after the dialog is closed**.
- Only test for `'yes'` or `'ok'`. Never treat anything else as consent. (All current callers do this.)
- Only **one dialog is on screen at a time**. A second call is queued and shown when the first closes (Ext had a single box too).
- If the callback throws, the next queued dialog is still shown.
- Focus returns to the element that had it before the dialog opened.

### Wait dialog

```js
var progress = TLDialog.wait('Please wait ...');
// ... Ajax call ...
progress.hide();
```

---

## 3. Text is HTML, exactly like Ext

`title` and `msg` are inserted **as HTML**. This file adds no escaping and removes none. If the text can contain user input, escape it in the caller, as the helpers in `inc_del_onclick.tpl` do:

```js
TLDialog.alert(escapeHTML(title), escapeHTML(msg));   // alert_message()
TLDialog.alert(title, msg);                           // alert_message_html(): trusted HTML only
```

`escapeHTML()` comes from `inc_del_onclick.tpl`. Do not call `title.escapeHTML()`; that is a Prototype method and it does not exist here.

---

## 4. Smarty gotchas

- `{` followed by a letter starts a Smarty tag. An object literal such as `{yes: 'x'}` inside a `.tpl` must be written with `{ldelim}yes: 'x'{rdelim}` or placed inside `{literal}...{/literal}`.
- Template files in this repo use CRLF line endings. Keep them when you edit.

---

## 5. Re-login dialog

`Ext.ux.requireSessionAndSubmit(form)` (`gui/javascript/ext_extensions.js`) checks the session through `login.php?action=ajaxcheck`. If it expired, it shows `TLDialog.loginModal(...)`:
- the server text is shown **inside** the dialog (no second message box);
- the dialog cannot be dismissed; after a correct login it closes and the original form is submitted once;
- if `TLDialog` is not loaded (dashio) or the rollback flag is set, the original Ext window is used.

---

## 6. Rollback and fallbacks

| Situation | Result |
|---|---|
| `define('TL_NATIVE_DIALOGS', false);` in `custom_config.inc.php` | every `TLDialog.*` call is forwarded to `Ext.Msg.*` (Ext must be loaded by the page) |
| The Bootstrap modal CSS is missing on a page | that call is forwarded to Ext |
| `window.bootstrap.Modal` exists (frame pages) | the Bootstrap 5 modal is used |
| it does not exist (most leaf pages, Bootstrap 3 JS) | a small built-in driver shows the same markup; Bootstrap 3 jQuery plugins are not touched |

Do not load the Bootstrap 5 bundle on leaf pages just for dialogs: it would replace `$.fn.modal`, `tooltip` and `dropdown` used by the Bootstrap 3 / DataTables code.

---

## 7. Accessibility (checked in the running app)

- `role="dialog"`, `aria-modal="true"`, `aria-labelledby` (title) and `aria-describedby` (message); the close button has an `aria-label`.
- Tab and Shift+Tab stay inside the dialog; Esc closes dismissible dialogs; Enter submits single-line prompts and the login form.
- The multiline prompt field is labelled; the wait dialog has a live region.
- Initial focus: the first button (Yes / OK), as with Ext; the text field for prompts; the user name for the login dialog.

---

## 8. Test checklist for a new call site

1. Open the page, trigger the dialog: title, text and button labels are right and localised.
2. Close with X, Esc and the "negative" button: nothing happens.
3. Confirm: the action runs **once**.
4. Console is clean; no second backdrop; the page scrolls again after closing.
5. Set `TL_NATIVE_DIALOGS` to false and repeat: the Ext box appears and works.
6. Never test "Yes" on real data. Stub the action or use disposable test data.

## 9. Files

| File | Role |
|---|---|
| `gui/javascript/tl_dialogs.js` | the wrapper (ES5, no dependencies) |
| `gui/templates/adminlte4/include/inc_tl_dialogs.tpl` | loads it once per page and sets the localised labels |
| `gui/templates/adminlte4/include/inc_del_onclick.tpl` | helpers `delete_confirmation`, `alert_message`, `alert_message_html`; includes the file above |
| `gui/javascript/ext_extensions.js` | re-login dialog wiring (shared file, falls back to Ext) |
| `docs/PLAN_adminlte4_native_dialogs.md` | plan, decisions, test log |