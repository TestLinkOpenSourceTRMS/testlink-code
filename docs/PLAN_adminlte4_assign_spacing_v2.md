# Plan: Add spacing — "Assign Test Project roles" (v2, image #2)

- Project: `tl20-git` (TestLink 2.0, template `gui/templates/adminlte4`)
- Date: 2026-12-25
- Status: **PLAN ONLY. No code changed yet.**
- Scope: only the `adminlte4` theme. The `default` (legacy) template is not touched.
- Source: annotated screenshot of the *Assign Test Project roles* tab, project **P2SEED baseline project**,
  3 users (admin, p2seed_bob, p2seed_carol). Two annotations, both **"add spacing"**:
  1. **Between the User filter bar and the Test Project row** (arrow at the top of the gray panel).
  2. **Between the user table bottom and the blue Update button** (arrow at the bottom).
- Continuation of `docs/PLAN_adminlte4_users_assign_ux.md` (v1, items A1–A4).
  A1 (chips), A2 (header), A3 (Update gap) were implemented in v1; A4 (panel alignment)
  was **reverted**. This plan re-addresses the *spacing* part only, with a smaller,
  lower-risk scope.

Main file: `gui/templates/adminlte4/usermanagement/usersAssign.tpl`
CSS file: `gui/themes/adminlte4/css/testlink.css` (existing scoped block at the end, lines 1896-1940)

The same template renders the **Assign Test Plan roles** tab (`featureType=testplan`),
so both tabs are verified.

---

## 1. What the image asks for, and the current state

| # | Annotation | What it means | Current state in code |
|---|---|---|---|
| B1 | "add spacing" — arrow between **User: [search] [Filter]** and **Test Project [select]** | The filter bar (top of the gray panel) sits too close to the first form row. | The gray panel is one `<div class="panel panel-default">` (tpl 161). The filter `<div class="btn-toolbar">` (tpl 113) and the user search `<div class="pull-right">` form (tpl 127-137) are **direct children of the same panel-body**, immediately followed by the 3-row form `<table>` (tpl 163). **There is no margin/gap element between the toolbar and the table.** |
| B2 | "add spacing" — arrow between the **user table bottom** and the **Update** button | The Update button is still too close to the table. | v1 added `#users-assign .ua-actions { margin-top: var(--tl-space-2, 1rem); }` (testlink.css 1938) and `class="groupBtn ua-actions"` on the Update row (tpl 326). **The image shows the gap is still too small** — either `--tl-space-2` is smaller than expected, or the net visible gap is just insufficient. Needs a larger, more robust gap. |

### Why B1 is a real gap (not just "the panel is tight")
The filter toolbar and the form table are **two logical blocks** in the same panel-body:
- Block A: chips + user search (the "filter" row) — tpl 113-137.
- Block B: Test Project / Test Plan / Set-roles form — tpl 163-214.
They are visually distinct (filtering vs. configuring) but have **zero separation**.
A small vertical gap makes the page read as two sections instead of one run-on block.

### Why B2 is still not OK
The v1 rule used `var(--tl-space-2, 1rem)`. Two issues:
1. `--tl-space-2` may resolve to a value **smaller** than `1rem` in some theme states (the
   `--tl-space-*` scale is defined in `tl-ui.css`; confirm the actual computed value in Phase 0).
2. `.groupBtn` is also styled by a global rule in `tl-ui.css` (lines ~241-259) that sets
   `padding: 0 0 var(--tl-space-2)` — the **bottom** padding, not top. The net visible
   gap is small because the table's own bottom border/margin adds almost nothing.
The fix: use a **larger, explicit** top margin and confirm it wins the cascade.

---

## 2. Design decisions

| Decision | Choice | Why |
|---|---|---|
| Where does the CSS go? | **Existing** scoped block at the end of `testlink.css` (under `#users-assign`), **not** a new block. | v1 already created the block; extending it keeps one revert point. No new wrapper needed (`id="users-assign"` is already on `div.workBack`, tpl 93). |
| How to add the B1 gap (filter bar → form)? | Add a scoped rule targeting the **form table** as the first `<table>` child of the panel-body: `#users-assign .panel .panel-body > table:first-of-type { margin-top: 1rem; }`. | Targets the exact element (the 3-row form table) without touching the toolbar or the panel-body padding. `:first-of-type` avoids matching the role table (`#item_view`, a later sibling). No markup change needed. |
| How to add the B2 gap (table → Update)? | **Increase** the existing `#users-assign .ua-actions` top margin from `var(--tl-space-2, 1rem)` to a larger explicit value: `margin-top: 1.5rem;` (drop the `--tl-space-2` var so it is not theme-dependent). | The image clearly shows the v1 gap is insufficient. An explicit `1.5rem` is predictable across themes. Confirmed to win the cascade (it is an `id`-scoped rule, specificity 1,1,1, vs. the global `.groupBtn` 0,1,0). |
| Do we change the panel-body padding or add an `<hr>`? | **No.** | A divider line or larger panel padding would change the whole panel's rhythm and is a bigger visual change than the image asks for. A scoped margin on two specific elements is the minimal, reversible fix. |
| Do we re-attempt v1's A4 (label alignment / `vertical-align: middle`)? | **No — out of scope.** | The image only asks for *spacing*. v1's A4 was reverted because the Test Project row is a read-only display and `vertical-align: middle` fights the selects. That is a separate alignment concern, not a spacing one. Keep this plan to the two "add spacing" arrows. |

---

## 3. Implementation plan (step by step)

