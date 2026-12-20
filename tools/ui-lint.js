#!/usr/bin/env node
// ui-lint.js - guardrails for the AdminLTE 4 consistent UI (docs/PLAN_adminlte4_ui_consistency.md, Phase 21)
//
// Counts the legacy patterns that the migration removed, per rule and per file, and compares the
// counts with a baseline. The run FAILS (exit 1) when a count goes UP for any rule in any file, so a
// change can remove legacy markup but cannot add it. The totals are the trend: they are written to the
// baseline's history every time the baseline is updated.
//
// Rules (templates = gui/templates/adminlte4/**/*.tpl, css = gui/themes/adminlte4/css/tl-ui.css):
//   inline-style    tpl  style="..." attribute                       (use a class or a utility class)
//   font-tag        tpl  <font ...>
//   bgcolor         tpl  bgcolor="..." attribute
//   align-attr      tpl  align="..." attribute (not valign)
//   plain-button    tpl  <input type="button|submit|reset"> without a "btn" class
//   important       css  !important in tl-ui.css                     (only to beat an inline style, with a comment)
//   hex-colour      css  a hex colour in tl-ui.css outside the :root token block
//
// Usage (from the repo root):
//   node tools/ui-lint.js                      check against the baseline, exit 1 on any increase
//   node tools/ui-lint.js --report             also list every file that has findings, with its counts
//   node tools/ui-lint.js --list <rule>        print file:line of every finding of one rule
//   node tools/ui-lint.js --update-baseline    write the current counts as the new baseline and add them to the history
//                                              (do this in the commit that REMOVES findings, never to hide new ones)
//   node tools/ui-lint.js --baseline <file>    default docs/ui-consistency/lint-baseline.json
//   node tools/ui-lint.js --json               machine-readable result on stdout
//
// Exit codes: 0 no increase, 1 at least one increase, 2 the tool itself failed.
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const TPL_DIR = path.join(ROOT, 'gui', 'templates', 'adminlte4');
const TL_UI = path.join(ROOT, 'gui', 'themes', 'adminlte4', 'css', 'tl-ui.css');
const DEFAULT_BASELINE = path.join(ROOT, 'docs', 'ui-consistency', 'lint-baseline.json');

const RULES = [
  { id: 'inline-style', kind: 'tpl', what: 'inline style="" attribute' },
  { id: 'font-tag', kind: 'tpl', what: '<font> tag' },
  { id: 'bgcolor', kind: 'tpl', what: 'bgcolor="" attribute' },
  { id: 'align-attr', kind: 'tpl', what: 'align="" attribute' },
  { id: 'plain-button', kind: 'tpl', what: '<input type=button|submit|reset> without a btn class' },
  { id: 'important', kind: 'css', what: '!important in tl-ui.css' },
  { id: 'hex-colour', kind: 'css', what: 'hex colour in tl-ui.css outside the :root tokens' }
];

function rel(p) { return path.relative(ROOT, p).split(path.sep).join('/'); }

function walk(dir, out) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile() && e.name.endsWith('.tpl')) out.push(p);
  }
  return out;
}

// blank out a region but keep its newlines, so that line numbers stay right
function blank(s) { return s.replace(/[^\r\n]/g, ' '); }

function stripTemplateComments(src) {
  return src
    .replace(/\{\*[\s\S]*?\*\}/g, blank)          // Smarty comment
    .replace(/<!--[\s\S]*?-->/g, blank);          // HTML comment
}

function lineOf(src, index) {
  let n = 1;
  for (let i = 0; i < index; i++) if (src.charCodeAt(i) === 10) n++;
  return n;
}

