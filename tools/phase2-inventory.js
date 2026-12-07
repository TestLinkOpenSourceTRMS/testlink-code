// Phase 2.3 - Static analysis aid: report every remaining Dashio-only asset
// reference inside gui/templates/adminlte4/. This list is the work queue for
// Phases 3-4 (chrome rebuild + leaf page migration).
//
// Scans: gui/templates/adminlte4/** (all files; the vendor tree was NOT copied,
// so nothing to skip).
//
// Categories:
//   dashioHome*       Smarty vars pointing at the Dashio vendor tree
//   dashio-template   literal paths into the Dashio vendor tree
//   dashio            any other "dashio" occurrence (class names, ids, comments)
//   dcjqaccordion     Dashio sidebar accordion plugin (retired by AdminLTE treeview)
//   nicescroll        Dashio scrollbar plugin (retired)
//   bootstrap v3      Bootstrap 3.3.x / 3.4.x CSS/JS paths (third_party/bootstrap/3.*,
//                     dashio-template/lib/bootstrap)
//   gritter           notification popups (replaced by BS5 toasts in Phase 4)
//   data-widget       AdminLTE-3-style widget hook (AdminLTE 4 uses data-lte-widget)
//
// Output: docs/adminlte4-phase2-inventory/inventory-report.md  (+ .json raw data)
// Usage (from repo root):  node tools/phase2-inventory.js
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..', 'gui', 'templates', 'adminlte4');
const OUT = path.join(__dirname, '..', 'docs', 'adminlte4-phase2-inventory');

// Each pattern: { id, label, regex }. A line is attributed to the FIRST matching
// category only, so per-file totals sum to total matched lines.
const CATEGORIES = [
  { id: 'dashioHomeVar',   label: 'dashioHome / dashioHomeURL Smarty vars',      re: /\bdashioHome(?:URL)?\b/ },
  { id: 'dashioTemplate',  label: 'dashio-template/ vendor-tree paths',          re: /dashio-template\// },
  { id: 'bootstrapV3',     label: 'Bootstrap 3.x asset paths',                    re: /bootstrap\/3\.\d|bootstrap[^"'`]*3\.\d+\.\d+\.[^"'`\s]*\.min\.(?:css|js)|bootstrap\.min\.(?:css|js)/ },
  { id: 'dcjqaccordion',   label: 'jquery.dcjqaccordion (retired in Ph3)',        re: /dcjqaccordion/ },
  { id: 'nicescroll',      label: 'jquery.nicescroll (retired in Ph3)',           re: /nicescroll/i },
  { id: 'gritter',         label: 'gritter notifications (BS5 toasts in Ph4)',    re: /gritter/i },
  { id: 'dataWidget',      label: 'data-widget= (AdminLTE-3 hook; -> data-lte-widget)', re: /data-widget\s*=/ },
  { id: 'dashioOther',     label: 'other "dashio" occurrences',                   re: /dashio/i },
];

function listFiles(root) {
  const out = [];
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else out.push(p);
    }
  })(root);
  return out.sort();
}

const files = listFiles(ROOT);
const perFile = [];
const categoryTotals = {};
CATEGORIES.forEach(c => { categoryTotals[c.id] = 0; });
let totalMatchLines = 0;

for (const f of files) {
  const rel = path.relative(path.join(__dirname, '..'), f);
  const text = fs.readFileSync(f, 'utf8');
  const lines = text.split(/\r?\n/);
  const hits = []; // { line (1-based), category }
  lines.forEach((ln, i) => {
    for (const c of CATEGORIES) {
      if (c.re.test(ln)) {
        hits.push({ line: i + 1, category: c.id });
        categoryTotals[c.id]++;
        break; // first match only
      }
    }
  });
  if (hits.length) {
    perFile.push({ file: rel, hits });
    totalMatchLines += hits.length;
  }
}

// Sort files by descending hit count for the report.
perFile.sort((a, b) => b.hits.length - a.hits.length || a.file.localeCompare(b.file));

