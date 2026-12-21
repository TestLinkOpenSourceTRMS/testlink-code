# TestLink UI style guide (AdminLTE 4 theme)

Scope: `gui/templates/adminlte4` only. The `dashio` theme is not touched.
Living reference: open `docs/ui-style-guide.html` (see "How to view" below). It shows every
component in every state. It is also the cheapest regression test: each phase of
`docs/PLAN_adminlte4_ui_consistency.md` re-captures it and compares.

Knowledge is power: this page explains *why* each rule exists, so a new test designer or
developer can see what is happening instead of copying blindly.

## 1. How the layers fit

| Layer | File | Role |
|---|---|---|
| Framework | `third_party/adminlte/4.10.4/dist/css/adminlte.min.css` (Bootstrap 5.3.9 inside) | base look, `.btn`, `.form-control`, `.table`, variables `--bs-*` |
| Legacy app CSS | `gui/themes/adminlte4/css/testlink.css` | old TestLink rules (hand-maintained, do not regenerate). Still styles every page |
| Consistent layer | `gui/themes/adminlte4/css/tl-ui.css` | the tokens below, and (from Phase 3) rules under `html.tl-ui` |

A page that has not opted in (`<html class="tl-ui">` absent) renders exactly as before.
Since Phase 3 `tl-ui.css` also holds rules, all of them under `html.tl-ui`.

## 2. Design tokens (`:root` in `tl-ui.css`)

| Token | Value | Used for |
|---|---|---|
| `--tl-font` | `var(--bs-font-sans-serif)` | the one font stack, everywhere |
| `--tl-fs-base` | `.875rem` (14 px) | body text, labels |
| `--tl-fs-sm` | `.8125rem` (13 px) | buttons, table cells, panel headers, hints |
| `--tl-h1-size` / `-h2-` / `-h3-` | `1.25rem` / `1.0625rem` / `.9375rem`, weight `--tl-fw-heading` (600) | page title, section, block |
| `--tl-radius` / `--tl-radius-lg` | `.25rem` / `.5rem` | controls / cards |
| `--tl-control-h` | `2rem` (32 px) | default height of button, input, select |
| `--tl-control-h-compact` | `1.625rem` (26 px) | compact rows and toolbars |
| `--tl-space-1..4` | `.25 / .5 / 1 / 1.5 rem` | the only spacing steps |
| `--tl-gap`, `--tl-card-pad` | `.5rem`, `1rem` | toolbar gap, card padding |
| `--tl-surface-page` / `--tl-surface-card` | `#f4f6f9` / `#fff` | backgrounds |
| `--tl-border` | `var(--bs-border-color)` | every border |
| `--tl-panel-head` | `var(--bs-tertiary-bg)` | panel and fieldset header |
| `--tl-table-head` / `-text` | `var(--bs-primary)` / `#fff` | table header row |
| `--tl-checkbox-border` | `#6c757d` | checkbox and radio border (visible on white) |

Result colours (passed, failed, blocked, not run) are semantic and are **not** tokens
here: they keep their current values.

## 3. Component rules

| Component | Rule | Why |
|---|---|---|
| Primary action | `btn btn-primary`, **one per toolbar** | the eye finds the main action |
| Neutral action (expand, cancel, back) | `btn btn-outline-secondary` | secondary, no competition |
| Destructive action (remove, delete) | `btn btn-outline-danger` | red means "careful" |
| Icon-only action in a table row | 16 px icon, `vertical-align: middle`, hover highlight, `title` tooltip | icons without text need a tooltip |
| Text input, select, textarea | Bootstrap look (`form-control`, `form-select`), height `--tl-control-h` | controls in one row must align |
| Multi-select (`chosen`) | same border, radius, focus ring as inputs; placeholder visible | looks like the other inputs |
| Checkbox with text | real `<label for>` | clicking the text toggles it; screen readers read it |
| Card | white, `--tl-border`, radius `--tl-radius-lg`, padding `--tl-card-pad` (replaces `workBack`) | one container look |
| Panel with header | header on `--tl-panel-head`, weight 600, white body | replaces the ExtJS `x-panel` look |
| Table | header `--tl-table-head`, rows `align-middle`, compact padding, sticky header on long lists | readable lists |
| Messages | one look for info / success / warning / error | consistent feedback |

Note: `{#BUTTON_CLASS#}` expands to `btn btn-primary btn-xs`. `btn-xs` does not exist in
Bootstrap 5, so it does nothing today; the layer will give it meaning.

