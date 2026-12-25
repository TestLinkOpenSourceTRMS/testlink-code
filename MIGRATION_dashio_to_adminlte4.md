# Migration Plan: Dashio (Bootstrap 3) to AdminLTE 4

**Status:** Phases 0-4 complete (tag adminlte4-phase-4); Phases 5-7 open
**Date:** 2026-12-07
**Branch:** `2.0.0-December-2026-AdminLTE4`
**Target template:** AdminLTE 4 (stable, pinned to **v4.10.4**)
**Goal:** Replace the Dashio Bootstrap 3 theme with AdminLTE 4 (Bootstrap 5) with minimal side effects, in small, shippable, rollbackable steps.

---

## 1. Scope

### In scope

- Front-end templates under `gui/templates/dashio/` (265 `.tpl` files).
- Frame/chrome templates: `main.tpl`, `navBar.tpl`, `aside.tpl`, `workbench.tpl`, `frmInner.tpl`, `login/login-dashio.tpl`.
- Theme CSS under `gui/themes/dashio/` and the Dashio vendor tree `gui/templates/dashio/dashio-template/` (1,817 files, ~37 MB).
- Smarty variables that point at theme assets (`dashioHome`, `dashioHomeURL`, `fontawesomeHomeURL` in `lib/functions/tlsmarty.inc.php`).
- Third-party front-end libraries pinned to Bootstrap 3 (Bootstrap 3.3.7 / 3.4.1, Chosen, DataTables 1.10.4, dcjqaccordion, nicescroll, gritter).
- `README.md` and `docs/` references at the end.

### Out of scope (explicit non-goals for this migration)

- Database schema, installer, REST API, plugin APIs, Smarty engine (stays Smarty 3).
- Rewriting application logic in `lib/` (PHP). Only `tlsmarty.inc.php` asset wiring is touched, and additively.
- Removing jQuery from the application's own JavaScript in this cycle (see Decision D3).
- Upgrading ExtJS, TinyMCE/CKEditor internals (they get a compatibility shim only).
- AdminLTE 5 (alpha, Bootstrap 6). Not production ready; stay on AdminLTE 4.

---

## 2. Current State (verified facts)

| Item | Current value |
|---|---|
| Template root | `gui/templates/dashio/` hardcoded in `lib/functions/tlsmarty.inc.php` line 99 |
| Template dirs | Named dirs: `main`, `attach`, `execInc`, `feedback`, `include`, `tcaseInc`, `tcaseLbl` (same file, lines 102-110) |
| Theme asset vars | `dashioHome` = `gui/templates/dashio/dashio-template/`, `dashioHomeURL`, `fontawesomeHomeURL` (fontawesome-free-6.2.0-web) |
| Dashio vendor tree | `gui/templates/dashio/dashio-template/`, 1,817 files, 37.1 MB |
| Bootstrap in Dashio tree | **3.3.7** (`lib/bootstrap/`) |
| Bootstrap in `third_party/` | **3.4.1** (used by `include/bootstrap.inc.tpl` in `frmInner.tpl`/`workbench.tpl`) |
| jQuery | 3.4.1 via `TL_JQUERY` (`third_party/jquery/jquery-3.4.1.min.js`) |
| Page model | **Frame/iframe architecture**: `index.php` renders `main.tpl` with `titlebar` iframe (`lib/general/navBar.php` → `navBar.tpl`) and `mainframe` iframe (the page URL). `workbench.tpl`/`frmInner.tpl` add a second nesting level: `treeframe` + `workframe`. Every leaf page is a full HTML document (includes `inc_head.tpl` with `openHead="yes"`) |
| Leaf templates including `inc_head.tpl` | ~130 page templates across `testcases/`, `plan/`, `execute/`, `results/`, `requirements/`, `usermanagement/`, `project/`, `cfields/`, etc. |
| Bootstrap-3 markup in templates | ~45 `.tpl` files reference Bootstrap classes/components directly (buttons, forms, badges, modals, dropdowns, tables) |
| Dashio-specific classes in use | `nav-collapse`, `sidebar-menu#nav-accordion`, `sub-menu`, `header black-bg`, `top-menu`, `combo`, `wrapper`, `site-footer`, `grey-panel`, `white-panel` |
| jQuery plugins that matter | `jquery.dcjqaccordion.2.7.js` (sidebar accordion), `jquery.nicescroll.js`, `jquery.scrollTo.min.js`, `common-scripts.js`, `left-bar-scripts.js`, gritter (notifications), Chosen (`third_party/chosen/`), DataTables 1.10.4 (`third_party/DataTables-1.10.4/` + `include/DataTables.inc.tpl`), ExtJS (`third_party/ext-js/`), zabuto calendar, Chart.js/Morris/Flot/XChart (dashboards) |
| TestLink custom CSS | `gui/themes/dashio/css/testlink.css` (loaded via `str_replace('default','dashio',$css)` in `inc_head.tpl` line 24), `frame.css` (iframe sizing), print CSS via `TL_PRINT_CSS`, optional `custom_css` per config |
| Login | `login.php` line 330 hardcodes `../dashio/login/login-dashio.tpl`; background images from `dashio-template/img/login-background/` (`getLoginBackgroundImg()` in `tlsmarty.inc.php`) |
| Per-page template override | `templateConfiguration()` in `lib/functions/common.php` + `$g_tpl` in `config.inc.php` (line 2109). Must keep working so custom themes can still override single pages |

### Why this is a big change

AdminLTE 4 is a ground-up rewrite: Bootstrap 5, layout classes renamed (`main-*`/Dashio classes to `app-*`), `data-lte-toggle` attributes instead of `data-widget`/Dashio JS hooks, TypeScript-based JS with **no jQuery**, and no bundled third-party plugins (DataTables, Chosen etc. are no longer part of the template). A "swap the CSS file" approach is not possible; the migration must be structural but can be staged.

---

## 3. Target State

