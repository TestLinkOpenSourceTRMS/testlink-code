// ui-pilot-probe.js - measure the Assign Test Case Execution pilot pages (Phase 3).
// Usage: node tools/ui-pilot-probe.js [--feature tc_exec_assignment] [--shot <dir>]
// For every frame of the work area prints: html class, fonts, scroll overflow and the
// elements that cause it, heights of buttons / inputs / selects / chosen in the toolbar,
// and which stylesheets are linked.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const A = process.argv.slice(2);
const arg = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
const BASE = 'http://localhost/tl20-git/';
const FEATURE = arg('feature', 'tc_exec_assignment');
const SHOT = arg('shot', null);

function probe() {
  const de = document.documentElement, b = document.body;
  const r = (e) => { const x = e.getBoundingClientRect(); return { h: Math.round(x.height * 10) / 10, w: Math.round(x.width) }; };
  const vis = (e) => { const x = e.getBoundingClientRect(); const cs = getComputedStyle(e); return x.width > 1 && x.height > 1 && cs.display !== 'none' && cs.visibility !== 'hidden'; };
  const out = {
    path: location.pathname.split('/').slice(-2).join('/'),
    htmlClass: de.className, bodyClass: b ? b.className : '',
    bodyFont: b ? getComputedStyle(b).fontFamily.split(',')[0] : '',
    bodyFontSize: b ? getComputedStyle(b).fontSize : '',
    scrollH: de.scrollHeight, clientH: de.clientHeight, bodyScrollH: b ? b.scrollHeight : 0,
    vScroll: de.scrollHeight > de.clientHeight + 0, hScroll: de.scrollWidth > de.clientWidth,
    overflowCulprits: [],
    css: [...document.styleSheets].map(s => (s.href || '').split('/').slice(-1)[0]).filter(Boolean),
    heights: {},
  };
  // what reaches below the viewport
  const lim = de.clientHeight;
  [...document.querySelectorAll('body *')].forEach(e => {
    const x = e.getBoundingClientRect();
    if (x.height > 0 && x.bottom > lim + 0.5 && vis(e) && out.overflowCulprits.length < 6) {
      out.overflowCulprits.push(e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/)[0] : '') + ' bottom=' + Math.round(x.bottom * 10) / 10);
    }
  });
  // lowest elements including their bottom margin (finds 1-2px overflow causes)
  out.lowest = [...document.querySelectorAll('body, body *')].map(e => {
    const x = e.getBoundingClientRect(), cs = getComputedStyle(e);
    return { e: e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/)[0] : ''),
             bottom: Math.round(x.bottom * 10) / 10, mb: cs.marginBottom, pb: cs.paddingBottom, pos: cs.position, disp: cs.display };
  }).filter(o => o.bottom > 0).sort((a, b) => b.bottom - a.bottom).slice(0, 5);
  const sets = {
    btn: 'input[type=button],input[type=submit],button,.btn',
    textInput: 'input[type=text]',
    select: 'select:not([multiple])',
    chosenMulti: '.chosen-container-multi .chosen-choices',
    chosenSingle: '.chosen-container-single .chosen-single',
  };
  for (const [k, sel] of Object.entries(sets)) {
    const hs = [...document.querySelectorAll(sel)].filter(vis).map(e => r(e).h);
    if (hs.length) out.heights[k] = { n: hs.length, min: Math.min(...hs), max: Math.max(...hs) };
  }
  const sel = document.querySelector('select:not([multiple])');
  if (sel) { const cs = getComputedStyle(sel); out.selectLook = { bgImage: cs.backgroundImage.slice(0, 30), appearance: cs.appearance, radius: cs.borderRadius, border: cs.borderTopColor }; }
  const h3 = document.querySelector('h3'); if (h3) out.h3Font = getComputedStyle(h3).fontFamily.split(',')[0];
  const h1 = document.querySelector('h1'); if (h1) out.h1Font = getComputedStyle(h1).fontFamily.split(',')[0];
  return out;
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(BASE + 'login.php?lang=en', { waitUntil: 'networkidle' });
  await page.fill('#tl_login', 'admin'); await page.fill('#tl_password', 'admin');
  await Promise.all([page.waitForLoadState('networkidle').catch(() => {}), page.click('#tl_login_btn')]);
  await page.waitForTimeout(1500);
  const tb = page.frame({ url: /navBar\.php/ });
  const tp = await tb.$eval('select[name="tproject_id"]', e => e.value).catch(() => '1');
  const tpl = await tb.evaluate(() => { const s = document.querySelector('select[name="tplan_id"]'); const o = s && [...s.options].find(x => x.value && x.value !== '0'); return s && s.value && s.value !== '0' ? s.value : (o ? o.value : '0'); });
  await page.goto(BASE + 'lib/general/frmWorkArea.php?feature=' + FEATURE + '&tproject_id=' + tp + '&tplan_id=' + tpl, { waitUntil: 'load' });
  await page.waitForLoadState('networkidle').catch(() => {});
  await page.waitForTimeout(2500);
  // open the work pane: click the first node of the tree (loads tc_exec_assignment in 'workframe')
  const tf = page.frames().find(f => /planTCNavigator/.test(f.url()));
  if (tf && arg('click', '1') === '1') {
    // the tree renders only the rows in view: scroll it into view first
    await tf.evaluate(() => { const t = document.querySelector('#tree_div'); if (t) t.scrollIntoView(); }).catch(() => {});
    await page.waitForTimeout(800);
    // expand the root, then click the first child (a test suite)
    await tf.evaluate(() => { const t = document.querySelector('#tree_div'); if (t) t.scrollIntoView(); }).catch(() => {});
    await page.waitForTimeout(800);
    const clicked = await tf.evaluate(() => {
      const t = [...document.querySelectorAll('.wb-node .wb-title')];
      const pick = t[1] || t[0];
      if (pick) { pick.click(); return t.length + ' nodes, clicked: ' + pick.textContent.trim().slice(0, 40); }
      return null;
    }).catch(() => null);
    console.log('tree:', clicked);
    await page.waitForTimeout(3500);
  }
  for (const f of page.frames()) {
    if (!/planTCNavigator|tc_exec_assignment|planUpdateTC|tc_exec/i.test(f.url())) continue;
    try { console.log(JSON.stringify(await f.evaluate(probe), null, 1)); } catch (e) { console.log('frame error', f.url(), String(e).split('\n')[0]); }
  }
  if (SHOT) {
    fs.mkdirSync(SHOT, { recursive: true });
    await page.screenshot({ path: path.join(SHOT, FEATURE + '.png') });
  }
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