// findings in one template: [{ rule, line }]
function lintTemplate(src) {
  const s = stripTemplateComments(src);
  const out = [];
  let m;
  const re = (rx) => new RegExp(rx.source, rx.flags);

  const styleRx = /\sstyle\s*=\s*["']/gi;
  while ((m = styleRx.exec(s))) out.push({ rule: 'inline-style', line: lineOf(s, m.index) });

  const fontRx = /<font[\s>]/gi;
  while ((m = fontRx.exec(s))) out.push({ rule: 'font-tag', line: lineOf(s, m.index) });

  const bgRx = /\sbgcolor\s*=/gi;
  while ((m = bgRx.exec(s))) out.push({ rule: 'bgcolor', line: lineOf(s, m.index) });

  const alignRx = /\salign\s*=\s*["'a-z{]/gi;
  while ((m = alignRx.exec(s))) out.push({ rule: 'align-attr', line: lineOf(s, m.index) });

  // an <input> tag: from "<input" to the first ">" that is not inside a Smarty {...} block
  const inputRx = /<input\b/gi;
  while ((m = inputRx.exec(s))) {
    let i = m.index, depth = 0, end = -1;
    for (; i < s.length; i++) {
      const c = s[i];
      if (c === '{') depth++;
      else if (c === '}') depth = Math.max(0, depth - 1);
      else if (c === '>' && depth === 0) { end = i; break; }
    }
    if (end < 0) continue;
    const tag = s.slice(m.index, end + 1);
    const t = /\btype\s*=\s*["']?\s*(button|submit|reset)\b/i.exec(tag);
    if (!t) continue;
    const cls = /\bclass\s*=\s*"([^"]*)"|\bclass\s*=\s*'([^']*)'/i.exec(tag);
    const clsText = cls ? (cls[1] !== undefined ? cls[1] : cls[2]) : '';
    // a class that is built by Smarty ({$x}) cannot be judged here: give it the benefit of the doubt
    // ({$x}, {#X#} from the config file, {if ...})
    if (/\bbtn\b|\bbtn-/.test(clsText) || /\{\$|\{#|\{if|\{foreach/.test(clsText)) continue;
    out.push({ rule: 'plain-button', line: lineOf(s, m.index) });
  }
  return out;
}

function stripCssComments(src) { return src.replace(/\/\*[\s\S]*?\*\//g, blank); }

function lintCss(src) {
  const s = stripCssComments(src);
  const out = [];
  let m;
  const impRx = /!\s*important/gi;
  while ((m = impRx.exec(s))) out.push({ rule: 'important', line: lineOf(s, m.index) });

  // hex colours inside declaration blocks, except the :root block
  const stack = [];
  let chunkStart = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '{') {
      const sel = s.slice(chunkStart, i).trim();
      stack.push({ sel, open: i });
      chunkStart = i + 1;
    } else if (c === '}') {
      const top = stack.pop();
      if (top) {
        // text of this block that is not in a nested block is between chunkStart and i
        const body = s.slice(chunkStart, i);
        if (top.sel !== ':root') {
          const hexRx = /#[0-9a-fA-F]{3,8}\b/g;
          let h;
          while ((h = hexRx.exec(body))) {
            // skip things like "#id" inside url(...) fragments: they start with a letter after #, but a
            // hex colour has only hex digits and a length of 3, 4, 6 or 8
            const len = h[0].length - 1;
            if (len === 3 || len === 4 || len === 6 || len === 8) out.push({ rule: 'hex-colour', line: lineOf(s, chunkStart + h.index) });
          }
        }
      }
      chunkStart = i + 1;
    }
  }
  return out;
}

function collect() {
  const files = {};     // relative path -> { rule: [lines] }
  for (const p of walk(TPL_DIR, []).sort()) {
    const f = lintTemplate(fs.readFileSync(p, 'utf8'));
    if (!f.length) continue;
    const o = files[rel(p)] = {};
    for (const x of f) (o[x.rule] = o[x.rule] || []).push(x.line);
  }
  const cf = lintCss(fs.readFileSync(TL_UI, 'utf8'));
  if (cf.length) {
    const o = files[rel(TL_UI)] = {};
    for (const x of cf) (o[x.rule] = o[x.rule] || []).push(x.line);
  }
  return files;
}

function counts(files) {
  const perFile = {}, totals = {};
  for (const r of RULES) totals[r.id] = 0;
  for (const [f, o] of Object.entries(files)) {
    perFile[f] = {};
    for (const [rule, lines] of Object.entries(o)) { perFile[f][rule] = lines.length; totals[rule] += lines.length; }
  }
  return { perFile, totals };
}

// compare current counts with the baseline: every (file, rule) that went up
function compare(cur, base) {
  const up = [], down = [];
  const files = new Set([...Object.keys(cur.perFile), ...Object.keys(base.files || {})]);
  for (const f of files) {
    for (const r of RULES) {
      const a = (cur.perFile[f] && cur.perFile[f][r.id]) || 0;
      const b = ((base.files || {})[f] && base.files[f][r.id]) || 0;
      if (a > b) up.push({ file: f, rule: r.id, was: b, now: a });
      else if (a < b) down.push({ file: f, rule: r.id, was: b, now: a });
    }
  }
  return { up, down };
}

function run(opts) {
  opts = opts || {};
  const baselinePath = opts.baseline ? path.resolve(opts.baseline) : DEFAULT_BASELINE;
  const files = collect();
  const cur = counts(files);
  let base = null;
  if (fs.existsSync(baselinePath)) base = JSON.parse(fs.readFileSync(baselinePath, 'utf8'));
  const cmp = base ? compare(cur, base) : { up: [], down: [] };
  return { files, cur, base, baselinePath, cmp };
}

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) o[argv[i].slice(2)] = (argv[i + 1] && !argv[i + 1].startsWith('--')) ? argv[++i] : true;
  }
  return o;
}

function today() { return new Date().toISOString().slice(0, 10); }

function main() {
  const a = parseArgs(process.argv.slice(2));
  let res;
  try { res = run({ baseline: a.baseline && a.baseline !== true ? a.baseline : null }); }
  catch (e) { console.error('ui-lint: ' + (e && e.message ? e.message : e)); process.exit(2); }
  const { files, cur, base, baselinePath, cmp } = res;

  if (a.list && a.list !== true) {
    if (!RULES.some(r => r.id === a.list)) { console.error('unknown rule: ' + a.list + ' (known: ' + RULES.map(r => r.id).join(', ') + ')'); process.exit(2); }
    for (const [f, o] of Object.entries(files)) for (const l of (o[a.list] || [])) console.log(f + ':' + l);
    return;
  }

  if (a['update-baseline']) {
    const out = base || { note: '', history: [] };
    out.note = 'Written by tools/ui-lint.js --update-baseline. A count may only go down; see the header of the tool.';
    out.files = cur.perFile;
    out.totals = cur.totals;
    out.history = out.history || [];
    const last = out.history[out.history.length - 1];
    const entry = { date: today(), totals: cur.totals };
    if (last && JSON.stringify(last.totals) === JSON.stringify(entry.totals)) last.date = entry.date;
    else out.history.push(entry);
    fs.mkdirSync(path.dirname(baselinePath), { recursive: true });
    fs.writeFileSync(baselinePath, JSON.stringify(out, null, 1) + '\n');
    console.log('baseline written: ' + rel(baselinePath));
  }

  if (a.json) {
    console.log(JSON.stringify({ totals: cur.totals, up: cmp.up, down: cmp.down, baseline: !!base }, null, 1));
    process.exit(cmp.up.length ? 1 : 0);
  }

  const pad = (s, n) => (s + ' '.repeat(n)).slice(0, n);
  console.log('ui-lint: ' + Object.keys(files).length + ' file(s) with findings');
  for (const r of RULES) {
    const prev = base && base.totals ? base.totals[r.id] : null;
    const d = prev === null || prev === undefined ? '' : (cur.totals[r.id] === prev ? '  (baseline ' + prev + ')' : '  (baseline ' + prev + ', ' + (cur.totals[r.id] - prev > 0 ? '+' : '') + (cur.totals[r.id] - prev) + ')');
    console.log('  ' + pad(r.id, 14) + String(cur.totals[r.id]).padStart(6) + '  ' + r.what + d);
  }
  if (a.report) {
    console.log('\nfiles with findings:');
    const rows = Object.entries(cur.perFile).map(([f, o]) => [f, Object.values(o).reduce((x, y) => x + y, 0), o]).sort((x, y) => y[1] - x[1]);
    for (const [f, n, o] of rows) console.log('  ' + String(n).padStart(4) + '  ' + f + '  ' + Object.entries(o).map(([k, v]) => k + '=' + v).join(' '));
  }
  if (!base) { console.log('\nno baseline yet (' + rel(baselinePath) + '): run with --update-baseline to create it'); process.exit(0); }
  if (cmp.down.length) console.log('\n' + cmp.down.length + ' count(s) went down (good): run --update-baseline in this commit to lock it in');
  if (cmp.up.length) {
    console.log('\nFAIL: ' + cmp.up.length + ' count(s) went up against the baseline:');
    for (const u of cmp.up) console.log('  ' + u.file + '  ' + u.rule + '  ' + u.was + ' -> ' + u.now + '   (node tools/ui-lint.js --list ' + u.rule + ' shows the lines)');
    process.exit(1);
  }
  console.log('\nOK: no rule went up against the baseline');
}

if (require.main === module) main();
module.exports = { run, RULES, lintTemplate, lintCss };