- **AdminLTE 4 v4.10.4** (released 2026-11-30), built on **Bootstrap 5.3.9**.
- Vendors pinned and committed locally (no CDN): `third_party/adminlte/4.10.4/dist/` (css, js, scss) + `third_party/bootstrap/5.3.9/dist/` (bootstrap bundle JS + CSS if needed) + Font Awesome 6 (already present) or Bootstrap Icons (optional).
- New Smarty variables (additive): `adminlteHome`, `adminlteHomeURL`, plus a config switch `theme` (see D1).
- Layout chrome (top bar, sidebar, footer, login) rebuilt on AdminLTE 4 markup: `.app-wrapper`, `.app-header`, `.app-sidebar`, `.sidebar-wrapper`, `.sidebar-menu`, `.app-main`, `.app-content`, `.app-footer`, `data-lte-toggle="sidebar"` / `"treeview"`.
- Leaf pages: Bootstrap 5 component classes (cards, tables, forms, badges, modals), rendered inside the same frame architecture.
- **jQuery stays** as a vendored dependency for the application's own scripts and legacy plugins (D3). AdminLTE 4's own JS is vanilla and coexists fine.
- Feature parity for: project/plan switcher in header, sidebar menu with grants-based items, active menu highlighting, tooltips, notifications, printing, custom CSS, testproject coloring.

---

## 4. Key Decisions

| # | Decision | Rationale (minimal side effects) |
|---|---|---|
| D1 | **Parallel template tree + config switch.** Copy `gui/templates/dashio/` to `gui/templates/adminlte4/` (same subfolder names: `attachments`, `cfields`, `codetrackers`, `events`, `execute`, `feedback`, `include`, `issuetrackers`, `keywords`, `labels`, `login`, `plan`, `platforms`, `plugins`, `project`, `requirements`, `results`, `search`, `testcases`, `usermanagement` plus root files). `TLSmarty` picks the root from a new config value `$tlCfg->theme` (`'dashio'` default, `'adminlte4'` new). The Dashio tree is never edited. | One-line config rollback at any point during the whole migration. Zero diff on the running theme until the switch is flipped. `templateConfiguration()` and `$g_tpl` per-page overrides keep working unchanged because they are relative to the chosen root. |
| D2 | **Keep the iframe frame architecture in this cycle.** `main.tpl` becomes the AdminLTE shell (`app-header` + `app-sidebar` + content area), `navBar.tpl`/`aside.tpl` are replaced by the shell parts, and leaf pages render their content without the Dashio sidebar. `workbench.tpl`/`frmInner.tpl` keep the `treeframe`/`workframe` nesting but restyled. | The frame model is how ~all pages get their context (tree + work area). Flattening it (SPA-style, single document) would be a functional rewrite with far higher risk. Restyling inside the same frames limits the blast radius to markup/CSS. A frame-less redesign can be a follow-up project. |
| D3 | **Keep jQuery 3.x as a separate vendored dependency.** Do not rewrite `gui/javascript/*.js` (testlink_library.js, execSetResults.js, validate.js, tcTree.js, etc.) or the jQuery plugins in this cycle. AdminLTE 4 does not require jQuery; it simply will not conflict. | Rewriting 15+ legacy JS files to vanilla JS is a separate, risky project. Keeping jQuery keeps `Chosen`, `DataTables`, `ExtJS`, datepickers, and validation working on day one of the theme switch. A "remove jQuery" phase can follow after stabilization (see Phase 6, marked optional). |
| D4 | **Vendor AdminLTE 4.10.4 locally, pinned, committed.** Download the official release zip once into `third_party/adminlte/4.10.4/`. Record the version + SHA256 in the README. No CDN references. | Offline-capable installs (TestLink is often installed intranet-only), reproducible builds, no supply chain drift. Matches existing practice (`third_party/bootstrap/3.4.1`, `third_party/jquery`). |
| D5 | **Keep Font Awesome 6 for icons.** AdminLTE 4 examples use Bootstrap Icons, but the framework accepts any icon set. FA 6.2 is already vendored and used (`fas fa-*` everywhere in templates). Optionally add Bootstrap Icons only if needed for AdminLTE's own controls (few: `fa-list` etc. exist in FA). | Avoids a second icon migration and keeps the ~200 icon usages in templates unchanged. |
| D6 | **New theme CSS file, do not rewrite `testlink.css` in place.** Create `gui/themes/adminlte4/css/testlink.css` starting from the Dashio one, translated rule by rule (BS3 → BS5 selectors). The Dashio theme CSS stays intact as fallback. | Same rollback story as D1; the CSS translation is a pure function of the markup we control. |
| D7 | **Do not touch `config_db*`, installer, locale strings, or API.** | Unrelated to the theme; avoids accidental side effects. (Note: untracked `config_db.inc.php-02` and `config_db.inc.php-2.0` in the worktree should not be committed.) |

---

## 5. Migration Strategy: Phases

Rules that apply to every phase:

1. Work on `2.0.0-December-2026-AdminLTE4`. One PR per phase (or per sub-phase below).
2. After each phase: **git tag** `adminlte4-phase-N`, run the smoke test matrix (Section 7), take screenshots (Section 7.3).
3. The `theme` config flag must always allow switching back to Dashio while the Dashio tree still exists.
4. Never edit `gui/templates/dashio/` (read-only reference for the rest of the migration).
5. No DB or API changes. Front-end only.

### Phase 0 - Freeze and baseline (no user-visible change)

Tasks:

- 0.1 Create the branch if not already isolated; make sure the worktree is clean (leave the two untracked `config_db*` files untracked).
- 0.2 Document the "as-is" behavior: log in, and screenshot every page in the test matrix (Section 7.1) into `docs/adminlte4-baseline/`. Record console errors per page (known issues list).
- 0.3 Write the smoke test checklist (Section 7) as `docs/adminlte4-smoke-checklist.md`.
- 0.4 Pin versions in writing: AdminLTE 4.10.4, Bootstrap 5.3.9, jQuery 3.4.1 (kept), Font Awesome 6.2.0.

Exit criteria: baseline screenshots + checklist committed. Tag `adminlte4-phase-0`.

### Phase 1 - Add AdminLTE assets (additive only, no user-visible change)

Tasks:

- 1.1 Vendor AdminLTE 4.10.4: `third_party/adminlte/4.10.4/dist/` (css, js, images, scss) + `third_party/bootstrap/5.3.9/dist/js/bootstrap.bundle.min.js` (and CSS if we keep it separate from adminlte.css). Add a `VENDOR.txt` with version, source URL, and SHA256.
- 1.2 `lib/functions/tlsmarty.inc.php` (additive):
  - Read `$theme = isset($tlCfg->theme) ? $tlCfg->theme : 'dashio';`
  - Keep existing `dashioHome*` assignments exactly as they are (Dashio must keep working).
  - Add `adminlteHome` / `adminlteHomeURL` assignments pointing at the new `third_party/adminlte/4.10.4/dist/` paths.
  - Build `template_dir` from the selected theme folder (`gui/templates/{$theme}/`).
