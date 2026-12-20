// ui-matrix.js - UI consistency safety net (docs/PLAN_adminlte4_ui_consistency.md, Phase 0)
//
// Logs in, opens a fixed list of pages at two viewport sizes and records, for each
// page: a screenshot, HTTP status, console errors, failed requests / 404s, PHP error
// markers, and per-frame UI metrics (horizontal overflow, overlapping controls,
// legacy-skin buttons, inline styles, body font).  The result is the "before" for a
// phase and, re-run later, the "after".  Compare two runs with tools/ui-compare.js.
//
// Usage (from the repo root):
//   node tools/ui-matrix.js --label baseline
//   node tools/ui-matrix.js --label p05-buttons --only planView,assignExec_feat
//   node tools/ui-matrix.js --label x --viewports 1440x900 --out docs/ui-consistency
//
// Options:
//   --label <name>        run name (default run-<timestamp>); output = <out>/<label>/
//   --out <dir>           output root, relative to the repo (default docs/ui-consistency)
//   --only a,b,c          only these page names
//   --viewports WxH,WxH   default 1440x900,1000x800
//   --base <url>          default http://localhost/tl20-git/
//   --user / --pass       default admin / admin
//   --ui-css <path>       with --force-tl-ui: stylesheet to inject, relative to the base URL
//                         (default gui/themes/adminlte4/css/tl-ui.css); lets you compare two versions
//   --audit-css <substr>  rule-level audit of the stylesheet whose URL contains <substr> (e.g. testlink.css):
//                         for every style rule, on every frame of every page, remove the rule in the browser,
//                         compare the computed style of the elements it matches, restore it. Writes audit.json
//                         (per rule: elements matched, how often removing it changed something, on which pages).
//                         Used by Phase 20 to find legacy rules that no longer contribute anything.
//   --force-tl-ui         preview: inject tl-ui.css and the html.tl-ui class into EVERY page and frame
//                         (shows how a page would look when opted in, without touching its template)
//
// Output: <out>/<label>/<WxH>/<page>.png, matrix.json, summary.md, lint.json
//         (lint.json and one line of summary.md: result of tools/ui-lint.js against its baseline, Phase 21)
// Exit code: 0 when the run finished (flags are reported, not fatal); 1 on login failure.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

function parseArgs(argv) {
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) { o[argv[i].slice(2)] = (argv[i + 1] && !argv[i + 1].startsWith('--')) ? argv[++i] : true; }
  }
  return o;
}
const args = parseArgs(process.argv.slice(2));
const BASE = (args.base || 'http://localhost/tl20-git/').replace(/\/?$/, '/');
const USER = args.user || 'admin';
const PASS = args.pass || 'admin';
const LABEL = args.label || ('run-' + new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19));
const OUT_ROOT = path.join(__dirname, '..', args.out || path.join('docs', 'ui-consistency'));
const OUT = path.join(OUT_ROOT, LABEL);
const AUDIT = args['audit-css'] && args['audit-css'] !== true ? String(args['audit-css']) : null;
const auditAgg = {};      // key "<sheet base url>#<rule index>" -> { sel, m, ch, un, seen, ex }
function mergeAudit(pageName, rows) {
  for (const [key, sel, matched, changed] of rows) {
    const a = auditAgg[key] || (auditAgg[key] = { sel, m: 0, ch: 0, un: 0, seen: 0, ex: [] });
    a.seen++;
    if (matched < 0) { a.un++; continue; }
    a.m += matched;
    if (changed) { a.ch++; if (a.ex.length < 4 && !a.ex.includes(pageName)) a.ex.push(pageName); }
  }
}
const VIEWPORTS = (args.viewports || '1440x900,1000x800').split(',').map(s => {
  const [w, h] = s.split('x').map(Number); return { w, h, key: w + 'x' + h };
});
const ONLY = args.only ? String(args.only).split(',') : null;
const WAIT_RENDER = 2000;
const FORCE_UI = !!args['force-tl-ui'];

