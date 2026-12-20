# Plan: one coherent UX / UI across every page and feature (AdminLTE 4 theme)

- Project: `tl20-git` (TestLink 2.0, theme `adminlte4`, templates in `gui/templates/adminlte4`)
- Date: 2026-12-18
- Status: **IN PROGRESS.** Phases 0-19 done (the layer is now the default for every page); Phase 20 (legacy cleanup) done in part: `uiv2` removed, 38 provably unused rules removed from `testlink.css`, the rest needs more page coverage; Phase 21 (guardrails) done; follow-up fixes for `execNotes` and `pluginView` done; Phase 19 still owes the manual smoke checklist and the Edge / Firefox pass (see its outcome).
- Reference ("golden") page: **Assign Test Case Execution** after the fixes of `docs/PLAN_adminlte4_assign_exec_ux.md` (screenshot of 2026-12-18 22:39).
- Scope: the `adminlte4` theme only. The `dashio` theme and `gui/templates/conf/input_dimensions.conf` (shared with dashio) are **not** changed.
- Hard rule: **no regressions.** Every phase is small, ships alone, can be switched off, and is verified before the next one starts.

---

## 1. Goal and principles

**Goal.** Same look and feel everywhere: the same buttons, fonts, form controls, boxes, tables, messages and icons, on all 270 templates, with the Assign Test Case Execution page as the visual reference.

**Principles** (they drive every decision below):

1. **Opt-in first, global last.** New styles apply only where a page opts in (`html.tl-ui`). Nothing changes for a page until it is migrated and verified. The global switch is the *last* phase.
2. **CSS before markup.** Normalise `input`, `button`, `select`, `table`, headings... by element and attribute selectors under `html.tl-ui`. That fixes hundreds of controls without editing a single template. Templates are edited only for structural problems (fixed-height hacks, inline styles that fight the theme).
3. **Small phases, one concern each** (fonts, then buttons, then forms, ...). Each phase has its own branch, its own screenshots and its own rollback.
4. **Measure, do not guess.** Screenshot diff + console-error check + a visual "style guide" page before and after every phase (section 7).
5. **A kill switch at all times** (section 4.3): one config flag turns the whole new layer off without a redeploy of code.

---

## 2. What the code looks like today (measured on 2026-12-18)

### 2.1 Inventory of `gui/templates/adminlte4` (270 `.tpl` files)

| What | Count | Meaning |
|---|---|---|
| Templates per area | testcases 53, include 41 (shared), requirements 34, results 32, execute 23, plan 19, usermanagement 9, cfields 7, feedback 7, platforms 6, login 5, keywords 5, issuetrackers 4, others 19 | Rollout order in section 8 |
| Buttons using `{#BUTTON_CLASS#}` | 217 in 69 files | = `btn btn-primary btn-xs` (input_dimensions.conf line 46) |
| Buttons with explicit `class="btn..."` | 31 in 13 files | A second dialect |
| `<input type=button/submit>` in total | 339 in 131 files | |
| ...of which **without any btn class** (single-line tags only) | at least 112 in 63 files | Third dialect: pure legacy skin |
| `<button>` tags | 38 in 12 files | Fourth dialect |
| Inline `style="..."` attributes | **792 in 167 files** | Worst: `exec_show_tc_exec.inc.tpl` 41, `tcViewViewer.inc.tpl` 33, `reqCompareVersions.tpl` 26, `reqSpecCompareRevisions.tpl` 24, `inc_filter_panel.tpl` 23, `execHistory.tpl` 21, `searchGUI.inc.tpl` 19, `usersEdit.tpl` 18 |
| `div.workBack` boxes | 149 in 133 files | The "card" of the old UI |
| `h1` page titles | 187 in 150 files | plus 76 `<h2>`, 11 `<h3>` |
| Tables | 174 in 129 files; 70 uses of legacy classes (`tableruler`, `simple`, `common`...); 14 DataTables includes | |
| Form controls | 182 `<select>`, 184 text inputs, 11 textareas, 38 `<fieldset>`, 87 `chosen` uses in 20 files | |
| Icons | 210 `tlImages.*` references (PNG), 72 `class="clickable"` images | FontAwesome 6 is already loaded |
| ExtJS still loaded | `inc_ext_js.tpl` included 55 times in 51 files; `x-panel` markup in 4 shared files | |
| Messages | 37 legacy message divs (`info`, `warning`, `error`, `user_feedback`), 50 `alert(`/`confirm(` in 32 files | Native dialogs are covered by `PLAN_adminlte4_native_dialogs.md` |
| Deprecated HTML (`<font>`, `bgcolor`, `align=`) | 67 in 29 files | |
| PHP files under `lib/` that print buttons | **0** | All UI markup is in templates: good news for safety |

### 2.2 Findings (why the UI is inconsistent)

| # | Finding | Evidence |
|---|---|---|
| F1 | **`testlink.css` is a generated file, and the generator is stale.** `tools/build-adminlte4-css.js` builds it from the Dashio default CSS + an old chrome CSS from git + an "overrides" string. Since then, 5 commits edited the generated file by hand (login card, bar chart, sidebar toggle, assign-exec). **Running the generator again would erase them.** | `tools/build-adminlte4-css.js` lines 1-14, 39-141; `git log` of the CSS |
| F2 | **Two UI dialects in one file.** About 1,200 of 1,898 lines are the old Dashio rules (lines 32-1229), then chrome, then "Phase 4 overrides". Every page is a mix. | `testlink.css` section headers |
| F3 | **Fonts.** `body { font-family: 'Trebuchet MS', Arial...; font-size: small }` (lines 38-45) versus the Bootstrap stack that AdminLTE uses. AdminLTE names "Source Sans 3" first, but the vendored build ships no font files, so browsers fall back to the system font. Result: titles in one font, panels in another (visible on the reference page too). | `testlink.css` 40, 115, 1830; `VENDOR.txt` |
| F4 | **Buttons: four dialects** (section 2.1) plus `btn-xs`, a Bootstrap 3 class that does nothing in Bootstrap 5. The global legacy rule `input[type=button], button { background: url(navbar.gif)... }` (line 311) fights every Bootstrap class. | `testlink.css` 311-360 |
| F5 | **792 inline styles** override whatever the theme says, so a CSS fix does not reach them. | grep |
| F6 | **The same box is built in several ways**: `workBack`, ExtJS `x-panel`, `fieldset.groupBtn`, `div.tree`, plain tables with borders. | grep |
| F7 | **Colours are not tokens**: 53 distinct hex values, 36 `!important`. The result colours (pass / fail / blocked) are mixed with decoration colours. | `testlink.css` |
| F8 | **Icons are mixed**: PNG sprites from the old theme (varied sizes) and FontAwesome. | grep |
| F9 | `gui/templates/conf/input_dimensions.conf` (where `BUTTON_CLASS` lives) is **shared with dashio**, so it must not be edited. All fixes must be CSS-side. | conf location |
| F10 | **A verification toolkit already exists**: `tools/phase3-verify.js`, `phase4-verify.js`, `png-diff.js`, `baseline-capture.js` (Playwright, 15-page matrix), and `docs/adminlte4-smoke-checklist.md` (the "regression contract"). The plan reuses it. | `tools/`, `docs/` |

---

## 3. The reference spec (extracted from the Assign Test Case Execution page)

These values become the design tokens (Phase 2). Where the reference page itself is not clean, the "fix first" list says what to correct before it is called *golden*.

### 3.1 Tokens

| Token | Value on the reference page | Used for |
|---|---|---|
| `--tl-font` | `var(--bs-font-sans-serif)` | everything, one stack |
| `--tl-fs-base` | `.875rem` (14 px) | body text, labels |
| `--tl-fs-sm` | `.8125rem` (13 px) | buttons, table cells, panel headers, hints |
| `--tl-h1` | `1.25rem / 600`, bottom border `2px solid var(--bs-primary)`, margin `0 0 .6rem` | page title |
| `--tl-h2`, `--tl-h3` | `1.0625rem / 600`, `.9375rem / 600` | section, suite titles |
| `--tl-radius` / `--tl-radius-lg` | `.25rem` / `.5rem` | controls / cards |
| `--tl-control-h` | `2rem` (32 px) default, `1.625rem` (26 px) compact | buttons and inputs in the same row must match |
| `--tl-gap` | `.5rem` (toolbar gap), card padding `1rem` | spacing scale: `.25 / .5 / 1 / 1.5rem` |
| `--tl-surface-page` / `-card` | `#f4f6f9` / `#fff` | backgrounds |
| `--tl-border` | `var(--bs-border-color)` | all borders |
| `--tl-panel-head` | `var(--bs-tertiary-bg)` | panel and fieldset headers |
| `--tl-table-head` | `var(--bs-primary)` with white text | table header row |
| result colours | unchanged (pass / fail / blocked / not run) | **kept as they are**, semantic |

### 3.2 Component rules

| Component | Rule |
|---|---|
| **Primary action** | `btn btn-primary`, one per toolbar. Text white. |
| **Neutral action** (expand, cancel, back) | `btn btn-outline-secondary` |
| **Destructive action** (remove, delete) | `btn btn-outline-danger` |
| **Icon-only action in a table row** | 16 px icon, `vertical-align: middle`, hover highlight, tooltip, same spacing everywhere |
| **Text input / select / textarea** | Bootstrap look, height `--tl-control-h`, border `--tl-border`, focus ring primary |
| **Multi-select (`chosen`)** | same border, radius and focus ring as inputs, placeholder visible |
| **Checkbox with text** | real `<label>`, dark enough border |
| **Card** | white, `--tl-border`, radius `.5rem`, padding `1rem` (replaces `workBack`) |
| **Panel with header** | header on `--tl-panel-head`, 600 weight, body white (replaces ExtJS `x-panel` look) |
| **Table** | header = `--tl-table-head`; rows `align-middle`; compact padding; sticky header for long lists |
| **Messages** | one look for info / success / warning / error, plus toast for transient ones |

### 3.3 Fix on the reference page first (so it is truly golden)

1. Fonts: page title (Trebuchet) and panels (system font) differ. **[verify in DevTools "Rendered Fonts"]**
2. Single-selects in *Settings* (`QAZ`, `Build-1`) still have the old gray gradient and arrow. Style them like `.form-select`.
3. Control heights differ in one row (buttons about 26 px, chosen box about 32 px). Use `--tl-control-h`.
4. A vertical scrollbar shows in the right pane although the content fits. Find the 1-2 px overflow.
5. The focus ring on *Expand / Collapse tree* looks like a pale ghost box. Use one focus style for all buttons.

---

## 4. Strategy that keeps regressions near zero

### 4.1 Opt-in layer: `html.tl-ui`

- One new stylesheet `gui/themes/adminlte4/css/tl-ui.css`, **separate from `testlink.css`**. It contains only rules that start with `html.tl-ui ...`.
- A page opts in by getting the class `tl-ui` on `<html>`. Pages that did not opt in render exactly as today.
- `html.tl-ui` adds 0,1,1 of specificity, which beats the legacy element rules (for example `input[type=button]` at 0,1,1 + the class) **without `!important`**.

### 4.2 Element-level normalisation (the big saver)

Examples of what the layer will contain, so templates need no edit:

```css
/* every legacy button gets the same look, whatever class it has (or not) */
html.tl-ui :is(input[type=button], input[type=submit], input[type=reset], button):not(.btn) { ...btn-outline-secondary look... }
html.tl-ui .btn.btn-primary.btn-xs { ...compact primary... }           /* the 217 BUTTON_CLASS buttons */
html.tl-ui select:not(.form-select):not([class*="chosen"]) { ...form-select look... }
html.tl-ui input[type=text]:not(.form-control) { ...form-control look... }
```

**Exclusion zones** (third-party widgets that bring their own look and must not be touched): ExtJS (`.x-*`), TinyMCE (`.mce-*`), CKEditor (`.cke*`), DataTables chrome (`.dataTables_*`), Wunderbaum (`.wunderbaum`, `.wb-*`), `chosen` internals, jQuery UI. Each is listed on the style guide page and checked in every phase.

### 4.3 Switches and rollback levers

| Lever | Scope | How |
|---|---|---|
| **Per page** | one template | remove `uiv2="yes"` from its `{include file="inc_head.tpl"...}` (or the `<html>` class in standalone templates) |
| **Global kill switch** | whole app | config flag `$tlCfg->gui->tl_ui_enabled = false;` in `custom_config.inc.php`. `inc_head.tpl` then never links `tl-ui.css` and never adds the class |
| **Per phase** | one phase | `git revert` of that phase's branch. Each phase touches few files |
| **Cache** | stale CSS | `tl-ui.css?v=N`, N bumped on every change, as the `$css` variable already does |