## 4. Do and don't (for everyone writing CSS or templates)

1. **Do** put new styles in `tl-ui.css` under `html.tl-ui`. **Don't** add rules to the
   old part of `testlink.css`.
2. **Don't** add inline `style=`, `<font>`, `bgcolor`, `align=`.
3. **Do** use only the button classes of section 3; take colours and sizes from tokens.
4. **Don't** use `!important`. The only exception is beating an inline style that cannot be
   removed yet, with a comment saying so.
5. **Don't** restyle third-party widgets (list in section 5). Check them on the style guide.
6. When `testlink.css` or `tl-ui.css` changes, bump its `?v=N` so browsers do not keep the
   old file (`lib/functions/tlsmarty.inc.php` for `testlink.css`).

## 5. Third-party widgets: exclusion zones

These bring their own look. The layer must not change them; each phase re-checks them on
the style guide page.

| Widget | Selectors |
|---|---|
| ExtJS | `.x-*` |
| TinyMCE | `.mce-*` |
| CKEditor | `.cke*` |
| DataTables | `.dataTables_*` |
| Wunderbaum | `.wunderbaum`, `.wb-*` |
| chosen | `.chosen-*` internals |
| jQuery UI | `.ui-*` |

## 6. How to view the style guide

`docs/ui-style-guide.html` uses relative links to the repo, so it works two ways:

- through Apache: `http://localhost/tl20-git/docs/ui-style-guide.html`
- opened as a file from the repo (`file:///.../tl20-git/docs/ui-style-guide.html`).

Capture it with `node tools/ui-matrix.js --label <phase> --only styleguide`
(the page is part of the matrix from Phase 2) and compare with `tools/ui-compare.js`.

Until a phase says otherwise, the page shows the **current** look of each component. Its
purpose in Phase 2 is the "before" picture; later phases make it converge on this guide.

## 7. How a page gets the layer (Phase 3 opt-in, default since Phase 19)

1. Every page whose template includes the head
   (`{include file="inc_head.tpl" openHead="yes"}`) gets the layer: `inc_head.tpl` links
   `css/tl-ui.css?v=N` and adds the class `tl-ui` to `<html>` (before the body is drawn, so there
   is no flash). The main shell (`mainPage.tpl`) and the login page do the same on their own.
   There is no per-page attribute: the opt-in attribute of Phases 3-18 (`uiv2="yes"`) was
   ignored in Phase 19 and removed from the templates in Phase 20.
2. Check the page with `node tools/ui-matrix.js` (add a row for it) and compare with
   `node tools/ui-compare.js baseline <run>`.
3. The rollback is global: set `$tlCfg->gui->tl_ui_enabled = false;` in `custom_config.inc.php`
   (default `true` in `config.inc.php`); `tl-ui.css` is then never linked and no page gets the class.
   There is no per-page opt-out any more. A document that must keep its own look (the three
   `*-model-marcobiedermann` login pages) simply does not include `inc_head.tpl`.
4. When you change `tl-ui.css`, bump `?v=N` in `inc_head.tpl`, `mainPage.tpl` and the login page.

Pilot pages: the Assign Test Case Execution pair (`plan/tc_exec_assignment_flat.tpl` and
`plan/planTCNavigator.tpl`). The navigator is shared by the other plan features, so their
tree pane is opted in too. Standalone shells (`mainPage`, `frmInner`, `workbench`, `navBar`,
`login`) get the same two lines when their phase opts them in.

What the layer does today (pilot foundation): one font stack, buttons and inputs of one
height (`--tl-control-h`; the dense tree pane uses the compact height), Bootstrap look for
legacy selects and inputs, chosen like an input, one keyboard focus ring, and no phantom page
scrollbar (`body` sized by `min-height` instead of `height:100%`).

Typography (Phase 4): headings h1 to h6 use the heading tokens (weight 600; h1 has the primary
underline), unclassed links use the Bootstrap link colours (classed links such as buttons, nav
and tabs are untouched), `small` is 13 px, `code`, `kbd`, `samp` and `pre` use the monospace
stack (legacy `pre` was Arial), labels have weight 500 except checkbox and radio texts.
Nothing inside `html.tl-ui` refers to Trebuchet MS or Arial any more.

Preview a page under the layer without editing its template:
`node tools/ui-matrix.js --label x --force-tl-ui --only planView` (adds `--ui-css <path>` to
test another version of the stylesheet).