const catLabel = Object.fromEntries(CATEGORIES.map(c => [c.id, c.label]));
const ts = new Date().toISOString();

const md = [];
md.push('# Phase 2 inventory: remaining Dashio-only asset references in `gui/templates/adminlte4/`');
md.push('');
md.push(`Generated: ${ts}`);
md.push('');
md.push('**Purpose:** Phase 2 copies the Dashio tree verbatim (minus the `dashio-template/`');
md.push('vendor tree) so `theme=\'adminlte4\'` renders identically. This inventory lists every');
md.push('remaining Dashio-only reference inside the new tree. **This is the work queue for');
md.push('Phases 3-4**: the chrome rebuild (Ph3) retires dcjqaccordion/nicescroll/data-widget and');
md.push('the chrome asset block; Ph4 rewrites leaf-page asset blocks and BS3 markup per area.');
md.push('');
md.push('## Summary');
md.push('');
md.push('| Category | Lines | Files |');
md.push('|---|---|---|');
for (const c of CATEGORIES) {
  const nFiles = perFile.filter(p => p.hits.some(h => h.category === c.id)).length;
  md.push(`| ${c.label} | ${categoryTotals[c.id]} | ${nFiles} |`);
}
md.push(`| **Total** | **${totalMatchLines}** | **${perFile.length}** |`);
md.push('');
md.push(`Files scanned: ${files.length}. Files with at least one hit: ${perFile.length}.`);
md.push('');
md.push('Note: a line is counted once, under the first matching category (dashioHome* before');
md.push('dashio-template before bootstrap-v3 ... before generic "dashio").');
md.push('');
md.push('## Per-file detail');
md.push('');
for (const p of perFile) {
  const byCat = {};
  p.hits.forEach(h => { byCat[h.category] = (byCat[h.category] || 0) + 1; });
  const catSummary = Object.keys(byCat).map(k => `${k}:${byCat[k]}`).join('  ');
  md.push(`### \`${p.file}\` (${p.hits.length}) — ${catSummary}`);
  md.push('');
  md.push('| Line | Category | Snippet |');
  md.push('|---|---|---|');
  // We only stored line numbers; re-read for snippets.
  const lines = fs.readFileSync(path.join(path.join(__dirname, '..'), p.file), 'utf8').split(/\r?\n/);
  for (const h of p.hits) {
    const snip = lines[h.line - 1].trim().replace(/\|/g, '\\|').slice(0, 160);
    md.push(`| ${h.line} | ${h.category} | \`${snip}\` |`);
  }
  md.push('');
}
md.push('## Suggested phase attribution');
md.push('');
md.push('- **Phase 3 (chrome):** `main.tpl`, `navBar.tpl`, `aside.tpl`, `workbench.tpl`,');
md.push('  `frmInner.tpl`, `login/`, plus the asset blocks in `include/` that the chrome loads');
md.push('  (dcjqaccordion, nicescroll, scrollTo, gritter, bootstrap v3, dashioHome* vars).');
md.push('- **Phase 4 (leaf pages):** every remaining `dashioHome*` / `dashio-template/` /');
md.push('  `bootstrap.min.css` reference in page templates, per area, in user-frequency order.');
md.push('');

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'inventory-report.md'), md.join('\n'));
fs.writeFileSync(path.join(OUT, 'inventory-data.json'), JSON.stringify({
  generated: ts, root: 'gui/templates/adminlte4/',
  filesScanned: files.length, filesWithHits: perFile.length,
  totalMatchLines, categoryTotals, categories: CATEGORIES.map(c => ({ id: c.id, label: c.label })),
  perFile,
}, null, 2));

console.log(`Scanned ${files.length} files; ${perFile.length} files with hits; ${totalMatchLines} matched lines.`);
console.log('Totals: ' + CATEGORIES.map(c => `${c.id}=${categoryTotals[c.id]}`).join(' '));
console.log('Output: ' + path.relative(process.cwd(), OUT));
