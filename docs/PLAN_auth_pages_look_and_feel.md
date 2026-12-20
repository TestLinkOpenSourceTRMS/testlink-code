# Plan: align the look and feel of `firstLogin.php` and `lostPassword.php`

- Branch: `2.0.0-20261220-ui-p27-auth-pages` (from `2.0.0-20261220-ui-p26-search-icons`)
- Status: **PLAN ONLY, nothing implemented yet**
- Part of: `docs/PLAN_adminlte4_ui_consistency.md` (theme `adminlte4`)
- Date: 2026-12-20

## 1. Goal

The login page (`login.php`) was built in Phase 3 as an AdminLTE 4 card and was brought back
to its original centered look in phase p25. The two pages the login page links to, **Sign up**
(`firstLogin.php`, the "New User?" button) and **Reset password** (`lostPassword.php`, the
"Lost Password?" button), still use a completely different, much older look. A user who clicks
one of the two buttons sees the application change identity.

The goal is that the three pages look like one family: same background, same card, same logo
header, same fields, same buttons, same messages, and a way back to the login page.

## 2. What is there today (and why)

Both pages are rendered by PHP scripts that always pick one template:

| script | template it displays | form fields (names must not change) |
|---|---|---|
| `firstLogin.php` | `gui/templates/adminlte4/login/firstLogin-model-marcobiedermann.tpl` | `login`, `password`, `password2`, `firstName`, `lastName`, `email`, submit `doEditUser` |
| `lostPassword.php` | `gui/templates/adminlte4/login/lostPassword-model-marcobiedermann.tpl` | `login`, `reqURI`, `destination` (hidden), submit `editUser` |

"marcobiedermann" is the name of a free codepen.io login design that TestLink copied years ago.
The two templates are complete standalone HTML documents that load:

- `gui/themes/default/login/codepen.io/marcobiedermann/css/style.css` (the codepen style),
- Font Awesome **4.5** (`gui/icons/font-awesome-4.5.0`), while the rest of the adminlte4 theme
  uses Font Awesome **6.2**,
- no AdminLTE, no `testlink.css`, no `tl-ui.css` (the consistency layer).

Seen from the user (captures `docs/ui-consistency/p26-verify/1440x900/firstLogin.png` and
`lostPassword.png`, compared with `login.png`):

| | login (reference) | firstLogin | lostPassword |
|---|---|---|---|
| background | light gray-blue | olive/khaki | olive/khaki |
| container | white/gray card, 380 px, shadow | no card, 320 px column | no card, 320 px column |
| logo | teal header with logo and version | logo only, left aligned | logo only, left aligned |
| fields | light fields with icon box | dark gray fields, gray icons | dark gray field |
| main button | blue, full width, icon | teal, full width, no icon | teal, full width, no icon |
| messages | Bootstrap alert box | plain text above the form | plain text, tight to the field |
| way back to login | n/a | **none** | **none** |

Other defects found while reading the two templates (they are cheap to fix at the same time):

1. `lostPassword`: `<label for="tl_login">` points to an id that does not exist (the input is
   `id="login"`), so the icon label is not linked to the field.
2. `firstLogin`: the `<title>` prints `{$labels.login}`, but the `login` string is not loaded in
   that template, so the page title is empty.
3. Both templates load the string `link_back_to_login` ("Back to login") but never use it.
4. Neither field has `autofocus` or an `autocomplete` hint (password managers cannot tell the
   new-password fields from the others).
5. `lostPassword`: when the account uses an external password system, the script prepares a
   message (`$gui->password_mgmt_feedback`) that the template never shows.

## 3. Target look

The reference is the login page as it is now (`login/login-adminlte4.tpl`, with the centering
fix of p25). Both pages get the same building blocks:

```
body.login-page  (centered, light background)
  div.login-card.card                       380 px wide, shadow
    div.login-logo.card-header              teal header: logo, version
    div.card-body
      [alert]                               message / note (see section 5)
      form
        div.input-group.mb-3 ...            one per field: input + icon box
        button.btn.btn-primary.w-100        main action, with icon
      hr
      a "Back to login"                     centered link under the form
```

Field icons (Font Awesome 6, already loaded by the theme):

| field | icon |
|---|---|
| login name | `fa-user` |
| password, repeat password | `fa-lock` |
| first name, last name | `fa-id-card` |
| e-mail | `fa-envelope` |
| buttons | `fa-user-plus` (Sign up), `fa-paper-plane` (Send) |

## 4. Rules for this phase (what must not change)

