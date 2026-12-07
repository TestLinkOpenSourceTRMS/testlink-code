// Phase 4 regression check: all leaf pages render the table inside the viewport
// AND emit no new console/page JS errors (explicit Phase 4 exit criterion).
const { chromium } = require('playwright');
const BASE = 'http://localhost/tl20-git/';

const PAGES = [
  ['projectView', 'lib/project/projectView.php?tproject_id=1&tplan_id=0'],
  ['keywordsView', 'lib/keywords/keywordsView.php?tproject_id=1&tplan_id=0'],
  ['cfieldsView', 'lib/cfields/cfieldsView.php?tproject_id=1&tplan_id=0'],
  ['platformsView', 'lib/platforms/platformsView.php?tproject_id=1&tplan_id=0'],
];

(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const results = [];
  for (const [w, h] of [[1000, 1000], [1600, 900]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h } });
    const page = await ctx.newPage();
    const pageErrors = [];
    page.on('pageerror', e => pageErrors.push('pageerror ' + (e.message || '').slice(0, 120)));
    page.on('console', m => { if (m.type() === 'error') pageErrors.push('console ' + m.text().slice(0, 120)); });
    await page.goto(BASE + 'login.php?lang=en', { waitUntil: 'networkidle', timeout: 45000 });
    await page.fill('#tl_login', 'admin');
    await page.fill('#tl_password', 'admin');
    await page.click('#tl_login_btn');
    await page.waitForLoadState('networkidle', { timeout: 45000 }).catch(() => {});

    for (const [name, url] of PAGES) {
      pageErrors.length = 0;
      await page.goto(BASE + url, { waitUntil: 'networkidle', timeout: 30000 }).catch(e => console.log('goto', name, e.message));
      await page.waitForTimeout(900);
      const r = await page.evaluate(() => {
        const mc = document.getElementById('main-content');
        const t = mc ? mc.querySelector('table.dataTable, table.table, table#item_view') : document.querySelector('table.dataTable, table#item_view');
        if (!t) return { found: false, bodyHas: document.body.innerText.slice(0, 120), finalURL: location.href };
        const cs = getComputedStyle(t);
        const rect = t.getBoundingClientRect();
        const len = document.querySelector(t.id + '_length') || (t.closest('.dataTables_wrapper') && t.closest('.dataTables_wrapper').querySelector('.dataTables_length'));
        return {
          found: true,
          id: t.id,
          tableTop: Math.round(rect.top),
          tableBottom: Math.round(rect.bottom),
          gapLenToTable: len ? Math.round(rect.top - len.getBoundingClientRect().bottom) : null,
          clear: cs.clear,
          rowsVisible: t.querySelectorAll('tbody tr').length,
          docH: document.documentElement.scrollHeight,
          winH: window.innerHeight,
        };
      });
      const ok = r.found && r.tableTop < h * 0.6 && (r.gapLenToTable == null || r.gapLenToTable < 60) && pageErrors.length === 0;
      results.push({ name, w, h, ...r, pageErrors: pageErrors.slice(), ok });
      if (name === 'projectView' && w === 1000) {
        await page.screenshot({ path: 'pw-work/p4-verify-projectview.png' });
      }
    }
    await ctx.close();
  }

  console.log(''.padEnd(16) + `  [w x h] tableTop tableBottom gap(len->table) clear rows docH winH  verdict`);
  for (const r of results) {
    const top = r.found ? String(r.tableTop).padStart(5) : '  n/a';
    const bot = r.found ? String(r.tableBottom).padStart(5) : '  n/a';
    const gap = r.found && r.gapLenToTable != null ? String(r.gapLenToTable).padStart(4) : '  n/a';
    const clr = r.found ? r.clear.padEnd(5) : '  ---';
    const rows = r.found ? r.rowsVisible : '  -';
    const errNote = r.pageErrors.length ? '  ERR:' + r.pageErrors.join('; ').slice(0, 90) : '';
    console.log(
      (r.ok ? 'PASS' : 'FAIL') + '  ' + r.name.padEnd(14) +
      `  [${r.w}x${r.h}]  ${top}  ${bot}   ${gap}      ${clr}  ${String(rows).padEnd(5)}    ${r.docH || 0}  ${r.winH || 0}  ${r.ok ? 'OK' : (r.found ? 'CHECK' : 'REDIRECT?-> ' + (r.finalURL || '?'))}${errNote}`
    );
  }
  const fails = results.filter(r => !r.ok);
  console.log(fails.length ? `\n*** ${fails.length} FAILURES ***` : '\nALL PASS');
  await browser.close();
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