- 1.3 `config.inc.php`: add documented option `// $tlCfg->theme = 'dashio'; // or 'adminlte4'`.
- 1.4 Verify: with `theme='dashio'` (default) the site renders pixel-identical (same screenshots, no new console errors).

Exit criteria: `php -l` clean, Dashio rendering unchanged (diff screenshots), tag `adminlte4-phase-1`.

### Phase 2 - Create the parallel template tree (no user-visible change)

Tasks:

- 2.1 Copy `gui/templates/dashio/` → `gui/templates/adminlte4/` (all 265 `.tpl` files, same subfolder structure so named template dirs and per-page overrides resolve identically). Do NOT copy the `dashio-template/` vendor tree (that moves to `third_party/adminlte`).
- 2.2 Verify with `theme='adminlte4'`: the site still renders identically to Dashio (it is the same markup, and `dashioHome*` vars still point at the old vendor tree). This proves the tree copy is complete and consistent (no missing includes).
- 2.3 Add a static analysis aid: a short script or grep list that reports every remaining Dashio-only asset reference (`dashioHome`, `dashio-template`, `dcjqaccordion`, `nicescroll`, `bootstrap.min.css` v3 paths) inside `gui/templates/adminlte4/`. This list is the work queue for Phases 3-4.

Exit criteria: both themes render; inventory list committed. Tag `adminlte4-phase-2`.

### Phase 3 - New chrome: shell, sidebar, top bar, login (the visible change, behind the flag)  [DONE - tag adminlte4-phase-3]

This is the first user-visible step. It touches only the 7 chrome templates + the theme CSS entry points. Leaf pages are untouched at this point (they will look Dashio-styled inside the new shell, which is expected mid-migration).

Tasks:

- 3.1 **`adminlte4/main.tpl`** (frame shell rendered by `index.php`): AdminLTE 4 layout skeleton:

  ```html
  <body class="layout-fixed sidebar-mini">
  <div class="app-wrapper">
    <nav class="app-header navbar navbar-expand navbar-white navbar-light">... top bar (see 3.2) ...</nav>
    <aside class="app-sidebar bg-body-secondary shadow" data-bs-theme="dark">
      <div class="sidebar-brand">... logo ...</div>
      <div class="sidebar-wrapper">
        <ul class="nav nav-pills nav-sidebar flex-column" data-lte-toggle="treeview">... (see 3.3) ...</ul>
      </div>
    </aside>
    <main class="app-main">
      <div class="app-content">
        <iframe src="{$gui->mainframe}" class="content-frame" ...></iframe>
      </div>
    </main>
    <footer class="app-footer">... TestLink copyright, version ...</footer>
  </div>
  <script src="{$basehref}third_party/jquery/jquery-3.4.1.min.js"></script>
  <script src="{$adminlteHomeURL}/js/bootstrap.bundle.min.js"></script>
  <script src="{$adminlteHomeURL}/js/adminlte.min.js"></script>
  <script src="{$basehref}gui/javascript/adminlte4-frame.js"></script>
  </body>
  ```

  `frame.css` is replaced by an AdminLTE-oriented `frame.css` in `gui/themes/adminlte4/css/` (iframe fills `.app-content`, no double scrollbars).
- 3.2 **Top bar content** (from `navBar.tpl`): hamburger (`<a data-lte-widget="pushmenu">`), TestLink brand, **project switcher** and **test plan switcher** forms (keep the exact `action=projectChange`/`planChange` POST logic, restyle with `form-select form-select-sm`), user name, logout. The old `navBar.php` entry point keeps working but its template becomes a stub (the shell owns the header now), or `index.php` is adjusted to not open the `titlebar` iframe. **Decision point (pick one, default A):**
  - A. Keep the `titlebar` iframe but have `navBar.tpl` render an empty document; all chrome lives in `main.tpl`. Fewer PHP changes, one slightly dead file.
  - B. Drop the `titlebar` iframe in `main.tpl` and move `navBar.php`'s grant/menu setup into `index.php`. Cleaner, touches 3 PHP files (`index.php`, `linkto.php`, `ltx.php` set `titleframe`).
- 3.3 **Sidebar** (from `aside.tpl`): same Smarty menu logic (showMenu/grants/activeMenu), restyled with AdminLTE 4 `nav-sidebar` markup: `nav-item`, `nav-link`, `nav-icon`, `nav-treeview` for sub-menus, `data-lte-toggle="treeview"` for expand/collapse. Replace `dcjqaccordion` with AdminLTE's built-in treeview (this retires `jquery.dcjqaccordion.2.7.js`, `left-bar-scripts.js`, `common-scripts.js` for the chrome).
- 3.4 **Login** (`adminlte4/login/login-adminlte4.tpl`, AdminLTE auth page pattern `auth-page`): same form fields/POST target, background image via existing `getLoginBackgroundImg()` (move the `img/login-background` folder into the new theme assets), `login.php` chooses the template based on `$tlCfg->theme`.
- 3.5 **`workbench.tpl` / `frmInner.tpl`** (adminlte4 copies): keep the `treeframe`/`workframe` iframes, restyle the tree pane as an AdminLTE card/aside, load AdminLTE CSS instead of Bootstrap 3.3.7; `bootstrap.inc.tpl` becomes theme-aware (BS3 for dashio tree, BS5 bundle for adminlte4 tree).
- 3.6 **Theme CSS** `gui/themes/adminlte4/css/testlink.css`: start from the Dashio file; translate selectors (`.combo`, `.header.black-bg`, `.sidebar-menu .sub`, `.grey-panel`, table/label/status styles) to AdminLTE/BS5 equivalents. Keep print rules (`TL_PRINT_CSS` stays imported; verify no blank trailing page).
- 3.7 Icons: keep `fas fa-*`; map the few that changed in FA6 (`fa-dashboard` → `fa-gauge`, etc.) in a small compatibility list.
- 3.8 New small `gui/javascript/adminlte4-frame.js`: sidebar toggle persistence, project/plan switcher behavior, notification bootstrap (see Phase 4 for gritter replacement).