### Phase 0 — Baseline (no code)
1. Open *User Management → Assign Test Project roles* and *Assign Test Plan roles*; screenshot both tabs.
2. In DevTools, on the **role table** (`#item_view`), read the computed `margin-top` of the
   `.ua-actions` div and the computed value of `--tl-space-2` on `:root` (or the panel).
   This tells us whether the v1 B2 rule is even applying, and how small `--tl-space-2` is.
3. In DevTools, on the **form table** (the 3-row table, tpl 163), read the computed
   `margin-top` (expected `0`) and the gap between the toolbar bottom and the table top.
4. Store screenshots in `docs/adminlte4-baseline/` next to the existing `usersAssign.png`.

### Phase 1 — Fix B2: larger gap between the table and the Update button
File: `gui/themes/adminlte4/css/testlink.css` (existing scoped block, line ~1938)
- Change:
  ```css
  #users-assign .ua-actions {
    margin-top: var(--tl-space-2, 1rem);
  }
  ```
  to:
  ```css
  /* (3) A clear, consistent gap between the role table (or its pagination
     footer) and the Update button row. Explicit value (not --tl-space-2)
     so it is predictable across themes; large enough that the button
     does not read as part of the table. The global .groupBtn rule in
     tl-ui.css is NOT changed. */
  #users-assign .ua-actions {
    margin-top: 1.5rem;
  }
  ```
- No markup change: `class="groupBtn ua-actions"` is already on the Update row (tpl 326).
Check: the gap between the last table row (or the pagination footer, when present) and
**Update** is clearly larger than before; no double gap with many pages; the button stays
left-aligned in its `.groupBtn` row.

### Phase 2 — Fix B1: gap between the filter bar and the form table
File: `gui/themes/adminlte4/css/testlink.css` (existing scoped block, add after the (3) rule)
- Add:
  ```css
  /* (4) Gap between the filter toolbar (chips + user search) and the
     Test Project / Test Plan / Set-roles form table, so the two blocks
     read as separate sections. Targets only the 3-row form table
     (first <table> inside the panel-body), not the role table below. */
  #users-assign .panel .panel-body > table:first-of-type {
    margin-top: 1rem;
  }
  ```
- No markup change: the form table is already the first `<table>` child of the panel-body (tpl 163).
Check: a visible gap appears between the **User: [search] [Filter]** row and the **Test Project**
row, on **both** assign tabs; the chips row and the user search row are not affected; the role
table (`#item_view`) is **not** affected (it is a later sibling, not `:first-of-type`).

### Phase 3 — Regression pass
1. **Both assign tabs**: B1 gap present on both (Test Plan tab has an extra Test Plan row —
   confirm the gap is above the *Test Project* row, not the Test Plan row). B2 gap present on both.
2. **Role table header**: unchanged (v1's (2) rule still applies — primary bar, white text).
3. **Chips**: unchanged (v1's (1) rule — black numbers, `btn-sm btn-outline-secondary`).
4. **View Users** (`usersView.tpl`), **View roles** (`rolesView.tpl`), **Edit user**
   (`usersEdit.tpl`): visually unchanged — all new rules are scoped under `#users-assign`.
5. **Do button** still works: `set_combo_group('usersRoleTable', …)` fills the role selects.
6. **Dark mode** (`data-bs-theme="dark"`): the two new margins are theme-independent
   (explicit `rem` values), so no dark-mode concern.
7. **Print** (via `TL_PRINT_CSS`): confirm no layout break.

---

## 4. Files touched

| File | Change | Phase |
|---|---|---|
| `gui/themes/adminlte4/css/testlink.css` | (a) change existing `#users-assign .ua-actions` margin from `var(--tl-space-2, 1rem)` to `1.5rem`; (b) add `#users-assign .panel .panel-body > table:first-of-type { margin-top: 1rem; }` | 1, 2 |

**No template changes.** The `id="users-assign"` wrapper and the `ua-actions` class from v1
are already in place (tpl 93, 326). No JS, no backend, no language files.

## 5. Acceptance criteria (from the image)

1. **(B1)** A clear vertical gap between the **User: [search] [Filter]** bar and the
   **Test Project** row, on both assign tabs.
2. **(B2)** A clearly larger vertical gap between the **user table bottom** and the
   **Update** button than the current state, on both assign tabs.
3. No regression on the role table header, chips, View Users, View roles, Edit user,
   dark mode, print.

## 6. Risks / notes

- **B2 is a re-tune of a v1 fix.** If `1.5rem` is still not enough after Phase 0, the value
  can be raised to `2rem` in one line. The point of Phase 0 is to read the *computed* value
  first so we set the right number, not guess.
- **B1 selector robustness.** `:first-of-type` matches the first `<table>` element among
  siblings. In the current markup the form table (tpl 163) is the first `<table>` in the
  panel-body; the role table (`#item_view`, tpl 228) is a later sibling (and is also outside
  the `.panel` — it is a direct child of the form, not the panel-body). If a future change
  adds another `<table>` before the form table, this selector would need re-checking.
  An alternative (more explicit) selector is to add a class to the form table in the tpl
  and target that — but that is a markup change, and the current selector is sufficient.
- **Out of scope (deliberately):** v1's A4 label alignment (`vertical-align: middle`,
  uniform label padding). The image only marks *spacing*. If the labels still look
  misaligned after this spacing fix, that is a separate plan (the revert notes in
  `docs/ux-findings-20261225-01.md` F4 explain why the first attempt failed).
- Both assign tabs share the template, so every fix is automatically present on
  *Assign Test Plan roles* — verify it, do not re-implement it.
