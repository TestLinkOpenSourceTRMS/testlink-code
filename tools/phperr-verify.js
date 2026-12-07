// Phase 0.2 verification: for each page flagged [PHP-ERR], dump the exact
// substring that matched the phpError heuristic, so the baseline known-issues
// list is accurate (real PHP 8 errors vs false positives).
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const BASE = 'http://localhost/tl20-git/';
const OUT = path.join(__dirname, '..', 'docs', 'adminlte4-baseline');
const RE = /Fatal error|Parse error|Uncaught (?:Exception|TypeError|Error)|<b>\s*(Warning|Notice|Deprecated)/gi;
const data = JSON.parse(fs.readFileSync(path.join(OUT, 'baseline-data.json'), 'utf8'));
const flagged = data.pages.filter(p => p.phpError === true).map(p => ({ name: p.name, url: p.url }));
console.log('Flagged pages:', flagged.map(f => f.name).join(', '));
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(BASE + 'login.php?lang=en', { waitUntil: 'networkidle' });
  await page.fill('#tl_login', 'admin');
  await page.fill('#tl_password', 'admin');
  await Promise.all([ page.waitForLoadState('networkidle').catch(() => {}), page.click('#tl_login_btn') ]);
  await page.waitForTimeout(1200);
  const out = {};
  for (const f of flagged) {
    await page.goto(f.url, { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    const html = await page.content();
    const matches = [];
    let m; RE.lastIndex = 0;
    while ((m = RE.exec(html)) !== null) {
      matches.push(html.slice(Math.max(0, m.index - 50), m.index + 70).replace(/\s+/g, ' '));
    }
    out[f.name] = { url: f.url, n: matches.length, samples: matches.slice(0, 3) };
    console.log('\n=== ' + f.name + ' (' + matches.length + ' matches) ===');
    matches.slice(0, 3).forEach((s, i) => console.log('[' + i + '] ' + s));
  }
  fs.writeFileSync(path.join(OUT, 'phperr-verify.json'), JSON.stringify(out, null, 2));
  await browser.close();
  console.log('\nWrote phperr-verify.json');
})().catch(e => { console.error('FATAL', e); process.exit(1); });