Exit criteria: with `theme='adminlte4'`: login, shell, sidebar (all menu branches, active states), project/plan switching, logout all work; with `theme='dashio'`: unchanged. Full smoke matrix run, screenshots committed. Tag `adminlte4-phase-3`.

### Phase 4 - Leaf pages, by functional area (mechanical, repetitive)  [DONE - tag adminlte4-phase-4]

Migrate `gui/templates/adminlte4/` page by page. Each area is its own PR + tag. Order is by user frequency (do the painful core first to shake out patterns early):

1. **Project + Dashboard** (`project/`, `mainPage.tpl`)
2. **Test cases** (`testcases/` + `testcases/include/` + `labels/`)
3. **Plans** (`plan/`)
4. **Execution** (`execute/` incl. `execSetResults` and the result-setting JS interplay)
5. **Results/Reports** (`results/`, charts)
6. **Requirements** (`requirements/`)
7. **User management** (`usermanagement/`)
8. **System** (`cfields/`, `keywords/`, `platforms/`, `issuetrackers/`, `codetrackers/`, `events/`, `plugins/`)
9. **Search + attachments + feedback** (`search/`, `attachments/`, `feedback/`, `searchForm.tpl`)

Per page template, the standard recipe:

- Replace `inc_head.tpl` (adminlte4 copy) asset block: Bootstrap 5 CSS via AdminLTE dist, FA 6, theme `testlink.css`. (The adminlte4 `inc_head.tpl` is rewritten once in step 4.0, then pages inherit it.)
- **4.0 (once):** rewrite `adminlte4/include/inc_head.tpl` (BS5 assets, same variable contract, same `openHead` mechanism, same print CSS import), `adminlte4/include/supportJS.inc.tpl` (Bootstrap 5 bundle, drop dcjqaccordion/nicescroll/scrollTo, keep jQuery + Chosen + app JS for now), and `adminlte4/include/bootstrap.inc.tpl` (BS5 paths).
- Convert markup per the mapping tables (Section 8): buttons, forms (`form-control`, `form-select`, `form-check`), badges (`bg-primary rounded-pill`), tables (`table table-hover`, `table-responsive`), modals (`data-bs-toggle="modal"`), dropdowns (`data-bs-toggle="dropdown"`), alerts/callouts (AdminLTE `.callout` / `.alert`).
- Replace Dashio-only panels (`.grey-panel`, `.white-panel`, `.border-head`) with AdminLTE `.card` + `.card-header`/`.card-body`.
- Keep every `{$gui->...}` variable, `{include file=...}`, `{config_load}`, `{lang_get}` call exactly as-is. Do not change behavior, only presentation.
- Check the page's inline `<script>` for jQuery usage; it keeps working (jQuery is still loaded). Only change things that break under BS5 (e.g. `$('.x').dropdown()` is now `new bootstrap.Dropdown(...)`).
- Run the area's smoke checklist; screenshot; fix regressions in the same PR.

Known plugin touchpoints inside this phase:

- **DataTables**: `include/DataTables.inc.tpl` + `DataTablesColumnFiltering.inc.tpl` load DataTables 1.10.4 (BS3 build). Vendor **DataTables 1.13.x with the BS5 styling package** in `third_party/datatables/1.13.x/` and point the adminlte4 copies at it. Init options stay compatible.
- **Chosen**: keep for Phase 4 (jQuery plugin, mostly style-neutral); restyle with a small BS5-compat CSS in `testlink.css`. (Replacement by Tom Select is Phase 6, optional.)
- **Gritter** (notification popups, used by `inc_feedback.tpl`/`inc_update.tpl`): replace with Bootstrap 5 toasts in the adminlte4 copies of `inc_feedback.tpl` / `inc_update.tpl` (jQuery-free).
- **ExtJS, TinyMCE, CKEditor, zabuto calendar, chart libs**: leave loaded as-is; only adjust CSS where the container changed (cards).

### Phase 4.1 - Regression fix: leaf-page data tables rendered below the fold

Observed (all leaf pages, e.g. `projectView`): the DataTables length control rendered at the top but the table header, rows and pagination were pinned to the bottom of the viewport with an empty ~880px in-flow band between them; `html`/`body` height pinned to the viewport so the page could not scroll.

Root cause (verified with Playwright computed-style dumps + per-rule bisection): a **compound** effect, not a single rule. The Phase-3 chrome CSS makes `.app-sidebar` a `float: left; height: 100vh` element, and the DataTables **BS3** vendor CSS sets `clear: both` on `table.dataTable`. A `clear` against a 100vh float pushes the table to `top = viewport height - ~82px` (1:1 with viewport size). Bisection showed disabling the whole `testlink.css` `@import` moved the table from 918px to 41px while disabling its individual rules did nothing, which is consistent with the effect being the interaction of the float (theme chrome) with the `clear` (vendor CSS) plus the viewport-pinned `html/body`.

Fix (in the theme, not core markup):

- `gui/themes/adminlte4/css/testlink.css`: `#main-content table.dataTable { clear: none; }` — the content is already offset by `margin-left: 260px`, so the table can never overlap the sidebar and the `clear` serves no purpose. (Rebuild: `node tools/build-adminlte4-css.js`; idempotent.)
- `adminlte4/include/inc_head.tpl`: load AdminLTE 4 dist (`adminlte.min.css`, bundles BS 5) + FA6 **before** the theme `testlink.css` so app/chrome overrides win; drop the Dashio asset block.
- `lib/functions/tlsmarty.inc.php`: `$css` is theme-aware — adminlte4 points at `gui/themes/adminlte4/css/testlink.css` (no more `str_replace` of the dashio path).
- `adminlte4/include/DataTables.inc.tpl`: point at the **vendored DataTables 1.13.11 (BS5 styling package)** in `third_party/datatables/1.13.11/` (`tools/dt-vendor.ps1`, pinned in `docs/adminlte4-pinned-versions.md`) instead of the CDN **BS3** build. This removes the BS3 `clear: both`/`dt-bootstrap` wrapper at the source and makes the adminlte4 tree offline-safe; the dashio/default trees keep the CDN build untouched.
- `config.inc.php`: `theme = 'adminlte4'` for Phase 4 verification (default switch is Phase 5).
- `gui/themes/adminlte4/images/`: committed copy of the default theme's images so the app CSS `../images/` refs resolve inside the theme dir.

