// 指定几个形状放大，正面和斜 45 度各一张
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const idx = (process.argv[2] || '7,8').split(',').map(Number);
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 1200, height: 700 }, deviceScaleFactor: 2 });
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/figures.html', { timeout: 90000 });
await p.waitForTimeout(1500);
// 只留下要看的几个，排成一排：正面一个、斜转一个
await p.evaluate((idx) => {
  const F = window.__figs.figures;
  F.forEach((f, i) => { f.root.visible = idx.includes(i); });
  let k = 0;
  for (const i of idx) for (const yaw of [0, 0.8]) {
    const f = F[i];
    if (yaw === 0.8) { const c = f.root.clone(); }
    k++;
  }
  idx.forEach((i, j) => { const f = F[i]; f.placeAt((j - (idx.length - 1) / 2) * 1.6, 0, 0); f.baseYaw = f.yaw = 0.55; });
  const cam = window.__figs.camera; cam.fov = 12; cam.updateProjectionMatrix();
}, idx);
await p.waitForTimeout(1500);
await p.mouse.move(40, 120, { steps: 3 }); await p.waitForTimeout(1500); await p.screenshot({ path: `${S}/截图/12-近景.png` }); await p.mouse.move(1160, 690, { steps: 3 }); await p.waitForTimeout(1500); await p.screenshot({ path: `${S}/截图/13-近景右下.png` });
await browser.close();
