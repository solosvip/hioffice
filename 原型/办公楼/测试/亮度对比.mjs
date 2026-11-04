import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const b = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: 1200, height: 800 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html');
await p.waitForTimeout(4000);
await p.evaluate(() => { const o = window.__office; o.crew.demo = false; o.controls.target.set(-1, 0.6, 0.4); o.camera.position.set(2.5, 4.2, 7.5); o.controls.update(); });
for (const k of [0, 0.1]) {
  await p.evaluate((k) => { for (const f of window.__office.crew.figures) f.body.material.emissiveIntensity = k; }, k);
  await p.waitForTimeout(2000);
  await p.screenshot({ path: `${S}/截图/亮度-${k}.png`, timeout: 180000 });
}
await p.evaluate(() => { const o = window.__office; o.controls.target.set(6.1, 0.75, -1.95); o.camera.position.set(6.5, 1.25, -1.2); o.controls.update(); });
await p.waitForTimeout(2000);
await p.screenshot({ path: `${S}/截图/近景-mini2.png`, timeout: 180000 });
console.log('errors', errs);
await b.close();