Verification: `tools/phase4-verify.js` (Playwright, logged-in session) — projectView / keywordsView / cfieldsView / platformsView each render their data table inside the viewport with a small length-control-to-table gap at 1000×1000 and 1600×900 (8/8 PASS). Note: the three list pages need seed data in their tables (`keywords`, `platforms`, `custom_fields` + `cfield_node_types` linkage for cfieldsView) to render a table at all; seed via `pw-work/phase4-seed.php`, clean with `pw-work/phase4-unseed.php`.

### Phase 4.2 - Fix: `p.type is not a function` console error on every leaf page

Observed: every leaf page (projectView, etc.) threw `TypeError: p.type is not a function` from the vendored `third_party/datatables/1.13.11/datatables.min.js` (line 203) at load time. This violated the "no new console errors vs baseline" exit criterion.

Root cause (verified, not a guess): the Phase-4 vendor URL paired the DataTables **1.13.11** core with **Select 2.1.0** (`sl-2.1.0`). The Select **2.x** series is a **DataTables-2-only** extension: its standalone source contains `if(!p.versionCheck("2")) throw "Warning: Select requires DataTables 2 or newer"`, and the bundled build calls the DT2-core API `p.type("select-checkbox", ...)` **at load time** (before its own guard runs). `p.type` does not exist on the 1.13 core, so the registration throws. Proven to be the upstream CDN composition, not a local artifact: loading the exact official CDN URL in a clean 2-script page reproduces the identical error, while the default theme's CDN build uses `sl-1.4.0` (the DT1-compatible series) and is clean.

Impact: none functionally — TestLink **does not use** the DataTables Select API (every `select:`/`.select()` call in `gui/` is ExtJS, CKEditor, DOM, or a picker, verified by grep), and the tables init and render correctly despite the error. But it is a hard Phase 4 exit criterion.

Fix: re-vendored the adminlte4 bundle **without Select** (`tools/dt-vendor.ps1` URL drops `sl-2.1.0`; all other components unchanged). Hashes recorded in `docs/adminlte4-pinned-versions.md` / `tools/dt-vendor.txt`. `tools/phase4-verify.js` now also asserts **zero** console/page JS errors per page, so this regression cannot pass unnoticed.

Verification: `tools/phase4-verify.js` — 8/8 PASS (table in viewport, small gap, `clear:none`, **no console/page errors** at 1000×1000 and 1600×900).

Note for Phase 7: the Dashio BS3 asset stack (two BS3 `bootstrap.min.js`, BS3 CSS via `bootstrap.inc.tpl`/`supportJS.inc.tpl`) is still included on adminlte4 leaf pages; it coexists with the BS5 chrome without layout breakage but is redundant weight. Consolidating it is deferred to the Dashio-removal phase to keep this fix surgical.

Exit criteria: all areas migrated, full smoke matrix green for both themes, no new console errors vs baseline, tag `adminlte4-phase-4`.

Verification (final gate, see `docs/adminlte4-phase4-verify-report.md`): with `theme='adminlte4'` the 15-page project-scoped matrix shows **no regression** vs the Phase 0 Dashio baseline (login, status, no new PHP errors, no new console/uncaught JS, frames intact, no new asset 404s) and `tools/phase4-verify.js` confirms the four leaf pages (projectView / keywordsView / cfieldsView / platformsView) render their data tables **inside the viewport** with a small length-control-to-table gap and **zero JS errors** at 1000x1000 and 1600x900 (8/8 PASS). With `theme='dashio'` at the clean empty-project state the full 15-page matrix is **byte-identical** to the Phase 0 baseline (15/15; metrics + screenshot SHA256, with the two known non-deterministic pages eventviewer/home allowed to drift on screenshots only). One flagged item, `cfieldsAssign` `aDataSort` uncaught error, was proven to be a pre-existing upstream DataTables quirk triggered by seed data and is identical under the Dashio theme (see report), so it is not a Phase 4 theme regression.

### Phase 5 - Default the theme, polish  [DONE - tag adminlte4-phase-5]

- 5.1 Set `theme = 'adminlte4'` as the **default** in `config.inc.php` (Dashio remains available via config for one release).
- 5.2 Visual polish pass: spacing in `.app-content`, header height vs `navbar_height` config, scrollbars (drop nicescroll; native or OverlayScrollbars), sticky header behavior inside iframes, mobile/responsive review (AdminLTE `sidebar-mini` / `sidebar-collapse` on small screens), high-contrast/dark mode review (optional `data-bs-theme="dark"` support, off by default).
- 5.3 Print check: every printable page (test case, plan, results, requirements spec) prints without chrome, no blank trailing pages (AdminLTE 4.9+ print behavior; use `data-lte-print` if needed).
- 5.4 Announce in README/CHANGELOG; document `theme` option in the admin config docs.

Exit criteria: default theme is adminlte4; print + responsive checks pass. Tag `adminlte4-phase-5`.

**Phase 5 execution record (2026-12-25; 5.1 set at the tag, 5.2/5.3
completed in this follow-up):**
- 5.1 executed (at the tag): `config.inc.php` default `theme = 'adminlte4'`.
- 5.2 executed: header height wired to the `navbar_height` config
  (`$tlCfg->navbar_height = 70`): `lib/general/navBar.php` exposes it as
  `$gui->navbar_height`, `main.tpl` sizes `.shell-header` from config via a
  `<style>` block in the head (not an inline attribute, to keep the template
  clean of inline styles), `navBar.tpl` fixes the titlebar
  `.app-header.navbar` to the same height (drops BS padding + AdminLTE border
  so the bar never scrolls), and `frame.css` `.shell-header` fallback matches
  the 70px default. Responsive
  review: the bar is single-line/expanded (no breakpoint); at phone widths
  the two switchers + logout overflow, so a `@media (max-width:767.98px)`
  rule drops the decorative switcher labels and tightens the selects to
  110px min-width (the brand is already `d-none d-md-block`); the 70px
  no-scroll invariant is kept. Dark-mode: `data-bs-theme="dark"` left off
  by default, reviewed only.
