# Plan: fix the UX of "Assign Test Case Execution" (tree pane + work pane)

- Project: `tl20-git` (TestLink 2.0, template `gui/templates/adminlte4`)
- Date: 2026-12-18
- Status: **PLAN ONLY. No code changed yet.**
- Scope: only the `adminlte4` theme. The `dashio` template is not touched.
- Hard rule: **no regressions**. Every phase is shippable and reversible on its own.
- Branch suggestion: `2.0.0-20261218-assign-exec-ux`
- Based on: the screenshot (page *Assign Test Case Execution*), plus the code of
  `plan/planTCNavigator.tpl` (left pane), `plan/tc_exec_assignment_flat.tpl` (right pane),
  `include/inc_filter_panel.tpl`, `include/inc_tree_control.tpl`, `include/inc_head.tpl`,
  `gui/themes/adminlte4/css/testlink.css` and `gui/templates/conf/input_dimensions.conf`.

> **Confidence.** Causes marked **[code]** I read in the files. Causes marked **[verify]** are
> very likely from the screenshot, but need one look in DevTools (Phase 0) before I change them.

---

## 1. Goal

The page must look and behave like the rest of the AdminLTE 4 migration:

1. Nothing overlaps (today buttons cover the table header and the first row).
2. One consistent look for buttons, selects, labels, fonts and spacing in both panes.
3. No double scrollbar and no clipped title in the tree pane.
4. Every control is readable (the "Check/uncheck all" button looks disabled today).
5. The same fix also benefits the other pages that reuse the same tree pane and the same legacy CSS.

---

## 2. Problem inventory (what the screenshot shows, and why)

### 2.1 Right pane (work area): `tc_exec_assignment_flat.tpl`

| # | What you see | Root cause | Evidence |
|---|---|---|---|
| R1 | The buttons **Remove ALL Assignments** and **email Assignments** float **on top of the table header and the first row**. The header text `Test Case [Version]`, the check-all icon and the row checkbox are hidden under them. | The whole toolbar lives in `<div id="header-wrap" style="height:200px">`. The CSS rule `#header-wrap` is `position: fixed; top: 0; width: 100%; border-bottom: 1px solid #000` (testlink.css 226-232). The content is **taller than the fixed 200 px** (title + bulk fieldset + second button row), so the last row of buttons overflows **below** the box and over the table. | **[code]** tpl line 120-122, css 226 |
| R2 | A **black horizontal line** cuts across the page at the bottom of the toolbar, through the "Users for Bulk Actions" box. | That is the `border-bottom: 1px solid #000` of the fixed header, drawn at exactly 200 px while the fieldset is still going. | **[code]** css 227 |
| R3 | Big empty band above the table, and the table starts partly **under** the fixed header. | The page tries to make room with `body.fixedheader { padding-top:120px !important }` plus three `<p>&nbsp;<p>&nbsp;<p>` spacers (tpl line 199). Those numbers do not match the 200 px header. This is a hack that breaks as soon as the toolbar changes height. | **[code]** css 104-107, tpl 199 |
| R4 | **Check/uncheck all Test cases** looks disabled: white text on a pale blue gradient. | `{#BUTTON_CLASS#}` is `btn btn-primary btn-xs` (input_dimensions.conf line 46). Bootstrap sets `background-color` and white text, but the legacy skin `button { background: url(../images/navbar.gif); margin: 4px 0 0 0; font-size: 9pt; border: 1px solid #888 }` (testlink.css 311-325) paints a light gray **image** over it. White text on a light image = poor contrast. | **[code]** |
| R5 | The other buttons (**Apply Assign**, **Save Assignments**, **Remove Assignments**) look **gray with black text**, but R4 is blue. Same class, two looks. | For `<input type="button">` the legacy selector `input[type="button"]` (specificity 0,1,1) beats `.btn` (0,1,0), so the text turns black. For `<button>` only the background wins. Two different results from one class. | **[code]** |
| R6 | `btn-xs` has no effect. | `btn-xs` is a Bootstrap 3 class. Bootstrap 5 (AdminLTE 4) has no such class. | **[code]** |
| R7 | The user selector (**Users for Bulk Actions**) is an **empty white box**, and the **Assign to** column is an empty box with no arrow or placeholder. | `chosen` multi-selects: `html_options ... selected=0` pre-selects the blank option for the bulk list, and the placeholder `data-placeholder` is not shown when an option is already selected. The row selects have a placeholder but no visible arrow (multi-select style). | **[verify]** |
| R8 | The mail icon is followed by a **tiny unlabeled checkbox**. | The control is icon + checkbox with only a `title` tooltip (tpl 169-173). | **[code]** |
| R9 | Table header is dark blue with hard-coded inline style, not the AdminLTE look. | `<tr style="background-color:#059; ...">` (tpl 224). | **[code]** |
| R10 | Controls on the same line are at different heights (select taller than buttons, icon lower). | The legacy rule gives every `input`, `select`, `button` `margin: 4px 0 0 0`, `font-size: 9pt`, its own border and radius. They no longer line up with Bootstrap sizes. | **[code]** css 311-325 |
| R11 | Test suite name (`QA`) is tiny plain text. | `<h3 class="testlink">` has no AdminLTE style. | **[code]** tpl 212 |

