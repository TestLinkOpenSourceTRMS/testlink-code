# Plan: fix the look of "Assign Test Project roles" (usersAssign page)

- Project: `tl20-git` (TestLink 2.0, template `gui/templates/adminlte4`)
- Date: 2026-12-25
- Status: **PLAN ONLY. No code changed yet.**
- Scope: only the `adminlte4` theme. The `default` (legacy) template is not touched.
- Source: annotated screenshot of the *Assign Test Project roles* tab (tab strip:
  View Users / View roles / Assign Test Project roles / Assign Test Plan roles),
  project **TAIKO-DOG**, 3 users (admin, p2seed_bob, p2seed_carol).

Main file: `gui/templates/adminlte4/usermanagement/usersAssign.tpl`
(backend: `lib/usermanagement/usersAssign.php`, unchanged in this plan).

The same template renders the **Assign Test Plan roles** tab
(`featureType=testplan`), so every change below is verified on **both tabs**.

---

## 1. Problem inventory (what the annotation marks, and why)

| # | What you see in the screenshot | Root cause (read in code) | Evidence |
|---|---|---|---|
| A1 | **(1)** The count numbers in the letter chips (`All 3`, `A 1`, `P 2`) are light, low-contrast digits inside the badges. | The chips are `<a class="btn btn-xs btn-default …">…<span class="badge">3</span></a>` (tpl lines 115-123). `btn-xs` is a **Bootstrap 3 class and does not exist** in Bootstrap 5.3.9 (bundled in AdminLTE 4), so the chips fall back to legacy `btn`/`.badge` skinning and the badge text inherits a pale color. | [code] tpl 113-125; BS5 has no `.btn-xs` |
| A2 | **(2)** The table header row (User / Test Project Role (TAIKO-DOG)) is a **light gray-blue bar with dark text**, while the *View Users* table header is a **dark bar with light text** (Bootstrap `thead-dark`). | The assign table is `<table class="common table table-bordered">` with `<thead class="thead-dark">` (tpl lines 228-235). `table.table-bordered` renders the BS5 light header; on *View Users* the header comes from `tlDataTable` (`usersView.tpl` → `matrix->renderHeadSection()`, `inc_dt_table.tpl` + `tl-datatable.css`), which uses the dark AdminLTE header style. | [code] tpl 228-235; usersView.tpl 26-34; tl-datatable.css |
| A3 | **(3)** The blue **Update** button is almost **glued to the table bottom** (only a few px gap). | The button lives in `<div class="groupBtn">` (tpl line 326). `.groupBtn` is a flex row with `padding: 0 0 var(--tl-space-2)` (tl-ui.css 243-251) — the bottom padding is small (~0.5rem) and there is **no top gap** between the table and the button row. The same `.groupBtn` pattern is used on *View Users* (usersView.tpl 83-111), so the spacing must match that page. | [code] tpl 326-334; tl-ui.css 241-259 |
| A4 | **(4)** In the upper gray panel the labels **Test Project**, **Set roles to** and the **User:** search label are at **different heights / different left positions**; the selects and the Do/Filter buttons are not vertically centered with their labels. | The label column is a 3-row `<table style="border:0;">` where only the **label cells** carry inline `padding: 0px 30px 10px 5px` (`$styleLH`, tpl line 160, 166, 170, 174, 196). The control cells (selects, Do button) have no matching vertical padding, and the table has no `vertical-align: middle`, so each row sits a bit lower than the previous and the select's arrow is a few px off the label baseline. The *User* label + Filter form is a separate Bootstrap `form-inline` pulled right (tpl 127-137), so it does not share the same alignment at all. | [code] tpl 110-141, 160-216 |


## 2. Design decisions

