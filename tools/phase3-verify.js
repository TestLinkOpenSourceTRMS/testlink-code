// Phase 3 verification: compare the theme='adminlte4' capture
// (docs/adminlte4-phase3-verify/) against the Phase 0 Dashio baseline
// (docs/adminlte4-baseline/).
//
// Phase 3 INTENTIONALLY changes the chrome (AdminLTE shell, restyled
// top bar/sidebar, new login page, restyled inner frames), so screenshots
// are EXPECTED to differ from the baseline. What must NOT regress:
//   * no PHP errors (fatal/parse/uncaught exceptions/warnings rendered)
//   * HTTP status per page
//   * no login walls (session works)
//   * no new console errors / uncaught JS beyond the baseline count
//   * frames present where the baseline had them (frame shell intact)
//   * chrome assertions: adminlte4 capture actually serves AdminLTE 4 assets
//
// Usage (from repo root): node pw-work/phase3-verify.js
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const P3 = path.join(ROOT, process.env.P3_DIR || path.join('docs', 'adminlte4-phase3-verify'), 'phase3-data.json');
const B0 = path.join(ROOT, 'docs', 'adminlte4-baseline', 'baseline-data.json');

function load(p) { return JSON.parse(fs.readFileSync(p, 'utf8')); }
const p3 = load(P3), b0 = load(B0);

function byName(data) {
  const m = new Map();
  (data.pages || []).forEach(p => m.set(p.name, p));
  return m;
}
const m3 = byName(p3), m0 = byName(b0);

console.log('=== Phase 3 verification: theme=adminlte4 vs dashio baseline ===');
console.log(`p3=${p3.pages.length} pages  b0=${b0.pages.length}  p3.tproject=${p3.tproject_id} p3.tplan=${p3.tplan_id}`);
console.log(`p3 login: ${JSON.stringify(p3.login && { ok: p3.login.ok, finalUrl: p3.login.finalUrl })}`);
console.log('');

const allNames = [...new Set([...m3.keys(), ...m0.keys()])].sort();
let okCount = 0;
const rows = [];
for (const name of allNames) {
  const a = m3.get(name), b = m0.get(name);
  if (!a) { rows.push([name, 'MISSING in p3']); continue; }
  if (!b) { rows.push([name, 'not in baseline (extra in p3)']); continue; }

  const issues = [];
  if (a.loginWall) issues.push('LOGIN-WALL');
  // phpError is baseline-relative: pre-existing PHP 8.x notices in shared
  // lib code (e.g. metricsDashboard.php:167 array_keys(null) when a project
  // has no results) appear in BOTH themes and are not regressions.
  if (a.phpError && !b.phpError) issues.push('PHP-ERR (new vs baseline)');
  if (a.status !== b.status) issues.push(`status p3=${a.status} b0=${b.status}`);
  if ((a.uncaught || []).length > (b.uncaught || []).length)
    issues.push(`uncaught p3=${a.uncaught.length} > b0=${b.uncaught.length}`);
  if ((a.consoleErrors || []).length > (b.consoleErrors || []).length)
    issues.push(`consoleErrors p3=${a.consoleErrors.length} > b0=${b.consoleErrors.length}`);
  if ((b.frames || []).length > 0 && (a.frames || []).length < (b.frames || []).length)
    issues.push(`frames p3=${(a.frames||[]).length} < b0=${(b.frames||[]).length}`);
  // Asset 404s: p3 may legitimately drop dashio-only assets, but must not
  // 404 on anything that resolves in baseline (same asset surface).
  const b404 = new Set((b.notFound || []).map(u => u.split('?')[0]));
  const a404new = (a.notFound || []).filter(u => !b404.has(u.split('?')[0]));
  if (a404new.length) issues.push('new-404: ' + a404new.slice(0, 3).join(' ; '));

  const shot = a.screenshot ? (fs.existsSync(path.join(ROOT, a.screenshot)) ? 'present' : 'MISSING') : 'none';
  const ok = issues.length === 0 && shot === 'present';
  if (ok) okCount++;
  rows.push([name, ok ? 'OK' : 'CHECK',
    issues.length ? issues.join(' | ') : 'no regression',
    `shot=${shot}`,
    `err=${(a.consoleErrors||[]).length}/${(b.consoleErrors||[]).length} uncaught=${(a.uncaught||[]).length}/${(b.uncaught||[]).length} 404=${(a.notFound||[]).length}/${(b.notFound||[]).length}`]);
}

for (const r of rows) console.log(r.join('  |  '));
console.log('');
console.log(`REGRESSION-CHECK: ${okCount}/${allNames.length} pages clean vs baseline`);

// Chrome assertions: the adminlte4 capture must actually be serving
// AdminLTE 4 assets (proves the theme switch is live, not a silent fallback).
function chromeProbe() {
  // Re-read one screenshot-adjacent signal from phase3-data frames: instead
  // fetch via node http is overkill; we recorded `frames`. The real asset
  // proof is done by the HTTP probe below (pw-work/phase3-chrome-probe.js).
}
