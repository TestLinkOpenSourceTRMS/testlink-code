// ui-styleguide-shot.js - screenshot docs/ui-style-guide.html straight from the file system
// (no web server, no login needed) and report console errors / failed requests.
// Usage: node tools/ui-styleguide-shot.js --label <name>   -> docs/ui-consistency/<name>/styleguide-<WxH>.png + styleguide.json
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const i = process.argv.indexOf('--label');
const LABEL = i >= 0 ? process.argv[i + 1] : 'styleguide';
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'docs', 'ui-consistency', LABEL);
const URL = pathToFileURL(path.join(ROOT, 'docs', 'ui-style-guide.html')).href;
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await chromium.launch();
  const result = { url: URL, viewports: {} };
  for (const [w, h] of [[1440, 900], [1000, 800]]) {
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    const errs = [], failed = [];
    page.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
    page.on('pageerror', e => errs.push('pageerror: ' + String(e).slice(0, 200)));
    page.on('requestfailed', r => failed.push(r.url()));
    page.on('response', r => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url()); });
    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForTimeout(800);
    const info = await page.evaluate(() => ({
      htmlClass: document.documentElement.className,
      tokens: getComputedStyle(document.documentElement).getPropertyValue('--tl-control-h').trim(),
      chosenBoxes: document.querySelectorAll('.chosen-container').length,
      faLoaded: !!document.fonts && [...document.fonts].some(f => /Font Awesome/i.test(f.family) && f.status === 'loaded'),
      hOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth + 1,
      bodyFont: getComputedStyle(document.body).fontFamily.split(',')[0],
    }));
    await page.screenshot({ path: path.join(OUT, `styleguide-${w}x${h}.png`), fullPage: true });
    result.viewports[`${w}x${h}`] = { ...info, consoleErrors: errs, failedRequests: failed };
    console.log(`${w}x${h}`, JSON.stringify(result.viewports[`${w}x${h}`]));
  }
  fs.writeFileSync(path.join(OUT, 'styleguide.json'), JSON.stringify(result, null, 2));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