- 5.3 executed (browser-verified, `pw-work/p5-printcheck.js`): all four
  printable endpoints render HTTP 200 with content and zero PHP errors,
  each loading its print stylesheet `tl_documents.css` (these are
  standalone print documents, not the AdminLTE shell, so they have no
  chrome by construction): test case (`tcPrint.php`), requirement
  (`reqPrint.php`), test report (`printDocument.php` type=testreport),
  requirement spec (`printDocument.php` type=reqspec). No print files were
  touched by the chrome rework; the check confirms they survived Phases 4/7
  intact.

Verification: `pw-work/p5-printcheck.js` 4/4 endpoints clean (200, no
fatal/parse/deprecated, content + `tl_documents.css` present). Smoke
(`pw-work/p5-smoke-main.png`): main shell header renders at exactly 70px
(computed height from the config-driven `<style>` block), single line, no
clipping or scroll, zero console errors. Note: `reqPrint.php` requires the full canonical param set
(`req_id` + `req_version_id` + `req_revision`, as the GUI `openPrintPreview`
sends); hitting it without `req_revision` is a pre-existing upstream
param-default quirk (an `intval(0)=0` revision is non-null, so it takes the
revision branch and returns nothing -> `IN ()` SQL error) - unrelated to the
AdminLTE rework and out of scope here.

### Phase 6 - De-risking cleanup (after at least one release cycle on the new theme)

- 6.1 (optional) Replace Chosen with Tom Select (vanilla, no jQuery) per page.
- 6.2 (optional) Replace DataTables with Tabulator (vanilla) or keep DataTables (stable, low priority).
- 6.3 (optional, large) Port `gui/javascript/*.js` from jQuery to vanilla ES, then drop the jQuery vendor lib. Estimate this separately before committing.
- 6.4 (large, separate project) Evaluate collapsing the iframe architecture now that the shell is AdminLTE 4.

### Phase 7 - Remove Dashio (only after 6.x and a release with zero theme complaints)  [DONE]

- 7.1 Delete `gui/templates/dashio/` (including the 37 MB vendor tree), `gui/themes/dashio/`, `third_party/bootstrap/3.4.1`, `third_party/DataTables-1.10.4`, the old Font Awesome 4.7/5.8.1 leftovers, `gui/themes/dashio/login.html`.
- 7.2 Simplify `tlsmarty.inc.php`: drop the theme switch and `dashioHome*` variables (or keep a generic `themeHome`).
- 7.3 Update `README.md` (currently credits Dashio), `docs/` manual screenshots, remove baseline screenshots or archive them.
- 7.4 Tag `adminlte4-complete` and release.

**Phase 7 execution record (2026-12-25; 2313 files,
−339,308 lines):**
- 7.1 executed: `gui/templates/dashio/` and `gui/themes/dashio/` deleted,
  including the 4,145-line dashio `results/dashboard.js` and legacy
  `dashio.css`. `third_party/bootstrap/3.4.1` and
  `third_party/DataTables-1.10.4` were NOT deleted yet (adminlte4
  templates still referenced them via `bootstrap.inc.tpl`) - retired
  in the 2026-12-25 follow-up below. Font Awesome 4.7/5.8.1 leftovers
  were already gone (FA 6.2.0 only).
- 7.2 executed: `tlsmarty.inc.php` theme branch reduced to adminlte4,
  `config.inc.php` theme docs updated, dead `get_dashio_data` route
  removed, orphaned `exttable.class.php` include dropped from
  `lib/plugins/pluginView.php`.
- Ext grid stack removed in the same commit: `lib/functions/exttable
.class.php` (tlExtTable), `inc_ext_table.tpl`, and its two live call
  sites, both broken Ext-only pages, deleted: results/tcCreatedPerUser
  and results/tcNotRunAnyPlatform (lib/results PHP + adminlte4 tpl,
  665 lines); dead adminlte4 shells (login-dashio.tpl, content.tpl)
  deleted. The distinct working pages tcCreatedPerUserGUI and
  tcCreatedPerUserOnTestProject are unaffected (native DataTables).
- 7.3 partial: README.md updated; manual screenshots not regenerated
  (adminlte4 screenshots already captured in docs/adminlte4-baseline/).
- 7.4 executed (2026-12-25): tag `adminlte4-complete` @ 4a83a0db7.

Verification: zero live dashio/Ext-class code references (grep gate),
`php -l` clean, ui-lint guardrail passed with 6 rules improved.
Browser smoke (pw-work/p7-retirement-smoke.js, 12/12): login, shell,
leaf page, results page render with zero 404 asset requests; deleted
Ext routes 404; no dashio console errors.
The smoke test caught one live break: `fontawesomeHomeURL` and
`getLoginBackgroundImg` (tlsmarty.inc.php) still pointed at the deleted
`gui/templates/dashio/` tree. Fixed in the follow-up commit: FA6 now
served from `third_party/fontawesome-free-6.2.0-web`, login background
from `gui/themes/adminlte4/images/login-background`, `dashioHome`
re-pointed to the adminlte4 theme asset home (legacy alias), and the
theme fallback in tlsmarty reduced to adminlte4.

**Phase 7 follow-up execution record (2026-12-25; 2 commits):**
- 4fd427983 `feat(dialogs)`: `bootstrap.inc.tpl` drops the BS3.4.1 css/js
  include and loads
  `third_party/bootstrap/5.3.9/dist/js/bootstrap.bundle.min.js` +
  new `gui/javascript/bs5-jquery-modal-shim.js` (wraps the native BS5
  Modal on `$.fn.modal`, exposes `$.fn.tooltip`, so legacy pages firing
  `bootbox.alert` / `$(...).modal("show")` keep working without the BS3
  bundle); `supportJS.inc.tpl` and `reqViewVersions.tpl` comments
  refreshed.
- 513c43cf3 `chore(third_party)`: `third_party/bootstrap/3.4.1/` and
  `third_party/DataTables-1.10.4/` deleted (grep gate: zero live refs in
  `gui/`; adminlte4 loads DataTables 1.13.11 via `DataTables.inc.tpl`);
  `third_party/bootbox/bootbox.all.min.js` bumped 6.0.0 -> 6.0.4.
- Smoke (pw-work/p8b-bs3-retire-smoke.js, ALL PASS): login -> index
  shell, 9 post-login pages render with HTTP 200, zero 4xx/5xx, zero
  console errors, zero requests to BS3.4.1/DT1.10.4 assets; projectEdit
  bootbox confirm dialog renders and closes on the BS5 shim. (Shell is a
  frame container, so its body-size threshold is 1KB instead of 2KB.)
