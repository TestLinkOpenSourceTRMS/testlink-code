// One-off: run the SAME capture at the same DB state with theme=dashio
// to test whether the cfieldsAssign aDataSort uncaught error is theme-specific
// or data-dependent (pre-existing in dashio too at this DB state).
// Usage: node tools/cfields-dashio-repro.js   (expects theme='dashio' in config.inc.php)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = 'http://localhost/tl20-git/';
const OUT = path.join(__dirname, '..', 'docs', 'adminlte4-phase4-dashio-verify');
(async () => {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  const uncaught = [];
  page.on('pageerror', e => uncaught.push(String(e.message)));
  const consoleErrors = [];
  page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  await page.goto(BASE + 'login.php?lang=en', { waitUntil: 'networkidle', timeout: 45000 });
  await page.fill('#tl_login', 'admin');
  await page.fill('#tl_password', 'admin');
  await Promise.all([page.waitForLoadState('networkidle').catch(() => {}), page.click('#tl_login_btn')]);
  await page.waitForTimeout(1000);
  if (/login\.php/i.test(page.url())) { console.log('LOGIN FAILED', page.url()); await browser.close(); return; }
  const res = { name: 'cfieldsAssign', url: BASE + 'lib/cfields/cfieldsTprojectAssign.php?tproject_id=1&tplan_id=0',
                finalUrl: null, status: null, uncaught, consoleErrors, notFound: [], screenshot: null };
  const nav = await page.goto(res.url, { waitUntil: 'load', timeout: 45000 });
  res.status = nav.status();
  await page.waitForTimeout(2500);
  res.finalUrl = page.url();
  const shot = path.join(OUT, 'cfieldsAssign.png');
  await page.screenshot({ path: shot, fullPage: true });
  res.screenshot = path.relative(path.join(__dirname, '..'), shot);
  const info = await page.evaluate(() => {
    const t = document.querySelector('[data-view]');
    return t ? { rows: t.querySelectorAll('tbody tr').length, cols: t.querySelectorAll('thead th').length } : { rows: 0, cols: 0 };
  });
  res.tableInfo = info;
  await browser.close();
  fs.writeFileSync(path.join(OUT, 'dashio-cfields-data.json'), JSON.stringify(res, null, 2));
  console.log('status', res.status, 'finalUrl', res.finalUrl);
  console.log('table:', JSON.stringify(info));
  console.log('uncaught:', JSON.stringify(res.uncaught, null, 1));
  console.log('consoleErrors:', JSON.stringify(res.consoleErrors, null, 1));
})().catch(e => { console.error('FATAL', e); process.exit(1); });
