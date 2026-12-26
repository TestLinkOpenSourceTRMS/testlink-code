// NAVBAR-owns-context regression suite.
//
// Verifies the architecture in docs/PLAN_navbar_owns_context_tpid_tplan.md:
// the NAVBAR is the only writer of tproject_id / tplan_id, and the usersAssign
// page, its tab menu, the rights check and every re-GET link all agree on the
// single context. The navbar project always matches the page's resolved project.
//
// This repo only has the `playwright` driver installed (not the @playwright/test
// runner), so it uses the same pattern as pw-work/*.js: a plain node script with
// a tiny test/expect shim. Run from the repo root:
//     node tests/navbar-context.spec.js            (all cases)
//     node tests/navbar-context.spec.js C3 C9      (a subset by prefix)
const pw = require('playwright');
const fs = require('fs'), path = require('path');
const H = require('./lib/helpers');
const seed = H.seed();

const TAIKO = 1;              // TAIKO-DOG - the navbar default, has NO test plans
const SEED_PROJECT = seed.tproject;   // P2SEED (50) - has test plans (65 / 66)
const SEED_PLAN = seed.tplan;         // 65

// ---- minimal test/expect shim (mirrors the @playwright/test API used below) ----
const expect = (actual, msg) => ({
  toBe: (exp) => { if (actual !== exp) throw new Error(`${msg || 'expect'}: expected ${JSON.stringify(exp)}, got ${JSON.stringify(actual)}`); },
  toBeTruthy: () => { if (!actual) throw new Error(`${msg || 'expect toBeTruthy'}: got ${JSON.stringify(actual)}`); },
});

const RUN = process.argv.slice(2).filter(a => a && !a.startsWith('-'));
const SHOTDIR = path.join(__dirname, '..', 'test-results');
fs.mkdirSync(SHOTDIR, { recursive: true });
const shot = (p) => path.join(SHOTDIR, p);
const bname = process.argv.includes('--webkit') ? 'webkit' : 'chromium';

// Load the shell top window (index.php) - establishes the titlebar navbar iframe
// and the testProjectMemory cookie for the given project.
async function loadShell(page, tproject, tplan = 0) {
  await page.goto(H.BASE + `index.php?tproject_id=${tproject}&tplan_id=${tplan}`, { waitUntil: 'networkidle' });
}

// Point the mainframe iframe directly at usersAssign (the dashboard mainPage.php
// has no tab menu, so this is the reliable way in). Pass tproject=0 to load the
// page WITHOUT a project in the URL, to prove the navbar cookie drives
// resolution (resolveContext: request -> cookie -> first-accessible).
async function gotoUsersAssignMf(page, tproject, feature, tplan = 0) {
  // Let any in-flight navbar updateMainPage reload settle, then re-acquire the
  // (possibly re-created) mainframe before navigating it directly.
  await page.waitForTimeout(400);
  const mf = page.frame({ name: 'mainframe' });
  const tp = tproject ? `&tproject_id=${tproject}` : '';
  await mf.goto(H.BASE + `lib/usermanagement/usersAssign.php?featureType=${feature}&tplan_id=${tplan}${tp}`, { waitUntil: 'networkidle' });
  await page.frameLocator('#mainframe').locator('#ctx_tproject_id').waitFor({ state: 'attached', timeout: 30_000 });
}

// Land on the usersAssign page for the given project/feature (convenience:
// shell + mainframe). Used by the "direct load" cases.
async function gotoUsersAssign(page, tproject, feature = 'testproject', tplan = 0) {
  await loadShell(page, tproject, tplan);
  await gotoUsersAssignMf(page, tproject, feature, tplan);
}