// ---- page list -------------------------------------------------------------
// scope: 'project' | 'plan' (plan pages are skipped when no test plan exists)
// feat : opened through lib/general/frmWorkArea.php?feature=<feat> (the real frameset)
// probe: true = URL guessed from the template / controller name; a 404 or PHP error
//        is reported as "UNRESOLVED" and does not count as a regression.
// area : rollout area of the plan (section 8 of PLAN_adminlte4_ui_consistency.md)
const PAGES = [
  // --- the 15-page matrix of the AdminLTE 4 migration (same names as docs/adminlte4-*) ---
  { name: 'projectView',    area: 'F2', scope: 'project', url: 'lib/project/projectView.php' },
  { name: 'usersView',      area: 'F2', scope: 'project', url: 'lib/usermanagement/usersView.php' },
  { name: 'usersAssign',    area: 'F2', scope: 'project', url: 'lib/usermanagement/usersAssign.php?featureType=testproject' },
  { name: 'eventviewer',    area: 'F2', scope: 'project', url: 'lib/events/eventviewer.php', nondeterministic: true },
  { name: 'cfieldsView',    area: 'F2', scope: 'project', url: 'lib/cfields/cfieldsView.php' },
  { name: 'cfieldsAssign',  area: 'F2', scope: 'project', url: 'lib/cfields/cfieldsTprojectAssign.php' },
  { name: 'keywordsView',   area: 'F2', scope: 'project', url: 'lib/keywords/keywordsView.php' },
  { name: 'platformsView',  area: 'F2', scope: 'project', url: 'lib/platforms/platformsView.php' },
  { name: 'reqOverview',    area: 'F4', scope: 'project', url: 'lib/requirements/reqOverview.php' },
  { name: 'reqMonitor',     area: 'F4', scope: 'project', url: 'lib/requirements/reqMonitorOverview.php' },
  { name: 'tcSearch',       area: 'F3', scope: 'project', url: 'lib/testcases/tcSearch.php?doAction=userInput' },
  { name: 'metricsDash',    area: 'F5', scope: 'project', url: 'lib/results/metricsDashboard.php' },
  { name: 'planView',       area: 'F1', scope: 'project', url: 'lib/plan/planView.php' },
  { name: 'fullTextSearch', area: 'F3', scope: 'project', url: 'lib/search/searchMgmt.php' },
  // --- the static style guide (Phase 2): one screenshot covers every component ---
  { name: 'styleguide',     area: 'F0', scope: 'project', url: 'docs/ui-style-guide.html' },
  // --- plan scoped ---
  { name: 'buildView',        area: 'F1', scope: 'plan', url: 'lib/plan/buildView.php' },
  { name: 'planMilestones',   area: 'F1', scope: 'plan', url: 'lib/plan/planMilestonesView.php' },
  { name: 'platformsAssign',  area: 'F2', scope: 'plan', url: 'lib/platforms/platformsAssign.php' },
  { name: 'testSpec_feat',    area: 'F8', scope: 'plan', feat: 'editTc' },
  { name: 'planAddTC_feat',   area: 'F1', scope: 'plan', feat: 'planAddTC' },
  { name: 'executeTest_feat', area: 'F7', scope: 'plan', feat: 'executeTest' },
  { name: 'showMetrics_feat', area: 'F5', scope: 'plan', feat: 'showMetrics' },
  { name: 'reqSpec_feat',     area: 'F4', scope: 'plan', feat: 'reqSpecMgmt' },
  // --- added for the UI consistency plan ---
  { name: 'assignExec_feat',  area: 'F1', scope: 'plan', feat: 'tc_exec_assignment' },
  { name: 'planUpdateTC_feat',area: 'F1', scope: 'plan', feat: 'planUpdateTC', probe: true },
  { name: 'planEdit_create',  area: 'F1', scope: 'project', url: 'lib/plan/planEdit.php?do_action=create', probe: true },
  { name: 'buildEdit_create', area: 'F1', scope: 'plan', url: 'lib/plan/buildEdit.php?do_action=create', probe: true },
  { name: 'projectEdit_create', area: 'F2', scope: 'project', url: 'lib/project/projectEdit.php?doAction=create', probe: true },
  { name: 'usersEdit_create', area: 'F2', scope: 'project', url: 'lib/usermanagement/usersEdit.php?doAction=create', probe: true },
  { name: 'platformsEdit_create', area: 'F2', scope: 'project', url: 'lib/platforms/platformsEdit.php?doAction=create', probe: true },
  { name: 'keywordsEdit_create', area: 'F2', scope: 'project', url: 'lib/keywords/keywordsEdit.php?doAction=create', probe: true },
  { name: 'cfieldsEdit_create', area: 'F2', scope: 'project', url: 'lib/cfields/cfieldsEdit.php?do_action=create', probe: true },
  { name: 'userInfo',         area: 'F2', scope: 'project', url: 'lib/usermanagement/userInfo.php', probe: true },
  { name: 'issueTrackerView', area: 'F2', scope: 'project', url: 'lib/issuetrackers/issueTrackerView.php', probe: true },
  { name: 'codeTrackerView',  area: 'F2', scope: 'project', url: 'lib/codetrackers/codeTrackerView.php', probe: true },
  { name: 'resultsGeneral',   area: 'F5', scope: 'plan', url: 'lib/results/resultsGeneral.php?tproject_id=1&tplan_id=2&format=0', probe: true },
  // --- Phase 15: results reports (table-dense pages) ---
  { name: 'resultsBugs',            area: 'F5', scope: 'plan', url: 'lib/results/resultsBugs.php', probe: true },
  // --- Phase 16: login, feedback, attachments (small, self-contained pages) ---
  { name: 'firstLogin',             area: 'F6', scope: 'project', url: 'firstLogin.php?viewer=new', probe: true },
  { name: 'lostPassword',           area: 'F6', scope: 'project', url: 'lostPassword.php?viewer=new', probe: true },
  { name: 'staticPage',             area: 'F6', scope: 'project', url: 'lib/general/staticPage.php?key=showMetrics', probe: true },
  { name: 'noaccesstofeature',      area: 'F6', scope: 'project', url: 'lib/general/staticPage.php?key=noaccess', probe: true },
  { name: 'attachment404',          area: 'F6', scope: 'project', url: 'lib/attachments/attachmentdownload.php?id=999999', probe: true },
  { name: 'attachmentdelete',       area: 'F6', scope: 'project', url: 'lib/attachments/attachmentdelete.php?id=0', probe: true },
  { name: 'attachmentupload',       area: 'F6', scope: 'project', url: 'lib/attachments/attachmentupload.php?id=1&tableName=executions', probe: true },
  // --- Phase 12: simple admin CRUD (create forms and the remaining assign pages) ---
  { name: 'issueTrackerEdit_create', area: 'F2', scope: 'project', url: 'lib/issuetrackers/issueTrackerEdit.php?doAction=create', probe: true },
  { name: 'codeTrackerEdit_create',  area: 'F2', scope: 'project', url: 'lib/codetrackers/codeTrackerEdit.php?doAction=create', probe: true },
  { name: 'rolesView',               area: 'F2', scope: 'project', url: 'lib/usermanagement/rolesView.php', probe: true },
  { name: 'rolesEdit_create',        area: 'F2', scope: 'project', url: 'lib/usermanagement/rolesEdit.php?doAction=create', probe: true },
  // --- Phase 14: requirements forms and compare view (inline-style heavy) ---
  { name: 'reqSpecView',            area: 'F4', scope: 'project', url: 'lib/requirements/reqSpecView.php?req_spec_id=23', probe: true },
  { name: 'reqView',                area: 'F4', scope: 'project', url: 'lib/requirements/reqView.php?requirement_id=25', probe: true },
  { name: 'reqEdit_create',         area: 'F4', scope: 'project', url: 'lib/requirements/reqEdit.php?doAction=create&req_spec_id=23', probe: true },
  { name: 'reqCompareVersions',     area: 'F4', scope: 'project', url: 'lib/requirements/reqCompareVersions.php?requirement_id=25', probe: true },
  // --- Phase 17: execution area (execute/*) ---
  // executeTest_feat (above) already captures the navigator + dashboard frames;
  // the rows below probe the standalone documents (all popups or post-action pages).
  // tcversion 22 / tc 4 / build 1 / tplan 2 are the live data of this dev DB.
  // 4 executions are seeded for tcversion 22 (one per status p/f/b/p) so the
  // history tables and the notes / edit forms render with data (exec id 4 = the
  // newest, used for execNotes / editExecution).
  { name: 'execSetResults_exec',  area: 'F7', scope: 'plan', url: 'lib/execute/execSetResults.php?version_id=22&level=testcase&id=21&tplan_id=2&build_id=1&platform_id=0&caller=tree', probe: true },
  { name: 'execHistory_tc',       area: 'F7', scope: 'plan', url: 'lib/execute/execHistory.php?tcase_id=21&tproject_id=1', probe: true },
  { name: 'execNotes_exec',       area: 'F7', scope: 'plan', url: 'lib/execute/execNotes.php?do=view&exec_id=4', probe: true },
  { name: 'editExecution_exec',   area: 'F7', scope: 'plan', url: 'lib/execute/editExecution.php?do=edit&exec_id=4&tcversion_id=22&tplan_id=2', probe: true },
  { name: 'bugAdd_exec',          area: 'F7', scope: 'plan', url: 'lib/execute/bugAdd.php?user_action=add&tcversion_id=22&tplan_id=2&tproject_id=1', probe: true },
  { name: 'execExport_exec',      area: 'F7', scope: 'plan', url: 'lib/execute/execExport.php?do=export&export=spreadsheet&tcversion=22', probe: true },
  // --- Phase 18: test specification (testcases/*) ---
  // testSpec_feat (feat: editTc, above) already captures the navigator + viewer frameset;
  // the rows below probe the standalone documents. Live data of this dev DB:
  // tc 21 ("20261208-17:31:44 ... TAZ") = tcversion 22, tc 15 ("TAZ") = tcversion 16,
  // both in suite QA (id 3); suite WER (id 10) holds tc 17 ("rf") = tcversion 18.
  { name: 'tcViewer_view',        area: 'F8', scope: 'project', url: 'lib/testcases/archiveData.php?edit=testcase&id=21&tcversion_id=22', probe: true },
  { name: 'tcEdit_edit',          area: 'F8', scope: 'project', url: 'lib/testcases/tcEdit.php?doAction=edit&testcase_id=21&tcversion_id=22', probe: true },
  { name: 'tcCreate_create',      area: 'F8', scope: 'project', url: 'lib/testcases/tcEdit.php?doAction=create&containerID=3', probe: true },
  { name: 'tcCompareVersions_cmp',area: 'F8', scope: 'project', url: 'lib/testcases/tcCompareVersions.php?testcase_id=15', probe: true },
  { name: 'tcPrint_print',        area: 'F8', scope: 'project', url: 'lib/testcases/tcPrint.php?testcase_id=21&tcversion_id=22', probe: true },
  // --- Phase 19: global switch. pluginView is the one live page that was never opted in (no uiv2), so the switch changes it ---
  { name: 'pluginView',          area: 'F9', scope: 'project', url: 'lib/plugins/pluginView.php', probe: true },
];