### 2.2 Left pane (tree): `planTCNavigator.tpl` + `inc_filter_panel.tpl` + `inc_tree_control.tpl`

| # | What you see | Root cause | Evidence |
|---|---|---|---|
| L1 | The title **Assign Test Case Execution** is glued to the left edge and to the top. | The leaf document has `margin: 0; padding: 0` on `body` and the `h1` has no horizontal padding. | **[code]** css 40-44 |
| L2 | The **Settings** and **Filters** panels use the old **ExtJS blue gradient** header with tiny arrow buttons (`x-panel-header`, `Ext.ux.CollapsiblePanel`). | The panels are still ExtJS (planTCNavigator.tpl 29-42). They are not AdminLTE cards. | **[code]** |
| L3 | Inside Settings: labels (`Test Plan`, `Build to assign`, ...) are tiny, **flush with the border**, and the selects sit **lower** than their label. A **black 1 px frame** surrounds the whole block. | `table.smallGrey` is used without padding. The 4 px `margin-top` from the legacy `select` rule pushes the selects down (same as R10). The black frame is a border on the table or its container, not on the ExtJS panel. | **[code]** (margin), **[verify]** (black frame source) |
| L4 | Buttons **Bulk remove**, **Expand tree**, **Collapse tree** are gray legacy buttons, in a bordered box with uneven spacing. | Same legacy skin as R4/R5, and `inc_tree_control.tpl` hard-codes `border:1px solid #99BBE8; padding:3px; padding-left:9px; font-size:90%` inline. | **[code]** |
| L5 | A **vertical scrollbar** appears in the tree pane although the tree has one node. | `#tree_div` is `height: 100%` (planTCNavigator.tpl line 95) but it comes **after** the title, two panels and the buttons. Total height = 100% + everything above, so the frame always overflows. | **[code]** |
| L6 | The tree border is a pale ExtJS blue (`#c3daf9`), the frame separator is almost invisible. | Inline style on `#tree_div`; no divider on the frame. | **[code]** |

### 2.3 Shared causes (important for regression)

- The legacy button/input skin (testlink.css 311-360) is **global**. Fixing it globally changes **every** page, so I scope it (Phase 1) and only later propose a global switch.
- `inc_filter_panel.tpl`, `inc_tree_control.tpl` and `planTCNavigator.tpl` are shared by other tree pages. Pages that use the same tree pane must be re-checked (section 6).

---

## 3. Design decisions

| Decision | Choice | Why |
|---|---|---|
| Replace the ExtJS collapsible panels with Bootstrap `card` + `collapse`? | **Not now.** Restyle the existing panels with CSS (Phase 4). Replacing them is a candidate for a later phase. | `inc_filter_panel.tpl` (30 KB) and its JS are shared by many pages. A rewrite is high risk for a UX fix. |
| Fix the legacy button skin globally? | **No, scope it first**: only inside two wrappers (`.tl-assign-exec`, `.tl-nav-pane`). Global change is Phase 6 (optional). | Other pages may rely on the gray look. |
| Keep the toolbar fixed (always visible) while scrolling? | **No.** Normal flow, with a **sticky table header** instead. | The fixed header is the cause of R1-R3. A sticky `<thead>` keeps what matters visible without overlap. |
| Where does the CSS go? | New clearly labeled block at the end of `gui/themes/adminlte4/css/testlink.css`, scoped by wrapper classes. | Both panes already load this file. One place, easy to revert. |
| Wrapper classes | Right pane: `<body class="fixedheader">` becomes `<body class="tl-assign-exec">`. Left pane: a `<div class="tl-nav-pane">` around the content in `planTCNavigator.tpl`. | The `<body>` of the left pane is opened inside a shared include, so a wrapper `div` is safer than touching that include. |

---