| Decision | Choice | Why |
|---|---|---|
| Where does the CSS go? | Small, clearly labeled block at the end of `gui/themes/adminlte4/css/testlink.css`, **scoped to the wrapper id** (new `id="users-assign"` on the page), plus markup-only fixes in the tpl. | The assign page and *View Users* both load this file; scoped rules are reverted by deleting one block; no other page is touched. |
| Replace the 3-row legacy `<table>` in the upper panel? | **No.** Restyle it: `border-collapse`, `vertical-align: middle` on `td`, label padding moved to a CSS class (`.ua-label`) with **equal** vertical padding on all rows. | `set_combo_group('usersRoleTable', …)` and the Do/Filter buttons only need the ids; a Bootstrap form rewrite is a later candidate, not needed for the four fixes. |
| How to match the *View Users* header color? | Keep `<thead class="thead-dark">` (dark bar, light text = the same look as the `tlDataTable` header). If DevTools (Phase 0) shows it renders light, add one scoped rule `#users-assign thead.thead-dark th { color:#fff; background-color:#212529; }` (Bootstrap 5 `table-dark` values) so it matches `tl-datatable.css` exactly. | Minimal diff; no JS; verified against *View Users* in Phase 3. |
| Badge number color | Force `color:#000` (black) on the chip badges via scoped rule, and replace the dead `btn-xs`/`btn-default` with BS5 `btn-sm btn-outline-secondary` so the chips are real Bootstrap 5 buttons. | Screenshot requirement (1): black numbers. `btn-xs`/`btn-default` are BS3 no-ops in BS5.3.9. |
| Update button spacing | Add top margin to the **last** `.groupBtn` of this page (scoped rule), do not change `.groupBtn` globally. | *View Users* and other pages use the same class; a global change is a regression risk (same "scope first" decision as PLAN_adminlte4_assign_exec_ux.md). |

---

## 3. Implementation plan (step by step)

### Phase 0 — Baseline (no code)
1. Open *User Management → Assign Test Project roles* and *Assign Test Plan roles*; screenshot both tabs.
2. Screenshot the *View Users* table header (reference color for fix 2); store in `docs/adminlte4-baseline/` next to the existing `usersAssign.png`.
3. In DevTools confirm: the assign-table header's computed background (fix 2) and that `.btn-xs`/`.btn-default` do nothing in Bootstrap 5.3.9 (fix 1).

### Phase 1 — Fix (1): black numbers in the letter chips
File: `gui/templates/adminlte4/usermanagement/usersAssign.tpl` (lines 115, 120)
- Replace `btn btn-xs btn-default` with `btn btn-sm btn-outline-secondary` (keep the `{if …}active{/if}` logic; the active chip keeps `active`).
File: `gui/themes/adminlte4/css/testlink.css` (new scoped block at the end)
- `#users-assign .btn-toolbar .badge { color:#000; }` — count numbers black, on the `All` chip and all letter chips.
Check: numbers read **black** on light chips; the active chip (current filter letter) stays visually distinct; chip/search links still work (query string unchanged).

### Phase 2 — Fix (2): role table header → theme data-table header look
File: `usersAssign.tpl`
- Put `id="users-assign"` on the outermost `<div class="workBack">` (line 93) — one scope for all four fixes. *Assign Test Plan roles* uses the same template, so it is covered automatically.
- Keep `<thead class="thead-dark">` (line 229) and the `common table table-bordered` body classes as they are (do not touch `id="item_view"`).
File: `testlink.css` (scoped block)
- **Required** (not optional — the legacy rule `table.common th` at testlink.css ~396 paints
  every `th` of this table `#CDDEF3` + a gradient image, and its specificity (0,2,1) beats
  `thead.thead-dark th` (0,2,1, earlier in the file)): add
  `#users-assign thead.thead-dark th { … }` applying the **Phase 8 header values of tl-ui.css**
  (`var(--tl-table-head)` primary background, `var(--tl-table-head-text)` white text,
  `background-image: none`, matching padding/font/border).
- **Why not `#212529` (BS `table-dark`)?** *View Users* is **not** a dark header:
  `tlDataTable::renderBodySection()` renders `class="table table-sm table-striped table-hover w-100 tl-dt"`
  (no `thead-dark`), and `tl-ui.css` Phase 8 (lines 829-861) explicitly **skips** tables carrying
  `.table` ("they are the reference"). The theme's data-table header look is the primary/white one.
Check: header bar **primary (theme) with white text** on both assign tabs, no `#CDDEF3` gradient; body rows keep the `#eeeeee`/`#d0d0d0` zebra from the `bgcolor` cycle (unchanged); follows dark mode via the CSS variables.

### Phase 3 — Fix (3): space between table bottom and Update button
File: `usersAssign.tpl` (line 326)
- Keep `<div class="groupBtn">`, add class `ua-actions` to it (the Update row).
File: `testlink.css` (scoped block)
- `#users-assign .ua-actions { margin-top: var(--tl-space-2, 1rem); }`
- Do **not** change the global `.groupBtn` rule in `tl-ui.css` (241-259).
Check: the gap between the last table row (or the pagination footer, when present) and **Update** equals the gap *View Users* shows between its table and its Create/Export row (same page, same class); no double gap with many pages.