- Login regression found and fixed (fc27e4e72): f71954886 had dropped the
- <div class="card-body"> opening tag of login-adminlte4.tpl (raw URL fragment
- printed above the form, card styling lost) and login.php guarded the bg file
- against a non-existent $smarty->themeHome property, so the background was
- blanked even for valid algorithms. Tag restored, guard now uses the dashioHome
- legacy alias; verified with algorithm=random (image renders) and with the
- configured Unsplash URL (card falls back to its light background, as
- designed for non-file algorithms).

---

## 6. Effort and Schedule (indicative)

| Phase | Est. effort | User-visible |
|---|---|---|
| 0 | 0.5 day | no |
| 1 | 0.5 day | no |
| 2 | 0.5 day | no |
| 3 | 3-5 days | yes (shell + login) |
| 4 | 8-15 days (9 areas × 1-2 days) | yes (progressive, per-area) |
| 5 | 2-3 days | yes (default switch) |
| 6 | separate estimates | no |
| 7 | 0.5 day + release | no |

Total to fully defaulted AdminLTE 4: roughly **3-4 weeks** part-time of focused work, with the system usable and Dashio-rollback available at every step.

---

## 7. Test Plan

### 7.1 Smoke matrix (run after every phase, with both theme values)

| Area | Pages / flows |
|---|---|
| Auth | login (success/failure), logout, lost password, first login, SSO/OAuth entry points |
| Shell | sidebar expand/collapse, all menu branches with a full-permission user and a restricted user, active menu highlight, project switch, plan switch, reload, resize |
| Projects | project list, create/edit/delete, assign roles, cf assignment, keywords, platforms |
| Test cases | tree browse, search (quick/advanced), view, edit (steps), new, versions/compare, import/export, bulk ops, assign to plan |
| Plans | plan list/create/edit, add/remove TCs, builds, milestones, urgency, TC navigator, export |
| Execution | test case execution (all result types), notes, bugs (add/note), bulk results, remote execution entry, execution history/dashboard |
| Results | all result pages, charts, metrics dashboard, result import |
| Requirements | spec mgmt, req view/edit, monitor, req-TC assignment, search |
| System | user mgmt, roles, cfields, keywords, issue/code trackers, event viewer, plugins page |
| Cross-cutting | printing (TC, plan, req spec, results), custom CSS, testproject background coloring, locales (en_US + at least one non-English), CSRF filter still injects tokens, 404/feedback pages |

### 7.2 Console / network checks

- No new JS errors vs the Phase 0 baseline (record and compare per page).
- No 404s for theme assets (the grep inventory from 2.3 must reach zero before Phase 5).
- Asset cache-busting: use the AdminLTE version in URLs (e.g. `adminlte/4.10.4/...`) so old Dashio assets are never mixed in.

### 7.3 Visual regression

- Screenshot suite (manual is fine for the first pass; automate with Playwright in a later phase): login, shell with each top-level menu active, one representative page per area, print previews of 4 key documents.
- Compare Dashio vs AdminLTE 4 side by side only for layout sanity (pixel identity is not the goal).

---

## 8. Markup Mapping Cheat Sheets

### 8.1 Bootstrap 3 → 5 (used in Phase 4)

| Dashio/BS3 | AdminLTE 4/BS5 |
|---|---|
| `data-toggle="dropdown"` / `data-toggle="modal"` | `data-bs-toggle="dropdown"` / `data-bs-toggle="modal"` |
| `data-target="#x"` | `data-bs-target="#x"` |
| `.form-group` | `.mb-3` (or `.form-label` + control) |
| `.form-inline` | `.row` + `.col-*` / flex utilities |
| `.input-group-addon` / `.input-group-btn` | `.input-group-text` / button directly in `.input-group` |
| `.custom-select` | `.form-select` |
| `.checkbox` / `.radio` wrappers | `.form-check` + `.form-check-input` |
| `.badge-info` etc. | `.bg-info .rounded-pill` |
| `.label.label-theme` | `.badge .bg-primary` (AdminLTE: keep text style in `testlink.css`) |
| `.sr-only` | `.visually-hidden` |
| `.ml-*` / `.mr-*` / `.pl-*` / `.pr-*` | `.ms-*` / `.me-*` / `.ps-*` / `.pe-*` |
| `.float-left` / `.pull-right` | `.float-start` / `.float-end` (BS5 also has `.pull-*`? No: use `float-end`) |
| `.text-left` / `.text-right` | `.text-start` / `.text-end` |
| `.font-weight-bold` / `.font-weight-light` | `.fw-bold` / `.fw-light` |
| `.no-gutters` | `.g-0` |
| `.collapse` + BS3 JS | `.collapse` + `data-bs-toggle` (BS5 JS) |
| `$.fn.modal('show')` | `bootstrap.Modal.getOrCreateInstance(el).show()` |
| `$.fn.dropdown()` | `bootstrap.Dropdown` (native via `data-bs-toggle`) |
| `.table.table-bordered` | same classes (compatible) |
| `.panel .panel-body` (if any) | `.card .card-body` |

### 8.2 Dashio chrome classes → AdminLTE 4

| Dashio | AdminLTE 4 |
|---|---|
| `section#container` (main.tpl) | `.app-wrapper` |
| `header.header.black-bg` + `.top-menu` | `.app-header.navbar` + `.navbar-nav` |
| `.sidebar-toggle-box` + bars icon | `<a class="nav-link" data-lte-toggle="sidebar">` |
| `aside > #sidebar.nav-collapse > ul#nav-accordion.sidebar-menu` | `.app-sidebar > .sidebar-wrapper > ul.nav-sidebar[data-lte-toggle="treeview"]` |
| `.sub-menu` / `ul.sub` | `.nav-treeview` |
| `li.mt a.active` (active menu) | `nav-item nav-link active` (+ `nav-treeview` state) |
| `section#main-content > section.wrapper` | `.app-main > .app-content` |
| `footer.site-footer` | `.app-footer` |
| `.grey-panel / .white-panel / .pn` | `.card` (+ `card-header`, `card-body`) |
| `.border-head` | `.card-header` |
| gritter `.gritter-item-wrapper` | BS5 `.toast` in a fixed `.toast-container` |
| `body.body-noscroll` | removed; AdminLTE layout handles scroll (`layout-fixed`) |
| `jquery.dcjqaccordion` behavior | `data-lte-toggle="treeview"` (built-in, persisted via `data-enable-persistence="true"`) |
| `jquery.nicescroll` | native scrollbars (or OverlayScrollbars, optional) |

