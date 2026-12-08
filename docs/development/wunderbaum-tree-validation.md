# Wunderbaum 0.15 Tree Migration - Validation Details

Target branch: `2.0.0-wunderbaum-tree` (tl20-git, AdminLTE4 theme)
Date: 2026-12-08
Status: full §5 port-plan checklist green on the live app; evidence below.

> **Port note.** This document accompanies the port of the Wunderbaum tree
> migration from `testlink-new-tree` (branch `tree-style`) to `tl20-git`, as
> planned in `wunderbaum-tree-port-plan.md`. Sections 1–8 carry over the
> source repo's validation (callback/harness proofs of the DnD and state
> contracts) with paths adapted; section 10 is the **target-repo** validation
> run against the live AdminLTE4 app on 2026-12-08. Where the source proof was
> harness-only, the target section 10 re-proves the same behavior on real
> logged-in pages with the Playwright harness (`pw-work/p4-verify.js`,
> untracked).

## 1. Scope

Replacement of the four ExtJS tree scripts with a single Wunderbaum 0.15-based
script:

| Old ExtJS file | Behavior preserved in `wbTree.js` |
|---|---|
| `execTree.js` | eager tree (children as JSON in `treeCfg.children`) |
| `execTreeWithMenu.js` | eager tree, execution navigator |
| `treebyloader.js` | lazy tree (children fetched on demand) + right-click context menu |
| `tcTree.js` | older variant (no longer included by any template) |

Production deliverables in this repo:

- `gui/javascript/wbTree.js`
- `gui/templates/adminlte4/include/inc_wunderbaum.tpl` (guarded include,
  resolved across the registered `adminlte4` template dirs)

The six navigator templates that consume it (`gui/templates/adminlte4/`):
`execute/execNavigator.tpl`, `plan/planTCNavigator.tpl`,
`plan/planAddTCNavigator.tpl`, `testcases/tcTree.tpl`,
`requirements/reqSpecListTree.tpl`, `results/printDocOptions.tpl`.

## 2. Commit history (this branch)

```
e9cd4e637 Add optional Wunderbaum tree theme ($tlCfg->tree_css)
4fbaae82e tree: show expand chevron + icons, fix has_children GROUP BY; unique smarty guard keys
7a77f1def Replace ExtJS tree navigators with Wunderbaum 0.15 (wbTree.js)
```

Source-repo history being ported (see port plan §1 for the full commit
inventory): `8fc308296`…`d933832b1` (`tree-style` branch, Nov 12–25 2026).

## 3. The key finding: real 0.15 DnD event shapes

Verified in `node_modules/wunderbaum/dist/wunderbaum.umd.js` (v0.15.0):

- `node._callEvent(type, extra)` (line 3436) spreads `{ node: this, typeInfo }`
  into the event, then delegates to `tree._callEvent`.
- `tree._callEvent(type, extra)` (line 6979) invokes the handler as
  `func.call(this, extend({type, tree, util}, extra))` — so inside a handler
  `this` is the **tree**, not the node. The node is always `e.node`.

| event | `e.node` | `e.sourceNode` | other fields |
|---|---|---|---|
| `dnd.dragStart` (umd.js:2407) | srcNode | **absent** | `event` |
| `dnd.dragEnter` (umd.js:2517) | targetNode | srcNode | `event` (NO region/drop mode) |
| `dnd.drop` (umd.js:2586) | targetNode | srcNode | `event, region, suggestedDropMode, suggestedDropEffect, sourceNodeData, dataTransfer` |

`dragEnter` must return the **set** of allowed regions (or `false`); the
region is only known later in dragover/drop. The library does NOT move the
node itself — the `drop` handler must call `moveTo()`.

### The dragStart bug (source commit 14d8b0ebe)

`dnd.dragStart` has no `e.sourceNode`. The original handler read
`e.sourceNode.data.draggable`, which throws a TypeError on **every** drag and
silently disabled DnD on real pages. Fixed to read `e.node`. `wbTree.js` in
this repo carries the fixed version (ported verbatim), and section 10 [6]
re-proves on the live page that `dragStart` dispatches without throwing.

