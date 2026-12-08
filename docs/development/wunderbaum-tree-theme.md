# Wunderbaum tree theme: configure, activate, deactivate

> **Port note.** Ported from the source repo's
> `docs/development/wunderbaum-tree-theme.md` (`testlink-new-tree`, branch
> `tree-style`, commits `c91d117ca` + `d933832b1`), repointed to the AdminLTE4
> paths in this repo. Differences from the source text are called out where
> they matter (theme-aware CSS dir, no `custom_config.inc.php.example`, the
> Playwright Phase 3 validation in place of the source's PHP preview harness).

Optional CSS theme for the left-hand tree navigators (test project, test plan,
build, requirement spec trees). Controlled by a single config variable,
`$tlCfg->tree_css`, following the same convention as `$tlCfg->custom_css`.

## What it does

When set, TestLink `@import`s the given CSS file into every page that renders a
tree, **after** the Wunderbaum library css, so the theme's rules win. The theme
is scoped to `#tree_div` (the element the trees are initialized on), so it can
only restyle the trees — never the rest of the UI.

Because the file is `@import`ed, the theme's relative `url()` paths resolve
against the theme file's own folder. Keep the file inside the theme css folder
or the sprites/paths will break.

## Configuration

The variable is defined in `config.inc.php` (default `null` = disabled) right
below `$tlCfg->custom_css`:

```php
// name of your tree css file, place it in the same folder as the standard TL css.
// null or '' => do not use
$tlCfg->tree_css = null;
```

**Do not edit `config.inc.php`.** As with all TestLink config, overrides go in
`custom_config.inc.php` (included by `config.inc.php` near its end, so later
assignments win).

> **Port note:** this repo ships no `custom_config.inc.php.example` (unlike the
> source). The local `custom_config.inc.php` already exists in this checkout —
> just add the line below to it.

In this repo the app is **theme-aware**: with the `adminlte4` theme the
filename is resolved against `gui/themes/adminlte4/css/` (see "How it works"
below), not the default theme's `TL_THEME_CSS_DIR`.

### The four ready-made themes (in `gui/themes/adminlte4/css/`)

| Theme file | Look |
|---|---|
| `tl_wunderbaum.css` | Generic restyle sample (Trebuchet MS, 13px, 20px rows, blue palette, `#15428b` highlight). Fully commented: a starting point for your own custom theme. |
| `tl_wunderbaum_extjs.css` | Classic ExtJS 3.4.0 TreePanel look: original `folder.gif` / `folder-open.gif` / `leaf.gif` / `loading.gif` sprites (relative to `third_party/ext-js/images/default/tree/`, which exists in this repo), solid arrow expanders, 11px arial, 18px rows, `#c3daf9` selection bar with `#3399bb` border. |
| `tl_wunderbaum_windows.css` | Windows-classic look; also the reference for the correct icon-targeting selector form (see the gotcha below). |
| `tl_wunderbaum_explorer.css` | **Windows Explorer** look (no sprites): flat solid yellow folders (open and closed, gradient + outline on the FA folder glyphs), a "document" leaf icon (blue header band + faint text lines behind the FA page glyph), small gray solid-triangle expanders (pure CSS), 13px Tahoma, 24px rows, white background, `#cfe4f7` selection bar. Self-contained: it only re-styles the FA glyphs `wbTree.js` already assigns, so it is fully portable. |

All files are self-documenting — every variable they override is commented in
place.

## Activate

1. **Add one line** to `custom_config.inc.php` — filename only, no path. The
   app prefixes the theme css dir automatically (see above):

   ```php
   // classic ExtJS look (original TestLink tree sprites)
   $tlCfg->tree_css = 'tl_wunderbaum_extjs.css';

   // Windows Explorer look (flat yellow folders, document leaves, gray triangles)
   $tlCfg->tree_css = 'tl_wunderbaum_explorer.css';

   // ...or the generic sample theme / your own file:
   // $tlCfg->tree_css = 'tl_wunderbaum.css';
   ```

   Place the line anywhere in the file, e.g. directly above the
   `// ----- END OF FILE -----` marker (a plain comment, not special to PHP).

2. **No restart needed.** The value is read on every request. Hard-refresh the
   browser (Ctrl+F5) to clear the cached css; that is all. (The `@import` also
   carries a `?v=` cache-bust — `inc_wunderbaum.tpl` emits
   `@import "{$tree_css}?v={$tree_css_v|default:1}";` — so bumping
   `$tree_css_v` in the template forces a refresh of the css itself.)

### What you should see

- Classic ExtJS theme: folder icons on projects/suites (open folder when
  expanded), document icon on test cases, triangle arrow expanders, 11px arial,
  18px rows, light-blue selection bar.
- Explorer theme: flat yellow folders, a ruled "document" icon on test cases,
  gray solid-triangle expanders, 24px rows, `#cfe4f7` selection bar.
- Sample theme: Trebuchet MS 13px, 20px rows, darker blue selection
  (`#15428b` highlight) — this is the one enabled in this checkout's local
  `custom_config.inc.php`.
- Everything else on the page is unchanged (theme is scoped to `#tree_div`).

## Deactivate

Set the variable back to `null` (or remove the line) in `custom_config.inc.php`:

```php
$tlCfg->tree_css = null;
```

or simply comment it out, then hard-refresh the browser. The default library
styling returns immediately. No code changes, no deploy.

## Preview without touching config

> **Port note:** the source's PHP preview harness (`php -S` +
> `_harness/harness_tree_theme.php`) was not ported — the Playwright Phase 3
> run covers the same ground against the live app.

