// tools/p12_smoke_project.js - functional smoke for Phase 12 (smoke checklist 3.1-3.5)
// Standalone frameless URLs, same as the ui-matrix. Creates a project (unique name+prefix),
// verifies it in the list, edits it, deletes it (TLDialog confirm), verifies it is gone,
// exercises the AJAX active toggle on the first remaining project and restores the state.
// Cleans up leftover P12 test projects from previous failed runs first. Leaves no data behind.
const { chromium } = require('playwright');
const BASE = 'http://localhost/tl20-git/';
const VIEW = BASE + 'lib/project/projectView.php?tproject_id=1&tplan_id=2';
const STAMP = Date.now();
const NAME = 'P12 SMOKE ' + STAMP;
const PREFIX = 'P12S' + (STAMP % 10000);

function fail(msg) { console.log('FAIL: ' + msg); process.exit(1); }

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', e => pageErrors.push(String(e)));

  // login
  await page.goto(BASE + 'login.php?lang=en', { waitUntil: 'networkidle' });
  await page.fill('#tl_login', 'admin'); await page.fill('#tl_password', 'admin');
  await Promise.all([page.waitForLoadState('networkidle').catch(()=>{}), page.click('#tl_login_btn')]);
  await page.waitForTimeout(1500);

  // ---- 0. cleanup leftovers from earlier failed runs ----
  await page.goto(VIEW, { waitUntil: 'load' });
  await page.waitForSelector('table#item_view', { timeout: 15000 });
  const leftovers = await page.$$eval('table#item_view tbody a',
    a => a.filter(x => /P12 (SMOKE|DBG|HTTP)/.test(x.textContent)).map(x => x.getAttribute('href')));
  for (const href of leftovers) {
    const id = href.match(/itemID=(\d+)/)[1];
    await page.goto(BASE + 'lib/project/projectEdit.php?doAction=doDelete&itemID=' + id, { waitUntil: 'load' }).catch(()=>{});
  }
  if (leftovers.length) console.log('cleaned up ' + leftovers.length + ' leftover P12 project(s)');

  // ---- 3.1 list renders ----
  await page.goto(VIEW, { waitUntil: 'load' });
  await page.waitForSelector('table#item_view', { timeout: 15000 });
  const rowsBefore = await page.$$eval('table#item_view tbody tr', r => r.length);
  console.log('OK 3.1 projectView list renders, rows=' + rowsBefore);
  const cls = await page.evaluate(() => document.documentElement.className);
  if (!/tl-ui/.test(cls)) fail('projectView is not opted in (html class: ' + cls + ')');
  console.log('OK opt-in: html class = ' + cls);

  // ---- 3.2 create ----
  await page.goto(BASE + 'lib/project/projectEdit.php?doAction=create&tproject_id=1&tplan_id=2', { waitUntil: 'load' });
  await page.waitForSelector('form#edit_testproject', { timeout: 15000 });
  await page.fill('#tprojectName', NAME);
  await page.fill('#tcasePrefix', PREFIX);
  await page.check('#active');
  const createResp = page.waitForResponse(r => r.request().method() === 'POST' && r.url().includes('projectEdit.php'), { timeout: 20000 }).catch(() => null);
  await page.click('#doActionButton');
  const r1 = await createResp;
  if (!r1) fail('no POST to projectEdit.php captured after create submit');
  if (r1.status() >= 400) fail('create POST returned HTTP ' + r1.status());
  const createBody = await r1.text().catch(() => '');
  const infoP = createBody.match(/<p class="info">([\s\S]{0,300})/);
  if (infoP) fail('create failed with feedback: ' + infoP[1].replace(/\s+/g, ' '));
  // the app then redirects (doViewReload JS); go to the list explicitly
  await page.goto(VIEW, { waitUntil: 'load' });
  await page.waitForSelector('table#item_view', { timeout: 15000 });
  const inList = await page.$eval('table#item_view', (t, name) => t.textContent.includes(name), NAME);
  if (!inList) fail('new project not in list after create');
  const href = await page.$eval('table#item_view', (t, name) => {
    const a = [...t.querySelectorAll('tbody a')].find(x => x.textContent.includes(name));
    return a ? a.getAttribute('href') : null;
  }, NAME);
  if (!href) fail('no edit link for new project');
  console.log('OK 3.2 create works, new project in list (link=' + href + ')');

  // ---- 3.3 edit renders with the saved name ----
  await page.goto(BASE + 'lib/project/projectEdit.php?doAction=edit&tproject_id=1&tplan_id=2&itemID=' + href.match(/itemID=(\d+)/)[1], { waitUntil: 'load' });
  await page.waitForSelector('form#edit_testproject', { timeout: 15000 });
  const edited = await page.$eval('#tprojectName', el => el.value);
  if (edited !== NAME) fail('edit form shows wrong name: ' + edited);
  console.log('OK 3.3 edit form renders the saved project');

  // ---- 3.4 delete via TLDialog confirm ----
  await page.goto(VIEW, { waitUntil: 'load' });
  await page.waitForSelector('table#item_view', { timeout: 15000 });
  const row = await page.$('table#item_view tbody tr:has(a:has-text("' + NAME + '"))');
  if (!row) fail('row not found for delete');
  const icon = await row.$('td.clickable_icon i.fa-minus-circle');
  if (!icon) fail('delete icon (fa-minus-circle) not found in row');
  const delResp = page.waitForResponse(r => r.request().method() === 'GET' && /doAction=doDelete/.test(r.url()), { timeout: 20000 }).catch(() => null);
  await icon.click();
  const modal = await page.waitForSelector('.tl-dialog', { timeout: 10000 }).catch(() => null);
  if (!modal) fail('TLDialog confirm modal did not appear');
  await modal.$eval('.btn-primary', b => b.click());
  const r2 = await delResp;
  if (!r2) fail('no doDelete request fired after confirm');
  if (r2.status() >= 400) fail('doDelete returned HTTP ' + r2.status());
  await page.waitForTimeout(1500);
  await page.goto(VIEW, { waitUntil: 'load' });
  await page.waitForSelector('table#item_view', { timeout: 15000 });
  const gone = !(await page.$eval('table#item_view', (t, name) => t.textContent.includes(name), NAME));
  if (!gone) fail('project still in list after delete confirm');
  console.log('OK 3.4 delete works (TLDialog confirm -> removed from list)');

  // ---- 3.5 AJAX active toggle on the first remaining project (restore afterwards) ----
  const before = await page.$eval('table#item_view tbody tr [data-tl-toggle]', el => el.getAttribute('data-value'));
  await page.click('table#item_view tbody tr [data-tl-toggle]');
  await page.waitForTimeout(2500);
  const after = await page.$eval('table#item_view tbody tr [data-tl-toggle]', el => el.getAttribute('data-value'));
  if (before === after) fail('AJAX toggle did not change state (' + before + ' -> ' + after + ')');
  console.log('OK 3.5 AJAX active-toggle works (' + before + ' -> ' + after + ')');
  await page.click('table#item_view tbody tr [data-tl-toggle]');
  await page.waitForTimeout(2500);
  const restored = await page.$eval('table#item_view tbody tr [data-tl-toggle]', el => el.getAttribute('data-value'));
  if (restored !== before) console.log('WARN: restore mismatch, original=' + before + ' now=' + restored);
  else console.log('OK 3.5 state restored to ' + restored);

  const errs = pageErrors.filter(e => !/favicon/i.test(e));
  console.log('page errors: ' + (errs.length ? errs.join(' | ') : 'none'));
  console.log('SMOKE PASS');
  await browser.close();
  process.exit(0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
