# Port Plan: Wunderbaum Tree Migration → tl20-git (AdminLTE4 theme)

- **Date:** 2026-12-08
- **Source repo:** `../testlink-new-tree` — branch `tree-style`, commits `8fc308296`…`1beb8cadc` (Nov 12–25 2026)
- **Target repo:** `tl20-git` — branch `2.0.0-December-2026-AdminLTE4`
- **Goal:** Replace the ExtJS tree navigators (`execTree.js`, `execTreeWithMenu.js`, `treebyloader.js`) with Wunderbaum 0.15 + `wbTree.js`, exactly as done in the source repo, adapted to the AdminLTE4 theme tree.

---

## 1. What was done in the source repo (commit inventory)

| Commit | Subject | Files | Port action |
|---|---|---|---|
| `8fc308296` | Replace ExtJS tree navigators with Wunderbaum 0.15 (wbTree.js) | NEW `gui/javascript/wbTree.js` (460 ln), NEW `gui/templates/tl-classic/inc_wunderbaum.tpl`; 6 navigator templates: `execNavigator`, `planTCNavigator`, `planAddTCNavigator`, `reqSpecListTree`, `tcTree`, `printDocOptions` swap the ExtJS tree script line for `{include file="inc_wunderbaum.tpl"}`; `package.json` + `yarn.lock` add `wunderbaum ^0.15.0`; `node_modules/wunderbaum` committed | Port (templates adapted, see §2) |
| `b7c80a80f` | Fix node lookup / collapseAll for Wunderbaum 0.15 | `wbTree.js` | Covered by porting final `wbTree.js` |
| `a7c285b0d` | Lazy-tree restore regression + DnD drop handler | `wbTree.js` | Same |
| `cfc752fd4` | DnD: append-only drop on project row | `wbTree.js` | Same |
| `b235ecc72` | Restore state as ExtJS path strings; lazy context menu; DnD append-over-parent | `wbTree.js` | Same |
| `3aa12383f` | DnD: region-set gate, leaf handling, lazy load-then-move | `wbTree.js` | Same |
| `14d8b0ebe` | DnD: fix dragStart reading absent `e.sourceNode` | `wbTree.js` | Same |
| `7dfd44fcc` | docs: validation details | `docs/development/wunderbaum-tree-validation.md` | Port as reference doc |
| `d09d35eac` | **fix: unique guard keys** so `inc_wunderbaum.tpl` is not swallowed | `inc_ext_js.tpl` (guard `__FILE__` → quoted `'inc_ext_js.tpl'`), `inc_wunderbaum.tpl` (quoted key), `lib/functions/tlsmarty.inc.php` (docblock warning) | **Required** — see §2.6, critical bug |
| `dbbdb425f` | docs: compiled-template / repo-scan / idempotency proofs | validation doc | Reference |
| `98822ed11` | tree: expand chevron + icons, `has_children` GROUP BY | `wbTree.js` (icon model + `iconMap`), `lib/ajax/gettprojectnodes.php` (`has_children` per node) | Port — **but keep target's 2-arg hrefs** (§2.4) |
| `863d62977` | Optional tree theme `$tlCfg->tree_css` | `config.inc.php`, `custom_config.inc.php.example`, `lib/functions/tlsmarty.inc.php`, `gui/themes/default/css/tl_wunderbaum.css`, `inc_wunderbaum.tpl` | Port (§2.5) |
| `4197d1787` | Classic ExtJS-look tree theme | `gui/themes/default/css/tl_wunderbaum_extjs.css` | Port |
| `c91d117ca` | docs: theme configuration guide | `docs/development/wunderbaum-tree-theme.md` | Port |
| `d933832b1` | Windows-look theme + final `inc_wunderbaum.tpl` (Font Awesome link, `?v=` cache-bust, glyph centering) | `tl_wunderbaum_windows.css`, `inc_wunderbaum.tpl`, theme docs | Port (final tpl version) |
| `1beb8cadc` | xmlrpc typo fix | `lib/api/xmlrpc/v1/xmlrpc.class.php` | **Do not port** (unrelated) |

> Net effect of all `wbTree.js` commits: **port the current (final) file from the source repo verbatim** — it is self-contained, has no repo-specific paths, and all its behavior notes (localStorage state per `cookiePrefix`, lazy loading via `treeCfg.loader`, DnD `changeParent`/`doReorder`, context menu, expand/collapse persistence) are already in its header.