### 4.4 Rules for everyone writing CSS or templates from now on

1. New styles go to `tl-ui.css` under `html.tl-ui`. **Never edit the generated part of `testlink.css` again** (Phase 1).
2. No new inline `style=`; no new `<font>`, `bgcolor`, `align=`.
3. Buttons: only the classes of section 3.2. Colours only from tokens.
4. No `!important`, except to beat an inline style that cannot be removed yet (documented in a comment).

---

## 5. Phases

Legend: Risk L / M / H = chance of a visible side effect. Each phase uses branch `2.0.0-<date>-ui-pNN-<name>`.

### Foundation (no visible change to users)

#### Phase 0. Safety net and baseline  (Risk: none)
- **Do**
  1. Create the umbrella branch list and a `docs/ui-consistency/` folder for reports.
  2. Extend the existing Playwright tooling into one script, `tools/ui-matrix.js`: login, open a **page list** (start from the 15 pages of `phase3-verify.js`, add the pages of section 8), capture a screenshot at 1440x900 and 1000x800, record console errors, failed requests (404), horizontal overflow, and elements that overlap the table header / toolbar.
  3. Capture the **baseline** for every page *today* (this is the "before" for all later phases). Store under `docs/ui-consistency/baseline/`.
  4. Reuse `tools/png-diff.js` for the comparison and `docs/adminlte4-smoke-checklist.md` as the functional contract.
- **Verify**: the matrix runs twice with identical results (flaky pages, such as the event viewer, are marked "known non-deterministic", as in the Phase 4 report).
- **Rollback**: delete the folder. Nothing in the app changed.

#### Phase 1. Make `testlink.css` safe  (Risk: L)
- **Problem**: finding F1, the generator can erase hand edits.
- **Do**
  1. Add a header comment to `testlink.css`: *"Generated once by tools/build-adminlte4-css.js; now hand-maintained. Do not regenerate."*
  2. Change the generator so it **refuses to run** (prints the message and exits non-zero), or move it to `tools/obsolete/`.
  3. Record the decision in `docs/adminlte4-pinned-versions.md` or a new `docs/ui-consistency/README.md`.
- **Verify**: `git diff` shows comment-only changes. The baseline matrix is identical.
- **Rollback**: revert one commit.

#### Phase 2. Design tokens and the Style Guide page  (Risk: none, nothing links them yet)
- **Do**
  1. Create `gui/themes/adminlte4/css/tl-ui.css` with a `:root` block of the tokens of section 3.1 (CSS variables) and nothing else yet.
  2. Create `docs/ui-style-guide.html`: one static page that links AdminLTE, `testlink.css` and `tl-ui.css`, sets `<html class="tl-ui">` and shows **every component** in every state: headings h1-h3, links, all button variants and sizes, disabled, input / select / textarea / checkbox / radio, chosen, fieldset, card, panel, tabs, tables (plain, `tableruler`, DataTables, with sticky header, with row icons), messages, badges for results, icons, a tree, and one block per third-party widget (the exclusion zones).
  3. Write `docs/UI_STYLE_GUIDE.md`: the tokens and the do / don't rules (section 3 and 4.4).
- **Why**: the style guide page is the cheapest regression test in the project. One screenshot covers all components, and each later phase compares it.
- **Verify**: the page renders without errors; the screenshot is stored as the "golden" for components.
- **Rollback**: delete two files.

#### Phase 3. Opt-in plumbing and the pilot  (Risk: L)
- **Do**
  1. Add the config flag `$tlCfg->gui->tl_ui_enabled = true;` (default) and assign `$tlUiEnabled` in `lib/functions/tlsmarty.inc.php` (one line, as was done for `$css`).
  2. In `include/inc_head.tpl`, add:
     ```smarty
     {if $tlUiEnabled && $uiv2 == "yes"}
       <link rel="stylesheet" href="{$basehref}gui/themes/adminlte4/css/tl-ui.css?v=1">
       <script>document.documentElement.classList.add('tl-ui');</script>
     {/if}
     ```
     Same two lines in the standalone shells that do not use `inc_head.tpl` (`mainPage.tpl`, `frmInner.tpl`, `workbench.tpl`, `navBar.tpl`, `login`).
  3. **Pilot**: opt in the Assign Test Case Execution pair (`tc_exec_assignment_flat.tpl`, `planTCNavigator.tpl`). Move its scoped CSS block (`.tl-assign-exec`, `.tl-nav-pane`) from `testlink.css` into `tl-ui.css`, generalised, and keep only truly page-specific rules. Fix the five items of section 3.3.
- **Verify**: the page looks the same as the golden screenshot (section 3). All other pages: **zero pixel difference** versus baseline (nothing else is opted in). Kill switch off: the pilot page returns to its previous state.
- **Rollback**: set the flag to false, or revert.

### Component phases (each is tested on the style guide + 4 pilot pages: Assign Exec, Plan view, Platforms view, Users edit)

Common exit criteria for Phases 4-10: (a) the style guide page shows the component exactly as specified; (b) the 4 pilot pages show no regression and no new console error; (c) **every page that is not opted in is pixel-identical to baseline**; (d) the exclusion zones on the style guide are unchanged.

#### Phase 4. Typography  (Risk: M, text reflow)
- Set one font stack and the sizes of 3.1 on `html.tl-ui body`; headings h1-h3; links; `small`, `code`, `pre`; label weight. Remove the dependency on `Trebuchet MS` inside `tl-ui`.
- Watch for: text that wraps differently in narrow columns, fixed-width inputs (`size=`), and tables with `width` in px.
- Optional later: vendor "Source Sans 3" locally (decision D2).

#### Phase 5. Buttons  (Risk: M, highest visibility)
- Implement section 3.2 for all four dialects with the element-level selectors of 4.2: `btn btn-primary btn-xs` becomes the compact primary; unclassed `input[type=button|submit|reset]` and `<button>` become the neutral look; `.btn-outline-danger` for destructive. One focus style. One disabled style. Icon + text spacing. Button groups (`groupBtn`) get a consistent gap.
- Decide, per button, only by **meaning** (primary / neutral / destructive) where the default is wrong. Do that in the feature phases (section 8), not here.
- Verify contrast: text / background >= 4.5:1 for every variant (axe-core in the matrix).

#### Phase 6. Form controls  (Risk: M)
- Inputs, selects, textareas, checkboxes, radios, file inputs, date pickers, fieldset / legend, `chosen` (single + multi, placeholder, focus ring), form tables (`table.common` label / field rows), validation message look, required marker.
- Row alignment: label and control on one baseline (removes the legacy 4 px margin).

#### Phase 7. Containers and page header  (Risk: M)
- `workBack` becomes the card; `fieldset.groupBtn` and `div.tree` boxes; panels with header (including the **CSS-only** restyle of ExtJS `x-panel`, as on the reference page); tabbed menus; page title block (h1 + optional subtitle + actions on the right).
- Replace fixed-height / `position: fixed` header hacks with normal flow (the `#header-wrap` pattern; `planAddTC.tpl` still uses it).

