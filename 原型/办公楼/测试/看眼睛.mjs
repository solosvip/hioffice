// 鼠标放到不同位置，看胶囊眼跟着滑动的范围和形状
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/figures.html';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(2500);
await p.screenshot({ path: `${S}/截图/09-胶囊眼整体.png` });
for (const [name, x, y] of [['左上', 120, 160], ['右上', 1320, 180], ['正下', 720, 860]]) {
  await p.mouse.move(x, y, { steps: 4 });
  await p.waitForTimeout(1400);
  await p.screenshot({ path: `${S}/截图/10-看${name}.png`, clip: { x: 180, y: 300, width: 1080, height: 330 } });
}
console.log(errors.length ? errors.join('\n') : '没有网页报错');
await browser.close();