## 4. Implementation plan (step by step)

Create the branch first. After each phase: clear `gui/templates_c` if a template change does not show, hard refresh (`Ctrl+F5`), and bump `testlink.css?v=` where the CSS is linked directly.

### Phase 0. Confirm in DevTools (10 minutes, no code change)

1. Right pane: select `#header-wrap`; check computed `position`, `height`, `border-bottom`. Expect `fixed`, `200px`, `1px solid black`.
2. Right pane: select the **Check/uncheck all** button; in *Computed* look at `background-image`. Expect `navbar.gif`.
3. Right pane: select the empty bulk user box; check whether the chosen container shows a selected blank item (R7).
4. Left pane: find which element draws the black frame around Settings (L3), and which element is taller than the frame (L5): run in the left-pane console `[document.documentElement.scrollHeight, innerHeight]`.
5. Note the result in a table at the end of this document ("Phase 0 results").

### Phase 1. One consistent button and form look (fixes R4, R5, R6, R10, L4) - CSS only

In `testlink.css`, new block at the very end, **scoped**:

```css
/* ===== Assign Test Case Execution (tl-assign-exec / tl-nav-pane) ===== */
.tl-assign-exec .btn, .tl-nav-pane .btn {
  background-image: none;          /* drop the legacy navbar.gif skin */
  margin: 0;                       /* drop the legacy 4px top margin */
  font-size: .8125rem;
  padding: .2rem .55rem;           /* what the unknown "btn-xs" meant */
  line-height: 1.4;
  color: var(--bs-btn-color);      /* same text color for <button> and <input> */
}
.tl-assign-exec select, .tl-assign-exec input[type="text"],
.tl-nav-pane select, .tl-nav-pane input[type="text"] {
  margin: 0;
}
```

Also in `input_dimensions.conf` nothing changes (`btn btn-primary btn-xs` stays), so other pages are unaffected.

### Phase 2. Right pane layout: remove the fixed header (fixes R1, R2, R3)

File: `gui/templates/adminlte4/plan/tc_exec_assignment_flat.tpl`

1. `<body class="fixedheader">` becomes `<body class="tl-assign-exec">`.
2. `<div id="header-wrap" class="workBack" style="z-index:999;height:200px;">` becomes a normal block:
   `<div class="tl-assign-toolbar workBack">` (no `id="header-wrap"`, no inline height).
   Check that no JS uses `#header-wrap` (search the repo; I expect none).
3. Delete the spacer `<p>&nbsp;<p>&nbsp;<p>` (line 199).
4. Rebuild the toolbar rows with Bootstrap utilities, **same ids, names and `onclick` code**, so no PHP or JS changes:

```html
<div class="tl-assign-toolbar workBack">
  <h1 class="{#TITLE_CLASS#}">{$gui->main_descr|escape}</h1>
  ...
  {* row 1: platform + check all *}
  <div class="d-flex flex-wrap align-items-center gap-2 mb-3"> ... select#select_platform + button#checkPlatform ... </div>

  {* row 2: bulk user actions *}
  <fieldset class="tl-bulk border rounded p-2 mb-3">
    <legend class="fs-6">
      <img src="{$tlImages.user_group}" alt=""> {$labels.user_bulk_action}
    </legend>
    <div class="d-flex flex-wrap align-items-center gap-2"> ... select#bulk_tester_div, buttons, mail checkbox ... </div>
  </fieldset>

  {* row 3: remove all / send link *}
  <div class="d-flex flex-wrap gap-2"> ... #doRemoveAll, #linkByMail ... </div>
</div>
```

   `flex-wrap` is the key: when the window is narrow the controls wrap instead of overflowing, so the height adapts and nothing overlaps.

5. Make the bulk "Save" / "Remove" buttons visually distinct: Save stays `btn-primary`; Remove buttons use `btn-outline-danger` (**classes only**, no behaviour change).
6. In `testlink.css` (scoped block): remove the fixed-header effect for this page:
   ```css
   .tl-assign-exec #header-wrap { position: static; }   /* safety net if the id stays */
   .tl-assign-exec { padding-top: 0 !important; }
   ```
7. Optional (recommended): keep the table header visible while scrolling:
   ```css
   .tl-assign-exec table.tableruler thead th { position: sticky; top: 0; z-index: 2; }
   ```

### Phase 3. Right pane details (fixes R7, R8, R9, R11)

Same file:

