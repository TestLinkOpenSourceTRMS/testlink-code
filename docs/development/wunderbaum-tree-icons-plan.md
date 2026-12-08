# Plan: Configurable tree icons (folders and leaves)

- **Date:** 2026-12-08
- **Branch:** `2.0.0-wunderbaum-tree`
- **Basis:** [Wunderbaum "Custom Rendering — Custom Icons"](https://mar10.github.io/wunderbaum/tutorial/tutorial_render/?id=custom-markup#custom-icons) (v0.15, the version shipped in `node_modules/wunderbaum`)
- **Goal:** Let an operator change the folder and leaf icons of the left-hand tree navigators from config alone (no code edit), the same way `$tlCfg->tree_css` controls the tree theme. Default (`null`) must render byte-identically to today.

---

## 1. How icons work today (state of the port)

`gui/javascript/wbTree.js` controls node icons in exactly two places:

1. **Per node, in `wbMapChildren()`** (lines ~470–498):
   - testcase → `node.icon = 'fa fa-file-o'` (explicit page icon, leaf)
   - empty suite/project (`filled !== true`) → `node.icon = 'fa fa-folder'`
   - **filled suite + project root → `icon` left UNSET on purpose**, so Wunderbaum auto-picks from the `iconMap` and the folder toggles `folder` ↔ `folder-open` as the node expands (old ExtJS folder behavior, ported deliberately).
2. **The `iconMap` option** (lines ~553–588): already a single, central `Object.assign` over `mar10.Wunderbaum.iconMaps.bootstrap` mapping `folder`, `folderOpen`, `folderLazy`, `doc`, plus the expander/`loading` chevrons, to Font Awesome 4.5 classes (the app ships FA 4.5 in `gui/icons/font-awesome-4.5.0`, linked by `inc_wunderbaum.tpl`, not Bootstrap Icons).

Per the tutorial, `iconMap` is exactly the supported "simple configuration" hook: a map of icon name → class name (or HTML, if trusted). Icons from **trusted configuration** (the `iconMap` option) may contain HTML; icons from **node data** (`node.icon`) do not unless `allowHtmlIcons: true` (XSS guard). Class names and image URLs (`.`/`/` in the string) are always allowed.

The per-node `node.icon` values are also trusted (they are hardcoded in our own `wbTree.js`, never taken from server data), so keeping them as class strings needs no `allowHtmlIcons`.

## 2. Design

### 2.1 Config key

`config.inc.php` (documented, default off), overridable in `custom_config.inc.php`:

```php
/**
 * Optional icons for the Wunderbaum tree navigators (folders + leaves).
 * null = library/FA defaults (folder, folder-open, file-o).
 * Values are Font Awesome 4.5 CSS class strings (e.g. 'fa fa-briefcase').
 * Allowed keys:
 *   folder      closed container (suite/project, also the project root)
 *   folder_open open  container
 *   folder_lazy unloaded lazy container (defaults to `folder` when unset)
 *   leaf        testcase (and the `doc` fallback for any other leaf)
 * $tlCfg->tree_icons = null;
 */
$tlCfg->tree_icons = null;
```

### 2.2 Validated example (custom_config.inc.php, gitignored)

```php
$tlCfg->tree_icons = array(
  'folder'      => 'fa fa-sitemap',
  'folder_open' => 'fa fa-sitemap',
  'leaf'        => 'fa fa-file-text-o',
);
```

### 2.3 Semantics (what each key touches)

| Key | Applies to |
|---|---|
| `folder` | `iconMap.folder`, `iconMap.folderLazy` (when `folder_lazy` is unset), and the explicit per-node icon of *empty* suites/projects. (Filled containers keep `icon` unset and read `iconMap`/`iconMap.folderOpen` automatically.) |
| `folder_open` | `iconMap.folderOpen` (auto fallback for expanded filled containers). |
| `folder_lazy` | `iconMap.folderLazy` only (unloaded lazy node); defaults to `folder`. |
| `leaf` | per-node `node.icon` of testcases **and** `iconMap.doc` (defensive fallback). |

Filled containers and the project root always leave `node.icon` unset — only the `iconMap` entries they read are configurable — so the `folder` → `folder_open` expand toggle is preserved for any icon pair.

### 2.4 Security / validation (PHP side, in `tlsmarty.inc.php`)

- Unknown key → ignored with a one-line log (forward compatibility).
- Value must be a non-empty string matching `^[A-Za-z0-9_\- ]+$` (CSS class tokens only: no HTML, no URL, no quotes). Invalid value → that key is ignored with a log line; the tree never breaks.
- The validated array is `json_encode()`'d **in PHP** (old Smarty on this branch — do not rely on a `|json_encode` modifier) and assigned as a plain string.

### 2.5 Plumbing (mirror the existing `tree_css` convention)

| File | Change |
|---|---|
| `config.inc.php` | Declare + document `$tlCfg->tree_icons = null;` (next to `tree_css`, line ~160). |
| `lib/functions/tlsmarty.inc.php` | Next to the `use_tree_css` block (line ~212): validate `$tlCfg->tree_icons` (2.4), assign `use_tree_icons` (0/1) and `tree_icons_json` (encoded string, `''` when off). |
| `gui/templates/adminlte4/include/inc_wunderbaum.tpl` | Inside the existing guard, before the `wbTree.js` script tag: `{if $use_tree_icons}<script type="text/javascript">window.TL_TREE_ICONS = {$tree_icons_json};</script>{/if}`. Bump `wbTree.js?v=2` → `?v=3` (the tpl already documents the `?v=` convention). |
| `gui/javascript/wbTree.js` | (a) read `window.TL_TREE_ICONS` (may be undefined → all defaults); (b) apply it in `wbOptions.iconMap` (merge on top of the current FA map, so expanders/loading stay as-is unless a future key is added); (c) in `wbMapChildren()`, replace the two hardcoded literals with the resolved values (`leaf` / `folder`). Keep the `icon`-unset behavior for filled containers untouched. |

No change to the PHP node builders (`gettprojectnodes.php` etc.): icons are a pure presentation concern resolved client-side, and the builders never send icon data.

### 2.6 Out of scope (documented, not built)

- HTML/emoji icons or per-node icons from server data (would need `allowHtmlIcons: true`; the tutorial allows it only for trusted sources).
- Icon font beyond FA 4.5 (the app ships only FA 4.5; any `fa fa-*` class works).
- Expander/chevron and loading-spinner icons (already correct; no operator demand).
- Per-navigator (test plan vs. requirement spec) icon sets — one global set, same as `tree_css`.

## 3. Phases

1. **Phase 1 — JS support.** `wbTree.js`: resolve `window.TL_TREE_ICONS` into `iconMap` + per-node defaults. Nothing visible changes while no config is set (no tpl/config edit yet).
2. **Phase 2 — Config plumbing.** `config.inc.php` declaration + `tlsmarty.inc.php` validation/assign + `inc_wunderbaum.tpl` emit + `?v=` bump.
3. **Phase 3 — Docs.** New `docs/development/wunderbaum-tree-icons.md` (3-4 keys, examples, validation rules, "why filled folders stay auto", link to the tutorial), one cross-reference line each in `wunderbaum-tree-theme.md` and the port plan.
4. **Phase 4 — Verification + commit.** Extend the Playwright harness (below); single commit on the branch, `custom_config.inc.php` stays out (gitignored).

## 4. Verification (Playwright, `pw-work/`)

Small `p5-icons.js`, same harness style as `p4-verify.js` (fresh browser contexts, live app at `http://127.0.0.1/tl20-git/`):

1. **Default off:** with `$tlCfg->tree_icons = null` (shipped state): tcTree leaf rows show `i.wb-icon.fa-file-o`, empty suites `i.wb-icon.fa-folder`, filled suite closed `fa-folder` / expanded `fa-folder-open`, project root folder, no `window.TL_TREE_ICONS` global. (Regression guard: identical to today's Phase 4 evidence.)
2. **Config on:** temporarily set the example (2.2) in `custom_config.inc.php` (and `config.inc.php` if the live env ignores the custom file — follow whatever the tree_css verification did), recompile Smarty templates: leaf `fa-file-text-o`, closed filled suite `fa-sitemap`, expanded `fa-sitemap`, empty suite `fa-sitemap`, lazy suite (before expand) `fa-sitemap` via `folder_lazy`→`folder`. Expand/collapse still toggles the icon.
3. **Validation:** set an invalid value (`'leaf' => 'fa fa-file-x" onclick="alert(1)'`) → key ignored, leaf renders default, no console error; unknown key → ignored, tree renders.
4. **Cache-bust:** `wbTree.js?v=3` present in HTML once, `window.TL_TREE_ICONS` parsed exactly once (idempotency of the guarded tpl, as in p4 check [1]).
5. Screenshot evidence (default + themed-icons) in `pw-work/`, untracked, referenced from the validation doc update.

## 5. Acceptance criteria

- With default config, all six navigators render exactly as the Phase 4 baseline (p4-verify.js still 34/34).
- With a valid `$tlCfg->tree_icons`, folder and leaf icons change on every navigator without touching any template or JS file.
- Invalid config degrades to per-key defaults, logged, never a broken tree.
- Docs tell an operator the four keys, the FA 4.5 class format, and where to put the override (`custom_config.inc.php`).