## 2. Differences between the two repos that affect the port

Verified against the working trees on 2026-12-08:

1. **Theme/template dir.** Source lives in `gui/templates/tl-classic/` (single flat Smarty dir). Target uses `gui/templates/adminlte4/` with sub-dirs registered in `lib/functions/tlsmarty.inc.php` (`main`, `include`, …). Bare-filename includes resolve across registered dirs (proven: `testcases/tcTree.tpl` includes `inc_ext_js.tpl` from `include/`), so the new include file goes to `gui/templates/adminlte4/include/inc_wunderbaum.tpl` and navigator templates keep `{include file="inc_wunderbaum.tpl"}`.
2. **Navigator templates are AdminLTE variants, not copies.** They keep the same `treeCfg` blocks but have AdminLTE-specific extras that must be preserved:
   - `execNavigator.tpl`: `input_dimensions.conf` config_load, `EXDS({$gui->tproject_id},{$control->args->setting_testplan})`, `{#TITLE_CLASS#}`, trailing `$build_number`.
   - `printDocOptions.tpl`: extra `{if $gui->drawTree}` wrapper, `{#TITLE_CLASS#}`, warning block.
   - `tcTree.tpl` / `planTCNavigator.tpl` etc.: their own `ext_extensions.js` include (see 3).
   → Do **not** copy the source template files over. Apply the *script-swap* only (1–2 lines per template).
3. **`Ext.ux.CollapsiblePanel` (filter panels).** Target's filter-panel UI is defined in `gui/javascript/ext_extensions.js`, which every target navigator already loads (source repo has no equivalent file and its templates were migrated to `Ext.ux.LocalStorageProvider`). The port **must keep** each template's `inc_ext_js.tpl` + `ext_extensions.js` includes and their `Ext.onReady` panel blocks untouched. `wbTree.js` itself needs no Ext state provider (it persists tree state in raw `localStorage`).
4. **Node href format.** Target `lib/ajax/gettprojectnodes.php` builds 2-arg hrefs — `javascript:ETS({$root_node},id)` — because target `gui/javascript/testlink_library.js` declares 2-arg functions (`ETS(tproj_id,id)`, `ET(tproj_id,id,v)`, `EXDS(tproject_id,tplan_id)`). The source repo changed *both sides* to 1-arg. **The target must keep its 2-arg hrefs**; only the `has_children` block is ported into `gettprojectnodes.php`. `wbTree.js` just `eval`s whatever href it gets, so no change needed there.
5. **CSS theme dir.** `TL_THEME_CSS_DIR = $tlCfg->theme_dir . 'css/'` → for the AdminLTE4 theme the tree-theme CSS files go to `gui/themes/adminlte4/css/` (target already has `testlink.css` + `frame.css` there).
6. **Smarty guard bug (critical).** Target `gui/templates/adminlte4/include/inc_ext_js.tpl` line 47 uses `guard_header_smarty(__FILE__)`. Smarty compiles `__FILE__` inside template function args to the literal string `'__FILE__'`, so *every* guarded include on a page shares one key — the first one swallows the rest. Since every navigator already includes `inc_ext_js.tpl` **before** the tree include, without the fix `inc_wunderbaum.tpl` would silently render nothing. Port commit `d09d35eac`: use quoted keys (`'inc_ext_js.tpl'`, `'inc_wunderbaum.tpl'`) and add the warning to the `guard_header_smarty()` docblock.
7. **Dependency placement (RESOLVED 2026-12-08).** Source commits `node_modules/wunderbaum` and references `node_modules/...` paths. The target's old `.gitignore` blanket-ignored `node_modules/`, `package.json`, `package-lock.json` — **that blanket ban is lifted**: only the Playwright verification-harness artifacts (`node_modules/.bin/`, `node_modules/.package-lock.json`, `node_modules/playwright/`, `node_modules/playwright-core/`, `pw-chromium/`, `pw-install/`, `pw-work/`) remain ignored. Application runtime deps under `node_modules` (wunderbaum) ARE committed, together with `package.json` / `package-lock.json`. `.gitignore` already updated accordingly (verified with `git check-ignore`). → `inc_wunderbaum.tpl` keeps the source's `{$basehref}node_modules/wunderbaum/dist/...` paths unchanged.
8. **Font Awesome.** Target ships `gui/icons/font-awesome-4.5.0` (same path as source) ✓ — the final `inc_wunderbaum.tpl` FA link works unchanged.
9. **Out of scope (deliberately not ported):** source's ExtJS `CookieProvider`→`Ext.ux.LocalStorageProvider` migration in the templates (target keeps `Ext.state.CookieProvider`; not needed by `wbTree.js`); usersAssign pagination work; source `custom_config.inc.php.example` (target has none — document `tree_css` in the port doc instead); `1beb8cadc` xmlrpc typo.

