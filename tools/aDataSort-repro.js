// One-off: full stack of the cfieldsAssign 'aDataSort' uncaught error (adminlte4).
const { chromium } = require('playwright');
const BASE = 'http://localhost/tl20-git/';
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const errs = [];
  page.on('pageerror', e => errs.push({ msg: String(e.message), stack: String(e.stack || '').split('\n').slice(0, 12) }));
  await page.goto(BASE + 'login.php?lang=en', { waitUntil: 'networkidle' });
  await page.fill('#tl_login', 'admin');
  await page.fill('#tl_password', 'admin');
  await Promise.all([page.waitForLoadState('networkidle').catch(() => {}), page.click('#tl_login_btn')]);
  await page.waitForTimeout(1000);
  await page.goto(BASE + 'lib/cfields/cfieldsTprojectAssign.php?tproject_id=1&tplan_id=0', { waitUntil: 'load', timeout: 45000 });
  await page.waitForTimeout(3000);
  console.log('pageerrors:', errs.length);
  errs.forEach((e, i) => { console.log(`--- err ${i}: ${e.msg}`); e.stack.forEach(l => console.log('   ' + l)); });
  // Dump table state: how many rows/cols in [data-view] table?
  const info = await page.evaluate(() => {
    const t = document.querySelector('[data-view]');
    if (!t) return 'no [data-view] table';
    const dt = t.id ? jQuery && jQuery.fn && (window.$ && $ && jQuery('#' + t.id).dataTable) : null;
    return {
      id: t.id,
      rows: t.rows ? t.rows.length : (t.querySelectorAll('tbody tr').length),
      colsHeader: t.querySelectorAll('thead th').length,
      dt: typeof jQuery !== 'undefined' && t.id ? (jQuery('#' + t.id).data('DataTable') ? 'DataTable init' : 'no DT') : 'n/a',
    };
  }).catch(e => 'eval failed: ' + e.message);
  console.log('table info:', JSON.stringify(info));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
