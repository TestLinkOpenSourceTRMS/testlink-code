# Pull request checklist: changes to the AdminLTE 4 theme

Copy this list into the description of every pull request that touches `gui/templates/adminlte4/`
or `gui/themes/adminlte4/`, and tick what applies. It is the recipe of section 6 of
`docs/PLAN_adminlte4_ui_consistency.md`, adapted to the state after Phase 19 (the layer is on for
every page, so there is no per-page opt-in any more).

**What changed**: (pages / components, one line each)

## 1. Before you start

- [ ] I captured the "before" state of the pages I touch: `node tools/ui-matrix.js --label <name>-before --only <page,page>`
      (1440 and 1000 px, console log, network log). The servers must be running (Apache and MySQL).

## 2. While you change it (in this order)

- [ ] Layout hacks removed first: fixed heights, `<p>&nbsp;` spacers, `<br>` used as spacing.
- [ ] Inline styles replaced by tokens or utility classes (`d-flex gap-2 mb-3`, `fs-6 fw-semibold` ...),
      not moved into a new one-off rule.
- [ ] Button **meaning** is right (primary / neutral / destructive) and every button has a `btn` class.
- [ ] A real `<label>` wherever a control only has an icon or a title.
- [ ] **Not changed**: ids, names, `onclick` code, form actions, hidden fields.
- [ ] New CSS goes in `tl-ui.css`, starts with `html.tl-ui`, uses the tokens, has no `!important`
      (only to beat an inline style that cannot be removed yet, with a comment), touches no third-party
      widget (`.x-*`, `.mce-*`, `.cke*`, `.dataTables_*`, chosen, jQuery UI).
- [ ] No new rule in `testlink.css` (the legacy file only shrinks).

## 3. Guardrails (must pass)

- [ ] `node tools/ui-lint.js` passes: no rule went up against `docs/ui-consistency/lint-baseline.json`.
      If you **removed** findings, run `node tools/ui-lint.js --update-baseline` in the same commit.
- [ ] `node tools/ui-styleguide-check.js` passes. If you changed a component, a token or the style guide
      on purpose, run `node tools/ui-styleguide-check.js --update` and commit the PNGs in
      `docs/ui-consistency/golden/` with the change.

## 4. Verify

- [ ] `node tools/ui-matrix.js --label <name>-after` and `node tools/ui-compare.js <name>-before <name>-after`:
      differences only in the areas you meant to style; no new console error, no 404, no horizontal
      overflow, no overlapping controls, no PHP error.
- [ ] Pages with live content (lists, dashboards) differ only by their data: say which.
- [ ] 1000 px and 1440 px: toolbars wrap, tables scroll inside their box, no clipped control.
- [ ] The items of `docs/adminlte4-smoke-checklist.md` for these pages pass (by hand).
- [ ] Keyboard tab order is unchanged and the contrast is fine (`node tools/ui-contrast.js` when you changed colours).

## 5. Commit

- [ ] The message lists the pages. The "after" captures are kept in `docs/ui-consistency/<label>/`.
- [ ] `docs/UI_STYLE_GUIDE.md` and `docs/ui-style-guide.html` are updated when a component rule changed.

**Definition of done for a page**: no inline style left that duplicates a token, no legacy button or
input skin visible, the same fonts, spacing, colours and focus style as the style guide, and the
smoke-checklist items for that page pass.

## 6. Pages with a data table (when the PR adds or changes a `tlDataTable`)

- [ ] Cells are plain text built with `tlDataTable::cell()`: no HTML, no `<!--sortkey-->`, no inline `onclick`.
- [ ] `(string)` cast on objects such as `tlMetaString`; `is_array()` before `count()`.
- [ ] No `inc_ext_js.tpl` on the page unless another widget needs Ext; no `x-*` classes left.
- [ ] Section 13 of `docs/TLDataTable_API.md` passes (Chromium, Firefox, WebKit).
- [ ] A page that still uses `tlExtTable` was opened and works.
- [ ] New language keys added at least to `en_GB` (the others fall back and log L18N events).