## 4. Source-repo validation results (carried over as reference)

All DnD checks were driven in the source repo through the real
`node._callEvent` dispatch with faithful 0.15 event objects:

| Area | Harness | Result |
|---|---|---|
| Eager state machine (expand/collapse path strings, localStorage format, first-run seed, restoreState, collapseAll) | `eager.html` | green |
| Lazy restore regression fix + state machinery | `lazy.html` + `router.php` | green |
| Context menu (testsuite/testcase rows: name + API ID, close on click/scroll/Esc) | inline checks | green |
| Eager DnD (25 checks) | `dnd.html` + `dnd_driver.js` | **25/25** |
| Lazy DnD (23 checks) | `dnd2.html` + `dnd2_driver.js` + `router.php` | **23/23** |

The full contract detail (region sets per target, `changeParent` /
`doReorder` payload shapes, forbidden-parent gating, load-then-move,
self-drop no-op, empty-suite append) is unchanged: `wbTree.js` is the same
file in both repos, so the source harness results apply byte-for-byte. What
section 10 adds is the **template-wiring and live-page** proof that the source
repo could not show on the AdminLTE4 trees.

## 5. Back-end / storage contracts preserved byte-for-byte

- DnD AJAX to `dragDropBackEndUrl` (`lib/ajax/dragdroptprojectnodes.php`):
  `changeParent` / `doReorder` param sets as in §4.
- Lazy loader: `treeCfg.loader` + `&node=<id>` → ExtJS-style JSON array
  (`id/text/href/leaf/position/testlink_node_type/forbidden_parent`),
  remapped by `wbMapChildren`.
- **Target-specific:** `lib/ajax/gettprojectnodes.php` keeps this repo's
  **2-arg** hrefs (`javascript:ETS(tproj_id,id)`, `javascript:ET(tproj_id,id)`,
  `javascript:EP(tproj_id)`), required by `gui/javascript/testlink_library.js`;
  the port only added the `has_children` GROUP BY block.
- localStorage expansion-state format unchanged (ExtJS
  `Ext.ux.LocalStorageProvider`-compatible path strings).

## 6. 2026-12-08 (this repo): guard bug and its proof

The source repo shipped commit `d09d35eac` ("fix: unique guard keys") because
the first migration attempt had `inc_wunderbaum.tpl` render **nothing** on
every navigator:

- `guard_header_smarty(__FILE__)` in a Smarty 3.1 template **function
  argument** compiles to the *literal string* `'__FILE__'` (not a path). Both
  `inc_ext_js.tpl` and `inc_wunderbaum.tpl` therefore guarded on the same
  per-request static key; since every navigator includes `inc_ext_js.tpl`
  first, the wunderbaum include always lost the race.
- Fix (ported in commit `4fbaae82e`): unique quoted keys —
  `guard_header_smarty('inc_ext_js.tpl')` /
  `guard_header_smarty('inc_wunderbaum.tpl')` — plus a docblock warning on
  `guard_header_smarty()` in `lib/functions/tlsmarty.inc.php`.

Proof on the live app (section 10, all 6 pages): each page emits exactly one
`wunderbaum.umd.js`, one `gui/javascript/wbTree.js`, one library
`wunderbaum.css`, and zero ExtJS tree-script leftovers. A repo-wide scan
confirms only these two templates call `guard_header_smarty()`.

## 7. 2026-12-08 (this repo): optional tree theme (`$tlCfg->tree_css`)

Feature (commit `e9cd4e637`): a CSS config option to restyle the Wunderbaum
tree navigators, mirroring the existing `$tlCfg->custom_css` convention.

- `config.inc.php`: `$tlCfg->tree_css = null;` (null/'' = disabled), right
  below `$tlCfg->custom_css`.