- **No PHP change.** `firstLogin.php` and `lostPassword.php` keep all their logic; only the two
  templates and (if needed) a few CSS rules change. This keeps the phase inside the "adminlte4
  theme only" scope used by all the earlier phases.
- **Form contract unchanged:** field names, ids used by scripts, `action` URLs (including the
  `?viewer=` parameter), hidden fields, the `required` and `maxlength` attributes and the
  config values (`{#LOGIN_MAXLEN#}`, `{#NAMES_SIZE#}`, `{#EMAIL_MAXLEN#}`,
  `{$gui->pwdInputMaxLength}`) stay as they are.
- **Conditional blocks unchanged:** the password fields still appear only when
  `$gui->external_password_mgmt eq 0`.
- **dashio theme untouched.** It has copies of the same two templates and keeps using the old
  style files, so the codepen CSS and Font Awesome 4.5 files stay on disk.
- **No test data in the database.** A sign-up that succeeds would create a user in the dev
  database. Tests only use submissions that fail (password mismatch, unknown login).

## 5. Design decisions

1. **One shared page skeleton.** Create two small includes in `gui/templates/adminlte4/login/`:
   - `inc_auth_head.tpl`: `<head>` with charset, viewport, title, the AdminLTE CSS, Font Awesome
     6, `testlink.css`, and the `tl-ui.css` layer with its `html.tl-ui` switch (the same lines
     `login-adminlte4.tpl` has today).
   - `inc_auth_card_header.tpl`: the teal logo and version header.

   Why: the three auth pages then cannot drift apart again. `login-adminlte4.tpl` is **not**
   changed in this phase (see optional step 7).
2. **Messages.**
   - `firstLogin`: `$gui->message` is only ever an error (password mismatch, weak password, db
     error), so it is an `alert alert-danger`.
   - `lostPassword`: `$gui->note` holds the instruction text on the first visit and an error
     text after a failed attempt. A successful reset redirects away, so whenever the page is
     drawn again with a login filled in, the note is an error. In the template:
     `{if $gui->login != ''}` danger, otherwise `alert-info`. No PHP flag needed.
3. **Back to login.** A centered link under the form, using the already loaded string
   `link_back_to_login`, pointing to `login.php?viewer={$gui->viewer}`. This is a small addition
   (the old pages had no way back); say if you prefer not to have it.
4. **Hidden message of external accounts.** Show `$gui->password_mgmt_feedback` as an
   `alert-warning` when it is not empty (it is prepared by the script and never shown today).
   This is a visible behaviour change, although a bug fix; it only appears for accounts that use
   external authentication, which this dev setup cannot reproduce, so it is marked
   "not verifiable here" in the results.
5. **Accessibility and small fixes:** `label for` matches each input id, `autofocus` on the
   first field, `autocomplete="username"`, `"new-password"` (both password fields),
   `"given-name"`, `"family-name"`, `"email"`; the page `<title>` uses a string that exists
   (`btn_add_user_data` / `password_reset`).
6. **CSS.** Reuse the existing `.login-page`, `.login-card`, and the p25 centering rule; the
   buttons get the same `btn btn-primary w-100` as the login button, so no new colours. New
   CSS is allowed only for the "Back to login" link spacing, in the login block of
   `testlink.css`, with theme tokens and no `!important`. No inline `style=""` in the new
   templates (the lint counts them, and `login-adminlte4.tpl` already carries many).

## 6. Steps

1. **Baseline.** Start the dev servers, capture `firstLogin` and `lostPassword` with the matrix
   (`--only login,firstLogin,lostPassword`, label `p27-before`), and capture the two error
   states with a small Playwright script (screenshots in `docs/ui-consistency/p27-states/`):
   - firstLogin: submit with two different passwords (message "passwords don't match"),
   - lostPassword: submit an unknown login (message "bad user").
2. **Includes.** Create `inc_auth_head.tpl` and `inc_auth_card_header.tpl` by copying the exact
   lines from `login-adminlte4.tpl`.
3. **`lostPassword-model-marcobiedermann.tpl`.** Rewrite on the new skeleton (it is the smaller
   one, 1.7 KB, so it proves the skeleton first). Check the page and the unknown-login state.
4. **`firstLogin-model-marcobiedermann.tpl`.** Rewrite on the same skeleton, keeping the
   `external_password_mgmt` block. Check the page and the mismatch state, with and without the
   password fields if the external-management switch can be flipped in the dev config.
5. **CSS.** Only if something in steps 3 and 4 needs it (link spacing).
6. **Verify** (section 7), then update `docs/PLAN_adminlte4_ui_consistency.md` with a short
   outcome pointing to this file, and wait for "commit".
