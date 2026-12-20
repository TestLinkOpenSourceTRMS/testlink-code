#!/usr/bin/env node
// ui-styleguide-check.js - golden screenshot check of the style guide page (Phase 21)
//
// docs/ui-style-guide.html shows every component of the consistent UI (buttons, forms, tables, cards,
// messages ...) on the real tokens of tl-ui.css. Its golden screenshots live in
// docs/ui-consistency/golden/. A change to a component, a token or the style guide must update them
// in the same commit, so the diff of the PNGs is the review of the visual change.
//
// Usage (from the repo root, no web server and no login needed):
//   node tools/ui-styleguide-check.js              compare a fresh screenshot with the golden ones, exit 1 on a difference
//   node tools/ui-styleguide-check.js --update     write the golden screenshots (do this in the commit that changes the look)
//   node tools/ui-styleguide-check.js --max <n>    tolerate up to n differing pixels per viewport (default 0)
//
// Exit codes: 0 same, 1 different or golden missing, 2 the tool itself failed.
const { chromium } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.join(__dirname, '..');
const URL = pathToFileURL(path.join(ROOT, 'docs', 'ui-style-guide.html')).href;
const GOLDEN = path.join(ROOT, 'docs', 'ui-consistency', 'golden');
const VIEWPORTS = [[1440, 900], [1000, 800]];

const argv = process.argv.slice(2);
const UPDATE = argv.includes('--update');
const mi = argv.indexOf('--max');
const MAX = mi >= 0 ? parseInt(argv[mi + 1], 10) || 0 : 0;

async function diffPng(page, a, b) {
  return page.evaluate(async ([ba, bb]) => {
    const load = (b64) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = 'data:image/png;base64,' + b64; });
    const ia = await load(ba), ib = await load(bb);
    if (ia.naturalWidth !== ib.naturalWidth || ia.naturalHeight !== ib.naturalHeight) {
      return { sizeA: [ia.naturalWidth, ia.naturalHeight], sizeB: [ib.naturalWidth, ib.naturalHeight], sizeDiffers: true, diffPixels: -1 };
    }
    const w = ia.naturalWidth, h = ia.naturalHeight;
    const ca = document.createElement('canvas'); ca.width = w; ca.height = h;
    const cb = document.createElement('canvas'); cb.width = w; cb.height = h;
    ca.getContext('2d').drawImage(ia, 0, 0); cb.getContext('2d').drawImage(ib, 0, 0);
    const da = ca.getContext('2d').getImageData(0, 0, w, h).data;
    const db = cb.getContext('2d').getImageData(0, 0, w, h).data;
    let n = 0, minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (da[i] !== db[i] || da[i + 1] !== db[i + 1] || da[i + 2] !== db[i + 2] || da[i + 3] !== db[i + 3]) {
        n++; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    return { sizeA: [w, h], sizeB: [w, h], sizeDiffers: false, diffPixels: n, bbox: [minX, minY, maxX, maxY] };
  }, [a.toString('base64'), b.toString('base64')]);
}

(async () => {
  const browser = await chromium.launch();
  const cmpPage = await (await browser.newContext()).newPage();
  let failed = false;
  for (const [w, h] of VIEWPORTS) {
    const key = w + 'x' + h;
    const page = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    await page.goto(URL, { waitUntil: 'load' });
    await page.waitForTimeout(800);
    const shot = await page.screenshot({ fullPage: true });
    const goldenPath = path.join(GOLDEN, 'styleguide-' + key + '.png');
    if (UPDATE) {
      fs.mkdirSync(GOLDEN, { recursive: true });
      fs.writeFileSync(goldenPath, shot);
      console.log('golden written: ' + path.relative(ROOT, goldenPath));
      continue;
    }
    if (!fs.existsSync(goldenPath)) { console.log(key + ': golden screenshot missing (' + path.relative(ROOT, goldenPath) + '): run with --update'); failed = true; continue; }
    const d = await diffPng(cmpPage, fs.readFileSync(goldenPath), shot);
    if (d.sizeDiffers) {
      const actual = path.join(os.tmpdir(), 'styleguide-actual-' + key + '.png'); fs.writeFileSync(actual, shot);
      console.log(key + ': FAIL size ' + d.sizeA.join('x') + ' (golden) vs ' + d.sizeB.join('x') + ' (now); actual: ' + actual);
      failed = true;
    } else if (d.diffPixels > MAX) {
      const actual = path.join(os.tmpdir(), 'styleguide-actual-' + key + '.png'); fs.writeFileSync(actual, shot);
      console.log(key + ': FAIL ' + d.diffPixels + ' pixel(s) differ, box ' + d.bbox.join(',') + '; actual: ' + actual);
      failed = true;
    } else {
      console.log(key + ': OK (' + d.diffPixels + ' differing pixel(s), allowed ' + MAX + ')');
    }
  }
  await browser.close();
  if (failed) { console.log('\nThe style guide no longer matches its golden screenshot. If the change is intended, run: node tools/ui-styleguide-check.js --update, and commit the PNGs with it.'); process.exit(1); }
})().catch(e => { console.error('ui-styleguide-check: ' + (e && e.message ? e.message : e)); process.exit(2); });