The style guide page links `tl-ui.css` and has the class, so from Phase 3 it shows the result
of the layer, not only the old look.

## Buttons (Phase 5)

All rules live in `gui/themes/adminlte4/css/tl-ui.css`, are scoped to `html.tl-ui`, which `inc_head.tpl` adds to every page while `$tlCfg->gui->tl_ui_enabled` is true (since Phase 19; before that only pages with `uiv2="yes"` had it).

### Why: four button dialects exist in the templates

| Dialect | Markup | Result with `tl-ui` |
|---|---|---|
| 1. Bootstrap 5 | `class="btn btn-primary"` | Unchanged Bootstrap look |
| 2. TestLink `{#BUTTON_CLASS#}` | `btn btn-primary btn-xs` | Primary button at the default size (see below) |
| 3. Legacy, unclassed | `<input type="button">`, `<input type="submit">`, `<button>` | Neutral outline (outline-secondary), same box as `.btn` |
| 4. Bootstrap 3 / Dashio leftovers | `btn-default`, `btn-small`, `btn-block`, `btn-theme`, `btn-theme04` | Mapped to the Bootstrap 5 equivalent |

Knowledge is power: the legacy skin (a gradient image, 9pt font, a 4px top margin) is what made unclassed buttons look different on every page. With `tl-ui` it is replaced by the same variables Bootstrap uses.

### Rules

- **Size:** one default height (`--tl-control-h`, 2rem) for buttons, inputs, selects and chosen boxes, so a row of controls lines up. `btn-xs` is deliberately the default size, not smaller. Use `.btn-sm` (or `btn-small`) for the compact 26 px size.
- **States:** hover and active follow Bootstrap; one disabled style (`opacity .65`, no pointer events); one focus ring, shown for keyboard focus only (`:focus-visible`).
- **Icon plus text:** `button.btn` and `a.btn` use flex with a `.4rem` gap, so Font Awesome icons are spaced evenly.
- **Groups:** `.groupBtn` is a wrapping flex row with `--tl-gap`. Inline `text-align:right` or `center` on the group still works (mapped to `justify-content`). New templates should use `.tl-btn-row` instead of inline styles.
- **Button groups** (`.btn-group`) keep square inner corners.
- **Widget buttons are not touched:** TinyMCE (`mce-*`), CKEditor (`cke_*`), DataTables (`dt-button`, `paginate_button`), jQuery UI (`ui-button`) and ExtJS (`x-btn*`) are excluded from every button rule.

### Checking your work

- `node tools/ui-contrast.js` measures the WCAG contrast of every style-guide button in the normal and hover states (target: 4.5:1 or better; Phase 5 result: 43 buttons, none below).
- `docs/ui-style-guide.html` shows every dialect, size, state, group and the widget buttons that must not change.
- `node tools/ui-matrix.js --force-tl-ui` previews how not-yet-migrated pages would look.


## Form controls (Phase 6)

All rules live in `gui/themes/adminlte4/css/tl-ui.css`, are scoped to `html.tl-ui`, which `inc_head.tpl` adds to every page while `$tlCfg->gui->tl_ui_enabled` is true (since Phase 19; before that only pages with `uiv2="yes"` had it).

### What is covered

| Control | Result with `tl-ui` |
|---|---|
| Text, password, number, search, date, email, url, tel, untyped input, select, textarea | Bootstrap look, height `--tl-control-h`, no legacy 4 px top margin |
| `.form-control` / `.form-select` | Same height and focus ring. `.form-control-sm` / `.form-select-sm` stay compact (26 px) |
| Multi-select / `select[size]` | Auto height, same border, no dropdown arrow |
| File input | Same border and radius; the file button uses the neutral outline |
| Checkbox / radio | 16 px, visible border, primary accent, keyboard focus ring |
| Fieldset / legend | Card-like group: white surface, token border, heading-weight legend. `fieldset.groupBtn` stays the Phase 5 button row |
| Form table (`table.common` label / field rows) | Label and control vertically centred on one baseline |
| Required field | A `*` after a form-table `<th>` or after a `<label>` that sits immediately before a `[required]` control. Labels that already print ` *` in a `<td>` are left alone |
| Validation | `:user-invalid` and `.is-invalid` use the danger border. `validate.js` still paints the pink inline background on error |
| Date field | Calendar and clear icons align with the text box. The popup is Ext.DatePicker and is not restyled |
| chosen | Same border, radius, height and focus ring as inputs; placeholder uses the secondary text colour |

