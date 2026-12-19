// ui-contrast.js - WCAG contrast of every button on the style guide (normal and hover state).
// Usage: node tools/ui-contrast.js [--min 4.5] [--json out.json]
// Opens docs/ui-style-guide.html from the file system, finds the buttons of section #buttons
// (button, input[type=button|submit|reset], a.btn), skips disabled ones (exempt in WCAG) and
// third-party widget buttons, and reports text vs background contrast.
// Exit code 0 = all pass, 2 = at least one below the minimum.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const A = process.argv.slice(2);
const arg = (n, d) => { const i = A.indexOf('--' + n); return i >= 0 ? A[i + 1] : d; };
const MIN = parseFloat(arg('min', '4.5'));
const URL = pathToFileURL(path.join(__dirname, '..', 'docs', 'ui-style-guide.html')).href;

function measure(el) {
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return [255, 255, 255, 1]; const p = m[1].split(',').map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const over = (top, bottom) => { const a = top[3]; return [top[0] * a + bottom[0] * (1 - a), top[1] * a + bottom[1] * (1 - a), top[2] * a + bottom[2] * (1 - a), 1]; };
  // background: composite the element and its ancestors, down to white
  const chain = []; for (let e = el; e; e = e.parentElement) chain.push(parse(getComputedStyle(e).backgroundColor));
  let bg = [255, 255, 255, 1]; for (let i = chain.length - 1; i >= 0; i--) bg = over(chain[i], bg);
  const op = parseFloat(getComputedStyle(el).opacity);
  let fg = parse(getComputedStyle(el).color); fg = over([fg[0], fg[1], fg[2], fg[3]], bg);
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const l1 = lum(fg), l2 = lum(bg);
  const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  const label = (el.value && el.tagName === 'INPUT' ? el.value : el.textContent).trim().replace(/\s+/g, ' ').slice(0, 28);
  return { label, cls: (el.className || '').toString().replace(/\s+/g, '.').slice(0, 40), ratio: Math.round(ratio * 100) / 100, fg: fg.slice(0, 3).map(Math.round).join(','), bg: bg.slice(0, 3).map(Math.round).join(','), opacity: op };
}

(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(URL, { waitUntil: 'load' });
  await page.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' }); // hover colours are sampled, not animated
  await page.waitForTimeout(500);
  const sel = '#buttons :is(button, input[type=button], input[type=submit], input[type=reset], a.btn):not(:disabled):not(.disabled):not([class*="mce-"]):not([class*="dt-button"]):not([class*="ui-button"]):not([class*="x-btn"])';
  const els = await page.$$(sel);
  const rows = [];
  for (const h of els) {
    if (!(await h.isVisible())) continue;
    const normal = await h.evaluate(measure);
    await h.hover({ force: true });
    await page.waitForTimeout(60);
    const hover = await h.evaluate(measure);
    await page.mouse.move(0, 0);
    rows.push({ label: normal.label, cls: normal.cls, normal: normal.ratio, hover: hover.ratio, fg: normal.fg, bg: normal.bg });
  }
  const bad = rows.filter(r => r.normal < MIN || r.hover < MIN);
  console.log('button'.padEnd(30), 'classes'.padEnd(42), 'normal', 'hover');
  rows.forEach(r => console.log(r.label.padEnd(30), r.cls.padEnd(42), String(r.normal).padEnd(6), String(r.hover).padEnd(6), (r.normal < MIN || r.hover < MIN) ? '  <-- below ' + MIN : ''));
  console.log(`\n${rows.length} buttons, ${bad.length} below ${MIN}:1`);
  const j = arg('json', null);
  if (j) fs.writeFileSync(j, JSON.stringify({ min: MIN, rows }, null, 2));
  await browser.close();
  process.exit(bad.length ? 2 : 0);
})().catch(e => { console.error('FATAL', e); process.exit(1); });
