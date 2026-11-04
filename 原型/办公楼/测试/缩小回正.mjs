import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 860 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html', { timeout: 90000 }); await p.waitForTimeout(3000);
const read = () => p.evaluate(() => { const { controls: c, camera } = window.__office; return { t: c.target.toArray().map((v) => +v.toFixed(2)), d: +camera.position.distanceTo(c.target).toFixed(1) }; });
console.log('开场', JSON.stringify(await read()));
const home = await read();
await p.evaluate(() => { window.__office.crew.demo = false; window.__office.focusOn(window.__office.crew.lead.f.root.position); });
await p.waitForTimeout(12000);
console.log('拉近到组长', JSON.stringify(await read()));
// 用滚轮一点点缩小
await p.mouse.move(720, 430);
for (let i = 0; i < 40; i++) { await p.mouse.wheel(0, 120); await p.waitForTimeout(120); }
await p.waitForTimeout(3000);
const r = await read();
console.log('缩回去', JSON.stringify(r), '和开场中心差', Math.hypot(r.t[0] - home.t[0], r.t[2] - home.t[2]).toFixed(2));
await p.screenshot({ path: `${S}/截图/缩小回正.png` });
console.log('errors', errs);
await browser.close();
