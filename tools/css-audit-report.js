// css-audit-report.js - read the rule audit of tools/ui-matrix.js (--audit-css) and act on a stylesheet.
// Phase 20 (docs/PLAN_adminlte4_ui_consistency.md): find the legacy rules that no longer contribute anything.
//
// Usage (from the repo root):
//   node tools/css-audit-report.js <audit.json> [<css file>] [--from N] [--to M]            summary per verdict
//   node tools/css-audit-report.js <audit.json> [<css file>] --list <verdict> [--from N] [--to M]
//   node tools/css-audit-report.js <audit.json> [<css file>] --apply <verdict[,verdict]> [--from N] [--to M]
//
// Verdicts (per rule, over every frame of every page of the audited run):
//   live        removing the rule changed the computed style of an element on at least one page  -> keep
//   neutral     it matches elements, but removing it never changed anything                      -> safe to remove
//   unmatched   it matches no element on any audited page (it may belong to a page that was not captured)
//   untestable  pseudo-class / pseudo-element selector, the audit cannot judge it                -> keep
//   dead        (only with --static) an 'unmatched' rule whose every selector needs a class or id that no
//               template, script or PHP file of the repo (third_party included) ever emits        -> safe to remove
// --static builds the corpus of every identifier in *.tpl *.php *.js *.html *.inc (not css) under the repo root.
// --apply rewrites the css file in place (git is the backup): it removes the rules of the given verdicts
// inside the line range, plus a short comment directly above a removed rule (never a section banner),
// then squeezes runs of blank lines. Default css file: gui/themes/adminlte4/css/testlink.css.
const fs = require('fs');
const path = require('path');

const argv = process.argv.slice(2);
const opt = (n) => { const i = argv.indexOf('--' + n); return i >= 0 ? argv[i + 1] : null; };
const pos = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
if (!pos[0]) { console.error('usage: node tools/css-audit-report.js <audit.json> [<css file>] [--list|--apply <verdict>] [--from N] [--to M]'); process.exit(1); }
const audit = JSON.parse(fs.readFileSync(pos[0], 'utf8'));
const cssPath = pos[1] || path.join(__dirname, '..', 'gui', 'themes', 'adminlte4', 'css', 'testlink.css');
const FROM = parseInt(opt('from') || '1', 10), TO = parseInt(opt('to') || '99999999', 10);
const src = fs.readFileSync(cssPath, 'utf8');

