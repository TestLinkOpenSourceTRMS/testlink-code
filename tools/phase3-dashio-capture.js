// Phase 0.2b - AdminLTE 4 migration baseline capture (DOM/project-aware)
//
// TestLink renders inside a frame shell (index.php): a "titlebar" iframe holds
// the sidebar menu, and content pages (under lib/...) load in "mainframe".
// This script:
//   1. Logs in as admin.
//   2. Opens index.php and reads the current tproject_id + a tplan_id from the
//      live titlebar <select>s (so it uses the REAL ids, not guesses).
//   3. Visits the known real pages (from lib/functions/common.php getActions())
//      at project scope and, where a plan exists, at plan scope.
//   4. For each page records: screenshot, HTTP status, final URL, console
//      errors/warnings, and 404/failed asset requests.
//
// NOTE: page.on('response'/'console'/'pageerror'/'requestfailed') fire for the
// whole page INCLUDING all iframes/framesets, so a single set of page-level
// handlers is sufficient (no per-frame wiring needed).
//
// Output: docs/adminlte4-baseline/<page>.png + phase3-dashio-data.json
// Usage (from repo root):  node tools/baseline-capture.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost/tl20-git/';
const LOGIN = BASE + 'login.php?lang=en';
const USER = 'admin';
const PASS = 'admin';
const OUT = process.env.OUT_DIR
  ? path.join(__dirname, '..', process.env.OUT_DIR)
  : path.join(__dirname, '..', 'docs', 'adminlte4-phase3-dashio-verify');
const VIEWPORT = { width: 1440, height: 900 };
const WAIT_RENDER = 2000; // let charts / async content settle

// Real content pages (lib path relative to BASE).
//  url  -> absolute page; build() appends the ctx params.
//  feat -> frameset-wrapped: lib/general/frmWorkArea.php?feature=<feat>&ctx
const PROJ_PAGES = [
  { name: 'projectView',    url: 'lib/project/projectView.php' },
  { name: 'usersView',      url: 'lib/usermanagement/usersView.php' },
  { name: 'usersAssign',    url: 'lib/usermanagement/usersAssign.php?featureType=testproject' },
  { name: 'eventviewer',    url: 'lib/events/eventviewer.php' },
  { name: 'cfieldsView',    url: 'lib/cfields/cfieldsView.php' },
  { name: 'cfieldsAssign',  url: 'lib/cfields/cfieldsTprojectAssign.php' },
  { name: 'keywordsView',   url: 'lib/keywords/keywordsView.php' },
  { name: 'platformsView',  url: 'lib/platforms/platformsView.php' },
  { name: 'reqOverview',    url: 'lib/requirements/reqOverview.php' },
  { name: 'reqMonitor',     url: 'lib/requirements/reqMonitorOverview.php' },
  { name: 'tcSearch',       url: 'lib/testcases/tcSearch.php?doAction=userInput' },
  { name: 'metricsDash',    url: 'lib/results/metricsDashboard.php' },
  { name: 'planView',       url: 'lib/plan/planView.php' },
  { name: 'fullTextSearch', url: 'lib/search/searchMgmt.php' },
];
const PLAN_PAGES = [
  { name: 'buildView',        url: 'lib/plan/buildView.php' },
  { name: 'planMilestones',   url: 'lib/plan/planMilestonesView.php' },
  { name: 'platformsAssign',  url: 'lib/platforms/platformsAssign.php' },
  { name: 'testSpec_feat',    feat: 'editTc' },
  { name: 'planAddTC_feat',   feat: 'planAddTC' },
  { name: 'executeTest_feat', feat: 'executeTest' },
  { name: 'showMetrics_feat', feat: 'showMetrics' },
  { name: 'reqSpec_feat',     feat: 'reqSpecMgmt' },
];

function abs(u) { return /^https?:/i.test(u) ? u : BASE + u.replace(/^\/+/, ''); }

// Per-page recorder. Each capture() builds its own, so events land on the
// correct per-page record (never a shared object).
function makeRecorder(res) {
  const seen404 = new Set();
  const onResp = (r) => {
    if (r.status() >= 400) {
      res.failedRequests.push({ url: r.url(), status: r.status() });
      const key = r.url().split('?')[0];
      if (r.status() === 404 && !seen404.has(key)) { seen404.add(key); res.notFound.push(r.url()); }
    }
  };
  const onConsole = (msg) => {
    const t = msg.text();
    if (msg.type() === 'error') res.consoleErrors.push(t);
    else if (msg.type() === 'warning') res.consoleWarnings.push(t);
  };
  const onReqFail = (req) => {
    if (req.failure()) res.failedRequests.push({ url: req.url(), status: 'FAILED:' + req.failure().errorText });
  };
  const onPageErr = (e) => { res.uncaught.push(String(e && e.message || e)); };
  return {
    attach(page) {
      page.on('console', onConsole);
      page.on('pageerror', onPageErr);
      page.on('response', onResp);
      page.on('requestfailed', onReqFail);
    },
    detach(page) {
      page.off('console', onConsole);
      page.off('pageerror', onPageErr);
      page.off('response', onResp);
      page.off('requestfailed', onReqFail);
    },
  };
}