Knowledge is power: the legacy skin put a 4 px top margin on every input, so a label and its field never shared one baseline. Removing that margin is what lines the row up.

### Checking your work

- `docs/ui-style-guide.html` section 3 shows Bootstrap controls, legacy controls, checkboxes, fieldset, a Users-edit form table, a required field and an invalid field.
- Preview a form page that is not opted in yet: `node tools/ui-matrix.js --label x --force-tl-ui --only usersEdit_create,platformsView,planView`.
- Pages that have not opted in must stay pixel-identical to the baseline.

## Containers and page header (Phase 7)

Everything is in `tl-ui.css`, scoped to `html.tl-ui`. Pages that have not opted in are unchanged.

| Piece | Markup | What it gets |
|---|---|---|
| Page card | `div.workBack` | White card, 1px border, `--tl-radius-lg`, `.5rem` margin. Padding is left to page classes (for example `.tl-assign-toolbar`). |
| Page header | `.tl-page-header` > `h1` + `.tl-page-subtitle` + `.tl-page-actions` | Title, optional subtitle and actions on the right, one primary underline under the whole row. For new templates. |
| Tab strip | `ul.nav.nav-pills` > `li.active` > `a` (user management, Bootstrap 3 markup) | Bootstrap tabs look: active tab on the card colour with a primary top edge, hover on inactive tabs. Markup unchanged. The old `div.tabMenu` of `tabsmenu.tpl` is not included by any page, so it has no rule. |
| Titled button row | `fieldset.groupBtn` > `h2` + buttons | The title takes the first row, the buttons share one gap. Without this the title would sit in the button row. |
| Tree box | `div.tree` | Card colour, 1px border, `--tl-radius-md`, scrolls. |
| Panels | `.x-panel-header` + `.x-panel-body` as siblings (Settings, Filters, Expand/Collapse) | Header on `--tl-panel-head`, body on the card colour. CSS only. |
| Fixed header | `#header-wrap` and `body.fixedheader` (planAddTC) | Back to normal flow: no `position:fixed`, no 120 px body padding. |

Knowledge is power: why panels are matched by structure and not by class alone. Real ExtJS widgets (`.x-panel > .x-panel-header`, anything inside `.x-window`, grids) compute their sizes from their own borders and paddings. Restyling them would break their layout, so the rules skip them. The hand-written panels in the navigators only borrow the ExtJS class names, so they are safe to restyle.

New token: `--tl-radius-md` (.375rem) for panels, tabs and tree boxes.

### Checking your work

- `docs/ui-style-guide.html`, section 5, shows every piece, including a real ExtJS panel that must not change.
- `node tools/ui-matrix.js --label p07-containers` then `node tools/ui-compare.js p06-forms p07-containers`: only pages that opted in may differ.

## Tables, row actions and icons (Phase 8)

All rules are in `tl-ui.css`, scoped to `html.tl-ui`. Pages that have not opted in are unchanged.

### Data tables

These legacy classes now share one look, the one of the Assign page: `table.common`, `table.simple`, `table.simple_tableruler`, `table.tableruler`, `table.exec_history`, `table.link_and_exec`, `table.mainTable`.

| Part | Look |
|---|---|
| Header (`th` in a row that has no `td`) | Primary colour, white bold text, left aligned, no gradient image |
| Row label (`th` beside `td` cells, as in form tables) | Panel-header colour, dark text, weight 500. Inline `style="background:none"` in a template still wins. |
| Cells (`td`) | `.3rem .5rem` padding, one light line under each row, no vertical lines |
| Caption | Panel-header colour, bold, left aligned |
| Row hover | `.tableruler` and `.simple_tableruler` only: a light overlay (`--tl-row-hover`) |
| Font | `--tl-fs-sm` (13 px) for every data table |

What stays as it is, on purpose:
- **Widths, margins and cell alignment.** Cells stay top-aligned because many contain several lines (steps, summaries). A list of single-line rows adds Bootstrap's `.align-middle`, as the Assign page does.
- **Result status colours.** The hover is an overlay (`box-shadow`), not a background, so a coloured status cell keeps its colour when the pointer is on the row. Aligning the shape of the status cells (badge or cell) is left to the Execution phase, where they are drawn.
- **Tables that already have Bootstrap's `.table`** (the Assign page): they are the reference.
- **`table.smallGrey`**: it lays out filters and options, it is not a data table.
- **ExtJS grids and DataTables bodies.** DataTables only gets the same header colour and calmer text for its length, filter and info lines. Sorting arrows and paging buttons are untouched.

