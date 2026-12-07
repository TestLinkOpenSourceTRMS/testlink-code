// Pixel-diff two PNGs and report the bounding box + count of differing pixels.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const [aPath, bPath] = process.argv.slice(2);
function b64(p) { return fs.readFileSync(p).toString('base64'); }
(async () => {
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const [ba, bb] = [b64(aPath), b64(bPath)];
  const diff = await page.evaluate(async ([ba, bb]) => {
    const load = (b64) => new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = rej;
      img.src = 'data:image/png;base64,' + b64;
    });
    const ia = await load(ba), ib = await load(bb);
    const w = Math.min(ia.naturalWidth, ib.naturalWidth), h = Math.min(ia.naturalHeight, ib.naturalHeight);
    const ca = document.createElement('canvas'); ca.width = w; ca.height = h;
    const cb = document.createElement('canvas'); cb.width = w; cb.height = h;
    ca.getContext('2d').drawImage(ia, 0, 0); cb.getContext('2d').drawImage(ib, 0, 0);
    const da = ca.getContext('2d').getImageData(0, 0, w, h).data;
    const db = cb.getContext('2d').getImageData(0, 0, w, h).data;
    let count = 0, minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (da[i] !== db[i] || da[i+1] !== db[i+1] || da[i+2] !== db[i+2] || da[i+3] !== db[i+3]) {
        count++;
        if (x < minX) minX = x; if (x > maxX) maxX = x;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
    }
    return { w, h, sizeA: [ia.naturalWidth, ia.naturalHeight], sizeB: [ib.naturalWidth, ib.naturalHeight],
             diffPixels: count, bbox: [minX, minY, maxX, maxY] };
  }, [ba, bb]);
  console.log(JSON.stringify(diff, null, 2));
  await browser.close();
})().catch(e => { console.error('FATAL', e); process.exit(1); });