#### Phase 8. Tables, row actions and icons  (Risk: M)
- One table look for `tableruler`, `simple`, `common`, `exec history`, and DataTables (keep DataTables' own controls, restyle the surrounding chrome only).
- Row actions: a 16 px icon button pattern (`.tl-icon-btn`) for the 72 `clickable` images; keep the PNGs, fix size, alignment, hover and `title`.
- Result status colours stay **unchanged** (semantic); only their shape (badge or cell) is aligned.
- Optional, separate decision (D3): swap PNG icons for FontAwesome through a mapping table.

#### Phase 9. Messages and feedback  (Risk: L-M)
- One look for `info / success / warning / error` blocks (37 legacy divs) and the `inc_update.tpl` result message; align toasts with the toast of `PLAN_adminlte4_ajax_toggles.md` and dialogs with `PLAN_adminlte4_native_dialogs.md`. No behaviour change.

#### Phase 10. Shared navigators and trees  (Risk: H, used by many pages)
- `inc_filter_panel.tpl` (23 inline styles), `inc_tree_control.tpl`, `execNavigator.tpl`, `tcTree.tpl`, `reqSpecListTree.tpl`, `planTCNavigator.tpl`: apply the container, form and button layers; remove inline styles; keep Wunderbaum / ExtJS behaviour untouched.
- Because these files are shared, each consumer page is part of the verification list (section 8, area F3).

### Feature rollout (each phase = opt in the pages of one area, then fix what is page-specific)

Every rollout phase follows the **recipe** of section 6. Order: from lowest risk and highest similarity to highest risk and complexity.

| Phase | Area (templates) | Why this order |
|---|---|---|
| **11** | Plan management: `plan/*` (19) | Already half migrated (assign, toggles, toasts); good first real rollout |
| **12** | Simple admin CRUD: `project` 3, `platforms` 6, `keywords` 5, `cfields` 7, `issuetrackers` 4, `codetrackers` 2, `usermanagement` 9, `events` 2 (38) | Same structure (list + edit form): the biggest consistency win for the least risk |
| **13** | Search and navigation shells: `search` 3, `searchForm.tpl`, `content.tpl`, `mainPage.tpl`, `workAreaSimple` | Entry points everybody sees | (DONE 2026-12-19, see outcome below) |
| **14** | Requirements `requirements/*` (34) | Many forms and compare views (inline-style heavy), no execution logic | (DONE 2026-12-19, see outcome below) |
| **15** | Results and reports `results/*` (32) | Read-only, but print layouts and charts: check print CSS and exports | (DONE 2026-12-20, see outcome below) |
| **16** | Login, feedback, attachments: `login` 5, `feedback` 7, `attachments` 3 | Small, visible, self-contained | (DONE 2026-12-20, see outcome below) |
| **17** | Execution `execute/*` (23) | Highest use and complex (`exec_show_tc_exec.inc.tpl` = 41 inline styles, status colours, bug links) | (DONE 2026-12-20, see outcome below) |
| **18** | Test specification `testcases/*` (53) | Largest area: editors (TinyMCE / CKEditor), trees, step tables, `tcViewViewer.inc.tpl` = 33 inline styles | (DONE 2026-12-20, see outcome below) |

#### Phase 11 outcome (2026-12-19, DONE)

Opted in: every page template of `gui/templates/adminlte4/plan/` (14): `planView`, `buildView`, `planMilestonesView`, `planMilestonesEdit`, `planAddTC` / `planUpdateTC` / `planTCNavigator` (navigators), `planEdit`, `buildEdit`, `planExport`, `planImport`, `planUrgency`, `tc_exec_unassign_all`, `newest_tcversions`. (The `.inc.tpl` / JS includes carry no `inc_head` and need no flag.)

- Matrix runs: `docs/ui-consistency/p11-baseline` (before), `p11-preview` (opt-in, no fixes), `p11-verify` (after the buildEdit fix).
- Every opted-in page: legacy-skin buttons 0, no new console errors / 404 / PHP errors, no horizontal overflow (1000 and 1440).
- Page-specific fix (the only one needed): the `#create_build` form table overflowed by 37px at 1000px. Cause: the build-name input at `size=100` (~645px min-content) in a 690px form box next to the 260px aside. Fix: `html.tl-ui form#create_build input[type=text] { width: 18rem; max-width: 100% }` (new "PAGE-SPECIFIED FIXES" section of `tl-ui.css`). A `table-layout: fixed` on that form was tested and rejected: it splits the columns evenly and the input still sticks out of its cell.
- Non-plan diffs in the matrix are all pre-existing or dynamic: live clock timestamps (reqOverview, metricsDash, userInfo), 1-unit antialiasing jitter, and the planEdit overflow (present in the pre-rollout baseline too, sw=1447/1007: pre-existing, tracked for Phase 12, not caused by the layer).
- Matrix scope note: the matrix covers the list pages and the create forms; `planExport`, `planImport`, `planUrgency`, `tc_exec_unassign_all`, `newest_tcversions` and `planMilestonesEdit` are opted in but not in the page list yet (they are covered by the shared layers and get a matrix row when their area is re-verified).

#### Phase 12 outcome (2026-12-19, DONE)

Opted in: every existing template of the eight simple admin CRUD areas (32 files, one-line `uiv2="yes"` on the `inc_head` include; the plan's area estimate of 38 counted directories, the actual file count is 32): `project` (3: `projectView`, `projectEdit`, `fix_tplans`), `platforms` (5: `platformsView`, `platformsEdit`, `platformsAssign`, `platformsExport`, `platformsImport`), `keywords` (5: view/edit/assign/export/import), `cfields` (5: view/edit/assign/export/import), `issuetrackers` (4: view/edit + the two `issueTrackerEdit.new.tpl` / `issueTrackerEdit.ori.tpl` siblings, which carry the same `inc_head` include), `codetrackers` (2: view/edit), `usermanagement` (7: `usersView`, `usersEdit`, `usersAssign`, `usersExport`, `rolesView`, `rolesEdit`, `userInfo`; `usermanagement` has no import template), `events` (1: `eventviewer`).

- Matrix runs: `docs/ui-consistency/p12-verify` (after opt-in + fixes) compared against the pre-rollout `docs/ui-consistency/baseline` and against `p11-verify`.
- Every opted-in page: legacy-skin buttons 0, no new console errors (error texts identical to baseline), no 404 / PHP errors, no horizontal overflow at 1000x800 and 1440x900.
- Page-specific fixes (two, both in the "PAGE-SPECIFIED FIXES" section of `tl-ui.css`, both for pre-existing overflows that the rollout surfaced):
  1. **The `#8container` admin edit forms** (`cfieldsEdit`, `issueTrackerEdit`, `codeTrackerEdit` and, as a bonus, `planEdit` from Phase 11): the form sits in a Bootstrap 3 `.row` inside the 8px-inset `8container` div, and the row's -15px right gutter margin ended up 7px past the frame's right edge (sw=1007/1447), i.e. a 7px horizontal scrollbar on every one of those forms. Fix: `html.tl-ui [id="8container"] .row.mt { margin-left: 0; margin-right: 0 }` (the 15px column padding already provides the gutters). Note the `[id=]` form: `#8container` is an **invalid CSS selector** (an id may not start with a digit), so the first attempt with `#8container` silently did nothing.
  2. **`projectView`**: the 9-column `#item_view` DataTable (incl. the column-filter row) is ~848px wide while the content area is ~690px at a 1000px frame; pre-existing (baseline sw=1118). Fix: `html.tl-ui #testproject_management_list .dataTables_wrapper { overflow-x: auto }` - the table scrolls inside its wrapper instead of the frame. Scoped to the project list: the other Phase 12 list pages are plain tables that fit, and the plan-area DataTables do not overflow.
- Cache buster: `tl-ui.css?v=25` in `inc_head.tpl` (was 21 before this phase).
- No regressions anywhere: full comparison of the 36-page matrix against the pre-rollout baseline shows 0 new console errors, 0 new overflows; the only metric diffs are the intended ones - legacy-skin buttons removed on the opted-in pages (plan + usermanagement + the Phase 12 areas) and the two overflow fixes above (`planEdit`, `cfieldsEdit`, `projectView`). The three screenshot-only diffs vs `p11-verify` (`buildView`, `planAddTC`, `buildEdit`) measure 1px / 15px / 0px of antialiasing jitter (max colour delta 2): no functional change.
- Matrix scope note: `usersAssign` was already opted in during Phase 10/11 (not counted in the 32); the export/import pages of the eight areas are opted in but not in the matrix page list yet (covered by the shared layers, same as the Phase 11 export/import pages).

#### Phase 13 outcome (2026-12-19, DONE)

Opted in (the live pages of this area): `search/searchResults.tpl` (the full-text search page, `lib/search/searchMgmt.php`: the only of the three `search/` templates that renders a full document), `workAreaSimple.tpl` (the generic simple work-area shell: title + content + link), and `mainPage.tpl` (the home dashboard, the first page after login). `mainPage.tpl` is a standalone document without an `inc_head` include (it loads its own assets, like `navBar.tpl`), so its opt-in is the kill-switch-guarded `html.tl-ui` class on `<html>` plus the `tl-ui.css` link, both behind `$tlUiEnabled` exactly as in `inc_head.tpl`.

- **Not opted in, and why** (the plan's area list did not match what the code renders; documented here so Phase 20 does not chase ghosts): `search/searchForm.tpl` and `search/searchGUI.inc.tpl` render inside `searchResults.tpl` (no own document, they inherit its opt-in); the root `searchForm.tpl` is **dead** in this theme (no controller displays it - `lib/search/searchForm.php` displays `tcSearchForm.tpl`, the F3-area template of Phase 18); `content.tpl` is a stale dashio-era sidebar sample (links to `*.html` demo pages) superseded by `aside.tpl`, never rendered.
- The navigation shells were already AdminLTE 4 since the Phase 3 chrome work: `main.tpl` (shell + footer), `navBar.tpl` (titlebar), `aside.tpl` (sidebar, restyled per page through the pages' `testlink.css`/`tl-ui.css`). They have no `inc_head` and no Dashio look left to replace; they needed no flag. The `home` frame of the matrix (shell + titlebar + mainframe) covers them.
- Matrix runs: `docs/ui-consistency/p13-baseline` (before), `p13-verify` (after).
- Every opted-in page: legacy-skin buttons 0 (fullTextSearch was 1 - the `{#BUTTON_CLASS#}` placeholder renders literally on this page, so the legacy `navbar.gif` button rule applied; the layer's dialect-3 rule now wins), no new console errors (the single pre-existing `Permissions policy violation: unload` log from ExtJS on fullTextSearch is unchanged in both runs), no 404 / PHP errors, no horizontal overflow at 1000x800 and 1440x900.
- `home`: the mainframe document now carries `html.tl-ui` (body font Source Sans 3 14px, the same stack and size as the other opted-in pages); the dashboard chart card is unchanged; no overflow at either viewport.
- No page-specific CSS fixes were needed (unlike Phases 11/12): no `tl-ui.css` changes in this phase.
- No regressions anywhere: full comparison of the 36-page matrix against `p13-baseline` shows 68 identical pages and zero metric diffs on the rest; the 8 screenshot-only diffs all measure 1-198 px inside a <=8px-tall strip (or a 33px-wide strip) and are live-clock content (reqOverview `20:46:56` -> `20:51:37`, metricsDash `20:47:13` -> `20:51:53`, the userInfo event list gained a row: `20:50:43` on top) or antialiasing (usersView 4px, buildView 1px, planAddTC_feat 21px, buildEdit_create 6px): no layout change, verified by cropping the diff regions of both runs.
- Cache buster: `tl-ui.css?v=26` in `inc_head.tpl` (was 25) and `mainPage.tpl`.

#### Phase 14 outcome (2026-12-19, DONE)

Opted in: every **live document** of `gui/templates/adminlte4/requirements/` that carries an `inc_head` include (one-line `uiv2="yes"` on that include). The plan's "34 templates" is 27 live documents + 7 partials: the 7 partials (`reqViewRevisionViewer.tpl`, `reqViewVersionsViewer.tpl`, `reqMonitors.tpl` at the top level, and `include/displayReqCoverageRO.inc.tpl`, `include/reqImportViewer.inc.tpl`, `include/reqSpecViewButtons.inc.tpl`, `include/reqSpecViewJS.inc.tpl`) render **inside** another requirements document and have no own `inc_head`, so they inherit the host's opt-in - they needed no flag. The 27 documents are: `project_req_spec_mgmt`, `reqBulkMon`, `reqCompareVersions`, `reqCopy`, `reqCreateFromIssueMantisXML`, `reqCreateTestCases`, `reqEdit`, `reqExport`, `reqImport`, `reqMonitorOverview`, `reqOverview`, `reqReorder`, `reqSearchForm`, `reqSearchResults`, `reqSpecCompareRevisions`, `reqSpecCopy`, `reqSpecEdit`, `reqSpecListTree`, `reqSpecReorder`, `reqSpecSearchForm`, `reqSpecSearchResults`, `reqSpecView`, `reqSpecViewRevision`, `reqTcAssign`, `reqTcBulkAssignment`, `reqViewRevisionRO`, `reqViewVersions`.

- Matrix runs: full 36-page `docs/ui-consistency/p14-baseline` (before) and `p14-verify` (after); plus a fast A/B pair `p14-reqform-pre` / `p14-reqform-post` for the four form/compare pages (captured by stashing the opt-in, running, and restoring it). The matrix page list gained four requirements rows (area F4, `probe: true`): `reqSpecView` (spec view), `reqView` (requirement / versions view), `reqEdit_create` (the create-requirement form), and `reqCompareVersions` (the version-compare / diff page) - the standard matrix already covered the four list/tree pages `reqOverview`, `reqMonitor`, `reqSpec_feat`.
- Legacy-skin buttons -> 0 on every captured page: `reqSpec_feat` 8 -> 0 (both viewports), `reqSpecView` 1 -> 0, `reqView` 2 -> 0, `reqEdit_create` 4 -> 0, `reqCompareVersions` 4 -> 0. `reqOverview` and `reqMonitor` were already 0 (they use icon buttons, no `navbar.gif` skin).
- **One pre-existing overflow fixed by the opt-in, not by a CSS change**: the `reqSpec_feat` navigator frame `reqSpecListTree.php` measured `scrollWidth=304 / clientWidth=289` (15 px horizontal overflow) in `p14-baseline`; in `p14-verify` it is `scrollWidth=289 / clientWidth=289`. The `html.tl-ui` class on that frame removed the overflow - so the "h-overflow: `[reqSpecListTree.php]` -> `[]`" in the compare is a genuine improvement caused by the layer, not a flake.
- No new console errors, 404s, PHP errors, or horizontal overflow on any requirements page at 1000x800 and 1440x900 (the single pre-existing ExtJS `Permissions policy violation: unload` on `reqSpec_feat` is unchanged in both runs).
- Non-requirements screenshot diffs vs `p14-baseline` are all live-content or antialiasing, no layout change: `projectView` 22 px and `cfieldsAssign` 12 / 24 px (1-unit antialiasing), `metricsDash` 92 px (the live metrics chart redraws every load, same as Phases 11-13), `userInfo` 1414 px (the event list gained a row). The four requirement pages restyle as intended (the large bounding-box diffs on `reqOverview` / `reqMonitor` are the full-page body-font + table restyle).
- No page-specific CSS fixes were needed (like Phase 13): no `tl-ui.css` changes in this phase. The CKEditor toolbar inside the `reqEdit` / `reqSpecEdit` scope editors is an untouched exclusion zone, as in the plan area.
- Cache buster: `tl-ui.css?v=27` in `inc_head.tpl` (was 26).

#### Phase 15 outcome (2026-12-20, DONE)

Opted in: every **live document** of `gui/templates/adminlte4/results/` that carries an `inc_head` include (one-line `uiv2="yes"` on that include): 28 documents. The plan's 32 files of the area are 28 live documents + 4 includes/partials that render inside another results document and have no own `inc_head`, so they inherit the host's opt-in and needed no flag of their own: `show_table_qty_datetime.inc.tpl`, `show_table_with_exec_span.inc.tpl`, `tcCreatedPerUserOnTestProjectGUI.inc.tpl` and `inc_results_show_table.tpl` (the last one the clean results-table include introduced in part 1). Among them the two `show_table_*` partials and the tproject/tplan header partial (`inc_result_tproject_tplan.tpl`) were restyled in this phase and are picked up through their hosts. `resultsNavigator` is the results-area frame that hosts the report frames.

- Matrix runs: `docs/ui-consistency/p15-baseline3` (before, the pre-rollout state) vs `p15-final` (after, re-captured on the final tree: `--only resultsGeneral,resultsBugs`); plus the full `p15-fullbaseline` / `p15-fullverify` for the no-regression check.
- New CSS (the results section of `tl-ui.css`): `.results-table` (the per-platform / per-build / per-tester result tables, replacing `simple_tableruler sortable` + the per-cell `text-align`/`margin-left` inline styles), `.tpt-header` + `.tpt-name` (the Test Project / Test Plan / build header table of `inc_result_tproject_tplan.tpl`, replacing the `color:black; font-weight:bold; text-decoration:underline` spans), `.tl-milestones` (the milestones table of `resultsGeneral`), `.bug-summary` (the 4-counter KPI row of `resultsBugs`), `.results-actions` (the e-mail / spreadsheet action bar of `resultsGeneral`, replacing the `display:flex` div), `.results-page` (body class of the results documents). Committed as "Phase 15 (part 1)" in the results-table CSS + the clean `inc_results_show_table.tpl`.
- Inline styles removed from the templates (the plan's "element-level normalisation" applied to this area): `resultsGeneral.tpl` (`display:flex` div -> `.results-actions`, the two milestones `style="text-align:center; margin-left:0px;"` tables -> `.tl-milestones`), `show_table_with_exec_span.inc.tpl` (the `text-align:center; margin-left:0px` table -> `.results-table` and the six per-cell `text-align:left/right; padding-right:10px` styles -> class), `inc_result_tproject_tplan.tpl` (the three `color/black/bold/underline` spans -> `.tpt-name`), `resultsBugs.tpl` (the `simple` table `text-align:center; margin-left:0px` -> `.bug-summary`).
- A/B (the two pages in the matrix, both viewports): `resultsGeneral` inline styles 10 -> 7, `resultsBugs` 2 -> 0. The seven remaining on `resultsGeneral` are **empty `style=""` attributes on the action-bar inputs** (`#reportByMail`, `#exportSpreadSheet` and the sibling form inputs): they are not in the template source (a runtime handler injects empty style props on the fullPage resize the matrix performs before counting) and carry no CSS. Every **visible** inline style of the two report pages is gone - the A/B screenshots show the table columns properly spaced, the `.tpt-header` labels in the standard style, the e-mail/spreadsheet icons in the `.results-actions` bar, no `display:flex`/`text-align`/`margin-left` hacks left.
- No regressions on the area: `resultsGeneral` and `resultsBugs` at 1440x900 and 1000x800 have 0 console errors, 0 404, 0 uncaught, no PHP error, no horizontal overflow, 0 overlaps, 0 legacy-skin buttons, 0 unclassed buttons (the print / e-mail / spreadsheet icons are `type=image` inputs inside the allowed forms; `type=image` is excluded from the unclassed-button rule, as in the other report areas). Body font Source Sans 3 14px (the `tl-ui` stack) on both.
- No-regression check (full matrix, `p15-fullverify` vs `p15-fullbaseline`; verify 94 captures, baseline 92 - the two `resultsBugs` captures are a new row added to the matrix page list in this phase; captured at an intermediate edit state during this phase, after the `uiv2` opt-in and the results-table CSS but before the final per-cell inline removals - the direction of every diff is still valid for the no-regression claim): 67 identical captures, 23 different (incl. the 2 non-deterministic home/eventviewer pairs). The only metric diffs are on results-area pages: `resultsGeneral` 0 -> 7 (both viewports - the seven empty `style=""` action-bar input attributes that appear once the `tl-ui` layout lands, per the A/B note above) and `showMetrics_feat` legacy-skin 1 -> 0 (both viewports - that metrics dashboard is part of this area and was opted in); the remaining different captures are screenshot-only and are the pre-existing live-content / antialiasing jitter of the non-results pages (same set and same magnitudes as the Phase 13/14 verifies), none of them a results page. No new console errors, 404s, PHP errors or overflows anywhere.
- Cache buster: `tl-ui.css?v=28` in `inc_head.tpl` (was 27) and `mainPage.tpl` (was 26).
- Matrix scope note: the two pages in the matrix page list are `resultsGeneral` and `resultsBugs` (the latter added as a row in this phase); the other 27 opted-in results documents (the per-build / per-tester / per-suite / per-status reports, the never-run / uncovered / test-cases-with-CF lists, the `metricsDashboard`, the `charts` / `execTimelineStats` timeline, the `resultsTC` / launcher pages, `resultsImport`, `resultsReqs`, the export/import pages) are covered by the same shared `tl-ui.css` rules and get their own matrix rows when the area is re-verified, as in Phases 11-14.

#### Phase 16 outcome (2026-12-20, DONE)

Opted in: the **live** login, feedback and attachments documents (the plan's 15 = `login` 5, `feedback` 7, `attachments` 3). The two that carry an `inc_head` include get the one-line `uiv2="yes"` on that include, and the live login page (`login-adminlte4.tpl`, a standalone page with no `inc_head`) gets the equivalent inline opt-in (the `tl-ui.css` link + the `html.tl-ui` class, both gated by the same `$tlUiEnabled` global kill switch): `feedback` (6: `staticPage`, `noaccesstofeature`, `show_message`, `emailSent`, `infoWindow`, `feedback/error.tpl`; `feedback/error_icon.tpl` is a 1×1 hidden `<img>` validation partial with no `inc_head`, so there is nothing to opt in), `attachments` (3: `attachmentupload`, `attachmentdelete`, `attachment404`), and `login/login-adminlte4.tpl` (1).

- **The three `*-model-marcobiedermann.tpl` login pages were deliberately NOT opted in.** They are a self-contained codepen design system (`gui/themes/default/login/codepen.io/marcobiedermann/css/style.css`, a dark theme) that loads no Bootstrap / AdminLTE classes. Forcing `html.tl-ui` onto them turned the dark inputs white and collapsed the teal `type=submit` buttons into a bare grey text link (visible in `p16-verify`, both `firstLogin` and `lostPassword`). They were reverted to baseline and are byte-identical to before. `login-model-marcobiedermann.tpl` is a dead template (never referenced by `login.php`, which picks `login-adminlte4.tpl` for the `adminlte4` theme) and is left untouched for the same reason.
- Matrix rows added in this phase (`tools/ui-matrix.js`, all area `F6`): `firstLogin`, `lostPassword`, `staticPage`, `noaccesstofeature`, `attachment404`, `attachmentdelete`, `attachmentupload` (the `login` row already existed and is unauthenticated). `noaccesstofeature` is reached through `staticPage.php` (its own template is only reachable inside a permission-gated `execNavigator` flow) and `attachment404` through `attachmentdownload.php?id=999999`.
- Matrix runs: `docs/ui-consistency/p16-baseline` (before, 108 captures) vs `p16-verify` (after, full 108 for the no-regression check) and `p16-verify2` (scoped re-capture of the 7 P16 pages after the marcobiedermann revert, the state that is committed).
- No new CSS was needed: the `tl-ui.css` rules introduced in Phases 3-15 already cover these pages. `h1.title` → the standard heading, `div.workBack` → the page card, `div.groupBtn` → the flex button row, and the `p.info` / `div.user_feedback` / `div.error` banners are all mapped (section "1. page card / 2. page header" and the Phase 9 message rules). The only template-level change is `attachmentupload.tpl`: the upload-error `<p class="bold" style="color:red">` → `<p class="bold error">` (the `color:red` inline was the one inline style that fought the layer; the `.error` banner class now styles it).
- A/B (the 5 opted-in live pages, both viewports, `p16-verify2` vs `p16-baseline`): every page now carries `html.tl-ui`. `login` inline styles 13 → 13 (the 13 are the login card's own brand layout inlines — background color, the teal header, the logo `max-height`, the footer — none of them touch the form controls; the A/B screenshot shows the white Bootstrap inputs, the blue `Log in` button and the two outline buttons all intact, with only the `tl-ui` type face applied). `staticPage` and `noaccesstofeature` 0 → 0 (already clean; they now render inside the standard card). `attachment404` legacy-skin buttons 1 → 0 (its `btn_close` button), `attachmentupload` 2 → 0 (the `Upload file` / `Cancel` buttons, now Bootstrap-bordered — the A/B screenshot shows the tidy card, the file input, and the two bordered buttons). `attachmentdelete` is a probe row only: its `?id=0` URL renders the "deleting ok" text through a PHP warning path, so it is flagged `UNRESOLVED (probe URL)` in both runs exactly as before (a probe 404/PHP marker does not count as a regression) and the template is opted in for the real (gated) delete flow.
- No regressions anywhere (full matrix, `p16-verify` vs `p16-baseline`, 108 captures each): the only metric diffs are the four attachment legacy-skin-button 1 → 0 / 2 → 0 above (both viewports). No new console errors, no 404s, no PHP errors, no horizontal overflow and no overlaps on any of the 108 pages. The pre-existing `attachmentupload` console warnings (the `Permissions policy violation: unload is not allowed` from its `onunload` handler) are present in both runs and are not introduced by the layer.
- Matrix scope note: the `firstLogin` / `lostPassword` rows are kept in the page list as a guard so a future attempt to opt the marcobiedermann templates in would be caught by the matrix (they stay `tl-ui`-free by design); the other feedback templates (`emailSent`, `infoWindow`, `show_message`, `feedback/error.tpl`) are event-driven documents that render inside the already-opted-in admin flow and are covered by the same shared `tl-ui.css` rules.

#### Phase 17 outcome (2026-12-20, DONE)

Opted in: every **live document** of `gui/templates/adminlte4/execute/` that carries an `inc_head` include (one-line `uiv2="yes"` on that include): 9 documents: `execSetResults` (the main execution popup), `execHistory`, `execDashboard`, `execNavigator` (the navigator frame of the `executeTest` feature), `editExecution`, `execNotes`, `bugAdd`, `bugDelete`, `execExport`. The rest of the area is partials that render **inside** those documents and inherit their opt-in, so they needed no flag of their own: `getExecNotes.tpl`, `include/exec_show_tc_exec.inc.tpl` (the per-test-case execution block with the history table, the notes / result controls grid and the last-execution banner), `include/exec_controls.inc.tpl` and `include/exec_img_controls.inc.tpl` (the text- and image-based notes / result forms), `include/exec_test_spec.inc.tpl` (the test-spec + attachment tables), plus the untouched includes (`inc_show_scripts_table.tpl`, `inc_show_bug_table.tpl`, `issueTrackerMetadata.inc.tpl`, `issue_inputs_on_step.inc.tpl`). Four executions were seeded for tcversion 22 (one per status p/f/b/p) so the history tables and the notes / edit forms render with data (`exec_id=4` = the newest, used by `execNotes` / `editExecution` / `editExecution`).

- Matrix rows added in this phase (`tools/ui-matrix.js`, all area `F7`, `probe: true`): `execSetResults_exec`, `execHistory_tc`, `execNotes_exec`, `editExecution_exec`, `bugAdd_exec`, `execExport_exec`. `executeTest_feat` (already in the list since the migration) covers the navigator + dashboard frames. Matrix grew from 108 to 120 captures (6 new pages x 2 viewports).
- Matrix runs: `docs/ui-consistency/p17-baseline` (before, 120 captures, 01:11) vs `p17-verify` (after, 120 captures, 03:41; re-captured on the final tree - the exec pages were captured at 03:44-03:47, after the two late template fixes below, so the committed state is what was verified).
- New CSS (the execution section of `tl-ui.css`, 165 lines): `table.exec_history` gets the shared Phase 8 table look plus the alignment variants the templates used to hard-code per tag - `th/td.tl-cell-center` (status / version columns), `th/td.tl-cell-right` (duration, with `tabular-nums`), and the zebra fill on the row (`tr.tl-row-alt { background: var(--tl-zebra) }`, the new `--tl-zebra: #f1f5f9` token = the legacy `#eeeeee / #d0d0d0` cycle as one calmer tint); `.custom_field_container.tl-cf` (the `#dddddd` custom-field fill, with the shared border / radius / padding - the class is added per container so the other areas that use the legacy container look are untouched); `.tl-msg-center` (replaces the invalid `align:center` inline on `div.messages` and the centred notes); `.tl-kv-label` (the tahoma 11px blue bold Test Plan / Platform / Build section label of the dashboard); `.tl-exec-chip` (the issue-tracker chip on the last-execution banner); `table.no-border` + `.tl-col-notes-75/.tl-col-result-25` and `.tl-col-notes-70/.tl-col-result-30` (the notes / result controls grid, the legacy `border: thick solid white` inline and the per-cell `width/border` inlines); `.resultBox`, `.exec_testsuite_details` (the `width:95%` box) and `table.bordered` (the attachment table; the theme ships no rule for it, so the includes carried inline fills - the `#ffffcc` suit-attachment fill is dropped, the shared card border replaces it).
- Inline styles removed from the templates: 89 `style=` attributes across the 14 touched templates (18 files, +286/-116 lines total incl. CSS and the 6 matrix rows). The per-`<tr>` `border-top:1px solid black; background-color: {$bg_color}` cycles → `tr.tl-row-alt`; the per-`th/td` `text-align` inlines → the alignment classes; every `style="border:none"` on the 15 execution-table icons → removed (the shared `td img` rule removes the border); the `style="background:transparent"` on the notes textarea → removed; the two `style="font-weight:normal"` links (bugAdd, exec_show_tc_exec) → removed (the unclassed-link rule adds no weight). What remains in the area is only functional toggle state: the 11 `display:none` inlines of the issue-summary block, the hidden submit button and the API-parameters toggle (their JS sets the `style` attribute directly).
- A/B (the captured exec pages, both viewports): `executeTest_feat` legacy-skin buttons 5 → 0 (the `navbar.gif`-skinned buttons of the navigator frame), inline styles 68 → 66 (the 66 are ExtJS-injected at runtime in the navigator frame, not in the template; the two template inlines that were removed are the dashboard ones); `editExecution_exec` legacy-skin 2 → 0 (the form's save / cancel buttons), body font Trebuchet MS → Source Sans 3, `tl-ui` class present. `execSetResults_exec`, `execHistory_tc`, `execNotes_exec` and `execExport_exec` are **pre-existing PHP fatals, identical in both runs** (probe rows, `unresolved: true`): `execSetResults.php` dies in `getVersionLinked` (a `TypeError`), `execHistory.php` in `testProject::getTestCasePrefix` (a SQL syntax error - the `tproject_id` is passed as `NULL`), `execNotes.php` and `execExport.php` in a `property_exists(NULL, 'tproject_id')` in the inc_head include chain. They are byte-identical in `p17-baseline` and `p17-verify` (same error dump, only the Smarty compiled-template hash differs) - they fatal before any template of this phase renders, so the standalone-document rows verify the *opt-in does not change the failure*; the exec templates they would render were verified live through `executeTest_feat` (the frames render the same partials: dashboard, controls grid, history table with the 4 seeded executions) and a static fixture of the real `tl-ui.css` (status cells darkgreen / firebrick / darkblue with white text, zebra, centered status / version, right-aligned tabular duration, the 70/30 notes / result grid).
- Two template bugs found and fixed during this phase (both would have shipped with the rollout): (1) a duplicate `class` attribute on the status `<td>` of `exec_show_tc_exec.inc.tpl` (the browser silently dropped `tl-cell-center`); (2) the `border:none` inline removal on the two run-mode icons of `execHistory.tpl` left a stray `/` line instead of the ` />` closing tag (caught by a stray-slash scan over all 14 templates after the first matrix run). A third finding: the first zebra implementation put the fill on `tr.tl-row-alt > td`, which beat the unclassed status class on specificity and repainted the status cell zebra-grey (white label on light grey, invisible); the fill now sits on the `<tr>` only.
- No regressions anywhere (full matrix, `p17-verify` vs `p17-baseline`, 120 captures each): 95 identical, 23 different (incl. the 2 non-deterministic home / eventviewer pairs). The only metric diffs are the intended exec-area ones above (`executeTest_feat` legacy-skin 5 → 0 + inline 68 → 66, `editExecution_exec` legacy-skin 2 → 0, both viewports). The 19 screenshot-only diffs are all live content or 1-unit antialiasing, verified per page with a pixel diff: `projectView` 22 px / `usersView` 4 px / `usersAssign` 4 px / `reqSpec_feat` 3 px / `buildEdit_create` 6 px (1-unit antialiasing), `keywordsView` 60 px (a row's link hover state shifted), `metricsDash` 60 px (the live metrics chart redraws every load, as in Phases 11-14), and `reqOverview` / `userInfo` / `resultsGeneral` / `attachmentdelete` / `execNotes_exec` 60 px each (the "last modified" live timestamp at y≈65, or the compiled-template hash inside the pre-existing PHP error dump - the two error pages differ only in the `content_<hash>` of the Smarty file path). No new console errors, 404s, PHP errors, horizontal overflow or overlaps on any of the 120 pages.
- Known simplification (documented, not a regression): the legacy zebra was a two-tone `#eeeeee / #d0d0d0` `{cycle}`; the layer uses one `#f1f5f9` tint on every data row, a calmer look consistent with the Phase 8 table rules. If the alternation is wanted back, it is a one-rule change (an `nth-child(even)` with a second token).
- Pre-existing exec-area bugs NOT touched (out of scope, flagged for later): the `execSetResults.php` / `execHistory.php` / `execNotes.php` / `execExport.php` PHP fatals above; the `tcSearch` 1-unit overflow (present in baseline too).
- Cache buster: `tl-ui.css?v=31` in `inc_head.tpl` (was 28; 29-30 were the intermediate edits of this phase) and `mainPage.tpl` (was 28 → 29, the shell's copy).

#### Phase 18 outcome (2026-12-20, DONE)

Opted in: every **live document** of `gui/templates/adminlte4/testcases/` that carries an `inc_head` include (one-line `uiv2="yes"` on that include): 27 documents (the editors, the suite / TC container pages, tcView, tcCompareVersions, the search form and results, the move / delete / import / export / reorder / bulk pages, the step editor). The `include/*.inc.tpl` partials render inside those documents and inherit the opt-in.

- Matrix runs: `docs/ui-consistency/p18-baseline` (before the opt-in, 130 captures) vs `p18-verify` (after, 130 captures); `p18-optin-preview` is the earlier force-tl-ui preview; `p18-rg` is a single-page re-capture (see the note on `resultsGeneral` below). Matrix rows added (area `F8`, `probe: true`): `tcViewer_view`, `tcEdit_edit`, `tcCreate_create`, `tcCompareVersions_cmp`, `tcPrint_print`; `testSpec_feat` (already in the list) covers the navigator + viewer frameset. Matrix grew from 120 to 130 captures.
- New CSS (the test-specification section of `tl-ui.css`, F8, about 145 lines): `.tl-icon-btn` (the icon-only control buttons, legacy `border:0`), `.tl-icon-link` (clickable icon links, legacy `padding:1px 6px`; the 1px/6px tile is kept inside `fieldset.groupBtn`), `.tl-tree-toggle` / `.tl-tree-node` (the scriptAdd file tree), the table geometry (`tl-tbl-70/97/base/small`, `tl-col-4/10/15/20/60/radio`, `tl-cell-center/right/top`, `tl-th-bare`, `tl-tbl-head`, `tl-row-mute`), the step tables (`tl-step-body`, `tl-step-gap`, `tl-step-row` on `tr` and `td`), `tl-label-holder(-sm)`, the search GUI (`tl-pad-1`, `tl-search-drop`, `tl-ind-20`), `tl-info-pad` (the viewer info blocks; the `$addInfoDivStyle` Smarty variable now carries a class instead of a style), `tl-form-inline` (the inline control-panel forms), the `.workBack` width variants (`tl-w97`, `tl-w986`, `tl-w99` + `tl-compare-wrap`) and `#commit_id`.
- Inline styles removed from the templates: 163 `style=` attributes in 29 templates (the area went from 208 to 45). Done with one reviewed mapping per pattern (exact style string to class), never touching ids, names, `onclick`, form actions or hidden fields; a tag that already had a class attribute gets the class merged, and a tag with two class attributes or a Smarty-conditional style is skipped (the Phase 17 duplicate-class bug cannot recur). A stray-markup scan (duplicate `class=`, empty `class=""`, orphan `/`) over all area templates found nothing.
- The 45 inline styles that remain are deliberate: toggle state set or read by the page JS or the config (`display:none` on the ghost / order_info / time-stamp rows, the direct-link div, the two `op_area_display` panels `display:{$tlCfg->...}`), dynamic values (`padding:{$tdPad}` in `aliens.inc.tpl`, the `scriptAdd` repo box), the `#B22222` danger button of the viewers (no token for it yet), `img` icons with `border:none;cursor:pointer` in the step tables (a second `.tl-icon-link` hover tile would change their look), the `relations.inc.tpl` 40px rows and a handful of one-offs (`font-weight:bold`, `padding:3px`, `font-style:italic` on suite rows). Left for Phase 21 (lint) to track as a trend.
- A/B (`p18-baseline` vs `p18-verify`, both viewports): legacy-skin buttons 4 -> 0 on `tcViewer_view`, `tcEdit_edit`, `tcCreate_create` and `testSpec_feat`, 2 -> 0 on `tcCompareVersions_cmp`, 1 -> 0 on `tcSearch`; unclassed buttons 2 -> 0 on `tcViewer_view` and `tcCompareVersions_cmp`; inline styles on the captured pages `tcViewer_view` 166 -> 122, `tcCompareVersions_cmp` 25 -> 13, `tcEdit_edit` 81 -> 77, `tcCreate_create` 79 -> 76, `testSpec_feat` 62 -> 56, `tcSearch` 25 -> 19 (the rest are ExtJS / CKEditor injected at runtime). `tcPrint_print` is pixel-identical. The viewer and the compare page were checked by eye at 1440x900, before / after: same structure, the legacy `navbar.gif` buttons and the flat `blue` header row become the shared primary buttons and table head, no clipped or overlapping controls.
- No new overflow, overlap, 404 or console error on any area page at 1440x900 and 1000x800. Full comparison: 100 identical, 28 different (2 flagged non-deterministic): the 12 area diffs above are the intended ones; the 18 others (2 of them the non-deterministic `eventviewer` pair) are pages outside the area (`usersView`, `usersAssign`, `reqOverview`, `metricsDash`, `buildView`, `reqSpec_feat`, `userInfo`, `resultsGeneral`, `attachmentdelete`, `execNotes_exec`, `eventviewer`) with screenshot-only diffs and no metric change; several are the live-content pages already noted in Phases 13-17 (clock, chart and user data); none was pixel-diffed in this phase, and none shows a metric change. One flag, `resultsGeneral@1440x900` `phpError false -> true`, did not reproduce: it appeared in the first full run right after the web server and database were started cold and is absent from the single-page re-capture `p18-rg`.
- Known simplifications (documented, not regressions): the label holders and the search-results indent use the spacing tokens (16 px and 24 px) instead of the legacy 20 px; the compare-versions header row uses the shared primary table head instead of a literal `blue`. `h1.tl-hilite-bar` is defined but unused: `tcView.tpl` builds `$my_style` for the highlighted test case name and never outputs it (dead code in the template, left untouched; the class is there for when the highlight is wired up or removed).
- Not covered by the matrix (needs the smoke checklist, by hand): TinyMCE / CKEditor editing of summary, preconditions and steps, the step add / reorder / delete flow, the keyword and platform add / remove, the relation add, the scriptAdd file tree and the date pickers of the search form (their calendar boxes moved to `.tl-search-drop`).
- Cache buster: `tl-ui.css?v=33` in `inc_head.tpl` (was 31; 32 was the opt-in preview) and `mainPage.tpl`.

### Closing phases

#### Phase 19. Global switch  (Risk: H, but all pages already verified) (DONE 2026-12-20 except the manual checks, see outcome below)
- Make `tl-ui` the default: `inc_head.tpl` and the shells add the class always (the `uiv2` attribute is ignored). Keep the config kill switch for one release.
- Verify: full matrix, full smoke checklist, all three browsers (Chrome, Edge, Firefox).

##### Phase 19 outcome (2026-12-20)

- What changed: `inc_head.tpl` now links `tl-ui.css` and adds `html.tl-ui` whenever `$tlCfg->gui->tl_ui_enabled` is true; the `($uiv2|default:'') == 'yes'` test is gone, so the `uiv2="yes"` attribute that 150 includes still pass is ignored (it is removed in Phase 20). `mainPage.tpl` and `login-adminlte4.tpl` already did the same on their own (flag only). The comment of the flag in `config.inc.php` and section 7 of `docs/UI_STYLE_GUIDE.md` now describe the default and the global rollback (there is no per-page opt-out any more). Login cache buster `v=28` -> `v=33` (it had been left behind), matching `inc_head.tpl` and `mainPage.tpl`.
- Which pages the switch actually changes: of the 153 `inc_head` includes of the adminlte4 templates only 3 had no `uiv2` (the root `searchForm.tpl` and `search/searchForm.tpl`, both covered by the Phase 13 notes (they are not live documents of their own), and `plugins/pluginView.tpl`, the plugin list, which was never opted in). `pluginView` is therefore the one live page whose look changes in this phase: the legacy gradient header and black row border become the shared primary table head and light row border, with the shared heading and font (before / after captured: `p19-baseline` / `p19-verify`; one residual: its "Actions" header is left-aligned over a right-aligned "[Install]" link, a small template fix for Phase 20). Not touched, on purpose: `main.tpl`, `workbench.tpl`, `workframe.tpl` (frame containers that load no `tl-ui.css`), `getExecNotes.tpl` (an Ajax fragment), `head.inc.tpl` and `inc_filter_panel_js.tpl` (partials), and the login pages `login-dashio.tpl` and the three `*-model-marcobiedermann.tpl` (their own design systems, no `inc_head`).
- Matrix: row `pluginView` added (area `F9`, `probe: true`), 132 captures. `p19-verify` vs `p18-verify`: 108 identical, 20 different + 2 non-deterministic, no change in any metric (status, console errors, 404, PHP error, overflow, overlap, legacy-skin and unclassed buttons) on any page. The differing pages are the live-content ones already seen in Phases 13-18 (`usersView`, `usersAssign`, `cfieldsAssign`, `reqOverview`, `metricsDash`, `buildView`, `buildEdit_create`, `reqSpec_feat`, `userInfo`, `resultsGeneral`, `attachmentdelete`, `execNotes_exec`, `eventviewer`); a pixel diff of the ones that differ only in a corner shows 1-24 pixels of 1-unit antialiasing (`cfieldsAssign`, `buildEdit_create`, `buildView`, `usersAssign`, `reqSpec_feat`); `attachmentdelete` and `execNotes_exec` differ in text rendering at one spot with no metric change and were not traced further.
- Kill switch checked: with `$tlCfg->gui->tl_ui_enabled = false` (run `p19-killswitch`: login, home, `tcViewer_view`, `pluginView`) no frame of any page carries the `tl-ui` class and `tl-ui.css` is not linked; the flag was restored to `true` afterwards. Caveat carried from the rollout phases: with the switch off a page looks like the legacy skin only where its template was not changed; the inline styles that Phases 11-18 replaced by `tl-*` classes are gone, so those pages lose that styling while the switch is off. The switch is a "get me out of trouble" option, not a way to run the old look.
- NOT done in this phase (the plan's Phase 19 verification asks for them; they need a person or other browsers): the full `docs/adminlte4-smoke-checklist.md` pass by hand, and the Chrome / Edge / Firefox comparison. Everything above was captured with one Chromium through Playwright. Until those two are done, treat Phase 19 as verified for layout and metrics, not for behaviour.
- Cache buster: `tl-ui.css?v=33` everywhere (`inc_head.tpl`, `mainPage.tpl`, `login-adminlte4.tpl`); `tl-ui.css` itself is unchanged in this phase.

#### Phase 20. Legacy cleanup  (Risk: M) (PARTLY DONE 2026-12-20, see outcome below)
- Remove from `testlink.css` the Dashio-derived rules that the layer replaced (lines 32-1229 are the candidates), one section per commit, each with a full matrix run. Remove `Trebuchet MS`, the `navbar.gif` skin, ExtJS look rules that no longer apply. Remove the per-page scoped classes (`.tl-assign-exec` and so on) and the `uiv2` attribute.
- Merge `tl-ui.css` into the theme CSS if wanted, **by hand, not by generator**.

##### Phase 20 outcome (2026-12-20)

- Removed the `uiv2` attribute: ` uiv2="yes"` is gone from the 150 `{include file="inc_head.tpl" ...}` calls under `gui/templates/adminlte4/`. It was a no-op since Phase 19. The comments in `inc_head.tpl`, `config.inc.php` and `docs/UI_STYLE_GUIDE.md` (section 7) now say that the only switch is `$tlCfg->gui->tl_ui_enabled`.
- Method for the CSS: a rule is removed only on evidence. `tools/ui-matrix.js --audit-css testlink.css` removes each rule in the browser, one at a time, and compares the computed styles of the elements it matches, on every page and frame of the matrix. `tools/css-audit-report.js` turns `audit.json` into verdicts: **live** (removing it changed something), **neutral** (matches elements but changes nothing), **unmatched** (matches nothing on the captured pages), **dead** (unmatched and nothing in the repo can emit the class or id, checked with `--static` over 2329 source files, including dynamic names such as `roleCode` + n and the ExtJS `baseCls` suffixes), **untestable** (pseudo selectors).
- Result for lines 32-1237 of `testlink.css` (207 rules): live 44, neutral 22, dead 16, unmatched but possibly emitted 116, untestable 9. Removed the 22 neutral and the 16 dead rules plus 6 comments that belonged to them: 38 rules, the file went from 1922 to 1735 lines. Reproduce with `node tools/css-audit-report.js docs/ui-consistency/p20-audit/audit.json gui/themes/adminlte4/css/testlink.css --static --from 32 --to 1237 --list neutral,dead`.
- Matrix: `p20-audit` (before the CSS removal, 66 captures at 1440x900) and `p20-verify` (after, 132 captures). `p20-verify` vs `p19-verify`: 112 identical, 18 different + 2 non-deterministic, no change in any metric except `resultsGeneral` `phpError true -> false` (the flag that did not reproduce on re-capture in Phase 18, a cold-start effect). The differing pages are the live-content ones of Phases 13-19; a same-state re-capture of `reqOverview`, `metricsDash`, `userInfo` and `resultsGeneral` differs from `p20-verify` in the same way, so the difference is the data, not the CSS. `p20-audit` vs `p20-verify` (same data window, only the CSS differs): `projectView`, `usersAssign`, `cfieldsAssign`, `attachmentdelete`, `execNotes_exec` 0 px; `buildView` 1 px; `reqSpec_feat` 7 px (antialiasing).
- NOT done, and why: (1) The 44 live rules stay, except for the two items in the next bullet. (2) The 116 unmatched-but-possibly-emitted and 9 untestable rules are used in states the matrix does not capture: execution results and statuses, help pages, tab variants, login variants, ExtJS panels and date pickers, the `roleCode0-9` classes. Removing them on "matches nothing" would be a guess. They need more coverage (seeded execution data, a help page, login error states, an ExtJS panel page) and then a re-audit with the same tools. (3) The merge of `tl-ui.css` into the theme CSS was not done (the plan makes it optional, by hand).
- Close-out 1, Trebuchet MS (done): the `font-family` of `body, body.testlink` in `testlink.css` is now `var(--bs-font-sans-serif, system-ui, ...)` instead of `Trebuchet MS`. With the layer on the font was already set by `tl-ui.css`, so nothing changes there; with the kill switch off the page gets a sans stack instead of Trebuchet. Matrix `p20b-verify` vs `p20-verify`: no metric change; the differing pages are the live-content ones plus top-right corner antialiasing (1-24 px), and a control run with the old CSS shows the same differences.
- Close-out 2, `navbar.gif` (NOT removed, a design decision): `navbar.gif` is an opaque 6x75 white-to-gray gradient. It is still what paints inputs, selects, textareas, and the `div.menu_bar` of `resultsNavigator.tpl`, because `tl-ui.css` only sets `background-image: none` on buttons. A trial removal (a full matrix run, not kept) changed the look of the keywords, platforms, test case view and edit pages, the metrics bar and the style guide page. Dropping the gradient makes controls flat, which is a visual change, not a cleanup. To do it: decide the flat control look in `tl-ui.css` (`background-color` and `background-image: none` for the controls, a plain colour for `div.menu_bar`), then delete the two `navbar.gif` declarations in `testlink.css` (`div.menu_bar` and the shared control rule).
- Close-out 3, per-page scoped classes (kept on purpose): `.tl-assign-exec` and `.tl-nav-pane` are the scoped styles of the Assign Test Case Execution work (`docs/PLAN_adminlte4_assign_exec_ux.md`) and each is used by one template. Folding them into shared classes would change two working pages for no gain, so they stay.
- Close-out 4, more coverage (done in part): two probe rows pointed at the wrong data and never rendered. `execSetResults_exec` named the test case node 4 (the test case version 22 belongs to node 21) and used the tree filter names `setting_build` / `setting_platform` instead of `build_id` / `platform_id`; `execHistory_tc` also used node 4. Both now resolve and show the real execution form and the execution history. New rows: `loginExpired`, `loginFirst`, `loginLost` (the login page with `note=expired|first|lost`, captured without a session). Matrix `p20d-audit` (69 captures at 1440x900, rule audit on the current `testlink.css`) and `p20d-verify` (the same pages after the change below): 59 identical, 9 different + 1 non-deterministic, all live-content pages; `executeTest_feat` differs but two captures of it with the same CSS differ from each other too.
- Result of that audit for lines 32-1050 of the current `testlink.css` (169 rules): live 51, neutral 2, unmatched 107, untestable 9 (before: unmatched 116). The 2 neutral rules (`div.not_run`, `.exec_testsuite_details`) are removed, 1735 -> 1728 lines; the exec pages are pixel-identical before and after. The 107 unmatched rules (tabs `div.tabMenu`, `span.selected`, `table.mainTable`, `table.exec_history`, the `div.passed|failed|blocked` boxes, `roleCode0-9`, the ExtJS date picker and `x-tl-panel*` rules, `#footer`, `p.text-border` and others) still match nothing on any captured page and the static check finds an emitter for all of them, so they stay.
- Found while adding the rows (the `execNotes` one was fixed afterwards, see "Follow-up fixes" below; the help one was not): `lib/execute/execNotes.php` assigns no `$gui`, and `inc_head.tpl` calls `property_exists($gui, ...)` (lines 74 and 78, there since the Phase 2 clone), which is a fatal TypeError on PHP 8, so the notes popup shows a PHP error page for any `exec_id` (this is why `execNotes_exec` has been UNRESOLVED since Phase 17). `lib/general/show_help.php` fails too (`TL_HELP_RPATH` is not defined), so no help page can be captured. Both are bugs of the application, not of the theme; the rows for them were left out.
- Caveat: the kill switch is a rollback for the layer, not a way to bring back the old look in full. Pages changed in Phases 8-18 keep their template changes (classes instead of inline styles), and with the layer off they look worse than the original skin where those classes are styled only in `tl-ui.css`.
- Carried over: the "Actions" header of `pluginView` is left-aligned over a right-aligned `[Install]` link (seen in Phase 19; fixed in the follow-up fixes below). Phase 19 still owes the manual smoke checklist and the Edge / Firefox pass.
- Tooling added: `tools/ui-matrix.js --audit-css <substr>` (writes `audit.json`) and `tools/css-audit-report.js`.

#### Phase 21. Guardrails  (Risk: none) (DONE 2026-12-20, see outcome below)
- `tools/ui-lint.js` (runs in the matrix and before each commit): fails on a new inline `style=`, `<font>`, `bgcolor`, `align=`, an `<input type=button>` outside the allowed classes, `!important` in `tl-ui.css`, a hex colour outside the token file. Report the **trend** (792 inline styles today).
- Keep the style guide page and its golden screenshot in the repo; update them with every component change.
- Add the pull-request checklist of section 6.

##### Phase 21 outcome (2026-12-20)

- `tools/ui-lint.js` counts, per rule and per file: `inline-style` (`style=""` in the adminlte4 templates), `font-tag`, `bgcolor`, `align-attr`, `plain-button` (`<input type=button|submit|reset>` with no `btn` class; a class built by Smarty, `{$x}` or `{#X#}`, gets the benefit of the doubt), and in `tl-ui.css` `important` and `hex-colour` (outside the `:root` token block). Smarty and HTML comments and CSS comments are ignored. It compares the counts with `docs/ui-consistency/lint-baseline.json` and **fails (exit 1) when any count goes up in any file**, so a change can remove legacy markup but not add it. `--report` lists the files, `--list <rule>` the lines, `--update-baseline` writes the baseline and adds the totals to its `history` (the trend); it is for the commit that removes findings.
- Baseline today: inline-style 490, font-tag 0, bgcolor 3, align-attr 99, plain-button 106, important 2, hex-colour 36 (159 files with findings). The "792 inline styles" of the plan was counted on the rendered pages by the matrix; the lint counts the source, so the two numbers are not comparable. The matrix keeps its own counters.
- Checked: the baseline passes (exit 0); a template with a `style=`, a `<font>`, a `bgcolor`, an `align=` and a plain button fails with five findings (exit 1) and passes again once removed.
- In the matrix: `tools/ui-matrix.js` runs the lint at the end of every run, writes `lint.json` next to `matrix.json` and adds a "Lint" line to `summary.md`. Checked on a two-page run.
- Before each commit: `tools/git-hooks/pre-commit` runs the lint, and the style guide check, whenever the commit touches `gui/templates/adminlte4/`, `gui/themes/adminlte4/` or `docs/ui-style-guide.html`. A hook is not versioned by git, so it is **not active until you run once per clone: `git config core.hooksPath tools/git-hooks`**. Nothing was installed on this machine. Checked by running the script with a seeded violation staged (exit 1) and with nothing relevant staged (exit 0).
- Style guide and golden screenshot: `docs/ui-style-guide.html` was already in the repo. `tools/ui-styleguide-check.js` screenshots it (1440x900 and 1000x800, full page, no server needed) and compares with `docs/ui-consistency/golden/styleguide-<WxH>.png`; any differing pixel fails. `--update` rewrites the golden files, in the commit that changes a component, a token or the page. Checked: two runs give 0 differing pixels; changing `--tl-radius` in `tl-ui.css` fails with about 23,000 differing pixels and the restored file passes.
- Pull-request checklist: `docs/UI_PR_CHECKLIST.md`, the recipe of section 6 adapted to the state after Phase 19 (no per-page opt-in) with the two guardrails added. There is no `.github/` folder in the repo, so it is not a template that GitHub applies by itself; copy it into the pull request description, or put it in `.github/pull_request_template.md` if you want it applied to every pull request.
- Not done: the checks do not run on a server (there is no CI in the repo), only by hand, in the matrix and in the optional hook. `hex-colour` covers `tl-ui.css` only, not the templates or the legacy `testlink.css`.

##### Follow-up fixes (2026-12-20, branch `2.0.0-20261220-ui-p22-fixes`)

- `execNotes` (fixed): `include/inc_head.tpl` read `$gui` with `property_exists($gui, ...)` (lines 74 and 78, there since the Phase 2 clone) and `execNotes.php` assigns no `$gui`, a fatal TypeError on PHP 8. The two tests are now `isset($gui) && property_exists($gui, ...)`; a page that sets `$gui` behaves exactly as before. The same bug also made `attachments/attachmentdelete.php` a fatal error page: both pages render now (`execNotes_exec` and `attachmentdelete` are no longer UNRESOLVED). The `attachmentdelete` run shows one console message of the browser, "Permissions policy violation: unload is not allowed", from the page's own `unload` handler; it was hidden before only because the page never rendered.
- `pluginView` (fixed): the "Actions" header and its `[Install]` / `[Uninstall]` cells now use the same class (`text-center`) instead of `align="center"` on the cells only, so the header sits over its link. Lint: `align-attr` 99 -> 97, baseline updated.
- Matrix `p22-verify` (69 captures at 1440x900) against `p20d-verify`: 58 identical, 10 different + 1 non-deterministic. The differences are the two pages above, `pluginView`, and the live-content pages of the earlier phases. `resultsGeneral` flips its PHP-error flag from run to run: the "error" is a `Deprecated:` notice from the bundled `third_party/codeplex/PHPExcel.php` (lines 806 and 832, `$pSheet` nullable parameters, PHP 8.4), which PHP prints only when it compiles that file, so it shows on a cold start and not on later runs. It is third-party code and the setting of `error_reporting` is not in the repo, so it was left alone; hiding `E_DEPRECATED` in the PHP configuration of the development machine removes it.
- NOT fixable here: `lib/general/show_help.php` needs `TL_HELP_RPATH` and a folder of help pages; the constant is defined nowhere, the repo has no help pages, and its only caller (`open_help_window()` in `testlink_library.js`) is called by no template or script. It is dead code of an old TestLink version, not a theme problem, and there is nothing to restore it from.


##### Flat controls (2026-12-20, branch `2.0.0-20261220-ui-p23-flat-controls`)

- Decision: go flat. The last legacy skin, `navbar.gif` (an opaque white-to-gray gradient), is gone from `testlink.css`.
- `div.menu_bar`: the `navbar.gif` background-image is removed; the bar is a solid `var(--bs-secondary-bg)`.
- `input[type=button|submit|reset]` and `button` (the non-`.btn` legacy buttons): `background: url(navbar.gif)` replaced by `var(--bs-secondary-bg)`. The hover, active and focus states used to slide the gradient with `background-position`; they now use `var(--bs-border-color)` as a solid colour.
- Text inputs, selects and textareas were already flat (`#f8f8f8`, `#fff` on focus), so they did not change.
- Check: matrix `p23-verify` vs `p22-verify` at 1440x900: 55 identical, 13 different + 1 non-deterministic. The known live-content pages account for most; `keywordsView`, `platformsView`, `platformsEdit_create` and `showMetrics_feat` differ by a few pixels only (checked by eye on `keywordsView`). `styleguide`: `legacySkinButtons` 4 to 0 (the legacy-button row now has the flat colour); the golden screenshots changed in one 264x17 px box and were refreshed with `--update`.
- Lint: no rule went up against the baseline.
- Left in place on purpose: the explanatory comments that mention `navbar.gif` (they document why the old rules existed).

##### Search page (2026-12-20, branch `2.0.0-20261220-ui-p24-search-page`)

- Request (screenshot from the user): on "Search on multiple entities" (`search/searchGUI.inc.tpl`, matrix page `fullTextSearch`) replace the check-all tick icons with Font Awesome, and fix the ugly alignment of the criteria fields.
- Icons: the four `toggle_all` images (Test Case, Test Suite, Requirement Specification, Requirement) are now `<i class="fas fa-check-double tl-toggle-all">`; the `onclick` handler is unchanged.
- Alignment: each criteria field (created by, edited by, keyword, custom field and value, the four dates, test case status, requirement type and status) is a `div.tl-search-field` with a fixed-width label column, the field and its icons, instead of `<br>`-separated text. Every field now starts at the same x position. Field names, ids, handlers and calendar popups are unchanged.
- CSS: a "Search page" block at the end of `testlink.css` (`.tl-search-field`, `.tl-sf-label`, `.tl-toggle-all`), no hex colours and no `!important`.
- Not changed: the same toggle icon in `testcases/include/tcSearchGUI.inc.tpl` and the requirement search form; they were not part of the request.

##### Plan: login page (2026-12-20, branch `2.0.0-20261220-ui-p25-login-page`, DONE)

Request: (1) center the login card again, as in the origin; (2) give the "Lost Password?" button a background colour that does not change on mouse over.

**Finding 1: why the card is in the top-left corner**
- Origin (`baseline/1440x900/login.png`): a 380 px card centered on the page, footer at the bottom. Today (`p23-verify/1440x900/login.png`): the card sits in the top-left corner.
- `testlink.css` still centers it: `.login-page { min-height: 100vh; display: flex; align-items: center; justify-content: center }`.
- Cause: since Phase 19 the consistency layer is on for every page, including the login page (`login-adminlte4.tpl` adds `html.tl-ui`). Its rule `html.tl-ui body { display: flow-root; height: auto; min-height: 100% }` (`tl-ui.css`, "no phantom scrollbar") is more specific than `.login-page` and wins, so the body is no longer a flex container and `min-height` is no longer the viewport height. The Phase 19 matrix compared pages for errors and overflow, not for position, so this was not flagged.

**Finding 2: the Lost Password button**
- Today it is `btn btn-outline-warning` (yellow outline, transparent background). Bootstrap fills it yellow on hover, and the `tl-ui` hover rule (`tl-ui.css` line 208) applies the hover variables to every `.btn`.

**Steps**
1. Branch `2.0.0-20261220-ui-p25-login-page` from p24 (done). Capture the baseline: `--only login,loginExpired,loginFirst,loginLost`.
2. Centering: add one scoped rule to the login block of `testlink.css`: `html.tl-ui body.login-page { display: flex; min-height: 100vh; }` (same specificity as the layer rule, and later in the load order, since `testlink.css` loads before `tl-ui.css`, so use the full `html.tl-ui body.login-page` selector to be sure). No change to `tl-ui.css`, so every other page keeps the no-phantom-scrollbar fix.
3. Lost Password button: in `login-adminlte4.tpl` change `btn-outline-warning` to `btn-warning` (solid yellow background, dark text from Bootstrap). In `testlink.css` pin the states: `#tl_lost_password { --bs-btn-hover-bg: var(--bs-btn-bg); --bs-btn-hover-border-color: var(--bs-btn-border-color); --bs-btn-hover-color: var(--bs-btn-color); --bs-btn-active-bg: var(--bs-btn-bg); --bs-btn-active-border-color: var(--bs-btn-border-color); --bs-btn-active-color: var(--bs-btn-color); }`. Setting the variables, not `!important`, keeps the lint at 0 new findings; the pointer cursor and the keyboard focus ring stay.
4. Verify: matrix on the four login pages (the other three use the same body class if they share the template; the capture shows it), then a full run vs `p23-verify` to prove no other page moved; a hover capture of the button (Playwright `hover()`, before and after, 0 differing pixels); lint; golden check (unaffected).
5. Record the outcome here and wait for "commit".

**Optional, needs your decision**
- The origin buttons were larger: the "Log in" button was about 38 px high with 1 rem text; the layer sets 32 px and a smaller font on every `.btn`. Centering does not depend on it. Restoring the origin size is one more scoped rule (`.login-page .btn { height: auto; font-size: 1rem; line-height: 1.5; padding: .375rem .75rem }`). I would include it if "as was in the origin" also covers the size.
- "New User?" stays outlined; only Lost Password was asked for.

**Risk**: low. Two scoped rules and one class change, all limited to `body.login-page` / `#tl_lost_password`.

**Outcome (implemented as planned; the button size was NOT changed, as requested)**
- `testlink.css`: `html.tl-ui body.login-page { display: flex; min-height: 100vh }` and an `#tl_lost_password` block that sets the hover and active variables equal to the normal ones. `login-adminlte4.tpl`: `btn-outline-warning` to `btn-warning`.
- Centering: the card box is x=530, w=380 at 1440 px, so 530 px on each side (origin: centered).
- Button: computed background, text and border are `rgb(255,193,7)`, `rgb(0,0,0)`, `rgb(255,193,7)` at rest, on hover and while pressed; the hover screenshot is byte-identical to the normal one; the cursor is still a pointer.
- Matrix `p25-login` (4 login pages) and `p25-verify` (full run) vs `p23-verify`: 52 identical, 16 different + 1 non-deterministic. Expected: the four login pages and `fullTextSearch` (previous branch). Others: the known live-content pages and 1-level antialiasing at box corners (`planAddTC_feat`, `keywordsView`, `platformsView`: 18 to 24 pixels); no metric changed.
- Lint: no rule went up against the baseline.

##### Plan: search page icons (2026-12-20, branch `2.0.0-20261220-ui-p26-search-icons`, DONE, all templates)

Request (screenshot `tl-cr03`): on "Search on multiple entities" replace the remaining image icons with equivalent Font Awesome icons: the information icon next to "Created by" and "Edited by", and the calendar and clear (red cross) icons on the four date rows.

**Current state**
- `search/searchGUI.inc.tpl` uses three theme images: `$tlImages.info_small` (2 times), `$tlImages.calendar` (4) and `$tlImages.clear` (4). They are the old `information_small.png`, `calendar.gif` and `trash.png` (set in `lib/functions/tlsmarty.inc.php`; the clear icon is a red cross drawn by the gif).
- The same three keys are used by 3 other adminlte4 templates (see "Optional scope").
- The page loads Font Awesome 6.2 (`fontawesome-free-6.2.0-web`). The adminlte4 templates already use the v5 names, which 6.2 still accepts (`fas fa-info-circle`, `fas fa-times-circle`), so the same names are used here.

**Mapping**
| now | new | colour (theme tokens, no hex) |
|---|---|---|
| info (`information_small.png`) | `<i class="fas fa-info-circle tl-ico-info" title="...">` | `var(--bs-info)` |
| calendar (`calendar.gif`) | `<i class="far fa-calendar-alt tl-ico-action" role="button" tabindex="0" title="show calendar" onclick="...">` | `var(--bs-primary)`, hover `var(--bs-link-hover-color)` |
| clear (`trash.png`, red cross) | `<i class="fas fa-times-circle tl-ico-clear" role="button" tabindex="0" title="clear date" onclick="...">` | `var(--bs-danger)`, hover darker via `var(--bs-danger-text-emphasis)` |

**Steps**
1. Branch p26 from p25 (done). Capture the baseline of the page: `--only fullTextSearch` (label `p26-before`).
2. `searchGUI.inc.tpl`: swap the 10 `<img>` tags for `<i>` elements as in the table. The `title` text, the `onclick` handlers (`showCal(...)`, clearing the field) and the `{$labels...}` keys stay exactly as they are. Add `role="button" tabindex="0"` and an `onkeydown` handler that calls the same code on Enter or Space for the two clickable icons, so the keyboard can use them (the images could not be reached by keyboard; this is a small gain, not a behaviour change for the mouse). The info icon stays a plain, non-clickable icon with its tooltip.
3. `testlink.css`: extend the "Search page" block with `.tl-ico-info`, `.tl-ico-action`, `.tl-ico-clear` (colour, `cursor: pointer`, hover colour, `font-size: 1rem`, a visible focus ring from `:focus-visible`). The existing `.tl-search-field > img { cursor: pointer }` rule becomes unused and is removed in the same change. No hex colours, no `!important`.
4. Check: before/after captures (only the icon pixels may change); a Playwright test that clicks the calendar icon (the date picker opens and sets a value) and the clear icon (the field is emptied), and that Enter on a focused icon does the same; computed colours; lint (no new findings; the `<img>` removals do not affect it); the golden check is unaffected (style guide not touched).
5. Record the outcome here and wait for "commit".

**Optional scope (needs your decision)**
- The same three images are used in `events/eventviewer.tpl` (calendar and clear, 2 date rows), `usermanagement/usersEdit.tpl` (calendar and clear, 1 row), `include/inc_filter_panel.tpl` (info, 1) and `plan/planUrgency.tpl` (info, 2). Doing them in the same branch keeps one icon language across the theme; it adds 4 templates and a matrix run for those pages. I would include them if you want consistency everywhere, otherwise only the search page is changed.
- The date selector built in PHP (`lib/functions/date_api.php`, `create_date_selection_set()`, used by pages that print dates through PHP) still prints `calendar.gif` and `trash.png`. It is shared with the dashio theme, so it is left alone.
- The theme image keys (`calendar`, `clear`, `info_small`) stay defined in `tlsmarty.inc.php`, because the dashio theme and the PHP date selector still use them.

**Risk**: low. Presentation only, no change to names, ids or handlers. The one behavioural addition is keyboard access to the two clickable icons.

**Outcome (implemented with the optional scope: all five templates)**
- Templates: `search/searchGUI.inc.tpl` (2 info, 4 calendar, 4 clear), `events/eventviewer.tpl` (2 calendar, 2 clear), `usermanagement/usersEdit.tpl` (1 calendar, 1 clear), `include/inc_filter_panel.tpl` (1 info), `plan/planUrgency.tpl` (2 info): 5 info + 7 calendar + 7 clear images replaced; no `tlImages.info_small|calendar|clear` reference is left in the adminlte4 templates. Titles and `onclick` code were copied unchanged. The key handler uses no braces (Smarty would read `{` + text as a tag).
- Icons: `fas fa-info-circle` (info), `far fa-calendar-alt` (calendar), `fas fa-times-circle` (clear), with `role="button" tabindex="0"` and Enter/Space handling on the two clickable ones.
- CSS: a "Small icons" block at the end of `testlink.css` (`.tl-ico-info`, `.tl-ico-action`, `.tl-ico-clear`, hover and `:focus-visible`), colours from theme tokens (`--bs-info`, `--bs-primary`, `--bs-danger`); the now unused `.tl-search-field > img` rule was removed.
- Playwright test (44 checks, all pass): no old image left on the search page, the event viewer and the user edit page; every icon renders a glyph with a size; on all 7 date fields the calendar icon opens the picker (mouse and keyboard) and the clear icon empties the field (mouse, Enter, Space); the info icon keeps its tooltip.
- Matrix `p26-verify` vs `p25-verify`: 54 identical, 14 different + 1 non-deterministic. Expected: `fullTextSearch`, `eventviewer`, `usersEdit_create`, and the pages with the filter panel (`planAddTC_feat`, `planUpdateTC_feat`, `assignExec_feat`); the rest are the known live-content pages. No page metric changed except through the removed images.
- Not visually checked: the owner-filter info icon (`inc_filter_panel.tpl`, needs the "assigned to" filter) and the test plan urgency page (`planUrgency.tpl`) are not in the matrix; they were converted by the same pattern, which the three tested pages prove, and should be looked at once by hand.
- Left alone: `lib/functions/date_api.php` (`create_date_selection_set()`, shared with the dashio theme) and the image keys in `tlsmarty.inc.php`.
- Lint: no rule went up against the baseline.

---

## 6. The migration recipe for one page (used in phases 11-18)

1. **Baseline**: capture "before" screenshots (1440 and 1000 px) and the console / network log.
2. **Opt in**: add `uiv2="yes"` to its `inc_head.tpl` include (or the shell equivalent).
3. **Look**: compare with the style guide. Fix page-specific differences in the template, **in this order**: (a) delete layout hacks (fixed heights, `<p>&nbsp;` spacers, `<br>` for spacing); (b) replace inline styles by tokens / utility classes (`d-flex gap-2 mb-3`, `fs-6 fw-semibold`...); (c) fix button **meaning** (primary / neutral / destructive); (d) add a real `<label>` where a control only has an icon or a title.
4. **Do not change** ids, names, `onclick` code, form actions or hidden fields.
5. **Verify**: screenshots (expected differences only in styled areas), no new console error, no 404, no horizontal overflow, no overlapping elements, relevant smoke-checklist items, keyboard tab order, axe contrast.
6. **Responsive**: 1000 px and 1440 px; toolbars wrap, tables scroll inside their box, no clipped controls.
7. **Commit** with the page list in the message; keep the "after" screenshots in `docs/ui-consistency/`.

**Definition of done for a page**: no inline style left that duplicates a token, no legacy button / input skin visible, the same fonts, spacing, colours and focus style as the style guide, and the smoke checklist items for that page pass.

---

## 7. Verification toolkit

| Check | Tool | When |
|---|---|---|
| Style guide screenshot diff (all components) | Playwright + `png-diff.js` | every phase |
| Page matrix screenshots (before / after) | `tools/ui-matrix.js` (new, built from the existing capture scripts) | every phase, 2 widths |
| Console errors, failed requests | same script | every phase |
| Overflow and overlap detector (element boxes versus table header and toolbar) | same script | every phase (this would have caught the original assign-exec bug) |
| Contrast and basic accessibility | `@axe-core/playwright` | phases 5-9 and each rollout |
| Functional contract | `docs/adminlte4-smoke-checklist.md` | each rollout phase (relevant sections) and phase 19 |
| Not-opted-in pages are pixel-identical | matrix on the whole list | phases 3-10 |
| Lint trend | `tools/ui-lint.js` | from phase 21, and as a report from phase 0 |

Reports are written to `docs/ui-consistency/phase-NN-report.md` in the same format as the existing `adminlte4-phase4-verify-report.md`.

---

## 8. Page inventory and verification list per area

| Area | Key templates | Notes for verification |
|---|---|---|
| F1 Plan | `plan/tc_exec_assignment_flat`, `planView`, `buildView`, `planEdit`, `planAddTC`, `planTCNavigator`, `planUrgency`, `planUpdateTC`, `planMilestones*` | toggles (AJAX), toasts, tree pane, platforms, bulk assign |
| F2 Admin CRUD | `project/*`, `platforms/*`, `keywords/*`, `cfields/*`, `issuetrackers/*`, `codetrackers/*`, `usermanagement/*`, `events/*` | DataTables, delete confirmation, import / export forms, user role matrix |
| F3 Shells and navigators | `searchForm`, `search/*`, `include/inc_filter_panel`, `inc_tree_control`, `execute/execNavigator`, `testcases/tcTree`, `requirements/reqSpecListTree` | shared: verify every consumer page |
| F4 Requirements | `requirements/*` | compare views (26 / 24 inline styles), editors, relations |
| F5 Results | `results/*` | print preview, export, charts, status colours |
| F6 Login / feedback / attachments | `login/*`, `feedback/*`, `attachments/*` | login card (already hand-fixed), upload dialogs |
| F7 Execution | `execute/*` | status colours, bug dialog, history, steps, attachments, keyboard flow |
| F8 Test specification | `testcases/*` | TinyMCE / CKEditor, step tables, tree drag and drop, copy / move dialogs |

---

## 9. Risks

| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Hand edits of `testlink.css` erased by the stale generator (F1) | High if nobody is told | High | Phase 1, first thing |
| Element-level selectors reach a third-party widget | Medium | Medium | Exclusion zones on the style guide; `:not()` guards; matrix includes pages with each widget |
| Text reflow after the font change breaks narrow layouts | Medium | Low-Medium | Phase 4 alone; screenshots at 1000 px |
| Shared includes (`inc_filter_panel`, `inc_head`) change many pages at once | Medium | High | Opt-in flag; phase 10 verified on every consumer page |
| Removing an inline style removes a behaviour (for example `display:none` toggled by script) | Medium | Medium | Recipe step 4: grep the id / class in JS before touching a `style=`; keep inline `display` that scripts toggle |
| Stale browser cache | High | Low | `?v=N` bump on every CSS change (rule in 4.3) |
| Reports / print layouts degrade | Medium | Medium | Phase 15 includes print preview; `tl-ui` rules wrapped in `@media screen` where needed |
| Scope creep ("while we are here") | High | Medium | One concern per phase; anything else goes to the backlog list in `docs/ui-consistency/README.md` |

**Rollback summary**: per page (remove the flag), global (config switch), per phase (git revert). Until Phase 19 the legacy styles are still in place, so a rollback never depends on restoring old CSS.

---

## 10. Decisions to confirm (recommended default in bold)

| # | Decision | Options | Recommendation |
|---|---|---|---|
| D1 | Base font | **system / Bootstrap stack (what already renders)**, or Trebuchet MS | System stack: consistent with AdminLTE, no files to ship |
| D2 | Ship "Source Sans 3" locally? | **Not now**, or vendor it | Revisit after Phase 19 |
| D3 | Icons | **Keep PNG icons, normalise size** now; FontAwesome swap later | Smaller blast radius |
| D4 | Table header | **Solid primary with white text (as on the reference page)**, or light gray | Keep the reference |
| D5 | Control height | **32 px default / 26 px compact**, or keep 26 px everywhere | Matches inputs and buttons in one row |
| D6 | Print / report pages | **Include (Phase 15), screen-only restyle**, or exclude | Include, print CSS untouched |
| D7 | Dark mode | **Out of scope**, or tokens ready for it | Tokens use Bootstrap variables, so it stays possible later |
| D8 | Browsers to test | **Chrome + Edge + Firefox (latest)** | `:is()`, `:where()`, `:has()` need these versions or newer |

---

## 11. Out of scope

1. The `dashio` theme and the shared `input_dimensions.conf`.
2. Replacing ExtJS, `chosen`, DataTables, TinyMCE / CKEditor, Wunderbaum with other libraries.
3. Changing the iframe architecture of the shell.
4. Any PHP, database or language-file change (the only PHP touch is the one-line `$tlUiEnabled` assign in Phase 3).
5. Result status colours (kept as they are).

---

## 12. Appendix A: first lines of `tl-ui.css` (shape only)

```css
/* tl-ui.css - consistent UI layer. Rules start with html.tl-ui. No !important. */
:root {
  --tl-font: var(--bs-font-sans-serif);
  --tl-fs-base: .875rem;  --tl-fs-sm: .8125rem;
  --tl-radius: .25rem;    --tl-radius-lg: .5rem;
  --tl-control-h: 2rem;   --tl-control-h-compact: 1.625rem;
  --tl-gap: .5rem;
  --tl-surface-page: #f4f6f9;  --tl-surface-card: #fff;
  --tl-border: var(--bs-border-color);
  --tl-panel-head: var(--bs-tertiary-bg);
  --tl-table-head: var(--bs-primary);
}
html.tl-ui body { font-family: var(--tl-font); font-size: var(--tl-fs-base); }
html.tl-ui h1, html.tl-ui h1.title { font-size: 1.25rem; font-weight: 600; border-bottom: 2px solid var(--bs-primary); }
html.tl-ui :is(input[type=button], input[type=submit], input[type=reset], button):not(.btn) { /* neutral button */ }
html.tl-ui .btn { background-image: none; background-color: var(--bs-btn-bg); /* ... */ }
```

## 13. Appendix B: current state of the reference page, for comparison

Reference screenshot of 2026-12-18 22:39 (right pane: toolbar in normal flow, readable buttons, sticky blue table header; left pane: panels, tree box). The five items of section 3.3 are the only known gaps.

## 14. Auth pages (branch `2.0.0-20261220-ui-p27-auth-pages`)

`firstLogin.php` and `lostPassword.php` now use the login card look, with a "Back to login" link and a shared head, card header and footer that the login page uses too (login pixels unchanged). Details and evidence: `docs/PLAN_auth_pages_look_and_feel.md`. The external-password message was left out on purpose.
