import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 860 } });
const errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/office.html', { timeout: 90000 }); await p.waitForTimeout(3500);
const name = await p.evaluate(() => { const o = window.__office; o.crew.demo = false; return o.crew.members[2].name; });
await p.evaluate((n) => [...document.querySelectorAll('.col-right .row')].find((r) => r.dataset.name === n).click(), name);
await p.waitForTimeout(14000); // 等镜头飞到
await p.screenshot({ path: `${S}/截图/气泡-箭头.png` });
const rect = () => p.evaluate(() => { const b = document.getElementById('bubble').getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.right), Math.round(b.bottom)]; });
console.log('飞到后气泡', await rect());
// 把小人直接挪到画面外（右边很远、上边很远两种）
await p.evaluate((n) => { const m = window.__office.crew.byName(n); m.hold = true; m.f.root.position.x += 9; }, name);
await p.waitForTimeout(3000);
console.log('小人挪到右边画面外后气泡', await rect(), '屏宽 1440');
await p.evaluate((n) => { const m = window.__office.crew.byName(n); m.f.root.position.x -= 9; m.f.root.position.z -= 12; }, name);
await p.waitForTimeout(3000);
console.log('小人挪到上边画面外后气泡', await rect());
await p.screenshot({ path: `${S}/截图/气泡-出屏.png` });
console.log('errors', errs);
await browser.close();