## 3. File-by-file changes in the target repo

### 3.1 New files

| Target path | Source | Notes |
|---|---|---|
| `gui/javascript/wbTree.js` | `gui/javascript/wbTree.js` (current, 765 ln) | Verbatim copy |
| `gui/templates/adminlte4/include/inc_wunderbaum.tpl` | `gui/templates/tl-classic/inc_wunderbaum.tpl` (current, post-`d933832b1`) | Verbatim — asset paths (`node_modules/wunderbaum/dist/...`) unchanged per §2.7 |
| `node_modules/wunderbaum/**` | `npm install wunderbaum@0.15` (same dist as source repo) | Committed: `dist/wunderbaum.umd.js`, `wunderbaum.css`, `.css.map`, `wunderbaum.esm.min.js`, `wunderbaum.umd.min.js` + maps + `package.json` + `LICENSE` |
| `gui/themes/adminlte4/css/tl_wunderbaum.css` | `gui/themes/default/css/tl_wunderbaum.css` | Documented `--wb-*` variables |
| `gui/themes/adminlte4/css/tl_wunderbaum_extjs.css` | `gui/themes/default/css/tl_wunderbaum_extjs.css` | Classic ExtJS look |
| `gui/themes/adminlte4/css/tl_wunderbaum_windows.css` | `gui/themes/default/css/tl_wunderbaum_windows.css` | Windows look |
| `docs/development/wunderbaum-tree-validation.md` | same path in source | Reference/proofs |
| `docs/development/wunderbaum-tree-theme.md` | same path in source | Config guide (point at `adminlte4` paths) |

### 3.2 Modified files

| Target path | Change |
|---|---|
| `.gitignore` | **DONE (2026-12-08):** blanket `node_modules/` + `package.json` + `package-lock.json` replaced with harness-only ignores (`node_modules/.bin/`, `node_modules/.package-lock.json`, `node_modules/playwright/`, `node_modules/playwright-core/`); comment rewritten. Verified: harness paths still ignored, `node_modules/wunderbaum` committable. |
| `gui/templates/adminlte4/execute/execNavigator.tpl` | Line ~112: replace `<script … src='gui/javascript/execTreeWithMenu.js'></script>` with `{include file="inc_wunderbaum.tpl"}` |
| `gui/templates/adminlte4/plan/planTCNavigator.tpl` | Replace the `execTree.js` script line with `{include file="inc_wunderbaum.tpl"}` |
| `gui/templates/adminlte4/plan/planAddTCNavigator.tpl` | Replace `execTree.js` line (eager branch) and `treebyloader.js` line (lazy branch) with `{include file="inc_wunderbaum.tpl"}` |
| `gui/templates/adminlte4/requirements/reqSpecListTree.tpl` | Same as planAddTC (2 branches) |
| `gui/templates/adminlte4/testcases/tcTree.tpl` | Same (2 branches) |
| `gui/templates/adminlte4/results/printDocOptions.tpl` | Replace both `execTree.js` / `treebyloader.js` lines inside the existing `{if $gui->drawTree}` wrapper |
| `gui/templates/adminlte4/include/inc_ext_js.tpl` | Guard: `guard_header_smarty(__FILE__)` → `guard_header_smarty('inc_ext_js.tpl')` + comment from `d09d35eac` |
| `lib/functions/tlsmarty.inc.php` | (a) `guard_header_smarty()` docblock: add the quoted-key warning; (b) after the `use_custom_css` block (~line 199-203): add the `use_tree_css` / `tree_css` assign block (mirrors `863d62977`) |
| `config.inc.php` | After `$tlCfg->custom_css = null;` (line 153): add documented `$tlCfg->tree_css = null;` |
| `lib/ajax/gettprojectnodes.php` | Insert source's `has_children` block (child-count `GROUP BY N2.parent_id` query + `$path['has_children']`) around its existing `$nodeSet` loop; **do not touch** the 2-arg `$path['href']` lines |
| `package.json` | NOW TRACKED: add `"wunderbaum": "^0.15.0"` to `dependencies` (currently has none) |
| `package-lock.json` | NOW TRACKED: generated by `npm install` (pins exact 0.15.x as in source repo) |

