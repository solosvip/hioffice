// 方糖近景：正面一个、斜转 40 度一个，看转角有没有棱线
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/figures.html';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(2500);
await p.evaluate(() => {
  const f = window.__figs.figures[3]; f.baseYaw = f.yaw = 0.7;
  const c = window.__figs.camera; c.fov = 9; c.updateProjectionMatrix();
});
await p.waitForTimeout(1500);
await p.screenshot({ path: `${S}/截图/11-方糖近景.png`, clip: { x: 240, y: 180, width: 960, height: 560 } });
console.log(errors.length ? errors.join('\n') : '没有网页报错');
await browser.close();