Knowledge is power: why one `!important` is used. The legacy rule `table.simple_tableruler tr:hover { background:#CDDEF3 !important }` paints the whole row blue. Only another `!important` can cancel it, so `tl-ui.css` has one, next to the hover rule, with a comment. The other `!important` is `body.fixedheader` from Phase 7.

### Row actions

| Markup | What it gets |
|---|---|
| `<img class="clickable" ...>` (72 uses, existing PNGs) | Pointer, vertical centring, a light hover tile. No size change, so rows do not grow. |
| `<button type="button" class="tl-icon-btn" title="Edit" aria-label="Edit">` + `<img>` or `<i class="fa-solid ...">` | A 28 px click target with a 16 px icon, hover tile, focus ring. Add `tl-icon-btn-danger` for a destructive action. For new templates. |

CSS cannot add a missing `title` or `alt` to an old icon. Add them in the template when its page is migrated. PNG icons keep their own size (most are 16 px, a few are 11 px): stretching a small PNG would blur it.

### Checking your work

- `docs/ui-style-guide.html`, sections 6 and 9, shows the tables, the status-colour hover and both icon patterns.
- `node tools/ui-contrast.js` still covers the buttons. The table header is white on the primary colour (4.5:1).

## Messages and feedback (Phase 9)

Everything is in `tl-ui.css`, scoped to `html.tl-ui`. Pages that have not opted in are unchanged. No message text, order or condition changes: this phase is only the look.

| Legacy markup | Variant | Where it comes from |
|---|---|---|
| `div.error`, `p.error` | danger | `inc_update.tpl` (failed operation), controllers |
| `div.warning`, `p.warning`, `div.warning_soft` | warning | `inc_update.tpl` (soft feedback), forms |
| `div.success`, `div.tl-msg-success` | success | `inc_update.tpl` adds `tl-msg-success` to its "operation succeeded" message |
| `div.info`, `p.info` | info | pages that show an import result, a hint, "no data" |
| `div.user_feedback` | info (neutral) | `inc_update.tpl`, history and event pages. It can carry any kind of text, so without a type it is neutral. |

Look: left aligned, boxed, text on a pale tint, in the same colours as Bootstrap's `.alert`. The legacy look was centred, bold and 110% with no box, and the colour was the only signal.

Knowledge is power: why the new colours. The legacy `.warning` orange (`#FF6600`) has a contrast of only 3:1 on white, below the 4.5:1 rule. Text on the pale tints is at 7:1 or better (measured values are in `docs/ui-consistency/p09-contrast.json`).

What is not touched, on purpose:
- Inline `span`/`td` with these classes keep their place; only the text colour of `.warning` is fixed. This covers text that scripts fill in next to a field.
- `div.messages`, the blue banner of the execution pages: it comes with the Execution phase (17).
- Dialogs (`TLDialog`): they are Bootstrap modals already, and their buttons follow the Phase 5 button rules.
- The toast of the AJAX toggles: its look is set inline by `tl_toggle.js`. New code that needs a toast uses `.tl-toast`, which has the same colours.
- Empty blocks: `div.user_feedback:empty` is hidden, so an empty block never draws an empty box. A block that holds only a space or a line break will still show as a thin box; remove the empty element in the template when its page is migrated.

### Checking your work

- `docs/ui-style-guide.html`, section 7, shows every variant, the empty block and the inline warning.
- `node tools/ui-matrix.js --label x --force-tl-ui` previews the look on pages that are not opted in yet.

## Shared navigators and trees (Phase 10)

The filter panel (`inc_filter_panel.tpl`), the Expand / Collapse buttons (`inc_tree_control.tpl`, `tree_control_add_tc_navigator.inc.tpl`) and the tree page of each feature are shared by many pages. This phase does not change how any page looks unless it opted in. It only replaces inline styles with classes, so that `tl-ui.css` can govern them without `!important`.

