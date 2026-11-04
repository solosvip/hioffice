// 手机截图 + 录一段动作（跳一下、走一圈、鼠标靠近）抽帧检查
import { createRequire } from 'node:module';
const S = decodeURIComponent(new URL('.', import.meta.url).pathname).replace(/\/$/, ''); // 这个测试文件夹
const require = createRequire(`${S}/pw/package.json`);
const { chromium } = require('playwright-core');
const PAGE = 'http://127.0.0.1:8794/%E5%8A%9E%E5%85%AC%E6%A5%BC/figures.html';
const browser = await chromium.launch({ executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const m = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await m.goto(PAGE); await m.waitForTimeout(2500);
await m.screenshot({ path: `${S}/截图/05-手机.png` }); await m.close();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, recordVideo: { dir: `${S}/video`, size: { width: 1280, height: 800 } } });
const p = await ctx.newPage();
await p.goto(PAGE, { timeout: 90000 }); await p.waitForTimeout(2000);
await p.click('#btnHop'); await p.waitForTimeout(2500);
await p.click('#btnWalk'); await p.waitForTimeout(6000);
const pt = await p.evaluate(() => window.__figs.point(2));
await p.mouse.move(pt[0], pt[1] - 160, { steps: 10 }); await p.waitForTimeout(1500);
await p.mouse.move(pt[0] + 300, pt[1] - 60, { steps: 20 }); await p.waitForTimeout(1500);
await ctx.close(); await browser.close();