const abs = (u) => /^https?:/i.test(u) ? u : BASE + u.replace(/^\/+/, '');

// ---- in-page metrics (runs inside every frame) ------------------------------
function frameMetrics() {
  const de = document.documentElement, b = document.body;
  const vis = (e) => {
    const r = e.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return false;
    const cs = getComputedStyle(e);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && cs.opacity !== '0';
  };
  const desc = (e) => {
    const cls = (e.className && typeof e.className === 'string') ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '';
    const txt = (e.value && e.type !== 'hidden' ? e.value : e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 24);
    return e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + cls + (txt ? ' "' + txt + '"' : '');
  };
  const buttons = [...document.querySelectorAll('input[type=button],input[type=submit],input[type=reset],button')];
  const shown = buttons.filter(vis);
  const legacy = shown.filter(e => /navbar\.gif/.test(getComputedStyle(e).backgroundImage)).length;
  const unclassed = shown.filter(e => !/\bbtn\b/.test(e.className || '')).length;

  // overlapping controls / headings (nested elements are ignored)
  const cand = [...document.querySelectorAll('button,input:not([type=hidden]),select,textarea,th,h1,h2,h3')]
    .filter(vis).slice(0, 400);
  const overlaps = [];
  for (let i = 0; i < cand.length && overlaps.length < 10; i++) {
    const a = cand[i], ra = a.getBoundingClientRect();
    for (let j = i + 1; j < cand.length && overlaps.length < 10; j++) {
      const c = cand[j];
      if (a.contains(c) || c.contains(a)) continue;
      const rc = c.getBoundingClientRect();
      const w = Math.min(ra.right, rc.right) - Math.max(ra.left, rc.left);
      const h = Math.min(ra.bottom, rc.bottom) - Math.max(ra.top, rc.top);
      if (w > 3 && h > 3) {
        const area = w * h, minArea = Math.min(ra.width * ra.height, rc.width * rc.height);
        if (area > 16 && area > 0.15 * minArea) overlaps.push({ a: desc(a), b: desc(c), area: Math.round(area) });
      }
    }
  }
  return {
    path: location.pathname.split('/').slice(-3).join('/'),
    hOverflow: de.scrollWidth > de.clientWidth + 1,
    scrollW: de.scrollWidth, clientW: de.clientWidth, scrollH: de.scrollHeight, clientH: de.clientHeight,
    htmlClass: de.className || '',
    bodyFont: b ? getComputedStyle(b).fontFamily.split(',')[0].replace(/["']/g, '').trim() : null,
    bodyFontSize: b ? getComputedStyle(b).fontSize : null,
    inlineStyles: document.querySelectorAll('[style]').length,
    buttons: shown.length, legacySkinButtons: legacy, unclassedButtons: unclassed,
    overlaps,
  };
}

// ---- recorder ---------------------------------------------------------------
function attachRecorder(page, res) {
  const seen404 = new Set();
  const onResp = (r) => {
    if (r.status() >= 400) {
      res.failedRequests.push({ url: r.url(), status: r.status() });
      const key = r.url().split('?')[0];
      if (r.status() === 404 && !seen404.has(key)) { seen404.add(key); res.notFound.push(r.url()); }
    }
  };
  const onConsole = (m) => { if (m.type() === 'error') res.consoleErrors.push(m.text().slice(0, 200)); };
  const onReqFail = (rq) => { if (rq.failure()) res.failedRequests.push({ url: rq.url(), status: 'FAILED:' + rq.failure().errorText }); };
  const onPageErr = (e) => res.uncaught.push(String((e && e.message) || e).slice(0, 200));
  page.on('console', onConsole); page.on('pageerror', onPageErr);
  page.on('response', onResp); page.on('requestfailed', onReqFail);
  return () => { page.off('console', onConsole); page.off('pageerror', onPageErr); page.off('response', onResp); page.off('requestfailed', onReqFail); };
}

// Runs inside the page (frame.evaluate). For every style rule of the sheets whose URL contains <substr>:
// [key, selector, matchedElements (-1 = untestable: pseudo-class / pseudo-element / invalid), changed (0/1)].
function auditRulesInFrame(substr) {
  const sheets = [];
  const walk = (ss) => {
    try {
      if (ss.href && ss.href.indexOf(substr) !== -1) sheets.push(ss);
      for (const r of ss.cssRules) if (r.type === 3 && r.styleSheet) walk(r.styleSheet);
    } catch (e) { /* cross-origin sheet */ }
  };
  for (const ss of document.styleSheets) walk(ss);
  const groups = {};
  for (const ss of sheets) { const base = ss.href.split('?')[0]; (groups[base] = groups[base] || []).push(ss); }
  const UNTEST = /::|:(hover|focus|focus-visible|focus-within|active|visited|link|target|before|after|checked|disabled|enabled|first-line|first-letter|selection|placeholder|-webkit|-moz|-ms)/i;
  const out = [];
  for (const base of Object.keys(groups)) {
    const copies = groups[base];
    const n = copies[0].cssRules.length;
    for (let i = 0; i < n; i++) {
      const r = copies[0].cssRules[i];
      if (!r || r.type !== 1) continue;
      const key = base + '#' + i, sel = r.selectorText;
      if (UNTEST.test(sel)) { out.push([key, sel, -1, 0]); continue; }
      let els;
      try { els = document.querySelectorAll(sel); } catch (e) { out.push([key, sel, -1, 0]); continue; }
      if (!els.length) { out.push([key, sel, 0, 0]); continue; }
      const props = [];
      for (let k = 0; k < r.style.length; k++) props.push(r.style[k]);
      const list = Array.prototype.slice.call(els, 0, 150);
      const read = () => list.map(e => { const cs = getComputedStyle(e); return props.map(pn => cs.getPropertyValue(pn)); });
      const before = read();
      const same = copies.map(c => c.cssRules[i]).filter(x => x && x.type === 1 && x.selectorText === sel);
      const saved = same.map(x => x.style.cssText);
      same.forEach(x => { x.style.cssText = ''; });
      const after = read();
      same.forEach((x, k) => { x.style.cssText = saved[k]; });
      let changed = 0;
      for (let a = 0; a < before.length && !changed; a++)
        for (let b = 0; b < props.length; b++) if (before[a][b] !== after[a][b]) { changed = 1; break; }
      out.push([key, sel, els.length, changed]);
    }
  }
  return out;
}

async function capture(page, item, url, vp) {
  const res = { name: item.name, area: item.area, url, viewport: vp.key, probe: !!item.probe,
                nondeterministic: !!item.nondeterministic, status: null, finalUrl: null,
                consoleErrors: [], failedRequests: [], notFound: [], uncaught: [],
                phpError: false, loginWall: false, frames: [], screenshot: null, error: null };
  const detach = attachRecorder(page, res);
  try {
    const nav = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
    res.status = nav ? nav.status() : null;
    await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(WAIT_RENDER);
    res.finalUrl = page.url();
    res.loginWall = /login\.php/i.test(page.url()) && !/login\.php/i.test(url);
    const dir = path.join(OUT, vp.key);
    fs.mkdirSync(dir, { recursive: true });
    const shot = path.join(dir, item.name + '.png');
    await page.screenshot({ path: shot, fullPage: true });
    res.screenshot = path.relative(path.join(__dirname, '..'), shot).replace(/\\/g, '/');
    try {
      const body = await page.content();
      res.phpError = /Fatal error|Parse error|Uncaught (?:Exception|TypeError|Error)|<b>\s*(Warning|Notice|Deprecated)/i.test(body);
    } catch (e) { /* ignore */ }
    for (const f of page.frames()) {
      if (!f.url() || f.url() === 'about:blank') continue;
      try { res.frames.push(await f.evaluate(frameMetrics)); } catch (e) { /* detached frame */ }
      if (AUDIT) { try { mergeAudit(item.name, await f.evaluate(auditRulesInFrame, AUDIT)); } catch (e) { /* ignore */ } }
    }
  } catch (e) { res.error = String(e).split('\n')[0]; }
  detach();
  // roll-ups used by the summary and by ui-compare.js
  res.hOverflowFrames = res.frames.filter(f => f.hOverflow).map(f => f.path);
  res.overlapCount = res.frames.reduce((a, f) => a + f.overlaps.length, 0);
  res.legacySkinButtons = res.frames.reduce((a, f) => a + f.legacySkinButtons, 0);
  res.unclassedButtons = res.frames.reduce((a, f) => a + f.unclassedButtons, 0);
  res.inlineStyles = res.frames.reduce((a, f) => a + f.inlineStyles, 0);
  res.unresolved = !!item.probe && (res.status >= 400 || res.phpError || !!res.error || res.status === null);
  return res;
}

function summaryMd(run) {
  const L = [];
  L.push(`# UI matrix: ${run.label}`, '',
    `- captured: ${run.capturedAt}  |  browser: chromium ${run.browser}  |  base: ${run.base}`,
    `- project id: ${run.tproject_id}  |  plan id: ${run.tplan_id}  |  viewports: ${run.viewports.join(', ')}`, '',
    '| page | area | vp | HTTP | console err | 404 | uncaught | PHP err | h-overflow | overlaps | legacy-skin btn | unclassed btn | inline styles | note |',
    '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  const tot = { legacy: 0, uncl: 0, inl: 0 };
  for (const p of run.pages) {
    const note = [p.unresolved ? 'UNRESOLVED (probe URL)' : '', p.loginWall ? 'LOGIN-WALL' : '', p.nondeterministic ? 'non-deterministic' : '', p.error || ''].filter(Boolean).join('; ');
    L.push(`| ${p.name} | ${p.area} | ${p.viewport} | ${p.status} | ${p.consoleErrors.length} | ${p.notFound.length} | ${p.uncaught.length} | ${p.phpError ? 'YES' : ''} | ${p.hOverflowFrames.length ? p.hOverflowFrames.join(' ') : ''} | ${p.overlapCount || ''} | ${p.legacySkinButtons} | ${p.unclassedButtons} | ${p.inlineStyles} | ${note} |`);
    if (p.viewport === run.viewports[0] && !p.unresolved) { tot.legacy += p.legacySkinButtons; tot.uncl += p.unclassedButtons; tot.inl += p.inlineStyles; }
  }
  L.push('', `**Trend counters** (first viewport, resolved pages): legacy-skin buttons = ${tot.legacy}, unclassed buttons = ${tot.uncl}, inline styles = ${tot.inl}`);
  if (run.lint) {
    const t = run.lint.totals;
    L.push('', `**Lint (tools/ui-lint.js, source of the templates and tl-ui.css):** ` + Object.keys(t).map(k => `${k} = ${t[k]}`).join(', ') + ` | ${run.lint.up.length ? 'FAIL, ' + run.lint.up.length + ' count(s) above the baseline' : 'no count above the baseline'}`);
  }
  const fonts = {};
  run.pages.filter(p => p.viewport === run.viewports[0]).forEach(p => p.frames.forEach(f => { const k = f.bodyFont + ' ' + f.bodyFontSize; fonts[k] = (fonts[k] || 0) + 1; }));
  L.push('', '**Body fonts seen (frames):** ' + Object.entries(fonts).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} x${v}`).join(', '));
  const ov = run.pages.filter(p => p.overlapCount);
  if (ov.length) {
    L.push('', '## Overlapping controls (detail)');
    ov.forEach(p => p.frames.forEach(f => f.overlaps.slice(0, 3).forEach(o => L.push(`- ${p.name} @${p.viewport} [${f.path}]: ${o.a}  x  ${o.b}  (${o.area}px2)`))));
  }
  return L.join('\n') + '\n';
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const mkCtx = async (vp) => {
    const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h } });
    // freeze animations / carets in every frame so screenshots are repeatable
    await ctx.addInitScript(() => {
      document.addEventListener('DOMContentLoaded', () => {
        const s = document.createElement('style');
        s.textContent = '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}';
        document.documentElement.appendChild(s);
      });
    });
    if (FORCE_UI) {
      await ctx.addInitScript((href) => {
        const apply = () => {
          const de = document.documentElement;
          if (de.classList.contains('tl-ui')) return;
          de.classList.add('tl-ui');
          const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href;
          (document.head || de).appendChild(l);
        };
        if (document.head) apply(); else document.addEventListener('DOMContentLoaded', apply);
      }, BASE + (args['ui-css'] || 'gui/themes/adminlte4/css/tl-ui.css') + '?force=' + Date.now());
    }
    return ctx;
  };
  const run = { label: LABEL, forceTlUi: FORCE_UI, base: BASE, capturedAt: new Date().toISOString(), browser: browser.version(),
                viewports: VIEWPORTS.map(v => v.key), tproject_id: null, tplan_id: null, pages: [] };

  // --- login page (not authenticated) ---
  // Phase 20 close-out: the note states of the login page (session expired, first login, lost password)
  // show message boxes that the plain page does not; they are rows of their own
  const LOGIN_VARIANTS = [['login', ''], ['loginExpired', '&note=expired'], ['loginFirst', '&note=first'], ['loginLost', '&note=lost']];
  for (const [lname, lq] of LOGIN_VARIANTS) {
    if (ONLY && !ONLY.includes(lname) && !(lname !== 'login' && ONLY.includes('login'))) continue;
    for (const vp of VIEWPORTS) {
      const ctx = await mkCtx(vp); const page = await ctx.newPage();
      const r = await capture(page, { name: lname, area: 'F6' }, BASE + 'login.php?lang=en' + lq, vp);
      run.pages.push(r); console.log(`[${r.status}] ${lname} @${vp.key}`);
      await ctx.close();
    }
  }

  // --- authenticated context ---
  const vp0 = VIEWPORTS[0];
  const ctx = await mkCtx(vp0); const page = await ctx.newPage();
  try {
    await page.goto(BASE + 'login.php?lang=en', { waitUntil: 'networkidle', timeout: 45000 });
    await page.fill('#tl_login', USER); await page.fill('#tl_password', PASS);
    await Promise.all([page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {}), page.click('#tl_login_btn')]);
    await page.waitForTimeout(1500);
  } catch (e) { console.error('LOGIN ERROR', e); }
  if (/login\.php/i.test(page.url())) { console.error('LOGIN FAILED'); await browser.close(); process.exit(1); }

  const home = await capture(page, { name: 'home', area: 'F3', nondeterministic: true }, BASE + 'index.php?lang=en', vp0);
  const tb = page.frame({ url: /navBar\.php/ });
  if (tb) {
    await tb.waitForLoadState('domcontentloaded', { timeout: 30000 }).catch(() => {});
    run.tproject_id = await tb.$eval('select[name="tproject_id"]', el => el.value).catch(() => null);
    run.tplan_id = await tb.evaluate(() => {
      const s = document.querySelector('select[name="tplan_id"]'); if (!s) return null;
      if (s.value && s.value !== '0') return s.value;
      const o = [...s.options].find(x => x.value && x.value !== '0'); return o ? o.value : null;
    }).catch(() => null);
  }
  const tp = run.tproject_id || '0', tplan = run.tplan_id || '0';
  console.log(`logged in: tproject_id=${tp} tplan_id=${tplan}`);
  const params = 'tproject_id=' + tp + '&tplan_id=' + tplan;
  const buildUrl = (it) => it.feat ? BASE + 'lib/general/frmWorkArea.php?feature=' + it.feat + '&' + params
                                   : abs(it.url) + (abs(it.url).includes('?') ? '&' : '?') + params;

  // home at every viewport
  for (const vp of VIEWPORTS) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    const r = vp.key === vp0.key ? home : await capture(page, { name: 'home', area: 'F3', nondeterministic: true }, BASE + 'index.php?lang=en', vp);
    if (vp.key !== vp0.key) { /* new capture already done */ }
    run.pages.push(r); console.log(`[${r.status}] home @${vp.key}`);
  }
  for (const it of PAGES) {
    if (ONLY && !ONLY.includes(it.name)) continue;
    if (it.scope === 'plan' && tplan === '0') { console.log('skip (no plan): ' + it.name); continue; }
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.w, height: vp.h });
      const r = await capture(page, it, buildUrl(it), vp);
      run.pages.push(r);
      console.log(`[${r.status}] ${it.name} @${vp.key} err=${r.consoleErrors.length} 404=${r.notFound.length} ovf=${r.hOverflowFrames.length} ovl=${r.overlapCount}${r.unresolved ? ' UNRESOLVED' : ''}${r.error ? ' ERR ' + r.error : ''}`);
    }
  }
  await browser.close();
  try {
    const L = require('./ui-lint.js').run();
    run.lint = { totals: L.cur.totals, up: L.cmp.up, down: L.cmp.down, baseline: !!L.base };
    fs.writeFileSync(path.join(OUT, 'lint.json'), JSON.stringify(run.lint, null, 2));
    if (L.cmp.up.length) console.log('LINT: ' + L.cmp.up.length + ' count(s) above the baseline (node tools/ui-lint.js)');
  } catch (e) { console.error('lint failed: ' + (e && e.message ? e.message : e)); }
  fs.writeFileSync(path.join(OUT, 'matrix.json'), JSON.stringify(run, null, 2));
  if (AUDIT) fs.writeFileSync(path.join(OUT, 'audit.json'), JSON.stringify({ substr: AUDIT, capturedAt: run.capturedAt, rules: auditAgg }));
  fs.writeFileSync(path.join(OUT, 'summary.md'), summaryMd(run));
  console.log(`\nDONE: ${run.pages.length} captures -> ${path.relative(path.join(__dirname, '..'), OUT)}`);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