Not touched: `resultsNavigator.tpl` (no tree script in either repo), `gui/javascript/extTree.js` / `execTree.js` / `execTreeWithMenu.js` / `treebyloader.js` / `tcTree.js` (leave in place for the dashio theme; delete only after a later cleanup decision), `inc_tree_control.tpl` (its `tree.expandAll()/collapseAll()` globals are still provided by `wbTree.js`).

## 4. Execution phases

### Phase 0 — Prep (~10 min)
1. ~~Dependency placement~~ — resolved: commit `node_modules/wunderbaum` + manifests; `.gitignore` already updated and verified (§2.7, §3.2).
2. Create working branch, e.g. `git switch -c 2.0.0-wunderbaum-tree`.
3. Clear Smarty compiled cache of the affected templates (`gui/templates_c/*.file.*Navigator*.tpl.php`, `*.file.tcTree.tpl.php`, `*.file.printDocOptions.tpl.php`, `*.file.inc_ext_js.tpl.php`) so stale compiles can't mask the guard fix.

### Phase 1 — Core tree replacement (the 6 navigators)
1. `npm install wunderbaum@0.15` (npm, not yarn — target has no `yarn.lock`; keep the source's `^0.15.0` range).
2. Copy `wbTree.js` to `gui/javascript/wbTree.js`.
3. Create `gui/templates/adminlte4/include/inc_wunderbaum.tpl` (final source version, paths unchanged).
4. Apply the 6 template script-swaps (§3.2).
5. Commit: "Replace ExtJS tree navigators with Wunderbaum 0.15 (wbTree.js)" — includes `node_modules/wunderbaum/`, `package.json`, `package-lock.json`, `.gitignore` (if not committed yet).

### Phase 2 — Correctness fixes (chevrons + guard)
1. `lib/ajax/gettprojectnodes.php`: port the `has_children` block (keep 2-arg hrefs).
2. `inc_ext_js.tpl` guard key + `tlsmarty.inc.php` docblock.
3. Smoke check that each navigator page emits exactly one `wunderbaum.umd.js` `<script>` and one `wbTree.js` (guard works — this was the swallowed-include bug).
4. Commit: "tree: show expand chevron + icons, fix has_children GROUP BY; unique smarty guard keys".

### Phase 3 — Tree theme option  ✅ DONE (2026-12-08)
1. `config.inc.php` `$tlCfg->tree_css`, `tlsmarty.inc.php` `use_tree_css`/`tree_css` assigns.
2. Copy the 3 theme CSS files to `gui/themes/adminlte4/css/`.
3. Enable `$tlCfg->tree_css = 'tl_wunderbaum.css';` in local `custom_config.inc.php` (uncommitted) and verify; default stays `null`.
4. Commit: "Add optional Wunderbaum tree theme ($tlCfg->tree_css)".

> **Done 2026-12-08** (commit after this note). Deviation from the source pattern, verified
> necessary: the target's adminlte4 theme keeps its css in `gui/themes/adminlte4/css/` while
> `TL_THEME_CSS_DIR` stays on the **default** theme (TL_PRINT_CSS & co. still use it), so the
> `tree_css` assign is theme-aware (`adminlte4` → `gui/themes/adminlte4/css/`, else
> `TL_THEME_CSS_DIR`) — same pattern as the `$css` assign. A plain `TL_THEME_CSS_DIR` port
> 404'd on `gui/themes/default/css/tl_wunderbaum.css`.
> Verified with `pw-work/p3-theme.js`: all 6 navigator pages emit exactly one theme `@import`
> with `?v=` cache-bust, after the library css; `#tree_div` computed style proves the overrides
> (13px / Trebuchet MS / #15428b); body/AdminLTE4 layout untouched; non-tree pages emit zero
> theme refs. Screenshot evidence: `pw-work/p3-tcTree-themed.png`.

### Phase 4 — Docs & verification  ✅ DONE (2026-12-08)
1. ~~Copy the two source docs~~ — ported to `docs/development/` and repointed to the
   `adminlte4` paths: `wunderbaum-tree-validation.md` (source §1–8 as reference,
   §10 = target-repo live run) and `wunderbaum-tree-theme.md` (config guide;
   port notes call out the theme-aware CSS dir, the missing
   `custom_config.inc.php.example`, and the Playwright Phase 3 run in place of
   the source PHP preview harness).
2. ~~Run the validation checklist~~ — `pw-work/p4-verify.js` against the live app:
   **34/34 checks passed** (exit 0), screenshots as evidence in `pw-work/`
   (`p4-tcTree-expanded.png`, `p4-context-menu.png`, `p3-tcTree-themed.png`).
   Non-tree pages (`resultsGeneral`) and the AdminLTE4 layout regression-checked
   (check 12).
3. ~~Final commit~~ — "docs: Wunderbaum tree port validation" (this commit;
   also carries a defensive `wbMapChildren` fix: an empty eager child list
   arrives as `{}` from Smarty and is now normalized to empty instead of
   throwing `children.forEach is not a function`).

## 5. Validation checklist (adapted from source `wunderbaum-tree-validation.md`)

Per navigator page (6 pages) — **all items PASS** on 2026-12-08 via
`pw-work/p4-verify.js` (34/34, see `wunderbaum-tree-validation.md` §10):
- [x] Tree renders; project root + first level visible (no JS console errors).
- [x] **Chevron model:** empty suite → folder icon, no expander; suite with children → folder + caret; testcase → page icon, no expander; folder toggles `folder`/`folder-open` on expand.
- [x] **Node click:** executes `javascript:` href (2-arg `EP/ETS/ET` land on the correct project/suite/case in the right pane); `EXDS(tproject_id,tplan_id)` dashboard loads on the execution navigator.
- [x] **Lazy loading** (plan/reqspec/tcTree lazy branches): expanding fetches children from `lib/ajax/gettprojectnodes.php`; a second expand is served from memory.
- [x] **State persistence:** collapse some nodes, reload → same expand state (localStorage, keyed by `cookiePrefix`).
- [x] **Control buttons** (`inc_tree_control.tpl`): Expand / Collapse all / Show whole spec work.
- [x] **DnD** (edit-mode navigators with `enableDD`): handler-level contract proven via the real `_callEvent` dispatch — region sets per target, append-only drop on the project row, self-drop gating, `doReorder` payload shape; wire-level `changeParent`/`doReorder` proven by the source-repo harness (25+23 checks) — this environment's single-suite tree makes a real cross-suite move a no-op.
- [x] **Context menu** (lazy navigators): right-click on suite/case shows name + API ID; suppressed on the project row.
- [x] **Filter panel** (ExtJS CollapsiblePanel via `ext_extensions.js`) still opens and collapses/expands.
- [x] **Theme:** with `$tlCfg->tree_css` set, only `#tree_div` restyles (computed-style proof); rest of the AdminLTE4 page untouched; `?v=` cache-bust present on the theme `@import`.
- [x] Guard idempotency: each asset (umd / wbTree / library css) emitted exactly once per page.
- [x] Non-tree pages (e.g. `resultsGeneral`, tc edit) unchanged.

## 6. Risks & notes

- **Guard fix order:** apply the `inc_ext_js.tpl` key fix in the *same* commit/step as introducing `inc_wunderbaum.tpl`; otherwise the tree assets are swallowed on every navigator (source commit `d09d35eac` exists precisely because the first attempt shipped this bug).
- **Do not regress hrefs:** when editing `gettprojectnodes.php`, the only change is the `has_children` addition; the `$root_node`-prefixed hrefs are load-bearing for this repo's `testlink_library.js`.
- **Playwright harness still ignored:** the `.gitignore` change keeps `node_modules/.bin/`, `.package-lock.json`, `playwright/`, `playwright-core/` + `pw-*` work dirs out of git — committing `node_modules/wunderbaum/` must not drag harness packages in (double-check with `git status node_modules` before the Phase 1 commit).
- **Smarty compile cache:** stale `templates_c` entries can make the guard fix look ineffective; clear before validating.
- **Cache-busting:** `inc_wunderbaum.tpl` ships `?v=` stamps; bump them whenever `wbTree.js` changes.
- **dashio theme:** the old ExtJS tree scripts remain for `gui/templates/dashio`; this port intentionally only covers `adminlte4`.
- **`printDocOptions` variant:** target wraps the tree block in `{if $gui->drawTree}` — keep that wrapper; only the two script lines change.