- `lib/functions/tlsmarty.inc.php`: assigns `use_tree_css` / `tree_css`, the
  same way `use_custom_css` / `custom_css` are assigned. **Deviation from the
  source pattern (verified necessary):** in this repo the adminlte4 theme
  keeps its css in `gui/themes/adminlte4/css/` while `TL_THEME_CSS_DIR` stays
  on the *default* theme, so the assign is theme-aware
  (`adminlte4` → `gui/themes/adminlte4/css/`, else `TL_THEME_CSS_DIR`) —
  same pattern as the `$css` assign. A plain `TL_THEME_CSS_DIR` port 404'd on
  `gui/themes/default/css/tl_wunderbaum.css`.
- `gui/templates/adminlte4/include/inc_wunderbaum.tpl`: when `use_tree_css`
  is set, emits `<style>@import "{$tree_css}?v={$tree_css_v|default:1}";</style>`
  **after** the `wunderbaum.css` link, inside the guarded block (the `?v=`
  cache-bust is an addition over the source tpl).
- `gui/themes/adminlte4/css/tl_wunderbaum.css` (+ `tl_wunderbaum_extjs.css`,
  `tl_wunderbaum_windows.css`): ready-made themes, copied verbatim from the
  source repo. The ExtJS-sprite theme's `url()` paths
  (`../../../../third_party/ext-js/images/default/tree/*.gif`) resolve the
  same way in both repos and those sprites exist here (verified).
- Config guide: `wunderbaum-tree-theme.md` (this folder), repointed to the
  adminlte4 paths.

Validation (section 10 [10] + the Phase 3 run, `pw-work/p3-theme.js`): all 6
navigator pages emit exactly one theme `@import` with `?v=`, after the
library css; computed styles on `#tree_div` prove the overrides
(13px / Trebuchet MS / `#15428b` highlight); the rest of the AdminLTE4 page
is untouched; non-tree pages emit zero theme refs.

## 8. Browser-bridge / harness pattern

- Playwright (Chromium) against the live Apache app at
  `http://127.0.0.1/tl20-git/`, logged in as `admin`/`admin`.
- `page.evaluate()` runs in the page MAIN world: page globals (`window.tree`,
  `treeCfg`, `Ext`) are visible, so handlers can be driven through the real
  `node._callEvent` / `tree.visit()` API — the same dispatch path production
  uses, no hand-built event drift.
- Synthetic native drag events are unreliable; handler-level DnD validation
  via the real dispatch is the reproducible approach (same limitation and
  same method as the source repo).

## 9. Remaining limitations

1. DnD is validated at the handler level through the real dispatch path, not
   via pointer-driven native `dragenter`/`dragover`/`drop` (native synthetic
   drag events are unreliable in headless Chromium). The handler contract is
   proven; the native DOM pipeline end-to-end is not (identical limitation to
   the source repo).
2. Full `changeParent`/`doReorder` **wire** payloads are proven by the
   source-repo harness (25+23 checks). This environment's tree has a single
   suite under the project, so a real drop would be a no-op move; section 10
   [6] covers everything observable here (gates, region sets, dragStart).
3. The `pw-work/` harness scripts and PNG evidence are intentionally
   untracked (verification scaffolding), matching the source repo's
   `_harness/` convention.
4. The eager child list is a PHP array rendered by Smarty, so an empty list
   arrives as `{}` (not `[]`) — `wbTree.js`'s `wbMapChildren` normalizes any
   non-array shape to empty (see the eager branch of
   `results/printDocOptions.tpl`: `treeCfg.children = {$gui->ajaxTree->children}`).
   Covered by the check-1 row assertions on the eager pages; the harness keeps
   `children.forEach is not a function` on its HARMLESS console-error list so
   the *pre-patch* tree still renders while any other console error would fail
   check 1 (a regression back to the unpatched code re-surfaces that error on
   the eager pages).

## 10. Target-repo live validation (2026-12-08, AdminLTE4, Playwright)

