# UI consistency Phase 6: form controls

Branch: `2.0.0-20261219-ui-p06-forms` (from Phase 5 `bc0cb9354`).
Date: 2026-12-19.

## What changed

All new rules are in `gui/themes/adminlte4/css/tl-ui.css` under `html.tl-ui`.
No template was opted in. `dashio`, `input_dimensions.conf`, Ext.DatePicker,
TinyMCE, CKEditor, DataTables, Wunderbaum and jQuery UI were not edited.
`validate.js` still paints the pink inline background on a field error.

- Bootstrap `.form-control` / `.form-select` share the 32 px height, white fill
  and token border. `.form-control-sm` / `.form-select-sm` stay 26 px.
- Remaining input types (email, url, tel, untyped), file, multi-select,
  readonly, disabled, bare checkbox / radio, fieldset / legend.
- Form-table rows (`th` + control) are vertically centred. The legacy 4 px
  top margin stays cleared.
- Required `*` on a form-table `th` or on a `label` that sits immediately
  before a `[required]` control.
- `.is-invalid` / `:user-invalid` use the danger border. Page banners stay
  Phase 9.
- Date-field calendar / clear icons align with the text box.
- chosen placeholder and disabled look; dropdown internals unchanged.
- Cache: `tl-ui.css?v=9`.

## Live host used for this retry

The user reported WSL stopped. On this retry Ubuntu Apache and `wslrelay.exe`
came back. `localhost` and `127.0.0.1` then raced: some probes hit Windows
Apache 2.4.65, later probes hit Ubuntu 404. The LAN address
`http://192.168.100.34/tl20-git/` stayed on Windows Apache for every probe
(12/12, then 20/20) and for the whole matrix. Login `admin` / `admin`
succeeded on that host. Frames stayed on `192.168.100.34`.

## Style guide measurements

Measured on `docs/ui-style-guide.html` with `html.tl-ui` at
`http://192.168.100.34/tl20-git/docs/ui-style-guide.html`:

| Control | Result |
|---|---|
| `.form-control` | height 32, margin 0, white fill, no inset shadow |
| `.form-select` | height 32, chevron kept |
| Disabled `.form-control` | muted fill `#e9ecef` |
| Readonly (Bootstrap and legacy) | muted fill `#e9ecef` |
| `.is-invalid` | border `#dc3545` |
| Legacy text / email / file / select | token border, no 4 px margin |
| Required label and form-table `th` | red `*` |
| Date row | label and control share one midline; calendar icon aligned |
| chosen | height 32, visible placeholder, disabled muted |

## Pilot pages

| Page | Opt-in | Result |
|---|---|---|
| Assign Test Case Execution navigator | yes | `html.tl-ui`, `tl-ui.css?v=9`. Filter text inputs 26 px, margin 0. chosen-single inner height 26 px. |
| Assign Test Case Execution work frame (suite QA) | yes | Form loaded. Buttons 32 px. chosen-multi inner height 32 px. |
| Plan view | no | `html` class `ext-strict`, no `tl-ui.css`. DataTables search stays Bootstrap `form-control-sm`. Screenshot vs Phase 5: 0 differing pixels. |
| Platforms view | no | Not opted in. Filter input height 21, margin-top 4 px, gray fill `#f8f8f8`, border `#888`. |
| Users edit (create) | no | Not opted in. Input height 21, margin-top 4 px, gray fill, border `#888`. Screenshot vs Phase 5 at 1440x900: 0 differing pixels. |

`--force-tl-ui` preview (`docs/ui-consistency/p06-forced/`) injects the whole
`tl-ui` layer, including earlier phases. Users edit then shows 32 px white
fields, required `*`, and restyled Save / Cancel. Platforms view and Plan
view keep DataTables chrome; only the surrounding page chrome changes.

## Matrix

```
node tools/ui-matrix.js --label p06-forms --base http://192.168.100.34/tl20-git/
node tools/ui-compare.js p05-buttons p06-forms
node tools/ui-compare.js baseline p06-forms
node tools/ui-matrix.js --label p06-forced --force-tl-ui --only assignExec_feat,planView,platformsView,usersEdit_create --base http://192.168.100.34/tl20-git/
```

`p06-forms` captured 2026-12-19T13:11:41Z against Windows Apache on the LAN
address. All 76 captures returned HTTP 200. 404 count is 0 on every page.

Trend counters vs Phase 5: legacy-skin buttons 74 = 74, unclassed buttons
17 = 17, inline styles 5443 -> 5455. The extra inline styles are the new
style-guide form examples (`styleguide` 88 -> 99) plus one extra event-viewer
row (`eventviewer` 4044 -> 4045).

`ui-compare.js p05-buttons p06-forms`: identical 56, different 18,
non-deterministic 2.

Expected screenshot changes:

- `styleguide`: new Phase 6 form examples; page height 6741 -> 7154.
- `assignExec_feat`: 16720 px on the opted-in navigator filters.
- `planUpdateTC_feat`: 20796 px; it uses the same opted-in
  `planTCNavigator.tpl`.

Pages that have not opted in stayed visually the same. Pixel diffs on those
pages are capture noise or live data, not form restyle:

- `planView` and `usersEdit_create`: 0 differing pixels at both viewports.
- `projectView@1440x900`: 20 px.
- `platformsView`: 13 px at 1440x900 and 26 px at 1000x800. The DataTables
  filter boxes are still the legacy gray look.
- `userInfo`: login-history timestamps from the new logins (9415 px).

`resultsGeneral` returned HTTP 200 with no PHP-error flag on this retry.

Overlaps reported on Assign Execution, Test Spec, Plan Add TC, Execute and
Req Spec are the same chosen-search overlaps already present in Phase 5.