async function capture(page, url, name, note) {
  const res = { name, url, note, finalUrl: null, status: null, ok: false,
                consoleErrors: [], consoleWarnings: [], failedRequests: [],
                notFound: [], uncaught: [], screenshot: null, frames: [] };
  const rec = makeRecorder(res);
  rec.attach(page);
  try {
    const nav = await page.goto(url, { waitUntil: 'load', timeout: 45000 });
    res.status = nav ? nav.status() : null;
    await page.waitForTimeout(WAIT_RENDER);
    res.finalUrl = page.url();
    res.ok = true;
    if (/login\.php/i.test(page.url())) res.loginWall = true;
    const shot = path.join(OUT, name + '.png');
    await page.screenshot({ path: shot, fullPage: true });
    res.screenshot = path.relative(path.join(__dirname, '..'), shot);
    try {
      const body = await page.content();
      res.phpError = /Fatal error|Parse error|Uncaught (?:Exception|TypeError|Error)|<b>\s*(Warning|Notice|Deprecated)/i.test(body);
    } catch (e) {}
    res.frames = page.frames().map(f => f.url()).filter(u => u && u !== 'about:blank');
  } catch (e) { res.error = String(e); }
  rec.detach(page);
  return res;
}

function logLine(r) {
  return `[${r.ok ? 'OK ' : 'ERR'}] ${r.name}: ${r.status} ${r.finalUrl || ''}` +
    ` | err=${r.consoleErrors.length} uncaught=${(r.uncaught||[]).length} 404=${r.notFound.length}` +
    (r.loginWall ? ' [LOGIN-WALL]' : '') + (r.phpError ? ' [PHP-ERR]' : '') +
    (r.error ? '  (' + String(r.error).split('\n')[0] + ')' : '');
}

(async () => {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: VIEWPORT });
  const page = await ctx.newPage();
  const results = { base: BASE, user: USER, capturedAt: new Date().toISOString(),
                    browser: browser.version(), login: null, tproject_id: null,
                    tplan_id: null, pages: [] };

  // --- Login ---
  const login = { url: LOGIN, ok: false, finalUrl: null, error: null };
  try {
    await page.goto(LOGIN, { waitUntil: 'networkidle', timeout: 45000 });
    await page.fill('#tl_login', USER);
    await page.fill('#tl_password', PASS);
    await Promise.all([
      page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {}),
      page.click('#tl_login_btn'),
    ]);
    await page.waitForTimeout(1500);
    login.finalUrl = page.url();
    login.ok = !/login\.php/i.test(page.url());
  } catch (e) { login.error = String(e); }
  results.login = login;

  if (!login.ok) {
    results.pages.push({ name: 'LOGIN-FAILED', url: LOGIN, ok: false,
      finalUrl: login.finalUrl, error: login.error, notFound: [], failedRequests: [] });
    fs.writeFileSync(path.join(OUT, 'phase3-dashio-data.json'), JSON.stringify(results, null, 2));
    console.log('LOGIN FAILED -> ' + JSON.stringify(login));
    await browser.close();
    return;
  }

  // --- Open shell, read real project + a plan id from the titlebar selects ---
  const home = await capture(page, BASE + 'index.php?lang=en', 'home', 'Landing shell');
  results.pages.push(home);
  console.log(logLine(home));

  const titlebar = page.frame({ url: /navBar\.php/ });
  if (titlebar) {
    await titlebar.waitForLoadState('domcontentloaded', { timeout: 30000 }).catch(() => {});
    results.tproject_id = await titlebar.$eval('select[name="tproject_id"]',
      el => el.value).catch(() => null);
    results.tplan_id = await titlebar.evaluate(() => {
      const s = document.querySelector('select[name="tplan_id"]');
      if (!s) return null;
      if (s.value && s.value !== '0') return s.value;
      const opt = [...s.options].find(o => o.value && o.value !== '0');
      return opt ? opt.value : null;
    }).catch(() => null);
  } else {
    console.log('WARN: titlebar frame not found; project/plan ids unknown.');
  }
  const tp = results.tproject_id || '0';
  const tplan = results.tplan_id || '0';
  console.log(`Logged in. tproject_id=${tp}  tplan_id=${tplan}`);

  const params = 'tproject_id=' + tp + '&tplan_id=' + tplan;
  const build = (item) => {
    if (item.feat) return BASE + 'lib/general/frmWorkArea.php?feature=' + item.feat + '&' + params;
    const u = abs(item.url);
    return u + (u.includes('?') ? '&' : '?') + params;
  };

  // --- Project-scoped pages ---
  for (const item of PROJ_PAGES) {
    const r = await capture(page, build(item), item.name, 'Project-scoped page');
    results.pages.push(r);
    console.log(logLine(r));
  }

  // --- Plan-scoped pages (only if a plan exists) ---
  if (tplan && tplan !== '0') {
    for (const item of PLAN_PAGES) {
      const r = await capture(page, build(item), item.name, 'Plan-scoped page');
      results.pages.push(r);
      console.log(logLine(r));
    }
  } else {
    console.log('No test plan found; skipping plan-scoped pages.');
  }

  // Aggregate unique asset 404s.
  const all404 = new Set();
  results.pages.forEach(p => (p.notFound || []).forEach(u => all404.add(u.split('?')[0])));
  results.asset404Unique = Array.from(all404);

  await browser.close();
  fs.writeFileSync(path.join(OUT, 'phase3-dashio-data.json'), JSON.stringify(results, null, 2));
  const nErr = results.pages.reduce((a, p) => a + (p.consoleErrors ? p.consoleErrors.length : 0), 0);
  const nUncaught = results.pages.reduce((a, p) => a + (p.uncaught ? p.uncaught.length : 0), 0);
  console.log('\nDONE. ' + results.pages.length + ' pages. ' + nErr + ' console errors, ' +
    nUncaught + ' uncaught. ' + results.asset404Unique.length + ' unique asset 404s. ' +
    'Output: docs/adminlte4-baseline/');
})().catch(e => { console.error('FATAL', e); process.exit(1); });