// ---- the 11 cases ---------------------------------------------------------------
const C = {
  C1: { name: 'direct load (testproject) stays consistent', run: async (p) => {
    await H.login(p, { tproject: SEED_PROJECT });
    await gotoUsersAssign(p, SEED_PROJECT, 'testproject');
    const s = await H.fullSnapshot(p);
    await p.screenshot({ path: shot('c1-direct-load.png'), fullPage: true });
    expect(H.isConsistent(s), `navbar=${s.navbar.project} page=${s.page.tproject_id}`).toBe(true);
    expect(s.page.tproject_id).toBe(String(SEED_PROJECT));
  }},
  C2: { name: 'direct load (testplan) stays consistent', run: async (p) => {
    await H.login(p, { tproject: SEED_PROJECT });
    await gotoUsersAssign(p, SEED_PROJECT, 'testplan');
    const s = await H.fullSnapshot(p);
    await p.screenshot({ path: shot('c2-testplan.png'), fullPage: true });
    expect(H.isConsistent(s), `navbar=${s.navbar.project} page=${s.page.tproject_id}`).toBe(true);
    expect(s.featureType).toBe('testplan');
  }},
  C3: { name: 'navbar project switch -> page follows the navbar (cookie)', run: async (p) => {
    // Start on TAIKO, then switch the navbar to P2SEED (top-level POST reloads
    // the shell + persists the cookie). Re-open usersAssign WITHOUT a project in
    // the URL: resolveContext must pick the navbar (cookie) project, not the
    // alphabetically-first accessible one.
    await H.login(p, { tproject: TAIKO });
    await loadShell(p, TAIKO);
    await H.navSetProject(p, SEED_PROJECT);   // TAIKO -> P2SEED (top reload)
    await gotoUsersAssignMf(p, 0, 'testproject');  // no tproject in URL
    const s = await H.fullSnapshot(p);
    await p.screenshot({ path: shot('c3-navswitch.png'), fullPage: true });
    expect(H.isConsistent(s), `navbar=${s.navbar.project} page=${s.page.tproject_id}`).toBe(true);
    expect(s.navbar.project).toBe(String(SEED_PROJECT));
    expect(s.page.tproject_id).toBe(String(SEED_PROJECT));
  }},
  C4: { name: 'testplan page after a project switch -> follows the navbar', run: async (p) => {
    // Same as C3 but for the testplan feature: the page (opened with no project
    // in the URL) must resolve to the navbar project, and be a testplan page.
    await H.login(p, { tproject: TAIKO });
    await loadShell(p, TAIKO);
    await H.navSetProject(p, SEED_PROJECT);
    await gotoUsersAssignMf(p, 0, 'testplan');
    const s = await H.fullSnapshot(p);
    await p.screenshot({ path: shot('c4-testplan-after-switch.png'), fullPage: true });
    expect(s.featureType).toBe('testplan');
    expect(H.isConsistent(s), `navbar=${s.navbar.project} page=${s.page.tproject_id}`).toBe(true);
    expect(s.page.tproject_id).toBe(String(SEED_PROJECT));
  }},
  C5: { name: 'change feature via the page select keeps the project', run: async (p) => {
    await H.login(p, { tproject: SEED_PROJECT });
    await gotoUsersAssign(p, SEED_PROJECT, 'testproject');
    const before = await H.pageContext(p);
    await H.changeFeatureSelect(p);   // toggles featureType via changeFeature()
    const s = await H.fullSnapshot(p);
    await p.screenshot({ path: shot('c5-changefeature.png'), fullPage: true });
    expect(H.isConsistent(s), `navbar=${s.navbar.project} page=${s.page.tproject_id}`).toBe(true);
    expect(s.page.tproject_id).toBe(before.tproject_id);
  }},
  C6: { name: 'click a letter chip keeps the project', run: async (p) => {
    await H.login(p, { tproject: SEED_PROJECT });
    await gotoUsersAssign(p, SEED_PROJECT, 'testproject');
    const chip = p.frameLocator('#mainframe').locator('.btn-toolbar a.btn', { hasText: 'All' });
    if (await chip.count()) {
      await chip.first().click();
      await p.waitForTimeout(800);
      const s = await H.fullSnapshot(p);
      await p.screenshot({ path: shot('c6-chip.png'), fullPage: true });
      expect(H.isConsistent(s), `navbar=${s.navbar.project} page=${s.page.tproject_id}`).toBe(true);
      expect(s.page.tproject_id).toBe(String(SEED_PROJECT));
    }
  }},
  C7: { name: 'navbar plan select -> the page keeps the navbar plan', run: async (p) => {
    // The navbar owns the plan too. Load the testplan page with the navbar's
    // plan (65) in the URL (as the shell would pass it); resolveContext() keeps
    // it because it belongs to the resolved project (P2SEED).
    await H.login(p, { tproject: SEED_PROJECT, tplan: SEED_PLAN });
    await loadShell(p, SEED_PROJECT, SEED_PLAN);
    await gotoUsersAssignMf(p, SEED_PROJECT, 'testplan', SEED_PLAN);
    const s = await H.fullSnapshot(p);
    await p.screenshot({ path: shot('c7-navplan.png'), fullPage: true });
    expect(H.isConsistent(s), `navbar proj=${s.navbar.project} page=${s.page.tproject_id}`).toBe(true);
    expect(s.page.tplan_id).toBe(String(SEED_PLAN));
  }},
  C8: { name: 'F5 (reload) keeps the navbar selection (cookie project)', run: async (p) => {
    // F5 on the shell reloads the top document (index.php) to the default page;
    // the navbar must still show the cookie (P2SEED) project, not the
    // alphabetically-first accessible one. This is the "navbar owns the
    // selection" guarantee across a reload.
    await H.login(p, { tproject: TAIKO });
    await loadShell(p, TAIKO);
    await H.navSetProject(p, SEED_PROJECT);   // navbar -> P2SEED (cookie)
    await p.reload({ waitUntil: 'networkidle' });
    await p.waitForTimeout(1200); // let the navbar iframe re-render after reload
    const nav = await H.navbarSelection(p);
    await p.screenshot({ path: shot('c8-reload.png'), fullPage: true });
    expect(nav.project, 'navbar keeps the cookie project after F5').toBe(String(SEED_PROJECT));
  }},
  C9: { name: 'deep link with no tproject_id defaults to the navbar (cookie) project', run: async (p) => {
    // A bare deep-link (index.php with no tproject_id) must reproduce the
    // navbar project: the shell defaults the request project from the
    // testProjectMemory cookie (index.php), and usersAssign (opened with no
    // project in the URL) resolves to the same cookie project.
    await H.login(p, { tproject: TAIKO });
    await H.navSetProject(p, SEED_PROJECT);   // navbar now on P2SEED (cookie)
    await p.goto(H.BASE + `index.php`, { waitUntil: 'networkidle' });  // no tproject
    await gotoUsersAssignMf(p, 0, 'testproject');  // no tproject in URL
    const s = await H.fullSnapshot(p);
    await p.screenshot({ path: shot('c9-deeplink.png'), fullPage: true });
    expect(H.isConsistent(s), `navbar=${s.navbar.project} page=${s.page.tproject_id}`).toBe(true);
    expect(s.navbar.project).toBe(String(SEED_PROJECT));
    expect(s.page.tproject_id).toBe(String(SEED_PROJECT));
  }},
  C10: { name: 'cross-project tplan_id is cleared to match the resolved project', run: async (p) => {
    // Open the testplan page for P2SEED with a tplan_id that belongs to a
    // DIFFERENT project. resolveContext() must clear the stale tplan_id to 0
    // (it does not belong to the resolved project).
    await H.login(p, { tproject: SEED_PROJECT });
    const otherProjectPlan = await H.findPlanOfOtherProject(p, SEED_PROJECT);
    if (!otherProjectPlan) {
      // No other-project plan available; still assert the page resolves cleanly.
      await loadShell(p, SEED_PROJECT);
      await gotoUsersAssignMf(p, SEED_PROJECT, 'testplan');
      const s = await H.fullSnapshot(p);
      expect(H.isConsistent(s)).toBe(true);
      return;
    }
    await loadShell(p, SEED_PROJECT);
    await gotoUsersAssignMf(p, SEED_PROJECT, 'testplan', otherProjectPlan);
    const s = await H.fullSnapshot(p);
    await p.screenshot({ path: shot('c10-crosstplan.png'), fullPage: true });
    expect(H.isConsistent(s), `navbar=${s.navbar.project} page=${s.page.tproject_id}`).toBe(true);
    expect(s.page.tplan_id === '0' || s.page.tplan_id === null || s.page.tplan_id === '').toBeTruthy();
  }},
  C11: { name: 'regression: usersAssign renders with no PHP errors', run: async (p) => {
    await H.login(p, { tproject: SEED_PROJECT });
    await loadShell(p, SEED_PROJECT);
    await gotoUsersAssignMf(p, SEED_PROJECT, 'testproject');
    await p.waitForTimeout(500);
    const body = await p.frameLocator('#mainframe').locator('body').innerText();
    const phpErr = (body.match(/(Fatal error|Warning:|Notice:|Deprecated:)[^\n]{0,120}/g) || []);
    await p.screenshot({ path: shot('c11-viewusers.png'), fullPage: true });
    expect(phpErr.length, 'no PHP errors on usersAssign').toBe(0);
  }},
};

// ---- runner -------------------------------------------------------------------
(async () => {
  const browser = await pw[bname].launch();
  const ids = Object.keys(C).filter(id => RUN.length === 0 || RUN.some(r => id.startsWith(r)));
  const results = [];
  for (const id of ids) {
    const c = C[id];
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    const t0 = Date.now();
    try {
      await c.run(page);
      results.push({ id, name: c.name, ok: true, ms: Date.now() - t0 });
      console.log(`PASS  ${id} - ${c.name}`);
    } catch (e) {
      results.push({ id, name: c.name, ok: false, ms: Date.now() - t0, error: String(e && e.message || e) });
      console.log(`FAIL  ${id} - ${c.name}\n      ${String(e && e.message || e).split('\n').slice(0, 4).join('\n      ')}`);
    } finally {
      await ctx.close();
    }
  }
  await browser.close();
  const failed = results.filter(r => !r.ok);
  fs.writeFileSync(path.join(SHOTDIR, `navbar-context-${bname}.json`), JSON.stringify({ base: H.BASE, results }, null, 2));
  console.log(`\n${results.length - failed.length}/${results.length} passed, ${failed.length} failed  (screenshots+trace in test-results/)`);
  process.exit(failed.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e.stack || e); process.exit(1); });

