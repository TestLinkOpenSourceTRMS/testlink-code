// Shared helpers for the NAVBAR-owns-context suite.
// The App is a 3-document shell (main.tpl):
//   - top document           : index.php  (shell)
//   - iframe#titlebar         : lib/general/navBar.php  (project/plan switchers)
//   - iframe#mainframe        : the requested page (usersAssign.php here)
// Because same-origin, Playwright frame locators reach straight into each document.
const fs = require('fs');
const path = require('path');

const BASE = process.env.TL_BASE_URL || 'http://127.0.0.1/tl20-git/';
const USER = process.env.TL_USER || 'admin';
const PASS = process.env.TL_PASSWORD || 'admin';
const SEED = process.env.TL_SEED_JSON || path.join(__dirname, '..', '..', 'pw-work', 'p2-seed-ids.json');

let _seed = null;
function seed() {
  if (!_seed) _seed = JSON.parse(fs.readFileSync(SEED, 'utf8'));
  return _seed;
}

// Log in and land on the shell (index.php) for the given project/plan.
async function login(page, { tproject = 1, tplan = 0 } = {}) {
  await page.goto(BASE + 'login.php?viewer=new', { waitUntil: 'networkidle' });
  await page.fill('#tl_login', USER);
  await page.fill('#tl_password', PASS);
  await page.click('#tl_login_btn');
  await page.waitForURL(u => !u.toString().includes('login.php'), { timeout: 20_000 });
  await page.goto(BASE + `index.php?tproject_id=${tproject}&tplan_id=${tplan}`, { waitUntil: 'networkidle' });
  await page.frameLocator('#mainframe').locator('body').first().waitFor({ timeout: 30_000 });
}

// Switch the navbar project dropdown (inside the titlebar iframe). The select's
// form POSTs to the TOP window (index.php?action=projectChange), which reloads
// the whole shell (navbar + mainframe) with the new project and persists the
// testProjectMemory cookie. The navbar iframe is re-created, so re-acquire the
// select and wait until it shows the new value before proceeding.
async function navSetProject(page, project) {
  await page.frameLocator('#titlebar').locator('#tl-nav-project-select').selectOption(String(project));
  // The top-window POST re-creates the navbar iframe; poll the (re-acquired)
  // select until it reports the new project.
  const fresh = page.frameLocator('#titlebar').locator('#tl-nav-project-select');
  await waitForValue(page, '#titlebar', '#tl-nav-project-select', String(project));
}

// Switch the navbar test-plan dropdown (inside the titlebar iframe). Same
// top-window POST flow as the project select; wait for the re-created plan
// select to show the new value.
async function navSetPlan(page, tplan) {
  await page.frameLocator('#titlebar').locator('select[name="tplan_id"]').selectOption(String(tplan));
  await waitForValue(page, '#titlebar', 'select[name="tplan_id"]', String(tplan));
}

// Return a test-plan id that belongs to a DIFFERENT project than `project`
// (for the cross-project-tplan test). Switches the navbar to another project,
// reads one of its plan ids, then switches the navbar back. Returns null if no
// other project has a plan.
async function findPlanOfOtherProject(page, project, timeout = 30_000) {
  const titlebar = () => page.frameLocator('#titlebar').locator('#tl-nav-project-select');
  const optVals = await titlebar().locator('option').evaluateAll(els => els.map(e => e.value).filter(v => v !== ''));
  const others = optVals.map(v => parseInt(v, 10)).filter(v => v > 0 && v !== parseInt(project, 10));
  if (!others.length) return null;
  for (const other of others) {
    await page.frameLocator('#titlebar').locator('#tl-nav-project-select').selectOption(String(other));
    await waitForValue(page, '#titlebar', '#tl-nav-project-select', String(other), timeout);
    const planVals = await page.frameLocator('#titlebar').locator('select[name="tplan_id"] option').evaluateAll(els => els.map(e => e.value)).catch(() => []);
    const planId = planVals.map(v => parseInt(v, 10)).find(v => v > 0);
    if (planId) {
      // switch back so the cookie returns to `project`
      await page.frameLocator('#titlebar').locator('#tl-nav-project-select').selectOption(String(project));
      await waitForValue(page, '#titlebar', '#tl-nav-project-select', String(project), timeout);
      return planId;
    }
  }
  return null;
}