1. **Table**: replace the inline `style="background-color:#059; ..."` on the header row by classes: `<table class="table table-sm table-hover align-middle tableruler">` and `<thead class="table-primary">` (or a dedicated `.tl-assign-head` class using the AdminLTE primary color). Keep `id="the-table-N"`; other scripts use it.
2. **Mail checkbox (R8)**: show a real label.
   ```html
   <div class="form-check form-check-inline mb-0">
     <input class="form-check-input" type="checkbox" name="send_mail" id="send_mail" {$gui->send_mail_checked}>
     <label class="form-check-label" for="send_mail">
       <img src="{$tlImages.email}" alt=""> {$labels.send_mail_to_tester}
     </label>
   </div>
   ```
   (`send_mail_to_tester` is already in the label list of this template.)
3. **Chosen selects (R7)**:
   - Bulk list: remove `selected=0` from `html_options`, add `data-placeholder="{$labels.chosen_blank_option}"` so the placeholder text shows; make sure an **empty** selection still means "no user selected" (the JS check `jQuery("#bulk_tester_div").val() == 0` must keep working: an empty multi-select returns `null`/`[]`, so adapt the check to `!jQuery("#bulk_tester_div").val() || jQuery("#bulk_tester_div").val() == 0`).
   - Widths: `width: "85%"` and `"35%"` become `"100%"` inside a flex item with `min-width: 16rem`, so they scale with the layout.
   - CSS: give `.chosen-container-multi .chosen-choices` the same border color and radius as Bootstrap (`#ced4da`, `.25rem`) and a visible focus ring.
4. **Test suite title (R11)**: `<h3 class="testlink">` becomes `<h3 class="testlink fs-6 fw-semibold mt-3 mb-2">`.
5. **Row icons**: add `align-middle` and a small gap (`me-1`) so the three icons and the test case name sit on one baseline.

### Phase 4. Left pane (fixes L1-L6)

Files: `plan/planTCNavigator.tpl`, `include/inc_tree_control.tpl`, `testlink.css`.

1. In `planTCNavigator.tpl`, wrap everything after the `<h1>` (filter panel, tree control, tree) in:
   ```html
   <div class="tl-nav-pane d-flex flex-column"> ... </div>
   ```
   and give the pane its padding in CSS (L1):
   ```css
   .tl-nav-pane { padding: .5rem .75rem; height: 100vh; box-sizing: border-box; }
   ```
2. **No double scrollbar (L5)**: let the tree take the remaining height instead of `100%`:
   ```css
   .tl-nav-pane #tree_div { flex: 1 1 auto; min-height: 0; overflow: auto; height: auto !important; }
   ```
   and remove `height:100%` from the inline style (planTCNavigator.tpl line 95). The frame body then never overflows, so the outer scrollbar disappears.
3. **Panels (L2, L3)** - restyle only, no JS change:
   ```css
   .tl-nav-pane .x-panel-header { background: var(--bs-tertiary-bg); color: var(--bs-body-color);
     font: 600 .8125rem var(--bs-font-sans-serif); border: 1px solid var(--bs-border-color);
     border-radius: .375rem .375rem 0 0; padding: .35rem .6rem; }
   .tl-nav-pane .x-panel-body { border: 1px solid var(--bs-border-color); border-top: 0;
     padding: .5rem .6rem; border-radius: 0 0 .375rem .375rem; margin-bottom: .6rem; }
   .tl-nav-pane table.smallGrey { width: 100%; border: 0; }       /* removes the black frame (verify in Phase 0) */
   .tl-nav-pane table.smallGrey td { padding: .2rem .4rem .2rem 0; vertical-align: middle; font-size: .8125rem; }
   ```
4. **Tree control buttons (L4)**: in `inc_tree_control.tpl` replace the inline `border/padding/font-size` by a class `tl-tree-actions`, and let the buttons use `btn btn-outline-secondary btn-sm` (keep `id`, `name`, `onclick="tree.expandAll();"`, `tree.collapseAll();` unchanged).
   ```css
   .tl-tree-actions { display: flex; gap: .4rem; margin: 0 0 .6rem; padding: 0; border: 0; }
   ```
5. **Divider (L6)**: in `frame.css` add a 1 px `border-right: 1px solid var(--bs-border-color)` to `.treeframe` (it already has `#dee2e6`; confirm it is visible) and change the inline tree border to `1px solid var(--bs-border-color)`.

### Phase 5. Verification

Run after every phase (table in section 6). Take a "before" screenshot first (the one you sent) and an "after" screenshot at the same window size for comparison.

### Phase 6 (optional, separate task). Global switch