7. **Optional, needs a decision:** switch `login-adminlte4.tpl` to the same two includes. Done
   in its own commit, the check is easy and strict: the login captures must be byte-identical
   before and after.

## 7. Verification

- **Look:** the three pages side by side (login, firstLogin, lostPassword) at 1440x900 and
  1000x800; the card position is centered (equal left and right gaps) like the login page.
- **Behaviour (Playwright, no user created):**
  - every field name and `action` of the old templates is still present (compare the list of
    `name=` attributes before and after: identical),
  - mismatched passwords show the danger alert and keep the typed login, first name, last name
    and e-mail in the fields (the old template already re-fills them),
  - an unknown login on lostPassword shows the danger alert and keeps the login,
  - the first visit of lostPassword shows the info alert,
  - "Back to login" leads to `login.php`,
  - tab order and `autofocus`: the first field has focus on load.
- **Regression:** full matrix against `p26-verify`: only `firstLogin`, `lostPassword` (and the
  login pages only if step 7 is done, and then identical) may differ.
- **Guardrails:** `node tools/ui-lint.js` shows no rule above the baseline; the style guide
  golden check is not affected (these pages are not in the style guide).
- **No console errors and no 404** on the two pages (the old pages loaded two CSS files by a
  relative path, `gui/...`, which only worked from the site root; the new ones use `$basehref`).

## 8. Risks and open points

| risk | why it is small | how it is handled |
|---|---|---|
| a field name or id changes and the PHP stops reading it | the templates are the only thing changing | name list compared before and after; mismatch test |
| `lostPassword.php?viewer=...` parameter lost | it is part of the form `action` | kept verbatim and tested |
| sign-up page when self sign-up is disabled | `firstLogin.php` then shows `workAreaSimple.tpl`, a different template | out of scope; only noted. If wanted, it is a separate small phase |
| the old CSS and Font Awesome 4.5 become unused by adminlte4 | dashio still uses them | files stay on disk |

Decisions asked before implementing (defaults in bold):

1. "Back to login" link on both pages: **yes** / no.
2. Show the external-password message (`password_mgmt_feedback`): **yes** / no.
3. Step 7, move the login page to the shared includes: **yes, as its own commit** / no.

## 9. Done when

- The two pages use the same card, header, fields, buttons and alerts as the login page.
- No form field, id, action or conditional block changed in meaning.
- The matrix shows no other page changed, lint is not above the baseline, and the outcome is
  written in `docs/PLAN_adminlte4_ui_consistency.md`.

## 10. Decisions and outcome

Decisions taken by the user:

1. "Back to login" link on both pages: **yes** (done, `id="tl_back_to_login"`).
2. Show the external-password message `$gui->password_mgmt_feedback`: **not now**. Not implemented.
3. Move the login page onto the shared includes: **yes**, as its own step with identical pixels.

What was built (three includes, not two as section 6 said):

- `login/inc_auth_head.tpl`: head, title (`$pageTitle | TestLink`), CSS, tl-ui switch.
- `login/inc_auth_card_header.tpl`: teal header with logo and version.
- `login/inc_auth_footer.tpl`: community footer.
- `lostPassword-model-marcobiedermann.tpl` and `firstLogin-model-marcobiedermann.tpl` rewritten on the login card. Inline styles became classes in the "Auth pages" block of `testlink.css` (`form.auth-form` gives all icon boxes the same width).
- `login-adminlte4.tpl` now uses the same three includes. Only the background image stays inline, and only when one is configured.

Evidence:

- Form contract before and after (`p27-before` and `p27-after`): same action, method, field names, types, required, maxlength, submit values and order. Only CSRF values differ per load. 0 console or HTTP errors.
- Failing submissions behave as before: unknown login shows a red alert and keeps the login; password mismatch re-fills login, names and e-mail, passwords empty. No user was created.
- Page titles: firstLogin was empty, now "Sign up | TestLink"; lostPassword "Reset password | TestLink".
- Cards are 380 px wide and centered (530 px gap on each side).
- Login pages (`login`, `loginExpired`, `loginFirst`, `loginLost`): **0 differing pixels** against `p26-verify`.
- Full matrix `p27-verify` vs `p26-verify`: 56 identical, 12 different. Different: the 4 login pages (only the inline-style count drops, 13 to 6), `firstLogin` and `lostPassword` (intended), and the known live-content pages.
- Lint: no rule above baseline (inline-style 490 to 484, plain-button 106 to 104).