// Poll a <select> in a named iframe until its value equals the expected value
// (used after the navbar's top-window POST re-creates the iframe).
async function waitForValue(page, frameSel, elSel, expected, timeout = 30_000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const loc = page.frameLocator(frameSel).locator(elSel).first();
      if (await loc.count()) {
        if (await loc.inputValue() === expected) return;
      }
    } catch (e) { /* frame mid-reload; retry */ }
    await page.waitForTimeout(250);
  }
  throw new Error(`waitForValue: ${elSel} did not reach value ${expected} in ${timeout}ms`);
}

// Read the navbar's displayed project/plan (the source of truth).
async function navbarSelection(page) {
  const titlebar = page.frameLocator('#titlebar');
  const prjSel = titlebar.locator('#tl-nav-project-select');
  const planSel = titlebar.locator('select[name="tplan_id"]');
  const prj = (await prjSel.count()) ? await prjSel.inputValue() : '';
  const prjName = (await prjSel.count()) ? await prjSel.locator('option:selected').textContent().catch(() => '') : '';
  const plan = (await planSel.count()) ? await planSel.inputValue() : '';
  return { project: prj, projectName: (prjName || '').trim(), plan };
}

// Read the usersAssign page's context from the mainframe document.
async function pageContext(page) {
  const mf = page.frameLocator('#mainframe');
  const tpid = (await mf.locator('#ctx_tproject_id').count()) ? await mf.locator('#ctx_tproject_id').inputValue() : null;
  const tplan = (await mf.locator('#ctx_tplan_id').count()) ? await mf.locator('#ctx_tplan_id').inputValue() : null;
  const tprojSelect = mf.locator('select[name="tproject_id"]');
  const tprojSelVal = (await tprojSelect.count()) ? await tprojSelect.first().inputValue() : null;
  return { tproject_id: tpid, tplan_id: tplan, tprojSelectValue: tprojSelVal };
}

// The featureType currently rendered (from the hidden field, authoritative).
// There are two hidden featureType fields (search form + main form); take the
// first (they always hold the same value).
async function featureType(page) {
  const mf = page.frameLocator('#mainframe');
  return await mf.locator('input[name="featureType"]').first().inputValue();
}

// Click a tab in the usersAssign tab menu (by visible label).
async function clickTab(page, label) {
  const mf = page.frameLocator('#mainframe');
  await mf.locator('.tabMenu').getByText(label, { exact: false }).first().click();
  await page.waitForTimeout(800);
}

// Change the feature via the page's own <select> (featureSel) -> changeFeature().
async function changeFeatureSelect(page) {
  const mf = page.frameLocator('#mainframe');
  const sel = mf.locator('#featureSel');
  if (!(await sel.count())) return false;
  const before = await sel.inputValue();
  const opts = await sel.locator('option').allTextContents().catch(() => []);
  const other = opts.find(t => !t.startsWith(String(before))) || opts[0];
  await sel.selectOption({ label: other });
  await page.waitForTimeout(800);
  return true;
}

// A full page snapshot (navbar + page + URL) for assertions/screenshots.
async function fullSnapshot(page) {
  const nav = await navbarSelection(page);
  const ctx = await pageContext(page);
  const ft = await featureType(page);
  return {
    url: page.url(),
    mainframeUrl: await page.frameLocator('#mainframe').locator('body').first().evaluate(() => location.href).catch(() => ''),
    navbar: nav,
    page: ctx,
    featureType: ft,
  };
}

// Consistency: is the navbar project the same as the page's resolved project?
function isConsistent(snap) {
  const navPrj = String(snap.navbar.project || '');
  const pgPrj = String(snap.page.tproject_id || '');
  return navPrj !== '' && navPrj === pgPrj;
}

module.exports = { BASE, USER, PASS, seed, login, navSetProject, navSetPlan, findPlanOfOtherProject, navbarSelection, pageContext, featureType, clickTab, changeFeatureSelect, fullSnapshot, isConsistent };