The Phase 3 validation (`pw-work/p3-theme.js`, untracked) drives the live
app with the real `inc_wunderbaum.tpl` + real `wunderbaum.umd.js` + `wbTree.js`
wiring: all 6 navigator pages emit exactly one theme `@import` with `?v=`,
after the library css; computed styles on `#tree_div` prove the overrides;
non-tree pages emit zero theme refs. Screenshot: `pw-work/p3-tcTree-themed.png`.

## How it works (internals)

1. `config.inc.php` — `$tlCfg->tree_css = null;` (default, overridable).
2. `lib/functions/tlsmarty.inc.php` — when the value is non-null and non-empty,
   assigns to Smarty:
   - `use_tree_css` = 1
   - `tree_css` = `$basehref` + theme css dir + `$tlCfg->tree_css`

   **Port deviation (verified necessary):** the dir is theme-aware —
   `adminlte4` → `gui/themes/adminlte4/css/`, otherwise `TL_THEME_CSS_DIR` —
   the same pattern as the `$css` assign. In this repo the adminlte4 theme
   keeps its css in `gui/themes/adminlte4/css/` while `TL_THEME_CSS_DIR` stays
   on the *default* theme, so a plain `TL_THEME_CSS_DIR` port 404'd on
   `gui/themes/default/css/tl_wunderbaum.css`.
3. `gui/templates/adminlte4/include/inc_wunderbaum.tpl` — when `use_tree_css`
   is set, emits, **after** the `wunderbaum.css` link:

   ```html
   <style media="all" type="text/css">@import "{$tree_css}?v={$tree_css_v|default:1}";</style>
   ```

   (The `?v=` cache-bust is an addition over the source tpl.) CSS cascade:
   later-in-head wins, so the theme overrides the library's `:root`/container
   defaults.

### Why `#tree_div`, and why it is safe

Wunderbaum 0.15 exposes every color/size as a CSS custom property (`--wb-*`)
on the tree **container** element (the `<div>` passed as `element:`), not on
`:root`. All navigator templates create the tree inside `#tree_div`, so a
theme scoped to `#tree_div` restyles exactly the trees. Hover/active/dimmed
variants are derived by the browser from the base colors via `color-mix()`, so
a theme only needs to set the base variables.

## Writing your own theme

1. Copy `gui/themes/adminlte4/css/tl_wunderbaum.css` to your own filename in
   the same folder (keeps relative paths working).
2. Edit the commented `--wb-*` variables.
3. Point `custom_config.inc.php` at your filename.
4. Validate with the Phase 3 run (`pw-work/p3-theme.js`) or just load the page
   and inspect `#tree_div` computed styles.

### Gotcha: how to target node icons / expanders

Wunderbaum is initialized **on** `#tree_div`, so `#tree_div` **is** the
`.wunderbaum` element — there is no `.wunderbaum` descendant inside it. Icon
and expander rules must therefore be anchored on `#tree_div .wb-node ...` (or
`#tree_div div.wb-row ...`), **not** on `#tree_div .wunderbaum .wb-node ...`:

```css
/*  CORRECT  — matches the node: */
#tree_div .wb-node i.wb-icon.fa-folder   { color: #f7c64b; }
#tree_div .wb-node i.wb-expander.fa-caret-down { color: #8a8a8a; }

/*  WRONG  — matches nothing, the rule is silently dropped: */
#tree_div .wunderbaum .wb-node i.wb-icon.fa-folder { color: #f7c64b; }
```

The `#tree_div { --wb-*: ... }` custom-property block is unaffected (it targets
`#tree_div` directly), which is why a theme can change the frame/row colors
correctly while its icon-color rules do nothing if they carry the extra
`.wunderbaum` descendant. The shipped `tl_wunderbaum.css` sample only sets
custom properties, so it never hit this. `tl_wunderbaum_windows.css` shows the
correct icon-targeting form.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Default look, theme ignored | Line missing, misspelled filename, or value not `null`/`''`. Check `custom_config.inc.php` and confirm no later assignment in `config.inc.php` clobbers it (the `custom_config.inc.php` include happens near the end of `config.inc.php`; anything after that include wins). |
| 404 on the theme css | Filename resolved against the wrong dir. The adminlte4 theme reads from `gui/themes/adminlte4/css/`; if you add a file for the default theme, keep it where `TL_THEME_CSS_DIR` points. |
| Right look but no icons | Theme file moved out of its theme css folder — the sprite `url()` paths are relative to the file. Keep it there (or rewrite the paths). |
| Old style after change | Browser cache — hard refresh (Ctrl+F5). The `?v=` on the `@import` only busts when you bump `$tree_css_v`. |
| Affects more than the tree | Your file is not scoped to `#tree_div`. All three shipped themes are; keep that selector when writing your own. |
| Want the sample theme instead | `$tlCfg->tree_css = 'tl_wunderbaum.css';` — one of the shipped files, no copy needed. |

## Validation reference

`wunderbaum-tree-validation.md` (this folder), section 7 (feature description)
and section 10 [10] (live `@import` check on all 6 navigator pages), plus the
Phase 3 run (`pw-work/p3-theme.js`, screenshots in `pw-work/`), cover the live
validation: computed-style proof of the overrides, the `@import`-after-library
css ordering, and the non-tree-page regression check.