| Was (inline style) | Now (class) | Page that has not opted in | Page that opted in |
|---|---|---|---|
| `style="overflow: visible;"` on panels and the settings table | `tl-fp-vis` | identical (`html:not(.tl-ui)` rule in `testlink.css`) | same rule in `tl-ui.css` |
| `style="padding-top: 3px; overflow: visible;"` on the panel body | `tl-fp-body` | identical | same |
| `style="width:98%;"` on the `smallGrey` tables | `tl-fp-w98` | identical | same |
| `style="font-size: 90%;"` on buttons and checkboxes | `data-tl-sm="1"` | identical | removed: the Phase 5 button size governs |
| tree buttons box (`padding`, `border:1px solid #99BBE8`) | `tl-tree-ctrl` | identical | no frame, buttons side by side |
| `<div id="tree_div" style="overflow:auto; height:100%; border:...">` | `class="tl-tree-box"` | identical | fills the remaining height, own scrollbar, card border |
| `<div style="margin: 3px;">` (add test cases tree) | `tl-nav-m3` | identical | no extra margin |

New wrapper `div.tl-nav-wrap` around the title, filter panel and tree in `execNavigator`, `tcTree`, `reqSpecListTree` and `planAddTCNavigator`. On pages that have not opted in it is `display: contents` (it has no box, so nothing moves). On a page that opted in it is the same padded column as the pilot `.tl-nav-pane`: exactly as tall as the frame, the tree takes the remaining height.

Knowledge is power: the Settings and Filters panels become real ExtJS panels at run time (`inc_filter_panel_js.tpl`), and the Phase 7 panel rules skip real ExtJS panels on purpose. That is why `.tl-nav-wrap` has its own panel rules.

What is not touched: Wunderbaum and ExtJS tree internals, and the pilot `planTCNavigator.tpl` (it keeps `.tl-nav-pane`).

Known leftover: `inc_filter_panel.tpl` line 549 has a typing error (`" "style=` with a stray quote), so that padding was never applied. It is left as it is, because fixing it would change how that page looks today. Clean it up when the page opts in.

Known leftover 2: the Expand / Collapse tree buttons take their class from {#BUTTON_CLASS#}, which only some navigator templates load (input_dimensions.conf). Where it is not loaded (requirements and add-test-cases trees) the two buttons render as plain grey buttons, not primary blue as in the pilot. Fixing it means loading the config in those templates, which changes how they look today, so it goes with their own opt-in phase.

The four navigators opt in with their feature: add-test-cases tree with Plan management (11), requirements tree (14), execution tree (17), test specification tree (18). Until then `node tools/ui-matrix.js --label x --force-tl-ui` previews them.

## Guardrails (Phase 21)

Three checks keep the migration from sliding back. Run them before you commit a change to the theme; the PR checklist (`docs/UI_PR_CHECKLIST.md`) lists them.

| Check | Command | Fails when |
|---|---|---|
| Legacy patterns | `node tools/ui-lint.js` | any count goes up against `docs/ui-consistency/lint-baseline.json`: a new inline `style=`, `<font>`, `bgcolor=`, `align=`, a button without a `btn` class, `!important` or a hex colour outside the tokens in `tl-ui.css` |
| Style guide | `node tools/ui-styleguide-check.js` | the page `docs/ui-style-guide.html` no longer matches `docs/ui-consistency/golden/` |
| Pages | `node tools/ui-matrix.js` and `node tools/ui-compare.js` | a page changes where you did not mean it to (needs Apache and MySQL) |

If you **removed** legacy markup, run `node tools/ui-lint.js --update-baseline` in the same commit so the lower count becomes the limit. If you changed a component on purpose, run `node tools/ui-styleguide-check.js --update` and commit the PNGs with it. To run the first two automatically before every commit: `git config core.hooksPath tools/git-hooks` (once per clone).

## DataTables tables (tlDataTable)

Tables built with `tlDataTable` (Event Viewer first) follow the rules of "Tables, row actions and icons" and add:

- Markup is created by `tl_datatable.js`: `<table class="table table-sm table-striped table-hover w-100 tl-dt">`. Do not write the rows by hand and do not put HTML in cells; see `docs/TLDataTable_API.md`.
- Styles live in `gui/themes/adminlte4/css/tl-datatable.css` and use Bootstrap variables (`--bs-*`), not fixed colours. The header uses the same `--tl-table-head` look as other tables.
- Toolbar buttons are `btn btn-sm btn-outline-secondary` with a Font Awesome 6 icon and a text. Group rows use `.tl-dt-group`.
- Do not style `.dataTables_*` / `.dt-*` classes elsewhere; they are third-party zones.
- The details of a row open in a dialog (`TLDialog` or a native `<dialog>`), never in an Ext window.
