// OBSOLETE - DO NOT RUN.
// gui/themes/adminlte4/css/testlink.css is now hand-maintained; running this
// generator would overwrite it and erase every manual edit made since Phase 4.
// Kept only as a record of how the file was first produced.
// To run it deliberately (e.g. to diff against a fresh build), set
// TL_ALLOW_CSS_REGEN=1 AND edit the output path so it does not target the live file.
if (process.env.TL_ALLOW_CSS_REGEN !== '1') {
  console.error('build-adminlte4-css.js is obsolete: testlink.css is hand-maintained now. Refusing to run.');
  console.error('See docs/ui-consistency/README.md.');
  process.exit(1);
}
//
// Build gui/themes/adminlte4/css/testlink.css for Phase 4.
//
// Composition (single file, the adminlte4 theme's testlink.css):
//   1. Header comment.
//   2. Default TestLink APP CSS (tables, status colours, feedback, misc),
//      ported from gui/themes/default/css/testlink.css:
//        - `background-color: white !important` on body replaced with the
//          AdminLTE content surface (#f4f6f9) so it does not fight leaf pages;
//        - the TestLink #059 blue repainted to the Bootstrap-5 primary #0d6efd.
//      (adminlte4/images/ is a committed copy of the default theme's images,
//      so the relative ../images/ refs in the app CSS resolve correctly.)
//   3. Phase-3 chrome CSS (AdminLTE sidebar / top bar / login / workbench)
//      carried over from the committed Phase-3 testlink.css.
//   4. Phase-4 override section (appended last so it wins).
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.join(__dirname, '..');
const defaultCss = fs.readFileSync(path.join(root, 'gui/themes/default/css/testlink.css'), 'utf8');
// The Phase-3 chrome CSS lives in git HEAD (the working-tree file is the
// generated combined output, which we overwrite on every run). Read it from
// git so the build is idempotent.
const chromeCss = execFileSync('git', ['show', '4d71ac5b5:gui/themes/adminlte4/css/testlink.css'], { cwd: root, maxBuffer: 1 << 24 }).toString('utf8');

// --- 2. default app CSS transforms ----------------------------------------
let app = defaultCss;
// The default CSS forces `background-color: white !important` on body, which
// would override the leaf's inline content surface. Replace it with the
// AdminLTE content background.
app = app.replace('background-color: white !important;', 'background-color: #f4f6f9;');
// Repaint the TestLink #059 blue to the Bootstrap-5 primary colour.
app = app.split('#059').join('#0d6efd');

// --- 3. chrome CSS (drop the stale Phase-3 header comment) -----------------
const chrome = chromeCss
  .replace(/^[\s\S]*?\/\*\s*Loaded AFTER the Dashio vendor CSS[\s\S]*?\*\/\s*/m, '');

// --- 4. Phase-4 overrides (appended last) ----------------------------------
const overrides = `
/* ==========================================================================
   PHASE 4 - AdminLTE 4 / Bootstrap 5 presentation overrides
   (appended last so these win where they meet the app CSS above)
   ========================================================================== */

/* Page title: drop the legacy blue title-bar for a clean AdminLTE heading */
h1, h1.title {
  background: transparent;
  border: 0;
  color: #212529;
  margin: 0 0 .6rem;
  padding: 0 0 .35rem;
  font-size: 1.25rem;
  font-weight: 600;
  border-bottom: 2px solid #0d6efd;
}

/* Working area: a soft, modern panel instead of the legacy groove box */
div.workBack {
  background: #fff;
  border: 1px solid #dee2e6;
  border-radius: .5rem;
  padding: 1rem 1rem 1.75rem;
  margin: .5rem;
}

/* Primary buttons/links adopt the AdminLTE indigo primary */
.btn-primary {
  background-color: #0d6efd;
  border-color: #0d6efd;
}

/* Forms: Bootstrap 5 spacing (form-group is a BS3 name; keep as a spacer) */
.form-group {
  margin-bottom: 1rem;
}

/* Chosen (jQuery plugin, kept in this phase) - sit inside the content */
.chosen-container, .chosen-container-single .chosen-single {
  min-height: 34px;
  background: #fff;
}
.chosen-container .chosen-drop,
.chosen-container-single .chosen-single {
  border: 1px solid #ced4da;
  border-radius: .25rem;
}

/* DataTables: the item_view table is the primary data grid; keep it full width */
#item_view {
  width: 100% !important;
  min-width: 0 !important;
}
#item_view.table {
  margin-bottom: 0;
}
/* DataTables vendor CSS (cdn /v/bs, dt-1.12.x) sets clear: both on
   table.dataTable. Under this theme the AdminLTE sidebar (.app-sidebar) is a
   float: left element spanning 100vh, so any element that clears it is pushed
   below the bottom of the viewport: the data table was pinned at top=100vh
   with an empty ~883px band above it (Phase 4 regression on every leaf page).
   #main-content is already offset by margin-left: 260px, so the table cannot
   overlap the sidebar - the clear serves no purpose here and is dropped. */
#main-content table.dataTable {
  clear: none;
}

/* Keep TestLink status/feedback text sizes readable under BS5 base */
.error, .info, .warning, div.user_feedback {
  font-size: 1rem;
}
`;

const header = `/* ==========================================================================
   TestLink - AdminLTE 4 theme CSS  (testlink.css, Phase 4)

   Single stylesheet that is the adminlte4 theme's testlink.css. Loaded by
   every adminlte4 leaf page (inc_head.tpl -> "@import {$css}") and by the
   standalone chrome templates (mainPage / workbench / frmInner). It carries:

     1. The default TestLink APP styles (tables, result-status colours,
        feedback boxes, misc) - ported from gui/themes/default/css/testlink.css,
        with body background set to the AdminLTE content surface and the
        TestLink #059 blue repainted to the Bootstrap-5 primary (#0d6efd).
     2. The AdminLTE 4 chrome styles (sidebar, top bar, login, workbench)
        carried over from Phase 3.
     3. Presentation overrides (appended last so they win).

   Leaf pages ALSO load AdminLTE 4 dist (adminlte.min.css, bundles Bootstrap 5)
   + FontAwesome 6 in inc_head.tpl BEFORE this file.
   The Dashio theme keeps its own gui/themes/dashio/css/testlink.css (untouched).
   ========================================================================== */

`;

const out = header + '\n/* ---------------- APP STYLES (from default theme) ---------------- */\n\n' + app +
  '\n\n/* ---------------- AdminLTE 4 CHROME (Phase 3) ---------------- */\n' + chrome +
  overrides;

const dest = path.join(root, 'gui/themes/adminlte4/css/testlink.css');
fs.writeFileSync(dest, out);
console.log('wrote', path.relative(root, dest), out.split('\n').length, 'lines');