### 8.3 JS plugin mapping

| Current | Action in this migration | Later (Phase 6) |
|---|---|---|
| dcjqaccordion 2.7 | **remove** (AdminLTE treeview) | - |
| nicescroll | **remove** | optional OverlayScrollbars |
| jquery.scrollTo | **remove** (vanilla `scrollIntoView` if still needed) | - |
| gritter | **replace** with BS5 toasts | - |
| Chosen | keep (restyled) | Tom Select |
| DataTables 1.10.4 (BS3) | **upgrade** to 1.13.x + BS5 styles, same init API | optional Tabulator |
| jQuery 3.4.1 | **keep** (app JS + plugins depend on it) | vanilla port, then remove |
| ExtJS 3 | keep, isolate in its pages | separate project |
| TinyMCE / CKEditor | keep | separate project |
| Chart.js / Morris / Flot / XChart / zabuto | keep; re-check container CSS (cards) | evaluate vanilla Chart.js 4 only |

---

## 9. Risk Register

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| R1 | iframe + AdminLTE layout quirks (header height, sticky, scroll sync) | High | Medium | Phase 3 is dedicated to the shell; `frame.css` rewritten; early user trials with the flag on |
| R2 | ~130 leaf pages miss a BS3→BS5 class (invisible buttons, unstyled selects) | High | Low/Med | Area-by-area PRs (Phase 4) with per-area smoke checks; the 2.3 grep inventory tracks remaining Dashio/BS3 references |
| R3 | jQuery plugins break under BS5 (DataTables styling, Chosen) | Medium | Medium | D3 keeps jQuery; DataTables upgraded with BS5 package in Phase 4; Chosen restyled |
| R4 | Printing regressions (page cuts, blank trailing pages, chrome printed) | Medium | Medium | Print checks in every Phase 4 PR + Phase 5; AdminLTE 4.9+ print model with `data-lte-print` control |
| R5 | Custom deployments override templates via `$g_tpl` / `custom/` dir and expect Dashio markup | Medium | Medium | Keep the override mechanism identical (D1); document that overrides now target the active theme tree; coordinate with known custom-theme users before Phase 5 |
| R6 | AdminLTE 4 dist changes between releases | Low | Low | Pin 4.10.4 in `third_party/`, versioned URLs, SHA256 recorded (D4) |
| R7 | Scope creep: jQuery removal / frame collapse requested mid-migration | Medium | High | Explicitly out of scope (Section 1); Phase 6/7 are separate decisions |
| R8 | Locale/charset issues in new assets (fonts) | Low | Low | Test en_US + one other locale in Phase 3; use vendored fonts only |
| R9 | Login background image paths break after moving vendor tree | Low | Low | `getLoginBackgroundImg()` pointed at the new asset dir in Phase 3; verified in smoke matrix |

---

## 10. Rollback Procedure

- **Any phase ≤ 5:** set `$tlCfg->theme = 'dashio'` in `config.inc.php` (one line) and clear the Smarty compile dir (`gui/templates_c/` / `TL_TEMP_PATH`). Re-render and compare against the Phase 0 baseline.
- **Per-PR:** every PR is independently `git revert`-able; tags `adminlte4-phase-N` give hard rollback points.
- **After Phase 7:** no in-app rollback (Dashio removed). Mitigation: Phase 7 only happens after a full release cycle on AdminLTE 4 with no open theme issues; the git history keeps everything recoverable.

---

## 11. Open Questions (answer before Phase 3)

1. Chrome decision point 3.2: option A (keep `titlebar` iframe as stub) vs B (drop it, move setup into `index.php`/`linkto.php`/`ltx.php`)? Default: **A** for less PHP churn; revisit in Phase 6.
2. Is the `workbench.tpl`/`frmInner.tpl` dual-iframe nesting used by all flows or only some? (Verify which entry points render `workbench` vs `frmInner` vs direct page; adjust Phase 3 task list accordingly.)
3. Which browsers must be supported? (AdminLTE 4 + BS5 target modern evergreen; if IE11 is still a requirement, the whole plan changes. Assumed: no IE.)
4. Dark mode: nice-to-have or out of scope? (Assumed: out of scope, infrastructure-ready via `data-bs-theme`.)
5. Do any external plugins (in `plugins/`) ship their own Dashio-styled templates? (Inventory in Phase 2; plugin templates follow the same per-area recipe.)

---

## Appendix A - Files touched per phase (main ones)

| File | Phase | Change |
|---|---|---|
| `lib/functions/tlsmarty.inc.php` | 1, 7 | theme switch + `adminlteHome*` vars (1); simplification (7) |
| `config.inc.php` | 1, 5 | `theme` option (1); default flip (5) |
| `third_party/adminlte/4.10.4/**`, `third_party/bootstrap/5.3.9/**`, `third_party/datatables/1.13.x/**` | 1, 4 | new vendors |
| `gui/templates/adminlte4/**` (265 files) | 2-4 | parallel tree, chrome (3), leaf pages (4) |
| `gui/themes/adminlte4/css/testlink.css`, `frame.css` | 3, 4 | new theme CSS |
| `gui/javascript/adminlte4-frame.js` | 3 | new, small |
| `login.php` | 3 | template choice by theme |
| `index.php`, `linkto.php`, `ltx.php` | 3 (only if 3.2-B) | frame wiring |
| `gui/templates/dashio/**`, `gui/themes/dashio/**`, `third_party/bootstrap/3.4.1`, `third_party/DataTables-1.10.4` | 7 | deleted |
| `README.md`, `docs/**` | 5, 7 | docs |

## Appendix B - References

- AdminLTE 4 releases (v4.10.4 latest stable; v5.0.0-alpha.1 is Bootstrap 6, not for production): https://github.com/ColorlibHQ/AdminLTE/releases
- AdminLTE 3→4 migration guide (class map, `data-lte-*` attributes, plugin removals): https://adminlte.io/blog/adminlte-upgrading-from-v3-to-v4/
- Bootstrap 5 migration guide: https://getbootstrap.com/docs/5.3/migration/
- Current theme credit (to be replaced in Phase 7): https://templatemag.com/dashio-bootstrap-admin-template/
