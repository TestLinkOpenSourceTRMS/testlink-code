// ui-compare.js - compare two ui-matrix runs (Phase 0 safety net).
// Usage: node tools/ui-compare.js <runA> <runB> [--out docs/ui-consistency]
//   runA / runB are run labels (folders under docs/ui-consistency) or paths.
// Reports, per page and viewport: screenshot identical (sha256), and any change in
// HTTP status, console errors, 404s, PHP errors, overflow, overlaps, button counters.
// Pages flagged nondeterministic in matrix.json are reported but never counted as a diff.
// Exit code 0 = no differences on deterministic pages, 2 = differences found.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const argv = process.argv.slice(2);
const pos = argv.filter(a => !a.startsWith('--'));
const oi = argv.indexOf('--out');
const ROOT = path.join(__dirname, '..', oi >= 0 ? argv[oi + 1] : path.join('docs', 'ui-consistency'));
if (pos.length < 2) { console.error('usage: node tools/ui-compare.js <runA> <runB>'); process.exit(1); }
const dirOf = (x) => fs.existsSync(x) && fs.existsSync(path.join(x, 'matrix.json')) ? x : path.join(ROOT, x);
const [A, B] = [dirOf(pos[0]), dirOf(pos[1])];
const load = (d) => JSON.parse(fs.readFileSync(path.join(d, 'matrix.json'), 'utf8'));
const [ma, mb] = [load(A), load(B)];
const sha = (d, vp, name) => {
  const f = path.join(d, vp, name + '.png');
  return fs.existsSync(f) ? crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') : null;
};
const key = (p) => p.name + '@' + p.viewport;
const mapB = new Map(mb.pages.map(p => [key(p), p]));
const fields = ['status', 'phpError', 'overlapCount', 'legacySkinButtons', 'unclassedButtons', 'inlineStyles'];
const rows = []; let diffs = 0, same = 0, flaky = 0;
for (const pa of ma.pages) {
  const pb = mapB.get(key(pa));
  const r = { page: key(pa), notes: [] };
  if (!pb) { r.notes.push('missing in B'); }
  else {
    const sa = sha(A, pa.viewport, pa.name), sb = sha(B, pb.viewport, pb.name);
    if (sa !== sb) r.notes.push('screenshot differs');
    for (const f of fields) if (JSON.stringify(pa[f]) !== JSON.stringify(pb[f])) r.notes.push(`${f}: ${pa[f]} -> ${pb[f]}`);
    if (pa.consoleErrors.length !== pb.consoleErrors.length) r.notes.push(`console errors: ${pa.consoleErrors.length} -> ${pb.consoleErrors.length}`);
    if (pa.notFound.length !== pb.notFound.length) r.notes.push(`404s: ${pa.notFound.length} -> ${pb.notFound.length}`);
    if (pa.uncaught.length !== pb.uncaught.length) r.notes.push(`uncaught: ${pa.uncaught.length} -> ${pb.uncaught.length}`);
    if (JSON.stringify(pa.hOverflowFrames) !== JSON.stringify(pb.hOverflowFrames)) r.notes.push(`h-overflow: [${pa.hOverflowFrames}] -> [${pb.hOverflowFrames}]`);
  }
  r.nondeterministic = !!pa.nondeterministic;
  if (r.notes.length) { if (r.nondeterministic) flaky++; else diffs++; } else same++;
  rows.push(r);
}
const L = [`# UI matrix compare: ${path.basename(A)} vs ${path.basename(B)}`, '',
  `- identical: ${same}  |  different: ${diffs}  |  different but non-deterministic: ${flaky}`, ''];
if (rows.some(r => r.notes.length)) {
  L.push('| page | non-det | differences |', '|---|---|---|');
  rows.filter(r => r.notes.length).forEach(r => L.push(`| ${r.page} | ${r.nondeterministic ? 'yes' : ''} | ${r.notes.join('; ')} |`));
} else L.push('No differences.');
const out = L.join('\n') + '\n';
console.log(out);
fs.writeFileSync(path.join(B, 'compare-vs-' + path.basename(A) + '.md'), out);
process.exit(diffs ? 2 : 0);