// ---- tokenizer: top-level statements in CSSOM order (style rules, at-rules) with line numbers ----
function tokenize(s) {
  const rules = []; let i = 0, idx = 0;
  const n = s.length;
  while (i < n) {
    let progressed = true;                       // skip whitespace and comments between statements
    while (progressed) {
      progressed = false;
      while (i < n && /\s/.test(s[i])) { i++; progressed = true; }
      if (s.startsWith('/*', i)) { const e = s.indexOf('*/', i + 2); i = e < 0 ? n : e + 2; progressed = true; }
    }
    if (i >= n) break;
    const start = i;
    let j = i, prelude = '';                     // prelude up to '{' or ';' (comments inside are skipped)
    while (j < n && s[j] !== '{' && s[j] !== ';') {
      if (s.startsWith('/*', j)) { const e = s.indexOf('*/', j + 2); j = e < 0 ? n : e + 2; continue; }
      if (s[j] === '"' || s[j] === "'") { const q = s[j]; prelude += s[j++]; while (j < n && s[j] !== q) { prelude += s[j++]; } prelude += s[j] || ''; j++; continue; }
      prelude += s[j++];
    }
    if (j >= n) break;
    if (s[j] === ';') { rules.push({ idx: idx++, kind: 'stmt', sel: prelude.trim(), start, end: j + 1 }); i = j + 1; continue; }
    let depth = 0, k = j;                        // block: matching brace (nesting, strings and comments aware)
    for (; k < n; k++) {
      if (s.startsWith('/*', k)) { const e = s.indexOf('*/', k + 2); k = e < 0 ? n : e + 1; continue; }
      if (s[k] === '"' || s[k] === "'") { const q = s[k]; k++; while (k < n && s[k] !== q) k++; continue; }
      if (s[k] === '{') depth++;
      else if (s[k] === '}') { depth--; if (depth === 0) break; }
    }
    const end = k + 1;
    rules.push({ idx: idx++, kind: prelude.trim().startsWith('@') ? 'at' : 'style', sel: prelude.trim(), start, end });
    i = end;
  }
  const nl = []; for (let k = 0; k < n; k++) if (s.charCodeAt(k) === 10) nl.push(k);
  const lineOf = (p) => { let lo = 0, hi = nl.length; while (lo < hi) { const m = (lo + hi) >> 1; if (nl[m] < p) lo = m + 1; else hi = m; } return lo + 1; };
  rules.forEach(r => { r.l1 = lineOf(r.start); r.l2 = lineOf(r.end - 1); });
  return rules;
}
const norm = (x) => x.replace(/\s+/g, '').replace(/'/g, '"').toLowerCase();
const rules = tokenize(src);

// ---- align with the audit (keys are "<url>#<CSSOM index>") ----
const bySuffix = {};
for (const [k, v] of Object.entries(audit.rules)) bySuffix[parseInt(k.slice(k.lastIndexOf('#') + 1), 10)] = v;
let misaligned = 0, aligned = 0;
for (const r of rules) {
  if (r.kind !== 'style') continue;
  const a = bySuffix[r.idx];
  if (!a) { r.verdict = 'noaudit'; continue; }
  const strip = (x) => norm(x).replace(/:{1,2}(before|after)/g, '');
  if (strip(a.sel) !== strip(r.sel)) { misaligned++; r.verdict = 'misaligned'; r.auditSel = a.sel; continue; }
  aligned++;
  r.a = a;
  r.verdict = a.ch > 0 ? 'live' : a.un > 0 ? 'untestable' : a.m > 0 ? 'neutral' : 'unmatched';
}
const inRange = (r) => r.l1 >= FROM && r.l2 <= TO;

// ---- static emitter check (only with --static) ----
if (argv.includes('--static')) {
  const root = path.join(__dirname, '..');
  const SKIP = new Set(['node_modules', 'vendor', 'docs', '.git', '.conv', '.idea', '.specstory', '.vscode', 'logs', 'temp', 'upload_area', 'tools', 'pw-work']);
  const EXT = /\.(tpl|php|js|html?|inc)$/i;
  const corpus = new Set(); let nfiles = 0;
  const walk = (d) => {
    let ents; try { ents = fs.readdirSync(d, { withFileTypes: true }); } catch (e) { return; }
    for (const e of ents) {
      if (e.isDirectory()) { if (!SKIP.has(e.name) && !(d === root && e.name === 'gui' && false)) walk(path.join(d, e.name)); }
      else if (EXT.test(e.name)) {
        let txt; try { txt = fs.readFileSync(path.join(d, e.name), 'latin1'); } catch (er) { continue; }
        if (txt.length > 8e6) continue;
        nfiles++;
        const m = txt.match(/[A-Za-z_][\w-]{2,60}/g); if (m) for (const w of m) corpus.add(w);
      }
    }
  };
  walk(root);
  const prefixes = [...corpus].filter(w => /[_-]$/.test(w) && w.length >= 4);   // dynamic names: "icon_" + $x
  // a class is 'possibly emitted' if it appears as an identifier, OR it is a known base name plus a suffix built at run time:
  // base + digits (roleCode + id), or base + '-' / '_' + suffix (ExtJS baseCls 'x-tl-panel' + '-header'); bases of 5+ chars only
  const present = (tok) => {
    if (corpus.has(tok) || prefixes.some(pf => tok.startsWith(pf))) return true;
    const noDigits = tok.replace(/\d+$/, '');
    if (noDigits !== tok && noDigits.length >= 5 && corpus.has(noDigits)) return true;
    for (let i = 5; i < tok.length; i++) if ((tok[i] === '-' || tok[i] === '_') && corpus.has(tok.slice(0, i))) return true;
    return false;
  };
  const splitList = (sel) => { const out = []; let d = 0, cur = ''; for (const ch of sel) { if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--; if (ch === ',' && d === 0) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out; };
  const tokensOf = (one) => { const s = one.replace(/\[[^\]]*\]/g, '').replace(/"[^"]*"|'[^']*'/g, ''); const toks = []; let m; const re = /[.#]([A-Za-z_][\w-]*)/g; while ((m = re.exec(s)) !== null) toks.push(m[1]); return toks; };
  let dead = 0;
  for (const r of rules) {
    if (r.verdict !== 'unmatched') continue;
    const possible = splitList(r.sel).some(one => tokensOf(one).every(present));
    if (!possible) { r.verdict = 'dead'; dead++; }
  }
  console.error('static check: ' + nfiles + ' files, ' + corpus.size + ' identifiers; ' + dead + ' unmatched rule(s) are dead');
}

if (misaligned) {
  const bad = rules.filter(r => r.verdict === 'misaligned');
  console.error('WARNING: ' + misaligned + ' rule(s) do not line up with the browser\'s rule list (it dropped or reordered something).');
  console.error('Results cannot be trusted; aborting. First mismatches:');
  bad.slice(0, 5).forEach(r => console.error('   line ' + r.l1 + ': source [' + r.sel.replace(/\s+/g, ' ').slice(0, 60) + '] vs browser [' + r.auditSel.slice(0, 60) + ']'));
  process.exit(3);
}

const list = opt('list'), apply = opt('apply');
const scoped = rules.filter(r => r.kind === 'style' && inRange(r));

if (!list && !apply) {
  const cnt = {}, lines = {};
  scoped.forEach(r => { cnt[r.verdict] = (cnt[r.verdict] || 0) + 1; lines[r.verdict] = (lines[r.verdict] || 0) + (r.l2 - r.l1 + 1); });
  console.log('audit of ' + path.basename(cssPath) + ' lines ' + FROM + '-' + Math.min(TO, src.split('\n').length) + ' (' + scoped.length + ' style rules; ' + aligned + ' of the file aligned with the browser list)');
  for (const v of ['live', 'neutral', 'dead', 'unmatched', 'untestable', 'noaudit'])
    if (cnt[v]) console.log('  ' + v.padEnd(11) + String(cnt[v]).padStart(5) + ' rules, ' + String(lines[v]).padStart(5) + ' lines');
  process.exit(0);
}

if (list) {
  const want = list.split(',');
  for (const r of scoped.filter(r => want.includes(r.verdict)))
    console.log(String(r.l1).padStart(5) + '-' + String(r.l2).padEnd(5) + ' ' + r.verdict.padEnd(10) + ' m=' + String(r.a ? r.a.m : 0).padStart(5) +
                (r.a && r.a.ex.length ? ' [' + r.a.ex.join(',') + ']' : '') + '  ' + r.sel.replace(/\s+/g, ' ').slice(0, 100));
  process.exit(0);
}

// ---- apply: remove rules of the given verdicts (+ a short attached comment), squeeze blank lines ----
const verdicts = apply.split(',');
const victims = scoped.filter(r => verdicts.includes(r.verdict));
const isBanner = (c) => /^\/\*\s*[*=\-#]{3,}|^\/\*\*/.test(c) || /[*=\-]{6,}/.test(c);
let out = '', cursor = 0, removed = 0, commentsRemoved = 0;
for (const r of victims) {
  let start = r.start;
  const before = src.slice(cursor, start);
  // the last comment of `before`, if it ends right above the rule (at most one newline between)
  const tr = before.replace(/[ \t]*\r?\n?[ \t]*$/, '');
  let last = null, mm; const re = /\/\*[\s\S]*?\*\//g;
  while ((mm = re.exec(before)) !== null) last = mm;
  if (last && last.index + last[0].length === tr.length) {
    const c = last[0];
    if (c.split('\n').length <= 4 && !isBanner(c)) { start = cursor + last.index; commentsRemoved++; }
  }
  out += src.slice(cursor, start);
  let end = r.end;
  if (src.slice(end, end + 2) === '\r\n') end += 2; else if (src[end] === '\n') end += 1;
  cursor = end; removed++;
}
out += src.slice(cursor);
out = out.replace(/(\r?\n){4,}/g, '\n\n\n');
fs.writeFileSync(cssPath, out, 'utf8');
console.log('removed ' + removed + ' rule(s) (' + verdicts.join('+') + ') and ' + commentsRemoved + ' attached comment(s); ' + src.split('\n').length + ' -> ' + out.split('\n').length + ' lines');