After section 6 passes on every listed page, remove the legacy skin globally (`input[type=button], button { background: url(navbar.gif) ... }`) and drop the two scope classes. Out of this plan unless you ask.

---

## 5. Files touched (summary)

| File | Phase | Change |
|---|---|---|
| `gui/templates/adminlte4/plan/tc_exec_assignment_flat.tpl` | 2, 3 | toolbar rebuilt in normal flow, labels, table classes, chosen options |
| `gui/templates/adminlte4/plan/planTCNavigator.tpl` | 4 | wrapper `div.tl-nav-pane`, tree height |
| `gui/templates/adminlte4/include/inc_tree_control.tpl` | 4 | classes instead of inline style |
| `gui/themes/adminlte4/css/testlink.css` | 1-4 | one new scoped block, version bump |
| `gui/themes/adminlte4/css/frame.css` | 4 | divider (only if not visible) |

No PHP, language file, database or JS file is changed. The only JS touch is the one-line "no user selected" condition in the template (Phase 3, item 3).

---

## 6. Verification checklist

| # | Check | Expected |
|---|---|---|
| 1 | Open *Assign Test Case Execution* with 1 and with 30 test cases | Nothing overlaps. No black line through the toolbar |
| 2 | Resize the window (1920, 1280, 1024 px wide) | Toolbar rows wrap, never overflow over the table |
| 3 | Table header | Fully visible, sticky while scrolling |
| 4 | **Check/uncheck all Test cases** | Readable, same look as the other buttons. Checks all rows of the chosen platform |
| 5 | Bulk flow: pick a user, check a row, **Apply Assign** | The user appears in that row's select (JS unchanged) |
| 6 | **Save Assignments** | Assignment is saved; page reloads as before |
| 7 | **Remove Assignments**, **Remove ALL Assignments**, **email Assignments** | Same behaviour as before. Confirm dialogs unchanged |
| 8 | Click Apply with **no user selected** | The "no user selected" warning still appears (the changed condition) |
| 9 | Per-row remove icon (red minus) | Removes that user as before |
| 10 | Mail checkbox | Clickable by its label; state kept after save |
| 11 | Left pane: scrollbar | No scrollbar with a short tree. Scrollbar **inside the tree box** with a long tree |
| 12 | Left pane: title, labels, selects | Padded, aligned on one baseline, no black frame |
| 13 | Settings / Filters panels | Collapse and expand with the arrow, help icon still opens the help |
| 14 | Change Test Plan / Build in Settings | Form submits and reloads as before |
| 15 | Expand tree / Collapse tree | Work as before |
| 16 | Same tree pane on the other plan pages (update test case version, test case urgency, remove test cases, execution navigator, add test cases) | Same clean look, no regression |
| 17 | Other pages with legacy buttons (outside the wrappers) | **Unchanged** (proves the scoping) |
| 18 | Print preview | Unchanged |

Automated check (the repo has `pw-work` for Playwright): open the page, assert that no element inside `#tc_exec_assignment` has a bounding box that intersects the first `<thead>` row, and that the left frame has `scrollHeight <= clientHeight` with one tree node.

---

## 7. Risks and rollback

| Risk | Likelihood | Mitigation |
|---|---|---|
| The bulk "no user selected" check breaks after removing `selected=0` | Medium | Checklist item 8; the condition change is one line |
| Another script reads `#header-wrap` | Low | Search before Phase 2; keep the id if anything uses it (only drop the inline height and `position`) |
| Wrapper `div` changes `planTCNavigator` layout on other features | Medium | Checklist item 16 |
| Cached CSS or compiled template | Medium | `?v=` bump + clear `gui/templates_c` |
| Sticky header misbehaves inside the iframe | Low | It is optional (Phase 2, step 7); remove that one rule |

Rollback: revert the branch. No database or PHP change is involved.

---

## 8. Out of scope

1. Replacing the ExtJS collapsible panels by Bootstrap cards (candidate follow-up, high regression risk).
2. Replacing the `chosen` plugin by native selects or Select2.
3. The global removal of the legacy button skin (Phase 6).
4. The light/dark colour of the top bar and the hamburger (see `PLAN_adminlte4_navbar_scroll.md` and `PLAN_adminlte4_sidebar_toggle.md`).

---

## 9. Phase 0 results (to fill in)

| Check | Result |
|---|---|
| `#header-wrap` computed position / height | |
| `background-image` of the check-all button | |
| Bulk user select shows a blank chosen item? | |
| Element drawing the black frame in Settings | |
| Left frame `scrollHeight` / `innerHeight` | |