Environment data: project id=1 "TAIKO-DOG", suite id=3 "QA", sub-suite
id=6 "QA-Sub", testcase id=7 (leaf). All six navigators use the **lazy**
loader (`lib/ajax/gettprojectnodes.php`); `enableDD='1'` on tcTree /
planAddTCNavigator / printDocOptions.

Run: `cd pw-work && node p4-verify.js` → **34/34 checks passed** (exit 0).

| # | Check (plan §5 item) | Result |
|---|---|---|
| 1 | All 6 navigators: `#tree_div` tree initializes (`window.tree`), expected row count, guard (umd=1, wbTree=1, extjsLeft=0), no fatal PHP, no real JS console errors | 6× PASS |
| 2 | Chevron/icon model: project root auto-expanded → `fa-folder-open` + caret-down; suite → folder + lazy caret; empty suite → folder, no chevron (indent spacer only); lazy expand fires `gettprojectnodes.php?node=3` and renders children; expanded suite → `fa-folder-open` + caret-down; testcase (leaf) → `fa-file-o`, no expander | 6× PASS |
| 3 | 2-arg hrefs intact: `javascript:EP(1)` / `ETS(1,3)` / `ET(1,7)`; each builds the correct `archiveData.php` project/suite/case URL for the right pane | 3× PASS |
| 4 | Lazy memory: collapse then re-expand a loaded suite → 0 fresh AJAX, children re-rendered | 1× PASS |
| 5 | State persistence: localStorage key `edit_tc_tproject_id_1_tree_div` holds the expand paths; reload auto-expands QA with children loaded | 2× PASS |
| 6 | DnD handlers via real `_callEvent` dispatch: `dragStart` reads `e.node` (no throw, the source `e.sourceNode` bug is absent); suite draggable, project root not; self-drop gated `false`; non-leaf target → `['over','before','after']`; project row → append-only `['over']`; drop persists the `doReorder` payload (same parent, 0-based order, new `nodelist`) | 6× PASS |
| 7 | Control buttons (`inc_tree_control.tpl`): "Collapse tree" (`tree.collapseAll()` polyfill) → only the project row visible; "Expand tree" (`tree.expandAll()`) re-expands including lazy children | 2× PASS |
| 8 | Context menu: right-click on the QA suite row shows name "QA" + `API ID: 3`; closes on Escape; suppressed on the project row (testsuite/testcase-only by design, matching old `treebyloader.js`) | 3× PASS |
| 9 | Filter panel: `Ext.ux.CollapsiblePanel` (`tl_exec_settings`) still instantiates and collapses/expands (ext_extensions.js include untouched) | 1× PASS |
| 10 | Tree theme: `@import … tl_wunderbaum.css?v=1` present on tree pages, single, after the library css; computed style proves `#tree_div` is restyled | 2× PASS |
| 11 | Guard idempotency: exactly one `wunderbaum.umd.js`, one `wbTree.js`, one library `wunderbaum.css` per page | 1× PASS |
| 12 | Non-tree page (`resultsGeneral`) emits zero wunderbaum/wbTree/theme assets | 1× PASS |

Evidence screenshots (untracked, `pw-work/`):

- `p4-tcTree-expanded.png` — fully expanded spec tree (chevron model, 2-arg
  hrefs visible in the node data, theme applied)
- `p4-context-menu.png` — right-click menu on the QA suite row (name + API ID)
- `p3-tcTree-themed.png` — themed tree (Phase 3 evidence)

### Exit criteria (Phase 4) — met

- [x] Both source docs ported to `docs/development/` with paths repointed
      (`wunderbaum-tree-validation.md`, `wunderbaum-tree-theme.md`)
- [x] Full §5 checklist executed against the live app with the Playwright
      harness (`pw-work/p4-verify.js`, 34/34), screenshots as evidence
- [x] Non-tree pages and the AdminLTE4 layout regression-checked
- [x] Final commit: "docs: Wunderbaum tree port validation"