### Phase 4 — Fix (4): coherent horizontal alignment in the upper panel

**Status: REVERTED — first attempt not OK. F4 is open.**

First attempt (reverted):
- Added `border-collapse: collapse` on the panel table.
- Replaced per-cell inline `style="{$styleLH}"` with `class="labelHolder ua-label"`.
- Added scoped `#users-assign .ua-label { padding: .25rem 30px .25rem 5px; vertical-align: middle; }`
  and `#users-assign .panel table td { vertical-align: middle; }`.

Problems found on review:
1. The Test Project row is a **read-only value display** (`{$gui->tproject_name}`), not a form
   field — styling its label identically to input rows is wrong.
2. The `&nbsp;` spacer cells (tpl 166, 195) create phantom columns that break the grid rhythm.
3. `vertical-align: middle` on the selects fights the natural baseline alignment.

A re-attempt should:
- Treat the Test Project row separately (display, not input) — do not force it into the same
  padding/alignment grid as the input rows.
- Avoid `vertical-align: middle` on form controls; use natural baseline alignment.
- Consider whether the `&nbsp;` spacer cells can be removed or replaced with a proper
  `colspan` / grid structure.

### Phase 5 — Regression pass
1. **View Users** (`usersView.tpl`) — header look untouched (its CSS is `tl-datatable.css`); `.groupBtn` spacing untouched (global rule not changed).
2. **View roles** (`rolesView.tpl`) and **Edit user** (`usersEdit.tpl`) — they use `labelHolder` and `groupBtn`; new rules are scoped under `#users-assign`, so no effect. Verify by visual diff.
3. Both assign tabs: filter chips (All + letters), user search box, Do button (`set_combo_group` still fills the role selects), role update submit, admin row (disabled select + hint icon), pagination footer with a long user list.
4. Dark mode (`data-bs-theme="dark"`): black badge text is required for the light look; if black-on-dark fails, scope it to light theme:
   `html:not([data-bs-theme=dark]) #users-assign .btn-toolbar .badge { color:#000; }`.
5. Print (via `TL_PRINT_CSS`): confirm no layout break.

---

## 4. Files touched

| File | Change | Phase |
|---|---|---|
| `gui/templates/adminlte4/usermanagement/usersAssign.tpl` | chips: `btn-xs btn-default` → `btn-sm btn-outline-secondary`; `id="users-assign"` on `div.workBack`; `ua-actions` class on the Update `.groupBtn` | 1-3 |
| `gui/themes/adminlte4/css/testlink.css` | one new labeled block at the end, all rules under `#users-assign`: badge color; thead header look; `.ua-actions` margin | 1-3 |

**F4 (upper-panel alignment) was reverted** — see Phase 4 above.

Nothing else. No JS, no backend, no language files.

## 5. Acceptance criteria (from the screenshot)

1. Chip count numbers are **black** (light theme).
2. The role table header has the **theme data-table header look** (primary bar, white text — same palette the *View Users* table belongs to), no legacy `#CDDEF3` gradient.
3. The **Update** button has a clear, consistent gap below the table (same rhythm as *View Users*).
4. **User: / Test Project / Set roles to** labels and their controls are **horizontally aligned and coherent** with each other, on both assign tabs.
   **NOTE: F4 fix was reverted — this criterion is currently NOT met.**
5. No regression on View Users, View roles, Edit user, dark mode, print.

## 6. Risks / notes

- `btn-default` → `btn-outline-secondary` changes the chip look slightly (outline instead of gray fill); that is the intended Bootstrap 5 modernization. If the chips must stay gray-filled, use `btn-sm btn-secondary` instead — decide in Phase 0.
- The zebra `bgcolor` attributes (tpl line 254) are legacy but functional; out of scope.
- The *User* search label (right side, `form-inline`, tpl 127-137) is a separate block; fix 4 aligns the three **panel** rows (User search stays right-aligned, consistent with the toolbar style). If the request means the search label too, Phase 4 adds one scoped rule to the `.pull-right` form label instead.
- Both assign tabs share the template, so every fix is automatically present on *Assign Test Plan roles* — verify it, do not re-implement it.

